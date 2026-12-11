"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  Plus,
  Trash2,
  Bot,
  Webhook,
  CheckCircle2,
  Loader2,
  PhoneCall,
  Layout,
  Megaphone,
  Copy,
  ShieldCheck,
  ClipboardList,
  Building2,
} from "lucide-react";
import { INDIAN_GST_STATES } from "@/lib/gst";
import {
  DEFAULT_LEAD_FORM_CONFIG,
  type CustomFieldType,
  type CustomFormField,
  type LeadFormConfig,
} from "@/lib/lead-form-config";

interface SettingsPayload {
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
  sip_trunk_provider: "exotel" | "plivo" | "twilio" | "custom";
  lead_form_config: LeadFormConfig;
  seller_legal_name: string;
  seller_gstin: string;
  seller_address: string;
  seller_state_code: string;
  default_payment_terms: string;
  default_delivery_terms: string;
  default_bank_details: string;
}

export default function QualificationSettingsPage() {
  const [form, setForm] = useState<SettingsPayload>({
    brand_name: "VoiceQualify AI",
    hero_title: "Qualify Every Ad Lead by AI Voice Call in 15 Seconds.",
    hero_subtitle: "",
    cta_text: "Get Instant AI Callback",
    service_interests: [""],
    google_ads_id: "",
    google_ads_conversion_label: "",
    ga4_measurement_id: "",
    system_prompt: "",
    qualifying_questions: [""],
    qualification_criteria: "",
    whatsapp_webhook_url: "",
    slack_webhook_url: "",
    voice_provider: "retell",
    voice_agent_id: "",
    voice_from_number: "+918040000000",
    sip_trunk_provider: "exotel",
    lead_form_config: DEFAULT_LEAD_FORM_CONFIG,
    seller_legal_name: "VoiceQualify Technologies Pvt. Ltd.",
    seller_gstin: "07AAACV1234F1Z5",
    seller_address: "",
    seller_state_code: "07",
    default_payment_terms: "",
    default_delivery_terms: "",
    default_bank_details: "",
  });

  const [interestsText, setInterestsText] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data.settings) {
          const s = data.settings;
          const interests =
            Array.isArray(s.service_interests) && s.service_interests.length > 0
              ? s.service_interests
              : ["AI Voice Qualification & CRM Automation"];
          setInterestsText(interests.join("\n"));
          setForm({
            brand_name: s.brand_name || "VoiceQualify AI",
            hero_title: s.hero_title || "",
            hero_subtitle: s.hero_subtitle || "",
            cta_text: s.cta_text || "Get Instant AI Callback",
            service_interests: interests,
            google_ads_id: s.google_ads_id || "",
            google_ads_conversion_label: s.google_ads_conversion_label || "",
            ga4_measurement_id: s.ga4_measurement_id || "",
            system_prompt: s.system_prompt || "",
            qualifying_questions:
              Array.isArray(s.qualifying_questions) &&
              s.qualifying_questions.length > 0
                ? s.qualifying_questions
                : [""],
            qualification_criteria: s.qualification_criteria || "",
            whatsapp_webhook_url: s.whatsapp_webhook_url || "",
            slack_webhook_url: s.slack_webhook_url || "",
            voice_provider: s.voice_provider === "vapi" ? "vapi" : "retell",
            voice_agent_id: s.voice_agent_id || "",
            voice_from_number: s.voice_from_number || "+918040000000",
            sip_trunk_provider: s.sip_trunk_provider || "exotel",
            lead_form_config: s.lead_form_config || DEFAULT_LEAD_FORM_CONFIG,
            seller_legal_name: s.seller_legal_name || "",
            seller_gstin: s.seller_gstin || "",
            seller_address: s.seller_address || "",
            seller_state_code: s.seller_state_code || "07",
            default_payment_terms: s.default_payment_terms || "",
            default_delivery_terms: s.default_delivery_terms || "",
            default_bank_details: s.default_bank_details || "",
          });
        }
      } catch {
        setError("Failed to load settings.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const updateQuestion = (index: number, value: string) => {
    setForm((prev) => {
      const next = [...prev.qualifying_questions];
      next[index] = value;
      return { ...prev, qualifying_questions: next };
    });
  };

  const addQuestion = () => {
    setForm((prev) => ({
      ...prev,
      qualifying_questions: [...prev.qualifying_questions, ""],
    }));
  };

  const removeQuestion = (index: number) => {
    setForm((prev) => ({
      ...prev,
      qualifying_questions: prev.qualifying_questions.filter((_, i) => i !== index),
    }));
  };

  const updateFormConfig = <K extends keyof LeadFormConfig>(
    key: K,
    value: LeadFormConfig[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      lead_form_config: {
        ...prev.lead_form_config,
        [key]: value,
      },
    }));
  };

  const addCustomField = () => {
    const idx = form.lead_form_config.custom_fields.length + 1;
    const newField: CustomFormField = {
      id: `cf_${Date.now()}`,
      key: `custom_field_${idx}`,
      label: `Custom Field ${idx}`,
      type: "text",
      placeholder: "",
      required: false,
      enabled: true,
      options: [],
    };
    updateFormConfig("custom_fields", [
      ...form.lead_form_config.custom_fields,
      newField,
    ]);
  };

  const updateCustomField = (
    id: string,
    patch: Partial<CustomFormField>
  ) => {
    updateFormConfig(
      "custom_fields",
      form.lead_form_config.custom_fields.map((f) =>
        f.id === id ? { ...f, ...patch } : f
      )
    );
  };

  const removeCustomField = (id: string) => {
    updateFormConfig(
      "custom_fields",
      form.lead_form_config.custom_fields.filter((f) => f.id !== id)
    );
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsg(`Copied ${label}`);
    setTimeout(() => setCopiedMsg(null), 2500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    setError(null);

    const cleanedQuestions = form.qualifying_questions
      .map((q) => q.trim())
      .filter(Boolean);
    const cleanedInterests = interestsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          service_interests:
            cleanedInterests.length > 0
              ? cleanedInterests
              : ["AI Voice Qualification & CRM Automation"],
          qualifying_questions: cleanedQuestions,
          ...(newAdminPassword.trim()
            ? { new_admin_password: newAdminPassword.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings.");
        return;
      }
      setNewAdminPassword("");
      setSavedBanner(true);
    } catch {
      setError("Network error saving settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Admin Configuration: Landing Page, Google Ads &amp; AI Calling
          </h1>
          <p className="text-sm text-slate-500">
            Manage your public landing page copy, Google Ads conversion tags,
            AI voice calling setup, and WhatsApp/Slack webhooks.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 shadow-sm transition shrink-0"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save All Settings
        </button>
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          All Landing Page, Google Ads, and AI Calling settings saved and live!
        </div>
      )}

      {copiedMsg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-medium text-brand-700">
          {copiedMsg}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 1. Landing Page Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Layout className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Public Landing Page (/) Settings
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Brand / Business Name
            </label>
            <input
              type="text"
              required
              value={form.brand_name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, brand_name: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Form Submit Button Text
            </label>
            <input
              type="text"
              required
              value={form.cta_text}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, cta_text: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Hero Headline
          </label>
          <input
            type="text"
            required
            value={form.hero_title}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, hero_title: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Hero Subheadline
          </label>
          <textarea
            rows={2}
            required
            value={form.hero_subtitle}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, hero_subtitle: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Service / Product Interest Options (one per line)
          </label>
          <textarea
            rows={4}
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800"
          />
        </div>
      </section>

      {/* 1B. Lead Form Builder / Customizer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Lead Form Customizer (Public Landing + Sales Team Form)
              </h2>
              <p className="text-xs text-slate-500">
                Customize field labels, visibility, default country code, and extra custom fields.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addCustomField}
            className="inline-flex items-center gap-1 rounded-xl bg-brand-50 border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Custom Field
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Form Card Title
            </label>
            <input
              type="text"
              value={form.lead_form_config.form_title}
              onChange={(e) => updateFormConfig("form_title", e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Top Badge Text
            </label>
            <input
              type="text"
              value={form.lead_form_config.form_badge}
              onChange={(e) => updateFormConfig("form_badge", e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Default Country Code
            </label>
            <input
              type="text"
              value={form.lead_form_config.default_country_code}
              onChange={(e) =>
                updateFormConfig("default_country_code", e.target.value)
              }
              placeholder="+91"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-800"
            />
          </div>
        </div>

        {/* Standard Fields Config */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <span className="text-[11px] font-semibold uppercase text-slate-500">
              Name Field (Always Required)
            </span>
            <input
              type="text"
              value={form.lead_form_config.name_label}
              onChange={(e) => updateFormConfig("name_label", e.target.value)}
              placeholder="Field Label"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={form.lead_form_config.name_placeholder}
              onChange={(e) =>
                updateFormConfig("name_placeholder", e.target.value)
              }
              placeholder="Placeholder"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <span className="text-[11px] font-semibold uppercase text-slate-500">
              Phone Field (Always Required)
            </span>
            <input
              type="text"
              value={form.lead_form_config.phone_label}
              onChange={(e) => updateFormConfig("phone_label", e.target.value)}
              placeholder="Field Label"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={form.lead_form_config.phone_placeholder}
              onChange={(e) =>
                updateFormConfig("phone_placeholder", e.target.value)
              }
              placeholder="Placeholder"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase text-slate-500">
                Email Field
              </span>
              <div className="flex items-center gap-3 text-[11px]">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.lead_form_config.show_email}
                    onChange={(e) =>
                      updateFormConfig("show_email", e.target.checked)
                    }
                  />
                  Show
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.lead_form_config.email_required}
                    onChange={(e) =>
                      updateFormConfig("email_required", e.target.checked)
                    }
                  />
                  Required
                </label>
              </div>
            </div>
            <input
              type="text"
              value={form.lead_form_config.email_label}
              onChange={(e) => updateFormConfig("email_label", e.target.value)}
              placeholder="Email Label"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={form.lead_form_config.email_placeholder}
              onChange={(e) =>
                updateFormConfig("email_placeholder", e.target.value)
              }
              placeholder="Email Placeholder"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase text-slate-500">
                Service Interest Field
              </span>
              <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.lead_form_config.show_interest}
                  onChange={(e) =>
                    updateFormConfig("show_interest", e.target.checked)
                  }
                />
                Show
              </label>
            </div>
            <input
              type="text"
              value={form.lead_form_config.interest_label}
              onChange={(e) =>
                updateFormConfig("interest_label", e.target.value)
              }
              placeholder="Interest Label"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={form.lead_form_config.consent_label}
              onChange={(e) =>
                updateFormConfig("consent_label", e.target.value)
              }
              placeholder="Consent Checkbox Text"
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Custom / Extra Fields List */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-700">
            Extra &amp; Custom Fields (Toggle on/off or add new fields)
          </p>
          {form.lead_form_config.custom_fields.map((field) => (
            <div
              key={field.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.enabled}
                      onChange={(e) =>
                        updateCustomField(field.id, {
                          enabled: e.target.checked,
                        })
                      }
                    />
                    Enabled on Form
                  </label>
                  <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) =>
                        updateCustomField(field.id, {
                          required: e.target.checked,
                        })
                      }
                    />
                    Required
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => removeCustomField(field.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={field.label}
                  onChange={(e) => {
                    const label = e.target.value;
                    updateCustomField(field.id, {
                      label,
                      key: label
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, "_"),
                    });
                  }}
                  placeholder="Field Label"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <select
                  value={field.type}
                  onChange={(e) =>
                    updateCustomField(field.id, {
                      type: e.target.value as CustomFieldType,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="text">Text Input</option>
                  <option value="number">Number</option>
                  <option value="select">Dropdown (Select)</option>
                  <option value="textarea">Long Text</option>
                </select>
                <input
                  type="text"
                  value={field.placeholder || ""}
                  onChange={(e) =>
                    updateCustomField(field.id, {
                      placeholder: e.target.value,
                    })
                  }
                  placeholder="Placeholder"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={field.key}
                  onChange={(e) =>
                    updateCustomField(field.id, {
                      key: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, "_"),
                    })
                  }
                  placeholder="field_key"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
              </div>

              {field.type === "select" && (
                <input
                  type="text"
                  value={(field.options || []).join(", ")}
                  onChange={(e) =>
                    updateCustomField(field.id, {
                      options: e.target.value
                        .split(",")
                        .map((o) => o.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Dropdown options separated by commas (e.g. Option A, Option B, Option C)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 2. Google Ads & Conversion Tracking Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Megaphone className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Google Ads &amp; UTM Attribution Settings
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Google Ads Tag ID
            </label>
            <input
              type="text"
              value={form.google_ads_id}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, google_ads_id: e.target.value }))
              }
              placeholder="AW-123456789"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Conversion Label
            </label>
            <input
              type="text"
              value={form.google_ads_conversion_label}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  google_ads_conversion_label: e.target.value,
                }))
              }
              placeholder="AbCdEfGhIjKlMnOp"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              GA4 Measurement ID (Optional)
            </label>
            <input
              type="text"
              value={form.ga4_measurement_id}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  ga4_measurement_id: e.target.value,
                }))
              }
              placeholder="G-XXXXXXXXXX"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-semibold text-slate-800">
              Google Ads Final URL Suffix:
            </span>{" "}
            <code className="font-mono text-brand-700">
              utm_source=google&amp;utm_medium=cpc&amp;utm_campaign=&#123;campaignid&#125;
            </code>
          </div>
          <button
            type="button"
            onClick={() =>
              copyText(
                "utm_source=google&utm_medium=cpc&utm_campaign={campaignid}",
                "Final URL Suffix"
              )
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 self-start"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Suffix
          </button>
        </div>
      </section>

      {/* 3. AI Calling Setup & Telephony */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <PhoneCall className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            AI Calling &amp; +91 SIP Telephony Setup
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Voice AI Platform
            </label>
            <select
              value={form.voice_provider}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  voice_provider: e.target.value === "vapi" ? "vapi" : "retell",
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            >
              <option value="retell">Retell AI</option>
              <option value="vapi">Vapi.ai</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Agent / Assistant ID
            </label>
            <input
              type="text"
              value={form.voice_agent_id}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, voice_agent_id: e.target.value }))
              }
              placeholder="agent_xxxx or asst_xxxx"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Outbound Caller ID (+91)
            </label>
            <input
              type="text"
              value={form.voice_from_number}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  voice_from_number: e.target.value,
                }))
              }
              placeholder="+918040000000"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              SIP Trunk Provider
            </label>
            <select
              value={form.sip_trunk_provider}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  sip_trunk_provider: e.target.value as
                    | "exotel"
                    | "plivo"
                    | "twilio"
                    | "custom",
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            >
              <option value="exotel">Exotel (+91)</option>
              <option value="plivo">Plivo (+91)</option>
              <option value="twilio">Twilio</option>
              <option value="custom">Custom SIP</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-4">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-brand-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              AI Prompt &amp; GPT-4o-mini Qualification Rules
            </h3>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              AI Agent System Prompt
            </label>
            <textarea
              rows={3}
              required
              value={form.system_prompt}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, system_prompt: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Qualifying Questions
              </label>
              <button
                type="button"
                onClick={addQuestion}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </button>
            </div>
            <div className="space-y-2">
              {form.qualifying_questions.map((question, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400 w-5">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => updateQuestion(idx, e.target.value)}
                    placeholder="Enter qualifying question..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
                  />
                  {form.qualifying_questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(idx)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove question"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Post-Call Qualification Criteria (GPT-4o-mini)
            </label>
            <textarea
              rows={3}
              required
              value={form.qualification_criteria}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  qualification_criteria: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 4. Outgoing Notification Webhooks */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Webhook className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Outgoing Notification Webhooks (WhatsApp &amp; Slack)
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              WhatsApp Alert Webhook URL (Interakt / AiSensy / n8n / Make)
            </label>
            <input
              type="url"
              value={form.whatsapp_webhook_url}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  whatsapp_webhook_url: e.target.value,
                }))
              }
              placeholder="https://hooks.example.com/whatsapp-lead-alert"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Slack Incoming Webhook URL
            </label>
            <input
              type="url"
              value={form.slack_webhook_url}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  slack_webhook_url: e.target.value,
                }))
              }
              placeholder="https://hooks.slack.com/services/T000/B000/XXXX"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>
        </div>
      </section>

      {/* 5. Seller GST & Proforma Invoice Defaults */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Building2 className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Seller GST &amp; Proforma Invoice Defaults
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Seller Legal Name
            </label>
            <input
              type="text"
              value={form.seller_legal_name}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  seller_legal_name: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Seller GSTIN
            </label>
            <input
              type="text"
              value={form.seller_gstin}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  seller_gstin: e.target.value.toUpperCase(),
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Seller GST State Code
            </label>
            <select
              value={form.seller_state_code}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  seller_state_code: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-800"
            >
              {INDIAN_GST_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.code} - {st.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Seller Registered Address
          </label>
          <input
            type="text"
            value={form.seller_address}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, seller_address: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Default Payment Terms
            </label>
            <input
              type="text"
              value={form.default_payment_terms}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  default_payment_terms: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Default Delivery Terms
            </label>
            <input
              type="text"
              value={form.default_delivery_terms}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  default_delivery_terms: e.target.value,
                }))
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Default Bank Details (NEFT / RTGS)
          </label>
          <textarea
            rows={2}
            value={form.default_bank_details}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                default_bank_details: e.target.value,
              }))
            }
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800"
          />
        </div>
      </section>

      {/* 6. Admin Panel Security */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <ShieldCheck className="h-5 w-5 text-brand-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Admin Panel Password
          </h2>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Set / Change Admin Password (leave blank to keep current password)
          </label>
          <input
            type="password"
            value={newAdminPassword}
            onChange={(e) => setNewAdminPassword(e.target.value)}
            placeholder="New admin password (min 6 characters)"
            className="w-full max-w-md rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-800"
          />
          <p className="mt-1 text-xs text-slate-500">
            Protects /dashboard, /dashboard/team, /dashboard/settings, and all admin API routes.
          </p>
        </div>
      </section>
    </form>
  );
}
