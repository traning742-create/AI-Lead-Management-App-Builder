import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";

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
  sip_trunk_provider: z.enum(["exotel", "plivo", "twilio", "custom"]).optional().default("exotel"),
});

export async function GET() {
  try {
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

    const payload = {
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
    };

    const updated = await prisma.qualificationSettings.upsert({
      where: { id: "default" },
      update: payload,
      create: {
        id: "default",
        ...payload,
      },
    });

    return NextResponse.json({ settings: updated });
  } catch (err) {
    console.error("[PUT /api/settings] Error:", err);
    return NextResponse.json(
      { error: "Failed to save qualification settings." },
      { status: 500 }
    );
  }
}
