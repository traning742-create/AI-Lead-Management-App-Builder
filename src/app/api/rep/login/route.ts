import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  REP_SESSION_COOKIE,
  signRepSession,
  verifyPassword,
} from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials." },
        { status: 400 }
      );
    }

    const rep = await prisma.salesRep.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (!rep || !verifyPassword(parsed.data.password, rep.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const token = signRepSession({
      repId: rep.id,
      email: rep.email,
      name: rep.name,
    });

    const response = NextResponse.json({
      success: true,
      rep: {
        id: rep.id,
        name: rep.name,
        email: rep.email,
        phone_whatsapp: rep.phone_whatsapp,
        is_active: rep.is_active,
      },
    });

    response.cookies.set(REP_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("[POST /api/rep/login] Error:", err);
    return NextResponse.json(
      { error: "Failed to authenticate." },
      { status: 500 }
    );
  }
}
