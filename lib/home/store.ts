import "server-only";
import fs from "node:fs";
import path from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import type { BetaMessageParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import { adminAuth, adminDb, firebaseReady } from "@/lib/firebase-admin";
import { ownerEmail, type User } from "@/lib/auth";
import type { Connector } from "./connectors";
import { startHomeAssistant } from "./home-assistant";
import { seedHome } from "./seed";
import type { HomeState, Layout } from "./schema";

/**
 * Each account has one Home, stored in Firestore at homes/{uid}. There is no
 * global "current home": code can only touch one it was handed, and homes are
 * only handed out by `homeFor` and `ownerHome` below.
 *
 * Open homes are kept in memory, so run a single server instance.
 */
type Listener = (state: HomeState) => void;
type Saved = { state: HomeState; history: Layout[] };

const SAVE_DELAY_MS = 400, IDLE_MS = 15 * 60_000;

export class Home {
  /** The hub that controls real devices. Only the owner's home ever has one. */
  connector?: Connector;
  /** The assistant's working memory. Never saved. */
  readonly chat: { busy: boolean; messages: BetaMessageParam[]; lastUsed: number } = { busy: false, messages: [], lastUsed: 0 };
  lastUsed = Date.now();
  private listeners = new Set<Listener>();
  private dirty = false;
  private saving = false;
  private saveTimer?: NodeJS.Timeout;
  private failures = 0;

  constructor(readonly uid: string, private current: HomeState, private history: Layout[]) {}

  get state() { return this.current; }

  /** Pass `save: false` for changes that will be learned again anyway, like live sensor readings. */
  update(change: (draft: HomeState) => void, { save = true } = {}) {
    const next = structuredClone(this.current);
    change(next);
    next.rev = this.current.rev + 1;
    next.canUndo = this.history.length > 0;
    this.current = next;
    if (save) { this.dirty = true; this.scheduleSave(SAVE_DELAY_MS); }
    for (const listener of this.listeners) listener(next);
  }

  /** Layout changes keep the previous version so they can be undone. */
  updateLayout(change: (draft: HomeState) => void) {
    this.history = [...this.history.slice(-9), structuredClone(this.current.layout)];
    this.update(change);
  }

  undoLayout() {
    const previous = this.history.pop();
    if (!previous) return false;
    this.update(draft => { draft.layout = previous; });
    return true;
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); this.lastUsed = Date.now(); };
  }

  get idle() {
    return !this.listeners.size && !this.connector && !this.chat.busy && !this.dirty && !this.saving && Date.now() - this.lastUsed > IDLE_MS;
  }

  private scheduleSave(delay: number) {
    if (this.saving || this.saveTimer) return;
    this.saveTimer = setTimeout(() => { this.saveTimer = undefined; void this.save(); }, delay);
  }

  async save() {
    this.saving = true;
    this.dirty = false;
    try {
      const saved: Saved = { state: this.current, history: this.history };
      await document(this.uid).set({ data: JSON.stringify(saved), savedAt: FieldValue.serverTimestamp() });
      this.failures = 0;
    } catch (error) {
      this.dirty = true;
      this.failures++;
      console.error("[pigeon] Could not save a home; will retry.", (error as { code?: unknown }).code ?? error);
    }
    this.saving = false;
    if (this.dirty) this.scheduleSave(this.failures ? Math.min(60_000, 1000 * 2 ** this.failures) : SAVE_DELAY_MS);
  }
}

const document = (uid: string) => adminDb().collection("homes").doc(uid);

const g = globalThis as typeof globalThis & { __pigeonHomes?: Map<string, Promise<Home>>; __pigeonSweep?: NodeJS.Timeout };
const homes: Map<string, Promise<Home>> = (g.__pigeonHomes ??= new Map());
g.__pigeonSweep ??= setInterval(() => {
  for (const [uid, opening] of g.__pigeonHomes!) opening.then(home => { if (home.idle) homes.delete(uid); }, () => {});
}, 5 * 60_000).unref();

/** The home this app saved on disk before it had accounts. It belongs to the owner. */
const OLD_FILE = path.join(process.cwd(), ".data", "home.json");

async function load(uid: string, isOwner: boolean) {
  // If this read fails the error goes up: starting fresh here would overwrite the real home.
  const snapshot = await document(uid).get();
  const fresh = seedHome();
  let saved: Saved | undefined;
  const importing = !snapshot.exists && isOwner && fs.existsSync(OLD_FILE);
  if (snapshot.exists) saved = JSON.parse(snapshot.get("data"));
  else if (importing) saved = JSON.parse(fs.readFileSync(OLD_FILE, "utf8"));

  const state: HomeState = { ...fresh, ...saved?.state };
  state.agent.status = "idle";
  const home = new Home(uid, state, saved?.history ?? []);
  if (!snapshot.exists) {
    const { state: s } = home;
    await document(uid).create({ data: JSON.stringify({ state: s, history: saved?.history ?? [] } satisfies Saved), savedAt: FieldValue.serverTimestamp() });
    if (importing) fs.renameSync(OLD_FILE, `${OLD_FILE}.imported`);
  }
  return home;
}

async function open(uid: string, isOwner: boolean) {
  let opening = homes.get(uid);
  if (!opening) {
    opening = load(uid, isOwner);
    homes.set(uid, opening);
    opening.catch(() => homes.delete(uid));
  }
  const home = await opening;
  home.lastUsed = Date.now();
  startHomeAssistant(home, isOwner);
  return home;
}

export const homeFor = (user: User) => open(user.uid, user.isOwner);

/** The owner's home, for work with nobody signed in: outside agents, autopilot and Home Assistant at startup. */
export async function ownerHome(): Promise<Home | null> {
  const email = ownerEmail();
  if (!email || !firebaseReady()) return null;
  const record = await adminAuth().getUserByEmail(email).catch((error: { code?: string }) => {
    if (error.code === "auth/user-not-found") return null;
    throw error;
  });
  return record?.emailVerified && !record.disabled ? open(record.uid, true) : null;
}

/** What a page needs for its first paint, before the live stream connects. */
export const firstPaint = (home: Home) => ({ initial: home.state, initialNow: Date.now() });

export function logActivity(draft: HomeState, actor: string, text: string) {
  draft.activity = [{ id: crypto.randomUUID(), at: Date.now(), actor, text }, ...draft.activity].slice(0, 30);
}
