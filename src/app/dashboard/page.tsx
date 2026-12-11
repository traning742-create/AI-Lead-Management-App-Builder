"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Users,
  PhoneOutgoing,
  TrendingUp,
  CheckCircle2,
  Search,
  RefreshCw,
  Loader2,
  ChevronRight,
  UserCheck,
  Download,
  FilterX,
  Plus,
  X,
} from "lucide-react";
import { LeadDetailDrawer } from "@/components/LeadDetailDrawer";
import { CustomFieldsInputs } from "@/components/CustomFieldsInputs";
import {
  DEFAULT_LEAD_FORM_CONFIG,
  type LeadFormConfig,
} from "@/lib/lead-form-config";
import type {
  DashboardMetricsDTO,
  LeadDTO,
  LeadStatusType,
  SalesRepDTO,
} from "@/types/lead";

const STATUS_FILTERS: Array<{ label: string; value: "ALL" | LeadStatusType }> = [
  { label: "All Leads", value: "ALL" },
  { label: "New", value: "NEW" },
  { label: "Calling", value: "CALLING" },
  { label: "Qualified", value: "QUALIFIED" },
  { label: "Disqualified", value: "DISQUALIFIED" },
  { label: "Contacted", value: "CONTACTED" },
];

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

interface ExtendedMetricsDTO extends DashboardMetricsDTO {
  utmSources?: string[];
}

