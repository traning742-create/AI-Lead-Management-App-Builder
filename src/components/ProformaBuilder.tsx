"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  INDIAN_GST_STATES,
  amountInWordsINR,
  computeProformaTaxes,
  formatINR,
  type ProformaLineInput,
} from "@/lib/gst";

export interface BuilderLeadOption {
  id: string;
  name: string;
  company_name: string | null;
  contact_person: string | null;
  gstin: string | null;
  billing_address: string | null;
  shipping_address: string | null;
  state_code: string | null;
}

export interface BuilderProductOption {
  id: string;
  sku_code: string;
  name: string;
  description: string | null;
  hsn_sac_code: string;
  unit: "PCS" | "KG" | "BOX" | "NOS" | "SET";
  base_price: string | number;
  tax_rate: number;
}

export interface BuilderInitialData {
  id?: string;
  pi_number?: string;
  lead_id: string;
  issue_date: string;
  valid_until: string;
  status: "DRAFT" | "SENT" | "APPROVED" | "CONVERTED_TO_ORDER" | "CANCELLED";
  seller_state_code: string;
  buyer_state_code: string;
  payment_terms: string;
  delivery_terms: string;
  bank_details: string;
  notes: string;
  items: ProformaLineInput[];
}

interface ProformaBuilderProps {
  leads: BuilderLeadOption[];
  products: BuilderProductOption[];
  initialData: BuilderInitialData;
  mode: "create" | "edit";
  onSaved?: (proformaId: string) => void;
}

const EMPTY_ITEM: ProformaLineInput = {
  product_id: null,
  item_name: "",
  description: "",
  hsn_sac_code: "998314",
  quantity: 1,
  unit: "NOS",
  unit_price: 0,
  discount_percent: 0,
  tax_rate: 18,
};

