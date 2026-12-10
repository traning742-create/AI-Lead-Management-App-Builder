"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  PhoneCall,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { CustomFieldsInputs } from "@/components/CustomFieldsInputs";
import {
  DEFAULT_LEAD_FORM_CONFIG,
  type LeadFormConfig,
} from "@/lib/lead-form-config";

const DEFAULT_INTERESTS = [
  "AI Voice Qualification & CRM Automation",
  "Google Ads High-Intent Lead Funnel",
  "WhatsApp & Round-Robin Sales Routing",
  "Enterprise Plivo/Exotel SIP Voice Stack",
  "Custom Growth Consulting",
];

interface LeadCaptureFormProps {
  ctaText?: string;
  serviceInterests?: string[];
  formConfig?: LeadFormConfig;
  googleAdsId?: string;
  googleAdsConversionLabel?: string;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

interface CaptureResponse {
  success?: boolean;
  error?: string;
  lead?: {
    id: string;
    name: string;
    phone: string;
    status: string;
  };
  call?: {
    triggered: boolean;
    provider: string;
    note: string;
  };
}

export function LeadCaptureForm({
  ctaText = "Get Instant AI Callback",
  serviceInterests = DEFAULT_INTERESTS,
  formConfig = DEFAULT_LEAD_FORM_CONFIG,
  googleAdsId,
  googleAdsConversionLabel,
}: LeadCaptureFormProps) {
  const interestsList =
    serviceInterests.length > 0 ? serviceInterests : DEFAULT_INTERESTS;
  const searchParams = useSearchParams();

  const [name, setName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [email, setEmail] = useState("");
  const [interest, setInterest] = useState(interestsList[0]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);

  // Google Ads & UTM attribution fields
  const [gclid, setGclid] = useState("");
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<CaptureResponse | null>(null);

  useEffect(() => {
    setGclid(searchParams.get("gclid") || "");
    setUtmSource(searchParams.get("utm_source") || "");
    setUtmMedium(searchParams.get("utm_medium") || "");
    setUtmCampaign(searchParams.get("utm_campaign") || "");
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!consent) {
      setError("Please check the consent box to receive an instant AI callback.");
      return;
    }

    const cleanedPhone = phoneInput.trim();
    const prefix = formConfig.default_country_code || "+91";
    const formattedPhone = cleanedPhone.startsWith("+")
      ? cleanedPhone
      : `${prefix}${cleanedPhone.replace(/^0+/, "").replace(/\D/g, "")}`;

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: formattedPhone,
          email: formConfig.show_email ? email : "",
          interest: formConfig.show_interest ? interest : interestsList[0],
          custom_fields: customValues,
          gclid: gclid || null,
          utm_source: utmSource || null,
          utm_medium: utmMedium || null,
          utm_campaign: utmCampaign || null,
          consent: true,
        }),
      });

      const data = (await res.json()) as CaptureResponse;
      if (!res.ok) {
        setError(data.error || "Unable to submit your request. Please check your details.");
        return;
      }

      setSubmittedResult(data);

      if (
        typeof window !== "undefined" &&
        typeof window.gtag === "function" &&
        googleAdsId &&
        googleAdsConversionLabel
      ) {
        window.gtag("event", "conversion", {
          send_to: `${googleAdsId}/${googleAdsConversionLabel}`,
        });
      }
    } catch {
      setError("Network error while submitting form. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult?.success && submittedResult.lead) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-xl">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h3 className="text-2xl font-bold text-slate-900">
          Request Received, {submittedResult.lead.name}!
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {submittedResult.call?.triggered
            ? `Our AI Voice Specialist is dialing ${submittedResult.lead.phone} right now. Keep your phone handy — it rings in 10–15 seconds.`
            : submittedResult.call?.note ||
              `Your inquiry on ${submittedResult.lead.phone} has been logged and queued for our team.`}
        </p>

        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5 border border-slate-200">
          <div className="flex justify-between">
            <span className="font-medium text-slate-500">Lead Reference:</span>
            <span className="font-mono text-slate-800">{submittedResult.lead.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="font-medium text-slate-500">Pipeline Status:</span>
            <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 font-semibold text-blue-700">
              {submittedResult.lead.status}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              setName("");
              setPhoneInput("");
              setEmail("");
              setCustomValues({});
              setConsent(false);
            }}
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Submit Another Lead
          </button>
          <Link
            href="/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 transition"
          >
            View in Admin Pipeline
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl"
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" />
            {formConfig.form_badge}
          </span>
          <h2 className="mt-2 text-xl font-bold text-slate-900">
            {formConfig.form_title}
          </h2>
        </div>
        <div className="hidden sm:flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
          <PhoneCall className="h-5 w-5" />
        </div>
      </div>

      {/* Hidden Google Ads & UTM attribution fields */}
      <input type="hidden" name="gclid" value={gclid} />
      <input type="hidden" name="utm_source" value={utmSource} />
      <input type="hidden" name="utm_medium" value={utmMedium} />
      <input type="hidden" name="utm_campaign" value={utmCampaign} />

      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label
            htmlFor="lead-name"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {formConfig.name_label} <span className="text-rose-500">*</span>
          </label>
          <input
            id="lead-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={formConfig.name_placeholder}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="lead-phone"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            {formConfig.phone_label} <span className="text-rose-500">*</span>
          </label>
          <div className="flex rounded-xl border border-slate-300 bg-white focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-500/20 overflow-hidden">
            <span className="inline-flex items-center border-r border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-600 select-none">
              {formConfig.default_country_code || "+91"}
            </span>
            <input
              id="lead-phone"
              type="tel"
              required
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder={formConfig.phone_placeholder}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Enter a 10-digit mobile number (or include +country code).
          </p>
        </div>

        {formConfig.show_email && (
          <div>
            <label
              htmlFor="lead-email"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {formConfig.email_label}{" "}
              {formConfig.email_required && (
                <span className="text-rose-500">*</span>
              )}
            </label>
            <input
              id="lead-email"
              type="email"
              required={formConfig.email_required}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={formConfig.email_placeholder}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        )}

        {formConfig.show_interest && (
          <div>
            <label
              htmlFor="lead-interest"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              {formConfig.interest_label} <span className="text-rose-500">*</span>
            </label>
            <select
              id="lead-interest"
              value={interest}
              onChange={(e) => setInterest(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {interestsList.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        )}

        <CustomFieldsInputs
          fields={formConfig.custom_fields}
          values={customValues}
          onChange={(key, val) =>
            setCustomValues((prev) => ({ ...prev, [key]: val }))
          }
        />

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="text-xs leading-relaxed text-slate-600">
            {formConfig.consent_label}{" "}
            <span className="text-rose-500 font-semibold">*</span>
          </span>
        </label>

        {(gclid || utmSource || utmCampaign) && (
          <div className="rounded-lg bg-indigo-50 px-3 py-2 text-[11px] text-indigo-700 flex flex-wrap gap-x-3 gap-y-1">
            <span className="font-semibold">Attribution Detected:</span>
            {utmSource && <span>utm_source={utmSource}</span>}
            {utmMedium && <span>utm_medium={utmMedium}</span>}
            {utmCampaign && <span>utm_campaign={utmCampaign}</span>}
            {gclid && <span className="truncate max-w-[180px]">gclid={gclid}</span>}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-brand-700 disabled:opacity-60 transition"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Initiating AI Call...
            </>
          ) : (
            <>
              <PhoneCall className="h-4 w-4" />
              {ctaText}
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>TRAI-compliant +91 Plivo/Exotel SIP routing • Zero spam</span>
        </div>
      </div>
    </form>
  );
}
