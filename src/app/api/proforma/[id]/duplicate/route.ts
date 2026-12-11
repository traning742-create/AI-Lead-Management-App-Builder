import { NextRequest, NextResponse } from "next/server";
import { ProformaStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";
import { getCurrentIndianFinancialYear } from "@/lib/gst";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const source = await prisma.proformaInvoice.findUnique({
      where: { id },
      include: {
        lead: true,
        items: true,
      },
    });

    if (!source) {
      return NextResponse.json(
        { error: "Proforma Invoice not found." },
        { status: 404 }
      );
    }

    if (
      actor.role === "SALESPERSON" &&
      source.lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const now = new Date();
    const validUntil = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 15);
    const fy = getCurrentIndianFinancialYear(now);
    const prefix = `PI/${fy}/`;

    const duplicated = await prisma.$transaction(async (tx) => {
      const latest = await tx.proformaInvoice.findFirst({
        where: { pi_number: { startsWith: prefix } },
        orderBy: { pi_number: "desc" },
        select: { pi_number: true },
      });

      let nextNum = 1;
      if (latest?.pi_number) {
        const tail = Number(latest.pi_number.replace(prefix, ""));
        if (!Number.isNaN(tail) && tail > 0) nextNum = tail + 1;
      }
      const piNumber = `${prefix}${String(nextNum).padStart(4, "0")}`;

      return tx.proformaInvoice.create({
        data: {
          pi_number: piNumber,
          lead_id: source.lead_id,
          created_by_rep_id: actor.role === "SALESPERSON" ? actor.repId : null,
          created_by_role: actor.role,
          issue_date: now,
          valid_until: validUntil,
          status: ProformaStatus.DRAFT,
          seller_state_code: source.seller_state_code,
          buyer_state_code: source.buyer_state_code,
          subtotal: source.subtotal,
          cgst_total: source.cgst_total,
          sgst_total: source.sgst_total,
          igst_total: source.igst_total,
          round_off: source.round_off,
          grand_total: source.grand_total,
          payment_terms: source.payment_terms,
          delivery_terms: source.delivery_terms,
          bank_details: source.bank_details,
          notes: source.notes,
          items: {
            create: source.items.map((item) => ({
              product_id: item.product_id,
              item_name: item.item_name,
              description: item.description,
              hsn_sac_code: item.hsn_sac_code,
              quantity: item.quantity,
              unit: item.unit,
              unit_price: item.unit_price,
              discount_percent: item.discount_percent,
              taxable_amount: item.taxable_amount,
              tax_rate: item.tax_rate,
              cgst_amount: item.cgst_amount,
              sgst_amount: item.sgst_amount,
              igst_amount: item.igst_amount,
              line_total: item.line_total,
            })),
          },
        },
      });
    });

    return NextResponse.json({ proforma: duplicated }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/proforma/[id]/duplicate] Error:", err);
    return NextResponse.json(
      { error: "Failed to duplicate Proforma Invoice." },
      { status: 500 }
    );
  }
}
