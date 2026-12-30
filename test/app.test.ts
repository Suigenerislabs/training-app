import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { afterEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { plus } from "../lib/days.ts";
import { linkFor, readLink, sum } from "../lib/friend.ts";
import { goodCode, targets } from "../lib/food.ts";
import { found, mornings, activity } from "../lib/garmin.ts";
import { bedtime, passes, three } from "../lib/good.ts";
import { full, gym, heavier, lighter, offers, setsText, target, typed } from "../lib/gym.ts";
import { base, bestRace, signs, weeks } from "../lib/load.ts";
import { match } from "../lib/match.ts";
import { readOps } from "../lib/ops.ts";
import { keyFor, nameOf, people } from "../lib/people.ts";
import { freeDays, review } from "../lib/review.ts";
import { cents, most } from "../lib/cost.ts";
import { applyOps, hold, mayAsk, readAll, settle, spent, type Query } from "../lib/store.ts";
import { beside, ENOUGH, goal, taken, toggle, withOne } from "../lib/supps.ts";
import { syncOne } from "../lib/sync.ts";
import { applyOp, BLANK, EMPTY, PROFILE, type Activity, type Data, type Morning, type Op, type Session, type Thing } from "../lib/types.ts";
import { add, change, correct, frac, loggedFrom, rename, resize, total } from "../lib/usual.ts";
import { asText, trace } from "../lib/watch.ts";
import { addSet, card, dropKey, hasKey, makeKey, whose } from "../lib/widget.ts";
import { scriptFor } from "../lib/widget-script.ts";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, T = "2027-01-06";
async function fresh(): Promise<Query> {
  const pg = new PGlite(), dir = new URL("../db/", import.meta.url);
  for (const f of (await readdir(dir)).sort()) await pg.exec(await readFile(new URL(f, dir), "utf8"));
  return (s, p) => pg.query(s, p as any[]);
}
const S = (o: Partial<Session> = {}): Session => ({ ...BLANK.session, kind: "easy", km: 8, mins: 46, plan: true, ...o });
const OPS: Op[] = [
  { t: "me", data: { ready: true, gentle: true } }, { t: "me", data: { share: { sleep: false, heart: true, recovery: false, food: false } } },
  { t: "plan", from: T, sessions: [{ id: id(1), day: T, data: S() }, { id: id(2), day: plus(T, 1), data: S({ km: 5, time: "05:15" }) }] },
  { t: "put", kind: "session", id: id(1), data: { done: T, felt: 2 } }, { t: "time", id: id(2), time: "06:45" },
  { t: "plan", from: T, sessions: [{ id: id(3), day: plus(T, 2), data: S({ kind: "long", km: 14 }) }] },
  { t: "put", kind: "food", id: id(4), day: T, data: { name: "Oats", kcal: 420 } }, { t: "put", kind: "food", id: id(4), data: { kcal: 400 } }, { t: "put", kind: "food", id: id(5), data: { kcal: 1 } },
  { t: "put", kind: "drink", id: id(6), day: T, data: { ml: 250 } }, { t: "put", kind: "drink", id: id(6), gone: true }, { t: "put", kind: "drink", id: id(7), day: T, data: { ml: 500 } }, { t: "put", kind: "feel", id: id(8), day: T, data: { run: "sore" } },
  { t: "put", kind: "session", id: id(9), day: T, data: { kind: "other", name: "Golf", mins: 240, done: T } }, { t: "put", kind: "drink", id: id(9), data: { ml: 1 } },
  { t: "put", kind: "weight", id: id(10), day: T, data: { kg: 70 } }, { t: "put", kind: "weight", id: id(10), gone: true }, { t: "put", kind: "weight", id: id(10), day: T, data: { kg: 71 } },
  { t: "put", kind: "usual", id: id(11), day: T, data: { name: "Cereal", kcal: 200, p: 5 } }, { t: "put", kind: "usual", id: id(11), data: { name: "Cereal, milk", kcal: 320 } }, { t: "put", kind: "usual", id: id(12), data: { kcal: 1 } },
  { t: "put", kind: "lift", id: id(13), day: T, data: { name: "Squat", kg: 40, n: 8, at: 1 } }, { t: "put", kind: "lift", id: id(13), data: { kg: 42.5 } }, { t: "put", kind: "lift", id: id(14), day: T, data: { name: "Squat", n: 8 } }, { t: "put", kind: "lift", id: id(14), gone: true },
  { t: "me", data: { supps: ["Magnesium"] } }, { t: "put", kind: "supp", id: id(15), day: T, data: { name: "Magnesium" } }, { t: "put", kind: "supp", id: id(16), day: T, data: { name: "Omega 3" } }, { t: "put", kind: "supp", id: id(16), gone: true },
];
const tidy = (d: Pick<Data, "things" | "mine">) => ({ mine: d.mine, things: [...d.things].sort((a, b) => a.id.localeCompare(b.id)) });
test("the phone predicts the server, and sending twice changes nothing", async () => {
  assert.ok(readOps({ v: "1", ops: OPS })); const q = await fresh();
  await applyOps(q, OPS, "A"); const one = tidy(await readAll(q, "A", ["A", "B"], T));
  assert.deepEqual(tidy(OPS.reduce<Data>((d, o) => applyOp(d, o), { ...EMPTY, me: "A" })), one);
  assert.deepEqual(one.things.map((t) => t.id), [1, 3, 4, 7, 8, 9, 10, 11, 13, 15].map(id)); assert.equal((one.things[0].data as Session).time, null);
});
test("one person's changes never touch the other's, apart from a start time", async () => {
  const q = await fresh(); await applyOps(q, OPS, "A"); const before = tidy(await readAll(q, "A", ["A", "B"], T));
  await applyOps(q, [{ t: "put", kind: "food", id: id(4), data: { kcal: 1 } }, { t: "put", kind: "session", id: id(3), gone: true }, { t: "put", kind: "food", id: id(4), day: T, data: { kcal: 9 } }, { t: "plan", from: "2026-01-01", sessions: [] }], "B");
  assert.deepEqual(tidy(await readAll(q, "A", ["A", "B"], T)), before);
  await applyOps(q, [{ t: "time", id: id(3), time: "07:00" }], "B"); assert.equal(((await readAll(q, "A", ["A", "B"], T)).things.find((t) => t.id === id(3))!.data as Session).time, "07:00");
});
test("the other person sees training, and only the switches that are on", async () => {
  const q = await fresh(); await applyOps(q, OPS, "A");
  await q("insert into acts values ('g1', 'A', $1, $2)", [T, JSON.stringify({ time: "05:00", type: "run", name: "x", km: 8, mins: 46, hr: 140, maxHr: 150, up: 1 })]);
  await q("insert into mornings values ('A', $1, $2)", [T, JSON.stringify({ sleep: 400, score: 80, bed: "21:30", hrv: 50, hrvOk: true, rest: 48, battery: 70 })]);
  await applyOps(q, [{ t: "me", data: { injury: "secret", stop: "secret", body: { ...PROFILE.body, kg: 70 }, share: PROFILE.share } }], "A");
  let b = await readAll(q, "B", ["A", "B"], T); const text = () => JSON.stringify({ ...b, mine: 0 });
  assert.deepEqual([...new Set(b.things.map((t) => t.kind))], ["session"]); assert.equal(b.mornings.length, 0); assert.equal(b.acts[0].hr, null); assert.ok(!/secret|"kg"|sore|gentle|supp|Magnesium/.test(text())); assert.equal((b.things.find((t) => t.id === id(1))!.data as Session).felt, null);
  await applyOps(q, [{ t: "me", data: { share: { sleep: true, heart: false, recovery: false, food: true } } }], "A"); b = await readAll(q, "B", ["A", "B"], T);
  assert.equal(b.mornings[0].sleep, 400); assert.equal(b.mornings[0].rest, null); assert.equal(b.mornings[0].hrv, null); assert.ok(b.things.some((t) => t.kind === "food")); assert.ok(!b.things.some((t) => t.kind === "feel" || t.kind === "usual" || t.kind === "lift")); assert.ok(!/secret|sore|supp|Magnesium/.test(text()));
});
test("a supplement is a tick a day, once whichever phone sends it", () => {
  const d: Data = { ...EMPTY, me: "A" }, put = (n: number, name: string, who = "A"): Thing => ({ id: id(n), who, kind: "supp", day: T, data: { name } }), on = toggle(d, "Zinc", T, id(1)).reduce<Data>((x, o) => applyOp(x, o), d);
  assert.equal(taken(on, "zinc", T).length, 1); assert.equal(taken(on, "Zinc", plus(T, 1)).length, 0);
  const twice = { ...d, things: [put(1, "Zinc"), put(2, "Zinc"), put(3, "Iron"), put(4, "Zinc", "B")] }; assert.deepEqual(toggle(twice, "Zinc", T, id(9)).reduce<Data>((x, o) => applyOp(x, o), twice).things.map((t) => t.id), [id(3), id(4)]);
  const list = { ...twice, mine: { ...PROFILE, supps: ["Zinc", "Magnesium"] } }; assert.deepEqual([goal(list, T), goal({ ...list, mine: { ...PROFILE, supps: ["Zinc", "Iron"] } }, T)!.on, goal(list, plus(T, 1))!.done, goal(d, T)], [{ done: 1, of: 2, on: false }, true, 0, null]);
  const day = (x: Data) => [three(x, "A", PROFILE, T), passes(x, "A", PROFILE, T, T), card(x, T)]; assert.deepEqual(day({ ...list, things: twice.things }), day({ ...list, things: [] }), "the three things, the passes and the widget don't move");
  assert.deepEqual(withOne(["Zinc"], " Iron "), ["Zinc", "Iron"]); for (const [l, n] of [[["Zinc"], "zinc "], [[], " "], [Array(8).fill("x"), "Iron"]] as const) assert.equal(withOne([...l], n), null);
});
test("supplements and sleep: the night after counts, and little is said from little", () => {
  const n = 40, from = plus(T, -n), took = (i: number) => i % 2 === 0, night = (i: number, sleep: number | null, who = "A"): Morning => ({ who, day: plus(from, i + 1), sleep, score: null, bed: null, hrv: null, hrvOk: null, rest: 50, battery: null });
  const make = (sleep: (i: number) => number | null, days = n): Data => ({ ...EMPTY, me: "A", things: Array.from({ length: days }, (_, i) => i).filter(took).map((i): Thing => ({ id: id(i + 1), who: "A", kind: "supp", day: plus(from, i), data: { name: "Magnesium" } })), mornings: [night(-5, 100), night(0, 100, "B"), ...Array.from({ length: days }, (_, i) => night(i, sleep(i)))] });
  const far = beside(make((i) => (took(i) ? 460 : 400) + (i % 5)), "Magnesium", T); assert.deepEqual([far.yes, far.no], [20, 20]); assert.deepEqual(far.sides, [{ key: "sleep", yes: 462, no: 402, apart: true }, { key: "rest", yes: 50, no: 50, apart: false }]);
  assert.equal(beside(make((i) => 420 + ((i * 37) % 90) + (took(i) ? 8 : 0)), "Magnesium", T).sides[0].apart, false);
  const few = beside(make(() => 420, 2 * ENOUGH - 2), "Magnesium", T); assert.deepEqual([few.yes, few.no, few.sides], [ENOUGH - 1, ENOUGH - 1, []]);
  assert.equal(beside(make((i) => (i < 30 ? null : 420)), "Magnesium", T).sides.some((s) => s.key === "sleep"), false); assert.deepEqual(beside(make(() => 420), "Zinc", T), { yes: 0, no: 0, sides: [] });
});
test("bad changes are refused", () => {
  for (const o of [{}, { t: "put", kind: "x", id: id(1) }, { t: "put", kind: "food", id: "1" }, { t: "put", kind: "food", id: id(1), day: "2027-02-30" }, { t: "put", kind: "food", id: id(1), data: { kcal: -1 } }, { t: "put", kind: "drink", id: id(1), data: { kcal: 1 } }, { t: "put", kind: "food", id: id(1), who: "B" }, { t: "time", id: id(1), time: "25:00" }, { t: "put", kind: "lift", id: id(1), data: { n: 1.5 } }, { t: "put", kind: "lift", id: id(1), data: { kg: 501 } }, { t: "me", data: { week: [] } }, { t: "me", data: { supps: Array(9).fill("x") } }, { t: "put", kind: "supp", id: id(1), data: { kcal: 1 } }, { t: "me", data: { who: "B" } }]) assert.equal(readOps({ v: null, ops: [o] }), null, JSON.stringify(o));
});
test("only the two addresses get in", () => {
  const s = "Ann=ann@x.com, Ben = Ben@X.com,Cat=cat@x.com"; assert.deepEqual(people(s), ["Ann", "Ben"]); assert.equal(nameOf("BEN@x.com", s), "Ben");
  for (const e of ["", "cat@x.com", "ann@x.com.evil.com", "nn@x.com"]) assert.equal(nameOf(e, s), null); assert.equal(nameOf("ann@x.com", undefined), null); assert.equal(keyFor("ann", "Ann=k=1=="), "k=1==");
});
const run = (day: string, km: number, mins: number, o: Partial<Activity> = {}): Activity => ({ id: `g${day}${km}`, who: "A", day, time: "05:00", type: "run", name: "", km, mins, hr: 140, maxHr: 150, up: 0, ...o });
const thing = (n: number, day: string, o: Partial<Session> = {}): Extract<Thing, { kind: "session" }> => ({ id: id(n), who: "A", kind: "session", day, data: S(o) });
test("the watch ticks off the right session", () => {
  const s = [thing(1, T), thing(2, plus(T, 1), { kind: "strength", km: 0, mins: 35 }), thing(3, plus(T, 2), { kind: "long", km: 20, mins: 115 })];
  assert.deepEqual(match(s, [run(T, 5, 30), run(T, 3, 18, { hr: 150 })]).map((m) => [m.id, m.did.km, m.did.mins, m.did.hr]), [[id(1), 8, 48, 144]]);
  assert.deepEqual(match(s, [run(plus(T, 1), 8, 46)]).map((m) => [m.id, m.day]), [[id(1), plus(T, 1)]], "a day late");
  assert.deepEqual(match(s, [run(T, 0.5, 4)]), []); assert.deepEqual(match([thing(1, T, { did: { km: 8, mins: 46, hr: 1, act: "g2027-01-068" } })], [run(T, 8, 46)]), [], "once only");
  assert.deepEqual(match(s, [run(plus(T, 1), 0, 40, { type: "strength" })]).map((m) => m.id), [id(2)]);
});
test("Garmin's answers are read, and nothing about places is kept", () => {
  const a = activity({ activityId: 5, startTimeLocal: "2026-12-19 06:01:02", activityType: { typeKey: "trail_running" }, distance: 10012.3, duration: 2590, averageHR: 172, maxHR: 183, activityName: "Morning", startLatitude: -34.1, ownerFullName: "x" }, "A")!;
  assert.deepEqual(a, { id: "g5", who: "A", day: "2026-12-19", time: "06:01", type: "run", name: "Morning", km: 10.01, mins: 43.2, hr: 172, maxHr: 183, up: null });
  assert.equal(activity({ activityId: 1 }, "A"), null);
  const m = mornings("A", [{ calendarDate: T, sleepTimeSeconds: 24600, sleepStartTimestampLocal: Date.UTC(2027, 0, 5, 21, 32), sleepScores: { overall: { value: 81 } } }], { hrvSummaries: [{ calendarDate: T, lastNightAvg: 52, status: "BALANCED" }] }, { summaries: [{ calendarDate: T, restingHeartRate: 47 }] });
  assert.deepEqual(m, [{ who: "A", day: T, sleep: 410, score: 81, bed: "21:32", hrv: 52, hrvOk: true, rest: 47, battery: null }]);
  assert.deepEqual(found({ userData: { weight: 72500, height: 180, birthDate: "1988-01-01", gender: "MALE" } }, [{ sport: "DEFAULT", maxHeartRateUsed: 185 }, { sport: "RUNNING", maxHeartRateUsed: 192, lactateThresholdHeartRateUsed: 171 }]), { kg: 72.5, cm: 180, born: 1988, sex: "m", maxHr: 192, restHr: null, lthr: 171 });
});
test("what the watch is told", () => {
  assert.equal(asText(S({ kind: "threshold", km: 10, mins: 60, reps: { n: 3, on: 8, off: 2.5 } }), 170, 170), "- Easy 17m 73-86% LTHR hr=1s intensity=warmup\n\n3x\n- Hard, but in control 8m 95-101% LTHR hr=1s intensity=active\n- Jog 150s intensity=recovery\n\n- Easy 14m 73-86% LTHR hr=1s intensity=cooldown");
  assert.match(asText(S(), 170, 160), /^- Easy 8km 78-91% LTHR hr=1s intensity=active$/); assert.match(asText(S(), 170, null), /Z1-Z2 HR/);
  assert.match(asText(S({ strides: 4 }), 170, 170), /4x\n- Quick and light 20s intensity=active\n- Jog 80s/); assert.match(asText(S({ kind: "long", km: 26, goalKm: 10 }), 170, 170), /14km 73-86%.*\n- Race effort 10km 87-94%/);
});
const real = globalThis.fetch; afterEach(() => { globalThis.fetch = real; delete process.env.GARMIN_KEYS; delete process.env.INTERVALS_KEYS; });
test("a round with both services: history in, run ticked, next days sent once, dropped ones removed", async () => {
  process.env.GARMIN_KEYS = "A=gk"; process.env.INTERVALS_KEYS = "A=ik"; const q = await fresh(), seen: { url: string; method: string; body: any }[] = [], jwt = `x.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 9e4 })).toString("base64url")}.y`;
  globalThis.fetch = (async (u: any, init: any = {}) => { const url = String(u); seen.push({ url, method: init.method ?? "GET", body: init.body && JSON.parse(init.body) });
    if (url.includes("/token")) return new Response(jwt); if (url.includes("search/activities")) return Response.json([{ activityId: 1, startTimeLocal: `${T} 05:00:00`, activityType: { typeKey: "running" }, distance: 8100, duration: 2800, averageHR: 138 }]);
    if (url.includes("sport-settings")) return Response.json([{ types: ["Run"], lthr: 170 }]); return Response.json([]); }) as typeof fetch;
  await applyOps(q, [{ t: "me", data: { ready: true, body: { ...PROFILE.body, lthr: 170 } } }, { t: "plan", from: T, sessions: [{ id: id(1), day: T, data: S() }, { id: id(2), day: plus(T, 1), data: S({ time: "05:15" }) }, { id: id(3), day: plus(T, 2), data: S({ kind: "strength", km: 0 }) }, { id: id(4), day: plus(T, 30), data: S() }] }], "A");
  assert.equal(await syncOne(q, "A", T), true); const sent = () => seen.filter((s) => s.url.includes("events/bulk?")).flatMap((s) => s.body);
  assert.deepEqual(sent().map((e) => [e.external_id, e.start_date_local, e.type]), [[`train-${id(2)}`, `${plus(T, 1)}T05:15:00`, "Run"]]);
  const d = await readAll(q, "A", ["A", "B"], T), first = d.things.find((t) => t.id === id(1))!.data as Session; assert.equal(first.did!.km, 8.1); assert.equal(first.done, T); assert.deepEqual(d.links[0].sent, [id(2)]); assert.equal(d.links[0].garmin, "ok");
  await syncOne(q, "A", T); assert.equal(sent().length, 1, "not sent again");
  await applyOps(q, [{ t: "me", data: { paused: T } }], "A"); await syncOne(q, "A", T); assert.deepEqual(seen.find((s) => s.url.includes("bulk-delete"))!.body, [{ external_id: `train-${id(2)}` }]);
  globalThis.fetch = (async () => new Response("", { status: 403 })) as typeof fetch; const { forgetTokens } = await import("../lib/garmin.ts"); forgetTokens(); await syncOne(q, "A", T); assert.deepEqual((await readAll(q, "A", ["A"], T)).links.map((l) => [l.garmin, l.watch]), [["key", "key"]]);
});
test("three things, passes and bedtime", () => {
  const things: Thing[] = [thing(1, T, { done: T }), { id: id(5), who: "A", kind: "tick", day: T, data: { what: "care" } }], d = { things, mornings: [{ who: "A", day: plus(T, 1), sleep: 420, score: null, bed: "21:50", hrv: null, hrvOk: null, rest: null, battery: null }] as Morning[] };
  assert.deepEqual(three(d, "A", { gentle: false }, T).map((x) => x.on), [true, true, true]); assert.equal(three(d, "A", { gentle: true }, T)[2].key, "feel"); assert.equal(three({ things: [thing(1, T)], mornings: [] }, "A", { gentle: false }, T)[0].on, false);
  assert.equal(bedtime([thing(2, plus(T, 1), { time: "05:15" })], "A", T), "21:30"); assert.equal(bedtime([], "A", T), "22:00");
  const many: Thing[] = Array.from({ length: 10 }, (_, i) => [thing(100 + i, plus(T, i), { done: i === 7 ? null : plus(T, i) }), { id: id(200 + i), who: "A", kind: "tick", day: plus(T, i), data: { what: "care" } } as Thing]).flat(), p = passes({ things: many, mornings: [] }, "A", { gentle: false }, T, plus(T, 9));
  assert.deepEqual([p.good, p.kept, p.used, p.earned, p.run], [9, 0, [plus(T, 7)], [plus(T, 6)], 9]);
});
test("food targets move with training and never cut when they should not", () => {
  const p = { ...PROFILE, body: { ...PROFILE.body, kg: 75, cm: 180, born: 1988, sex: "m" as const } }, rest = targets(p, [], [], T), hard = targets(p, [S({ kind: "long", km: 20, mins: 115 })], [], T);
  assert.ok(hard.kcal! > rest.kcal! + 1200 && hard.water > rest.water && hard.c! > rest.c!); const lose = { ...p, food: { ...p.food, aim: "lose" as const } };
  assert.equal(targets(lose, [], [], T).kcal, rest.kcal! - 300); for (const x of [{ ...lose, gentle: true }, { ...lose, food: { ...lose.food, nursing: true } }]) assert.ok(targets(x, [], [], T).kcal! >= rest.kcal!); assert.equal(targets(lose, [], [], "2027-05-01").easing, false); assert.equal(targets(PROFILE, [], [], T).kcal, null);
  assert.equal(goodCode("4006381333931"), true); assert.equal(goodCode("4006381333932"), false); assert.equal(goodCode("abc"), false);
});
test("setup reads the last six weeks, load reads the signs", () => {
  const acts = [run("2026-12-23", 30.2, 170), run("2026-12-19", 10.05, 43.17), run("2026-11-18", 12, 70), run("2026-12-28", 8, 46)], b = base(acts, "2026-12-28"); assert.equal(b.longest, 30.2); assert.equal(b.weekly, 8.7); assert.equal(b.best, 30.2);
  assert.deepEqual([bestRace(acts, "2026-12-28")!.km, bestRace(acts, "2026-12-28")!.mins], [10, 43.17]); assert.equal(weeks(acts, "2026-12-28").at(-1)!.km, 8);
  const m = Array.from({ length: 15 }, (_, i): Morning => ({ who: "A", day: plus(T, -i), sleep: i ? 430 : 300, score: null, bed: null, hrv: i ? 60 : 40, hrvOk: null, rest: i ? 48 : 55, battery: null })); assert.equal(signs(m, T).off, 3); assert.equal(signs(m.slice(1), plus(T, -1)).off, 0);
});
test("the Sunday review eases off when it should", () => {
  const start = "2027-01-04", d: Data = { ...EMPTY, me: "A", things: [thing(1, start), thing(2, plus(start, 2)), thing(3, plus(start, 6), { kind: "long", km: 20, mins: 115 }), thing(4, plus(start, 7)), thing(5, plus(start, 13), { kind: "long", km: 22, mins: 126 })] }, r = review(d, start);
  assert.equal(r.ran, 0); assert.equal(r.ideas[0].key, "ease"); assert.ok(r.ideas[0].ops.length === 2 && r.ideas[0].on); const after = r.ideas[0].ops.reduce<Data>((x, o) => applyOp(x, o), d); assert.ok((after.things[4].data as Session).km < 22);
  assert.equal(freeDays(d, d.things[1] as any, start).length, 6);
});
test("splits come out right", () => { const n = 301, t = trace([{ type: "distance", data: Array.from({ length: n }, (_, i) => i * 10) }, { type: "time", data: Array.from({ length: n }, (_, i) => i * 3) }, { type: "heartrate", data: Array(n).fill(150) }])!; assert.deepEqual(t.splits, [300, 300, 300]); assert.equal(t.km.length, 100); });
test("paid questions stop at the day's share", async () => { const q = await fresh(); assert.deepEqual([await mayAsk(q, "A", T, "meal", 2), await mayAsk(q, "A", T, "meal", 2), await mayAsk(q, "A", T, "meal", 2), await mayAsk(q, "B", T, "meal", 2)], [true, true, false, true]); });
test("AI stops at the month's limit, and starts again the next month", async () => {
  const q = await fresh(), held = most("claude-opus-5-6", 6000);
  assert.ok(held > cents("claude-opus-5-6", { input_tokens: 9000, output_tokens: 6000 }));
  assert.equal(await hold(q, T, 301, 300), false);
  assert.equal(await hold(q, T, 100, 300), true); await settle(q, T, 100, 2.5); assert.equal(await spent(q, T), 2.5);
  const many = await Promise.all(Array.from({ length: 5 }, () => hold(q, T, 100, 300))); assert.equal(many.filter(Boolean).length, 2);
  assert.equal(await hold(q, "2027-02-01", 100, 300), true);
});
test("a friend's link holds the workout and nothing about the person", () => {
  const own = { why: "secret", done: T, felt: 4, time: "05:15", did: { km: 8.11, mins: 43.3, hr: 151, act: "g77" } }, read = (s: Session, gentle = false) => { const url = linkFor(s, gentle); return { url, card: readLink(Object.fromEntries(new URLSearchParams(url.split("?")[1])))! }; };
  const all = [S(own), S({ ...own, strides: 4 }), S({ ...own, kind: "long", km: 24, mins: 137, goalKm: 8 }), S({ ...own, kind: "threshold", km: 11, mins: 61, reps: { n: 4, on: 8, off: 2 } }), S({ ...own, kind: "half", km: 23.1, mins: 111 }), S({ ...own, kind: "race", km: 42.2, mins: 179 }), S({ ...own, kind: "strength", km: 0, mins: 35 }), S({ ...own, kind: "ride", km: 0, mins: 60 }), S({ ...own, kind: "other", km: 0, mins: 90, name: "Padel & tea" })];
  for (const s of all) {
    const { url, card } = read(s), q = new URLSearchParams(url.split("?")[1]);
    assert.ok(card, url); assert.ok(!(q.has("km") && q.has("min")), url); for (const k of q.keys()) assert.ok(["k", "km", "min", "reps", "race", "strides", "list", "name"].includes(k));
    assert.ok(!/secret|151|43\.3|8\.11|g77|05:15|05%3A15|2027/.test(url + JSON.stringify(card)), url); assert.equal(card.s.kind, s.kind); assert.deepEqual(card.s.reps, s.reps); assert.equal(card.s.strides, s.strides); assert.equal(card.s.goalKm, s.goalKm);
  }
  assert.equal(read(all[8]).card.s.name, "Padel & tea"); assert.equal(sum(read(all[2]).card), "8 km of it at race effort"); assert.equal(sum(read(all[3]).card), "1h01"); assert.ok(!/179|2h59/.test(read(all[5]).url));
  assert.deepEqual([read(all[6]).card.list, read(all[6], true).card.list, read(all[0], true).card.list], ["strength", "gentle", null]);
  for (const bad of [{}, { k: "x", km: "8" }, { k: "easy" }, { k: "easy", km: "-1" }, { k: "easy", km: ["8", "9"] }, { k: "threshold", min: "60", reps: "99x8x2" }, { k: "easy", km: "8", strides: "1.5" }, { k: "long", km: "8", race: "9" }, { k: "other", min: "60", name: "x".repeat(81) }]) assert.equal(readLink(bad), null, JSON.stringify(bad));
});
test("a changed usual takes the meals logged from it along, and undo puts them back", () => {
  const cereal = { name: "Cereal", kcal: 200, p: 5, c: 40, f: 2 }, food = (n: number, day: string, o = {}): Thing => ({ id: id(n), who: "A", kind: "food", day, data: { ...cereal, time: "07:00", part: 1, ...o } }), u = { id: id(1), who: "A", kind: "usual" as const, day: T, data: cereal };
  const d: Data = { ...EMPTY, me: "A", things: [u, food(2, T), food(3, T, { kcal: 250 }), food(4, plus(T, -1)), { ...food(5, T), who: "B" }] }, logged = loggedFrom(u, d.things, T); assert.deepEqual(logged.map((t) => t.id), [id(2)]);
  const milk = total([{ name: "Milk", grams: 200, drink: true, kcal: 128, p: 6.6, c: 9.6, f: 7 }], [1.25], false); assert.deepEqual(milk, { kcal: 160, p: 8, c: 12, f: 9 });
  const { ops, undo } = change(u, { name: " Cereal with milk ", ...add(cereal, milk) }, logged), want = { name: "Cereal with milk", kcal: 360, p: 13, c: 52, f: 11 }; assert.ok(readOps({ v: "1", ops })); const after = ops.reduce<Data>((x, o) => applyOp(x, o), d);
  assert.deepEqual(after.things.map((t) => (t.data as { kcal: number }).kcal), [360, 360, 250, 200, 200]); assert.deepEqual(after.things[0].data, want); assert.deepEqual(after.things[1].data, { ...want, time: "07:00", part: 1 }); assert.deepEqual(undo.reduce<Data>((x, o) => applyOp(x, o), after), d);
  const odd = change(u, { name: "x".repeat(200), kcal: 1e9, p: -4, c: NaN, f: 1.234 }, []); assert.ok(readOps({ v: "1", ops: odd.ops })); assert.deepEqual((odd.ops[0] as any).data, { name: "x".repeat(120), kcal: 6000, p: 0, c: 0, f: 1.2 });
});
test("a widget's key opens one person's own day, and stops when it is replaced or turned off", async () => {
  const q = await fresh(), both = ["A", "B"], a = await makeKey(q, "A"), b = await makeKey(q, "B");
  assert.deepEqual([await whose(q, a, both), await whose(q, b, both), await whose(q, a, ["B"]), await whose(q, "", both), await whose(q, a.slice(1), both), await whose(q, `${a}x`, both)], ["A", "B", null, null, null, null]);
  assert.ok(!JSON.stringify((await q("select * from widget_keys")).rows).includes(a), "only the hash is kept");
  const again = await makeKey(q, "A"); assert.equal(await whose(q, a, both), null); assert.equal(await whose(q, again, both), "A");
  await dropKey(q, "A"); assert.equal(await whose(q, again, both), null); assert.equal(await hasKey(q, "A"), false); assert.equal(await whose(q, b, both), "B");
});
test("the widget shows the day, and nothing it was not meant to", async () => {
  const q = await fresh(), read = async (who: string) => card(await readAll(q, who, [who], T), T); assert.equal((await read("A")).title, "Almost there");
  const body = { ...PROFILE.body, kg: 75, cm: 180, born: 1988, sex: "m" as const, lthr: 170 };
  await applyOps(q, [{ t: "me", data: { ready: true, body, injury: "secret", stop: "secret" } }, { t: "put", kind: "session", id: id(1), day: T, data: S({ time: "05:15", why: "secret" }) }, { t: "put", kind: "session", id: id(2), day: plus(T, 1), data: S({ kind: "strength", km: 0, mins: 35 }) }, { t: "put", kind: "drink", id: id(3), day: T, data: { ml: 1250 } }, { t: "put", kind: "food", id: id(4), day: T, data: { name: "secret", kcal: 1420 } }, { t: "put", kind: "weight", id: id(5), day: T, data: { kg: 74.3 } }, { t: "put", kind: "feel", id: id(6), day: T, data: { run: "sore" } }], "A");
  await applyOps(q, [{ t: "me", data: { ready: true } }, { t: "put", kind: "drink", id: id(7), day: T, data: { ml: 999 } }], "B");
  const c = await read("A"); assert.deepEqual([c.title, c.lines, c.next, c.three.map((x) => x.on)], ["Easy 8\u00a0km", ["46 min, from 05:15", "Heart rate 124–146"], "Tomorrow: Strength", [false, false, false]]);
  assert.match(c.meters[0].v, /^1\.25 of /); assert.match(c.meters[1].v, /^1 420 of /); assert.ok(!/secret|74\.3|sore|999/.test(JSON.stringify(c))); assert.equal(c.until, Date.parse("2027-01-06T22:00:00Z"));
  await applyOps(q, [{ t: "put", kind: "session", id: id(1), data: { done: T, did: { km: 8.1, mins: 47, hr: 138, act: "g1" } } }, { t: "me", data: { food: { ...PROFILE.food, water: false, aim: "off" } } }], "A"); const after = await read("A"); assert.deepEqual([after.lines, after.meters, after.three[0].on], [["Done, 8.1 km"], [], true]);
  await applyOps(q, [{ t: "me", data: { paused: T } }], "A"); assert.deepEqual([(await read("A")).title, (await read("A")).three], ["Paused", []]);
  const s = scriptFor("https://x.test", "k"); assert.ok(s.includes('HOME = "https://x.test", KEY = "k"') && !s.includes("__")); new (Object.getPrototypeOf(async () => {}).constructor)(s);
  new (Object.getPrototypeOf(async () => {}).constructor)(await readFile(new URL("../public/widget.js", import.meta.url), "utf8"));
});
test("the gym log knows what to do, what was lifted last time and what is done", () => {
  const lift = (n: number, day: string, name: string, kg: number, reps: number, o = {}): Thing => ({ id: id(n), who: "A", kind: "lift", day, data: { name, kg, n: reps, secs: false, at: n, ...o } }), d = (things: Thing[], gentle = false): Data => ({ ...EMPTY, me: "A", mine: { ...PROFILE, gentle }, things });
  for (const g of [false, true]) for (const r of gym(d([], g), T)) { assert.ok(r.sets >= 1 && r.n >= 1 && r.moves.every((m) => m.figure && m.next.kg === 0 && m.next.n === r.n), r.name); assert.equal(r.done, 0); }
  assert.deepEqual([target("3 × 8 a side"), target("3 × 30 to 45 seconds"), target("1 minute. Belly")], [{ sets: 3, n: 8, secs: false }, { sets: 3, n: 30, secs: true }, { sets: 1, n: 60, secs: true }]);
  const old = plus(T, -7), rows = gym(d([lift(9, T, "Squat", 45, 6), lift(8, T, "squat", 42.5, 8), lift(1, plus(T, -14), "Squat", 30, 8), lift(2, old, "Squat", 40, 8), lift(3, old, "Squat", 40, 7), lift(4, old, "Press-up", 0, 12), { ...lift(5, T, "Squat", 99, 1), who: "B" }, lift(6, T, "Bench press", 50, 10)]), T, [{ name: "Leg curl", secs: false }, { name: "SQUAT", secs: false }]);
  assert.deepEqual(rows.map((r) => r.name).slice(5), ["Plank", "Bench press", "Leg curl"]); const [squat] = rows, row = rows.find((r) => r.name === "Row or press-up")!;
  assert.deepEqual([squat.done, full(squat), squat.moves[0].last!.day, setsText(squat.moves[0].last!.sets), setsText(squat.moves[0].today.map((t) => t.data)), squat.moves[0].next], [2, false, old, "40\u00a0kg × 8, 7", "42.5\u00a0kg × 8, then 45\u00a0kg × 6", { kg: 45, n: 6 }]);
  assert.deepEqual([row.moves.map((m) => m.name), row.pick, row.moves[1].next, full(rows[6]), full(rows[7])], [["Row", "Press-up"], 1, { kg: 0, n: 12 }, true, false]);
  assert.equal(setsText([{ name: "Plank", kg: 0, n: 30, secs: true, at: 1 }, { name: "Plank", kg: 0, n: 40, secs: true, at: 2 }]), "30, 40 seconds");
  assert.deepEqual([typed("22,5", 500, false), typed("", 500, false), typed("8.4", 999, true), typed("x", 999, true), typed(".", 9, false), typed("501", 500, false), typed("-1", 9, false)], [22.5, 0, 8, null, null, null, null]);
  assert.deepEqual([heavier(9), heavier(10), lighter(10), lighter(11), lighter(0), heavier(500)], [10, 12.5, 9, 10, 0, 500]);
  const past = d([lift(1, old, "Cable row", 20, 10)], true); assert.deepEqual(offers(past, T, gym(past, T)).map((x) => x.name), ["Cable row"]);
});
test("last time's weights stay on the phone for four months, and only on their owner's", async () => {
  const q = await fresh(), put = (n: number, day: string): Op => ({ t: "put", kind: "lift", id: id(n), day, data: { name: "Squat", kg: 40, n: 8, at: n } }); await applyOps(q, [put(1, plus(T, -100)), put(2, plus(T, -130)), { t: "me", data: { share: { sleep: true, heart: true, recovery: true, food: true } } }], "A");
  assert.deepEqual((await readAll(q, "A", ["A", "B"], T)).things.map((t) => t.id), [id(1)]); assert.deepEqual((await readAll(q, "B", ["A", "B"], T)).things, []);
});
test("a widget's key can add a gym set to today's log, once, and nothing else", async () => {
  const q = await fresh(), read = () => readAll(q, "A", ["A"], T), set = (o = {}) => ({ id: id(20), day: T, name: "Squat", kg: 40, n: 8, secs: false, at: 1, ...o });
  await applyOps(q, [{ t: "me", data: { ready: true } }, { t: "put", kind: "food", id: id(4), day: T, data: { name: "Oats", kcal: 420 } }], "A"); await applyOps(q, [{ t: "me", data: { ready: true } }, { t: "put", kind: "lift", id: id(30), day: T, data: { name: "Squat", kg: 99, n: 9, secs: false, at: 1 } }], "B");
  assert.equal(await addSet(q, await read(), T, set()), true); assert.equal(await addSet(q, await read(), T, set({ kg: 90 })), true, "sent twice"); const c = card(await read(), T).gym[0]; assert.deepEqual([c.name, c.done, c.now, c.kg, c.n], ["Squat", 1, "40\u00a0kg × 8", 40, 8]);
  const before = JSON.stringify((await read()).things);
  for (const bad of [null, set({ id: id(4) }), set({ id: id(30) })]) await addSet(q, await read(), T, bad); assert.equal(JSON.stringify((await read()).things), before, "nothing else can be touched"); assert.equal((await readAll(q, "B", ["B"], T)).things.filter((t) => t.kind === "lift").length, 1);
  for (const bad of [set({ id: id(21), name: "Anything" }), set({ id: id(21), day: plus(T, -2) }), set({ id: id(21), day: plus(T, 1) }), set({ id: id(21), kg: 501 }), set({ id: id(21), n: 0 }), set({ id: id(21), secs: true }), set({ id: id(21), who: "B" }), set({ id: id(21), kind: "food" })]) assert.equal(await addSet(q, await read(), T, bad), false, JSON.stringify(bad));
  await applyOps(q, [{ t: "me", data: { paused: T } }], "A"); assert.equal(await addSet(q, await read(), T, set({ id: id(22) })), false); assert.deepEqual(card(await read(), T).gym, []);
});
test("the widget's plus and minus take the same steps as the app", async () => {
  const code = await readFile(new URL("../public/widget.js", import.meta.url), "utf8"), m = { exports: {} as any }, any: any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "" : any), apply: () => any, construct: () => any });
  new Function("module", "Color", "Font", "FileManager", "config", code)(m, any, any, any, { widgetFamily: "medium" });
  for (let kg = 0; kg <= 500; kg += 0.5) assert.deepEqual([m.exports.heavier(kg), m.exports.lighter(kg)], [heavier(kg), lighter(kg)]);
});
test("portions grow, shrink and come back exactly, and follow a changed usual", () => {
  const one = { name: "Pasta", kcal: 415, p: 14.3, c: 62, f: 11.1 }, d: Data = { ...EMPTY, me: "A", things: [{ id: id(1), who: "A", kind: "usual", day: T, data: one }, { id: id(2), who: "A", kind: "food", day: T, data: { ...one, time: "19:00" } as any }] }, food = (x: Data) => x.things[1] as Extract<Thing, { kind: "food" }>, run = (x: Data, ops: Op[]) => { assert.ok(readOps({ v: "1", ops })); return ops.reduce<Data>((y, o) => applyOp(y, o), x); };
  const big = run(d, resize(food(d), 1.5).ops); assert.deepEqual([food(big).data.kcal, food(big).data.part, food(big).data.time], [622.5, 1.5, "19:00"]);
  for (const by of [0.25, 0.75, 1.25, 1.75, 6]) { const x = run(big, resize(food(big), by).ops); assert.deepEqual({ ...food(run(x, resize(food(x), 1).ops)).data }, { ...one, time: "19:00", part: 1 }, String(by)); }
  assert.deepEqual(run(big, resize(food(big), 2).undo).things, run(d, [{ t: "put", kind: "food", id: id(2), data: {} }, ...resize(food(d), 1.5).ops]).things);
  const u = d.things[0] as Extract<Thing, { kind: "usual" }>, logged = loggedFrom(u, big.things, T); assert.equal(logged.length, 1); const fixed = run(big, change(u, { ...one, kcal: 500 }, logged).ops); assert.equal(food(fixed).data.kcal, 750); assert.equal(food(fixed).data.part, 1.5);
  assert.equal(food(run(big, correct(food(big), { ...one, kcal: 700 }).ops)).data.kcal, 700); assert.deepEqual([0.25, 1, 1.5, 2].map(frac), ["¼", "1", "1½", "2"]); assert.equal(readOps({ v: "1", ops: [{ t: "put", kind: "food", id: id(1), data: { part: 0 } }] }), null);
});
test("the meal's name follows a corrected part", () => {
  assert.equal(rename("French toast with polony", "Polony", "Bacon"), "French toast with bacon"); assert.equal(rename("French toast with polony", "Fried polony slices", "Bacon"), "French toast with bacon"); assert.equal(rename("Polony roll", "Polony", "bacon"), "Bacon roll"); assert.equal(rename("Breakfast", "Polony", "Bacon"), "Breakfast");
});
