"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  Pencil,
  Copy,
  Lock,
  Loader2,
  Eye,
} from "lucide-react";
import {
  amountInWordsINR,
  formatINR,
  getStateNameByCode,
} from "@/lib/gst";
import {
  ProformaBuilder,
  type BuilderLeadOption,
  type BuilderProductOption,
} from "@/components/ProformaBuilder";

interface ProformaDetailDTO {
  id: string;
  pi_number: string;
  lead_id: string;
  issue_date: string;
  valid_until: string;
  status: "DRAFT" | "SENT" | "APPROVED" | "CONVERTED_TO_ORDER" | "CANCELLED";
  seller_state_code: string;
  buyer_state_code: string;
  subtotal: string | number;
  cgst_total: string | number;
  sgst_total: string | number;
  igst_total: string | number;
  round_off: string | number;
  grand_total: string | number;
  payment_terms: string | null;
  delivery_terms: string | null;
  bank_details: string | null;
  notes: string | null;
  lead: {
    id: string;
    name: string;
    company_name: string | null;
    contact_person: string | null;
    phone: string;
    email: string;
    gstin: string | null;
    billing_address: string | null;
    shipping_address: string | null;
    state_code: string | null;
  };
  items: Array<{
    id: string;
    product_id: string | null;
    item_name: string;
    description: string | null;
    hsn_sac_code: string;
    quantity: string | number;
    unit: "PCS" | "KG" | "BOX" | "NOS" | "SET";
    unit_price: string | number;
    discount_percent: string | number;
    taxable_amount: string | number;
    tax_rate: number;
    cgst_amount: string | number;
    sgst_amount: string | number;
    igst_amount: string | number;
    line_total: string | number;
  }>;
}

interface SellerProfile {
  legal_name: string;
  gstin: string;
  address: string;
  state_code: string;
}