export function ProformaBuilder({
  leads,
  products,
  initialData,
  mode,
  onSaved,
}: ProformaBuilderProps) {
  const router = useRouter();
  const [leadId, setLeadId] = useState(initialData.lead_id);
  const [issueDate, setIssueDate] = useState(initialData.issue_date);
  const [validUntil, setValidUntil] = useState(initialData.valid_until);
  const [status, setStatus] = useState(initialData.status);
  const [sellerStateCode, setSellerStateCode] = useState(
    initialData.seller_state_code || "07"
  );
  const [buyerStateCode, setBuyerStateCode] = useState(
    initialData.buyer_state_code || "07"
  );
  const [paymentTerms, setPaymentTerms] = useState(initialData.payment_terms);
  const [deliveryTerms, setDeliveryTerms] = useState(initialData.delivery_terms);
  const [bankDetails, setBankDetails] = useState(initialData.bank_details);
  const [notes, setNotes] = useState(initialData.notes);
  const [items, setItems] = useState<ProformaLineInput[]>(
    initialData.items.length > 0 ? initialData.items : [{ ...EMPTY_ITEM }]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedLead = leads.find((l) => l.id === leadId) || null;

  const handleLeadChange = (nextLeadId: string) => {
    setLeadId(nextLeadId);
    const l = leads.find((item) => item.id === nextLeadId);
    if (l?.state_code) {
      setBuyerStateCode(l.state_code);
    }
  };

  const handleSelectProduct = (idx: number, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        if (!prod) {
          return { ...row, product_id: null };
        }
        return {
          ...row,
          product_id: prod.id,
          item_name: prod.name,
          description: prod.description || "",
          hsn_sac_code: prod.hsn_sac_code,
          unit: prod.unit,
          unit_price: Number(prod.base_price),
          tax_rate: prod.tax_rate,
        };
      })
    );
  };

  const updateItem = (idx: number, patch: Partial<ProformaLineInput>) => {
    setItems((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const addLine = () => {
    setItems((prev) => [...prev, { ...EMPTY_ITEM }]);
  };

  const removeLine = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const computed = useMemo(
    () => computeProformaTaxes(items, sellerStateCode, buyerStateCode),
    [items, sellerStateCode, buyerStateCode]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const endpoint =
        mode === "edit" && initialData.id
          ? `/api/proforma/${initialData.id}`
          : "/api/proforma";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_id: leadId,
          issue_date: issueDate,
          valid_until: validUntil,
          status,
          seller_state_code: sellerStateCode,
          buyer_state_code: buyerStateCode,
          payment_terms: paymentTerms,
          delivery_terms: deliveryTerms,
          bank_details: bankDetails,
          notes,
          items,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save Proforma Invoice.");
        return;
      }

      const savedId = data.proforma?.id || initialData.id;
      if (onSaved && savedId) {
        onSaved(savedId);
      } else if (savedId) {
        router.push(`/proforma/${savedId}`);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Header & Party Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900">
            {mode === "edit"
              ? `Edit Proforma Invoice (${initialData.pi_number})`
              : "New Proforma Invoice Details"}
          </h2>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              computed.is_intra_state
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-indigo-50 text-indigo-700 border border-indigo-200"
            }`}
          >
            {computed.is_intra_state
              ? "Intra-State Supply (CGST + SGST 50/50)"
              : "Inter-State Supply (100% IGST)"}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Customer / Lead *
            </label>
            <select
              required
              disabled={mode === "edit"}
              value={leadId}
              onChange={(e) => handleLeadChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 disabled:bg-slate-100"
            >
              <option value="">Select Lead...</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.company_name || l.contact_person || l.name}
                  {l.gstin ? ` (${l.gstin})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Issue Date *
            </label>
            <input
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Valid Until *
            </label>
            <input
              type="date"
              required
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Seller State (Origin)
            </label>
            <select
              value={sellerStateCode}
              onChange={(e) => setSellerStateCode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {INDIAN_GST_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.code} - {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Buyer State (Place of Supply)
            </label>
            <select
              value={buyerStateCode}
              onChange={(e) => setBuyerStateCode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            >
              {INDIAN_GST_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.code} - {st.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Proforma Status
            </label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as BuilderInitialData["status"])
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="SENT">SENT</option>
              <option value="APPROVED">APPROVED</option>
              <option value="CONVERTED_TO_ORDER">CONVERTED_TO_ORDER (Locks PI)</option>
              <option value="CANCELLED">CANCELLED (Locks PI)</option>
            </select>
          </div>
        </div>

        {selectedLead && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <span className="font-semibold text-slate-800">Buyer:</span>{" "}
              {selectedLead.company_name || selectedLead.contact_person || selectedLead.name}
            </div>
            <div>
              <span className="font-semibold text-slate-800">GSTIN:</span>{" "}
              <span className="font-mono">{selectedLead.gstin || "Unregistered"}</span>
            </div>
            <div className="truncate">
              <span className="font-semibold text-slate-800">Address:</span>{" "}
              {selectedLead.billing_address || "Not specified on lead"}
            </div>
          </div>
        )}
      </div>

      {/* Line Items Builder */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Line Items</h3>
          <button
            type="button"
            onClick={addLine}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Line Item
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-2 py-2.5 min-w-[160px]">Product / Item</th>
                <th className="px-2 py-2.5 w-24">HSN/SAC</th>
                <th className="px-2 py-2.5 w-20">Qty</th>
                <th className="px-2 py-2.5 w-20">Unit</th>
                <th className="px-2 py-2.5 w-28">Rate (₹)</th>
                <th className="px-2 py-2.5 w-20">Disc %</th>
                <th className="px-2 py-2.5 w-20">GST %</th>
                <th className="px-2 py-2.5 text-right w-28">Line Total</th>
                <th className="px-2 py-2.5 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row, idx) => {
                const calc = computed.items[idx];
                return (
                  <tr key={idx} className="align-top">
                    <td className="px-2 py-2.5 space-y-1.5">
                      <select
                        value={row.product_id || ""}
                        onChange={(e) =>
                          handleSelectProduct(idx, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs"
                      >
                        <option value="">-- Custom Item --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku_code} — {p.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={row.item_name}
                        onChange={(e) =>
                          updateItem(idx, { item_name: e.target.value })
                        }
                        placeholder="Item / service name"
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium"
                      />
                      <input
                        type="text"
                        value={row.description || ""}
                        onChange={(e) =>
                          updateItem(idx, { description: e.target.value })
                        }
                        placeholder="Description (optional)"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
                      />
                    </td>
                    <td className="px-2 py-2.5">
                      <input
                        type="text"
                        required
                        value={row.hsn_sac_code}
                        onChange={(e) =>
                          updateItem(idx, { hsn_sac_code: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={row.quantity}
                        onChange={(e) =>
                          updateItem(idx, { quantity: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5">
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          updateItem(idx, {
                            unit: e.target.value as ProformaLineInput["unit"],
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-1.5 py-1 text-xs"
                      >
                        <option value="NOS">NOS</option>
                        <option value="PCS">PCS</option>
                        <option value="SET">SET</option>
                        <option value="BOX">BOX</option>
                        <option value="KG">KG</option>
                      </select>
                    </td>
                    <td className="px-2 py-2.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={row.unit_price}
                        onChange={(e) =>
                          updateItem(idx, { unit_price: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={row.discount_percent}
                        onChange={(e) =>
                          updateItem(idx, {
                            discount_percent: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2 py-2.5">
                      <select
                        value={row.tax_rate}
                        onChange={(e) =>
                          updateItem(idx, { tax_rate: Number(e.target.value) })
                        }
                        className="w-full rounded-lg border border-slate-300 px-1.5 py-1 text-xs"
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={12}>12%</option>
                        <option value={18}>18%</option>
                        <option value={28}>28%</option>
                      </select>
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold text-slate-900">
                      <div>{formatINR(calc?.line_total ?? 0)}</div>
                      <div className="text-[10px] font-normal text-slate-400">
                        Taxable: {formatINR(calc?.taxable_amount ?? 0)}
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Summary Box */}
        <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="text-xs text-slate-600 max-w-md">
            <span className="font-semibold text-slate-800">Amount in Words:</span>{" "}
            {amountInWordsINR(computed.grand_total)}
          </div>

          <div className="w-full sm:w-80 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Taxable Subtotal</span>
              <span className="font-semibold">{formatINR(computed.subtotal)}</span>
            </div>
            {computed.is_intra_state ? (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-500">CGST Total</span>
                  <span className="font-semibold">{formatINR(computed.cgst_total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">SGST Total</span>
                  <span className="font-semibold">{formatINR(computed.sgst_total)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-slate-500">IGST Total</span>
                <span className="font-semibold">{formatINR(computed.igst_total)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">Round Off</span>
              <span>{formatINR(computed.round_off)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
              <span>Grand Total</span>
              <span>{formatINR(computed.grand_total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Terms & Bank Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900">
          Commercial Terms &amp; Bank Details
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Payment Terms
            </label>
            <textarea
              rows={2}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Delivery Terms
            </label>
            <textarea
              rows={2}
              value={deliveryTerms}
              onChange={(e) => setDeliveryTerms(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Seller Bank Details (NEFT / RTGS)
          </label>
          <textarea
            rows={2}
            value={bankDetails}
            onChange={(e) => setBankDetails(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Notes / Remarks
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 shadow-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {mode === "edit" ? "Update Proforma Invoice" : "Create Proforma Invoice"}
          </button>
        </div>
      </div>
    </form>
  );
}
