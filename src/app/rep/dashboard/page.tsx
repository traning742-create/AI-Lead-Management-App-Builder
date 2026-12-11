"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  LogOut,
  Phone,
  MessageCircle,
  CheckCircle2,
  Clock,
  Users,
  Search,
  RefreshCw,
  Loader2,
  ChevronRight,
  X,
  Volume2,
  FileText,
  Sparkles,
  Save,
  Plus,
  Kanban,
  FileSpreadsheet,
  Package,
} from "lucide-react";
import { CustomFieldsInputs } from "@/components/CustomFieldsInputs";
import {
  DEFAULT_LEAD_FORM_CONFIG,
  type LeadFormConfig,
} from "@/lib/lead-form-config";
import type { LeadDTO, LeadStatusType, SalesRepDTO } from "@/types/lead";

interface RepMetrics {
  totalAssigned: number;
  needsFollowUp: number;
  contactedCount: number;
  contactRate: number;
  statusCounts: Record<LeadStatusType, number>;
}

const STATUS_BADGE: Record<LeadStatusType, string> = {
  NEW: "bg-slate-100 text-slate-700",
  CALLING: "bg-blue-100 text-blue-700",
  QUALIFIED: "bg-emerald-100 text-emerald-700",
  DISQUALIFIED: "bg-rose-100 text-rose-700",
  CONTACTED: "bg-violet-100 text-violet-700",
  PROPOSAL_SENT: "bg-amber-100 text-amber-800",
  WON: "bg-green-100 text-green-800",
  LOST: "bg-rose-100 text-rose-700",
};

