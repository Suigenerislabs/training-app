// Puts planned sessions on a watch through intervals.icu, which passes about a week of them to Garmin.
// `parts` in paces.ts is our own neutral shape. If Garmin grants its Training API, replace this file and keep the rest.
import { createHash } from "node:crypto";
import { plus } from "./days.ts";
import { Refused, typeOf } from "./garmin.ts";
import { isRun, PART, parts, threshold, title, type Part } from "./paces.ts";
import type { Query } from "./store.ts";
import type { Activity, Profile, Session, Thing } from "./types.ts";

const API = "https://intervals.icu/api/v1", AHEAD = 9;
export async function call(key: string, path: string, init: RequestInit = {}): Promise<any> {
  let res: Response;
  try { res = await fetch(API + path, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { "Content-Type": "application/json", Authorization: `Basic ${Buffer.from(`API_KEY:${key}`).toString("base64")}` } }); } catch { throw new Refused("away"); }
  if (!res.ok) throw new Refused(res.status === 401 || res.status === 403 ? "key" : "away");
  return res.json().catch(() => null);
}

/** Heart rate, never pace: pace targets have been reported to get lost on the way to Garmin.
 *  intervals.icu takes percentages of its own threshold setting, so ours are converted to give the same beats. */
export function target(x: Part, ours: number | null, theirs: number | null): string {
  if (x.zone === "fast" || x.zone === "rest") return "";
  if (!ours || !theirs) return { easy: "Z1-Z2 HR", steady: "Z3 HR", hard: "Z4 HR" }[x.zone];
  const [a, b] = PART[x.zone].map((p) => Math.round((p * ours * 100) / theirs));
  return `${a}-${b}% LTHR hr=1s`;
}
const spell = (x: Part) => (x.km ? `${x.km}km` : Number.isInteger(x.mins) ? `${x.mins}m` : `${Math.round(x.mins * 60)}s`);
export function asText(s: Session, ours: number | null, theirs: number | null): string {
  const line = (x: Part) => `- ${x.name} ${spell(x)} ${target(x, ours, theirs)} intensity=${x.part}`.replace(/ +/g, " "), all = parts(s);
  const reps = s.reps && (s.kind === "threshold" || s.kind === "marathon") ? s.reps.n : s.strides;
  if (!reps || reps < 2) return all.map(line).join("\n");
  const hard = all.slice(1, 3);   // one repeat: the effort and its jog
  return `${line(all[0])}\n\n${reps}x\n${hard.map(line).join("\n")}\n\n${line(all[all.length - 1])}`;
}
const SENDS = (s: Session) => (isRun(s.kind) && s.km > 0) || s.kind === "ride";
export const asEvent = (t: Thing<"session">, ours: number | null, theirs: number | null) => ({ category: "WORKOUT", type: t.data.kind === "ride" ? "Ride" : "Run", external_id: `train-${t.id}`, start_date_local: `${t.day}T${t.data.time ?? "06:00"}:00`, name: title(t.data), description: asText(t.data, ours, theirs) });
const hash = (e: object) => createHash("sha256").update(JSON.stringify(e)).digest("hex").slice(0, 24);

