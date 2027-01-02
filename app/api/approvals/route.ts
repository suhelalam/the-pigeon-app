import { z } from "zod";
import { resolveApproval } from "@/lib/home/commands";
import { badRequest, withHome } from "@/lib/panel-request";

const Body = z.object({ id: z.string(), approve: z.boolean() });

export const POST = (request: Request) => withHome(request, async home => {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  return Response.json(await resolveApproval(home, body.data.id, body.data.approve));
});
