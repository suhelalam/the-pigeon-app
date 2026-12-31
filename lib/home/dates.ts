/** Dates here are wall-clock strings in the home's own time zone, so they format the same everywhere. */
const pad = (n: number) => String(n).padStart(2, "0");

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));

export const parseLocal = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  const [h, min] = (s.slice(11) || "00:00").split(":").map(Number);
  return new Date(y, m - 1, d, h, min);
};

export const daysUntil = (key: string, now: Date) => {
  const a = parseLocal(key), b = addDays(now, 0);
  return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
};

export const dayLabel = (key: string, now: Date) => {
  const n = daysUntil(key, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  const d = parseLocal(key);
  if (n > 1 && n < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", n > 300 ? { month: "short", year: "numeric" } : { month: "short", day: "numeric" });
};

export const timeLabel = (start: string) => parseLocal(start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export const foodStatus = (expiresOn: string, now: Date) => {
  const n = daysUntil(expiresOn, now);
  return n < 0 ? "expired" as const : n <= 2 ? "soon" as const : "fresh" as const;
};
