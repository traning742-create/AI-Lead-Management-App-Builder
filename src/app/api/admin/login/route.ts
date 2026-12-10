import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  signAdminSession,
  verifyPassword,
} from "@/lib/auth";

const adminLoginSchema = z.object({
  password: z.string().min(1, "Admin password is required."),
});

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Password is required." },
        { status: 400 }
      );
    }

    const inputPassword = parsed.data.password;

    const settings = await prisma.qualificationSettings
      .findUnique({
        where: { id: "default" },
        select: { admin_password_hash: true },
      })
      .catch(() => null);

    let isValid = false;
    if (settings?.admin_password_hash) {
      isValid = verifyPassword(inputPassword, settings.admin_password_hash);
    } else {
      const expectedFallback = process.env.ADMIN_PASSWORD || "Admin@1234";
      isValid = safeEqualText(inputPassword, expectedFallback);
    }

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid admin password." },
        { status: 401 }
      );
    }

    const token = signAdminSession();
    const response = NextResponse.json({ success: true });

    response.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("[POST /api/admin/login] Error:", err);
    return NextResponse.json(
      { error: "Failed to sign in as admin." },
      { status: 500 }
    );
  }
}
