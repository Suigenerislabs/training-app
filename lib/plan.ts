// Builds a cautious plan towards one race from what someone runs now and the time they have.
// The rules, held to by tests:
// - week one is never more than a fifth above the usual week, nor above their biggest recent one
// - running weeks grow by at most 8% (6% when going gently), and every fourth is lighter
// - the long run grows by at most 2 km (1.5 km gently), and no session is longer than the time set for its day
// - at most one hard run in the week, never the day before or after the long run when that can be helped
// - three lighter weeks before a marathon, and no running the day before the race
import { gap, monday, plus, weekday } from "./days.ts";
import { paces, riegel } from "./paces.ts";
import type { Profile, Session } from "./types.ts";

export type Planned = Pick<Session, "kind" | "km" | "mins" | "reps" | "goalKm" | "strides"> & { day: string };
export type PlanWeek = { start: string; phase: Phase; km: number; long: number; light: boolean };
export type Phase = "Base" | "Build" | "Race effort" | "Taper";
export type Plan = { sessions: Planned[]; weeks: PlanWeek[]; easy: number; need: number; room: number; peak: number; peakLong: number; short: "time" | "long" | "weeks" | null; check: string | null };
export type PlanInput = Pick<Profile, "goal" | "week" | "gentle" | "away" | "base">;

const half = (n: number) => Math.round(n * 2) / 2, clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const LADDER = [[170, 88], [180, 80], [210, 66], [240, 54], [270, 46], [300, 40]];
/** The biggest week a finish time usually asks for. */
export function needFor(goal: { km: number; mins: number }): number {
  const m = goal.km >= 42 ? goal.mins : riegel(goal.mins, goal.km, 42.195), i = LADDER.findIndex(([t]) => t >= m);
  const v = i < 0 ? 40 : i === 0 ? 88 : LADDER[i - 1][1] + ((m - LADDER[i - 1][0]) / (LADDER[i][0] - LADDER[i - 1][0])) * (LADDER[i][1] - LADDER[i - 1][1]);
  return Math.round(v * (goal.km >= 42 ? 1 : goal.km >= 21 ? 0.75 : 0.55));
}
const HARD: Record<"Base" | "Build", [number, number][]> = { Base: [[3, 8], [3, 9], [4, 8], [3, 10], [4, 9]], Build: [[2, 15], [3, 12], [4, 10], [2, 20], [3, 15]] };

