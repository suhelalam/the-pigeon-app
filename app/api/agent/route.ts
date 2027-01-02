import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { execute, listCommands } from "@/lib/home/commands";
import { ownerHome } from "@/lib/home/store";
import { badRequest } from "@/lib/panel-request";

/**
 * The door for outside agents. GET returns the home and every command as a
 * JSON Schema tool; POST { command, input } runs one. Closed until
 * PIGEON_AGENT_TOKEN is set, and it only ever reaches the owner's home. Risky commands still wait for approval on the panel.
 */
function check(request: Request) {
  const token = process.env.PIGEON_AGENT_TOKEN;
  if (!token) return Response.json({ ok: false, message: "Agent access is off. Set PIGEON_AGENT_TOKEN to turn it on." }, { status: 503 });
  const hash = (s: string) => createHash("sha256").update(s).digest();
  if (!timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${token}`))) {
    return Response.json({ ok: false, message: "Wrong or missing token." }, { status: 401 });
  }
}

const noOwner = () => Response.json({ ok: false, message: "Set PIGEON_OWNER_EMAIL, then sign in once with that account." }, { status: 503 });

export async function GET(request: Request) {
  const refusal = check(request);
  if (refusal) return refusal;
  const home = await ownerHome();
  if (!home) return noOwner();
  return Response.json({
    home: home.state,
    tools: listCommands().map(c => ({ name: c.name, description: c.description, input_schema: z.toJSONSchema(c.input) })),
  });
}

const Body = z.object({ command: z.string(), input: z.unknown().optional(), agent: z.string().trim().min(1).max(30).default("Outside agent") });

export async function POST(request: Request) {
  const refusal = check(request);
  if (refusal) return refusal;
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  const home = await ownerHome();
  if (!home) return noOwner();
  const result = await execute(home, body.data.command, body.data.input, { kind: "agent", name: body.data.agent });
  return Response.json(result, { status: result.ok ? 200 : 422 });
}
