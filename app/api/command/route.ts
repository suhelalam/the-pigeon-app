import { z } from "zod";
import { countTap, execute } from "@/lib/home/commands";
import { badRequest, fromPanel, refused } from "@/lib/panel-request";

const Body = z.object({ command: z.string(), input: z.unknown(), source: z.enum(["tap", "button"]), label: z.string().max(40).optional() });

/** Taps on the panel. */
export async function POST(request: Request) {
  if (!fromPanel(request)) return refused();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  const { command, input, source, label } = body.data;
  if (label) countTap(label);
  return Response.json(await execute(command, input, { kind: source, name: "Panel" }));
}
