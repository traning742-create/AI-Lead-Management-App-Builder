"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  UserPlus,
  Pencil,
  Trash2,
  Check,
  X,
  Phone,
  Mail,
  Clock,
  Loader2,
  Users,
  KeyRound,
  ExternalLink,
} from "lucide-react";
import type { SalesRepDTO } from "@/types/lead";

export default function SalesTeamPage() {
  const [reps, setReps] = useState<SalesRepDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Add form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneWhatsapp, setPhoneWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const fetchReps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/team", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load sales team.");
        return;
      }
      setReps(data.reps || []);
    } catch {
      setError("Network error loading sales team.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReps();
  }, [fetchReps]);

  const handleAddRep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSavingNew(true);

    const formattedPhone = phoneWhatsapp.trim().startsWith("+")
      ? phoneWhatsapp.trim()
      : `+91${phoneWhatsapp.trim().replace(/^0+/, "").replace(/\D/g, "")}`;

    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone_whatsapp: formattedPhone,
          ...(password.trim() ? { password: password.trim() } : {}),
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to add sales rep.");
        return;
      }
      setInfoMsg(
        `Added ${name}. Portal login: ${email.toLowerCase()} (password: ${
          password.trim() || "Rep@1234"
        })`
      );
      setName("");
      setEmail("");
      setPhoneWhatsapp("");
      setPassword("");
      fetchReps();
    } finally {
      setSavingNew(false);
    }
  };

  const handleToggleActive = async (rep: SalesRepDTO) => {
    const res = await fetch(`/api/team/${rep.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !rep.is_active }),
    });
    if (res.ok) {
      fetchReps();
    }
  };

  const startEdit = (rep: SalesRepDTO) => {
    setEditingId(rep.id);
    setEditName(rep.name);
    setEditEmail(rep.email);
    setEditPhone(rep.phone_whatsapp);
    setEditPassword("");
  };

  const saveEdit = async (id: string) => {
    setError(null);
    setInfoMsg(null);
    const res = await fetch(`/api/team/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editName,
        email: editEmail,
        phone_whatsapp: editPhone,
        ...(editPassword.trim() ? { password: editPassword.trim() } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to update sales rep.");
      return;
    }
    setEditingId(null);
    setInfoMsg(
      editPassword.trim()
        ? `Updated ${editName} and reset portal password.`
        : `Updated ${editName}.`
    );
    fetchReps();
  };

  const handleDelete = async (rep: SalesRepDTO) => {
    if (!window.confirm(`Remove ${rep.name} from the sales team?`)) return;
    const res = await fetch(`/api/team/${rep.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchReps();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sales Team Configuration &amp; Credentials
          </h1>
          <p className="text-sm text-slate-500">
            Configure reps for round-robin routing and manage their login
            credentials for the Sales Rep Portal.
          </p>
        </div>

        <Link
          href="/rep/login"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 transition"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Open Sales Rep Login (/rep/login)
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {infoMsg}
        </div>
      )}

      {/* Add New Sales Rep Form */}
      <form
        onSubmit={handleAddRep}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-brand-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Add Sales Representative
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Default password if blank: <code className="font-mono">Rep@1234</code>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name (e.g. Aarav Sharma)"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Login Email"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
          />
          <input
            type="tel"
            required
            value={phoneWhatsapp}
            onChange={(e) => setPhoneWhatsapp(e.target.value)}
            placeholder="WhatsApp (+919820112233)"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Portal Password (min 6)"
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingNew}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 transition"
          >
            {savingNew ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Add Rep
          </button>
        </div>
      </form>

      {/* Sales Team List */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Representative</th>
                <th className="px-5 py-3.5">WhatsApp &amp; Login Email</th>
                <th className="px-5 py-3.5">Assigned Leads</th>
                <th className="px-5 py-3.5">Last Assigned</th>
                <th className="px-5 py-3.5">Round-Robin Active</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && reps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : reps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    <Users className="mx-auto h-6 w-6 text-slate-300" />
                    <p className="mt-2 text-sm">No sales reps added yet.</p>
                  </td>
                </tr>
              ) : (
                reps.map((rep) => {
                  const isEditing = editingId === rep.id;
                  return (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                            />
                            <input
                              type="password"
                              value={editPassword}
                              onChange={(e) => setEditPassword(e.target.value)}
                              placeholder="New password (optional)"
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <span className="font-semibold text-slate-900">
                            {rep.name}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-600">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <input
                              type="tel"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                            />
                            <input
                              type="email"
                              value={editEmail}
                              onChange={(e) => setEditEmail(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                            />
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-medium text-slate-800">
                              <Phone className="h-3.5 w-3.5 text-emerald-600" />
                              {rep.phone_whatsapp}
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Mail className="h-3.5 w-3.5 text-slate-400" />
                              {rep.email}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                          {rep._count?.leads ?? 0}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {rep.last_assigned_at
                            ? new Date(rep.last_assigned_at).toLocaleString()
                            : "Never (Next in queue)"}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(rep)}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                            rep.is_active ? "bg-emerald-500" : "bg-slate-300"
                          }`}
                          aria-label={`Toggle ${rep.name} active status`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                              rep.is_active ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </td>

                      <td className="px-5 py-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveEdit(rep.id)}
                              className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                              title="Save"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-lg bg-slate-200 p-1.5 text-slate-700 hover:bg-slate-300"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(rep)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              title="Edit & Reset Password"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(rep)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
