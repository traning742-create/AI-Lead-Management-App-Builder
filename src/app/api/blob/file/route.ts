import { get } from "@vercel/blob";
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdminSession, getCurrentRepSession } from "@/lib/auth";

type AuthActor =
  | { role: "admin" }
  | { role: "rep"; repId: string };

export async function GET(request: NextRequest) {
  const pathname = request.nextUrl.searchParams.get("pathname");
  // Reject values fetch() would rewrite so canReadBlob checks what get() reads.
  if (
    !pathname ||
    /%|^https?:/.test(pathname) ||
    decodeURIComponent(new URL("https://blob.invalid/" + pathname).pathname) !==
      "/" + pathname
  ) {
    return NextResponse.json({ error: "Invalid pathname" }, { status: 400 });
  }

  const actor = await getAuthenticatedActor();
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!(await canReadBlob(actor, pathname))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const result = await get(pathname, {
    access: "private",
  });
  if (result?.statusCode !== 200) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Open only passive content types in the browser. Download everything else.
  const inlineTypes =
    /^((image|audio|video)\/[a-z0-9.-]+|text\/plain|application\/(json|pdf))$/i;
  let contentDisposition = result.blob.contentDisposition || "attachment";
  if (!inlineTypes.test(result.blob.contentType)) {
    contentDisposition = contentDisposition.replace(/^inline/i, "attachment");
  }

  return new NextResponse(result.stream, {
    headers: {
      "Cache-Control": "private, no-cache",
      "Content-Type": result.blob.contentType,
      "Content-Disposition": contentDisposition,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function getAuthenticatedActor(): Promise<AuthActor | null> {
  const adminSession = await getCurrentAdminSession();
  if (adminSession) {
    return { role: "admin" };
  }

  const repSession = await getCurrentRepSession();
  if (repSession) {
    return { role: "rep", repId: repSession.repId };
  }

  return null;
}

async function canReadBlob(
  actor: AuthActor,
  pathname: string
): Promise<boolean> {
  if (actor.role === "admin") {
    return true;
  }

  // Sales reps may read recordings/blobs belonging to leads assigned to them.
  const proxyUrl = `/api/blob/file?pathname=${encodeURIComponent(pathname)}`;
  const match = await prisma.callLog.findFirst({
    where: {
      OR: [{ recording_url: proxyUrl }, { recording_url: pathname }],
      lead: {
        assigned_rep_id: actor.repId,
      },
    },
    select: { id: true },
  });

  if (match) {
    return true;
  }

  // Also support structured paths like `calls/<leadId>/...`
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] === "calls" && parts[1]) {
    const lead = await prisma.lead.findFirst({
      where: {
        id: parts[1],
        assigned_rep_id: actor.repId,
      },
      select: { id: true },
    });
    return Boolean(lead);
  }

  return false;
}
