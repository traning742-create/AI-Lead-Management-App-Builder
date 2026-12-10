import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LeadStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { triggerOutboundAICall } from "@/lib/voice-ai";
import { getCurrentAdminSession } from "@/lib/auth";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";

const updateLeadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(120).optional(),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid Indian (+91) or E.164 phone number.",
    })
    .optional(),
  email: z.string().trim().email("Enter a valid email address.").max(160).optional(),
  interest: z.string().trim().min(2).max(200).optional(),
  status: z.nativeEnum(LeadStatus).optional(),
  assigned_rep_id: z.string().nullable().optional(),
  rep_notes: z.string().max(2000).nullable().optional(),
  custom_fields: z.record(z.string().max(500)).nullable().optional(),
  gclid: z.string().trim().max(255).nullable().optional(),
  utm_source: z.string().trim().max(150).nullable().optional(),
  utm_medium: z.string().trim().max(150).nullable().optional(),
  utm_campaign: z.string().trim().max(150).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = updateLeadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updateData: Record<string, unknown> = {};
    if (d.name !== undefined) updateData.name = d.name;
    if (d.phone !== undefined) updateData.phone = normalizePhoneE164(d.phone);
    if (d.email !== undefined) updateData.email = d.email.toLowerCase();
    if (d.interest !== undefined) updateData.interest = d.interest;
    if (d.status !== undefined) updateData.status = d.status;
    if (d.assigned_rep_id !== undefined) updateData.assigned_rep_id = d.assigned_rep_id || null;
    if (d.rep_notes !== undefined) updateData.rep_notes = d.rep_notes;
    if (d.custom_fields !== undefined) {
      updateData.custom_fields = d.custom_fields
        ? (d.custom_fields as Prisma.InputJsonValue)
        : Prisma.JsonNull;
    }
    if (d.gclid !== undefined) updateData.gclid = d.gclid || null;
    if (d.utm_source !== undefined) updateData.utm_source = d.utm_source || null;
    if (d.utm_medium !== undefined) updateData.utm_medium = d.utm_medium || null;
    if (d.utm_campaign !== undefined) updateData.utm_campaign = d.utm_campaign || null;

    const updated = await prisma.lead.update({
      where: { id },
      data: updateData,
      include: {
        assigned_rep: {
          select: {
            id: true,
            name: true,
            email: true,
            phone_whatsapp: true,
            is_active: true,
            last_assigned_at: true,
            created_at: true,
          },
        },
        call_logs: { orderBy: { created_at: "desc" } },
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("[PATCH /api/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500 }
    );
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    const callResult = await triggerOutboundAICall({
      leadId: lead.id,
      name: lead.name,
      phone: lead.phone,
      interest: lead.interest,
    });

    if (callResult.triggered) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { status: LeadStatus.CALLING },
      });
    }

    return NextResponse.json({ call: callResult });
  } catch (err) {
    console.error("[POST /api/leads/[id]] Retry call error:", err);
    return NextResponse.json(
      { error: "Failed to trigger outbound AI call." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const { id } = await context.params;
    await prisma.lead.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to delete lead." },
      { status: 500 }
    );
  }
}
