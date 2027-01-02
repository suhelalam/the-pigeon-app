import "server-only";
import { z } from "zod";
import type { Device } from "@/lib/sample-data";
import { ConnectorError, demo, failureReason, type DeviceChange } from "./connectors";
import { getRoutines } from "./routines";
import { ringButtonSchema, slideSchema, SLOTS, widgetSchema, type Action, type Widget } from "./schema";
import { logActivity, type Home } from "./store";

/**
 * Every way the home can change is a command in this file. Taps on the panel,
 * the built-in assistant and outside agents all go through `execute`, so adding
 * a command here gives it to all three.
 *
 * `tap` is a person touching a labelled control. `button` is a button whose
 * action an agent may have written, so it gets the same approval check as one.
 */
export type Actor = { kind: "tap" | "button" | "agent"; name: string };
export type CommandResult = { ok: boolean; message: string; pending?: boolean };

/** An error whose message is meant for whoever sent the command. */
class CommandError extends Error {}

type Command = {
  name: string;
  description: string;
  /** Shown on the panel while the assistant runs it. */
  doing: string;
  input: z.ZodObject;
  run: (input: never, actor: Actor, home: Home) => Promise<string> | string;
  /** Returns what a person must approve, or null when it's safe to just do. */
  risk?: (input: never, home: Home) => string | null;
};

const define = <S extends z.ZodObject>(c: Omit<Command, "input" | "run" | "risk"> & {
  input: S; run: (input: z.infer<S>, actor: Actor, home: Home) => Promise<string> | string; risk?: (input: z.infer<S>, home: Home) => string | null;
}) => c as unknown as Command;

const findDevice = (home: Home, id: string) => {
  const device = home.state.devices.find(d => d.id === id);
  if (!device) throw new CommandError(`There is no device "${id}". Valid ids: ${home.state.devices.map(d => d.id).join(", ")}`);
  return device;
};

const connectorFor = (home: Home, device: Device) => (device.connector ? home.connector : demo);

function checkChange(home: Home, change: DeviceChange) {
  const device = findDevice(home, change.id);
  if (device.readOnly) throw new CommandError(`${device.name} can only be read, not switched.`);
  if (change.on === undefined && change.value === undefined) throw new CommandError(`Say what to change on ${device.name}: on or value.`);
  if (change.value !== undefined) {
    const { min = 0, max } = device;
    if (max === undefined) throw new CommandError(`${device.name} has no value to set.`);
    if (change.value < min || change.value > max) throw new CommandError(`${device.name} accepts ${min} to ${max}.`);
  }
}

async function applyChanges(home: Home, changes: DeviceChange[], actor: Actor) {
  changes.forEach(c => checkChange(home, c));
  const results = await Promise.allSettled(changes.map(async c => {
    const device = findDevice(home, c.id);
    if (device.unavailable) throw new ConnectorError("not responding");
    const connector = connectorFor(home, device);
    if (!connector) throw new ConnectorError("its hub isn’t set up");
    return connector.apply(device, c);
  }));
  const done: string[] = [], failed: string[] = [];
  home.update(draft => {
    results.forEach((r, i) => {
      const index = draft.devices.findIndex(d => d.id === changes[i].id);
      if (index < 0) return;
      if (r.status === "rejected") { failed.push(`${draft.devices[index].name} (${failureReason(r.reason)})`); return; }
      draft.devices[index] = r.value;
      done.push(describe(r.value));
    });
    if (done.length) logActivity(draft, actor.name, done.length > 3 ? `Changed ${done.length} devices` : done.join(", "));
  });
  if (failed.length) throw new CommandError(`Couldn’t change ${failed.join(", ")}.${done.length ? ` Done: ${done.join(", ")}.` : ""}`);
  return done.join(", ");
}

