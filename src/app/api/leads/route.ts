import { NextRequest, NextResponse } from "next/server";
import { LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentAdminSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const adminSession = await getCurrentAdminSession();
    if (!adminSession) {
      return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
    }

    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is missing. Add it in Vercel Project Settings -> Environment Variables (or in .env locally) and redeploy.",
        },
        { status: 503 }
      );
    }

    if (process.env.DATABASE_URL.includes("[YOUR-DB-PASSWORD]")) {
      return NextResponse.json(
        {
          error:
            "Supabase DATABASE_URL password is not set yet. Replace [YOUR-DB-PASSWORD] in DATABASE_URL.",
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
