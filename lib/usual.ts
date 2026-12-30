// Changing meals, saved or logged: parts, portions, and what is sent.
import type { Op, Thing, Usual } from "./types.ts";

export type Nums = Omit<Usual, "name">;
export type Item = { name: string; grams: number; drink: boolean } & Nums;
type U = Extract<Thing, { kind: "usual" }>;
type F = Extract<Thing, { kind: "food" }>;
/** The most lib/ops.ts lets through. Anything above it would be refused whole. */
const MOST: Nums = { kcal: 6000, p: 600, c: 1000, f: 600 }, KEYS = ["kcal", "p", "c", "f"] as const;
const each = (f: (k: keyof Nums) => number) => Object.fromEntries(KEYS.map((k) => [k, f(k)])) as Nums;
const fit = (x: number, k: keyof Nums) => (Number.isFinite(x) ? Math.round(Math.max(0, Math.min(MOST[k], x)) * 10) / 10 : 0);

/** What the parts come to. `q` is how much of each part, and oil the eye can't see adds 40. */
export function total(items: Item[], q: number[], oil: boolean): Nums {
  const sum = (k: keyof Nums) => items.reduce((a, x, i) => a + x[k] * q[i], 0);
  return { kcal: Math.round((sum("kcal") + (oil ? 40 : 0)) / 10) * 10, p: Math.round(sum("p")), c: Math.round(sum("c")), f: Math.round(sum("f") + (oil ? 4.5 : 0)) };
}
export const add = (a: Nums, b: Nums): Nums => each((k) => fit(a[k] + b[k], k));
/** How many portions a logged meal was. Meals from before portions were kept are one. */
export const portions = (t: F) => t.data.part || 1;
export const scale = (x: Nums, by: number): Nums => each((k) => Math.round(Math.max(0, Math.min(MOST[k], x[k] * by)) * 1000) / 1000);
const plain = ({ name, kcal, p, c, f }: Usual): Usual => ({ name, kcal, p, c, f });
/** One portion of what was logged. */
export const single = (t: F): Usual => ({ name: t.data.name, ...scale(t.data, 1 / portions(t)) });
/** 1.5 as 1½. */
export const frac = (n: number) => { const whole = Math.floor(n), rest = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[n - whole] ?? ""; return `${whole || !rest ? whole : ""}${rest}`; };
export const inPortions = (n: number) => `${frac(n)} portion${n > 1 ? "s" : ""}`;
/** Meals logged on a day straight from this usual, in any portion, and not changed since. */
export const loggedFrom = (u: U, things: Thing[], day: string): F[] => things.filter((t): t is F => { if (t.kind !== "food" || t.who !== u.who || t.day !== day || t.data.name !== u.data.name) return false; const x = scale(u.data, portions(t)); return KEYS.every((k) => t.data[k] === x[k]); });
const clean = (to: Usual, was: Usual): Usual => ({ name: to.name.trim().slice(0, 120) || was.name, ...each((k) => fit(to[k], k)) });
/** Saves the usual and any logged meals that should follow it, each in its own portion. `undo` puts all of them back. */
export function change(u: U, to: Usual, also: F[]): { ops: Op[]; undo: Op[] } {
  const put = (x: Usual): Op[] => [{ t: "put", kind: "usual", id: u.id, data: x }, ...also.map((t): Op => ({ t: "put", kind: "food", id: t.id, data: { name: x.name, ...scale(x, portions(t)) } }))];
  return { ops: put(clean(to, u.data)), undo: put(plain(u.data)) };
}
/** Changes one logged meal and nothing else. */
export const correct = (t: F, to: Usual): { ops: Op[]; undo: Op[] } => ({ ops: [{ t: "put", kind: "food", id: t.id, data: clean(to, t.data) }], undo: [{ t: "put", kind: "food", id: t.id, data: plain(t.data) }] });
/** Makes a logged meal bigger or smaller. */
export const resize = (t: F, part: number): { ops: Op[]; undo: Op[] } => ({ ops: [{ t: "put", kind: "food", id: t.id, data: { ...scale(single(t), part), part } }], undo: [{ t: "put", kind: "food", id: t.id, data: { ...plain(t.data), part: portions(t) } }] });
/** Puts the right food in the meal's name, when the wrong one was in it: "French toast with polony" and "Polony slices" to "bacon". */
export function rename(title: string, wrong: string, right: string): string {
  const low = title.toLowerCase(), found = [wrong, ...wrong.split(/\s+/).filter((w) => w.length > 3)].map((w) => w.toLowerCase()).find((w) => low.includes(w));
  if (!found) return title;
  const at = low.indexOf(found), out = title.slice(0, at) + right.toLowerCase() + title.slice(at + found.length);
  return (out.charAt(0).toUpperCase() + out.slice(1)).slice(0, 80);
}
