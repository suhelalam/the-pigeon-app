import "server-only";
import type { Device } from "@/lib/sample-data";
import { ConnectorError, type Connector, type DeviceChange } from "./connectors";
import type { Home } from "./store";
import { demoConnection, demoDevices, suggestedHomeAssistant } from "./seed";
import type { HomeState } from "./schema";

/**
 * Keeps one live connection to Home Assistant: its devices replace the demo
 * ones, changes made anywhere show up on the panel, and commands go back.
 * Turned on by HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN, for the
 * PIGEON_OWNER_EMAIL account only.
 */
const ID = "home-assistant";
const REPLY_MS = 15_000, SETTLE_MS = 5_000, LOCK_SETTLE_MS = 15_000, PING_MS = 30_000, BATCH_MS = 250;

type Entity = { entity_id: string; state: string; attributes: Record<string, unknown> };
type Reply = { id: number; type: string; success?: boolean; result?: unknown; error?: { code: string; message: string }; event?: { event_type: string; data: { entity_id?: string; new_state?: Entity | null } } };
type EntityEntry = { entity_id: string; area_id: string | null; device_id: string | null; hidden_by: string | null; entity_category: string | null };

const BINARY: Record<string, [on: string, off: string]> = {
  door: ["Open", "Closed"], window: ["Open", "Closed"], garage_door: ["Open", "Closed"], opening: ["Open", "Closed"],
  motion: ["Motion", "Clear"], occupancy: ["Occupied", "Empty"], presence: ["Home", "Away"],
  moisture: ["Wet", "Dry"], smoke: ["Smoke detected", "Clear"], gas: ["Gas detected", "Clear"], carbon_monoxide: ["CO detected", "Clear"],
};
/** Any other kind of cover might open the house, so it is treated like a garage door and needs approval. */
const HARMLESS_COVERS = ["awning", "blind", "curtain", "shade", "shutter", "damper"];

const num = (v: unknown) => (typeof v === "number" ? v : undefined);
const words = (s: string) => { const t = s.replaceAll("_", " "); return t.charAt(0).toUpperCase() + t.slice(1); };

/** A cover on its way counts as done; a garage door can take half a minute. */
const isMoving = (d: Device) => d.detail === "Opening" || d.detail === "Closing";

/** Returns null for the many entities that don't belong on a wall panel. */
export function toDevice({ entity_id: id, state, attributes: a }: Entity, room: string): Device | null {
  const [domain, objectId] = id.split(".");
  const kind = a.device_class as string | undefined;
  const features = num(a.supported_features) ?? 0;
  const base = { id, room, connector: ID, name: (a.friendly_name as string) || words(objectId), on: state === "on", ...(state === "unavailable" && { unavailable: true }) };

  switch (domain) {
    case "light": {
      const modes = (a.supported_color_modes as string[] | undefined) ?? [];
      const dims = modes.some(m => m !== "onoff" && m !== "unknown");
      const brightness = num(a.brightness);
      return { ...base, type: "light", ...(dims && { min: 1, max: 100, unit: "%" }), ...(dims && brightness !== undefined && { value: Math.max(1, Math.round(brightness / 2.55)) }) };
    }
    case "switch": case "input_boolean":
      return { ...base, type: "switch" };
    case "climate": {
      const target = num(a.temperature), now = num(a.current_temperature);
      return {
        ...base, type: "thermostat", on: state !== "off" && !base.unavailable, unit: "°",
        ...(target !== undefined && { value: target, min: num(a.min_temp) ?? 7, max: num(a.max_temp) ?? 35, step: num(a.target_temp_step) ?? 1 }),
        detail: [state === "off" ? "Off" : words(state), now !== undefined && `now ${now}°`].filter(Boolean).join(", "),
      };
    }
    case "lock":
      return { ...base, type: "lock", on: state === "locked", detail: words(state) };
    case "cover":
      return { ...base, type: HARMLESS_COVERS.includes(kind ?? "") ? "blind" : "garage", on: state !== "closed", detail: words(state) };
    case "fan":
      return { ...base, type: "fan", ...(features & 1 && { min: 1, max: 100, unit: "%", ...(num(a.percentage) && { value: num(a.percentage) }) }) };
    case "media_player": {
      const on = !["off", "standby", "unavailable", "unknown"].includes(state);
      const switchable = (features & 128) && (features & 256);
      return { ...base, type: "tv", on, detail: words(state), ...(!switchable && { readOnly: true }) };
    }
    case "camera":
      return { ...base, type: "camera", on: !base.unavailable, detail: words(state), readOnly: true };
    case "binary_sensor": {
      const text = BINARY[kind ?? ""];
      return text ? { ...base, type: "sensor", readOnly: true, detail: base.on ? text[0] : state === "off" ? text[1] : words(state) } : null;
    }
    case "sensor": {
      if (kind !== "temperature" && kind !== "humidity") return null;
      const value = Number.parseFloat(state);
      return { ...base, type: "sensor", readOnly: true, detail: Number.isNaN(value) ? words(state) : `${Math.round(value * 10) / 10}${a.unit_of_measurement ?? ""}` };
    }
    default:
      return null;
  }
}

