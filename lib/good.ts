// The three things of a day, and what good days earn.
import { clock, gap, minutes, plus } from "./days.ts";
import { title } from "./paces.ts";
import { is, type Data, type Morning, type Profile, type Thing } from "./types.ts";

export type Three = { key: "train" | "care" | "bed" | "feel"; title: string; sub: string; on: boolean; auto: boolean };
type Slice = Pick<Data, "things" | "mornings">;
export const plannedOn = (things: Thing[], who: string, day: string) => things.filter(is("session")).filter((t) => t.who === who && t.day === day && !t.data.skip).sort((a, b) => (a.data.time ?? "").localeCompare(b.data.time ?? ""));

/** Lights out seven and a quarter hours before the alarm, within reason. */
export function bedtime(things: Thing[], who: string, day: string): string {
  const first = plannedOn(things, who, plus(day, 1)).find((s) => s.data.time)?.data.time;
  return first ? clock(Math.min(22.5 * 60, Math.max(21 * 60, minutes(first) - 30 - 435 + 1440))) : "22:00";
}
const after = (t: string) => { const m = minutes(t); return m < 720 ? m + 1440 : m; };
const slept = (m: Morning | undefined, by: string) => !!m?.bed && after(m.bed) <= after(by) + 20;

export function three(d: Slice, who: string, p: Pick<Profile, "gentle">, day: string): Three[] {
  const s = plannedOn(d.things, who, day), ticks = d.things.filter(is("tick")).filter((t) => t.who === who && t.day === day), feel = d.things.filter(is("feel")).find((t) => t.who === who && t.day === day && t.data.run);
  const done = s.filter((x) => x.data.done), by = bedtime(d.things, who, day), care = ticks.some((t) => t.data.what === "care"), auto = slept(d.mornings.find((m) => m.who === who && m.day === plus(day, 1)), by), ran = s.some((x) => x.data.kind !== "strength" && x.data.km > 0);
  const watch = done.length > 0 && done.every((x) => x.data.did);
  const train: Three = s.length ? { key: "train", title: s.map((x) => title(x.data)).join(" and "), sub: done.length === s.length ? (watch ? "Ticked by your watch" : "Ticked by you") : "Ticks itself when your watch syncs", on: done.length === s.length, auto: watch } : { key: "train", title: "No training today", sub: "Rest is part of the plan", on: true, auto: true };
  const look: Three = { key: "care", title: p.gentle ? "Core and hips, 12 minutes" : "10 minutes for calves and hips", sub: care ? "Ticked by you" : "You tick this one", on: care, auto: false };
  const last: Three = p.gentle && ran ? { key: "feel", title: "After the run: how did it feel?", sub: feel ? "Noted" : "One tap. Only you see the answer.", on: !!feel, auto: false }
    : { key: "bed", title: `In bed by ${by}`, sub: auto ? "Ticked by your watch" : ticks.some((t) => t.data.what === "bed") ? "Ticked by you" : "Ticks itself from your sleep, or tap it tonight", on: auto || ticks.some((t) => t.data.what === "bed"), auto };
  return [train, look, last];
}

/** Two of the three, training included, make a good day. Seven earn a rest pass, and a pass covers a missed day by itself. */
export function passes(d: Slice, who: string, p: Pick<Profile, "gentle">, from: string, today: string) {
  let good = 0, kept = 0, toward = 0, run = 0; const used: string[] = [], earned: string[] = [];
  for (let i = 0; i <= Math.min(400, gap(from, today)); i++) {
    const day = plus(from, i), t = three(d, who, p, day), ok = t[0].on && t.filter((x) => x.on).length >= 2;
    if (ok) { good++; run++; if (++toward === 7) { toward = 0; kept++; earned.push(day); } }
    else if (day < today && !t[0].on) { if (kept) { kept--; used.push(day); } else run = 0; }
  }
  return { good, kept, toGo: 7 - toward, run, used, earned };
}
