import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma, getDatabaseUrl } from "@/lib/prisma";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";
import { getCurrentAdminSession, hashPassword } from "@/lib/auth";

const createRepSchema = z.object({
  name: z.string().trim().min(2, "Rep name is required.").max(120),
  email: z.string().trim().email("Valid email is required.").max(160),
  phone_whatsapp: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid WhatsApp phone number (+91 or E.164).",
    }),
  password: z
    .string()
    .min(6, "Login password must be at least 6 characters.")
    .max(100)
    .optional(),
  is_active: z.boolean().optional().default(true),
});

const repPublicSelect = {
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
};

export async function GET() {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const dbUrl = getDatabaseUrl();
    if (!dbUrl) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is missing. Link your Neon/Postgres store to this Vercel project (or add DATABASE_URL in Settings -> Environment Variables) and redeploy.",
        },
        { status: 503 }
      );
    }

    if (dbUrl.includes("[YOUR-DB-PASSWORD]")) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL password placeholder is not set yet. Replace [YOUR-DB-PASSWORD] in DATABASE_URL.",
        },
        { status: 503 }
      );
    }

    const reps = await prisma.salesRep.findMany({
      select: repPublicSelect,
      orderBy: [{ is_active: "desc" }, { last_assigned_at: "asc" }],
    });

    return NextResponse.json({ reps });
  } catch (err) {
    console.error("[GET /api/team] Error:", err);
    return NextResponse.json(
      { error: "Failed to fetch sales team." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createRepSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid sales rep data." },
        { status: 400 }
      );
    }

    const passwordHash = hashPassword(parsed.data.password || "Rep@1234");

    const rep = await prisma.salesRep.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        phone_whatsapp: normalizePhoneE164(parsed.data.phone_whatsapp),
        password_hash: passwordHash,
        is_active: parsed.data.is_active,
      },
      select: repPublicSelect,
    });

    return NextResponse.json({ rep }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/team] Error:", err);
    return NextResponse.json(
      { error: "Failed to create sales rep. Email may already exist." },
      { status: 400 }
    );
  }
}