/** The Home Assistant actions that make a change, in the order to run them. */
export function toCalls(device: Device, { on, value }: DeviceChange): { service: string; data?: Record<string, unknown> }[] {
  switch (device.type) {
    case "lock": return [{ service: on ? "lock" : "unlock" }];
    case "garage": case "blind": return [{ service: on ? "open_cover" : "close_cover" }];
    case "light": case "fan": {
      if (on === false) return [{ service: "turn_off" }];
      return [{ service: "turn_on", ...(value !== undefined && { data: { [device.type === "light" ? "brightness_pct" : "percentage"]: value } }) }];
    }
    case "thermostat": {
      if (on === false) return [{ service: "turn_off" }];
      return [...(on && !device.on ? [{ service: "turn_on" }] : []), ...(value !== undefined ? [{ service: "set_temperature", data: { temperature: value } }] : [])];
    }
    default: return [{ service: on ? "turn_on" : "turn_off" }];
  }
}

/** Point the first screen at devices that exist, leaving anything already customised alone. */
function adoptHome(draft: HomeState) {
  const { devices, layout } = draft;
  const usable = devices.filter(d => !d.readOnly && !d.unavailable);
  const lights = usable.filter(d => d.type === "light").sort((a, b) => Number(/living|kitchen/i.test(b.room)) - Number(/living|kitchen/i.test(a.room)));
  const picks = [...lights.slice(0, 2), ...usable.filter(d => d.type === "thermostat" && d.value !== undefined).slice(0, 1), ...usable.filter(d => d.type === "lock").slice(0, 1)];
  const favourites = [...new Set([...picks, ...usable])].slice(0, 4).map(d => d.id);
  for (const widget of Object.values(layout.widgets)) for (const block of widget.blocks) {
    if (block.type === "devices" && favourites.length && !block.ids.some(id => devices.some(d => d.id === id))) block.ids = favourites;
  }
  const slides = layout.slides.filter(s => s.title !== "The bedroom window is open");
  if (slides.length) layout.slides = slides;
}

class HomeAssistant implements Connector {
  id = ID;
  private socket: WebSocket | null = null;
  private nextId = 1;
  private waiting = new Map<number, { resolve: (r: unknown) => void; reject: (e: Error) => void }>();
  private rooms = new Map<string, string>();
  private skipped = new Set<string>();
  private live = new Map<string, Device>();
  private watchers = new Set<() => void>();
  private failures = 0;
  private ready = false;
  private flushTimer?: NodeJS.Timeout;
  private syncTimer?: NodeJS.Timeout;
  private pingTimer?: NodeJS.Timeout;

  constructor(private home: Home, private url: string, private token: string) {}

  start() {
    this.setStatus("offline", "Connecting");
    this.connect();
  }

