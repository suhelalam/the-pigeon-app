import { cookies } from "next/headers";
import { z } from "zod";
import { getUser, revokeSessions, SESSION_COOKIE, SESSION_MS, toUser, transport } from "@/lib/auth";
import { adminAuth, firebaseReady } from "@/lib/firebase-admin";
import { badRequest, refused, sameOrigin, signedOut } from "@/lib/panel-request";

/** Lets a panel tell "signed out" apart from "server unreachable". */
export async function GET() {
  return (await getUser()) ? new Response(null, { status: 204 }) : signedOut();
}

const Body = z.object({ idToken: z.string().max(8000) });

/** Trades a fresh Firebase sign-in for an HttpOnly session cookie that page scripts can't read. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return refused();
  const { https, safe } = await transport();
  if (!safe || !firebaseReady()) return refused();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  const { idToken } = body.data;
  try {
    const claims = await adminAuth().verifyIdToken(idToken, true);
    if (Date.now() / 1000 - claims.auth_time > 5 * 60) return signedOut();
    if (!toUser(claims)) return Response.json({ ok: false, message: claims.email_verified ? "This account isn’t allowed to use this panel." : "Confirm your email address first." }, { status: 403 });
    const session = await adminAuth().createSessionCookie(idToken, { expiresIn: SESSION_MS });
    (await cookies()).set(SESSION_COOKIE, session, { httpOnly: true, secure: https, sameSite: "lax", path: "/", maxAge: SESSION_MS / 1000 });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[pigeon] A sign-in failed.", (error as { code?: string }).code ?? error);
    return Response.json({ ok: false, message: "Sign-in failed. Try again." }, { status: 401 });
  }
}

/** Signs out this device, or every device with ?everywhere. */
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return refused();
  if (new URL(request.url).searchParams.has("everywhere")) {
    const user = await getUser();
    if (!user) return signedOut();
    await revokeSessions(user.uid);
  }
  (await cookies()).delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
