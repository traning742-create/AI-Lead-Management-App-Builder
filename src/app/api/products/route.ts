import { NextRequest, NextResponse } from "next/server";
import { ProductUnit } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const onlyActive = searchParams.get("active") === "true";

    const products = await prisma.product.findMany({
      where: onlyActive ? { is_active: true } : {},
      orderBy: [{ is_active: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ actor, products });
  } catch (err) {
    console.error("[GET /api/products] Error:", err);
    return NextResponse.json(
      { error: "Failed to load products." },
      { status: 500 }
    );
  }
}

const createProductSchema = z.object({
  sku_code: z.string().trim().min(2, "SKU code is required.").max(60),
  name: z.string().trim().min(2, "Product name is required.").max(180),
  description: z.string().trim().max(500).optional().nullable(),
  hsn_sac_code: z.string().trim().min(2, "HSN/SAC code is required.").max(20),
  unit: z.nativeEnum(ProductUnit).default(ProductUnit.NOS),
  base_price: z.coerce.number().min(0, "Base price must be >= 0."),
  tax_rate: z.coerce
    .number()
    .refine((v) => [0, 5, 12, 18, 28].includes(v), {
      message: "Tax rate must be 0, 5, 12, 18, or 28%.",
    }),
  is_active: z.boolean().optional().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (actor.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can create products." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const product = await prisma.product.create({
      data: {
        sku_code: d.sku_code.toUpperCase(),
        name: d.name,
        description: d.description || null,
        hsn_sac_code: d.hsn_sac_code,
        unit: d.unit,
        base_price: d.base_price,
        tax_rate: d.tax_rate,
        is_active: d.is_active,
      },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/products] Error:", err);
    return NextResponse.json(
      { error: "Failed to create product. SKU code may already exist." },
      { status: 400 }
    );
  }
}
