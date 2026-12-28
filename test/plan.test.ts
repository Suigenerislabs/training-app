import assert from "node:assert/strict";
import { test } from "node:test";
import { gap, monday, plus, weekday } from "../lib/days.ts";
import { figure, FIGURES, joints, LIMB, shows, type FigureKey } from "../lib/figures.ts";
import { beats, hms, isRun, marathonFrom, parts, paces } from "../lib/paces.ts";
import { apart, buildPlan, needFor, reach, type PlanInput } from "../lib/plan.ts";
import { PROFILE, type DayKind, type WeekDay } from "../lib/types.ts";
import { WORK } from "../lib/words.ts";

const W = (...d: [DayKind, number][]): WeekDay[] => d.map(([kind, mins]) => ({ kind, mins }));
const FIVE = W(["Run", 60], ["Strength", 35], ["Run", 75], ["Run", 60], ["Off", 0], ["Run", 60], ["Long run", 180]), FOUR = W(["Run", 45], ["Strength", 35], ["Run", 60], ["Ride", 60], ["Run", 45], ["Off", 0], ["Long run", 180]), THREE = W(["Off", 0], ["Run", 50], ["Off", 0], ["Run", 50], ["Off", 0], ["Golf or padel", 240], ["Long run", 170]);
const base = (weekly: number, best: number, longest: number, km: number, mins: number) => ({ weekly, best, longest, runs: 3, race: { km, mins, day: "2026-12-19", name: "" } });
const P = (o: Partial<PlanInput>): PlanInput => ({ goal: { ...PROFILE.goal, mins: 180 }, week: FIVE, gentle: false, away: [], base: base(32.5, 49.1, 30.2, 10, 43.17), ...o });
const CASES: [string, PlanInput, string][] = [
  ["fast", P({}), "2026-12-28"], ["steady", P({ week: FOUR, goal: { ...PROFILE.goal, mins: 239 }, base: base(28, 34, 14, 10, 51.95) }), "2026-12-28"],
  ["gentle", P({ week: FOUR, gentle: true, goal: { ...PROFILE.goal, mins: 239 }, base: base(15, 20, 8, 10, 51.95) }), "2026-12-30"], ["three days", P({ week: THREE, goal: { ...PROFILE.goal, mins: 270 }, base: base(18, 22, 10, 5, 28) }), "2027-01-14"],
  ["nothing yet", P({ week: THREE, goal: { ...PROFILE.goal, mins: 300 }, base: { weekly: 0, best: 0, longest: 0, runs: 0, race: null } }), "2027-01-04"], ["a 10 km", P({ week: THREE, goal: { race: "Park", day: "2027-03-14", km: 10, mins: 55, first: "time" }, base: base(15, 18, 7, 5, 27) }), "2027-01-04"],
  ["short notice", P({ goal: { ...PROFILE.goal, day: "2027-01-17", mins: 200 } }), "2026-12-28"], ["one day only", P({ week: W(["Off", 0], ["Off", 0], ["Run", 40], ["Off", 0], ["Off", 0], ["Off", 0], ["Off", 0]) }), "2027-01-04"],
];
for (const [name, p, from] of CASES) test(`the rules hold: ${name}`, () => {
  const r = buildPlan(p, from), runs = r.sessions.filter((s) => isRun(s.kind) && s.kind !== "race"), longs = r.sessions.filter((s) => s.kind === "long");
  assert.ok(r.sessions.every((s) => s.day >= from && s.day <= p.goal.day && Number.isFinite(s.km) && Number.isFinite(s.mins) && s.km >= 0));
  assert.equal(r.sessions.at(-1)!.kind, "race"); assert.ok(!runs.some((s) => gap(s.day, p.goal.day) === 1), "no run the day before");
  assert.equal(new Set(r.sessions.map((s) => s.day)).size, r.sessions.length, "one thing a day");
  for (const s of runs) if (s.kind !== "half") assert.ok(s.mins <= p.week[weekday(s.day)].mins + 3, `${s.day} ${s.kind} ${s.mins} is longer than that day allows`);
  // Weeks grow slowly. The half marathon check stands in for a long run, so it is left out.
  const up = r.weeks.filter((w) => !w.light && !(r.check && w.start === monday(r.check)));
  for (let i = 1; i < up.length; i++) assert.ok(up[i].km <= Math.max(...up.slice(0, i).map((w) => w.km)) * (p.gentle ? 1.1 : 1.14) * (gap(up[i - 1].start, up[i].start) > 14 ? 1.1 : 1) + 2, `${up[i].start}: ${up[i - 1].km} to ${up[i].km}`);
  let most = 0; for (const s of longs) { if (most) assert.ok(s.km <= most + (p.gentle ? 1.5 : 2) * (r.check && gap(r.check, s.day) > 0 && gap(r.check, s.day) <= 7 ? 2 : 1) + 0.5, `${s.day}: long run from ${most} to ${s.km}`); most = Math.max(most, s.km); }
  if (p.base.weekly && r.weeks.length > 3) assert.ok(r.weeks[0].km <= Math.max(p.base.weekly * 1.2, p.base.weekly + 3) + 1.5, `starts at ${r.weeks[0].km}`);
  for (const w of r.weeks) { const hard = r.sessions.filter((s) => s.reps && monday(s.day) === w.start); assert.ok(hard.length <= 1); }
  if (p.gentle) assert.ok(r.sessions.filter((s) => s.reps).every((s) => gap(from, s.day) >= 35), "no hard running in the first weeks");
  const tail = r.weeks.filter((w) => w.phase === "Taper"); for (let i = 1; i < tail.length; i++) assert.ok(tail[i].km <= tail[i - 1].km);
});
test("the plan says when the days are not enough", () => {
  assert.equal(buildPlan(P({}), "2026-12-28").short, null);
  assert.equal(buildPlan(P({ week: THREE }), "2026-12-28").short, "time");
  assert.equal(buildPlan(P({ goal: { ...PROFILE.goal, mins: 300 }, week: FIVE.map((d) => (d.kind === "Long run" ? { ...d, mins: 100 } : d)) }), "2026-12-28").short, "long");
});
test("the half marathon check is twelve weeks out", () => { const r = buildPlan(P({}), "2026-12-28"); assert.equal(r.check, "2027-02-28"); assert.equal(r.sessions.find((s) => s.day === r.check)!.kind, "half"); });
test("days away are left empty, and nothing jumps after them", () => {
  const r = buildPlan(P({ away: [{ from: "2027-02-01", to: "2027-02-07" }] }), "2026-12-28"), i = r.weeks.findIndex((w) => w.start === "2027-02-01");
  assert.ok(!r.sessions.some((s) => s.day >= "2027-02-01" && s.day <= "2027-02-07")); assert.ok(r.weeks[i + 1].km <= Math.max(...r.weeks.slice(0, i).map((w) => w.km)) + 1);
});
test("race sums", () => {
  assert.equal(hms(marathonFrom({ km: 10, mins: 43.17 })!), "3:19"); assert.equal(hms(marathonFrom({ km: 10, mins: 51.95 })!), "3:59"); assert.equal(hms(4.3), "4:18"); assert.equal(hms(183.6, true), "3:03:36");
  assert.equal(hms(reach(P({})).half), "1:26"); assert.equal(reach(P({})).says, "far"); assert.equal(reach(P({ goal: { ...PROFILE.goal, mins: 240 }, base: base(0, 0, 0, 10, 51.95) })).says, "there");
  assert.equal(needFor({ km: 42.2, mins: 180 }), 80); assert.equal(needFor({ km: 42.2, mins: 240 }), 54);
  assert.ok(Math.abs(paces(P({})).easy - 5.74) < 0.02); assert.equal(beats({ ...PROFILE.body, maxHr: 190 }, "easy"), "125–147"); assert.equal(beats(PROFILE.body, "easy"), null);
});
test("the parts of a session add up to it", () => { for (const [, p, from] of CASES) for (const s of buildPlan(p, from).sessions) { const all = parts(s), sum = all.reduce((a, x) => a + x.mins, 0); assert.ok(all.every((x) => x.mins > 0)); if (s.kind !== "strength") assert.ok(Math.abs(sum - s.mins) <= Math.max(6, s.mins * 0.12), `${s.kind} ${sum} of ${s.mins}`); if (s.kind === "long") assert.ok(Math.abs(all.reduce((a, x) => a + (x.km ?? 0), 0) - s.km) < 0.3); } });
test("one is home while the other is out", () => {
  const t = apart({ id: "a", mins: 115 }, { id: "b", mins: 88 }), at = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3); assert.ok(at(t.b) >= at(t.a) + 115 + 15); assert.ok(at(apart({ id: "a", mins: 115 }, { id: "b", mins: 88 }, "b").a) >= at(apart({ id: "a", mins: 115 }, { id: "b", mins: 88 }, "b").b) + 88);
  assert.equal(plus("2027-02-28", 1), "2027-03-01");
});
test("every exercise has a figure whose limbs keep their length and stay in the picture", () => {
  for (const w of Object.values(WORK)) for (const [name, dose] of w.items) assert.ok(shows(name, dose).length, name);
  for (const k of Object.keys(FIGURES) as FigureKey[]) for (let i = 0; i <= 20; i++) {
    const j = joints(k, i / 20), far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]), f = figure(k), [x, y, w] = f.box.split(" ").map(Number), at = `${k} at ${i / 20}`;
    if (!f.poses[0].knee) for (const [a, b, c] of [[j.hip, j.knee, j.leg], [j.hip, j.knee2, j.leg2]]) { assert.ok(Math.abs(far(a, b) - LIMB.thigh) < 1, `${at}: thigh`); assert.ok(Math.abs(far(b, c) - LIMB.shin) < 1.5, `${at}: shin ${far(b, c)}`); }
    if (!f.poses[0].elbow) assert.ok(Math.abs(far(j.elbow, j.hand) - LIMB.fore) < 1.5, `${at}: arm ${far(j.elbow, j.hand)}`);
    for (const [n, p] of Object.entries(j)) if (Array.isArray(p)) assert.ok(p[0] > x + 3 && p[0] < x + w - 3 && p[1] > y + 5 && p[1] < 139, `${at}: ${n} ${p}`);
  }
});