function escapeCsvCell(value: unknown): string {
  const str = value == null ? "" : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export default function AdminDashboardPage() {
  const [leads, setLeads] = useState<LeadDTO[]>([]);
  const [metrics, setMetrics] = useState<ExtendedMetricsDTO | null>(null);
  const [reps, setReps] = useState<SalesRepDTO[]>([]);
  const [formConfig, setFormConfig] = useState<LeadFormConfig>(
    DEFAULT_LEAD_FORM_CONFIG
  );
  const [serviceInterests, setServiceInterests] = useState<string[]>([
    "AI Voice Qualification & CRM Automation",
  ]);

  const [statusFilter, setStatusFilter] = useState<"ALL" | LeadStatusType>("ALL");
  const [repFilter, setRepFilter] = useState<string>("ALL");
  const [utmFilter, setUtmFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Add Lead Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newInterest, setNewInterest] = useState("");
  const [newStatus, setNewStatus] = useState<LeadStatusType>("NEW");
  const [newRepId, setNewRepId] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newCustomFields, setNewCustomFields] = useState<Record<string, string>>({});
  const [triggerAiCall, setTriggerAiCall] = useState(false);
  const [creatingLead, setCreatingLead] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (repFilter !== "ALL") params.set("repId", repFilter);
      if (utmFilter !== "ALL") params.set("utmSource", utmFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const [leadsRes, teamRes, settingsRes] = await Promise.all([
        fetch(`/api/leads?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/team", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);

      const leadsData = await leadsRes.json();
      const teamData = await teamRes.json();
      const settingsData = await settingsRes.json().catch(() => ({}));

      if (!leadsRes.ok) {
        setError(leadsData.error || "Failed to load dashboard metrics.");
        return;
      }

      setLeads(leadsData.leads || []);
      setMetrics(leadsData.metrics || null);
      if (teamRes.ok) {
        setReps(teamData.reps || []);
      }
      if (settingsRes.ok && settingsData.settings) {
        if (settingsData.settings.lead_form_config) {
          setFormConfig(settingsData.settings.lead_form_config);
        }
        if (
          Array.isArray(settingsData.settings.service_interests) &&
          settingsData.settings.service_interests.length > 0
        ) {
          setServiceInterests(settingsData.settings.service_interests);
          setNewInterest((prev) => prev || settingsData.settings.service_interests[0]);
        }
      }
    } catch {
      setError("Unable to reach API. Ensure database is running.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, repFilter, utmFilter, dateFrom, dateTo, searchQuery]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const clearAllFilters = () => {
    setStatusFilter("ALL");
    setRepFilter("ALL");
    setUtmFilter("ALL");
    setDateFrom("");
    setDateTo("");
    setSearchQuery("");
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingLead(true);
    setCreateError(null);

    const prefix = formConfig.default_country_code || "+91";
    const cleaned = newPhone.trim();
    const formattedPhone = cleaned.startsWith("+")
      ? cleaned
      : `${prefix}${cleaned.replace(/^0+/, "").replace(/\D/g, "")}`;

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          phone: formattedPhone,
          email: newEmail,
          interest: newInterest || serviceInterests[0],
          status: newStatus,
          assigned_rep_id: newRepId || null,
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
      fetchData();
    } finally {
      setCreatingLead(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Lead ID",
      "Name",
      "Phone",
      "Email",
      "Interest",
      "Status",
      "Assigned Rep",
      "UTM Source",
      "UTM Medium",
      "UTM Campaign",
      "GCLID",
      "Custom Fields",
      "Call Duration (s)",
      "AI Summary",
      "Rep Notes",
      "Created At",
    ];

    const rows = leads.map((l) => {
      const latestCall = l.call_logs?.[0];
      return [
        l.id,
        l.name,
        l.phone,
        l.email,
        l.interest,
        l.status,
        l.assigned_rep?.name || "Unassigned",
        l.utm_source || "",
        l.utm_medium || "",
        l.utm_campaign || "",
        l.gclid || "",
        l.custom_fields ? JSON.stringify(l.custom_fields) : "",
        latestCall?.duration_seconds ?? "",
        latestCall?.ai_summary || "",
        l.rep_notes || "",
        new Date(l.created_at).toISOString(),
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csvContent = [headers.map(escapeCsvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `leads-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const selectedLead =
    leads.find((lead) => lead.id === selectedLeadId) || null;

  const hasActiveFilter =
    statusFilter !== "ALL" ||
    repFilter !== "ALL" ||
    utmFilter !== "ALL" ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(searchQuery.trim());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Admin Leads Report &amp; Qualification Pipeline
          </h1>
          <p className="text-sm text-slate-500">
            Filter leads by status, sales rep, Google Ads/UTM source, or date
            range and export CSV reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm transition"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={leads.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 shadow-sm transition"
          >
            <Download className="h-4 w-4" />
            Export CSV ({leads.length})
          </button>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 shadow-sm transition"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Overview Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Leads
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {metrics?.totalLeads ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics?.statusCounts.NEW ?? 0} awaiting call trigger
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Calls Triggered
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <PhoneOutgoing className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {metrics?.callsTriggered ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics?.statusCounts.CALLING ?? 0} currently in progress
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Qualification Rate
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {metrics?.qualificationRate ?? 0}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics?.qualifiedCount ?? 0} qualified /{" "}
            {metrics?.statusCounts.DISQUALIFIED ?? 0} disqualified
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Leads per Sales Rep
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 space-y-1.5 max-h-20 overflow-y-auto">
            {metrics?.leadsPerRep && metrics.leadsPerRep.length > 0 ? (
              metrics.leadsPerRep.map((rep) => (
                <div
                  key={rep.id}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="truncate font-medium text-slate-700">
                    {rep.name}
                    {!rep.is_active && (
                      <span className="ml-1 text-[10px] text-slate-400">
                        (off)
                      </span>
                    )}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                    {rep.lead_count}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400">No sales reps configured</p>
            )}
          </div>
        </div>
      </div>

      {/* Filters & Report Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((filter) => {
                const active = statusFilter === filter.value;
                const count =
                  filter.value === "ALL"
                    ? metrics?.totalLeads
                    : metrics?.statusCounts[filter.value];

                return (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setStatusFilter(filter.value)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    <span>{filter.label}</span>
                    {typeof count === "number" && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white text-slate-700"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, phone, gclid, campaign..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 text-xs">
            <select
              value={repFilter}
              onChange={(e) => setRepFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Sales Reps</option>
              <option value="UNASSIGNED">Unassigned Only</option>
              {reps.map((r) => (
                <option key={r.id} value={r.id}>
                  Rep: {r.name}
                </option>
              ))}
            </select>

            <select
              value={utmFilter}
              onChange={(e) => setUtmFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Traffic Sources</option>
              <option value="DIRECT">Direct / No UTM</option>
              {(metrics?.utmSources || []).map((src) => (
                <option key={src} value={src}>
                  Source: {src}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <FilterX className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {/* Leads Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Lead</th>
                <th className="px-5 py-3.5">Interest &amp; Source</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Assigned Rep</th>
                <th className="px-5 py-3.5">AI Summary</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-600" />
                    <p className="mt-2 text-xs">Loading pipeline...</p>
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-slate-300" />
                    <p className="mt-2 text-sm font-medium">
                      No leads match your current filters.
                    </p>
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const latestCall = lead.call_logs?.[0];
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="cursor-pointer hover:bg-slate-50/90 transition"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{lead.name}</p>
                        <p className="text-xs text-slate-500">{lead.phone}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="max-w-[220px] truncate text-xs font-medium text-slate-800">
                          {lead.interest}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {lead.utm_source || "direct"}
                          {lead.utm_campaign ? ` • ${lead.utm_campaign}` : ""}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_BADGE[lead.status]
                          }`}
                        >
                          {lead.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-700">
                        {lead.assigned_rep ? (
                          <span className="font-medium text-slate-900">
                            {lead.assigned_rep.name}
                          </span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="max-w-xs truncate text-xs text-slate-600">
                          {latestCall?.ai_summary || "Pending AI call completion"}
                        </p>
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

      {/* Add Lead Modal (uses Customized Form Config) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateLead}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Add New Lead (Customized Form)
              </h2>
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
                  Initial Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) =>
                    setNewStatus(e.target.value as LeadStatusType)
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="NEW">NEW</option>
                  <option value="QUALIFIED">QUALIFIED</option>
                  <option value="CONTACTED">CONTACTED</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Assign Sales Rep
                </label>
                <select
                  value={newRepId}
                  onChange={(e) => setNewRepId(e.target.value)}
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
                Notes
              </label>
              <textarea
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Optional admin or sales rep notes..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={triggerAiCall}
                onChange={(e) => setTriggerAiCall(e.target.checked)}
              />
              Trigger outbound AI qualification call immediately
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

      {/* Side Drawer */}
      <LeadDetailDrawer
        lead={selectedLead}
        reps={reps}
        formConfig={formConfig}
        onClose={() => setSelectedLeadId(null)}
        onLeadUpdated={fetchData}
      />
    </div>
  );
}
