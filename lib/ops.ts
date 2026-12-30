// What a phone may send. Anything else is refused whole.
import { z } from "zod";
import type { Op } from "./types.ts";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => { const d = new Date(`${s}T12:00:00Z`); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s; });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), n = (max: number, min = 0) => z.number().min(min).max(max), id = z.uuid(), text = (max: number) => z.string().max(max);
const session = z.strictObject({
  kind: z.enum(["easy", "long", "threshold", "marathon", "half", "race", "strength", "ride", "swim", "other"]), km: n(250), mins: n(1440), time: time.nullable(), name: text(80).nullable(),
  reps: z.strictObject({ n: z.number().int().min(1).max(20), on: n(60), off: n(20) }).nullable(), goalKm: n(60), strides: z.number().int().min(0).max(12),
  plan: z.boolean(), why: text(300).nullable(), done: day.nullable(), skip: z.boolean(), felt: z.number().int().min(1).max(4).nullable(),
  did: z.strictObject({ km: n(400), mins: n(2880), hr: n(250).nullable(), act: text(40) }).nullable(),
});
const plate = { name: text(120), kcal: n(6000), p: n(600), c: n(1000), f: n(600) };
const kinds = {
  session, food: z.strictObject({ ...plate, time: time.nullable(), part: n(20, 0.05) }), usual: z.strictObject(plate), drink: z.strictObject({ ml: n(3000), what: z.enum(["water", "coffee"]) }),
  tick: z.strictObject({ what: z.enum(["care", "bed"]) }), weight: z.strictObject({ kg: n(300, 20) }), feel: z.strictObject({ legs: z.number().int().min(1).max(3).nullable(), run: z.enum(["good", "sore", "stop"]).nullable() }),
  lift: z.strictObject({ name: text(60), kg: n(500), n: z.number().int().min(0).max(999), secs: z.boolean(), at: z.number().int().min(0).max(1e14) }), supp: z.strictObject({ name: text(40) }),
};
const profile = z.strictObject({
  ready: z.boolean(), watch: text(40), goal: z.strictObject({ race: text(80), day, km: n(100, 1), mins: n(1440, 5), first: z.enum(["time", "healthy"]) }),
  week: z.array(z.strictObject({ kind: z.enum(["Run", "Long run", "Strength", "Ride", "Swim", "Golf or padel", "Off"]), mins: n(600) })).length(7), when: z.enum(["before", "after", "varies"]), home: z.boolean(),
  gentle: z.boolean(), injury: text(1000), stop: text(1000), away: z.array(z.strictObject({ from: day, to: day })).max(20), paused: day.nullable(),
  kit: z.strictObject({ gym: z.boolean(), dumbbells: z.boolean(), floor: z.boolean() }), share: z.strictObject({ sleep: z.boolean(), heart: z.boolean(), recovery: z.boolean(), food: z.boolean() }),
  food: z.strictObject({ aim: z.enum(["fuel", "lose", "record", "quiet", "off"]), nursing: z.boolean(), note: text(500), water: z.boolean(), protein: z.boolean(), carbs: z.boolean(), coffee: z.boolean(), weight: z.boolean() }),
  supps: z.array(text(40)).max(8),
  body: z.strictObject({ kg: n(300, 20).nullable(), cm: n(250, 80).nullable(), born: n(2020, 1920).nullable(), sex: z.enum(["f", "m"]).nullable(), maxHr: n(240, 100).nullable(), restHr: n(120, 25).nullable(), lthr: n(230, 80).nullable() }),
  base: z.strictObject({ weekly: n(300), best: n(300), longest: n(200), runs: n(21), race: z.strictObject({ km: n(100, 1), mins: n(1440, 3), day: z.union([day, z.literal("")]), name: text(120) }).nullable() }),
});
const put = z.discriminatedUnion("kind", (Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => z.strictObject({ t: z.literal("put"), kind: z.literal(k), id, day: day.optional(), data: (kinds[k] as z.ZodObject).partial().optional(), gone: z.boolean().optional() })) as any);
const op = z.union([put, z.strictObject({ t: z.literal("me"), data: profile.partial() }), z.strictObject({ t: z.literal("time"), id, time }), z.strictObject({ t: z.literal("plan"), from: day, sessions: z.array(z.strictObject({ id, day, data: session })).max(500) })]);
const body = z.strictObject({ v: z.string().max(20).nullable(), ops: z.array(op).min(1).max(100) });
export function readOps(x: unknown): { v: string | null; ops: Op[] } | null { const r = body.safeParse(x); return r.success ? (r.data as { v: string | null; ops: Op[] }) : null; }
