import { z } from "zod";
import { resolveApproval } from "@/lib/home/commands";
import { badRequest, fromPanel, refused } from "@/lib/panel-request";

const Body = z.object({ id: z.string(), approve: z.boolean() });

export async function POST(request: Request) {
  if (!fromPanel(request)) return refused();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  return Response.json(await resolveApproval(body.data.id, body.data.approve));
}
