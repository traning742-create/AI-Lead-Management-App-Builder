"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  FileSpreadsheet,
  MessageSquare,
  PhoneCall,
  CalendarClock,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { INDIAN_GST_STATES, formatINR } from "@/lib/gst";

interface LeadActivityItem {
  id: string;
  activity_type: "CALL" | "EMAIL" | "MEETING" | "NOTE" | "STATUS_CHANGE";
  actor_role: string;
  actor_name: string;
  summary: string;
  next_followup_date: string | null;
  created_at: string;
}

interface LeadProformaSummary {
  id: string;
  pi_number: string;
  status: string;
  issue_date: string;
  valid_until: string;
  grand_total: string | number;
  _count: { items: number };
}

interface LeadWorkspaceData {
  id: string;
  name: string;
  company_name: string | null;
  contact_person: string | null;
  phone: string;
  email: string;
  interest: string;
  gstin: string | null;
  billing_address: string | null;
  shipping_address: string | null;
  state_code: string | null;
  source: string | null;
  status: string;
  assigned_rep_id: string | null;
  rep_notes: string | null;
  next_followup_date: string | null;
  activities: LeadActivityItem[];
  proforma_invoices: LeadProformaSummary[];
  call_logs: Array<{
    id: string;
    duration_seconds: number;
    ai_summary: string;
    recording_url: string | null;
    is_qualified: boolean;
    created_at: string;
  }>;
}

