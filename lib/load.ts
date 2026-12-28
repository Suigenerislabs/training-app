// How much someone is carrying: a six-week average (fitness) against a seven-day one (fatigue).
import { gap, monday, plus } from "./days.ts";
import type { Activity, Morning } from "./types.ts";

const FEEL: Record<Activity["type"], number> = { run: 0.8, ride: 0.7, swim: 0.7, strength: 0.6, other: 0.55 };
/** An hour at threshold is 100. Without a heart rate, the kind of session decides. */
export const effort = (a: Pick<Activity, "type" | "mins" | "hr">, lthr: number | null) => { const part = a.hr && lthr ? Math.min(1.15, a.hr / lthr) : FEEL[a.type]; return (a.mins / 60) * part * part * 100; };
export function lines(acts: Activity[], lthr: number | null, today: string, days = 84) {
  const start = plus(today, -days - 84), by = new Map<string, number>();
  for (const a of acts) by.set(a.day, (by.get(a.day) ?? 0) + effort(a, lthr));
  let fit = 0, tired = 0; const out: { day: string; fit: number; tired: number }[] = [];
  for (let i = 0; i <= gap(start, today); i++) { const day = plus(start, i), x = by.get(day) ?? 0; fit += (x - fit) / 42; tired += (x - tired) / 7; if (i >= 84) out.push({ day, fit, tired }); }
  return out;
}
export function weeks(acts: Activity[], today: string, n = 6) {
  const first = plus(monday(today), -7 * (n - 1));
  return Array.from({ length: n }, (_, i) => { const start = plus(first, i * 7), end = plus(start, 6), runs = acts.filter((a) => a.type === "run" && a.day >= start && a.day <= end); return { start, km: runs.reduce((s, a) => s + a.km, 0), long: Math.max(0, ...runs.map((a) => a.km)), n: runs.length }; });
}
const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
/** Three signs, each against this person's own last four weeks. Two or more off is worth a softer day. */
export function signs(m: Morning[], today: string) {
  const now = m.find((x) => x.day === today), past = m.filter((x) => x.day < today && gap(x.day, today) <= 28), rest = mean(past.flatMap((x) => x.rest ?? [])), hrv = mean(past.flatMap((x) => x.hrv ?? []));
  const up = now?.rest && rest && past.length >= 7 ? Math.round(now.rest - rest) : null, low = now?.hrvOk === false || (now?.hrvOk == null && !!now?.hrv && !!hrv && past.length >= 7 && now.hrv < hrv * 0.85);
  const off = [now?.sleep != null && now.sleep < 360, low, up !== null && up >= 5].filter(Boolean).length;
  return { now: now ?? null, up, low, off };
}
/** Weekly running, for setup: the last six full weeks, the biggest, and the longest run in that time. */
export function base(acts: Activity[], today: string) {
  const w = weeks(acts, plus(monday(today), -1), 6), from = w[0].start, r1 = (n: number) => Math.round(n * 10) / 10;
  return { weekly: r1(w.reduce((a, x) => a + x.km, 0) / 6), best: r1(Math.max(...w.map((x) => x.km))), longest: r1(Math.max(0, ...acts.filter((a) => a.type === "run" && a.day >= from).map((a) => a.km))), runs: Math.round(w.reduce((a, x) => a + x.n, 0) / 6) };
}
/** The run in the last four months that says most about a marathon, at a race-like distance. */
export function bestRace(acts: Activity[], today: string) {
  const near = [[4.95, 5.3], [9.9, 10.6], [14.8, 15.6], [20.9, 21.7], [41.9, 43.2]];
  const c = acts.filter((a) => a.type === "run" && gap(a.day, today) <= 120 && near.some(([x, y]) => a.km >= x && a.km <= y)).map((a) => ({ km: near.findIndex(([x, y]) => a.km >= x && a.km <= y), a }));
  const best = c.map(({ km, a }) => ({ km: [5, 10, 15, 21.1, 42.2][km], mins: Math.round(a.mins * 100) / 100, day: a.day, name: a.name })).sort((x, y) => x.mins * (42.2 / x.km) ** 1.06 - y.mins * (42.2 / y.km) ** 1.06)[0];
  return best ?? null;
}
