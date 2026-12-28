// One round with Garmin and intervals.icu for each person: read what was recorded, tick it off, send what is planned.
import { plus } from "./days.ts";
import { activities, body, nights, Refused } from "./garmin.ts";
import { match } from "./match.ts";
import { keyFor } from "./people.ts";
import { whole, type Query } from "./store.ts";
import type { Activity, Morning, Thing } from "./types.ts";
import { push, recorded } from "./watch.ts";

async function keepActs(q: Query, list: Activity[]): Promise<boolean> {
  if (!list.length) return false;
  const all = list.map(({ id, who, day, ...data }) => ({ id, who, day, data }));
  return (await q("insert into acts (id, who, day, data) select id, who, day, data from jsonb_to_recordset($1::jsonb) as x(id text, who text, day date, data jsonb) on conflict (id) do update set day = excluded.day, data = excluded.data where acts.data <> excluded.data or acts.day <> excluded.day returning id", [JSON.stringify(all)])).rows.length > 0;
}
async function keepNights(q: Query, list: Morning[]): Promise<boolean> {
  if (!list.length) return false;
  return (await q("insert into mornings (who, day, data) select who, day, data from jsonb_to_recordset($1::jsonb) as x(who text, day date, data jsonb) on conflict (who, day) do update set data = excluded.data where mornings.data <> excluded.data returning day", [JSON.stringify(list.map(({ who, day, ...data }) => ({ who, day, data })))])).rows.length > 0;
}
export const sessionsOf = async (q: Query, who: string, from: string, to: string) => (await q("select id, who, kind, to_char(day, 'YYYY-MM-DD') as day, data from things where who = $1 and kind = 'session' and not gone and day between $2 and $3 order by day", [who, from, to])).rows as Thing<"session">[];

/** Says whether anything on the phones changed. `whole year` is for the first time. */
export async function syncOne(q: Query, who: string, today: string): Promise<boolean> {
  const g = keyFor(who, process.env.GARMIN_KEYS), w = keyFor(who, process.env.INTERVALS_KEYS);
  if (!g && !w) return false;
  await q("insert into people (who) values ($1) on conflict do nothing", [who]);
  const row = (await q("select profile, found, garmin, watch from people where who = $1", [who])).rows[0], state = { garmin: "none", watch: "none" };
  let changed = false;
  const known = (await q("select to_char(max(day), 'YYYY-MM-DD') as last from acts where who = $1 and id like $2", [who, g ? "g%" : "i%"])).rows[0]?.last as string | null, from = known ? plus(today, -7) : plus(today, -365);
  if (g) {
    try {
      changed = (await keepActs(q, await activities(g, who, from, today))) || changed;
      const last = (await q("select 1 from mornings where who = $1 limit 1", [who])).rows.length;
      changed = (await keepNights(q, await nights(g, who, plus(today, last ? -4 : -83), today))) || changed;
      if (!row.found) { await q("update people set found = $2 where who = $1", [who, JSON.stringify(await body(g))]); changed = true; }
      state.garmin = "ok";
    } catch (e) { state.garmin = e instanceof Refused ? e.how : "away"; if (!(e instanceof Refused)) console.error("garmin", (e as Error).message); }
  }
  if (w) {
    try { if (!g) changed = (await keepActs(q, await recorded(w, who, from, today))) || changed; state.watch = "ok"; } catch (e) { state.watch = e instanceof Refused ? e.how : "away"; }
  }
  const acts = (await q("select id, who, to_char(day, 'YYYY-MM-DD') as day, data from acts where who = $1 and day >= $2", [who, plus(today, -8)])).rows.map((r) => ({ ...r.data, id: r.id, who: r.who, day: r.day })) as Activity[];
  for (const m of match(await sessionsOf(q, who, plus(today, -9), plus(today, 1)), acts)) { await q("update things set day = $2, data = data || $3, changed_at = now() where id = $1", [m.id, m.day, JSON.stringify({ done: m.done, did: m.did })]); changed = true; }
  if (w && state.watch === "ok") {
    const p = whole(row.profile);
    try { if (p.ready) changed = (await push(q, who, w, p, await sessionsOf(q, who, today, plus(today, 10)), today)) > 0 || changed; } catch (e) { state.watch = e instanceof Refused ? e.how : "away"; if (!(e instanceof Refused)) console.error("watch", (e as Error).message); }
  }
  await q("update people set garmin = $2, watch = $3, checked_at = now() where who = $1", [who, state.garmin, state.watch]);
  return changed || state.garmin !== row.garmin || state.watch !== row.watch;
}
