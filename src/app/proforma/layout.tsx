import React from "react";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth";
import { WorkspaceShell } from "@/components/WorkspaceShell";

export const dynamic = "force-dynamic";

export default async function ProformaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/rep/login");
  }

  return (
    <WorkspaceShell role={actor.role} actorName={actor.name}>
      {children}
    </WorkspaceShell>
  );
}
