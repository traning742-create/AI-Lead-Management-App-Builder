import { NextRequest, NextResponse } from "next/server";
import { ActivityType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import { getEffectiveSettings } from "@/lib/settings";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";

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
    const lead = await prisma.lead.findUnique({
      where: { id },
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
        call_logs: {
          orderBy: { created_at: "desc" },
        },
        activities: {
          orderBy: { created_at: "desc" },
          include: {
            rep: {
              select: { id: true, name: true },
            },
          },
        },
        proforma_invoices: {
          orderBy: { created_at: "desc" },
          include: {
            _count: {
              select: { items: true },
            },
          },
        },
      },
    });

    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (
      actor.role === "SALESPERSON" &&
      lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [reps, settings] = await Promise.all([
      actor.role === "ADMIN"
        ? prisma.salesRep.findMany({
            select: { id: true, name: true, email: true, is_active: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      getEffectiveSettings(),
    ]);

    return NextResponse.json({
      actor,
      lead,
      reps,
      sellerStateCode: settings.seller_state_code,
    });
  } catch (err) {
    console.error("[GET /api/crm/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to load lead workspace." },
      { status: 500 }
    );
  }
}

const patchCrmLeadSchema = z.object({
  company_name: z.string().trim().max(180).nullable().optional(),
  contact_person: z.string().trim().min(2).max(120).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid Indian (+91) or E.164 phone number.",
    })
    .optional(),
  email: z.string().trim().email().max(160).or(z.literal("")).optional(),
  interest: z.string().trim().max(200).optional(),
  gstin: z.string().trim().max(20).nullable().optional(),
  billing_address: z.string().trim().max(500).nullable().optional(),
  shipping_address: z.string().trim().max(500).nullable().optional(),
  state_code: z.string().trim().max(4).nullable().optional(),
  source: z.string().trim().max(120).nullable().optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  assigned_rep_id: z.string().nullable().optional(),
  rep_notes: z.string().max(2000).nullable().optional(),
  next_followup_date: z.string().nullable().optional(),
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
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (
      actor.role === "SALESPERSON" &&
      existing.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const parsed = patchCrmLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const data: Record<string, unknown> = {};

    if (d.company_name !== undefined) data.company_name = d.company_name || null;
    if (d.contact_person !== undefined) {
      data.contact_person = d.contact_person;
      if (d.name === undefined) data.name = d.contact_person;
    }
    if (d.name !== undefined) data.name = d.name;
    if (d.phone !== undefined) data.phone = normalizePhoneE164(d.phone);
    if (d.email !== undefined) data.email = d.email.toLowerCase();
    if (d.interest !== undefined) data.interest = d.interest;
    if (d.gstin !== undefined) data.gstin = d.gstin ? d.gstin.toUpperCase() : null;
    if (d.billing_address !== undefined) data.billing_address = d.billing_address || null;
    if (d.shipping_address !== undefined) data.shipping_address = d.shipping_address || null;
    if (d.state_code !== undefined) data.state_code = d.state_code || null;
    if (d.source !== undefined) data.source = d.source || null;
    if (d.status !== undefined) data.status = d.status;
    if (d.rep_notes !== undefined) data.rep_notes = d.rep_notes;
    if (d.next_followup_date !== undefined) {
      data.next_followup_date = d.next_followup_date
        ? new Date(d.next_followup_date)
        : null;
    }

    if (actor.role === "ADMIN" && d.assigned_rep_id !== undefined) {
      data.assigned_rep_id = d.assigned_rep_id || null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({
        where: { id },
        data,
      });

      if (d.status !== undefined && d.status !== existing.status) {
        await tx.leadActivity.create({
          data: {
            lead_id: id,
            rep_id: actor.role === "SALESPERSON" ? actor.repId : null,
            actor_role: actor.role,
            actor_name: actor.name,
            activity_type: ActivityType.STATUS_CHANGE,
            summary: `Status changed from ${existing.status} to ${d.status}`,
          },
        });
      }

      return lead;
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("[PATCH /api/crm/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500 }
    );
  }
}
