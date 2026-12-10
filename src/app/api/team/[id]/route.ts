import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";
import { getCurrentAdminSession, hashPassword } from "@/lib/auth";

const updateRepSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(160).optional(),
  phone_whatsapp: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid WhatsApp phone number (+91 or E.164).",
    })
    .optional(),
  password: z.string().min(6, "Password must be at least 6 characters.").max(100).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = updateRepSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sales rep update." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.email !== undefined) data.email = parsed.data.email.toLowerCase();
    if (parsed.data.phone_whatsapp !== undefined) {
      data.phone_whatsapp = normalizePhoneE164(parsed.data.phone_whatsapp);
    }
    if (parsed.data.password && parsed.data.password.trim().length >= 6) {
      data.password_hash = hashPassword(parsed.data.password);
    }
    if (parsed.data.is_active !== undefined) data.is_active = parsed.data.is_active;

    const rep = await prisma.salesRep.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone_whatsapp: true,
        is_active: true,
        last_assigned_at: true,
        created_at: true,
        _count: {
          select: { leads: true },
        },
      },
    });

    return NextResponse.json({ rep });
  } catch (err) {
    console.error("[PATCH /api/team/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update sales rep." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const { id } = await context.params;
    await prisma.salesRep.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/team/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to delete sales rep." },
      { status: 500 }
    );
  }
}
