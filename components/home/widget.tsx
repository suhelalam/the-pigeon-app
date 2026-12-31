"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { dayLabel, daysUntil, foodStatus, parseLocal, timeLabel } from "@/lib/home/dates";
import type { Block, Slot } from "@/lib/home/schema";
import type { Device } from "@/lib/sample-data";
import { useHome } from "./use-home";

const FRESH_MS = 20_000;

export function Widget({ slot }: { slot: Slot }) {
  const { home, now } = useHome();
  const widget = home.layout.widgets[slot];
  const changed = home.changedAt[slot] ?? 0;
  return (
    <section className="pg-widget" data-accent={widget.accent} style={{ gridArea: slot }} aria-label={widget.title}>
      {/* The key replays the highlight each time an agent changes this slot. */}
      {now.getTime() - changed < FRESH_MS && <span key={changed} className="pg-fresh" aria-hidden />}
      <header><Icon name={widget.icon} /><h2>{widget.title}</h2></header>
      <div className="pg-scroll" key={changed}>
        {widget.blocks.map((block, i) => (
          <div className="pg-block" key={i}>
            {block.heading && <h3>{block.heading}</h3>}
            <BlockView block={block} />
          </div>
        ))}
        {widget.source && <p className="pg-source">{widget.source}</p>}
      </div>
    </section>
  );
}

function BlockView({ block }: { block: Block }) {
  const { home, act } = useHome();
  switch (block.type) {
    case "text":
      return <p className={block.size === "lead" ? "pg-lead" : "pg-text"}>{block.text}</p>;
    case "list":
      return <ul className="pg-rows">{block.items.map((item, i) => (
        <Row key={i} title={item.title} detail={item.detail} icon={item.icon} badge={item.badge} tone={item.tone}
          onTap={item.action && (() => act(item.action!, item.title.slice(0, 40)))} />
      ))}</ul>;
    case "stats":
      return <dl className="pg-stats">{block.items.map((s, i) => (
        <div key={i}><dt>{s.label}</dt><dd>{s.value}{s.unit && <small>{s.unit}</small>}</dd>{s.note && <p>{s.note}</p>}</div>
      ))}</dl>;
    case "progress":
      return <Progress items={block.items} />;
    case "bars": {
      const max = Math.max(...block.points.map(p => p.value)) || 1;
      return <ol className="pg-bars">{block.points.map((p, i) => (
        <li key={i}>
          <span>{p.value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })}</span>
          <i style={{ height: `${(p.value / max) * 100}%` }} />
          <small>{p.label}</small>
        </li>
      ))}{block.unit && <li className="pg-unit">{block.unit}</li>}</ol>;
    }
    case "devices":
      if (!block.ids.some(id => home.devices.some(d => d.id === id))) return <p className="pg-empty">These devices aren’t connected.</p>;
      return <div className="pg-devices">{block.ids.map(id => {
        const device = home.devices.find(d => d.id === id);
        return device && <DeviceControl key={id} device={device} />;
      })}</div>;
    case "buttons":
      return <div className="pg-buttons">{block.items.map((b, i) => (
        <button key={i} onClick={() => act(b.action, b.label)}>{b.icon && <Icon name={b.icon} />}{b.label}</button>
      ))}</div>;
    case "live":
      return <Live source={block.source} limit={block.limit ?? 12} />;
  }
}

function Row({ title, detail, icon, emoji, badge, tone = "neutral", onTap }: {
  title: string; detail?: string; icon?: string; emoji?: string; badge?: string; tone?: string; onTap?: () => void;
}) {
  const body = <>
    {icon && <Icon name={icon} />}
    {emoji && <span className="pg-emoji" aria-hidden>{emoji}</span>}
    <span className="pg-row-text"><b>{title}</b>{detail && <small>{detail}</small>}</span>
    {badge && <em data-tone={tone}>{badge}</em>}
  </>;
  return <li>{onTap ? <button onClick={onTap}>{body}</button> : <div>{body}</div>}</li>;
}

function Progress({ items }: { items: { label: string; value: number; max: number; unit?: string }[] }) {
  return <ul className="pg-progress">{items.map((p, i) => (
    <li key={i}>
      <span><b>{p.label}</b><small>{p.value.toLocaleString("en-US")} of {p.max.toLocaleString("en-US")} {p.unit}</small></span>
      <progress value={p.value} max={p.max} aria-label={p.label} />
    </li>
  ))}</ul>;
}

