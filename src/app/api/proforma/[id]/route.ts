import { NextRequest, NextResponse } from "next/server";
import { ProductUnit, ProformaStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import { computeProformaTaxes } from "@/lib/gst";
import { getEffectiveSettings } from "@/lib/settings";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const proforma = await prisma.proformaInvoice.findUnique({
      where: { id },
      include: {
        items: true,
        lead: {
          include: {
            assigned_rep: {
              select: { id: true, name: true, email: true, phone_whatsapp: true },
            },
          },
        },
        created_by_rep: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    if (!proforma) {
      return NextResponse.json(
        { error: "Proforma Invoice not found." },
        { status: 404 }
      );
    }

    if (
      actor.role === "SALESPERSON" &&
      proforma.lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const settings = await getEffectiveSettings();
    return NextResponse.json({
      actor,
      proforma,
      seller: {
        legal_name: settings.seller_legal_name,
        gstin: settings.seller_gstin,
        address: settings.seller_address,
        state_code: settings.seller_state_code,
      },
    });
  } catch (err) {
    console.error("[GET /api/proforma/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to load Proforma Invoice." },
      { status: 500 }
    );
  }
}

const lineItemSchema = z.object({
  product_id: z.string().nullable().optional(),
  item_name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(500).nullable().optional(),
  hsn_sac_code: z.string().trim().min(2).max(20),
  quantity: z.coerce.number().positive(),
  unit: z.nativeEnum(ProductUnit).default(ProductUnit.NOS),
  unit_price: z.coerce.number().min(0),
  discount_percent: z.coerce.number().min(0).max(100).default(0),
  tax_rate: z.coerce.number().min(0).max(28).default(18),
});

const patchProformaSchema = z.object({
  issue_date: z.string().optional(),
  valid_until: z.string().optional(),
  status: z.nativeEnum(ProformaStatus).optional(),
  seller_state_code: z.string().trim().min(2).max(4).optional(),
  buyer_state_code: z.string().trim().min(2).max(4).optional(),
  payment_terms: z.string().max(1000).nullable().optional(),
  delivery_terms: z.string().max(1000).nullable().optional(),
  bank_details: z.string().max(1500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  items: z.array(lineItemSchema).min(1).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.proformaInvoice.findUnique({
      where: { id },
      include: {
        lead: true,
        items: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Proforma Invoice not found." },
        { status: 404 }
      );
    }

    if (
      actor.role === "SALESPERSON" &&
      existing.lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Status Locking rule
    if (
      existing.status === ProformaStatus.CONVERTED_TO_ORDER ||
      existing.status === ProformaStatus.CANCELLED
    ) {
      return NextResponse.json(
        {
          error: `Proforma Invoice is locked (${existing.status}) and cannot be modified. Duplicate it into a new DRAFT instead.`,
        },
        { status: 409 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = patchProformaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const sellerState = d.seller_state_code ?? existing.seller_state_code;
    const buyerState = d.buyer_state_code ?? existing.buyer_state_code;

    const rawItems =
      d.items ??
      existing.items.map((item) => ({
        product_id: item.product_id,
        item_name: item.item_name,
        description: item.description,
        hsn_sac_code: item.hsn_sac_code,
        quantity: Number(item.quantity),
        unit: item.unit,
        unit_price: Number(item.unit_price),
        discount_percent: Number(item.discount_percent),
        tax_rate: item.tax_rate,
      }));

    const computed = computeProformaTaxes(rawItems, sellerState, buyerState);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.proformaItem.deleteMany({ where: { proforma_id: id } });

      return tx.proformaInvoice.update({
        where: { id },
        data: {
          ...(d.issue_date ? { issue_date: new Date(d.issue_date) } : {}),
          ...(d.valid_until ? { valid_until: new Date(d.valid_until) } : {}),
          ...(d.status !== undefined ? { status: d.status } : {}),
          seller_state_code: sellerState,
          buyer_state_code: buyerState,
          subtotal: computed.subtotal,
          cgst_total: computed.cgst_total,
          sgst_total: computed.sgst_total,
          igst_total: computed.igst_total,
          round_off: computed.round_off,
          grand_total: computed.grand_total,
          ...(d.payment_terms !== undefined
            ? { payment_terms: d.payment_terms }
            : {}),
          ...(d.delivery_terms !== undefined
            ? { delivery_terms: d.delivery_terms }
            : {}),
          ...(d.bank_details !== undefined
            ? { bank_details: d.bank_details }
            : {}),
          ...(d.notes !== undefined ? { notes: d.notes } : {}),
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
    });

    return NextResponse.json({ proforma: updated });
  } catch (err) {
    console.error("[PATCH /api/proforma/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update Proforma Invoice." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actor.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can delete Proforma Invoices." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    await prisma.proformaInvoice.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/proforma/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to delete Proforma Invoice." },
      { status: 500 }
    );
  }
}
