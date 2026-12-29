// The gym log: what to do today, what was lifted last time, and the sets logged so far. The app and the widget both read it from here.
import { FIGURES, shows, type FigureKey } from "./figures.ts";
import { is, type Data, type Lift, type Thing } from "./types.ts";
import { WORK } from "./words.ts";

export type LiftThing = Extract<Thing, { kind: "lift" }>;
/** Yesterday's news: the sets of the last day this exercise was done. */
export type Past = { day: string; sets: Lift[] };
export type Move = { name: string; figure: FigureKey | null; today: LiftThing[]; last: Past | null; next: Pick<Lift, "kg" | "n"> };   // `next` is what the next set starts from
export type Row = {
  name: string; dose: string; extra: boolean;   // `dose` is how the plan says it: "3 × 8 a side"
  sets: number; n: number; secs: boolean;       // the same as numbers. An added exercise has no target, so `sets` is 0
  side: boolean; weight: boolean;               // counted for each side, and whether a weight makes sense
  moves: Move[]; pick: number;                  // one, or two to choose from, and which one to show
  done: number;                                 // sets logged on the day, whichever was chosen
};
const BARE: FigureKey[] = ["breathe", "slide", "dog", "plank", "hip", "ankle"];
export const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const byName = (name: string) => (Object.keys(FIGURES) as FigureKey[]).find((k) => same(FIGURES[k].name, name)) ?? null;
/** "3 × 30 to 45 seconds" as three sets of 30. */
export function target(dose: string): { sets: number; n: number; secs: boolean } {
  const many = dose.match(/^(\d+) × (\d+)/), one = +(dose.match(/^\d+/)?.[0] ?? 1), secs = /second|minute/.test(dose);
  return many ? { sets: +many[1], n: +many[2], secs } : { sets: 1, n: /minute/.test(dose) ? one * 60 : one, secs };
}
const mine = (d: Pick<Data, "things" | "me">) => d.things.filter(is("lift")).filter((t) => t.who === d.me).sort((a, b) => a.day.localeCompare(b.day) || a.data.at - b.data.at || a.id.localeCompare(b.id));

/** The day's exercises in order, then anything added. `added` names what was picked but has no set yet. */
export function gym(d: Pick<Data, "things" | "me"> & { mine: Pick<Data["mine"], "gentle"> }, day: string, added: { name: string; secs: boolean }[] = []): Row[] {
  const all = mine(d), move = (name: string, figure: FigureKey | null, n: number): Move => {
    const its = all.filter((t) => same(t.data.name, name)), today = its.filter((t) => t.day === day), before = its.filter((t) => t.day < day), on = before.at(-1)?.day, sets = before.filter((t) => t.day === on).map((t) => t.data), from = today.at(-1)?.data ?? sets[0];
    return { name, figure, today, last: on ? { day: on, sets } : null, next: { kg: from?.kg ?? 0, n: from?.n ?? n } };
  };
  const rows = WORK[d.mine.gentle ? "gentle" : "strength"].items.map(([name, dose]): Row => {
    const t = target(dose), keys = shows(name, dose), moves = keys.length > 1 ? keys.map((k) => move(FIGURES[k].name, k, t.n)) : [move(name, keys[0] ?? null, t.n)];
    const used = (m: Move) => (m.today.length ? "9" : m.last?.day ?? ""), pick = moves.reduce((a, m, i) => (used(m) > used(moves[a]) ? i : a), 0);
    return { name, dose, extra: false, ...t, side: /side|each leg/.test(dose), weight: !keys.some((k) => BARE.includes(k)), moves, pick, done: moves.reduce((a, m) => a + m.today.length, 0) };
  });
  const has = (name: string) => rows.some((r) => r.moves.some((m) => same(m.name, name)));
  for (const x of [...all.filter((t) => t.day === day).map((t) => t.data), ...added]) if (!has(x.name)) {
    const m = move(x.name, byName(x.name), x.secs ? 30 : 10);
    rows.push({ name: x.name, dose: "", extra: true, sets: 0, n: m.next.n, secs: x.secs, side: false, weight: true, moves: [m], pick: 0, done: m.today.length });
  }
  return rows;
}
export const full = (r: Row) => r.done >= Math.max(1, r.sets);
const kgs = (kg: number) => String(Math.round(kg * 100) / 100);
/** "40 kg × 8, 8, 6", or "8, 8 reps" without a weight. */
export function setsText(sets: Lift[]): string {
  const groups: { kg: number; secs: boolean; n: number[] }[] = [];
  for (const s of sets) { const g = groups.at(-1); if (g && g.kg === s.kg && g.secs === s.secs) g.n.push(s.n); else groups.push({ kg: s.kg, secs: s.secs, n: [s.n] }); }
  return groups.map((g) => `${g.kg ? `${kgs(g.kg)} kg × ` : ""}${g.n.join(", ")}${g.secs ? " seconds" : g.kg ? "" : g.n.length === 1 && g.n[0] === 1 ? " rep" : " reps"}`).join(", then ");
}
/** What someone typed, as a number that may be saved. South African phones type a comma. */
export function typed(s: string, most: number, whole: boolean): number | null {
  const t = s.trim().replace(",", "."); if (!/^\d*\.?\d*$/.test(t) || (t !== "" && !/\d/.test(t))) return null;
  const n = whole ? Math.round(+t) : Math.round(+t * 100) / 100; return n <= most ? n : null;
}
/** Plates go up in 2.5, light dumbbells in 1. */
export const heavier = (kg: number) => Math.min(500, kg < 10 ? kg + 1 : kg + 2.5), lighter = (kg: number) => Math.max(0, kg <= 10 ? kg - 1 : Math.max(10, kg - 2.5));
const COMMON = ["Bench press", "Shoulder press", "Lat pulldown", "Leg press", "Leg curl", "Leg extension", "Hip thrust", "Bicep curl"];
/** What to offer under "Add an exercise": their own first. No list of lifts for someone coming back gently. */
export function offers(d: Pick<Data, "things" | "me"> & { mine: Pick<Data["mine"], "gentle"> }, day: string, rows: Row[]): { name: string; secs: boolean }[] {
  const out: { name: string; secs: boolean }[] = [], add = (x: { name: string; secs: boolean }) => { if (!out.some((o) => same(o.name, x.name)) && !rows.some((r) => r.moves.some((m) => same(m.name, x.name)))) out.push({ name: x.name, secs: x.secs }); };
  for (const t of mine(d).reverse()) if (t.day <= day && out.length < 8) add(t.data);
  if (!d.mine.gentle) for (const name of COMMON) add({ name, secs: false });
  return out.slice(0, 12);
}