  private connect() {
    const socket = new WebSocket(this.url);
    this.socket = socket;
    let rejected = false;
    // Covers a server that accepts the connection and then says nothing.
    const giveUp = setTimeout(() => socket.close(), REPLY_MS);

    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as Reply & { message?: string };
      if (message.type === "auth_required") socket.send(JSON.stringify({ type: "auth", access_token: this.token }));
      else if (message.type === "auth_invalid") {
        rejected = true;
        console.error("[pigeon] Home Assistant rejected HOME_ASSISTANT_TOKEN. Create a new one and restart.");
        this.setStatus("offline", "Access token was rejected");
      } else if (message.type === "auth_ok") {
        clearTimeout(giveUp);
        this.begin().catch(error => { console.error("[pigeon] Home Assistant sync failed.", error); socket.close(); });
      } else if (message.type === "event") this.onEvent(message);
      else this.settle(message);
    };
    socket.onclose = () => {
      clearTimeout(giveUp);
      clearInterval(this.pingTimer);
      this.ready = false;
      for (const { reject } of this.waiting.values()) reject(new ConnectorError("Home Assistant disconnected"));
      this.waiting.clear();
      // Retrying a bad token can get this computer banned by Home Assistant.
      if (rejected) return;
      if (this.failures === 0) console.warn("[pigeon] Can't reach Home Assistant. Retrying in the background.");
      this.setStatus("offline", "Can’t be reached");
      setTimeout(() => this.connect(), Math.min(60_000, 1000 * 2 ** this.failures++));
    };
    socket.onerror = () => {}; // onclose always follows
  }

  private async begin() {
    await this.request("subscribe_events", { event_type: "state_changed" });
    // These need an administrator's token. Without them, new devices appear after a reconnect.
    for (const event_type of ["entity_registry_updated", "device_registry_updated", "area_registry_updated"]) {
      await this.request("subscribe_events", { event_type }).catch(() => {});
    }
    await this.sync();
    this.failures = 0;
    this.pingTimer = setInterval(() => { this.request("ping").catch(() => this.socket?.close()); }, PING_MS);
    console.log(`[pigeon] Connected to Home Assistant with ${this.live.size} devices.`);
  }

  private async sync() {
    const list = <T,>(type: string) => this.request(type).then(r => r as T[], () => [] as T[]);
    const [entities, devices, areas, states] = await Promise.all([
      list<EntityEntry>("config/entity_registry/list"),
      list<{ id: string; area_id: string | null }>("config/device_registry/list"),
      list<{ area_id: string; name: string }>("config/area_registry/list"),
      this.request("get_states") as Promise<Entity[]>,
    ]);
    const areaName = new Map(areas.map(a => [a.area_id, a.name]));
    const deviceArea = new Map(devices.map(d => [d.id, d.area_id]));
    this.rooms = new Map(entities.flatMap(e => {
      const name = areaName.get(e.area_id ?? deviceArea.get(e.device_id ?? "") ?? "");
      return name ? [[e.entity_id, name] as const] : [];
    }));
    this.skipped = new Set(entities.filter(e => e.hidden_by || e.entity_category).map(e => e.entity_id));
    this.live = new Map(states.flatMap(s => { const d = this.convert(s); return d ? [[d.id, d] as const] : []; }));
    this.ready = true;
    this.publish(true);
  }

  private convert = (entity: Entity) => this.skipped.has(entity.entity_id) ? null : toDevice(entity, this.rooms.get(entity.entity_id) ?? "Other");

  private onEvent({ event }: Reply) {
    if (!event) return;
    if (event.event_type !== "state_changed") {
      clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => { if (this.ready) this.sync().catch(() => this.socket?.close()); }, 1000);
      return;
    }
    const { entity_id, new_state } = event.data;
    if (!entity_id || !this.ready) return;
    const device = new_state ? this.convert(new_state) : null;
    if (JSON.stringify(device ?? undefined) === JSON.stringify(this.live.get(entity_id))) return;
    if (device) this.live.set(entity_id, device); else this.live.delete(entity_id);
    this.watchers.forEach(check => check());
    this.flushTimer ??= setTimeout(() => this.publish(false), BATCH_MS);
  }

  private publish(connected: boolean) {
    clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
    const wasDemo = !this.home.state.devices.some(d => d.connector === ID);
    this.home.update(draft => {
      draft.devices = [...this.live.values()].sort((a, b) => a.room.localeCompare(b.room) || a.name.localeCompare(b.name));
      if (wasDemo) adoptHome(draft);
      // Live readings change all day and come back on connecting, so they aren't worth a write each.
    }, { save: wasDemo });
    if (connected) this.setStatus("online", `${this.live.size} devices`);
  }

  private setStatus(status: "online" | "offline", kind: string) {
    const current = this.home.state.connections.find(c => c.id === ID);
    if (current?.status === status && current.kind === kind) return;
    this.home.update(draft => {
      draft.connections = [{ id: ID, name: "Home Assistant", kind, status }, ...draft.connections.filter(c => c.id !== ID && c.id !== demoConnection.id)];
    });
  }

  private request(type: string, fields: Record<string, unknown> = {}) {
    return new Promise<unknown>((resolve, reject) => {
      const socket = this.socket;
      if (socket?.readyState !== WebSocket.OPEN) return reject(new ConnectorError("Home Assistant isn’t connected"));
      const id = this.nextId++;
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new ConnectorError("no response")); }, REPLY_MS);
      this.waiting.set(id, { resolve: r => { clearTimeout(timer); resolve(r); }, reject: e => { clearTimeout(timer); reject(e); } });
      socket.send(JSON.stringify({ id, type, ...fields }));
    });
  }

  private settle(message: Reply) {
    const waiter = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    if (message.type === "pong" || message.success) waiter?.resolve(message.result);
    else waiter?.reject(new ConnectorError(message.error?.message ?? "Home Assistant refused"));
  }

  async apply(device: Device, change: DeviceChange) {
    if (!this.ready) throw new ConnectorError("Home Assistant isn’t connected");
    for (const { service, data } of toCalls(device, change)) {
      await this.request("call_service", { domain: device.id.split(".")[0], service, service_data: data ?? {}, target: { entity_id: device.id } });
    }
    // An accepted command isn't a finished one: wait for the device to report back, and believe what it says.
    const settled = () => {
      const now = this.live.get(device.id);
      return !now || now.detail === "Jammed" || isMoving(now) || ((change.on === undefined || now.on === change.on) && (change.value === undefined || Math.abs((now.value ?? 0) - change.value) <= 1));
    };
    if (!settled()) await new Promise<void>(resolve => {
      const done = () => { clearTimeout(timer); this.watchers.delete(check); resolve(); };
      const check = () => { if (settled()) done(); };
      const timer = setTimeout(done, device.type === "lock" ? LOCK_SETTLE_MS : SETTLE_MS);
      this.watchers.add(check);
    });
    const now = this.live.get(device.id);
    if (!now || now.unavailable) throw new ConnectorError("stopped responding");
    if (change.on !== undefined && now.on !== change.on && !isMoving(now)) throw new ConnectorError(now.detail === "Jammed" ? "jammed" : "hasn’t responded yet");
    return now;
  }
}

