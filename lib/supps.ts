// Supplements: a tick a day, with nothing to count. And the nights that followed, set side by side without saying why.
import { plus } from "./days.ts";
import { is, type Data, type Op, type Thing } from "./types.ts";

export const COMMON = ["Magnesium", "Omega 3", "Electrolytes", "Creatine"], MOST = 8, SPAN = 90;
/** Nights needed on each side before any average is shown. */
export const ENOUGH = 10;
type Slice = Pick<Data, "things" | "me">;
type S = Extract<Thing, { kind: "supp" }>;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const mine = (d: Slice, name: string) => d.things.filter(is("supp")).filter((t) => t.who === d.me && same(t.data.name, name));
export const taken = (d: Slice, name: string, day: string): S[] => mine(d, name).filter((t) => t.day === day);
/** Ticks it, or takes the tick off. Two phones may both have ticked it, so every tick of that day goes. */
export function toggle(d: Slice, name: string, day: string, id: string): Op[] {
  const on = taken(d, name, day);
  return on.length ? on.map((t) => ({ t: "put", kind: "supp", id: t.id, gone: true })) : [{ t: "put", kind: "supp", id, day, data: { name } }];
}
/** The day's goal: everything on the list. Null for anyone who has no list, so that nobody gets a goal they can't reach. */
export function goal(d: Slice & { mine: Pick<Data["mine"], "supps"> }, day: string): { done: number; of: number; on: boolean } | null {
  const of = d.mine.supps.length, done = d.mine.supps.filter((n) => taken(d, n, day).length > 0).length;
  return of ? { done, of, on: done === of } : null;
}
/** The list with one more on it, or null when the name is empty, already there or one too many. */
export function withOne(list: string[], name: string): string[] | null {
  const n = name.trim().slice(0, 40);
  return n && list.length < MOST && !list.some((x) => same(x, n)) ? [...list, n] : null;
}

export type Measure = "sleep" | "score" | "hrv" | "rest";
/** `apart` is false when a gap this size turns up easily by chance. */
export type Side = { key: Measure; yes: number; no: number; apart: boolean };
export type Beside = { yes: number; no: number; sides: Side[] };
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const wobble = (n: number[]) => { const m = mean(n); return n.reduce((a, x) => a + (x - m) ** 2, 0) / (n.length - 1) / n.length; };
/** Nights after a day with it, against nights after a day without. Days before the first tick are left out, because nobody was keeping count. `yes` and `no` count nights with sleep. */
export function beside(d: Pick<Data, "things" | "me" | "mornings">, name: string, today: string): Beside {
  const days = new Set(mine(d, name).map((t) => t.day)), first = [...days].sort()[0], from = plus(today, -SPAN);
  // A morning's numbers belong to the day before it.
  const nights = first ? d.mornings.filter((m) => m.who === d.me && m.day <= today && plus(m.day, -1) >= first && plus(m.day, -1) >= from) : [];
  const split = (k: Measure) => { const yes: number[] = [], no: number[] = []; for (const m of nights) if (m[k] !== null) (days.has(plus(m.day, -1)) ? yes : no).push(m[k]); return { yes, no }; };
  const sides = (["sleep", "score", "hrv", "rest"] as const).flatMap((key): Side[] => {
    const { yes, no } = split(key); if (yes.length < ENOUGH || no.length < ENOUGH) return [];
    const by = Math.abs(mean(yes) - mean(no));
    return [{ key, yes: Math.round(mean(yes)), no: Math.round(mean(no)), apart: by >= 1 && by > 3 * Math.sqrt(wobble(yes) + wobble(no)) }];   // three times the wobble, as several pairs are looked at together
  });
  const s = split("sleep");
  return { yes: s.yes.length, no: s.no.length, sides };
}
