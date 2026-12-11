import crypto from "crypto";
import { cookies } from "next/headers";

export const REP_SESSION_COOKIE = "vq_rep_session";
export const ADMIN_SESSION_COOKIE = "vq_admin_session";

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.VOICE_WEBHOOK_SECRET ||
    "voicequalify-dev-session-secret-change-in-prod"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(":")) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface RepSessionPayload {
  repId: string;
  email: string;
  name: string;
  exp: number;
}

export interface AdminSessionPayload {
  role: "admin";
  exp: number;
}

function signToken(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken<T extends { exp?: number }>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as T;
    if (!parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signRepSession(payload: Omit<RepSessionPayload, "exp">): string {
  return signToken({
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
}

export function verifyRepSessionToken(token: string | undefined): RepSessionPayload | null {
  const parsed = verifyToken<RepSessionPayload>(token);
  return parsed?.repId ? parsed : null;
}

export async function getCurrentRepSession(): Promise<RepSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(REP_SESSION_COOKIE)?.value;
  return verifyRepSessionToken(token);
}

export function signAdminSession(): string {
  return signToken({
    role: "admin",
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
}

export function verifyAdminSessionToken(token: string | undefined): AdminSessionPayload | null {
  const parsed = verifyToken<AdminSessionPayload>(token);
  return parsed?.role === "admin" ? parsed : null;
}

export async function getCurrentAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export type AppActor =
  | { role: "ADMIN"; repId: null; name: "Admin" }
  | { role: "SALESPERSON"; repId: string; email: string; name: string };

/**
 * Resolves the active authenticated user role (ADMIN or SALESPERSON).
 * Used across shared CRM, Products, and Proforma Invoicing endpoints.
 */
export async function getCurrentActor(): Promise<AppActor | null> {
  const admin = await getCurrentAdminSession();
  if (admin) {
    return { role: "ADMIN", repId: null, name: "Admin" };
  }

  const rep = await getCurrentRepSession();
  if (rep) {
    return {
      role: "SALESPERSON",
      repId: rep.repId,
      email: rep.email,
      name: rep.name,
    };
  }

  return null;
}
