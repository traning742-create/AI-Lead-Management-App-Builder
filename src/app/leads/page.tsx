"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Kanban,
  Table2,
  Plus,
  Search,
  CalendarClock,
  Building2,
  Phone,
  FileSpreadsheet,
  MessageSquare,
  Loader2,
  X,
  ArrowUpRight,
} from "lucide-react";
import { INDIAN_GST_STATES, getStateNameByCode } from "@/lib/gst";

type CrmLeadStatus =
  | "NEW"
  | "CALLING"
  | "CONTACTED"
  | "QUALIFIED"
  | "PROPOSAL_SENT"
  | "WON"
  | "LOST"
  | "DISQUALIFIED";

interface CrmLead {
  id: string;
  name: string;
  company_name: string | null;
  contact_person: string | null;
  phone: string;
  email: string;
  gstin: string | null;
  state_code: string | null;
  status: CrmLeadStatus;
  source: string | null;
  utm_source: string | null;
  next_followup_date: string | null;
  assigned_rep_id: string | null;
  assigned_rep: {
    id: string;
    name: string;
  } | null;
  _count: {
    activities: number;
    proforma_invoices: number;
  };
}

interface RepOption {
  id: string;
  name: string;
}

const KANBAN_STAGES: Array<{
  status: CrmLeadStatus;
  label: string;
  badgeCls: string;
}> = [
  { status: "NEW", label: "New", badgeCls: "bg-slate-100 text-slate-700" },
  { status: "CONTACTED", label: "Contacted", badgeCls: "bg-blue-100 text-blue-700" },
  { status: "QUALIFIED", label: "Qualified", badgeCls: "bg-emerald-100 text-emerald-700" },
  { status: "PROPOSAL_SENT", label: "Proposal Sent", badgeCls: "bg-amber-100 text-amber-800" },
  { status: "WON", label: "Won", badgeCls: "bg-green-100 text-green-800" },
  { status: "LOST", label: "Lost", badgeCls: "bg-rose-100 text-rose-700" },
];

const STATUS_BADGE: Record<string, string> = {
  NEW: "bg-slate-100 text-slate-700",
  CALLING: "bg-sky-100 text-sky-700",
  CONTACTED: "bg-blue-100 text-blue-700",
  QUALIFIED: "bg-emerald-100 text-emerald-700",
  PROPOSAL_SENT: "bg-amber-100 text-amber-800",
  WON: "bg-green-100 text-green-800",
  LOST: "bg-rose-100 text-rose-700",
  DISQUALIFIED: "bg-rose-100 text-rose-700",
};

