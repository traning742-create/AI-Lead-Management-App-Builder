import { NextRequest, NextResponse } from "next/server";
import { LeadStatus, ProductUnit, ProformaStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import {
  computeProformaTaxes,
  getCurrentIndianFinancialYear,
} from "@/lib/gst";
import { getEffectiveSettings } from "@/lib/settings";

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const leadIdParam = searchParams.get("leadId");
    const q = searchParams.get("q")?.trim();

    const whereClause: Record<string, unknown> = {};

    if (actor.role === "SALESPERSON") {
      whereClause.lead = {
        assigned_rep_id: actor.repId,
      };
    }

    if (
      statusParam &&
      statusParam !== "ALL" &&
      Object.values(ProformaStatus).includes(statusParam as ProformaStatus)
    ) {
      whereClause.status = statusParam as ProformaStatus;
    }

    if (leadIdParam) {
      whereClause.lead_id = leadIdParam;
    }

    if (q) {
      whereClause.OR = [
        { pi_number: { contains: q, mode: "insensitive" } },
        { lead: { name: { contains: q, mode: "insensitive" } } },
        { lead: { company_name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const proformas = await prisma.proformaInvoice.findMany({
      where: whereClause,
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            company_name: true,
            contact_person: true,
            phone: true,
            email: true,
            gstin: true,
            state_code: true,
            assigned_rep_id: true,
            assigned_rep: {
              select: { id: true, name: true },
            },
          },
        },
        created_by_rep: {
          select: { id: true, name: true },
        },
        _count: {
          select: { items: true },
        },
      },
      orderBy: { created_at: "desc" },
    });

    return NextResponse.json({ actor, proformas });
  } catch (err) {
    console.error("[GET /api/proforma] Error:", err);
    return NextResponse.json(
      { error: "Failed to load Proforma Invoices." },
      { status: 500 }
    );
  }
}

const lineItemSchema = z.object({
  product_id: z.string().nullable().optional(),
  item_name: z.string().trim().min(1, "Item name is required.").max(200),
  description: z.string().trim().max(500).nullable().optional(),
  hsn_sac_code: z.string().trim().min(2, "HSN/SAC code is required.").max(20),
  quantity: z.coerce.number().positive("Quantity must be > 0."),
  unit: z.nativeEnum(ProductUnit).default(ProductUnit.NOS),
  unit_price: z.coerce.number().min(0, "Unit price must be >= 0."),
  discount_percent: z.coerce.number().min(0).max(100).default(0),
  tax_rate: z.coerce.number().min(0).max(28).default(18),
});

const createProformaSchema = z.object({
  lead_id: z.string().min(1, "Lead is required."),
  issue_date: z.string().optional(),
  valid_until: z.string().min(1, "Valid until date is required."),
  status: z.nativeEnum(ProformaStatus).optional().default(ProformaStatus.DRAFT),
  seller_state_code: z.string().trim().min(2).max(4).optional(),
  buyer_state_code: z.string().trim().min(2).max(4),
  payment_terms: z.string().max(1000).nullable().optional(),
  delivery_terms: z.string().max(1000).nullable().optional(),
  bank_details: z.string().max(1500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  items: z.array(lineItemSchema).min(1, "Add at least one line item."),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createProformaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid Proforma Invoice data.",
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const lead = await prisma.lead.findUnique({ where: { id: d.lead_id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (
      actor.role === "SALESPERSON" &&
      lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json(
        { error: "You can only create Proforma Invoices for your assigned leads." },
        { status: 403 }
      );
    }

    const settings = await getEffectiveSettings();
    const sellerStateCode = d.seller_state_code || settings.seller_state_code || "07";
    const computed = computeProformaTaxes(
      d.items,
      sellerStateCode,
      d.buyer_state_code
    );

    const issueDate = d.issue_date ? new Date(d.issue_date) : new Date();
    const validUntil = new Date(d.valid_until);
    const fy = getCurrentIndianFinancialYear(issueDate);
    const prefix = `PI/${fy}/`;

    const proforma = await prisma.$transaction(async (tx) => {
      const latest = await tx.proformaInvoice.findFirst({
        where: { pi_number: { startsWith: prefix } },
        orderBy: { pi_number: "desc" },
        select: { pi_number: true },
      });

      let nextNum = 1;
      if (latest?.pi_number) {
        const tail = Number(latest.pi_number.replace(prefix, ""));
        if (!Number.isNaN(tail) && tail > 0) {
          nextNum = tail + 1;
        }
      }
      const piNumber = `${prefix}${String(nextNum).padStart(4, "0")}`;

      const created = await tx.proformaInvoice.create({
        data: {
          pi_number: piNumber,
          lead_id: lead.id,
          created_by_rep_id: actor.role === "SALESPERSON" ? actor.repId : null,
          created_by_role: actor.role,
          issue_date: issueDate,
          valid_until: validUntil,
          status: d.status,
          seller_state_code: sellerStateCode,
          buyer_state_code: d.buyer_state_code,
          subtotal: computed.subtotal,
          cgst_total: computed.cgst_total,
          sgst_total: computed.sgst_total,
          igst_total: computed.igst_total,
          round_off: computed.round_off,
          grand_total: computed.grand_total,
          payment_terms: d.payment_terms ?? settings.default_payment_terms,
          delivery_terms: d.delivery_terms ?? settings.default_delivery_terms,
          bank_details: d.bank_details ?? settings.default_bank_details,
          notes: d.notes || null,
          items: {
            create: computed.items.map((item) => ({
              product_id: item.product_id || null,
              item_name: item.item_name,
              description: item.description || null,
              hsn_sac_code: item.hsn_sac_code,
              quantity: item.quantity,
              unit: item.unit,
              unit_price: item.unit_price,
              discount_percent: item.discount_percent,
              taxable_amount: item.taxable_amount,
              tax_rate: item.tax_rate,
              cgst_amount: item.cgst_amount,
              sgst_amount: item.sgst_amount,
              igst_amount: item.igst_amount,
              line_total: item.line_total,
            })),
          },
        },
        include: {
          items: true,
          lead: true,
        },
      });

      // If SENT and lead was NEW/CONTACTED/QUALIFIED, advance lead to PROPOSAL_SENT
      if (
        d.status === ProformaStatus.SENT &&
        (lead.status === LeadStatus.NEW ||
          lead.status === LeadStatus.CONTACTED ||
          lead.status === LeadStatus.QUALIFIED)
      ) {
        await tx.lead.update({
          where: { id: lead.id },
          data: { status: LeadStatus.PROPOSAL_SENT },
        });
      }

      return created;
    });

    return NextResponse.json({ proforma }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/proforma] Error:", err);
    return NextResponse.json(
      { error: "Failed to create Proforma Invoice." },
      { status: 500 }
    );
  }
}