export default function SalesRepDashboardPage() {
  const router = useRouter();
  const [rep, setRep] = useState<SalesRepDTO | null>(null);
  const [metrics, setMetrics] = useState<RepMetrics | null>(null);
  const [leads, setLeads] = useState<LeadDTO[]>([]);
  const [formConfig, setFormConfig] = useState<LeadFormConfig>(
    DEFAULT_LEAD_FORM_CONFIG
  );
  const [serviceInterests, setServiceInterests] = useState<string[]>([
    "AI Voice Qualification & CRM Automation",
  ]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | LeadStatusType>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Drawer form state
  const [drawerStatus, setDrawerStatus] = useState<LeadStatusType>("QUALIFIED");
  const [drawerNotes, setDrawerNotes] = useState("");
  const [savingLead, setSavingLead] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Add Lead Modal (customized by Admin)
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newInterest, setNewInterest] = useState("");
  const [newStatus, setNewStatus] = useState<"NEW" | "QUALIFIED" | "CONTACTED">("CONTACTED");
  const [newNotes, setNewNotes] = useState("");
  const [newCustomFields, setNewCustomFields] = useState<Record<string, string>>({});
  const [triggerAiCall, setTriggerAiCall] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchRepPortal = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const [meRes, cfgRes] = await Promise.all([
        fetch(`/api/rep/me?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/rep/leads", { cache: "no-store" }),
      ]);

      if (meRes.status === 401) {
        router.replace("/rep/login");
        return;
      }

      const data = await meRes.json();
      if (meRes.ok) {
        setRep(data.rep);
        setMetrics(data.metrics);
        setLeads(data.leads || []);
      }

      if (cfgRes.ok) {
        const cfgData = await cfgRes.json();
        if (cfgData.lead_form_config) setFormConfig(cfgData.lead_form_config);
        if (
          Array.isArray(cfgData.service_interests) &&
          cfgData.service_interests.length > 0
        ) {
          setServiceInterests(cfgData.service_interests);
          setNewInterest((prev) => prev || cfgData.service_interests[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [router, statusFilter, searchQuery]);

  useEffect(() => {
    fetchRepPortal();
  }, [fetchRepPortal]);

  const selectedLead = leads.find((l) => l.id === selectedLeadId) || null;

  const openLeadDrawer = (lead: LeadDTO) => {
    setSelectedLeadId(lead.id);
    setDrawerStatus(lead.status);
    setDrawerNotes(lead.rep_notes || "");
    setSaveBanner(null);
  };

  const handleSaveLeadUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead) return;
    setSavingLead(true);
    setSaveBanner(null);
    try {
      const res = await fetch(`/api/rep/leads/${selectedLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: drawerStatus,
          rep_notes: drawerNotes,
        }),
      });
      if (res.ok) {
        setSaveBanner("Lead status & notes updated.");
        fetchRepPortal();
      }
    } finally {
      setSavingLead(false);
    }
  };

  const handleRepCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLead(true);
    setCreateError(null);

    const prefix = formConfig.default_country_code || "+91";
    const cleaned = newPhone.trim();
    const formattedPhone = cleaned.startsWith("+")
      ? cleaned
      : `${prefix}${cleaned.replace(/^0+/, "").replace(/\D/g, "")}`;

    try {
      const res = await fetch("/api/rep/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          phone: formattedPhone,
          email: formConfig.show_email ? newEmail : "",
          interest: formConfig.show_interest
            ? newInterest || serviceInterests[0]
            : serviceInterests[0],
          status: newStatus,
          rep_notes: newNotes || null,
          custom_fields: newCustomFields,
          trigger_ai_call: triggerAiCall,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Failed to add lead.");
        return;
      }
      setShowAddModal(false);
      setNewName("");
      setNewPhone("");
      setNewEmail("");
      setNewNotes("");
      setNewCustomFields({});
      setTriggerAiCall(false);
      fetchRepPortal();
    } finally {
      setCreatingLead(false);
    }
  };

  const handleToggleAvailability = async () => {
    if (!rep) return;
    const res = await fetch("/api/rep/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !rep.is_active }),
    });
    if (res.ok) {
      const data = await res.json();
      setRep(data.rep);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/rep/logout", { method: "POST" });
    router.replace("/rep/login");
  };

  if (loading && !rep) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                Welcome, {rep?.name}
              </h1>
              <p className="text-xs text-slate-500">
                {rep?.email} • {rep?.phone_whatsapp}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/leads"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Kanban className="h-3.5 w-3.5" />
              CRM / Leads
            </Link>
            <Link
              href="/proforma"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Proforma Invoices
            </Link>
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Package className="h-3.5 w-3.5" />
              Products
            </Link>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Lead
            </button>

            <button
              type="button"
              onClick={handleToggleAvailability}
              className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                rep?.is_active
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-300 bg-slate-100 text-slate-600"
              }`}
            >
              Round-Robin: {rep?.is_active ? "Active" : "Paused"}
            </button>

            <button
              type="button"
              onClick={fetchRepPortal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Rep KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>My Assigned Leads</span>
              <Users className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {metrics?.totalAssigned ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Needs Follow-Up</span>
              <Clock className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {metrics?.needsFollowUp ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Contacted</span>
              <CheckCircle2 className="h-4 w-4 text-violet-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-violet-700">
              {metrics?.contactedCount ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
              <span>Follow-Up Rate</span>
              <Sparkles className="h-4 w-4 text-brand-600" />
            </div>
            <p className="mt-3 text-3xl font-bold text-slate-900">
              {metrics?.contactRate ?? 0}%
            </p>
          </div>
        </div>

        {/* Rep Leads Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(["ALL", "QUALIFIED", "CONTACTED", "DISQUALIFIED"] as const).map(
                (st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {st === "ALL" ? "All My Leads" : st}
                    </button>
                  );
                }
              )}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lead name, phone, interest..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-brand-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Lead</th>
                  <th className="px-5 py-3.5">Interest</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">AI Summary &amp; Notes</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                      No leads assigned matching your current filter.
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => {
                    const latestCall = lead.call_logs?.[0];
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => openLeadDrawer(lead)}
                        className="cursor-pointer hover:bg-slate-50 transition"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{lead.name}</p>
                          <p className="text-xs text-slate-500">{lead.phone}</p>
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-700">
                          {lead.interest}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              STATUS_BADGE[lead.status]
                            }`}
                          >
                            {lead.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 max-w-md">
                          <p className="truncate text-xs text-slate-600">
                            {latestCall?.ai_summary || "No AI summary recorded"}
                          </p>
                          {lead.rep_notes && (
                            <p className="mt-1 truncate text-[11px] font-medium text-violet-700">
                              Note: {lead.rep_notes}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <ChevronRight className="ml-auto h-4 w-4 text-slate-400" />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Sales Rep Lead Entry Modal (Admin-Customized Fields) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleRepCreateLead}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {formConfig.form_title}
                </h2>
                <p className="text-xs text-slate-500">
                  New lead will be assigned directly to {rep?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {createError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {formConfig.name_label} *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={formConfig.name_placeholder}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {formConfig.phone_label} *
                </label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder={`${formConfig.default_country_code}9876543210`}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {formConfig.show_email && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {formConfig.email_label}
                    {formConfig.email_required ? " *" : ""}
                  </label>
                  <input
                    type="email"
                    required={formConfig.email_required}
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder={formConfig.email_placeholder}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              {formConfig.show_interest && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    {formConfig.interest_label}
                  </label>
                  <select
                    value={newInterest}
                    onChange={(e) => setNewInterest(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  >
                    {serviceInterests.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Lead Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) =>
                    setNewStatus(
                      e.target.value as "NEW" | "QUALIFIED" | "CONTACTED"
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="QUALIFIED">QUALIFIED</option>
                  <option value="NEW">NEW</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CustomFieldsInputs
                fields={formConfig.custom_fields}
                values={newCustomFields}
                onChange={(key, val) =>
                  setNewCustomFields((prev) => ({ ...prev, [key]: val }))
                }
                compact
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Follow-Up Notes
              </label>
              <textarea
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Call outcome or follow-up reminder..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={triggerAiCall}
                onChange={(e) => setTriggerAiCall(e.target.checked)}
              />
              Trigger outbound AI qualification call
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingLead}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {creatingLead && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Lead
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sales Rep Lead Update Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedLead.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedLead.phone} {selectedLead.email ? `• ${selectedLead.email}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Quick Contact Buttons */}
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={`tel:${selectedLead.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call {selectedLead.phone}
                </a>
                <a
                  href={`https://wa.me/${selectedLead.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat on WhatsApp
                </a>
              </div>

              {/* Custom Form Answers */}
              {selectedLead.custom_fields &&
                Object.keys(selectedLead.custom_fields).length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Additional Lead Details
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                      {Object.entries(selectedLead.custom_fields).map(
                        ([key, val]) => (
                          <div
                            key={key}
                            className="rounded-lg bg-slate-50 p-2.5 border border-slate-100"
                          >
                            <p className="text-slate-400 capitalize">
                              {key.replace(/_/g, " ")}
                            </p>
                            <p className="mt-0.5 font-semibold text-slate-800">
                              {val}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}

              {/* Update Status & Notes Form */}
              <form
                onSubmit={handleSaveLeadUpdate}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                {saveBanner && (
                  <div className="rounded-lg bg-emerald-100 px-3 py-2 text-xs font-medium text-emerald-800">
                    {saveBanner}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Update Lead Status
                  </label>
                  <select
                    value={drawerStatus}
                    onChange={(e) =>
                      setDrawerStatus(e.target.value as LeadStatusType)
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="QUALIFIED">QUALIFIED (Pending Follow-Up)</option>
                    <option value="CONTACTED">CONTACTED (Reached / In Demo)</option>
                    <option value="DISQUALIFIED">DISQUALIFIED</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Follow-Up Notes
                  </label>
                  <textarea
                    rows={3}
                    value={drawerNotes}
                    onChange={(e) => setDrawerNotes(e.target.value)}
                    placeholder="Add call outcome, next follow-up date, or pricing notes..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingLead}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {savingLead ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Lead Update
                </button>
              </form>

              {/* AI Summary, Recording & Transcript */}
              {selectedLead.call_logs?.[0] && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <Sparkles className="h-4 w-4 text-brand-600" />
                      AI Call Summary ({selectedLead.call_logs[0].duration_seconds}s)
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700">
                      {selectedLead.call_logs[0].ai_summary}
                    </p>
                  </div>

                  {selectedLead.call_logs[0].recording_url && (
                    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                        <Volume2 className="h-4 w-4 text-brand-600" />
                        Call Recording
                      </div>
                      <audio
                        controls
                        className="w-full"
                        src={selectedLead.call_logs[0].recording_url}
                      />
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                      <FileText className="h-4 w-4 text-brand-600" />
                      Call Transcript
                    </div>
                    <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-sans text-xs text-slate-200">
                      {selectedLead.call_logs[0].transcript}
                    </pre>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
