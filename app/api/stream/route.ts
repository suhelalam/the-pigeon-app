import { connection } from "next/server";
import { getHome, subscribe } from "@/lib/home/store";
import type { HomeState } from "@/lib/home/schema";

/** Pushes the home's state to a panel now and after every change. */
export async function GET(request: Request) {
  await connection();
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (state: HomeState) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(state)}\n\n`));
      const unsubscribe = subscribe(send);
      const heartbeat = setInterval(() => controller.enqueue(encoder.encode(": still here\n\n")), 25_000);
      let stopped = false;
      stop = () => {
        if (stopped) return;
        stopped = true;
        clearInterval(heartbeat);
        unsubscribe();
        try { controller.close(); } catch { /* the panel already left */ }
      };
      request.signal.addEventListener("abort", stop);
      send(getHome());
    },
    cancel() { stop(); },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" } });
}
