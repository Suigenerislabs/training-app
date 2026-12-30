import { plus } from "./days.ts";
import { keyFor } from "./people.ts";
import { BLANK, PROFILE, type Activity, type Data, type Link, type Morning, type Op, type Peek, type Profile, type Thing } from "./types.ts";

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>;
const YMD = "to_char(day, 'YYYY-MM-DD') as day";

/** Follows the same rule as `applyOp` in types.ts. Every line is safe to run twice, and only ever touches `me`. */
export async function applyOps(q: Query, ops: Op[], me: string): Promise<void> {
  for (const o of ops) {
    if (o.t === "me") await q("insert into people (who, profile) values ($1, $2) on conflict (who) do update set profile = people.profile || excluded.profile", [me, JSON.stringify(o.data)]);
    else if (o.t === "time") await q("update things set data = jsonb_set(data, '{time}', to_jsonb($2::text)), changed_at = now() where id = $1 and kind = 'session' and not gone", [o.id, o.time]);
    else if (o.t === "plan") {
      await q("update things set gone = true, changed_at = now() where who = $1 and kind = 'session' and day >= $2 and not gone and (data->>'plan')::boolean and data->>'done' is null and not (id = any($3::uuid[]))", [me, o.from, o.sessions.map((s) => s.id)]);
      await q("insert into things (id, who, kind, day, data) select x.id, $1, 'session', x.day, x.data from jsonb_to_recordset($2::jsonb) as x(id uuid, day date, data jsonb) on conflict (id) do nothing", [me, JSON.stringify(o.sessions)]);
    } else if (o.gone) await q("update things set gone = true, changed_at = now() where id = $1 and who = $2 and kind = $3", [o.id, me, o.kind]);
    else {
      const data = JSON.stringify(o.data ?? {}), { rows } = await q("update things set data = data || $4, day = coalesce($5::date, day), gone = false, changed_at = now() where id = $1 and who = $2 and kind = $3 and (not gone or $5::date is not null) returning id", [o.id, me, o.kind, data, o.day ?? null]);
      if (!rows.length && o.day) await q("insert into things (id, who, kind, day, data) values ($1, $2, $3, $4, $5) on conflict (id) do nothing", [o.id, me, o.kind, o.day, JSON.stringify({ ...BLANK[o.kind], ...o.data })]);
    }
  }
}
export const version = async (q: Query): Promise<string> => String((await q("select v from version")).rows[0].v);
export const bump = async (q: Query): Promise<string> => String((await q("update version set v = v + 1 returning v")).rows[0].v);
export const whole = (p: Partial<Profile> | undefined): Profile => ({ ...PROFILE, ...p });
export const readProfile = async (q: Query, who: string) => whole((await q("select profile from people where who = $1", [who])).rows[0]?.profile);

/** What one person may see: all of their own, and of the other only training plus what that person switched on. */
export function visible(t: Thing, me: string, share: Profile["share"]): Thing | null {
  if (t.who === me) return t;
  if (t.kind === "session") return { ...t, data: { ...t.data, felt: null, did: t.data.did && !share.heart ? { ...t.data.did, hr: null } : t.data.did } };
  return ["food", "drink", "weight"].includes(t.kind) && share.food ? t : null;
}
export async function readAll(q: Query, me: string, names: string[], today: string): Promise<Data & { found: Partial<Profile["body"]> | null }> {
  const rows = (await q("select who, profile, found, garmin, watch, checked_at from people")).rows, row = (w: string) => rows.find((r) => r.who === w), other = names.find((n) => n !== me), mine = whole(row(me)?.profile), them = other && row(other) ? whole(row(other).profile) : null, share = them?.share ?? PROFILE.share, both = names.length ? names : [me];
  const things = (await q(`select id, who, kind, ${YMD}, data from things where not gone and who = any($1) and (kind in ('session', 'usual', 'weight', 'tick', 'feel') or day >= $2 or (kind in ('lift', 'supp') and day >= $4)) and day >= $3 order by day, id`, [both, plus(today, -35), plus(today, -400), plus(today, -120)])).rows as Thing[];
  const acts = (await q(`select id, who, ${YMD}, data from acts where who = any($1) and day >= $2 order by day, id`, [both, plus(today, -370)])).rows.map((r) => ({ ...r.data, id: r.id, who: r.who, day: r.day, ...(r.who !== me && !share.heart ? { hr: null, maxHr: null } : {}) })) as Activity[];
  const mornings = (await q(`select who, ${YMD}, data from mornings where who = any($1) and day >= $2 order by day`, [both, plus(today, -400)])).rows.map((r) => {
    const m = { who: r.who, day: r.day, ...r.data } as Morning;
    return r.who === me ? m : { ...m, ...(share.sleep ? {} : { sleep: null, score: null, bed: null }), ...(share.recovery ? {} : { hrv: null, hrvOk: null, battery: null }), ...(share.heart ? {} : { rest: null }) };
  }).filter((m) => m.who === me || share.sleep || share.heart || share.recovery);
  const sent = (await q("select session from watch_sent where who = $1", [me])).rows.map((r) => r.session as string), r = row(me);
  const link: Link = { who: me, garmin: keyFor(me, process.env.GARMIN_KEYS) ? (r?.garmin === "none" || !r ? "ok" : r.garmin) : "none", watch: keyFor(me, process.env.INTERVALS_KEYS) ? (r?.watch === "none" || !r ? "ok" : r.watch) : "none", at: r?.checked_at ? new Date(r.checked_at).toISOString() : null, sent };
  const theirs: Peek | null = them && { ready: them.ready, goal: them.goal, home: them.home, when: them.when, share: them.share, base: them.base, paused: them.paused };
  return { me, people: names, mine, theirs, things: things.map((t) => visible({ ...t, data: { ...BLANK[t.kind], ...t.data } } as Thing, me, share)).filter((t): t is Thing => !!t), acts, mornings, links: [link], ai: !!process.env.ANTHROPIC_API_KEY, found: r?.found ?? null };
}
/** Counts paid questions. Says no once the day's share is used. */
export async function mayAsk(q: Query, who: string, day: string, what: "meal" | "coach", most: number): Promise<boolean> {
  return (await q("insert into ai_use (who, day, what, n) values ($1, $2, $3, 1) on conflict (who, day, what) do update set n = ai_use.n + 1 where ai_use.n < $4 returning n", [who, day, what, most])).rows.length > 0;
}
/** The month's AI money, in US cents, for both people together. The most a call could cost is set aside first, so the limit holds. */
export async function hold(q: Query, day: string, cents: number, limit: number): Promise<boolean> {
  if (cents > limit) return false;
  return (await q("insert into ai_spend (month, cents) values ($1, $2::numeric) on conflict (month) do update set cents = ai_spend.cents + $2::numeric where ai_spend.cents + $2::numeric <= $3::numeric returning month", [day.slice(0, 7), cents, limit])).rows.length > 0;
}
/** Swaps what was set aside for what the call really cost. */
export const settle = async (q: Query, day: string, held: number, real: number) => void (await q("update ai_spend set cents = greatest(0, cents - $2::numeric + $3::numeric) where month = $1", [day.slice(0, 7), held, real]));
export const spent = async (q: Query, day: string): Promise<number> => Number((await q("select cents from ai_spend where month = $1", [day.slice(0, 7)])).rows[0]?.cents ?? 0);
