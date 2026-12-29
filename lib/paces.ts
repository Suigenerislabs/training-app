// Turns one race result and a highest heart rate into paces and heart rate ranges.
import type { Profile, Session } from "./types.ts";

export const riegel = (mins: number, from: number, to: number) => mins * (to / from) ** 1.06;
/** What a race result says about a marathon today, in minutes. */
export const marathonFrom = (r: { km: number; mins: number } | null) => (r && r.km >= 3 && r.mins > 0 ? riegel(r.mins, r.km, 42.195) : null);
/** 185.4 minutes as "3:05"; with seconds, "3:05:24". Under an hour it is minutes and seconds. */
export function hms(mins: number, secs = mins < 60): string {
  const s = Math.round(secs ? mins * 60 : Math.round(mins) * 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}${secs ? `:${x}` : ""}` : `${m}:${x}`;
}
export const long = (mins: number) => { const m = Math.round(mins); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`; };

/** Minutes per kilometre. Training is set by where the runner is now, not by the goal. */
export function paces(p: Pick<Profile, "goal" | "base">) {
  const now = marathonFrom(p.base.race) ?? Math.max(p.goal.km >= 42 ? p.goal.mins * 1.05 : riegel(p.goal.mins, p.goal.km, 42.195) * 1.05, 150), m = now / 42.195;
  const slow = Math.min(1, Math.max(0, (now - 200) / 50));           // slower marathoners race closer to their easy pace
  return { now, marathon: m, easy: m * (1.22 - 0.08 * slow), threshold: m * 0.94, half: riegel(now, 42.195, 21.1) / 21.1 };
}

export type Zone = "rest" | "easy" | "steady" | "hard" | "fast";
/** Threshold heart rate: measured by the watch, or taken as nine tenths of the highest. */
export const threshold = (b: Profile["body"]) => b.lthr ?? (b.maxHr ? Math.round(b.maxHr * 0.9) : null);
/** As parts of threshold heart rate, which is what intervals.icu understands. */
export const PART: Record<Exclude<Zone, "fast">, [number, number]> = { rest: [0.6, 0.85], easy: [0.73, 0.86], steady: [0.87, 0.94], hard: [0.95, 1.01] };
export function beats(b: Profile["body"], z: Zone): string | null {
  const t = threshold(b);
  return t && z !== "fast" ? `${Math.round(t * PART[z][0])}–${Math.round(t * PART[z][1])}` : null;
}

/** How hard the main part of a session is. */
export const zoneOf = (s: Pick<Session, "kind" | "reps">): "easy" | "steady" | "hard" => (s.reps ? (s.kind === "marathon" ? "steady" : "hard") : s.kind === "race" ? "steady" : s.kind === "half" ? "hard" : "easy");

