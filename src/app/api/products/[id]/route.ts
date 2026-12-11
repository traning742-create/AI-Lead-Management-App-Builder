import { NextRequest, NextResponse } from "next/server";
import { ProductUnit } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";

const updateProductSchema = z.object({
  sku_code: z.string().trim().min(2).max(60).optional(),
  name: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  hsn_sac_code: z.string().trim().min(2).max(20).optional(),
  unit: z.nativeEnum(ProductUnit).optional(),
  base_price: z.coerce.number().min(0).optional(),
  tax_rate: z.coerce
    .number()
    .refine((v) => [0, 5, 12, 18, 28].includes(v), {
      message: "Tax rate must be 0, 5, 12, 18, or 28%.",
    })
    .optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actor.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can modify products." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const data: Record<string, unknown> = {};
    if (d.sku_code !== undefined) data.sku_code = d.sku_code.toUpperCase();
    if (d.name !== undefined) data.name = d.name;
    if (d.description !== undefined) data.description = d.description || null;
    if (d.hsn_sac_code !== undefined) data.hsn_sac_code = d.hsn_sac_code;
    if (d.unit !== undefined) data.unit = d.unit;
    if (d.base_price !== undefined) data.base_price = d.base_price;
    if (d.tax_rate !== undefined) data.tax_rate = d.tax_rate;
    if (d.is_active !== undefined) data.is_active = d.is_active;

    const product = await prisma.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({ product });
  } catch (err) {
    console.error("[PATCH /api/products/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actor.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can delete products." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/products/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to delete product." },
      { status: 500 }
    );
  }
}
