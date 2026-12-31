import "server-only";
import fs from "node:fs";
import path from "node:path";
import { seedHome } from "./seed";
import type { HomeState, Layout } from "./schema";

/**
 * The single source of truth for the home. It lives in this server process, is
 * saved to .data/home.json, and is pushed to every open panel over SSE.
 * Run one server instance per home.
 */
type Listener = (state: HomeState) => void;
type Store = { state: HomeState; history: Layout[]; listeners: Set<Listener>; saveTimer?: NodeJS.Timeout };

const FILE = path.join(process.cwd(), ".data", "home.json");
const g = globalThis as typeof globalThis & { __pigeonStore?: Store };

function load(): Store {
  let state = seedHome();
  let history: Layout[] = [];
  if (fs.existsSync(FILE)) {
    try {
      const saved = JSON.parse(fs.readFileSync(FILE, "utf8")) as { state: HomeState; history: Layout[] };
      state = { ...state, ...saved.state, agent: { ...saved.state.agent, status: "idle" } };
      history = saved.history ?? [];
    } catch (error) {
      // Keep the unreadable file for inspection instead of overwriting it.
      fs.renameSync(FILE, `${FILE}.broken-${Date.now()}`);
      console.error("[pigeon] Saved home could not be read; starting fresh.", error);
    }
  }
  return { state, history, listeners: new Set() };
}

const store = () => (g.__pigeonStore ??= load());

export const getHome = () => store().state;

/** What a page needs for its first paint, before the live stream connects. */
export const firstPaint = () => ({ initial: getHome(), initialNow: Date.now() });

function save(s: Store) {
  clearTimeout(s.saveTimer);
  s.saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(FILE), { recursive: true });
      fs.writeFileSync(`${FILE}.tmp`, JSON.stringify({ state: s.state, history: s.history }));
      fs.renameSync(`${FILE}.tmp`, FILE);
    } catch (error) {
      console.error("[pigeon] Could not save the home.", error);
    }
  }, 200);
}

export function updateHome(change: (draft: HomeState) => void) {
  const s = store();
  const next = structuredClone(s.state);
  change(next);
  next.rev = s.state.rev + 1;
  next.canUndo = s.history.length > 0;
  s.state = next;
  save(s);
  for (const listener of s.listeners) listener(next);
}

/** Layout changes keep the previous version so they can be undone. */
export function updateLayout(change: (draft: HomeState) => void) {
  const s = store();
  s.history = [...s.history.slice(-19), structuredClone(s.state.layout)];
  updateHome(change);
}

export function undoLayout() {
  const previous = store().history.pop();
  if (!previous) return false;
  updateHome(draft => { draft.layout = previous; });
  return true;
}

export function subscribe(listener: Listener) {
  const s = store();
  s.listeners.add(listener);
  return () => { s.listeners.delete(listener); };
}

export function logActivity(draft: HomeState, actor: string, text: string) {
  draft.activity = [{ id: crypto.randomUUID(), at: Date.now(), actor, text }, ...draft.activity].slice(0, 30);
}