function Live({ source, limit }: { source: Extract<Block, { type: "live" }>["source"]; limit: number }) {
  const { home, now, act, tap } = useHome();
  const empty = (text: string) => <p className="pg-empty">{text}</p>;

  if (source === "events") {
    const events = home.events.filter(e => parseLocal(e.start) >= now).sort((a, b) => a.start.localeCompare(b.start)).slice(0, limit);
    if (!events.length) return empty("Nothing coming up.");
    return <ul className="pg-rows">{events.map(e => (
      <Row key={e.id} title={e.title} detail={e.person} badge={`${dayLabel(e.start, now)} ${timeLabel(e.start)}`} />
    ))}</ul>;
  }
  if (source === "expiring_food") {
    const foods = home.foods.filter(f => daysUntil(f.expiresOn, now) <= 6).sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)).slice(0, limit);
    if (!foods.length) return empty("Everything is fresh.");
    return <ul className="pg-rows">{foods.map(f => {
      const status = foodStatus(f.expiresOn, now);
      return <Row key={f.id} title={f.name} emoji={f.icon} badge={status === "expired" ? "Expired" : dayLabel(f.expiresOn, now)}
        tone={status === "expired" ? "alert" : status === "soon" ? "warn" : "neutral"} />;
    })}</ul>;
  }
  if (source === "grocery") {
    if (!home.grocery.length) return empty("The list is empty. Ask Pigeon to add something.");
    return <ul className="pg-checks">{home.grocery.slice(0, limit).map(item => (
      <li key={item}><button onClick={() => tap("update_grocery", { remove: [item] })} aria-label={`Got ${item}`}><i /><span>{item}</span></button></li>
    ))}</ul>;
  }
  if (source === "goals") {
    if (!home.goals.length) return empty("No goals yet. Tell Pigeon one to track.");
    return <Progress items={home.goals.slice(0, limit).map(g => ({ label: g.title, value: g.current, max: g.target, unit: g.unit }))} />;
  }
  if (source === "activity") {
    if (!home.activity.length) return empty("Nothing has happened yet.");
    return <ul className="pg-rows">{home.activity.slice(0, limit).map(a => <Row key={a.id} title={a.text} detail={a.actor} />)}</ul>;
  }
  const wanted = source === "suggested";
  const connections = home.connections.filter(c => (c.status === "suggested") === wanted).slice(0, limit);
  if (!connections.length) return empty(wanted ? "Nothing to suggest right now." : "Nothing is connected yet.");
  return <ul className="pg-rows">{connections.map(c => (
    <Row key={c.id} title={c.name} detail={c.kind}
      badge={{ online: "Online", offline: "Offline", demo: "Demo", suggested: undefined }[c.status]}
      tone={{ online: "good", offline: "alert", demo: "neutral", suggested: "neutral" }[c.status]}
      onTap={wanted ? () => act({ kind: "ask", prompt: `What would connecting ${c.name} let you do, and what would it take?` }, c.name) : undefined} />
  ))}</ul>;
}

const DEVICE_ICONS: Record<Device["type"], string> = { light: "light", thermostat: "temp", lock: "lock", garage: "garage", tv: "film", fan: "fan", camera: "camera", sensor: "spark", switch: "energy", blind: "home" };

function DeviceControl({ device: d }: { device: Device }) {
  const { tap } = useHome();
  const [dragging, setDragging] = useState<number | null>(null);
  const change = (patch: { on?: boolean; value?: number }) => tap("control_devices", { changes: [{ id: d.id, ...patch }] });
  const value = dragging ?? d.value ?? 0;

  if (d.type === "thermostat" && d.value !== undefined && !d.unavailable) {
    const { min = 0, max = 100, step = 1 } = d;
    return <div className="pg-device" data-on={d.on}>
      <span className="pg-device-main"><Icon name="temp" /><span><b>{d.name}</b><small>{d.on ? `Set to ${value}°` : "Off"}</small></span></span>
      <span className="pg-step">
        <button aria-label="Cooler" disabled={value <= min} onClick={() => change({ value: Math.max(min, value - step) })}><Icon name="minus" /></button>
        <button aria-label="Warmer" disabled={value >= max} onClick={() => change({ value: Math.min(max, value + step) })}><Icon name="plus" /></button>
      </span>
    </div>;
  }

  const dims = d.type === "light" && d.on && d.value !== undefined && !d.unavailable;
  const status = d.unavailable ? "Not responding" : dims ? `${value}%` : d.detail ?? (d.on ? "On" : "Off");
  const commit = () => { if (dragging !== null) void change({ value: dragging }).then(() => setDragging(null)); };
  return <div className="pg-device" data-on={d.on}>
    <button className="pg-device-main" aria-pressed={d.on} disabled={d.readOnly || d.unavailable} onClick={() => change({ on: !d.on })}>
      <Icon name={DEVICE_ICONS[d.type]} /><span><b>{d.name}</b><small>{status}</small></span>
      {!d.readOnly && <i className="pg-switch" />}
    </button>
    {dims && <input type="range" min={1} max={100} value={value} aria-label={`${d.name} brightness`}
      style={{ "--fill": `${value}%` } as React.CSSProperties}
      onChange={e => setDragging(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />}
  </div>;
}