const describe = (d: Device) =>
  d.type === "lock" || d.type === "garage" || d.type === "blind" ? `${d.name} ${d.detail?.toLowerCase()}`
  : !d.on ? `${d.name} off`
  : d.value !== undefined ? `${d.name} ${d.value}${d.unit ?? ""}` : `${d.name} on`;

/** Opening the house or switching off a camera needs a person. */
const deviceRisk = (home: Home, changes: DeviceChange[]) => {
  const risky = changes.flatMap(c => {
    const d = home.state.devices.find(x => x.id === c.id);
    if (d?.type === "lock" && c.on === false) return [`Unlock ${d.name.toLowerCase()}`];
    if (d?.type === "garage" && (c.on || c.value !== undefined)) return [`Open ${d.name.toLowerCase()}`];
    if (d?.type === "camera" && c.on === false) return [`Turn off ${d.name.toLowerCase()}`];
    return [];
  });
  return risky.length ? risky.join(" and ") : null;
};

const getRoutine = (home: Home, id: string) => {
  const routines = getRoutines(home.state.devices);
  const routine = routines.find(r => r.id === id);
  if (!routine) throw new CommandError(`There is no routine "${id}". Valid ids: ${routines.map(r => r.id).join(", ")}`);
  return routine;
};

/** Refuse a button that wouldn't work, while the agent that wrote it can still fix it. */
function checkAction(home: Home, action: Action | undefined) {
  if (action?.kind !== "command") return;
  const command = commands.find(c => c.name === action.command);
  if (!command) throw new CommandError(`A button uses an unknown command "${action.command}".`);
  const parsed = command.input.safeParse(action.input);
  if (!parsed.success) throw new CommandError(`A button's input for ${action.command} is invalid: ${z.prettifyError(parsed.error)}`);
  if (command.name === "control_devices") (parsed.data as { changes: DeviceChange[] }).changes.forEach(c => checkChange(home, c));
  if (command.name === "run_routine") getRoutine(home, (parsed.data as { id: string }).id);
}

