"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Phone,
  Mail,
  Tag,
  Clock,
  CheckCircle2,
  XCircle,
  Volume2,
  FileText,
  UserCheck,
  Globe,
  PhoneCall,
  Sparkles,
  Loader2,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import type { LeadDTO, LeadStatusType, SalesRepDTO } from "@/types/lead";
import type { LeadFormConfig } from "@/lib/lead-form-config";
import { CustomFieldsInputs } from "@/components/CustomFieldsInputs";

interface LeadDetailDrawerProps {
  lead: LeadDTO | null;
  reps: SalesRepDTO[];
  formConfig?: LeadFormConfig | null;
  onClose: () => void;
  onLeadUpdated: () => void;
}

const STATUS_STYLES: Record<LeadStatusType, string> = {
  NEW: "bg-slate-100 text-slate-700 border-slate-200",
  CALLING: "bg-blue-50 text-blue-700 border-blue-200",
  QUALIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DISQUALIFIED: "bg-rose-50 text-rose-700 border-rose-200",
  CONTACTED: "bg-violet-50 text-violet-700 border-violet-200",
  PROPOSAL_SENT: "bg-amber-50 text-amber-800 border-amber-200",
  WON: "bg-green-50 text-green-800 border-green-200",
  LOST: "bg-rose-50 text-rose-700 border-rose-200",
};

