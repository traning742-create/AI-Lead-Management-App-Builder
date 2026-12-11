import { NextRequest, NextResponse } from "next/server";
import { LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const repParam = searchParams.get("repId");
    const followupParam = searchParams.get("followup"); // "due" | "upcoming" | "all"
    const q = searchParams.get("q")?.trim();

    const whereClause: Record<string, unknown> = {};

    // Role-based scoping
    if (actor.role === "SALESPERSON") {
      whereClause.assigned_rep_id = actor.repId;
    } else if (repParam && repParam !== "ALL") {
      whereClause.assigned_rep_id = repParam === "UNASSIGNED" ? null : repParam;
    }

    if (
      statusParam &&
      statusParam !== "ALL" &&
      Object.values(LeadStatus).includes(statusParam as LeadStatus)
    ) {
      whereClause.status = statusParam as LeadStatus;
    }

    if (followupParam === "due") {
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);
      whereClause.next_followup_date = { lte: endOfToday };
    } else if (followupParam === "upcoming") {
      whereClause.next_followup_date = { not: null };
    }

    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { company_name: { contains: q, mode: "insensitive" } },
        { contact_person: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { gstin: { contains: q, mode: "insensitive" } },
      ];
    }

    const [leads, reps] = await Promise.all([
      prisma.lead.findMany({
        where: whereClause,
        include: {
          assigned_rep: {
            select: {
              id: true,
              name: true,
              email: true,
              phone_whatsapp: true,
              is_active: true,
            },
          },
          _count: {
            select: {
              activities: true,
              proforma_invoices: true,
            },
          },
        },
        orderBy: { updated_at: "desc" },
      }),
      actor.role === "ADMIN"
        ? prisma.salesRep.findMany({
            select: {
              id: true,
              name: true,
              email: true,
              is_active: true,
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      actor,
      leads,
      reps,
    });
  } catch (err) {
    console.error("[GET /api/crm/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to load CRM leads." },
      { status: 500 }
    );
  }
}

const createCrmLeadSchema = z.object({
  company_name: z.string().trim().max(180).optional().nullable(),
  contact_person: z.string().trim().min(2, "Contact person is required.").max(120),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid Indian (+91) or E.164 phone number.",
    }),
  email: z.string().trim().email("Valid email is required.").max(160).or(z.literal("")),
  interest: z.string().trim().max(200).optional(),
  gstin: z.string().trim().max(20).optional().nullable(),
  billing_address: z.string().trim().max(500).optional().nullable(),
  shipping_address: z.string().trim().max(500).optional().nullable(),
  state_code: z.string().trim().max(4).optional().nullable(),
  source: z.string().trim().max(120).optional().nullable(),
  status: z.nativeEnum(LeadStatus).optional().default(LeadStatus.NEW),
  assigned_rep_id: z.string().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  next_followup_date: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createCrmLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid CRM lead payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const assignedRepId =
      actor.role === "SALESPERSON"
        ? actor.repId
        : d.assigned_rep_id || null;

    const lead = await prisma.lead.create({
      data: {
        name: d.contact_person,
        contact_person: d.contact_person,
        company_name: d.company_name || null,
        phone: normalizePhoneE164(d.phone),
        email: (d.email || "").toLowerCase(),
        interest: d.interest || d.company_name || "B2B Inquiry",
        gstin: d.gstin ? d.gstin.toUpperCase() : null,
        billing_address: d.billing_address || null,
        shipping_address: d.shipping_address || d.billing_address || null,
        state_code: d.state_code || null,
        source: d.source || (actor.role === "SALESPERSON" ? "sales_crm" : "admin_crm"),
        status: d.status,
        assigned_rep_id: assignedRepId,
        rep_notes: d.notes || null,
        next_followup_date: d.next_followup_date
          ? new Date(d.next_followup_date)
          : null,
        consent_given: true,
      },
    });

    return NextResponse.json({ lead }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/crm/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to create CRM lead." },
      { status: 500 }
    );
  }
}
