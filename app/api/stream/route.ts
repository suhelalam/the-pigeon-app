import type { HomeState } from "@/lib/home/schema";
import { checkSession, sessionCookie } from "@/lib/auth";
import { withHome } from "@/lib/panel-request";

/** Pushes the signed-in person's home to their panel now and after every change. */
export const GET = (request: Request) => withHome(request, async (home, user) => {
  const cookie = await sessionCookie();
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (state: HomeState) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(state)}\n\n`));
      const unsubscribe = home.subscribe(send);
      const heartbeat = setInterval(async () => {
        // A stream can outlive its session, so keep asking.
        if ((await checkSession(cookie))?.uid !== user.uid) return stop();
        if (!stopped) controller.enqueue(encoder.encode(": still here\n\n"));
      }, 25_000);
      let stopped = false;
      stop = () => {
        if (stopped) return;
        stopped = true;
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch { /* the panel already left */ }
      };
      request.signal.addEventListener("abort", stop);
      send(home.state);
    },
    cancel() { stop(); },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "private, no-store, no-transform" } });
});
