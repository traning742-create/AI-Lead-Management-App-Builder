import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";
import { getCurrentAdminSession, hashPassword } from "@/lib/auth";
import { normalizeLeadFormConfig } from "@/lib/lead-form-config";

const settingsSchema = z.object({
  brand_name: z.string().trim().min(2).max(100).optional(),
  hero_title: z.string().trim().min(5).max(240).optional(),
  hero_subtitle: z.string().trim().min(10).max(600).optional(),
  cta_text: z.string().trim().min(2).max(80).optional(),
  service_interests: z.array(z.string().trim().min(2)).min(1).optional(),
  google_ads_id: z.string().trim().max(80).optional().nullable(),
  google_ads_conversion_label: z.string().trim().max(120).optional().nullable(),
  ga4_measurement_id: z.string().trim().max(80).optional().nullable(),
  system_prompt: z.string().trim().min(10, "System prompt cannot be empty."),
  qualifying_questions: z
    .array(z.string().trim().min(3))
    .min(1, "Add at least one qualifying question."),
  qualification_criteria: z
    .string()
    .trim()
    .min(10, "Qualification criteria cannot be empty."),
  whatsapp_webhook_url: z.string().trim().optional().nullable(),
  slack_webhook_url: z.string().trim().optional().nullable(),
  voice_provider: z.enum(["retell", "vapi"]).optional().default("retell"),
  voice_agent_id: z.string().trim().optional().nullable(),
  voice_from_number: z.string().trim().optional().nullable(),
  sip_trunk_provider: z
    .enum(["exotel", "plivo", "twilio", "custom"])
    .optional()
    .default("exotel"),
  lead_form_config: z.unknown().optional(),
  seller_legal_name: z.string().trim().min(2).max(200).optional(),
  seller_gstin: z.string().trim().max(20).optional(),
  seller_address: z.string().trim().max(400).optional(),
  seller_state_code: z.string().trim().max(4).optional(),
  default_payment_terms: z.string().trim().max(500).optional(),
  default_delivery_terms: z.string().trim().max(500).optional(),
  default_bank_details: z.string().trim().max(800).optional(),
  new_admin_password: z
    .string()
    .min(6, "New admin password must be at least 6 characters.")
    .max(100)
    .optional()
    .or(z.literal("")),
});

export async function GET() {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const settings = await getEffectiveSettings();
    return NextResponse.json({ settings });
  } catch (err) {
    console.error("[GET /api/settings] Error:", err);
    return NextResponse.json(
      { error: "Failed to load qualification settings." },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = settingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const current = await getEffectiveSettings();

    const payload: Record<string, unknown> = {
      brand_name: d.brand_name ?? current.brand_name,
      hero_title: d.hero_title ?? current.hero_title,
      hero_subtitle: d.hero_subtitle ?? current.hero_subtitle,
      cta_text: d.cta_text ?? current.cta_text,
      service_interests: d.service_interests ?? current.service_interests,
      google_ads_id: d.google_ads_id ?? "",
      google_ads_conversion_label: d.google_ads_conversion_label ?? "",
      ga4_measurement_id: d.ga4_measurement_id ?? "",
      system_prompt: d.system_prompt,
      qualifying_questions: d.qualifying_questions,
      qualification_criteria: d.qualification_criteria,
      whatsapp_webhook_url: d.whatsapp_webhook_url || "",
      slack_webhook_url: d.slack_webhook_url || "",
      voice_provider: d.voice_provider,
      voice_agent_id: d.voice_agent_id || "",
      voice_from_number: d.voice_from_number || "+918040000000",
      sip_trunk_provider: d.sip_trunk_provider,
      lead_form_config: JSON.parse(
        JSON.stringify(
          d.lead_form_config !== undefined
            ? normalizeLeadFormConfig(d.lead_form_config)
            : current.lead_form_config
        )
      ),
      seller_legal_name: d.seller_legal_name ?? current.seller_legal_name,
      seller_gstin: d.seller_gstin ?? current.seller_gstin,
      seller_address: d.seller_address ?? current.seller_address,
      seller_state_code: d.seller_state_code ?? current.seller_state_code,
      default_payment_terms:
        d.default_payment_terms ?? current.default_payment_terms,
      default_delivery_terms:
        d.default_delivery_terms ?? current.default_delivery_terms,
      default_bank_details:
        d.default_bank_details ?? current.default_bank_details,
    };

    if (d.new_admin_password && d.new_admin_password.trim().length >= 6) {
      payload.admin_password_hash = hashPassword(d.new_admin_password.trim());
    }

    await prisma.qualificationSettings.upsert({
      where: { id: "default" },
      update: payload,
      create: {
        id: "default",
        ...(payload as {
          brand_name: string;
          hero_title: string;
          hero_subtitle: string;
          cta_text: string;
          service_interests: string[];
          google_ads_id: string;
          google_ads_conversion_label: string;
          ga4_measurement_id: string;
          system_prompt: string;
          qualifying_questions: string[];
          qualification_criteria: string;
          whatsapp_webhook_url: string;
          slack_webhook_url: string;
          voice_provider: string;
          voice_agent_id: string;
          voice_from_number: string;
          sip_trunk_provider: string;
          lead_form_config?: Prisma.InputJsonValue;
          admin_password_hash?: string;
        }),
      },
    });

    const refreshed = await getEffectiveSettings();
    return NextResponse.json({
      settings: refreshed,
      passwordUpdated: Boolean(d.new_admin_password?.trim()),
    });
  } catch (err) {
    console.error("[PUT /api/settings] Error:", err);
    return NextResponse.json(
      { error: "Failed to save qualification settings." },
      { status: 500 }
    );
  }
}
