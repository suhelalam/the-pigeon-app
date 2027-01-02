import "server-only";
import { getUser, type User } from "./auth";
import { homeFor, type Home } from "./home/store";
import { publicHost } from "./public-host";

/** Stops other websites from sending commands through a signed-in person's browser. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === publicHost(request.headers);
  } catch {
    return false;
  }
}

const say = (status: number, message: string) => Response.json({ ok: false, message }, { status });
export const refused = () => say(403, "Not allowed.");
export const badRequest = () => say(400, "That request wasn’t understood.");
export const signedOut = () => say(401, "Please sign in again.");

/** Every panel route goes through this: it runs `handle` with the signed-in person's own home, or not at all. */
export async function withHome(request: Request, handle: (home: Home, user: User) => Promise<Response> | Response) {
  if (request.method !== "GET" && !sameOrigin(request)) return refused();
  const user = await getUser();
  if (!user) return signedOut();
  let home: Home;
  try {
    home = await homeFor(user);
  } catch (error) {
    console.error("[pigeon] Could not open a home.", (error as { code?: unknown }).code ?? error);
    return say(503, "Your home couldn’t be loaded. Try again in a moment.");
  }
  return handle(home, user);
}
