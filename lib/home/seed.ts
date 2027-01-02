import { calendarEvents, initialDevices, inventory, meals } from "@/lib/sample-data";
import { addDays, dayKey, mondayOf } from "./dates";
import type { Connection, HomeState, Layout } from "./schema";
import type { Device } from "@/lib/sample-data";

export const defaultLayout: Layout = {
  slides: [
    { title: "The bedroom window is open", detail: "Its sensor last reported it open.", icon: "home", accent: "coral", action: { kind: "open", page: "Devices" } },
    { title: "Some food needs using up", detail: "See what you can cook with it.", icon: "kitchen", accent: "mint", action: { kind: "ask", prompt: "What can I cook with the food that expires soon?" } },
    { title: "This screen can rearrange itself", detail: "Ask Pigeon to change any widget, slide or button.", icon: "spark", accent: "violet", action: { kind: "ask", prompt: "Refresh my home screen for this time of day." } },
  ],
  ring: [
    { label: "Movie night", icon: "film", action: { kind: "command", command: "run_routine", input: { id: "movie" } } },
    { label: "Dinner", icon: "kitchen", action: { kind: "ask", prompt: "What should we cook tonight with what we have?" } },
    { label: "Lock up", icon: "lock", action: { kind: "command", command: "run_routine", input: { id: "secure" } } },
    { label: "Leaving", icon: "leave", action: { kind: "command", command: "run_routine", input: { id: "leaving" } } },
    { label: "Good night", icon: "moon", action: { kind: "command", command: "run_routine", input: { id: "night" } } },
    { label: "Morning", icon: "sun", action: { kind: "command", command: "run_routine", input: { id: "morning" } } },
  ],
  widgets: {
    left: {
      title: "For you", icon: "heart", accent: "coral", source: "Sample data",
      blocks: [
        { type: "list", heading: "Cook from the fridge", items: meals.map(m => ({ title: m.name, detail: `${m.time}, missing ${m.missing.join(" and ").toLowerCase()}`, icon: "kitchen" as const, action: { kind: "ask" as const, prompt: `How do I make ${m.name.toLowerCase()} with what we have?` } })) },
        { type: "stats", heading: "Health", items: [{ label: "Sleep", value: "7.2", unit: "h" }, { label: "Resting heart", value: "61", unit: "bpm" }] },
        { type: "bars", heading: "Steps this week", points: [{ label: "Mon", value: 6200 }, { label: "Tue", value: 8900 }, { label: "Wed", value: 7400 }, { label: "Thu", value: 5100 }] },
        { type: "list", heading: "News you follow", items: [{ title: "Choose topics to follow", icon: "news", action: { kind: "ask", prompt: "I want to follow some news topics on the home screen. Ask me which ones." } }] },
      ],
    },
    upper: { title: "Controls", icon: "light", accent: "mint", blocks: [{ type: "devices", ids: ["living-main", "kitchen-lights", "living-thermostat", "front-lock"] }] },
    bottom1: { title: "Use soon", icon: "leaf", accent: "mint", blocks: [{ type: "live", source: "expiring_food", limit: 5 }] },
    bottom2: { title: "Coming up", icon: "calendar", accent: "violet", blocks: [{ type: "live", source: "events", limit: 4 }] },
    bottom3: { title: "Groceries", icon: "bag", accent: "coral", blocks: [{ type: "live", source: "grocery", limit: 8 }] },
    right: {
      title: "Your home", icon: "link", accent: "blue",
      blocks: [
        { type: "live", heading: "Connected", source: "connected" },
        { type: "live", heading: "Suggested to connect", source: "suggested" },
        { type: "live", heading: "Goals", source: "goals" },
      ],
    },
  },
};

const LIMITS: Partial<Record<Device["type"], [number, number]>> = { light: [1, 100], thermostat: [50, 85], fan: [1, 3] };

export const demoDevices = (): Device[] => initialDevices.map(d => {
  const limits = d.value === undefined ? undefined : LIMITS[d.type];
  return { ...d, ...(limits && { min: limits[0], max: limits[1] }) };
});

export const demoConnection: Connection = { id: "demo", name: "Demo home", kind: "20 simulated devices", status: "demo" };
export const suggestedHomeAssistant: Connection = { id: "home-assistant", name: "Home Assistant", kind: "Lights, locks, sensors", status: "suggested" };

export function seedHome(now = new Date()): HomeState {
  const monday = mondayOf(now);
  return {
    rev: 1,
    layout: structuredClone(defaultLayout),
    changedAt: {},
    canUndo: false,
    theme: "auto",
    devices: demoDevices(),
    foods: inventory.map(({ expiresInDays, ...f }) => ({ ...f, expiresOn: dayKey(addDays(now, expiresInDays)) })),
    grocery: ["Milk", "Sourdough bread", "Olive oil", "Limes", "Fresh basil", "Cilantro"],
    // This week and next, so there is always something coming up.
    events: [0, 7].flatMap(week => calendarEvents.map((e, i) => ({
      id: `e${week + i}-${week}`, title: e.title, person: e.person, color: e.color, start: `${dayKey(addDays(monday, e.dayOffset + week))}T${e.time}`,
    }))),
    goals: [
      { id: "walk", title: "Family walks", current: 3, target: 5, unit: "this week" },
      { id: "waste", title: "Meals from leftovers", current: 2, target: 3, unit: "this week" },
      { id: "save", title: "Vacation fund", current: 1450, target: 2000, unit: "dollars" },
    ],
    connections: [
      demoConnection,
      suggestedHomeAssistant,
      { id: "apple-health", name: "Apple Health", kind: "Sleep, steps, heart", status: "suggested" },
      { id: "google-calendar", name: "Google Calendar", kind: "Family events", status: "suggested" },
    ],
    preferences: { food: [], notifications: { deliveries: true, energy: true, security: true, calendar: true }, dismissed: [] },
    usage: {},
    agent: { status: "idle", message: "Hi, I’m Pigeon. Tell me what you need, or tap a button around me.", at: 0 },
    approvals: [],
    activity: [],
  };
}