export type Part = { name: string; mins: number; km: number | null; effort: number; zone: Zone; part: "warmup" | "active" | "recovery" | "cooldown" };
type Shape = Pick<Session, "kind" | "km" | "mins" | "reps" | "goalKm" | "strides">;
/** One session as a row of parts: what the shapes are drawn from, and what the watch is told. */
export function parts(s: Shape, easy = s.km ? s.mins / s.km : 6): Part[] {
  const easyKm = (km: number, name: string, part: Part["part"] = "active", effort = 2): Part => ({ name, km: Math.round(km * 10) / 10, mins: km * easy, effort, zone: "easy", part });
  const time = (mins: number, name: string, effort: number, zone: Zone, part: Part["part"] = "active"): Part => ({ name, km: null, mins, effort, zone, part });
  if (s.reps && (s.kind === "threshold" || s.kind === "marathon")) {
    const { n, on, off } = s.reps, hard = s.kind === "threshold", work = n * on + (n - 1) * off, rest = Math.max(10, s.mins - work), out = [time(Math.round(rest * 0.55), "Easy", 2, "easy", "warmup")];
    for (let i = 0; i < n; i++) { out.push(time(on, hard ? "Hard, but in control" : "Race effort", hard ? 4 : 3.2, hard ? "hard" : "steady")); if (i < n - 1) out.push(time(off, "Jog", 1.4, "rest", "recovery")); }
    return [...out, time(Math.round(rest * 0.45), "Easy", 1.8, "easy", "cooldown")];
  }
  if (s.kind === "half") return [easyKm(2, "Easy", "warmup"), { name: "Half marathon", km: 21.1, mins: Math.max(60, s.mins - easy * 2), effort: 4, zone: "hard", part: "active" }];
  if (s.kind === "race") return [{ name: "Race", km: s.km, mins: s.mins, effort: 4, zone: "steady", part: "active" }];
  if (s.kind === "long" && s.goalKm) { const a = s.km - s.goalKm - 2; return [easyKm(a, "Long and slow"), { name: "Race effort", km: s.goalKm, mins: s.goalKm * easy * 0.86, effort: 3.2, zone: "steady", part: "active" }, easyKm(2, "Easy", "cooldown", 1.8)]; }
  if (s.strides) { const out = [easyKm(Math.max(1, s.km - 1.5), "Easy")]; for (let i = 0; i < s.strides; i++) out.push(time(1 / 3, "Quick and light", 4.6, "fast"), time(4 / 3, "Jog", 1.4, "rest", "recovery")); return [...out, easyKm(0.5, "Easy", "cooldown", 1.6)]; }
  if (s.kind === "strength") return Array.from({ length: Math.max(2, Math.round(s.mins / 7)) }, () => [time(5, "Set", 2.8, "easy"), time(2, "Rest", 0.4, "rest", "recovery")]).flat();
  if (s.kind === "ride") return [time(s.mins / 6, "Easy", 1.5, "easy", "warmup"), time((s.mins * 2) / 3, "Steady", 2.5, "easy"), time(s.mins / 6, "Easy", 1.5, "easy", "cooldown")];
  if (s.km) return [easyKm(s.km, s.kind === "long" ? "Long and slow" : "Easy")];
  return [time(s.mins || 30, s.kind === "swim" ? "Swim" : "Move", 2, "easy")];
}
/** The same parts as lines to read. Strength has none: its exercises are in words.ts. */
export function rows(s: Shape): [string, string][] {
  const all = parts(s), last = all[all.length - 1];
  if (s.reps) return [[all[0].name, `${Math.round(all[0].mins)} min`], [`${s.reps.n} times`, `${s.reps.on} min ${s.kind === "threshold" ? "hard" : "at race effort"}, ${s.reps.off} min jog between`], [last.name, `${Math.round(last.mins)} min`]];
  if (s.strides) return [["Easy", `${Math.max(1, s.km - 1.5)} km`], [`${s.strides} strides`, "20 seconds quick and light, 80 seconds jog"], ["Easy", "to finish"]];
  return s.kind === "strength" ? [] : all.map((p) => [p.name, p.km ? `${p.km} km` : long(p.mins)]);
}
const KM = (n: number) => String(Math.round(n * 10) / 10);
export function title(s: Shape & { name?: string | null }): string {
  if (s.name) return s.name;
  if (s.kind === "easy") return `Easy ${KM(s.km)} km`;
  if (s.kind === "long") return `Long ${KM(s.km)} km`;
  if (s.kind === "threshold") return `Threshold, ${KM(s.km)} km`;
  if (s.kind === "marathon") return `Race effort, ${KM(s.km)} km`;
  return { half: "Half marathon check", race: "Race day", strength: "Strength", ride: "Easy ride", swim: "Swim", other: "Something else" }[s.kind];
}
export function detail(s: Shape): string {
  if (s.reps) return `${s.reps.n} × ${s.reps.on} min ${s.kind === "threshold" ? "hard" : "at race effort"}`;
  if (s.goalKm) return `${KM(s.goalKm)} km of it at race effort`;
  if (s.strides) return `${long(s.mins)}, ${s.strides} strides`;
  return s.mins ? long(s.mins) : "";
}
export const isRun = (k: Session["kind"]) => ["easy", "long", "threshold", "marathon", "half", "race"].includes(k);
