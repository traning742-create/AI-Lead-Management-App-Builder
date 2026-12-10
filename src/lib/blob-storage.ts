import { put } from "@vercel/blob";

/**
 * Downloads an external AI call recording URL and archives it into the
 * Private Vercel Blob store when BLOB_READ_WRITE_TOKEN is configured.
 * Returns the authenticated `/api/blob/file?pathname=...` proxy URL, or falls
 * back to the original URL if Vercel Blob is not configured or archiving fails.
 */
export async function archiveRecordingToPrivateBlob(
  externalUrl: string | null,
  leadId: string,
  callKey: string
): Promise<string | null> {
  if (!externalUrl) return null;
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return externalUrl;
  }

  // Already stored as our private blob proxy URL
  if (externalUrl.startsWith("/api/blob/file")) {
    return externalUrl;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(externalUrl, { signal: controller.signal });
    if (!res.ok) {
      return externalUrl;
    }

    const contentType = res.headers.get("content-type") || "audio/mpeg";
    const ext = contentType.includes("wav")
      ? "wav"
      : contentType.includes("ogg")
        ? "ogg"
        : "mp3";

    const safeLead = leadId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeCall = callKey.replace(/[^a-zA-Z0-9_-]/g, "");
    const pathname = `calls/${safeLead}/${safeCall}.${ext}`;

    const arrayBuffer = await res.arrayBuffer();
    const blob = await put(pathname, Buffer.from(arrayBuffer), {
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    return `/api/blob/file?pathname=${encodeURIComponent(blob.pathname)}`;
  } catch (err) {
    console.warn("[archiveRecordingToPrivateBlob] Keeping original URL:", err);
    return externalUrl;
  } finally {
    clearTimeout(timeout);
  }
}
