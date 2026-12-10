import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { triggerOutboundAICall } from "@/lib/voice-ai";

const updateLeadSchema = z.object({
  status: z.nativeEnum(LeadStatus).optional(),
  assigned_rep_id: z.string().nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = updateLeadSchema.safeParse(body);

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
        ...(parsed.data.assigned_rep_id !== undefined
          ? { assigned_rep_id: parsed.data.assigned_rep_id }
          : {}),
      },
      include: {
        assigned_rep: true,
        call_logs: { orderBy: { created_at: "desc" } },
      },
    });

    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("[PATCH /api/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500 }
    );
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({ where: { id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    const callResult = await triggerOutboundAICall({
      leadId: lead.id,
      name: lead.name,
      phone: lead.phone,
      interest: lead.interest,
    });

    if (callResult.triggered) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { status: LeadStatus.CALLING },
      });
    }

    return NextResponse.json({ call: callResult });
  } catch (err) {
    console.error("[POST /api/leads/[id]] Retry call error:", err);
    return NextResponse.json(
      { error: "Failed to trigger outbound AI call." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.lead.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/leads/[id]] Error:", err);
    return NextResponse.json(
      { error: "Failed to delete lead." },
      { status: 500 }
    );
  }
}