/** Brings one watch in line with the plan: the next days' sessions, changed ones again, dropped ones gone. */
export async function push(q: Query, who: string, key: string, p: Profile, sessions: Thing<"session">[], today: string): Promise<number> {
  const to = plus(today, AHEAD), set = await call(key, "/athlete/0/sport-settings"), lthr = (type: string): number | null => { const s = Array.isArray(set) ? set.find((x: any) => Array.isArray(x?.types) && x.types.includes(type)) : null; return typeof s?.lthr === "number" ? s.lthr : null; };
  const ours = threshold(p.body), want = p.paused ? [] : sessions.filter((t) => t.who === who && !t.data.done && !t.data.skip && SENDS(t.data) && t.day >= today && t.day <= to), events = want.map((t) => ({ id: t.id, day: t.day, e: asEvent(t, ours, lthr(t.data.kind === "ride" ? "Ride" : "Run")) }));
  const have = new Map((await q("select session, hash, to_char(day, 'YYYY-MM-DD') as day from watch_sent where who = $1", [who])).rows.map((r) => [r.session as string, r as { hash: string; day: string }]));
  const send = events.filter((x) => have.get(x.id)?.hash !== hash(x.e)), keep = new Set([...events.map((x) => x.id), ...sessions.filter((t) => t.data.done).map((t) => t.id)]), drop = [...have].filter(([id, h]) => !keep.has(id) && h.day >= today).map(([id]) => id);
  if (drop.length) { await call(key, "/athlete/0/events/bulk-delete", { method: "PUT", body: JSON.stringify(drop.map((id) => ({ external_id: `train-${id}` }))) }); await q("delete from watch_sent where session = any($1::uuid[])", [drop]); }
  if (send.length) await call(key, "/athlete/0/events/bulk?upsert=true", { method: "POST", body: JSON.stringify(send.map((x) => x.e)) });
  for (const x of send) await q("insert into watch_sent (session, who, day, hash) values ($1, $2, $3, $4) on conflict (session) do update set who = $2, day = $3, hash = $4, sent_at = now()", [x.id, who, x.day, hash(x.e)]);
  await q("delete from watch_sent where day < $1", [plus(today, -30)]);
  return send.length + drop.length;
}
/** The other way round: what was recorded, for someone without a Garmin key yet. */
export async function recorded(key: string, who: string, from: string, to: string): Promise<Activity[]> {
  const got = await call(key, `/athlete/0/activities?oldest=${from}&newest=${to}T23:59:59`);
  return (Array.isArray(got) ? got : []).filter((a: any) => a?.id && typeof a.start_date_local === "string" && a.moving_time > 0).map((a: any) => ({ id: `i${a.id}`, who, day: a.start_date_local.slice(0, 10), time: a.start_date_local.slice(11, 16), type: typeOf(String(a.type).toLowerCase().replace("weighttraining", "strength")), name: String(a.name ?? "").slice(0, 120), km: Math.round((a.distance ?? 0) / 10) / 100, mins: Math.round(a.moving_time / 6) / 10, hr: a.average_heartrate ?? null, maxHr: a.max_heartrate ?? null, up: a.total_elevation_gain ?? null }));
}
export type Trace = { km: number[]; hr: (number | null)[]; up: (number | null)[]; secs: number[]; splits: number[] };
/** A hundred points of one run, and its kilometre splits. No positions. */
export function trace(streams: { type: string; data: (number | null)[] }[]): Trace | null {
  const of = (t: string) => streams.find((s) => s.type === t)?.data ?? [], dist = of("distance") as number[], time = of("time") as number[], hr = of("heartrate"), alt = of("altitude");
  if (dist.length < 20 || time.length !== dist.length) return null;
  const n = Math.min(100, dist.length), pick = Array.from({ length: n }, (_, i) => Math.round((i / (n - 1)) * (dist.length - 1))), splits: number[] = [];
  for (let k = 1, j = 0, prev = time[0]; k * 1000 <= dist[dist.length - 1]; k++) { while (dist[j] < k * 1000) j++; const a = Math.max(0, j - 1), span = dist[j] - dist[a] || 1, at = time[a] + ((k * 1000 - dist[a]) / span) * (time[j] - time[a]); splits.push(Math.round(at - prev)); prev = at; }
  return { km: pick.map((i) => Math.round(dist[i] / 10) / 100), hr: pick.map((i) => hr[i] ?? null), up: pick.map((i) => (alt[i] == null ? null : Math.round(alt[i]!))), secs: pick.map((i) => time[i]), splits };
}
export async function traceOf(key: string, a: Activity): Promise<Trace | null> {
  const same = a.id.startsWith("i") ? a : (await recorded(key, a.who, a.day, a.day)).filter((x) => x.type === a.type).sort((x, y) => Math.abs(x.km - a.km) - Math.abs(y.km - a.km))[0];
  if (!same) return null;
  const s = await call(key, `/activity/${encodeURIComponent(same.id.slice(1))}/streams.json?types=time,distance,heartrate,altitude`);
  return Array.isArray(s) ? trace(s) : null;
}