function checkWidget(home: Home, widget: Widget) {
  for (const block of widget.blocks) {
    if (block.type === "devices") block.ids.forEach(id => findDevice(home, id));
    if (block.type === "list" || block.type === "buttons") block.items.forEach(item => checkAction(home, item.action));
  }
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
const id = () => crypto.randomUUID().slice(0, 8);
/** A home is one Firestore document, which has a size limit. */
const checkSpace = (size: number, max: number, what: string) => { if (size > max) throw new CommandError(`The ${what} is full (${max}). Remove something first.`); };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const commands: Command[] = [
  define({
    name: "get_home", doing: "Looking around the home",
    description: "Read the current state of the home: devices, food, groceries, events, goals, connections, routines, the full screen layout, and how often each button is tapped. Call it before changing anything you haven't seen yet.",
    input: z.object({ include: z.array(z.enum(["layout", "devices", "food", "grocery", "events", "goals", "connections", "routines", "preferences", "usage", "activity"])).min(1) }),
    run: ({ include }, _actor, home) => {
      const h = home.state;
      const all = {
        layout: h.layout, devices: h.devices, food: h.foods, grocery: h.grocery, events: h.events, goals: h.goals, connections: h.connections,
        routines: getRoutines(h.devices).map(r => ({ id: r.id, name: r.name, steps: r.steps })), preferences: h.preferences, usage: h.usage, activity: h.activity,
      };
      return JSON.stringify(Object.fromEntries(include.map(k => [k, all[k]])));
    },
  }),
  define({
    name: "set_widget", doing: "Changing a widget",
    description: "Replace one widget on the home screen. Slots: left (tall column), upper (small, beside the orb), bottom1 and bottom3 (small), bottom2 (medium), right (tall column). Small slots fit about 4 rows, medium 4 wide rows, tall about 12. Prefer `live` and `devices` blocks for home data because they stay current by themselves.",
    input: z.object({ slot: z.enum(SLOTS), widget: widgetSchema }),
    run: ({ slot, widget }, actor, home) => {
      checkWidget(home, widget);
      home.updateLayout(draft => {
        draft.layout.widgets[slot] = widget;
        draft.changedAt[slot] = Date.now();
        logActivity(draft, actor.name, `Changed a widget to “${widget.title}”`);
      });
      return `The ${slot} widget now shows "${widget.title}".`;
    },
  }),
  define({
    name: "set_slides", doing: "Updating the slides",
    description: "Replace the rotating messages in the banner across the top. Put what matters most right now first.",
    input: z.object({ slides: z.array(slideSchema).min(1).max(6) }),
    run: ({ slides }, actor, home) => {
      slides.forEach(s => checkAction(home, s.action));
      home.updateLayout(draft => { draft.layout.slides = slides; logActivity(draft, actor.name, "Updated the banner"); });
      return "Slides updated.";
    },
  }),
  define({
    name: "set_ring", doing: "Rearranging the buttons",
    description: "Replace the six action buttons around the orb, clockwise from the top right. People find these by position, so move a button only when usage counts clearly support it or someone asks.",
    input: z.object({ buttons: z.array(ringButtonSchema).length(6) }),
    run: ({ buttons }, actor, home) => {
      buttons.forEach(b => checkAction(home, b.action));
      home.updateLayout(draft => { draft.layout.ring = buttons; logActivity(draft, actor.name, "Changed the action buttons"); });
      return "Buttons updated.";
    },
  }),
  define({
    name: "undo_layout", doing: "Putting it back",
    description: "Undo the last change to the widgets, slides or buttons. Call again to go further back.",
    input: z.object({}),
    run: (_input, _actor, home) => { if (!home.undoLayout()) throw new CommandError("There is nothing to undo."); return "Put back the previous layout."; },
  }),
  define({
    name: "set_theme", doing: "Adjusting the screen",
    description: "Set the screen to day (light), night (dark), or auto (follows the clock).",
    input: z.object({ theme: z.enum(["auto", "day", "night"]) }),
    run: ({ theme }, _actor, home) => { home.update(draft => { draft.theme = theme; }); return `Theme is ${theme}.`; },
  }),
  define({
    name: "control_devices", doing: "Changing devices",
    description: "Switch or adjust one or more devices. For a lock, on means locked. For the garage door, on means open. For blinds, on means open. value is brightness, target temperature or fan speed, between the device's min and max; a device without a max has none. Unlocking, opening the garage and turning off cameras wait for a person to approve on the panel.",
    input: z.object({ changes: z.array(z.object({ id: z.string(), on: z.boolean().optional(), value: z.number().optional() })).min(1).max(20) }),
    risk: ({ changes }, home) => deviceRisk(home, changes),
    run: ({ changes }, actor, home) => applyChanges(home, changes, actor),
  }),
  define({
    name: "run_routine", doing: "Running a routine",
    description: "Run a routine by id: morning, leaving, movie, night or secure (lock and close everything). get_home lists what each one does in this home.",
    input: z.object({ id: z.string() }),
    risk: (input, home) => deviceRisk(home, getRoutine(home, input.id).changes),
    run: async (input, actor, home) => { const r = getRoutine(home, input.id); if (!r.changes.length) throw new CommandError(`${r.name} has nothing to do: no matching devices in this home.`); await applyChanges(home, r.changes, actor); return `${r.name} is done.`; },
  }),
  define({
    name: "update_grocery", doing: "Updating the grocery list",
    description: "Add items to or remove items from the grocery list.",
    input: z.object({ add: z.array(z.string().min(1).max(60)).max(30).optional(), remove: z.array(z.string()).max(30).optional() }),
    run: ({ add = [], remove = [] }, actor, home) => {
      checkSpace(home.state.grocery.length + add.length - remove.length, 300, "grocery list");
      home.update(draft => {
        draft.grocery = draft.grocery.filter(x => !remove.some(r => same(r, x)));
        for (const item of add) if (!draft.grocery.some(x => same(x, item))) draft.grocery.push(item.trim());
        logActivity(draft, actor.name, add.length ? `Added ${add.join(", ")} to groceries` : `Removed ${remove.join(", ")} from groceries`);
      });
      return `Grocery list: ${home.state.grocery.join(", ") || "empty"}`;
    },
  }),
  define({
    name: "update_food", doing: "Updating the kitchen",
    description: "Record food in the fridge or pantry, or remove food that was used up. Saving a name that exists replaces it.",
    input: z.object({
      save: z.array(z.object({ name: z.string().max(60), location: z.enum(["Fridge", "Pantry"]), quantity: z.string().max(30), expiresOn: day, icon: z.string().max(8).describe("One emoji") })).max(30).optional(),
      remove: z.array(z.string()).max(30).optional().describe("Names"),
    }),
    run: ({ save = [], remove = [] }, actor, home) => {
      checkSpace(home.state.foods.length + save.length - remove.length, 600, "kitchen inventory");
      home.update(draft => {
        draft.foods = draft.foods.filter(f => ![...remove, ...save.map(s => s.name)].some(n => same(n, f.name)));
        draft.foods.unshift(...save.map(f => ({ ...f, id: id() })));
        logActivity(draft, actor.name, "Updated the kitchen inventory");
      });
      return "Kitchen updated.";
    },
  }),
  define({
    name: "save_event", doing: "Updating the calendar",
    description: "Add an event to the family calendar, or change one by passing its id.",
    input: z.object({
      id: z.string().optional(), title: z.string().max(80),
      start: z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/).describe("Local time, YYYY-MM-DDTHH:mm"),
      person: z.string().max(40).optional(), color: z.enum(["blue", "amber", "green", "purple"]).optional(),
    }),
    run: (e, actor, home) => {
      const existing = home.state.events.find(x => x.id === e.id);
      if (e.id && !existing) throw new CommandError(`There is no event "${e.id}".`);
      if (!existing) checkSpace(home.state.events.length + 1, 1500, "calendar");
      const event = { color: "blue" as const, ...existing, ...e, id: e.id ?? id() };
      home.update(draft => {
        draft.events = [...draft.events.filter(x => x.id !== event.id), event].sort((a, b) => a.start.localeCompare(b.start));
        logActivity(draft, actor.name, `Saved “${event.title}” to the calendar`);
      });
      return `Saved ${event.title} (${event.id}) at ${event.start}.`;
    },
  }),
  define({
    name: "remove_event", doing: "Updating the calendar",
    description: "Remove an event from the family calendar by id.",
    input: z.object({ id: z.string() }),
    run: (input, actor, home) => {
      const event = home.state.events.find(e => e.id === input.id);
      if (!event) throw new CommandError(`There is no event "${input.id}".`);
      home.update(draft => { draft.events = draft.events.filter(e => e.id !== input.id); logActivity(draft, actor.name, `Removed “${event.title}” from the calendar`); });
      return `Removed ${event.title}.`;
    },
  }),
  define({
    name: "save_goal", doing: "Updating goals",
    description: "Add a goal, or update one by passing its id. Set remove to delete it.",
    input: z.object({ id: z.string().optional(), title: z.string().max(40), current: z.number().min(0), target: z.number().positive(), unit: z.string().max(14).optional(), remove: z.boolean().optional() }),
    run: ({ remove, ...goal }, actor, home) => {
      if (goal.id && !home.state.goals.some(x => x.id === goal.id)) throw new CommandError(`There is no goal "${goal.id}".`);
      if (!goal.id) checkSpace(home.state.goals.length + 1, 50, "goals list");
      const saved = { ...goal, id: goal.id ?? id() };
      home.update(draft => {
        const index = draft.goals.findIndex(x => x.id === saved.id);
        if (remove) draft.goals = draft.goals.filter(x => x.id !== saved.id);
        else if (index >= 0) draft.goals[index] = saved;
        else draft.goals.push(saved);
        logActivity(draft, actor.name, `${remove ? "Removed" : "Updated"} the goal “${goal.title}”`);
      });
      return remove ? "Goal removed." : `Saved goal ${saved.id}.`;
    },
  }),
  define({
    name: "set_preferences", doing: "Remembering that",
    description: "Save lasting preferences. food replaces the whole list of dietary needs and tastes, which meal ideas must respect.",
    input: z.object({
      food: z.array(z.string().min(1).max(30)).max(20).optional(),
      notifications: z.object({ deliveries: z.boolean(), energy: z.boolean(), security: z.boolean(), calendar: z.boolean() }).partial().optional(),
      dismiss: z.number().int().optional().describe("Id of a delivery notice to clear"),
    }),
    run: ({ food, notifications, dismiss }, _actor, home) => {
      home.update(({ preferences: p }) => {
        if (food) p.food = [...new Set(food)];
        Object.assign(p.notifications, notifications);
        if (dismiss !== undefined) p.dismissed = [...new Set([...p.dismissed, dismiss])].slice(-100);
      });
      return "Saved.";
    },
  }),
  define({
    name: "say", doing: "Speaking",
    description: "Show a short message to the household next to the orb.",
    input: z.object({ message: z.string().min(1).max(280) }),
    run: ({ message }, _actor, home) => { home.update(draft => { draft.agent.message = message; draft.agent.at = Date.now(); }); return "Shown."; },
  }),
];

