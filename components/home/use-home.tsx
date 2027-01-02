"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { AgentEvent } from "@/lib/agent";
import type { CommandResult } from "@/lib/home/commands";
import type { Action, HomeState } from "@/lib/home/schema";

type Ask = { prompt: string; reply: string; step: string };

type HomeContext = {
  home: HomeState;
  now: Date;
  online: boolean;
  /** The request this panel is waiting on, if any. */
  asking: Ask | null;
  notice: string;
  /** A person touched a control that says exactly what it does. */
  tap: (command: string, input: unknown) => Promise<CommandResult>;
  /** Runs a button or row whose action may have been written by an agent. */
  act: (action: Action, label: string) => void;
  ask: (prompt: string, label?: string) => void;
  stop: () => void;
  resolve: (id: string, approve: boolean) => void;
};

const Context = createContext<HomeContext | null>(null);

export const useHome = () => {
  const value = use(Context);
  if (!value) throw new Error("useHome needs a HomeProvider");
  return value;
};

const post = (url: string, body: unknown, signal?: AbortSignal) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

/** A full page load, so nothing of this home stays in memory for the next person. */
const leave = () => window.location.replace("/login");

export async function signOut(everywhere = false) {
  const response = await fetch(`/api/session${everywhere ? "?everywhere" : ""}`, { method: "DELETE" });
  if (!response.ok && response.status !== 401) throw new Error("Sign-out failed");
  leave();
}

const OFFLINE = "I can’t reach the home server. Check that it’s running.";

export function HomeProvider({ initial, initialNow, children }: { initial: HomeState; initialNow: number; children: React.ReactNode }) {
  const router = useRouter();
  const [home, setHome] = useState(initial);
  const [now, setNow] = useState(() => new Date(initialNow));
  const [online, setOnline] = useState(true);
  const [asking, setAsking] = useState<Ask | null>(null);
  const [notice, setNotice] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    let source: EventSource, retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      source = new EventSource("/api/stream");
      source.onmessage = e => { setHome(JSON.parse(e.data)); setOnline(true); };
      // Network drops reconnect by themselves. A refusal doesn't, so find out why.
      source.onerror = () => {
        setOnline(false);
        if (source.readyState !== EventSource.CLOSED) return;
        fetch("/api/session").then(r => { if (r.status === 401) leave(); }, () => {});
        retry = setTimeout(connect, 5000);
      };
    };
    connect();
    return () => { clearTimeout(retry); source.close(); };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(id);
  }, [notice]);

  const send = useCallback(async (url: string, body: unknown): Promise<CommandResult> => {
    try {
      const response = await post(url, body);
      if (response.status === 401) leave();
      const result = await response.json() as CommandResult;
      if (!result.ok) setNotice(result.message);
      return result;
    } catch {
      setNotice(OFFLINE);
      return { ok: false, message: OFFLINE };
    }
  }, []);

  const tap = useCallback((command: string, input: unknown) => send("/api/command", { command, input, source: "tap" }), [send]);
  const resolve = useCallback((id: string, approve: boolean) => { void send("/api/approvals", { id, approve }); }, [send]);
  const stop = useCallback(() => request.current?.abort(), []);

  const ask = useCallback(async (prompt: string, label?: string) => {
    if (request.current) { setNotice("I’m still working on the last thing. One moment."); return; }
    const controller = new AbortController();
    request.current = controller;
    setNotice("");
    setAsking({ prompt, reply: "", step: "Thinking" });
    try {
      const response = await post("/api/assistant", { text: prompt, label }, controller.signal);
      if (response.status === 401) leave();
      if (!response.ok || !response.body) { setNotice((await response.json()).message); return; }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const event = JSON.parse(line) as AgentEvent;
          if (event.type === "text") setAsking(a => a && { ...a, reply: event.text });
          if (event.type === "step") setAsking(a => a && { ...a, reply: "", step: event.label });
        }
      }
    } catch {
      if (!controller.signal.aborted) setNotice(OFFLINE);
    } finally {
      // The finished reply arrives with the home state, so every panel shows it.
      request.current = null;
      setAsking(null);
    }
  }, []);

  const act = useCallback((action: Action, label: string) => {
    if (action.kind === "ask") void ask(action.prompt, label);
    else if (action.kind === "open") router.push(`/manage?page=${action.page}`);
    else void send("/api/command", { command: action.command, input: action.input, source: "button", label });
  }, [ask, router, send]);

  return <Context value={{ home, now, online, asking, notice, tap, act, ask, stop, resolve }}>{children}</Context>;
}
