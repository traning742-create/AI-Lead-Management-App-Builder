import { NextRequest, NextResponse } from "next/server";
import { LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentRepSession } from "@/lib/auth";

const repUpdateLeadSchema = z.object({
  status: z
    .enum([
      LeadStatus.QUALIFIED,
      LeadStatus.CONTACTED,
      LeadStatus.DISQUALIFIED,
    ])
    .optional(),
  rep_notes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getCurrentRepSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.lead.findUnique({ where: { id } });

    if (!existing || existing.assigned_rep_id !== session.repId) {
      return NextResponse.json(
        { error: "Lead not found or not assigned to you." },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = repUpdateLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
        ...(parsed.data.rep_notes !== undefined
          ? { rep_notes: parsed.data.rep_notes }
          : {}),
      },
      include: {
        call_logs: { orderBy: { created_at: "desc" } },
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("[PATCH /api/rep/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500 }
    );
  }
}