export const listCommands = () => commands;

export async function execute(home: Home, name: string, input: unknown, actor: Actor, approved = false): Promise<CommandResult> {
  const command = commands.find(c => c.name === name);
  if (!command) return { ok: false, message: `There is no command "${name}".` };
  const parsed = command.input.safeParse(input ?? {});
  if (!parsed.success) return { ok: false, message: z.prettifyError(parsed.error) };
  try {
    const summary = actor.kind !== "tap" && !approved ? command.risk?.(parsed.data as never, home) : null;
    if (summary) {
      home.update(draft => {
        draft.approvals = [
          ...draft.approvals.filter(a => a.summary !== summary),
          { id: crypto.randomUUID(), command: name, input: parsed.data, summary, requestedBy: actor.name, at: Date.now() },
        ].slice(-5);
      });
      return { ok: true, pending: true, message: `Not done yet. "${summary}" is waiting for someone to approve it on the panel.` };
    }
    return { ok: true, message: await command.run(parsed.data as never, actor, home) };
  } catch (error) {
    if (error instanceof CommandError) return { ok: false, message: error.message };
    console.error(`[pigeon] ${name} failed`, error);
    return { ok: false, message: "Something went wrong running that." };
  }
}

const APPROVAL_MINUTES = 10;

export async function resolveApproval(home: Home, approvalId: string, approve: boolean): Promise<CommandResult> {
  const approval = home.state.approvals.find(a => a.id === approvalId);
  if (!approval) return { ok: false, message: "That request is no longer waiting." };
  home.update(draft => {
    draft.approvals = draft.approvals.filter(a => a.id !== approvalId);
    if (!approve) logActivity(draft, "Panel", `Declined: ${approval.summary}`);
  });
  if (!approve) return { ok: true, message: "Declined." };
  if (Date.now() - approval.at > APPROVAL_MINUTES * 60_000) return { ok: false, message: "That request expired. Ask again if you still want it." };
  return execute(home, approval.command, approval.input, { kind: "agent", name: approval.requestedBy }, true);
}

export const countTap = (home: Home, label: string) => home.update(draft => {
  if (label in draft.usage || Object.keys(draft.usage).length < 200) draft.usage[label] = (draft.usage[label] ?? 0) + 1;
});

