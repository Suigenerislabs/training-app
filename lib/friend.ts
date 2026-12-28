// A workout as a link for a friend. The link itself holds the whole workout, so the friend's page asks the server for nothing.
// It carries no name, day, heart rate or result. Kilometres and minutes never go together, because the two give away someone's pace.
import { z } from "zod";
import { isRun, long } from "./paces.ts";
import { BLANK, type Session } from "./types.ts";

export type Card = { s: Session; list: "gentle" | "strength" | null };
const timed = (s: Session) => !!s.reps || !(isRun(s.kind) && s.km > 0);
export function linkFor(s: Session, gentle: boolean): string {
  const q = new URLSearchParams({ k: s.kind });
  if (timed(s)) q.set("min", String(Math.round(s.mins))); else q.set("km", String(Math.round(s.km * 10) / 10));
  if (s.reps) q.set("reps", `${s.reps.n}x${s.reps.on}x${s.reps.off}`);
  if (s.goalKm) q.set("race", String(Math.round(s.goalKm * 10) / 10));
  if (s.strides) q.set("strides", String(s.strides));
  if (s.kind === "strength") q.set("list", gentle ? "core" : "full");
  if (s.kind === "other" && s.name) q.set("name", s.name);
  return `/w?${q}`;
}
const n = (max: number) => z.coerce.number().min(0).max(max);
const link = z.object({
  k: z.enum(["easy", "long", "threshold", "marathon", "half", "race", "strength", "ride", "swim", "other"]), km: n(250).default(0), min: n(1440).default(0),
  reps: z.string().regex(/^\d{1,2}x\d{1,2}(\.\d+)?x\d{1,2}(\.\d+)?$/).transform((r) => { const [n, on, off] = r.split("x").map(Number); return { n, on, off }; }).refine((r) => r.n >= 1 && r.n <= 20 && r.on > 0 && r.on <= 60 && r.off <= 20).optional(),
  race: n(60).default(0), strides: n(12).pipe(z.int()).default(0), list: z.enum(["core", "full"]).default("full"), name: z.string().trim().max(80).optional(),
}).refine((x) => (x.km > 0 || x.min > 0) && x.race <= x.km);
/** What a friend's page shows, or null when the link is broken. */
export function readLink(params: Record<string, unknown>): Card | null {
  const r = link.safeParse(params);
  if (!r.success) return null;
  const { k, km, min, reps, race, strides, list, name } = r.data;
  // Six minutes a kilometre is only for drawing the shape. The page never says it.
  const s: Session = { ...BLANK.session, kind: k, km, mins: min || km * 6, reps: reps ?? null, goalKm: race, strides, name: reps ? `${k === "threshold" ? "Hard run" : "Race effort run"}, ${reps.n} × ${reps.on} min` : k === "other" ? name || null : null };
  return { s, list: k === "strength" ? (list === "core" ? "gentle" : "strength") : null };
}
/** What the title leaves out, also shown by WhatsApp and others with the link. The short core list says its own minutes. */
export function sum({ s, list }: Card): string {
  return [timed(s) ? (list === "gentle" ? "" : long(s.mins)) : s.kind === "half" || s.kind === "race" ? `${s.km} km` : "", s.goalKm ? `${s.goalKm} km of it at race effort` : "", s.strides ? `${s.strides} strides` : ""].filter(Boolean).join(", ");
}
