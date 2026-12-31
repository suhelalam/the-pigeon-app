import type { Device } from "@/lib/sample-data";

export type Routine = {
  id: string; name: string; icon: string; description: string; color: string;
  steps: string[];
  changes: { id: string; on?: boolean; value?: number }[];
};

const count = (n: number, one: string) => (n === 1 ? `the ${one}` : `${n} ${one}s`);

/** Routines are worked out from whatever devices the home has, so they fit any house. */
export function getRoutines(all: Device[]): Routine[] {
  const devices = all.filter(d => !d.readOnly && !d.unavailable);
  const lights = devices.filter(d => d.type === "light");
  const locks = devices.filter(d => d.type === "lock");
  const garages = devices.filter(d => d.type === "garage");
  const kitchen = lights.filter(d => /kitchen/i.test(d.room));
  const isLiving = (d: Device) => /living|family|lounge|den\b|tv|media/i.test(d.room);
  const living = lights.filter(isLiving);
  const tvs = devices.filter(d => d.type === "tv" && isLiving(d));

  type Part = [step: string, changes: Routine["changes"]];
  const part = (list: Device[], step: string, change: (d: Device) => { on: boolean; value?: number }): Part[] =>
    list.length ? [[step, list.map(d => ({ id: d.id, ...change(d) }))]] : [];
  const dim = (value: number) => (d: Device) => ({ on: true, ...(d.max !== undefined && { value }) });

  const lightsOff = part(lights, `Turn off ${count(lights.length, "light")}`, () => ({ on: false }));
  const lock = part(locks, `Lock ${count(locks.length, "door")}`, () => ({ on: true }));
  const close = part(garages, `Close ${count(garages.length, "garage door")}`, () => ({ on: false }));

  const make = (id: string, name: string, icon: string, description: string, color: string, parts: Part[]): Routine =>
    ({ id, name, icon, description, color, steps: parts.map(p => p[0]), changes: parts.flatMap(p => p[1]) });

  return [
    make("morning", "Good Morning", "sun", "Start the house gently", "#e5ad63", part(kitchen, "Turn on the kitchen lights", dim(80))),
    make("leaving", "Leaving Home", "leave", "Secure and save energy", "#86a992", [...lightsOff, ...lock, ...close]),
    make("movie", "Movie Night", "film", "Settle in for a cozy film", "#8f8bb4", [...part(living, "Dim the living room lights to 15%", dim(15)), ...part(tvs, "Turn on the TV", () => ({ on: true })), ...lock]),
    make("night", "Good Night", "moon", "Close down for the night", "#7584a3", [...lightsOff, ...lock, ...close]),
    make("secure", "Lock Up", "lock", "Lock and close everything", "#5f86b3", [...lock, ...close]),
  ];
}
