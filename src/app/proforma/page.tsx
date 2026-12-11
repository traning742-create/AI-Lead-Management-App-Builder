"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  FileSpreadsheet,
  Loader2,
  ArrowUpRight,
} from "lucide-react";
import { formatINR } from "@/lib/gst";

interface ProformaSummary {
  id: string;
  pi_number: string;
  status: string;
  issue_date: string;
  valid_until: string;
  grand_total: string | number;
  lead: {
    id: string;
    name: string;
    company_name: string | null;
    contact_person: string | null;
    gstin: string | null;
    assigned_rep?: { name: string } | null;
  };
  _count: { items: number };
}

const PI_BADGE: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  SENT: "bg-blue-100 text-blue-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  CONVERTED_TO_ORDER: "bg-violet-100 text-violet-700",
  CANCELLED: "bg-rose-100 text-rose-700",
};

export default function ProformaListPage() {
  const [proformas, setProformas] = useState<ProformaSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/proforma?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setProformas(data.proformas || []);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Proforma Invoices (GST)
          </h1>
          <p className="text-sm text-slate-500">
            Create, review, and print GST-compliant Proforma Invoices with
            automated CGST/SGST and IGST calculation.
          </p>
        </div>
        <Link
          href="/proforma/new"
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          New Proforma Invoice
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[
              "ALL",
              "DRAFT",
              "SENT",
              "APPROVED",
              "CONVERTED_TO_ORDER",
              "CANCELLED",
            ].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PI number, buyer..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">PI Number</th>
                <th className="px-5 py-3.5">Customer / Lead</th>
                <th className="px-5 py-3.5">Dates</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Grand Total</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && proformas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : proformas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    <FileSpreadsheet className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm">No Proforma Invoices found.</p>
                  </td>
                </tr>
              ) : (
                proformas.map((pi) => (
                  <tr key={pi.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-slate-900">
                      {pi.pi_number}
                      <p className="font-sans font-normal text-[11px] text-slate-400">
                        {pi._count?.items ?? 0} line items
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        href={`/leads/${pi.lead.id}`}
                        className="font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {pi.lead.company_name ||
                          pi.lead.contact_person ||
                          pi.lead.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {pi.lead.gstin || "No GSTIN"}
                        {pi.lead.assigned_rep?.name
                          ? ` • Rep: ${pi.lead.assigned_rep.name}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      <p>Issued: {new Date(pi.issue_date).toLocaleDateString()}</p>
                      <p className="text-slate-400">
                        Valid: {new Date(pi.valid_until).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          PI_BADGE[pi.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {pi.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {formatINR(pi.grand_total)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/proforma/${pi.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Open / Print
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