export default function CrmLeadsPage() {
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [reps, setReps] = useState<RepOption[]>([]);
  const [actorRole, setActorRole] = useState<"ADMIN" | "SALESPERSON">("ADMIN");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [repFilter, setRepFilter] = useState<string>("ALL");
  const [followupFilter, setFollowupFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  // New Lead modal
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("07");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [assignedRepId, setAssignedRepId] = useState("");
  const [followupDate, setFollowupDate] = useState("");
  const [notes, setNotes] = useState("");

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (repFilter !== "ALL") params.set("repId", repFilter);
      if (followupFilter !== "all") params.set("followup", followupFilter);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/crm/leads?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load CRM leads.");
        return;
      }
      setLeads(data.leads || []);
      setReps(data.reps || []);
      if (data.actor?.role) setActorRole(data.actor.role);
    } catch {
      setError("Network error loading CRM leads.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, repFilter, followupFilter, search]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleMoveStage = async (leadId: string, targetStatus: CrmLeadStatus) => {
    const existing = leads.find((l) => l.id === leadId);
    if (!existing || existing.status === targetStatus) return;

    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: targetStatus } : l))
    );

    const res = await fetch(`/api/crm/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: targetStatus }),
    });

    if (!res.ok) {
      fetchLeads();
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setFormError(null);

    const cleanedPhone = phone.trim();
    const formattedPhone = cleanedPhone.startsWith("+")
      ? cleanedPhone
      : `+91${cleanedPhone.replace(/^0+/, "").replace(/\D/g, "")}`;

    try {
      const res = await fetch("/api/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyName || null,
          contact_person: contactPerson,
          phone: formattedPhone,
          email,
          gstin: gstin || null,
          state_code: stateCode || null,
          billing_address: billingAddress || null,
          shipping_address: shippingAddress || billingAddress || null,
          assigned_rep_id: assignedRepId || null,
          next_followup_date: followupDate || null,
          notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to create lead.");
        return;
      }
      setShowModal(false);
      setCompanyName("");
      setContactPerson("");
      setPhone("");
      setEmail("");
      setGstin("");
      setBillingAddress("");
      setShippingAddress("");
      setFollowupDate("");
      setNotes("");
      fetchLeads();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            CRM Pipeline &amp; Leads
          </h1>
          <p className="text-sm text-slate-500">
            Manage B2B leads, drag-and-drop stages, follow-ups, and generate GST
            Proforma Invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "kanban"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "table"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New CRM Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company, contact, GSTIN, phone..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-brand-600 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="ALL">All Stages</option>
          {KANBAN_STAGES.map((st) => (
            <option key={st.status} value={st.status}>
              {st.label}
            </option>
          ))}
          <option value="CALLING">Calling</option>
          <option value="DISQUALIFIED">Disqualified</option>
        </select>

        <select
          value={followupFilter}
          onChange={(e) => setFollowupFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">All Follow-Ups</option>
          <option value="due">Follow-Up Due / Overdue</option>
          <option value="upcoming">Has Follow-Up Date</option>
        </select>

        {actorRole === "ADMIN" && (
          <select
            value={repFilter}
            onChange={(e) => setRepFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Salespeople</option>
            <option value="UNASSIGNED">Unassigned</option>
            {reps.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && leads.length === 0 ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
        </div>
      ) : viewMode === "kanban" ? (
        /* KANBAN BOARD */
        <div className="flex gap-4 overflow-x-auto pb-4">
          {KANBAN_STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.status === stage.status);
            return (
              <div
                key={stage.status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedLeadId) {
                    handleMoveStage(draggedLeadId, stage.status);
                    setDraggedLeadId(null);
                  }
                }}
                className="w-72 shrink-0 rounded-2xl border border-slate-200 bg-slate-100/70 p-3 flex flex-col max-h-[75vh]"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${stage.badgeCls}`}
                  >
                    {stage.label}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    {stageLeads.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                  {stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggedLeadId(lead.id)}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm hover:border-brand-300 transition cursor-grab active:cursor-grabbing space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/leads/${lead.id}`}
                          className="font-semibold text-sm text-slate-900 hover:text-brand-600 leading-snug"
                        >
                          {lead.company_name || lead.contact_person || lead.name}
                        </Link>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="text-slate-400 hover:text-brand-600 shrink-0"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </Link>
                      </div>

                      {lead.company_name && (
                        <p className="text-xs text-slate-600 flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-slate-400" />
                          {lead.contact_person || lead.name}
                        </p>
                      )}

                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {lead.phone}
                      </p>

                      {lead.next_followup_date && (
                        <p className="text-[11px] font-medium text-amber-700 bg-amber-50 rounded-md px-2 py-0.5 inline-flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" />
                          {new Date(lead.next_followup_date).toLocaleDateString()}
                        </p>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="truncate max-w-[110px]">
                          {lead.assigned_rep?.name || "Unassigned"}
                        </span>
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex items-center gap-0.5">
                            <MessageSquare className="h-3 w-3" />
                            {lead._count?.activities ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <FileSpreadsheet className="h-3 w-3" />
                            {lead._count?.proforma_invoices ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                  {stageLeads.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">
                      Drop lead here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* DATA TABLE VIEW */
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Company / Contact</th>
                  <th className="px-4 py-3.5">Phone &amp; Email</th>
                  <th className="px-4 py-3.5">GSTIN &amp; State</th>
                  <th className="px-4 py-3.5">Stage</th>
                  <th className="px-4 py-3.5">Follow-Up</th>
                  <th className="px-4 py-3.5">Salesperson</th>
                  <th className="px-4 py-3.5 text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {lead.company_name || lead.contact_person || lead.name}
                      </Link>
                      {lead.company_name && (
                        <p className="text-xs text-slate-500">
                          {lead.contact_person || lead.name}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-slate-800">{lead.phone}</p>
                      <p className="text-slate-500">{lead.email || "—"}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-mono text-slate-800">
                        {lead.gstin || "No GSTIN"}
                      </p>
                      <p className="text-slate-500">
                        {lead.state_code
                          ? getStateNameByCode(lead.state_code)
                          : "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          STATUS_BADGE[lead.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {lead.next_followup_date
                        ? new Date(lead.next_followup_date).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      {lead.assigned_rep?.name || "Unassigned"}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        Open
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {leads.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-slate-500"
                    >
                      No leads found matching your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New CRM Lead Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateLead}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Create B2B CRM Lead
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Company Name
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Industries Pvt Ltd"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Contact Person *
                </label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Rahul Verma"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Phone (+91) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rahul@acme.in"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Buyer GSTIN (Optional)
                </label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="07AAACA1234B1Z5"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Buyer GST State
                </label>
                <select
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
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
                  Next Follow-Up Date
                </label>
                <input
                  type="datetime-local"
                  value={followupDate}
                  onChange={(e) => setFollowupDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {actorRole === "ADMIN" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Assign Salesperson
                  </label>
                  <select
                    value={assignedRepId}
                    onChange={(e) => setAssignedRepId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">Unassigned</option>
                    {reps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Billing Address
                </label>
                <textarea
                  rows={2}
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Shipping Address (optional)
                </label>
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Defaults to Billing Address if blank"
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Lead
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