export function buildPlan(p: PlanInput, from: string): Plan {
  const { goal, gentle } = p, pace = paces(p), easy = pace.easy, w0 = monday(from), weeks = Math.max(1, gap(w0, monday(goal.day)) / 7 + 1), marathon = goal.km >= 35;
  const run = p.week.map((d, i) => ({ ...d, i })).filter((d) => (d.kind === "Run" || d.kind === "Long run") && d.mins >= 15);
  const longDay = run.find((d) => d.kind === "Long run") ?? [...run].sort((a, b) => b.mins - a.mins)[0], others = run.filter((d) => d !== longDay);
  const taper = Math.min(marathon ? 3 : 2, weeks), build = weeks - taper, racePart = marathon ? Math.min(5, Math.floor(build / 3)) : Math.min(3, Math.floor(build / 3)), buildPart = Math.min(7, Math.floor((build - racePart) / 2));
  const phase = (i: number): Phase => (i >= build ? "Taper" : i >= build - racePart ? "Race effort" : i >= build - racePart - buildPart ? "Build" : "Base");
  const light = (i: number) => i % 4 === 3 && i < build - 1;
  const need = needFor(goal), room = Math.round(run.reduce((a, d) => a + d.mins, 0) / easy), share = others.length >= 4 ? 0.4 : others.length === 3 ? 0.46 : others.length === 2 ? 0.54 : 0.64;
  const mostLong = Math.min(marathon ? (goal.mins < 200 ? 34 : goal.mins < 255 ? 32 : 30) : goal.km >= 18 ? 20 : 14, (gentle ? 180 : 195) / easy, (longDay?.mins ?? 0) / easy);
  const usual = Math.max(p.base.weekly, 6), cap = Math.min(need, room), checkAt = marathon && weeks >= 16 && mostLong >= 18 ? weeks - 13 : -1;
  let vol = Math.min(cap, p.base.best ? Math.min(usual * (gentle ? 1.1 : 1.2), Math.max(usual, p.base.best)) : usual), lng = Math.min(mostLong, Math.max(3, Math.min(p.base.longest || usual * 0.4, vol * share))), hard = 0;
  const out: Planned[] = [], list: PlanWeek[] = [], away = (d: string) => p.away.some((a) => d >= a.from && d <= a.to);
  let grow = false;

  for (let i = 0; i < weeks; i++) {
    const start = plus(w0, i * 7), ph = phase(i), soft = light(i), lost = [0, 1, 2, 3, 4, 5, 6].filter((d) => away(plus(start, d))).length;
    const put = (d: number, s: Partial<Planned> & Pick<Planned, "kind">) => { const day = plus(start, d); if (day >= from && day < goal.day && !away(day)) out.push({ km: 0, mins: 0, reps: null, goalKm: 0, strides: 0, ...s, day }); };
    const side = (lighter: boolean) => {
      let lifts = 0;
      p.week.forEach((d, wd) => {
        if (d.kind === "Strength" && lifts++ < 2) put(wd, { kind: "strength", mins: lighter ? Math.min(20, d.mins) : d.mins });
        if (d.kind === "Ride") put(wd, { kind: "ride", mins: lighter ? Math.round(d.mins * 0.7) : d.mins });
        if (d.kind === "Swim") put(wd, { kind: "swim", mins: d.mins });
        if (d.kind === "Golf or padel") put(wd, { kind: "other", mins: d.mins });
      });
    };
    if (i === weeks - 1) {
      const days = run.map((d) => d.i).filter((d) => plus(start, d) >= from && gap(plus(start, d), goal.day) >= 2).slice(0, 2);
      const short = days.map((_, k) => half(Math.min(k ? 4 : 6, Math.max(2, vol * (k ? 0.12 : 0.18)))));
      days.forEach((d, k) => put(d, { kind: "easy", km: short[k], mins: Math.round(short[k] * easy), strides: k ? 3 : 0 }));
      out.push({ day: goal.day, kind: "race", km: goal.km, mins: goal.mins, reps: null, goalKm: 0, strides: 0 });
      list.push({ start, phase: ph, km: Math.round(short.reduce((a, b) => a + b, 0)), long: 0, light: true });
      continue;
    }
    // Once long runs are properly long, every other one is shorter.
    const cut = lng >= 26 && !soft && ph !== "Taper" && (build - 1 - i) % 2 === 1;
    if (ph !== "Taper" && !soft && grow && lost < 4) {
      const next = Math.min(cap, vol * (gentle ? 1.06 : 1.08));
      if (i !== checkAt && !cut) lng = Math.max(lng, Math.min(mostLong, lng + (gentle ? 1.5 : 2), next * (share + 0.08))); vol = Math.max(vol, next);
    }
    // A week away is not a week of training, so nothing grows after it.
    grow = lost < 4;
    const left = weeks - 1 - i, k = ph === "Taper" ? (left === 2 ? 0.75 : 0.55) : soft ? 0.78 : 1;
    let l = half(lng * (ph === "Taper" ? (left === 2 ? 0.62 : marathon ? 0.42 : 0.6) : soft ? 0.72 : 1));
    if (cut) l = half(lng * 0.78);
    const v = vol * k, check = i === checkAt; if (check) l = 23.1;
    const goalKm = ph === "Race effort" && !soft && !check && (build - 1 - i) % 2 === 0 ? Math.min(half(l * 0.45), gentle ? 10 : 16) : 0;
    if (longDay) put(longDay.i, check ? { kind: "half", km: 23.1, mins: Math.round(2 * easy + pace.half * 21.1) } : { kind: "long", km: l, mins: Math.round((l - goalKm * 0.14) * easy), goalKm: goalKm >= 4 ? goalKm : 0 });
    // The rest of the week, shared by the time each day has.
    let time = others.reduce((a, d) => a + d.mins, 0), rest = Math.max(0, v - l);
    const far = (wd: number) => { const g = Math.abs(wd - (longDay?.i ?? 6)); return Math.min(g, 7 - g); };
    const mayPush = others.length >= 2 && !soft && !check && (!gentle || i >= 6) && ph !== "Taper", key = mayPush ? [...others].filter((d) => d.mins >= 40).sort((a, b) => far(b.i) - far(a.i) || b.mins - a.mins)[0] : undefined;
    let sum = l, strode = false;
    for (const d of key ? [key, ...others.filter((x) => x !== key)] : others) {
      const km = half(clamp((rest * d.mins) / Math.max(1, time), Math.min(3, d.mins / easy), Math.min(d.mins / easy, Math.max(l * 0.8, 5))));
      if (d === key) {
        const mp = ph === "Race effort" && hard % 2 === 1, menu = HARD[ph === "Base" ? "Base" : "Build"]; let [n, on] = mp ? [2, 20] : menu[hard % menu.length];
        const off = mp ? 3 : on >= 15 ? 3 : 2.5, spare = Math.min(d.mins, Math.max(33, km * easy * 1.15)) - 20;
        if (gentle) on = Math.min(on, 10);
        while (n > 2 && n * on + (n - 1) * off > spare) n--;
        while (on > 5 && n * on + (n - 1) * off > spare) on--;
        hard++;
        const mins = Math.min(d.mins, Math.max(Math.round(km * easy), Math.ceil(n * on + (n - 1) * off + 20))), dist = half((mins - n * on) / easy + (n * on) / (mp ? pace.marathon : pace.threshold));
        put(d.i, { kind: mp ? "marathon" : "threshold", km: dist, mins, reps: { n, on, off } }); sum += dist; rest = Math.max(0, rest - dist); time -= d.mins;
      } else {
        const stride = !strode && !soft && km >= 5 && i >= (gentle ? 4 : 0); if (stride) strode = true;
        put(d.i, { kind: "easy", km, mins: Math.round(km * easy), strides: stride ? (gentle ? 4 : 5) : 0 }); sum += km;
      }
    }
    side(ph === "Taper");
    list.push({ start, phase: ph, km: Math.round(sum), long: l, light: soft || ph === "Taper" });
  }
  out.sort((a, b) => a.day.localeCompare(b.day));
  const peakLong = Math.max(0, ...out.filter((s) => s.kind === "long").map((s) => s.km)), peak = Math.max(0, ...list.map((w) => w.km)), wantLong = marathon ? 26 : goal.km * 0.8;
  const short = room < need * 0.8 ? "time" : peakLong < wantLong ? ((longDay?.mins ?? 0) / easy < wantLong ? "long" : "weeks") : null;
  return { sessions: out, weeks: list, easy, need, room, peak, peakLong, short, check: checkAt >= 0 ? plus(w0, checkAt * 7 + (longDay?.i ?? 6)) : null };
}

