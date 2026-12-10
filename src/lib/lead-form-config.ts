export type CustomFieldType = "text" | "number" | "select" | "textarea";

export interface CustomFormField {
  id: string;
  key: string;
  label: string;
  type: CustomFieldType;
  placeholder?: string;
  required: boolean;
  enabled: boolean;
  options?: string[];
}

export interface LeadFormConfig {
  form_title: string;
  form_badge: string;
  default_country_code: string;
  name_label: string;
  name_placeholder: string;
  phone_label: string;
  phone_placeholder: string;
  email_label: string;
  email_placeholder: string;
  show_email: boolean;
  email_required: boolean;
  interest_label: string;
  show_interest: boolean;
  consent_label: string;
  custom_fields: CustomFormField[];
}

export const DEFAULT_LEAD_FORM_CONFIG: LeadFormConfig = {
  form_title: "Book Your Consultation",
  form_badge: "Instant 15-Second AI Callback",
  default_country_code: "+91",
  name_label: "Full Name",
  name_placeholder: "e.g. Vikramaditya Mehta",
  phone_label: "Phone Number (India +91 Default)",
  phone_placeholder: "98765 43210",
  email_label: "Work Email",
  email_placeholder: "vikram@company.in",
  show_email: true,
  email_required: true,
  interest_label: "Service / Product Interest",
  show_interest: true,
  consent_label:
    "I consent to receive an automated AI qualification voice call and WhatsApp updates regarding my inquiry.",
  custom_fields: [
    {
      id: "cf_company",
      key: "company_name",
      label: "Company / Business Name",
      type: "text",
      placeholder: "e.g. FinBridge India Pvt Ltd",
      required: false,
      enabled: false,
    },
    {
      id: "cf_city",
      key: "city",
      label: "City",
      type: "text",
      placeholder: "e.g. Bengaluru, Mumbai, Delhi",
      required: false,
      enabled: false,
    },
    {
      id: "cf_budget",
      key: "budget_range",
      label: "Monthly Budget Range",
      type: "select",
      placeholder: "Select budget range",
      required: false,
      enabled: false,
      options: [
        "Under INR 50,000",
        "INR 50,000 - 1,00,000",
        "INR 1,00,000 - 3,00,000",
        "INR 3,00,000+",
      ],
    },
  ],
};

export function normalizeLeadFormConfig(raw: unknown): LeadFormConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return DEFAULT_LEAD_FORM_CONFIG;
  }
  const obj = raw as Record<string, unknown>;
  const rawFields = Array.isArray(obj.custom_fields)
    ? obj.custom_fields
    : DEFAULT_LEAD_FORM_CONFIG.custom_fields;

  const customFields: CustomFormField[] = rawFields
    .map((item, idx): CustomFormField | null => {
      if (!item || typeof item !== "object") return null;
      const f = item as Record<string, unknown>;
      const label = typeof f.label === "string" ? f.label.trim() : "";
      if (!label) return null;
      const key =
        typeof f.key === "string" && f.key.trim()
          ? f.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_")
          : label.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      const allowedTypes: CustomFieldType[] = ["text", "number", "select", "textarea"];
      const type = allowedTypes.includes(f.type as CustomFieldType)
        ? (f.type as CustomFieldType)
        : "text";

      return {
        id: typeof f.id === "string" && f.id ? f.id : `cf_${idx}_${Date.now()}`,
        key,
        label,
        type,
        placeholder: typeof f.placeholder === "string" ? f.placeholder : "",
        required: Boolean(f.required),
        enabled: f.enabled !== false,
        options: Array.isArray(f.options)
          ? f.options.map((o) => String(o).trim()).filter(Boolean)
          : undefined,
      };
    })
    .filter((f): f is CustomFormField => f !== null);

  return {
    form_title:
      typeof obj.form_title === "string" && obj.form_title.trim()
        ? obj.form_title.trim()
        : DEFAULT_LEAD_FORM_CONFIG.form_title,
    form_badge:
      typeof obj.form_badge === "string" && obj.form_badge.trim()
        ? obj.form_badge.trim()
        : DEFAULT_LEAD_FORM_CONFIG.form_badge,
    default_country_code:
      typeof obj.default_country_code === "string" && obj.default_country_code.trim()
        ? obj.default_country_code.trim()
        : DEFAULT_LEAD_FORM_CONFIG.default_country_code,
    name_label:
      typeof obj.name_label === "string" && obj.name_label.trim()
        ? obj.name_label.trim()
        : DEFAULT_LEAD_FORM_CONFIG.name_label,
    name_placeholder:
      typeof obj.name_placeholder === "string"
        ? obj.name_placeholder
        : DEFAULT_LEAD_FORM_CONFIG.name_placeholder,
    phone_label:
      typeof obj.phone_label === "string" && obj.phone_label.trim()
        ? obj.phone_label.trim()
        : DEFAULT_LEAD_FORM_CONFIG.phone_label,
    phone_placeholder:
      typeof obj.phone_placeholder === "string"
        ? obj.phone_placeholder
        : DEFAULT_LEAD_FORM_CONFIG.phone_placeholder,
    email_label:
      typeof obj.email_label === "string" && obj.email_label.trim()
        ? obj.email_label.trim()
        : DEFAULT_LEAD_FORM_CONFIG.email_label,
    email_placeholder:
      typeof obj.email_placeholder === "string"
        ? obj.email_placeholder
        : DEFAULT_LEAD_FORM_CONFIG.email_placeholder,
    show_email:
      typeof obj.show_email === "boolean"
        ? obj.show_email
        : DEFAULT_LEAD_FORM_CONFIG.show_email,
    email_required:
      typeof obj.email_required === "boolean"
        ? obj.email_required
        : DEFAULT_LEAD_FORM_CONFIG.email_required,
    interest_label:
      typeof obj.interest_label === "string" && obj.interest_label.trim()
        ? obj.interest_label.trim()
        : DEFAULT_LEAD_FORM_CONFIG.interest_label,
    show_interest:
      typeof obj.show_interest === "boolean"
        ? obj.show_interest
        : DEFAULT_LEAD_FORM_CONFIG.show_interest,
    consent_label:
      typeof obj.consent_label === "string" && obj.consent_label.trim()
        ? obj.consent_label.trim()
        : DEFAULT_LEAD_FORM_CONFIG.consent_label,
    custom_fields: customFields,
  };
}
