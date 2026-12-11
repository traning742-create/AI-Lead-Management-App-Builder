import { prisma } from "@/lib/prisma";
import {
  DEFAULT_LEAD_FORM_CONFIG,
  normalizeLeadFormConfig,
  type LeadFormConfig,
} from "@/lib/lead-form-config";

export const DEFAULT_BRAND_NAME = "VoiceQualify AI";
export const DEFAULT_HERO_TITLE =
  "Qualify Every Ad Lead by AI Voice Call in 15 Seconds.";
export const DEFAULT_HERO_SUBTITLE =
  "Stop letting Google Ads leads go cold. The moment a prospect submits this form, our AI voice agent calls their +91 number via Plivo/Exotel SIP, verifies budget & timeline, scores the transcript with GPT-4o-mini, and routes hot buyers to your sales team.";
export const DEFAULT_CTA_TEXT = "Get Instant AI Callback";

export const DEFAULT_SERVICE_INTERESTS = [
  "AI Voice Qualification & CRM Automation",
  "Google Ads High-Intent Lead Funnel",
  "WhatsApp & Round-Robin Sales Routing",
  "Enterprise Plivo/Exotel SIP Voice Stack",
  "Custom Growth Consulting",
];

export const DEFAULT_SYSTEM_PROMPT =
  "You are Ananya, a polite and concise AI qualification specialist calling on behalf of our solutions team in India. Confirm the lead just submitted an inquiry, verify their business need, confirm whether they have an active budget and a timeline under 3 months, and keep the call natural and under 90 seconds.";

export const DEFAULT_QUALIFYING_QUESTIONS = [
  "Could you briefly share what specific service or solution you are looking to implement?",
  "Do you have an allocated budget ready for this project?",
  "Are you hoping to get started within the next 3 months?",
  "Are you the decision-maker for evaluating and approving this?",
];

export const DEFAULT_QUALIFICATION_CRITERIA =
  "Mark as QUALIFIED only if the prospect confirms: (1) an active or realistic budget, (2) an implementation timeline under 3 months, and (3) genuine commercial intent. Disqualify students, job seekers, spam, wrong numbers, or prospects with no budget or timeline beyond 3 months.";

export const DEFAULT_SELLER_LEGAL_NAME = "VoiceQualify Technologies Pvt. Ltd.";
export const DEFAULT_SELLER_GSTIN = "07AAACV1234F1Z5";
export const DEFAULT_SELLER_ADDRESS =
  "Level 4, Tower B, Cyber Hub, New Delhi - 110001";
export const DEFAULT_SELLER_STATE_CODE = "07";
export const DEFAULT_PAYMENT_TERMS =
  "100% advance via NEFT / RTGS / UPI prior to order confirmation.";
export const DEFAULT_DELIVERY_TERMS =
  "Delivery / Onboarding within 5-7 business days from receipt of payment.";
export const DEFAULT_BANK_DETAILS =
  "Bank: HDFC Bank Ltd | A/C Name: VoiceQualify Technologies Pvt. Ltd. | A/C No: 50200012345678 | IFSC: HDFC0000001 | Branch: Connaught Place, New Delhi";

export interface EffectiveSettings {
  id: string;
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
  voice_provider: "retell" | "vapi";
  voice_agent_id: string;
  voice_from_number: string;
  sip_trunk_provider: string;
  lead_form_config: LeadFormConfig;
  seller_legal_name: string;
  seller_gstin: string;
  seller_address: string;
  seller_state_code: string;
  default_payment_terms: string;
  default_delivery_terms: string;
  default_bank_details: string;
}