/** How far the goal is from today's shape, and the half marathon time that would keep it alive. */
export function reach(p: Pick<Profile, "goal" | "base">) {
  const now = p.base.race ? riegel(p.base.race.mins, p.base.race.km, p.goal.km) : null, half = Math.floor(riegel(p.goal.mins, p.goal.km, 21.1)), off = now === null ? null : (now - p.goal.mins) / p.goal.mins;
  return { now, half, off, says: off === null ? "unknown" : off <= 0.01 ? "there" : off <= 0.05 ? "close" : off <= 0.12 ? "far" : "too far" } as const;
}
/** Two people, one home. When both train on the same day, one leaves as the other gets back. The longer session goes first. */
export function apart(a: { mins: number; id: string }, b: { mins: number; id: string }, first?: string): Record<string, string> {
  const [x, y] = (first ? first === a.id : a.mins >= b.mins) ? [a, b] : [b, a], total = x.mins + y.mins + 15, start = clamp(Math.floor((8.5 * 60 - total) / 15) * 15, 285, 360), at = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { [x.id]: at(start), [y.id]: at(Math.ceil((start + x.mins + 15) / 5) * 5) };
}
export const usualTime = (when: Profile["when"], day: string) => (when === "after" && weekday(day) < 5 ? "17:15" : weekday(day) >= 5 ? "06:00" : "05:15");
