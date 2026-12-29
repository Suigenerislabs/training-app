// Changing a saved meal: what gets added to it, and what is sent when it is saved.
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
/** Meals logged on a day straight from this usual, and not changed since. */
export const loggedFrom = (u: U, things: Thing[], day: string): F[] => things.filter((t): t is F => t.kind === "food" && t.who === u.who && t.day === day && t.data.name === u.data.name && KEYS.every((k) => t.data[k] === u.data[k]));
/** Saves the usual and any logged meals that should follow it. `undo` puts all of them back. */
export function change(u: U, to: Usual, also: F[]): { ops: Op[]; undo: Op[] } {
  const data: Usual = { name: to.name.trim().slice(0, 120) || u.data.name, ...each((k) => fit(to[k], k)) }, { name, kcal, p, c, f } = u.data, old: Usual = { name, kcal, p, c, f };
  const put = (x: Usual): Op[] => [{ t: "put", kind: "usual", id: u.id, data: x }, ...also.map((t): Op => ({ t: "put", kind: "food", id: t.id, data: x }))];
  return { ops: put(data), undo: put(old) };
}
