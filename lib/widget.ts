// The Home Screen widget: a key that opens one person's own day, to read and nothing else.
import { createHash, randomBytes } from "node:crypto";
import { moment } from "./clock.ts";
import { plus } from "./days.ts";
import { targets } from "./food.ts";
import { plannedOn, three } from "./good.ts";
import { beats, isRun, long, title, zoneOf } from "./paces.ts";
import type { Query } from "./store.ts";
import { is, type Data } from "./types.ts";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");
/** A new key takes the place of the old one. Only its hash is kept, so it can't be read back. */
export async function makeKey(q: Query, who: string): Promise<string> {
  const key = randomBytes(32).toString("base64url");
  await q("insert into widget_keys (who, hash) values ($1, $2) on conflict (who) do update set hash = excluded.hash, made_at = now()", [who, hash(key)]);
  return key;
}
export const dropKey = async (q: Query, who: string) => void (await q("delete from widget_keys where who = $1", [who]));
export const hasKey = async (q: Query, who: string) => (await q("select 1 from widget_keys where who = $1", [who])).rows.length > 0;
/** Whose key this is, as long as that person may still use the app. */
export async function whose(q: Query, key: string, names: string[]): Promise<string | null> {
  if (!/^[\w-]{43}$/.test(key)) return null;
  const who = (await q("select who from widget_keys where hash = $1", [hash(key)])).rows[0]?.who as string | undefined;
  return who && names.includes(who) ? who : null;
}

export type Meter = { l: string; v: string; part: number | null };
/** All that the widget is told. `until` is when this day ends: after that it is never shown. */
export type Card = { until: number; title: string; lines: string[]; next: string; three: { l: string; on: boolean }[]; meters: Meter[] };
const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " "), litres = (ml: number) => String(Math.round(ml / 10) / 100);

export function card(d: Data, today: string): Card {
  const p = d.mine, until = moment(plus(today, 1), "00:00"), plain = { until, lines: [], next: "", three: [], meters: [] };
  if (!p.ready) return { ...plain, title: "Almost there", lines: ["Finish the setup in the app"] };
  const all = plannedOn(d.things, d.me, today), soon = plannedOn(d.things, d.me, plus(today, 1)), s = (all.find((x) => !x.data.done) ?? all[0])?.data;
  const mine = d.things.filter((t) => t.who === d.me && t.day === today), eaten = mine.filter(is("food")), kcal = eaten.reduce((a, t) => a + t.data.kcal, 0), water = mine.filter(is("drink")).filter((t) => t.data.what === "water").reduce((a, t) => a + t.data.ml, 0);
  const t = targets(p, all.map((x) => x.data), soon.map((x) => x.data), today), meters: Meter[] = [];
  if (p.food.water) meters.push({ l: "Water", v: `${litres(water)} of ${litres(t.water)} l`, part: Math.min(1, water / t.water) });
  if (p.food.aim === "quiet") meters.push({ l: "Food", v: `${eaten.length} logged`, part: null });
  else if (p.food.aim !== "off") meters.push({ l: "Food", v: t.kcal ? `${num(kcal)} of ${num(t.kcal)}` : num(kcal), part: t.kcal ? Math.min(1, kcal / t.kcal) : null });
  if (p.food.aim !== "quiet" && p.food.aim !== "off") for (const [on, l, k] of [[p.food.protein, "Protein", "p"], [p.food.carbs, "Carbs", "c"]] as const) if (on) {
    const sum = Math.round(eaten.reduce((a, x) => a + x.data[k], 0)), goal = t[k];
    meters.push({ l, v: goal ? `${sum} of ${goal} g` : `${sum} g`, part: goal ? Math.min(1, sum / goal) : null });
  }
  if (p.paused) return { ...plain, title: "Paused", lines: ["Nothing is lost"], meters };
  const heart = s && (isRun(s.kind) || s.kind === "ride") ? beats(p.body, zoneOf(s)) : null;
  const lines = !s ? ["Rest is part of the plan"] : s.done ? [s.did?.km ? `Done, ${s.did.km} km` : "Done"] : [[s.mins ? long(s.mins) : "", s.time ? `from ${s.time}` : ""].filter(Boolean).join(", "), heart ? `Heart rate ${heart}` : ""].filter(Boolean);
  return {
    until, title: s ? title(s).replace("marathon check", "marathon").replace(/ km$/, "\u00a0km") : "Rest day", lines, next: `Tomorrow: ${soon.length ? soon.map((x) => title(x.data)).join(" and ") : "rest"}`, meters,
    three: three(d, d.me, p, today).map((x) => ({ l: x.key === "train" ? "Training" : x.key === "care" ? (p.gentle ? "12 minutes" : "10 minutes") : x.key === "feel" ? "How it felt" : x.title.replace("In bed by", "Bed by"), on: x.on })),
  };
}
