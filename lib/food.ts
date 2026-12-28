// Daily targets that move with training. Rules of thumb, not medical advice.
import { gap } from "./days.ts";
import type { Profile, Session } from "./types.ts";

export type Targets = { kcal: number | null; train: number; p: number | null; c: number | null; f: number | null; water: number; extra: number; easing: boolean };
const r = (n: number, to: number) => Math.round(n / to) * to;
export const burn = (s: Pick<Session, "kind" | "km" | "mins">, kg: number) => (s.km ? kg * s.km : kg * (s.mins / 60) * ({ ride: 7, swim: 7, strength: 4, other: 4 }[s.kind as string] ?? 6));

export function targets(p: Pick<Profile, "body" | "food" | "goal" | "gentle">, today: Pick<Session, "kind" | "km" | "mins">[], tomorrow: Pick<Session, "kind" | "km" | "mins">[], day: string): Targets {
  const { kg, cm, born, sex } = p.body, w = kg ?? 65, hours = today.reduce((a, s) => a + s.mins, 0) / 60, extra = r(hours * 600, 100), water = r(w * 30, 100) + extra + (p.food.nursing ? 700 : 0);
  if (!kg || !cm || !born || !sex) return { kcal: null, train: 0, p: kg ? r(kg * 1.6, 5) : null, c: null, f: null, water, extra, easing: false };
  const rest = 10 * kg + 6.25 * cm - 5 * (+day.slice(0, 4) - born) + (sex === "m" ? 5 : -161), train = r(today.reduce((a, s) => a + burn(s, kg), 0), 50), left = gap(day, p.goal.day);
  // Never less food in the last eight weeks, after a baby, or when coming back gently.
  const easing = p.food.aim === "lose" && !p.food.nursing && !p.gentle && !(left >= 0 && left <= 56) && hours < 1.5;
  const kcal = Math.max(r(rest * 1.45 + train + (p.food.nursing ? 450 : 0) - (easing ? 300 : 0), 50), r(rest * 1.2, 50));
  const big = [...today, ...tomorrow].some((s) => s.mins >= 90), protein = r(kg * 1.7, 5), carbs = r(Math.min(kg * (big ? 7 : hours > 0 ? 5 : 4), (kcal * (big ? 0.62 : 0.55)) / 4), 5);
  return { kcal, train, p: protein, c: carbs, f: Math.max(r(kg * 0.8, 5), r((kcal - protein * 4 - carbs * 4) / 9, 5)), water, extra, easing };
}
/** EAN and UPC codes end in a digit that checks the rest. */
export function goodCode(s: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(s)) return false;
  const d = [...s].map(Number), check = d.pop()!;
  return (10 - (d.reverse().reduce((a, n, i) => a + n * (i % 2 ? 1 : 3), 0) % 10)) % 10 === check;
}
