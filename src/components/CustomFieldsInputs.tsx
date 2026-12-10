"use client";

import React from "react";
import type { CustomFormField } from "@/lib/lead-form-config";

interface CustomFieldsInputsProps {
  fields: CustomFormField[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  compact?: boolean;
}

export function CustomFieldsInputs({
  fields,
  values,
  onChange,
  compact = false,
}: CustomFieldsInputsProps) {
  const enabledFields = fields.filter((f) => f.enabled);
  if (enabledFields.length === 0) return null;

  const inputCls = compact
    ? "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-600 focus:outline-none"
    : "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20";

  return (
    <>
      {enabledFields.map((field) => {
        const val = values[field.key] ?? "";
        return (
          <div key={field.id}>
            <label className="mb-1.5 block text-xs sm:text-sm font-medium text-slate-700">
              {field.label}{" "}
              {field.required && <span className="text-rose-500">*</span>}
            </label>

            {field.type === "select" ? (
              <select
                required={field.required}
                value={val}
                onChange={(e) => onChange(field.key, e.target.value)}
                className={inputCls}
              >
                <option value="">
                  {field.placeholder || `Select ${field.label}`}
                </option>
                {(field.options || []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : field.type === "textarea" ? (
              <textarea
                rows={2}
                required={field.required}
                value={val}
                onChange={(e) => onChange(field.key, e.target.value)}
                placeholder={field.placeholder || ""}
                className={inputCls}
              />
            ) : (
              <input
                type={field.type === "number" ? "number" : "text"}
                required={field.required}
                value={val}
                onChange={(e) => onChange(field.key, e.target.value)}
                placeholder={field.placeholder || ""}
                className={inputCls}
              />
            )}
          </div>
        );
      })}
    </>
  );
}