export async function getEffectiveSettings(): Promise<EffectiveSettings> {
  try {
    const row = await prisma.qualificationSettings.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        brand_name: DEFAULT_BRAND_NAME,
        hero_title: DEFAULT_HERO_TITLE,
        hero_subtitle: DEFAULT_HERO_SUBTITLE,
        cta_text: DEFAULT_CTA_TEXT,
        service_interests: DEFAULT_SERVICE_INTERESTS,
        google_ads_id: "",
        google_ads_conversion_label: "",
        ga4_measurement_id: "",
        system_prompt: DEFAULT_SYSTEM_PROMPT,
        qualifying_questions: DEFAULT_QUALIFYING_QUESTIONS,
        qualification_criteria: DEFAULT_QUALIFICATION_CRITERIA,
        whatsapp_webhook_url: process.env.WHATSAPP_WEBHOOK_URL || "",
        slack_webhook_url: process.env.SLACK_WEBHOOK_URL || "",
        voice_provider:
          process.env.VOICE_AI_PROVIDER?.toLowerCase() === "vapi" ? "vapi" : "retell",
        voice_agent_id: process.env.VOICE_AGENT_ID || "",
        voice_from_number: process.env.VOICE_FROM_NUMBER || "+918040000000",
        sip_trunk_provider: process.env.SIP_TRUNK_PROVIDER || "exotel",
        lead_form_config: JSON.parse(JSON.stringify(DEFAULT_LEAD_FORM_CONFIG)),
      },
    });

    const questions = Array.isArray(row.qualifying_questions)
      ? row.qualifying_questions.map((q) => String(q)).filter(Boolean)
      : DEFAULT_QUALIFYING_QUESTIONS;

    const interests =
      Array.isArray(row.service_interests) && row.service_interests.length > 0
        ? row.service_interests.map((s) => String(s)).filter(Boolean)
        : DEFAULT_SERVICE_INTERESTS;

    const provider =
      (row.voice_provider || process.env.VOICE_AI_PROVIDER || "retell").toLowerCase() === "vapi"
        ? "vapi"
        : "retell";

    return {
      id: row.id,
      brand_name: row.brand_name || DEFAULT_BRAND_NAME,
      hero_title: row.hero_title || DEFAULT_HERO_TITLE,
      hero_subtitle: row.hero_subtitle || DEFAULT_HERO_SUBTITLE,
      cta_text: row.cta_text || DEFAULT_CTA_TEXT,
      service_interests: interests,
      google_ads_id: row.google_ads_id || "",
      google_ads_conversion_label: row.google_ads_conversion_label || "",
      ga4_measurement_id: row.ga4_measurement_id || "",
      system_prompt: row.system_prompt || DEFAULT_SYSTEM_PROMPT,
      qualifying_questions: questions,
      qualification_criteria: row.qualification_criteria || DEFAULT_QUALIFICATION_CRITERIA,
      whatsapp_webhook_url: row.whatsapp_webhook_url || process.env.WHATSAPP_WEBHOOK_URL || "",
      slack_webhook_url: row.slack_webhook_url || process.env.SLACK_WEBHOOK_URL || "",
      voice_provider: provider,
      voice_agent_id: row.voice_agent_id || process.env.VOICE_AGENT_ID || "",
      voice_from_number: row.voice_from_number || process.env.VOICE_FROM_NUMBER || "+918040000000",
      sip_trunk_provider: row.sip_trunk_provider || process.env.SIP_TRUNK_PROVIDER || "exotel",
      lead_form_config: normalizeLeadFormConfig(row.lead_form_config),
      seller_legal_name: row.seller_legal_name || DEFAULT_SELLER_LEGAL_NAME,
      seller_gstin: row.seller_gstin || DEFAULT_SELLER_GSTIN,
      seller_address: row.seller_address || DEFAULT_SELLER_ADDRESS,
      seller_state_code: row.seller_state_code || DEFAULT_SELLER_STATE_CODE,
      default_payment_terms: row.default_payment_terms || DEFAULT_PAYMENT_TERMS,
      default_delivery_terms: row.default_delivery_terms || DEFAULT_DELIVERY_TERMS,
      default_bank_details: row.default_bank_details || DEFAULT_BANK_DETAILS,
    };
  } catch (err) {
    console.error("[getEffectiveSettings] Database unreachable, falling back to defaults:", err);
    return {
      id: "default",
      brand_name: DEFAULT_BRAND_NAME,
      hero_title: DEFAULT_HERO_TITLE,
      hero_subtitle: DEFAULT_HERO_SUBTITLE,
      cta_text: DEFAULT_CTA_TEXT,
      service_interests: DEFAULT_SERVICE_INTERESTS,
      google_ads_id: "",
      google_ads_conversion_label: "",
      ga4_measurement_id: "",
      system_prompt: DEFAULT_SYSTEM_PROMPT,
      qualifying_questions: DEFAULT_QUALIFYING_QUESTIONS,
      qualification_criteria: DEFAULT_QUALIFICATION_CRITERIA,
      whatsapp_webhook_url: process.env.WHATSAPP_WEBHOOK_URL || "",
      slack_webhook_url: process.env.SLACK_WEBHOOK_URL || "",
      voice_provider:
        process.env.VOICE_AI_PROVIDER?.toLowerCase() === "vapi" ? "vapi" : "retell",
      voice_agent_id: process.env.VOICE_AGENT_ID || "",
      voice_from_number: process.env.VOICE_FROM_NUMBER || "+918040000000",
      sip_trunk_provider: process.env.SIP_TRUNK_PROVIDER || "exotel",
      lead_form_config: DEFAULT_LEAD_FORM_CONFIG,
      seller_legal_name: DEFAULT_SELLER_LEGAL_NAME,
      seller_gstin: DEFAULT_SELLER_GSTIN,
      seller_address: DEFAULT_SELLER_ADDRESS,
      seller_state_code: DEFAULT_SELLER_STATE_CODE,
      default_payment_terms: DEFAULT_PAYMENT_TERMS,
      default_delivery_terms: DEFAULT_DELIVERY_TERMS,
      default_bank_details: DEFAULT_BANK_DETAILS,
    };
  }
}