/**
 * Gives the owner's home its real devices. Any other home stays a demo: the
 * connection is handed to one Home object and is not reachable from elsewhere.
 */
export function startHomeAssistant(home: Home, isOwner: boolean) {
  if (home.connector) return;
  const url = isOwner ? address() : null;
  if (url) {
    const hub = new HomeAssistant(home, url, process.env.HOME_ASSISTANT_TOKEN!.trim());
    home.connector = hub;
    hub.start();
  } else if (home.state.connections.some(c => c.id === ID && c.status !== "suggested")) {
    // It was connected before and has been switched off.
    home.update(draft => {
      draft.devices = demoDevices();
      draft.connections = [demoConnection, suggestedHomeAssistant, ...draft.connections.filter(c => c.id !== ID)];
    });
  }
}

/** Says at startup what's wrong with the settings, if anything. */
export function checkHomeAssistantSettings() {
  const { HOME_ASSISTANT_URL: url, HOME_ASSISTANT_TOKEN: token, PIGEON_OWNER_EMAIL: owner } = process.env;
  if (!url && !token) return;
  if (!url || !token) console.error("[pigeon] Home Assistant needs both HOME_ASSISTANT_URL and HOME_ASSISTANT_TOKEN.");
  else if (!address()) console.error("[pigeon] HOME_ASSISTANT_URL should look like http://homeassistant.local:8123");
  else if (!owner) console.error("[pigeon] Set PIGEON_OWNER_EMAIL to the account that may control Home Assistant.");
}

function address() {
  const { HOME_ASSISTANT_URL: value, HOME_ASSISTANT_TOKEN: token } = process.env;
  if (!value || !token) return null;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return null;
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = `${url.pathname.replace(/\/$/, "")}/api/websocket`;
    return url.href;
  } catch {
    return null;
  }
}
