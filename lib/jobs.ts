// Everything that happens after an answer has gone out, or at its own time.
import "server-only";
import { send } from "@vercel/queue";
import * as webpush from "web-push";
import { moment, today } from "./clock.ts";
import { date, plus } from "./days.ts";
import { db } from "./db.ts";
import { plannedOn } from "./good.ts";
import { people } from "./people.ts";
import { detail, title } from "./paces.ts";
import { bump, type Query } from "./store.ts";
import { sessionsOf, syncOne } from "./sync.ts";

export type Job = { kind: "tick" | "morning" | "review"; day: string; due: number };
type Phone = { endpoint: string; who: string; keys: { p256dh: string; auth: string } };
const TOPIC = "training", HOUR = 3_600_000;
const q: Query = (s, p) => db().query(s, p);

/** Queues the next two days. Asking twice is harmless: each job has a key, and `sent` is the last word. */
export async function plan() {
  const t = today(), now = Date.now();
  for (const day of [t, plus(t, 1), plus(t, 2)]) for (const [kind, at] of [["tick", "03:40"], ["morning", "04:45"], ["review", "18:00"]] as const) {
    const due = moment(day, at); if (due <= now || (kind === "review" && date(day).getDay() !== 0)) continue;
    const wait = Math.round((due - now) / 1000);
    await send<Job>(TOPIC, { kind, day, due }, { delaySeconds: wait, retentionSeconds: wait + 7200, idempotencyKey: `${kind}-${day}` });
  }
}
let kicked = "";
/** Starts the nightly job if it is not running, for instance on the first day. */
export async function wake() {
  const t = today(); if (kicked === t) return; kicked = t;
  const { rows } = await q("insert into sent (key) values ($1) on conflict do nothing returning key", [`plan-${t}`]);
  if (rows.length) try { await plan(); } catch (e) { kicked = ""; await q("delete from sent where key = $1", [`plan-${t}`]); throw e; }
}
let checked = 0;
/** At most every ten minutes, unless a plan changed or someone asked. */
export async function watches(now = false) {
  if (!now && Date.now() - checked < 600_000) return;
  checked = Date.now();
  const c = await db().connect(), one: Query = (s, p) => c.query(s, p);
  try {
    if (!(await one("select pg_try_advisory_lock(727385) as ok")).rows[0].ok) return void (checked = 0);
    try { for (const who of people()) if (await syncOne(one, who, today())) await bump(one); } finally { await one("select pg_advisory_unlock(727385)"); }
  } finally { c.release(); }
}
export async function pushKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const read = async () => (await q("select value from app_keys where name = 'push'")).rows[0]?.value as string | undefined;
  let v = await read();
  if (!v) { await q("insert into app_keys (name, value) values ('push', $1) on conflict do nothing", [JSON.stringify(webpush.generateVAPIDKeys())]); v = (await read())!; }
  return JSON.parse(v);
}
export async function notify(p: Phone, msg: { title: string; body: string; url: string; tag: string }) {
  const k = await pushKeys(), host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  try { await webpush.sendNotification({ endpoint: p.endpoint, keys: p.keys }, JSON.stringify(msg), { TTL: 3600, urgency: "high", timeout: 10_000, vapidDetails: { subject: `https://${host ?? "example.com"}`, ...k } }); }
  catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await q("delete from phones where endpoint = $1", [p.endpoint]); else throw e; }
}
/** Called by the queue at the due time, perhaps twice. */
export async function run(j: Job) {
  if (j.kind === "tick") { await watches(true); await plan(); await q("delete from sent where at < now() - interval '14 days'"); return; }
  if (Date.now() - j.due > 2 * HOUR) return;
  let failed: unknown;
  for (const p of (await q("select endpoint, who, keys from phones")).rows as Phone[]) {
    if ((await q("select 1 from people where who = $1 and profile->>'paused' is not null", [p.who])).rows.length) continue;
    const todays = plannedOn(await sessionsOf(q, p.who, j.day, j.day), p.who, j.day), msg = j.kind === "review" ? { title: "Sunday review", body: "Two minutes: how last week went, and what next week looks like.", url: "/#week/review" } : todays.length ? { title: todays.map((s) => title(s.data)).join(" and "), body: todays.map((s) => [s.data.time, detail(s.data)].filter(Boolean).join(", ")).join(". "), url: "/" } : null;
    if (!msg) continue;
    const key = `${j.kind}-${j.day}-${p.endpoint}`;
    if (!(await q("insert into sent (key) values ($1) on conflict do nothing returning key", [key])).rows.length) continue;
    try { await notify(p, { ...msg, tag: j.kind }); } catch (e) { failed = e; await q("delete from sent where key = $1", [key]); }
  }
  if (failed) throw failed;
}