export default function ProformaDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const proformaId = params.id;

  const [proforma, setProforma] = useState<ProformaDetailDTO | null>(null);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [products, setProducts] = useState<BuilderProductOption[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [piRes, prodRes] = await Promise.all([
        fetch(`/api/proforma/${proformaId}`, { cache: "no-store" }),
        fetch("/api/products?active=true", { cache: "no-store" }),
      ]);

      const piData = await piRes.json();
      if (!piRes.ok) {
        setError(piData.error || "Failed to load Proforma Invoice.");
        return;
      }

      setProforma(piData.proforma);
      setSeller(piData.seller);

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData.products || []);
      }
    } finally {
      setLoading(false);
    }
  }, [proformaId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDuplicate = async () => {
    if (!proforma) return;
    setDuplicating(true);
    try {
      const res = await fetch(`/api/proforma/${proforma.id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.proforma?.id) {
        router.push(`/proforma/${data.proforma.id}`);
      }
    } finally {
      setDuplicating(false);
    }
  };

  if (loading && !proforma) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (error || !proforma || !seller) {
    return (
      <div className="space-y-4">
        <Link
          href="/proforma"
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Proforma Invoices
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error || "Proforma Invoice not found."}
        </div>
      </div>
    );
  }

  const isLocked =
    proforma.status === "CONVERTED_TO_ORDER" ||
    proforma.status === "CANCELLED";
  const isIntraState =
    proforma.seller_state_code === proforma.buyer_state_code;

  // Group HSN summary for tax breakdown table
  const hsnSummaryMap = new Map<
    string,
    {
      hsn: string;
      tax_rate: number;
      taxable: number;
      cgst: number;
      sgst: number;
      igst: number;
    }
  >();

  for (const item of proforma.items) {
    const key = `${item.hsn_sac_code}_${item.tax_rate}`;
    const prev = hsnSummaryMap.get(key) || {
      hsn: item.hsn_sac_code,
      tax_rate: item.tax_rate,
      taxable: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
    };
    prev.taxable += Number(item.taxable_amount);
    prev.cgst += Number(item.cgst_amount);
    prev.sgst += Number(item.sgst_amount);
    prev.igst += Number(item.igst_amount);
    hsnSummaryMap.set(key, prev);
  }
  const hsnRows = Array.from(hsnSummaryMap.values());

  const leadOption: BuilderLeadOption = {
    id: proforma.lead.id,
    name: proforma.lead.name,
    company_name: proforma.lead.company_name,
    contact_person: proforma.lead.contact_person,
    gstin: proforma.lead.gstin,
    billing_address: proforma.lead.billing_address,
    shipping_address: proforma.lead.shipping_address,
    state_code: proforma.lead.state_code,
  };

  return (
    <div className="space-y-6">
      {/* Print-safe style */}
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>

      {/* Toolbar (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link
            href="/proforma"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Proforma Invoices
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold font-mono text-slate-900">
              {proforma.pi_number}
            </h1>
            <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
              {proforma.status}
            </span>
            {isLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <Lock className="h-3 w-3" />
                Locked
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={duplicating}
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate as Draft
          </button>

          {!isLocked && (
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {editMode ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  A4 Print View
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Proforma
                </>
              )}
            </button>
          )}

          {!editMode && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          )}
        </div>
      </div>

      {editMode && !isLocked ? (
        <ProformaBuilder
          mode="edit"
          leads={[leadOption]}
          products={products}
          initialData={{
            id: proforma.id,
            pi_number: proforma.pi_number,
            lead_id: proforma.lead_id,
            issue_date: new Date(proforma.issue_date).toISOString().slice(0, 10),
            valid_until: new Date(proforma.valid_until).toISOString().slice(0, 10),
            status: proforma.status,
            seller_state_code: proforma.seller_state_code,
            buyer_state_code: proforma.buyer_state_code,
            payment_terms: proforma.payment_terms || "",
            delivery_terms: proforma.delivery_terms || "",
            bank_details: proforma.bank_details || "",
            notes: proforma.notes || "",
            items: proforma.items.map((item) => ({
              product_id: item.product_id,
              item_name: item.item_name,
              description: item.description,
              hsn_sac_code: item.hsn_sac_code,
              quantity: Number(item.quantity),
              unit: item.unit,
              unit_price: Number(item.unit_price),
              discount_percent: Number(item.discount_percent),
              tax_rate: item.tax_rate,
            })),
          }}
          onSaved={() => {
            setEditMode(false);
            loadData();
          }}
        />
      ) : (
        /* A4 PRINT / PDF DOCUMENT */
        <div className="mx-auto max-w-[210mm] rounded-2xl border border-slate-300 bg-white p-6 sm:p-10 shadow-lg print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none text-slate-900 text-xs">
          {/* Document Header */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-brand-700">
                Proforma Invoice
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-slate-900">
                {seller.legal_name}
              </h2>
              <p className="mt-1 text-slate-600 max-w-md">{seller.address}</p>
              <p className="mt-1 font-mono font-semibold text-slate-800">
                GSTIN: {seller.gstin} • State: {getStateNameByCode(proforma.seller_state_code)}
              </p>
            </div>

            <div className="sm:text-right space-y-1">
              <p className="font-mono text-base font-extrabold text-slate-900">
                {proforma.pi_number}
              </p>
              <p>
                <span className="text-slate-500">Issue Date:</span>{" "}
                <span className="font-semibold">
                  {new Date(proforma.issue_date).toLocaleDateString("en-IN")}
                </span>
              </p>
              <p>
                <span className="text-slate-500">Valid Until:</span>{" "}
                <span className="font-semibold">
                  {new Date(proforma.valid_until).toLocaleDateString("en-IN")}
                </span>
              </p>
              <p>
                <span className="text-slate-500">Place of Supply:</span>{" "}
                <span className="font-semibold">
                  {getStateNameByCode(proforma.buyer_state_code)}
                </span>
              </p>
            </div>
          </div>

          {/* Buyer Billing & Shipping */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Bill To (Buyer)
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {proforma.lead.company_name ||
                  proforma.lead.contact_person ||
                  proforma.lead.name}
              </p>
              <p className="text-slate-700">
                Attn: {proforma.lead.contact_person || proforma.lead.name} ({proforma.lead.phone})
              </p>
              <p className="mt-1 text-slate-600 whitespace-pre-line">
                {proforma.lead.billing_address || "Billing address not specified"}
              </p>
              <p className="mt-1 font-mono font-semibold text-slate-800">
                GSTIN: {proforma.lead.gstin || "Unregistered"}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Ship To
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {proforma.lead.company_name ||
                  proforma.lead.contact_person ||
                  proforma.lead.name}
              </p>
              <p className="mt-1 text-slate-600 whitespace-pre-line">
                {proforma.lead.shipping_address ||
                  proforma.lead.billing_address ||
                  "Same as Billing Address"}
              </p>
              <p className="mt-1 text-slate-700">
                State: {getStateNameByCode(proforma.buyer_state_code)}
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-left">
              <thead>
                <tr className="bg-slate-100 text-[11px] font-bold text-slate-700">
                  <th className="border border-slate-300 px-2 py-2">#</th>
                  <th className="border border-slate-300 px-2 py-2">
                    Item &amp; Description
                  </th>
                  <th className="border border-slate-300 px-2 py-2">HSN/SAC</th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    Qty
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    Rate
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    Disc %
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    Taxable
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    GST
                  </th>
                  <th className="border border-slate-300 px-2 py-2 text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {proforma.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-2">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-2">
                      <p className="font-semibold text-slate-900">
                        {item.item_name}
                      </p>
                      {item.description && (
                        <p className="text-[11px] text-slate-500">
                          {item.description}
                        </p>
                      )}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 font-mono">
                      {item.hsn_sac_code}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right">
                      {Number(item.quantity)} {item.unit}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right">
                      {formatINR(item.unit_price)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right">
                      {Number(item.discount_percent)}%
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right">
                      {formatINR(item.taxable_amount)}
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right">
                      {item.tax_rate}%
                    </td>
                    <td className="border border-slate-300 px-2 py-2 text-right font-semibold">
                      {formatINR(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & Amount in Words */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7 space-y-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-500">
                  Total Amount (In Words)
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {amountInWordsINR(proforma.grand_total)}
                </p>
              </div>

              {/* HSN / Tax Summary Table */}
              <table className="w-full border-collapse border border-slate-300 text-[11px]">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700">
                    <th className="border border-slate-300 px-2 py-1.5 text-left">
                      HSN/SAC
                    </th>
                    <th className="border border-slate-300 px-2 py-1.5 text-right">
                      Taxable Value
                    </th>
                    {isIntraState ? (
                      <>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">
                          CGST
                        </th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">
                          SGST
                        </th>
                      </>
                    ) : (
                      <th className="border border-slate-300 px-2 py-1.5 text-right">
                        IGST
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {hsnRows.map((h) => (
                    <tr key={`${h.hsn}_${h.tax_rate}`}>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">
                        {h.hsn} ({h.tax_rate}%)
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right">
                        {formatINR(h.taxable)}
                      </td>
                      {isIntraState ? (
                        <>
                          <td className="border border-slate-300 px-2 py-1.5 text-right">
                            {formatINR(h.cgst)}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right">
                            {formatINR(h.sgst)}
                          </td>
                        </>
                      ) : (
                        <td className="border border-slate-300 px-2 py-1.5 text-right">
                          {formatINR(h.igst)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sm:col-span-5">
              <div className="rounded-lg border border-slate-300 p-3.5 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Taxable Subtotal</span>
                  <span className="font-semibold">
                    {formatINR(proforma.subtotal)}
                  </span>
                </div>
                {isIntraState ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-600">CGST</span>
                      <span className="font-semibold">
                        {formatINR(proforma.cgst_total)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">SGST</span>
                      <span className="font-semibold">
                        {formatINR(proforma.sgst_total)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span className="text-slate-600">IGST</span>
                    <span className="font-semibold">
                      {formatINR(proforma.igst_total)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">Round Off</span>
                  <span>{formatINR(proforma.round_off)}</span>
                </div>
                <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-sm font-extrabold text-slate-900">
                  <span>Grand Total</span>
                  <span>{formatINR(proforma.grand_total)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bank Details, Terms & Signatory */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-4 border-t border-slate-300 pt-4">
            <div className="sm:col-span-8 space-y-2">
              {proforma.bank_details && (
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    Bank Details for NEFT / RTGS
                  </p>
                  <p className="text-slate-800 whitespace-pre-line">
                    {proforma.bank_details}
                  </p>
                </div>
              )}
              {proforma.payment_terms && (
                <p>
                  <span className="font-bold">Payment Terms:</span>{" "}
                  {proforma.payment_terms}
                </p>
              )}
              {proforma.delivery_terms && (
                <p>
                  <span className="font-bold">Delivery Terms:</span>{" "}
                  {proforma.delivery_terms}
                </p>
              )}
              {proforma.notes && (
                <p>
                  <span className="font-bold">Remarks:</span> {proforma.notes}
                </p>
              )}
            </div>

            <div className="sm:col-span-4 flex flex-col justify-between border border-slate-200 rounded-lg p-3 text-center min-h-[100px]">
              <p className="text-[11px] font-semibold text-slate-700">
                For {seller.legal_name}
              </p>
              <div className="pt-8 border-t border-dashed border-slate-300 mt-6">
                <p className="text-[11px] font-bold text-slate-800">
                  Authorized Signatory
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
