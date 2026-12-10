import { NextRequest, NextResponse } from "next/server";
import { LeadStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentRepSession } from "@/lib/auth";
import { getEffectiveSettings } from "@/lib/settings";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";
import { triggerOutboundAICall } from "@/lib/voice-ai";

export async function GET() {
  try {
    const session = await getCurrentRepSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const settings = await getEffectiveSettings();
    return NextResponse.json({
      lead_form_config: settings.lead_form_config,
      service_interests: settings.service_interests,
    });
  } catch (err) {
    console.error("[GET /api/rep/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to load form config." },
      { status: 500 }
    );
  }
}

const repCreateLeadSchema = z.object({
  name: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid Indian (+91) or E.164 phone number.",
    }),
  email: z.string().trim().max(160).optional().nullable(),
  interest: z.string().trim().max(200).optional().nullable(),
  status: z
    .enum([LeadStatus.NEW, LeadStatus.QUALIFIED, LeadStatus.CONTACTED])
    .optional()
    .default(LeadStatus.CONTACTED),
  rep_notes: z.string().max(2000).optional().nullable(),
  custom_fields: z.record(z.string().max(500)).optional().nullable(),
  trigger_ai_call: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentRepSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = repCreateLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lead data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const rawEmail = (d.email || "").trim().toLowerCase();
    if (rawEmail && !z.string().email().safeParse(rawEmail).success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    const incomingCustom = d.custom_fields || {};
    const sanitizedCustom: Record<string, string> = {};
    for (const field of settings.lead_form_config.custom_fields) {
      if (!field.enabled) continue;
      const val = (incomingCustom[field.key] || "").trim();
      if (field.required && !val) {
        return NextResponse.json(
          { error: `${field.label} is required.` },
          { status: 400 }
        );
      }
      if (val) sanitizedCustom[field.key] = val;
    }

    let lead = await prisma.lead.create({
      data: {
        name: d.name,
        phone: normalizePhoneE164(d.phone),
        email: rawEmail,
        interest:
          (d.interest || "").trim() ||
          settings.service_interests[0] ||
          "General Inquiry",
        status: d.status,
        assigned_rep_id: session.repId,
        rep_notes: d.rep_notes || null,
        custom_fields:
          Object.keys(sanitizedCustom).length > 0
            ? (sanitizedCustom as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        utm_source: "sales_rep_portal",
        consent_given: true,
      },
      include: {
        call_logs: true,
      },
    });

    if (d.trigger_ai_call) {
      const callRes = await triggerOutboundAICall({
        leadId: lead.id,
        name: lead.name,
        phone: lead.phone,
        interest: lead.interest,
      });
      if (callRes.triggered) {
        lead = await prisma.lead.update({
          where: { id: lead.id },
          data: { status: LeadStatus.CALLING },
          include: { call_logs: true },
        });
      }
    }

    return NextResponse.json({ lead }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/rep/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to create lead." },
      { status: 500 }
    );
  }
}