export default function LeadWorkspacePage() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;

  const [lead, setLead] = useState<LeadWorkspaceData | null>(null);
  const [reps, setReps] = useState<Array<{ id: string; name: string }>>([]);
  const [actorRole, setActorRole] = useState<"ADMIN" | "SALESPERSON">("ADMIN");
  const [activeTab, setActiveTab] = useState<"activities" | "proformas">("activities");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Editable CRM fields
  const [companyName, setCompanyName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [stateCode, setStateCode] = useState("07");
  const [billingAddress, setBillingAddress] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [status, setStatus] = useState("NEW");
  const [assignedRepId, setAssignedRepId] = useState("");
  const [nextFollowup, setNextFollowup] = useState("");
  const [notes, setNotes] = useState("");

  // Activity form
  const [actType, setActType] = useState<"CALL" | "EMAIL" | "MEETING" | "NOTE">("CALL");
  const [actSummary, setActSummary] = useState("");
  const [actFollowup, setActFollowup] = useState("");
  const [loggingAct, setLoggingAct] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load lead workspace.");
        return;
      }
      const l = data.lead as LeadWorkspaceData;
      setLead(l);
      setReps(data.reps || []);
      if (data.actor?.role) setActorRole(data.actor.role);

      setCompanyName(l.company_name || "");
      setContactPerson(l.contact_person || l.name || "");
      setPhone(l.phone || "");
      setEmail(l.email || "");
      setGstin(l.gstin || "");
      setStateCode(l.state_code || "07");
      setBillingAddress(l.billing_address || "");
      setShippingAddress(l.shipping_address || "");
      setStatus(l.status);
      setAssignedRepId(l.assigned_rep_id || "");
      setNextFollowup(
        l.next_followup_date
          ? new Date(l.next_followup_date).toISOString().slice(0, 16)
          : ""
      );
      setNotes(l.rep_notes || "");
    } catch {
      setError("Network error loading lead workspace.");
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    setError(null);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyName || null,
          contact_person: contactPerson,
          phone,
          email,
          gstin: gstin || null,
          state_code: stateCode || null,
          billing_address: billingAddress || null,
          shipping_address: shippingAddress || null,
          status,
          ...(actorRole === "ADMIN"
            ? { assigned_rep_id: assignedRepId || null }
            : {}),
          next_followup_date: nextFollowup || null,
          rep_notes: notes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save lead details.");
        return;
      }
      setBanner("Lead CRM profile saved.");
      loadWorkspace();
    } finally {
      setSaving(false);
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingAct(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/leads/${leadId}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_type: actType,
          summary: actSummary,
          next_followup_date: actFollowup || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to log activity.");
        return;
      }
      setActSummary("");
      setActFollowup("");
      setBanner("Activity logged.");
      loadWorkspace();
    } finally {
      setLoggingAct(false);
    }
  };

  if (loading && !lead) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (error && !lead) {
    return (
      <div className="space-y-4">
        <Link
          href="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to CRM Leads
        </Link>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  if (!lead) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/leads"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to CRM Pipeline
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {lead.company_name || lead.contact_person || lead.name}
          </h1>
          <p className="text-xs text-slate-500">
            {lead.contact_person || lead.name} • {lead.phone} •{" "}
            {lead.gstin ? `GSTIN: ${lead.gstin}` : "Unregistered / No GSTIN"}
          </p>
        </div>

        <Link
          href={`/proforma/new?leadId=${lead.id}`}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Generate Proforma
        </Link>
      </div>

      {banner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          {banner}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: CRM Profile & GST Billing Details */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Company, GST &amp; Pipeline Details
            </h2>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Company Name
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Contact Person *
              </label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Phone *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Buyer GSTIN
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="27AAACA1234B1Z5"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Buyer State Code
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
              <label className="mb-1 block text-xs font-medium text-slate-600">
                CRM Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="NEW">NEW</option>
                <option value="CALLING">CALLING</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUALIFIED">QUALIFIED</option>
                <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                <option value="WON">WON</option>
                <option value="LOST">LOST</option>
                <option value="DISQUALIFIED">DISQUALIFIED</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Next Follow-Up
              </label>
              <input
                type="datetime-local"
                value={nextFollowup}
                onChange={(e) => setNextFollowup(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {actorRole === "ADMIN" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Assigned Salesperson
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

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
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
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Shipping Address
            </label>
            <textarea
              rows={2}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Internal Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs"
            />
          </div>
        </form>

        {/* Right: Activity Timeline & Proforma Invoices Tabs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("activities")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "activities"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Activity &amp; Follow-up Timeline ({lead.activities.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("proformas")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "proformas"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Proforma Invoices ({lead.proforma_invoices.length})
            </button>
          </div>

          {activeTab === "activities" ? (
            <div className="space-y-4">
              {/* Log Activity Form */}
              <form
                onSubmit={handleAddActivity}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Log Call, Meeting, or Follow-Up Note
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <select
                    value={actType}
                    onChange={(e) =>
                      setActType(
                        e.target.value as "CALL" | "EMAIL" | "MEETING" | "NOTE"
                      )
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="CALL">Phone Call</option>
                    <option value="EMAIL">Email</option>
                    <option value="MEETING">Meeting / Demo</option>
                    <option value="NOTE">Internal Note</option>
                  </select>
                  <input
                    type="datetime-local"
                    value={actFollowup}
                    onChange={(e) => setActFollowup(e.target.value)}
                    title="Next follow-up date (optional)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={actSummary}
                  onChange={(e) => setActSummary(e.target.value)}
                  placeholder="Describe conversation outcome, quote discussed, or next steps..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={loggingAct}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {loggingAct ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Log Activity
                </button>
              </form>

              {/* Timeline */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Timeline History
                </h3>

                {lead.call_logs.map((call) => (
                  <div
                    key={call.id}
                    className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800">
                        <PhoneCall className="h-3.5 w-3.5" />
                        AI Voice Qualification Call ({call.duration_seconds}s)
                      </span>
                      <span className="text-slate-500">
                        {new Date(call.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{call.ai_summary}</p>
                    {call.recording_url && (
                      <audio controls className="w-full h-8 mt-1" src={call.recording_url} />
                    )}
                  </div>
                ))}

                {lead.activities.length === 0 && lead.call_logs.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No activities logged yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {lead.activities.map((act) => (
                      <div
                        key={act.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                              {act.activity_type}
                            </span>
                            <span className="font-semibold text-slate-800">
                              {act.actor_name}
                            </span>
                          </div>
                          <span className="text-slate-400">
                            {new Date(act.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{act.summary}</p>
                        {act.next_followup_date && (
                          <p className="text-[11px] font-medium text-amber-700 inline-flex items-center gap-1 pt-1">
                            <CalendarClock className="h-3 w-3" />
                            Follow-up:{" "}
                            {new Date(act.next_followup_date).toLocaleString()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Proforma Invoices Tab */
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Proforma Invoices for this Lead
                </h3>
                <Link
                  href={`/proforma/new?leadId=${lead.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Generate Proforma
                </Link>
              </div>

              {lead.proforma_invoices.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                  No Proforma Invoices created for this lead yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {lead.proforma_invoices.map((pi) => (
                    <div
                      key={pi.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-mono text-sm font-bold text-slate-900">
                          {pi.pi_number}
                        </p>
                        <p className="text-xs text-slate-500">
                          Issued {new Date(pi.issue_date).toLocaleDateString()} •{" "}
                          {pi._count?.items ?? 0} line items • Status:{" "}
                          <span className="font-semibold text-slate-800">
                            {pi.status}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-slate-900">
                          {formatINR(pi.grand_total)}
                        </span>
                        <Link
                          href={`/proforma/${pi.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          View / Print
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
