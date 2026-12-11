import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LeadStatus, Prisma } from "@prisma/client";
import { prisma, getDatabaseUrl } from "@/lib/prisma";
import { getCurrentAdminSession } from "@/lib/auth";
import { isValidE164Phone, normalizePhoneE164 } from "@/lib/phone";
import { triggerOutboundAICall } from "@/lib/voice-ai";

export async function GET(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const repIdParam = searchParams.get("repId");
    const utmSourceParam = searchParams.get("utmSource");
    const dateFromParam = searchParams.get("dateFrom");
    const dateToParam = searchParams.get("dateTo");
    const search = searchParams.get("q")?.trim();

    const whereClause: Record<string, unknown> = {};
    if (
      statusParam &&
      statusParam !== "ALL" &&
      Object.values(LeadStatus).includes(statusParam as LeadStatus)
    ) {
      whereClause.status = statusParam as LeadStatus;
    }

    if (repIdParam && repIdParam !== "ALL") {
      if (repIdParam === "UNASSIGNED") {
        whereClause.assigned_rep_id = null;
      } else {
        whereClause.assigned_rep_id = repIdParam;
      }
    }

    if (utmSourceParam && utmSourceParam !== "ALL") {
      if (utmSourceParam === "DIRECT") {
        whereClause.utm_source = null;
      } else {
        whereClause.utm_source = utmSourceParam;
      }
    }

    if (dateFromParam || dateToParam) {
      const createdRange: Record<string, Date> = {};
      if (dateFromParam) {
        const fromDate = new Date(`${dateFromParam}T00:00:00.000Z`);
        if (!Number.isNaN(fromDate.getTime())) createdRange.gte = fromDate;
      }
      if (dateToParam) {
        const toDate = new Date(`${dateToParam}T23:59:59.999Z`);
        if (!Number.isNaN(toDate.getTime())) createdRange.lte = toDate;
      }
      if (Object.keys(createdRange).length > 0) {
        whereClause.created_at = createdRange;
      }
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { interest: { contains: search, mode: "insensitive" } },
        { utm_campaign: { contains: search, mode: "insensitive" } },
        { gclid: { contains: search, mode: "insensitive" } },
      ];
    }

    const [leads, allLeadStats, repsWithCounts, utmGroup] = await Promise.all([
      prisma.lead.findMany({
        where: whereClause,
        include: {
          assigned_rep: {
            select: {
              id: true,
              name: true,
              email: true,
              phone_whatsapp: true,
              is_active: true,
              last_assigned_at: true,
              created_at: true,
            },
          },
          call_logs: {
            orderBy: { created_at: "desc" },
          },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.lead.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      prisma.salesRep.findMany({
        select: {
          id: true,
          name: true,
          is_active: true,
          _count: {
            select: { leads: true },
          },
        },
        orderBy: { created_at: "asc" },
      }),
      prisma.lead.groupBy({
        by: ["utm_source"],
        _count: { id: true },
      }),
    ]);

    const statusCounts: Record<LeadStatus, number> = {
      NEW: 0,
      CALLING: 0,
      QUALIFIED: 0,
      DISQUALIFIED: 0,
      CONTACTED: 0,
      PROPOSAL_SENT: 0,
      WON: 0,
      LOST: 0,
    };

    for (const row of allLeadStats) {
      statusCounts[row.status] = row._count.id;
    }

    const totalLeads = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);
    const callsTriggered =
      statusCounts.CALLING +
      statusCounts.QUALIFIED +
      statusCounts.DISQUALIFIED +
      statusCounts.CONTACTED;

    const evaluatedCount =
      statusCounts.QUALIFIED + statusCounts.DISQUALIFIED + statusCounts.CONTACTED;
    const positiveCount = statusCounts.QUALIFIED + statusCounts.CONTACTED;
    const qualificationRate =
      evaluatedCount > 0 ? Math.round((positiveCount / evaluatedCount) * 100) : 0;

    const utmSources = utmGroup
      .map((g) => g.utm_source)
      .filter((s): s is string => Boolean(s));

    return NextResponse.json({
      metrics: {
        totalLeads,
        callsTriggered,
        qualifiedCount: positiveCount,
        qualificationRate,
        statusCounts,
        leadsPerRep: repsWithCounts.map((rep) => ({
          id: rep.id,
          name: rep.name,
          is_active: rep.is_active,
          lead_count: rep._count.leads,
        })),
        utmSources,
      },
      leads,
    });
  } catch (err) {
    console.error("[GET /api/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to fetch leads and metrics." },
      { status: 500 }
    );
  }
}

const adminCreateLeadSchema = z.object({
  name: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidE164Phone(val), {
      message: "Enter a valid Indian (+91) or E.164 phone number.",
    }),
  email: z.string().trim().max(160).optional().nullable(),
  interest: z.string().trim().max(200).optional().nullable(),
  status: z.nativeEnum(LeadStatus).optional().default(LeadStatus.NEW),
  assigned_rep_id: z.string().optional().nullable(),
  rep_notes: z.string().max(2000).optional().nullable(),
  custom_fields: z.record(z.string().max(500)).optional().nullable(),
  trigger_ai_call: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json(
        { error: "Admin authentication required." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = adminCreateLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid lead data." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const rawEmail = (d.email || "").trim().toLowerCase();
    if (rawEmail && !z.string().email().safeParse(rawEmail).success) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const cleanCustom: Record<string, string> = {};
    if (d.custom_fields) {
      for (const [k, v] of Object.entries(d.custom_fields)) {
        if (v && v.trim()) cleanCustom[k] = v.trim();
      }
    }

    let lead = await prisma.lead.create({
      data: {
        name: d.name,
        phone: normalizePhoneE164(d.phone),
        email: rawEmail,
        interest: (d.interest || "").trim() || "General Inquiry",
        status: d.status,
        assigned_rep_id: d.assigned_rep_id || null,
        rep_notes: d.rep_notes || null,
        custom_fields:
          Object.keys(cleanCustom).length > 0
            ? (cleanCustom as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        utm_source: "admin_manual",
        consent_given: true,
      },
      include: {
        assigned_rep: {
          select: {
            id: true,
            name: true,
            email: true,
            phone_whatsapp: true,
            is_active: true,
            last_assigned_at: true,
            created_at: true,
          },
        },
        call_logs: true,
      },
    });

    if (d.trigger_ai_call) {
      const callRes = await triggerOutboundAICall({
        leadId: lead.id,
        name: lead.name,
        phone: lead.phone,
        interest: lead.interest,
      });
      if (callRes.triggered) {
        lead = await prisma.lead.update({
          where: { id: lead.id },
          data: { status: LeadStatus.CALLING },
          include: {
            assigned_rep: {
              select: {
                id: true,
                name: true,
                email: true,
                phone_whatsapp: true,
                is_active: true,
                last_assigned_at: true,
                created_at: true,
              },
            },
            call_logs: true,
          },
        });
      }
    }

    return NextResponse.json({ lead }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/leads] Error:", err);
    return NextResponse.json(
      { error: "Failed to create lead." },
      { status: 500 }
    );
  }
}
