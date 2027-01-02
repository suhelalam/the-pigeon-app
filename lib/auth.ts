import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth, firebaseReady } from "./firebase-admin";
import { publicHost } from "./public-host";

/**
 * Who is asking. The browser holds only an HttpOnly session cookie; every page
 * and route finds out the user here, and the user id always comes from that
 * verified cookie, never from anything else in the request.
 */
export type User = { uid: string; name: string; email: string; isOwner: boolean };

export const SESSION_COOKIE = "pigeon_session";
export const SESSION_MS = 14 * 24 * 60 * 60_000; // the longest Firebase allows

const RECHECK_MS = 60_000;
type Claims = { uid: string; email?: string; email_verified?: boolean; name?: string };

const g = globalThis as typeof globalThis & { __pigeonRevocation?: Map<string, { uid: string; at: number }> };
const checked = (g.__pigeonRevocation ??= new Map());

const normal = (email: string) => email.trim().toLowerCase();
export const ownerEmail = () => normal(process.env.PIGEON_OWNER_EMAIL ?? "");

/** Null unless the address is verified: otherwise anyone could sign up with someone else's and become them here. */
export function toUser(claims: Claims): User | null {
  if (!claims.email || !claims.email_verified) return null;
  const email = normal(claims.email);
  const isOwner = email === ownerEmail();
  const allowed = (process.env.PIGEON_ALLOWED_EMAILS ?? "").split(",").map(normal).filter(Boolean);
  if (allowed.length && !allowed.includes(email) && !isOwner) return null;
  return { uid: claims.uid, email, name: claims.name?.trim() || email.split("@")[0], isOwner };
}

export const sessionCookie = async () => (await cookies()).get(SESSION_COOKIE)?.value;

export const getUser = async () => checkSession(await sessionCookie());

export async function checkSession(cookie: string | undefined): Promise<User | null> {
  if (!cookie || !firebaseReady()) return null;
  const key = createHash("sha256").update(cookie).digest("hex");
  try {
    // The signature is checked every time. Asking Google whether it was revoked happens once a minute.
    const recent = Date.now() - (checked.get(key)?.at ?? 0) < RECHECK_MS;
    const claims = await adminAuth().verifySessionCookie(cookie, !recent);
    if (!recent) {
      for (const [k, v] of checked) if (Date.now() - v.at > RECHECK_MS) checked.delete(k);
      checked.set(key, { uid: claims.uid, at: Date.now() });
    }
    return toUser(claims);
  } catch (error) {
    checked.delete(key);
    const code = (error as { code?: string }).code ?? "";
    if (!/session-cookie|user-disabled|user-not-found|argument-error/.test(code)) console.error("[pigeon] Could not check a session.", code || error);
    return null;
  }
}

export async function pageUser(): Promise<User> {
  return (await getUser()) ?? redirect("/login");
}

/** Ends every session of a user, on every device. */
export async function revokeSessions(uid: string) {
  await adminAuth().revokeRefreshTokens(uid);
  for (const [k, v] of checked) if (v.uid === uid) checked.delete(k);
}

/** A session sent over plain HTTP could be read by others on the network. */
export async function transport() {
  const h = await headers();
  const https = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim() === "https";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(publicHost(h));
  return { https, safe: https || local || process.env.PIGEON_ALLOW_HTTP === "1" };
}
