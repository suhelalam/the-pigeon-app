import { z } from "zod";
import type { Device } from "@/lib/sample-data";

/**
 * The vocabulary of the home screen. A widget is data, never code: an agent
 * composes one from these blocks and the panel knows how to draw every block.
 */

export const ICONS = [
  "home", "devices", "kitchen", "calendar", "routine", "settings", "bell", "cloud", "spark", "light", "lock", "garage",
  "temp", "check", "energy", "user", "cart", "search", "sun", "moon", "film", "leave", "leaf", "heart", "news", "link",
  "target", "bag", "camera", "fan",
] as const;

export const SLOTS = ["left", "upper", "bottom1", "bottom2", "bottom3", "right"] as const;
export type Slot = (typeof SLOTS)[number];

const icon = z.enum(ICONS);
const tone = z.enum(["neutral", "good", "warn", "alert"]);
const accent = z.enum(["mint", "coral", "violet", "blue"]);

export const actionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("command"),
    command: z.string().describe("Name of any home command, e.g. run_routine"),
    input: z.record(z.string(), z.unknown()).describe("Input for that command"),
  }),
  z.object({ kind: z.literal("ask"), prompt: z.string().max(300).describe("Sent to the assistant as if the person said it") }),
  z.object({ kind: z.literal("open"), page: z.enum(["Devices", "Kitchen", "Calendar", "Routines", "Settings"]) }),
]).describe("What happens on tap");

const heading = z.string().max(40).optional().describe("Small heading above the block");

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), heading, text: z.string().max(600), size: z.enum(["body", "lead"]).optional() }),
  z.object({
    type: z.literal("list"), heading,
    items: z.array(z.object({
      title: z.string().max(90), detail: z.string().max(140).optional(), icon: icon.optional(),
      badge: z.string().max(18).optional(), tone: tone.optional(), action: actionSchema.optional(),
    })).min(1).max(12),
  }),
  z.object({
    type: z.literal("stats"), heading,
    items: z.array(z.object({ label: z.string().max(24), value: z.string().max(12), unit: z.string().max(8).optional(), note: z.string().max(30).optional() })).min(1).max(6),
  }),
  z.object({
    type: z.literal("progress"), heading,
    items: z.array(z.object({ label: z.string().max(40), value: z.number().min(0), max: z.number().positive(), unit: z.string().max(12).optional() })).min(1).max(6),
  }),
  z.object({
    type: z.literal("bars"), heading, unit: z.string().max(12).optional(),
    points: z.array(z.object({ label: z.string().max(5), value: z.number().min(0) })).min(2).max(8),
  }),
  z.object({ type: z.literal("devices"), heading, ids: z.array(z.string()).min(1).max(8).describe("Device ids. Renders live controls") }),
  z.object({
    type: z.literal("live"), heading,
    source: z.enum(["events", "expiring_food", "grocery", "goals", "connected", "suggested", "activity"]).describe("Always shows current home data"),
    limit: z.number().int().min(1).max(12).optional(),
  }),
  z.object({
    type: z.literal("buttons"), heading,
    items: z.array(z.object({ label: z.string().max(24), icon: icon.optional(), action: actionSchema })).min(1).max(4),
  }),
]);

export const widgetSchema = z.object({
  title: z.string().max(28),
  icon,
  accent,
  source: z.string().max(60).optional().describe("Where the content came from, shown as a footnote"),
  blocks: z.array(blockSchema).min(1).max(5),
});

export const slideSchema = z.object({
  title: z.string().max(70), detail: z.string().max(120).optional(), icon, accent, action: actionSchema.optional(),
});

export const ringButtonSchema = z.object({ label: z.string().max(11), icon, action: actionSchema });

export type Action = z.infer<typeof actionSchema>;
export type Block = z.infer<typeof blockSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type Slide = z.infer<typeof slideSchema>;
export type RingButton = z.infer<typeof ringButtonSchema>;

export type Food = { id: string; name: string; location: "Fridge" | "Pantry"; quantity: string; expiresOn: string; low?: boolean; icon: string };
/** `start` is wall-clock time in the home, "YYYY-MM-DDTHH:mm". */
export type HomeEvent = { id: string; title: string; start: string; person?: string; color: "blue" | "amber" | "green" | "purple" };
export type Goal = { id: string; title: string; current: number; target: number; unit?: string };
export type Connection = { id: string; name: string; kind: string; status: "online" | "offline" | "demo" | "suggested" };
export type Approval = { id: string; command: string; input: unknown; summary: string; requestedBy: string; at: number };
export type Activity = { id: string; at: number; actor: string; text: string };

export type Layout = { widgets: Record<Slot, Widget>; slides: Slide[]; ring: RingButton[] };

export type HomeState = {
  rev: number;
  layout: Layout;
  /** When each slot last changed, so the panel can highlight it. */
  changedAt: Partial<Record<Slot, number>>;
  canUndo: boolean;
  theme: "auto" | "day" | "night";
  devices: Device[];
  foods: Food[];
  grocery: string[];
  events: HomeEvent[];
  goals: Goal[];
  connections: Connection[];
  preferences: { food: string[]; notifications: { deliveries: boolean; energy: boolean; security: boolean; calendar: boolean }; dismissed: number[] };
  /** Taps per button label, so an agent can keep the most used ones on the ring. */
  usage: Record<string, number>;
  agent: { status: "idle" | "working"; message: string; at: number };
  approvals: Approval[];
  activity: Activity[];
};
