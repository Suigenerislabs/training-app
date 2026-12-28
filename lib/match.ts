// Joins what the watch recorded to what was planned.
import { plus } from "./days.ts";
import { isRun } from "./paces.ts";
import type { Activity, Did, Session, Thing } from "./types.ts";

const fits = (s: Session, a: Activity) => (isRun(s.kind) ? a.type === "run" : s.kind === a.type);
/** Which sessions get ticked, and with what. Two runs in a day count together. */
export function match(sessions: Thing<"session">[], acts: Activity[]): { id: string; day: string; done: string; did: Did }[] {
  const out: { id: string; day: string; done: string; did: Did }[] = [], used = new Set<string>(), groups = new Map<string, Activity[]>();
  for (const s of sessions) if (s.data.did) used.add(s.data.did.act);
  for (const a of acts) if (!used.has(a.id)) groups.set(`${a.day} ${a.type}`, [...(groups.get(`${a.day} ${a.type}`) ?? []), a]);
  const taken = new Set<string>();
  for (const g of [...groups.values()].sort((a, b) => a[0].day.localeCompare(b[0].day))) {
    const day = g[0].day, mins = g.reduce((n, a) => n + a.mins, 0), km = g.reduce((n, a) => n + a.km, 0), main = g.reduce((a, b) => (b.mins > a.mins ? b : a));
    const open = sessions.filter((s) => !s.data.did && !taken.has(s.id) && fits(s.data, main) && (!s.data.done || s.data.done === day)), enough = (s: Session) => mins >= Math.min(10, s.mins * 0.5);
    // Nothing planned that day: it counts as the one missed yesterday, or tomorrow's done early.
    const s = open.find((s) => s.day === day && enough(s.data)) ?? [plus(day, -1), plus(day, 1)].map((d) => open.find((s) => s.day === d && !s.data.done && !s.data.skip && s.data.kind !== "race" && mins >= s.data.mins * 0.6)).find(Boolean);
    if (!s) continue;
    taken.add(s.id);
    const beat = g.filter((a) => a.hr), hr = beat.length ? Math.round(beat.reduce((n, a) => n + a.hr! * a.mins, 0) / beat.reduce((n, a) => n + a.mins, 0)) : null;
    out.push({ id: s.id, day, done: day, did: { km: Math.round(km * 100) / 100, mins: Math.round(mins * 10) / 10, hr, act: main.id } });
  }
  return out;
}
