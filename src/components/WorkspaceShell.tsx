"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Kanban,
  FileSpreadsheet,
  Package,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";

interface WorkspaceShellProps {
  role: "ADMIN" | "SALESPERSON";
  actorName: string;
  children: React.ReactNode;
}

export function WorkspaceShell({
  role,
  actorName,
  children,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  if (role === "ADMIN") {
    return <DashboardShell>{children}</DashboardShell>;
  }

  const handleRepLogout = async () => {
    await fetch("/api/rep/logout", { method: "POST" });
    router.replace("/rep/login");
    router.refresh();
  };

  const navItems = [
    { href: "/rep/dashboard", label: "My Portal", icon: LayoutDashboard },
    { href: "/leads", label: "CRM / Leads", icon: Kanban },
    { href: "/proforma", label: "Proforma Invoices", icon: FileSpreadsheet },
    { href: "/products", label: "Products", icon: Package },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">VoiceQualify CRM</p>
              <p className="text-[11px] text-slate-500">
                Salesperson: {actorName}
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 overflow-x-auto">
            {navItems.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-brand-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleRepLogout}
              className="ml-2 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8 print:p-0 print:max-w-none">
        {children}
      </main>
    </div>
  );
}
