import crypto from "crypto";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface SignatureVerificationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies incoming webhook authenticity for Retell AI (`x-retell-signature`)
 * and Vapi.ai (`x-vapi-secret` / `x-vapi-signature`).
 */
export function verifyVoiceWebhookSignature(
  rawBody: string,
  headers: Headers
): SignatureVerificationResult {
  const secret = process.env.VOICE_WEBHOOK_SECRET || process.env.VOICE_AI_API_KEY;

  // Allow unsigned simulation payloads in local non-production environments if no secret is set
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      return { valid: true };
    }
    return {
      valid: false,
      reason: "Missing VOICE_WEBHOOK_SECRET in production environment.",
    };
  }

  // Allow explicit internal dashboard simulation header in non-production
  const internalSim = headers.get("x-internal-simulation");
  if (internalSim === "true" && process.env.NODE_ENV !== "production") {
    return { valid: true };
  }

  // 1. Check Vapi shared secret header
  const vapiSecret = headers.get("x-vapi-secret");
  if (vapiSecret) {
    return safeCompare(vapiSecret.trim(), secret.trim())
      ? { valid: true }
      : { valid: false, reason: "Invalid x-vapi-secret header." };
  }

  // 2. Check Retell signature (`v=<timestamp>,d=<hmac>` or plain hex HMAC-SHA256)
  const retellSig = headers.get("x-retell-signature");
  if (retellSig) {
    const match = retellSig.match(/v=(\d+),d=([a-fA-F0-9]+)/);
    if (match) {
      const timestamp = match[1];
      const digest = match[2].toLowerCase();
      // Reject stale signatures older than 5 minutes (if timestamp is ms or s)
      const tsNum = Number(timestamp);
      const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
      if (Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
        return { valid: false, reason: "Retell signature timestamp expired." };
      }
      const expected = crypto
        .createHmac("sha256", secret)
        .update(`${rawBody}${timestamp}`)
        .digest("hex")
        .toLowerCase();
      if (safeCompare(digest, expected)) {
        return { valid: true };
      }
      // Also support HMAC over rawBody only
      const expectedRaw = crypto
        .createHmac("sha256", secret)
        .update(rawBody)
        .digest("hex")
        .toLowerCase();
      return safeCompare(digest, expectedRaw)
        ? { valid: true }
        : { valid: false, reason: "Invalid x-retell-signature digest." };
    }

    const expectedPlain = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")
      .toLowerCase();
    return safeCompare(retellSig.trim().toLowerCase(), expectedPlain)
      ? { valid: true }
      : { valid: false, reason: "Invalid x-retell-signature header." };
  }

  // 3. Generic HMAC-SHA256 fallback (`x-webhook-signature` or `x-vapi-signature`)
  const genericSig =
    headers.get("x-vapi-signature") || headers.get("x-webhook-signature");
  if (genericSig) {
    const cleaned = genericSig.replace(/^sha256=/i, "").trim().toLowerCase();
    const expected = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex")
      .toLowerCase();
    return safeCompare(cleaned, expected)
      ? { valid: true }
      : { valid: false, reason: "Invalid webhook HMAC signature." };
  }

  // If secret is configured and no signature headers were sent
  if (process.env.NODE_ENV !== "production") {
    return { valid: true };
  }

  return { valid: false, reason: "Missing webhook signature header." };
}
