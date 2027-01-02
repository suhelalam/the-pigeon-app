import { z } from "zod";
import { runAgent } from "@/lib/agent";
import { countTap } from "@/lib/home/commands";
import { badRequest, withHome } from "@/lib/panel-request";

const Body = z.object({ text: z.string().trim().min(1).max(2000), label: z.string().max(40).optional() });

/** Asks the built-in assistant. Streams one JSON event per line. */
export const POST = (request: Request) => withHome(request, async home => {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return badRequest();
  if (home.chat.busy) return Response.json({ ok: false, message: "I’m still working on the last thing. One moment." }, { status: 409 });
  if (body.data.label) countTap(home, body.data.label);

  const encoder = new TextEncoder();
  const abort = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      await runAgent(home, body.data.text, {
        signal: abort.signal,
        emit: event => { if (!abort.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)); },
      });
      if (!abort.signal.aborted) controller.close();
    },
    // Pressing Stop, or closing the panel, ends the run.
    cancel() { abort.abort(); },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache, no-transform" } });
});
