"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  LayoutDashboard,
  Users,
  Settings,
  ExternalLink,
  PhoneCall,
  LogOut,
  Kanban,
  FileSpreadsheet,
  Package,
} from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "AI Voice Pipeline",
    icon: LayoutDashboard,
  },
  {
    href: "/leads",
    label: "CRM / Leads",
    icon: Kanban,
  },
  {
    href: "/proforma",
    label: "Proforma Invoices",
    icon: FileSpreadsheet,
  },
  {
    href: "/products",
    label: "Products",
    icon: Package,
  },
  {
    href: "/dashboard/team",
    label: "Sales Team",
    icon: Users,
  },
  {
    href: "/dashboard/settings",
    label: "Landing, Ads & AI Setup",
    icon: Settings,
  },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleAdminLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 md:min-h-screen bg-slate-950 text-slate-200 flex flex-col border-b md:border-b-0 md:border-r border-slate-800 shrink-0 print:hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">
                VoiceQualify AI
              </p>
              <p className="text-[11px] text-slate-400">Admin &amp; Sales Ops</p>
            </div>
          </Link>
        </div>

        <nav className="flex md:flex-col gap-1 p-3 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                  isActive
                    ? "bg-brand-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto hidden md:block p-4 border-t border-slate-800/80 space-y-2.5">
          <div className="rounded-xl bg-slate-900 p-3 border border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <PhoneCall className="h-3.5 w-3.5" />
              <span>Voice Webhook Active</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 font-mono break-all">
              /api/webhooks/call-ended
            </p>
          </div>

          <Link
            href="/rep/login"
            className="flex items-center justify-between rounded-xl border border-brand-500/40 bg-brand-600/20 px-3.5 py-2 text-xs font-semibold text-brand-100 hover:bg-brand-600/30 transition"
          >
            <span>Sales Rep Portal</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/"
            className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/60 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
          >
            <span>Open Landing Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/50 transition"
          >
            <span>Admin Logout</span>
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between md:hidden print:hidden">
          <span className="text-sm font-semibold text-slate-800">Admin Panel</span>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600"
            >
              Landing
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 print:p-0 print:max-w-none">{children}</main>
      </div>
    </div>
  );
}
