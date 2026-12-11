import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import { getEffectiveSettings } from "@/lib/settings";
import {
  ProformaBuilder,
  type BuilderInitialData,
} from "@/components/ProformaBuilder";

export const dynamic = "force-dynamic";

export default async function NewProformaPage({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;

  const { leadId } = await searchParams;

  const [leads, products, settings] = await Promise.all([
    prisma.lead.findMany({
      where:
        actor.role === "SALESPERSON"
          ? { assigned_rep_id: actor.repId }
          : {},
      select: {
        id: true,
        name: true,
        company_name: true,
        contact_person: true,
        gstin: true,
        billing_address: true,
        shipping_address: true,
        state_code: true,
      },
      orderBy: { updated_at: "desc" },
    }),
    prisma.product.findMany({
      where: { is_active: true },
      orderBy: { name: "asc" },
    }),
    getEffectiveSettings(),
  ]);

  const preselectedLead = leads.find((l) => l.id === leadId) || null;
  const today = new Date();
  const validUntil = new Date(today.getTime() + 1000 * 60 * 60 * 24 * 15);

  const initialData: BuilderInitialData = {
    lead_id: preselectedLead?.id || "",
    issue_date: today.toISOString().slice(0, 10),
    valid_until: validUntil.toISOString().slice(0, 10),
    status: "DRAFT",
    seller_state_code: settings.seller_state_code || "07",
    buyer_state_code:
      preselectedLead?.state_code || settings.seller_state_code || "07",
    payment_terms: settings.default_payment_terms,
    delivery_terms: settings.default_delivery_terms,
    bank_details: settings.default_bank_details,
    notes: "",
    items: [],
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={preselectedLead ? `/leads/${preselectedLead.id}` : "/proforma"}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">
          Generate Proforma Invoice
        </h1>
        <p className="text-sm text-slate-500">
          Select a lead and add products/services—GST (CGST+SGST or IGST) is
          computed automatically from seller and buyer state codes.
        </p>
      </div>

      <ProformaBuilder
        mode="create"
        leads={leads}
        products={products.map((p) => ({
          id: p.id,
          sku_code: p.sku_code,
          name: p.name,
          description: p.description,
          hsn_sac_code: p.hsn_sac_code,
          unit: p.unit,
          base_price: Number(p.base_price),
          tax_rate: p.tax_rate,
        }))}
        initialData={initialData}
      />
    </div>
  );
}
