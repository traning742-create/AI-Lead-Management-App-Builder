import { NextRequest, NextResponse } from "next/server";
import { ActivityType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentActor } from "@/lib/auth";

const createActivitySchema = z.object({
  activity_type: z.nativeEnum(ActivityType),
  summary: z.string().trim().min(2, "Summary is required.").max(2000),
  next_followup_date: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (
      actor.role === "SALESPERSON" &&
      lead.assigned_rep_id !== actor.repId
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid activity payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const followup = d.next_followup_date ? new Date(d.next_followup_date) : null;

    const activity = await prisma.$transaction(async (tx) => {
      const created = await tx.leadActivity.create({
        data: {
          lead_id: id,
          rep_id: actor.role === "SALESPERSON" ? actor.repId : null,
          actor_role: actor.role,
          actor_name: actor.name,
          activity_type: d.activity_type,
          summary: d.summary,
          next_followup_date: followup,
        },
        include: {
          rep: { select: { id: true, name: true } },
        },
      });

      if (followup) {
        await tx.lead.update({
          where: { id },
          data: { next_followup_date: followup },
        });
      }

      return created;
    });

    return NextResponse.json({ activity }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/crm/leads/[id]/activities] Error:", err);
    return NextResponse.json(
      { error: "Failed to log activity." },
      { status: 500 }
    );
  }
}
