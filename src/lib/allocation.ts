import { prisma } from "@/lib/prisma";
import type { SalesRep } from "@prisma/client";

/**
 * Atomic Round-Robin Auto-Allocation Engine:
 * Selects the active SalesRep (`is_active = true`) with the oldest `last_assigned_at`
 * timestamp (prioritizing reps with `last_assigned_at = null` first, then oldest timestamp,
 * tie-broken by lowest active lead count). Updates both Lead and SalesRep inside a transaction.
 */
export async function allocateLeadRoundRobin(
  leadId: string
): Promise<SalesRep | null> {
  return prisma.$transaction(async (tx) => {
    const activeReps = await tx.salesRep.findMany({
      where: { is_active: true },
      include: {
        _count: {
          select: { leads: true },
        },
      },
    });

    if (activeReps.length === 0) {
      return null;
    }

    // Sort: null last_assigned_at first, then oldest timestamp, then lowest lead count
    activeReps.sort((a, b) => {
      if (a.last_assigned_at === null && b.last_assigned_at !== null) return -1;
      if (a.last_assigned_at !== null && b.last_assigned_at === null) return 1;
      if (a.last_assigned_at && b.last_assigned_at) {
        const diff = a.last_assigned_at.getTime() - b.last_assigned_at.getTime();
        if (diff !== 0) return diff;
      }
      const countDiff = a._count.leads - b._count.leads;
      if (countDiff !== 0) return countDiff;
      return a.created_at.getTime() - b.created_at.getTime();
    });

    const chosenRep = activeReps[0];
    const now = new Date();

    await tx.lead.update({
      where: { id: leadId },
      data: { assigned_rep_id: chosenRep.id },
    });

    const updatedRep = await tx.salesRep.update({
      where: { id: chosenRep.id },
      data: { last_assigned_at: now },
    });

    return updatedRep;
  });
}
