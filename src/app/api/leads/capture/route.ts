import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LeadStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";
import { triggerOutboundAICall } from "@/lib/voice-ai";
import { getEffectiveSettings } from "@/lib/settings";

const captureSchema = z.object({
  name: z.string().trim().min(2, "Full name is required (at least 2 characters).").max(120),
  phone: z
    .string()
    .trim()
    .min(8, "Valid phone number is required.")
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid 10-digit Indian mobile (+91) or E.164 phone number.",
    }),
  email: z.string().trim().max(160).optional().nullable(),
  interest: z.string().trim().max(200).optional().nullable(),
  custom_fields: z.record(z.string().max(500)).optional().nullable(),
  gclid: z.string().trim().max(255).optional().nullable(),
  utm_source: z.string().trim().max(150).optional().nullable(),
  utm_medium: z.string().trim().max(150).optional().nullable(),
  utm_campaign: z.string().trim().max(150).optional().nullable(),
  consent: z.literal(true, {
    errorMap: () => ({
      message: "You must agree to receive automated AI voice calls and WhatsApp updates.",
    }),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = captureSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Validation failed.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const settings = await getEffectiveSettings();
    const formCfg = settings.lead_form_config;

    // Validate email according to customized form config
    const rawEmail = (data.email || "").trim().toLowerCase();
    if (formCfg.show_email && formCfg.email_required && !rawEmail) {
      return NextResponse.json(
        { error: `${formCfg.email_label} is required.` },
        { status: 400 }
      );
    }
    if (rawEmail && !z.string().email().safeParse(rawEmail).success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Validate enabled required custom fields
    const incomingCustom = data.custom_fields || {};
    const sanitizedCustom: Record<string, string> = {};
    for (const field of formCfg.custom_fields) {
      if (!field.enabled) continue;
      const val = (incomingCustom[field.key] || "").trim();
      if (field.required && !val) {
        return NextResponse.json(
          { error: `${field.label} is required.` },
          { status: 400 }
        );
      }
      if (val) {
        sanitizedCustom[field.key] = val;
      }
    }

    const normalizedPhone = normalizePhoneE164(data.phone);
    const resolvedInterest =
      (data.interest || "").trim() ||
      settings.service_interests[0] ||
      "General Inquiry";

    // 1. Save lead immediately with status NEW
    const lead = await prisma.lead.create({
      data: {
        name: data.name,
        phone: normalizedPhone,
        email: rawEmail,
        interest: resolvedInterest,
        custom_fields:
          Object.keys(sanitizedCustom).length > 0
            ? (sanitizedCustom as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        gclid: data.gclid || null,
        utm_source: data.utm_source || null,
        utm_medium: data.utm_medium || null,
        utm_campaign: data.utm_campaign || null,
        consent_given: true,
        status: LeadStatus.NEW,
      },
    });

    // 2. Immediately trigger outbound AI voice call
    const callResult = await triggerOutboundAICall({
      leadId: lead.id,
      name: lead.name,
      phone: lead.phone,
      interest: lead.interest,
    });

    let updatedLead = lead;

    // 3. If call initiated, update status to CALLING
    if (callResult.triggered) {
      updatedLead = await prisma.lead.update({
        where: { id: lead.id },
        data: { status: LeadStatus.CALLING },
      });
    }

    return NextResponse.json(
      {
        success: true,
        lead: updatedLead,
        call: {
          triggered: callResult.triggered,
          provider: callResult.provider,
          external_call_id: callResult.externalCallId ?? null,
          note:
            callResult.skippedReason ??
            callResult.error ??
            "AI outbound call initiated. Expect a ring within 10-15 seconds.",
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/leads/capture] Unexpected error:", err);
    return NextResponse.json(
      { error: "Failed to process lead capture request." },
      { status: 500 }
    );
  }
}
