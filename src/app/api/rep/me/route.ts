import { NextRequest, NextResponse } from "next/server";
import { LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentRepSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentRepSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rep = await prisma.salesRep.findUnique({
      where: { id: session.repId },
      select: {
        id: true,
        name: true,
        email: true,
        phone_whatsapp: true,
        is_active: true,
        last_assigned_at: true,
        created_at: true,
      },
    });

    if (!rep) {
      return NextResponse.json({ error: "Sales rep not found." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const search = searchParams.get("q")?.trim();

    const whereClause: Record<string, unknown> = {
      assigned_rep_id: rep.id,
    };

    if (
      statusParam &&
      statusParam !== "ALL" &&
      Object.values(LeadStatus).includes(statusParam as LeadStatus)
    ) {
      whereClause.status = statusParam as LeadStatus;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { interest: { contains: search, mode: "insensitive" } },
      ];
    }

    const [leads, allRepCounts] = await Promise.all([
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
        where: { assigned_rep_id: rep.id },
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

    for (const row of allRepCounts) {
      statusCounts[row.status] = row._count.id;
    }

    const totalAssigned = Object.values(statusCounts).reduce((a, b) => a + b, 0);
    const needsFollowUp = statusCounts.QUALIFIED;
    const contactedCount = statusCounts.CONTACTED;
    const contactRate =
      needsFollowUp + contactedCount > 0
        ? Math.round((contactedCount / (needsFollowUp + contactedCount)) * 100)
        : 0;

    return NextResponse.json({
      rep,
      metrics: {
        totalAssigned,
        needsFollowUp,
        contactedCount,
        contactRate,
        statusCounts,
      },
      leads,
    });
  } catch (err) {
    console.error("[GET /api/rep/me] Error:", err);
    return NextResponse.json(
      { error: "Failed to load sales rep portal." },
      { status: 500 }
    );
  }
}

const toggleSelfSchema = z.object({
  is_active: z.boolean(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await getCurrentRepSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = toggleSelfSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const rep = await prisma.salesRep.update({
      where: { id: session.repId },
      data: { is_active: parsed.data.is_active },
      select: {
        id: true,
        name: true,
        email: true,
        phone_whatsapp: true,
        is_active: true,
        last_assigned_at: true,
        created_at: true,
      },
    });

    return NextResponse.json({ rep });
  } catch (err) {
    console.error("[PATCH /api/rep/me] Error:", err);
    return NextResponse.json(
      { error: "Failed to update availability." },
      { status: 500 }
    );
  }
}
