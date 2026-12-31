"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { SLOTS, type HomeState } from "@/lib/home/schema";
import { Orb } from "./orb";
import { HomeProvider, useHome } from "./use-home";
import { Widget } from "./widget";

export default function HomeScreen(props: { initial: HomeState; initialNow: number }) {
  return <HomeProvider {...props}><Screen /></HomeProvider>;
}

function Screen() {
  const { home, now } = useHome();
  const input = useRef<HTMLInputElement>(null);
  const hour = now.getHours();
  const theme = home.theme === "auto" ? (hour >= 7 && hour < 19 ? "day" : "night") : home.theme;
  return (
    <main className="pg" data-theme={theme}>
      <Slides />
      {SLOTS.map(slot => <Widget key={slot} slot={slot} />)}
      <section className="pg-center" aria-label="Pigeon">
        <Orb onTalk={() => input.current?.focus()} />
        <Voice input={input} />
      </section>
    </main>
  );
}

function Slides() {
  const { home, now, act, online } = useHome();
  const { slides } = home.layout;
  const [index, setIndex] = useState(0);
  const current = index % slides.length;
  const slide = slides[current];

  useEffect(() => {
    if (slides.length < 2) return;
    const id = setTimeout(() => setIndex(current + 1), 9000);
    return () => clearTimeout(id);
  }, [current, slides]);

  const body = <><Icon name={slide.icon} /><span><b>{slide.title}</b>{slide.detail && <small>{slide.detail}</small>}</span></>;
  return (
    <header className="pg-slides" data-accent={slide.accent}>
      {slide.action
        ? <button className="pg-slide" key={`${current}-${slide.title}`} onClick={() => act(slide.action!, slide.title.slice(0, 40))}>{body}</button>
        : <div className="pg-slide" key={`${current}-${slide.title}`}>{body}</div>}
      {slides.length > 1 && <div className="pg-dots">{slides.map((s, i) => (
        <button key={i} aria-label={`Show ${s.title}`} aria-current={i === current} onClick={() => setIndex(i)} />
      ))}</div>}
      <div className="pg-clock" suppressHydrationWarning>
        <b suppressHydrationWarning>{now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</b>
        <small suppressHydrationWarning>{online ? now.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : "Reconnecting to home"}</small>
      </div>
      <Link className="pg-manage" href="/manage" aria-label="All devices and settings"><Icon name="settings" /></Link>
    </header>
  );
}

const SUGGESTIONS = ["What’s on tomorrow?", "Refresh my screen"];

/** What Pigeon is saying, anything waiting for a yes or no, and the place to type. */
function Voice({ input }: { input: React.RefObject<HTMLInputElement | null> }) {
  const { home, asking, notice, ask, stop, resolve, tap } = useHome();
  const [draft, setDraft] = useState("");
  const approval = home.approvals.at(-1);
  const working = asking || home.agent.status === "working";
  const message = notice || (asking ? asking.reply : home.agent.message);

  return (
    <div className="pg-voice">
      <div className="pg-say" aria-live="polite">
        {asking && <small className="pg-prompt">{asking.prompt}</small>}
        {message && <p>{message}</p>}
        {working && !message && <p className="pg-step-label">{asking?.step ?? "Working"}…</p>}
      </div>
      {approval ? (
        <div className="pg-approval" role="alertdialog" aria-label="Approval needed">
          <b>{approval.summary}?</b>
          <small>Requested by {approval.requestedBy}</small>
          <div><button onClick={() => resolve(approval.id, false)}>No</button><button className="pg-yes" onClick={() => resolve(approval.id, true)}>Approve</button></div>
        </div>
      ) : !working && (
        <div className="pg-chips">
          {home.canUndo && <button onClick={() => tap("undo_layout", {})}><Icon name="undo" />Undo screen change</button>}
          {SUGGESTIONS.slice(home.canUndo ? 1 : 0).map(s => <button key={s} onClick={() => ask(s)}>{s}</button>)}
        </div>
      )}
      <form onSubmit={e => { e.preventDefault(); if (!draft.trim() || asking) return; ask(draft.trim()); setDraft(""); input.current?.blur(); }}>
        <input ref={input} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Ask Pigeon" aria-label="Ask Pigeon" enterKeyHint="send" maxLength={2000} />
        {asking
          ? <button type="button" onClick={stop} aria-label="Stop"><Icon name="close" /></button>
          : <button aria-label="Send" disabled={!draft.trim()}><Icon name="send" /></button>}
      </form>
    </div>
  );
}