export function LeadDetailDrawer({
  lead,
  reps,
  formConfig,
  onClose,
  onLeadUpdated,
}: LeadDetailDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [retryingCall, setRetryingCall] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable lead fields
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editInterest, setEditInterest] = useState("");
  const [editStatus, setEditStatus] = useState<LeadStatusType>("NEW");
  const [editRepId, setEditRepId] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editUtmSource, setEditUtmSource] = useState("");
  const [editUtmMedium, setEditUtmMedium] = useState("");
  const [editUtmCampaign, setEditUtmCampaign] = useState("");
  const [editGclid, setEditGclid] = useState("");
  const [editCustomFields, setEditCustomFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (lead) {
      setEditing(false);
      setActionMsg(null);
      setErrorMsg(null);
      setEditName(lead.name);
      setEditPhone(lead.phone);
      setEditEmail(lead.email);
      setEditInterest(lead.interest);
      setEditStatus(lead.status);
      setEditRepId(lead.assigned_rep_id || "");
      setEditNotes(lead.rep_notes || "");
      setEditUtmSource(lead.utm_source || "");
      setEditUtmMedium(lead.utm_medium || "");
      setEditUtmCampaign(lead.utm_campaign || "");
      setEditGclid(lead.gclid || "");
      setEditCustomFields(lead.custom_fields || {});
    }
  }, [lead]);

  if (!lead) return null;

  const latestCall = lead.call_logs?.[0] || null;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdating(true);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          phone: editPhone,
          email: editEmail,
          interest: editInterest,
          status: editStatus,
          assigned_rep_id: editRepId || null,
          rep_notes: editNotes || null,
          utm_source: editUtmSource || null,
          utm_medium: editUtmMedium || null,
          utm_campaign: editUtmCampaign || null,
          gclid: editGclid || null,
          custom_fields:
            Object.keys(editCustomFields).length > 0 ? editCustomFields : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update lead.");
        return;
      }
      setEditing(false);
      setActionMsg("Lead details updated.");
      onLeadUpdated();
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = async (newStatus: LeadStatusType) => {
    setUpdating(true);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setActionMsg(`Status updated to ${newStatus}`);
        onLeadUpdated();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleRepChange = async (repId: string) => {
    setUpdating(true);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assigned_rep_id: repId || null }),
      });
      if (res.ok) {
        setActionMsg("Assigned sales representative updated.");
        onLeadUpdated();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteLead = async () => {
    if (
      !window.confirm(
        `Delete lead "${lead.name}" and all associated call logs? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      if (res.ok) {
        onClose();
        onLeadUpdated();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Failed to delete lead.");
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleRetryCall = async () => {
    setRetryingCall(true);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "POST",
      });
      const data = await res.json();
      setActionMsg(data.call?.note || "Call request processed.");
      onLeadUpdated();
    } finally {
      setRetryingCall(false);
    }
  };

  const handleSimulateCallWebhook = async (qualify: boolean) => {
    setSimulating(true);
    setActionMsg(null);
    setErrorMsg(null);
    try {
      const transcript = qualify
        ? `Agent: Hi ${lead.name}, calling from VoiceQualify AI regarding ${lead.interest}. Are you looking to get started within the next 3 months?\nLead: Yes, we want to launch this month and have an INR 75,000 budget approved.`
        : `Agent: Hi ${lead.name}, calling regarding ${lead.interest}. Are you evaluating this for an active business project?\nLead: Just researching for a college project right now, no budget allocated yet.`;

      const res = await fetch("/api/webhooks/call-ended", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-simulation": "true",
        },
        body: JSON.stringify({
          lead_id: lead.id,
          external_call_id: `sim_${lead.id}_${Date.now()}`,
          duration_seconds: qualify ? 78 : 42,
          transcript,
          recording_url:
            "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
          ai_summary: qualify
            ? `${lead.name} confirmed immediate intent to deploy ${lead.interest} within this month with an INR 75,000 budget. Lead meets all qualification rules and is ready for sales follow-up.`
            : `${lead.name} is researching ${lead.interest} for a non-commercial project with no budget allocated. Lead was disqualified due to lack of budget and commercial intent.`,
          structured_analysis: {
            is_qualified: qualify,
            disqualification_reason: qualify
              ? null
              : "No allocated budget or commercial timeline.",
            budget_confirmed: qualify,
            timeline_under_3_months: qualify,
            genuine_intent: qualify,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setActionMsg(
          qualify
            ? `Simulated QUALIFIED call. Assigned rep: ${data.assigned_rep?.name || "None active"}`
            : "Simulated DISQUALIFIED call."
        );
        onLeadUpdated();
      } else {
        setErrorMsg(data.error || "Simulation failed.");
      }
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 truncate">
                {lead.name}
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_STYLES[lead.status]
                }`}
              >
                {lead.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500 font-mono">
              Lead ID: {lead.id} • Created{" "}
              {new Date(lead.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                editing
                  ? "border-slate-300 bg-slate-100 text-slate-800"
                  : "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              {editing ? "Cancel Edit" : "Edit Lead"}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteLead}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              title="Delete Lead"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {actionMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
              {actionMsg}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          {editing ? (
            /* Full Lead Modification Form */
            <form
              onSubmit={handleSaveEdit}
              className="rounded-xl border border-brand-200 bg-brand-50/30 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Modify Lead Details
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Phone (+91 / E.164)
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Service / Product Interest
                  </label>
                  <input
                    type="text"
                    required
                    value={editInterest}
                    onChange={(e) => setEditInterest(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as LeadStatusType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="NEW">NEW</option>
                    <option value="CALLING">CALLING</option>
                    <option value="QUALIFIED">QUALIFIED</option>
                    <option value="DISQUALIFIED">DISQUALIFIED</option>
                    <option value="CONTACTED">CONTACTED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Assigned Sales Rep
                  </label>
                  <select
                    value={editRepId}
                    onChange={(e) => setEditRepId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">Unassigned</option>
                    {reps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.is_active ? "" : "(Inactive)"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    utm_source
                  </label>
                  <input
                    type="text"
                    value={editUtmSource}
                    onChange={(e) => setEditUtmSource(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    utm_medium
                  </label>
                  <input
                    type="text"
                    value={editUtmMedium}
                    onChange={(e) => setEditUtmMedium(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    utm_campaign
                  </label>
                  <input
                    type="text"
                    value={editUtmCampaign}
                    onChange={(e) => setEditUtmCampaign(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600">
                    gclid
                  </label>
                  <input
                    type="text"
                    value={editGclid}
                    onChange={(e) => setEditGclid(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              {formConfig && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <CustomFieldsInputs
                    fields={formConfig.custom_fields}
                    values={editCustomFields}
                    onChange={(key, val) =>
                      setEditCustomFields((prev) => ({ ...prev, [key]: val }))
                    }
                    compact
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Admin / Sales Rep Notes
                </label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Add notes, budget details, or callback instructions..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {updating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Lead Changes
                </button>
              </div>
            </form>
          ) : (
            /* Contact & Pipeline Controls */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Lead Details
                </h3>
                <div className="flex items-center gap-2 text-sm text-slate-800">
                  <Phone className="h-4 w-4 text-slate-400" />
                  <span className="font-medium">{lead.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-800">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span className="truncate">{lead.email}</span>
                </div>
                <div className="flex items-start gap-2 text-sm text-slate-800">
                  <Tag className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                  <span>{lead.interest}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Quick Pipeline Update
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Lead Status
                  </label>
                  <select
                    disabled={updating}
                    value={lead.status}
                    onChange={(e) =>
                      handleStatusChange(e.target.value as LeadStatusType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="NEW">NEW</option>
                    <option value="CALLING">CALLING</option>
                    <option value="QUALIFIED">QUALIFIED</option>
                    <option value="DISQUALIFIED">DISQUALIFIED</option>
                    <option value="CONTACTED">CONTACTED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600">
                    <UserCheck className="h-3.5 w-3.5" />
                    Assigned Sales Rep
                  </label>
                  <select
                    disabled={updating}
                    value={lead.assigned_rep_id || ""}
                    onChange={(e) => handleRepChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="">Unassigned</option>
                    {reps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.is_active ? "" : "(Inactive)"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Custom Form Fields (if present) */}
          {lead.custom_fields &&
            Object.keys(lead.custom_fields).length > 0 &&
            !editing && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Custom Lead Form Answers
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  {Object.entries(lead.custom_fields).map(([key, val]) => (
                    <div
                      key={key}
                      className="rounded-lg bg-slate-50 p-2.5 border border-slate-100"
                    >
                      <p className="text-slate-400 capitalize">
                        {key.replace(/_/g, " ")}
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-800">{val}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Notes Banner (if present) */}
          {lead.rep_notes && !editing && (
            <div className="rounded-xl border border-violet-200 bg-violet-50 p-3.5 text-xs text-violet-900">
              <span className="font-semibold">Notes: </span>
              {lead.rep_notes}
            </div>
          )}

          {/* Google Ads / UTM Attribution */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2">
              <Globe className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Google Ads &amp; UTM Attribution
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-slate-400">utm_source</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {lead.utm_source || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-slate-400">utm_medium</p>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {lead.utm_medium || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-slate-400">utm_campaign</p>
                <p className="mt-0.5 font-semibold text-slate-800 truncate">
                  {lead.utm_campaign || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                <p className="text-slate-400">gclid</p>
                <p
                  className="mt-0.5 font-mono text-slate-800 truncate"
                  title={lead.gclid || ""}
                >
                  {lead.gclid || "—"}
                </p>
              </div>
            </div>
          </div>

          {/* AI Call Summary, Audio Recording & Transcript */}
          {latestCall ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-brand-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      AI Call Summary &amp; Verdict
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {latestCall.duration_seconds}s
                    </span>
                    {latestCall.is_qualified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Qualified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-700">
                        <XCircle className="h-3.5 w-3.5" />
                        Disqualified
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-slate-700 bg-slate-50 rounded-lg p-3.5 border border-slate-100">
                  {latestCall.ai_summary}
                </p>

                {latestCall.disqualification_reason && (
                  <p className="mt-2.5 text-xs font-medium text-rose-700 bg-rose-50 rounded-lg px-3 py-2 border border-rose-100">
                    Disqualification Reason: {latestCall.disqualification_reason}
                  </p>
                )}
              </div>

              {/* Call Recording Player */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-brand-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Call Recording
                    </h3>
                  </div>
                  {latestCall.recording_url && (
                    <a
                      href={latestCall.recording_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      Open Audio URL
                    </a>
                  )}
                </div>
                {latestCall.recording_url ? (
                  <audio
                    controls
                    className="w-full"
                    src={latestCall.recording_url}
                  >
                    Your browser does not support the audio element.
                  </audio>
                ) : (
                  <p className="text-xs text-slate-500">
                    No recording URL attached to this call log.
                  </p>
                )}
              </div>

              {/* Full Transcript */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-brand-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    Full Call Transcript
                  </h3>
                </div>
                <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-4 font-sans text-xs leading-relaxed text-slate-200">
                  {latestCall.transcript}
                </pre>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
              <PhoneCall className="mx-auto h-7 w-7 text-slate-400" />
              <h4 className="mt-2 text-sm font-semibold text-slate-800">
                No Call Logs Recorded Yet
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                Waiting for the Voice AI post-call webhook at{" "}
                <code className="font-mono">/api/webhooks/call-ended</code>.
              </p>
            </div>
          )}

          {/* Actions / QA Simulation */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Call Controls &amp; Webhook Testing
            </h4>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={retryingCall}
                onClick={handleRetryCall}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {retryingCall ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PhoneCall className="h-3.5 w-3.5" />
                )}
                Trigger AI Call
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulateCallWebhook(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                Simulate Qualified Call
              </button>

              <button
                type="button"
                disabled={simulating}
                onClick={() => handleSimulateCallWebhook(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Simulate Disqualified Call
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
