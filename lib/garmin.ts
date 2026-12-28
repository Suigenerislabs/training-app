// Garmin Connect Personal API: official, free and read-only. Each person has their own key.
// Reference client: https://github.com/garmin/connect-personal-api-python
import { plus } from "./days.ts";
import type { Activity, Morning, Profile } from "./types.ts";

const BASE = "https://personal.connectapi.garmin.com", TOKEN = "/personalapitoken-service/personal-api/personal-api-key/token";
const held = new Map<string, { token: string; exp: number }>();   // in memory only
export const forgetTokens = () => held.clear();   // for tests

export class Refused extends Error { how: "key" | "away"; constructor(how: "key" | "away") { super(how); this.how = how; } }
async function send(url: string | URL, init: RequestInit): Promise<Response> {
  try { return await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000) }); } catch { throw new Refused("away"); }
}
async function bearer(key: string, fresh = false): Promise<string> {
  const hit = held.get(key);
  if (!fresh && hit && hit.exp - Date.now() / 1000 > 3600) return hit.token;
  const res = await send(BASE + TOKEN, { method: "POST", headers: { Accept: "*/*", Authorization: `ApiKey ${key}` } });
  if (!res.ok) throw new Refused(res.status === 429 || res.status >= 500 ? "away" : "key");
  const token = (await res.text()).trim();
  let exp = 0; try { exp = Number(JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).exp) || 0; } catch {}
  held.set(key, { token, exp });
  return token;
}
export async function get(key: string, path: string, query: Record<string, string | number> = {}): Promise<unknown> {
  const url = new URL(BASE + path); for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
  const go = (t: string) => send(url, { headers: { Accept: "application/json", Authorization: `Bearer ${t}` } });
  let res = await go(await bearer(key));
  if (res.status === 401) res = await go(await bearer(key, true));
  if (res.status === 404 || res.status === 204) return null;
  if (!res.ok) throw new Refused(res.status === 401 || res.status === 403 ? "key" : "away");
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/* ---------- reading Garmin's answers ---------- */
type Row = Record<string, any>;
const num = (...v: unknown[]) => { const x = v.find((n) => typeof n === "number" && Number.isFinite(n) && n > 0); return x === undefined ? null : (x as number); };
/** The list of days or activities, wherever in the answer it sits. */
export function rows(x: unknown, has: string): Row[] {
  if (Array.isArray(x)) return x.length && x.every((r) => r && typeof r === "object") ? (x.some((r) => has in r) ? x : x.flatMap((r) => rows(r, has))) : [];
  if (!x || typeof x !== "object") return [];
  if (has in x) return [x as Row];
  return Object.values(x).flatMap((v) => (v && typeof v === "object" ? rows(v, has) : []));
}
export function typeOf(key: string): Activity["type"] {
  if (/strength|pilates|yoga|core/.test(key)) return "strength";
  if (/run/.test(key)) return "run";
  if (/cycl|bik|ride/.test(key)) return "ride";
  return /swim/.test(key) ? "swim" : "other";
}
/** Where the watch was never leaves Garmin: only these fields are kept. */
export function activity(a: Row, who: string): Activity | null {
  const start = String(a.startTimeLocal ?? ""), secs = num(a.movingDuration, a.duration);
  if (!a.activityId || !/^\d{4}-\d{2}-\d{2}/.test(start) || !secs) return null;
  const type = typeOf(String(a.activityType?.typeKey ?? a.activityType ?? ""));
  return { id: `g${a.activityId}`, who, day: start.slice(0, 10), time: start.slice(11, 16), type, name: String(a.activityName ?? "").slice(0, 120), km: Math.round((num(a.distance) ?? 0) / 10) / 100, mins: Math.round((type === "run" || type === "ride" ? secs : (num(a.duration) ?? secs)) / 6) / 10, hr: num(a.averageHR), maxHr: num(a.maxHR), up: num(a.elevationGain) };
}
const clockAt = (ms: unknown) => (typeof ms === "number" ? new Date(ms).toISOString().slice(11, 16) : typeof ms === "string" && /T\d\d:\d\d/.test(ms) ? ms.slice(11, 16) : null);
export function mornings(who: string, sleep: unknown, hrv: unknown, days: unknown): Morning[] {
  const by = new Map<string, Morning>(), at = (day: unknown) => { const d = String(day).slice(0, 10); if (!by.has(d)) by.set(d, { who, day: d, sleep: null, score: null, bed: null, hrv: null, hrvOk: null, rest: null, battery: null }); return by.get(d)!; };
  for (const r of rows(sleep, "calendarDate")) { const m = at(r.calendarDate), s = num(r.sleepTimeSeconds, r.totalSleepTimeInSeconds, r.durationInSeconds); m.sleep = s ? Math.round(s / 60) : null; m.score = num(r.sleepScores?.overall?.value, r.sleepScore, r.overallScore, r.sleepOverallScore); m.bed = clockAt(r.sleepStartTimestampLocal) ?? (typeof r.sleepStartTimestampGMT === "number" ? clockAt(r.sleepStartTimestampGMT + 7_200_000) : null); }
  for (const r of rows(hrv, "calendarDate")) { const m = at(r.calendarDate); m.hrv = num(r.lastNightAvg, r.lastNight, r.weeklyAvg); m.hrvOk = typeof r.status === "string" && !/NONE|NO_STATUS/i.test(r.status) ? /^BALANCED$/i.test(r.status) : null; }
  for (const r of rows(days, "calendarDate")) { const m = at(r.calendarDate); m.rest = num(r.restingHeartRate); m.battery = num(r.bodyBatteryAtWakeTime, r.bodyBatteryHighestValue); }
  return [...by.values()].filter((m) => /^\d{4}-\d{2}-\d{2}$/.test(m.day) && (m.sleep || m.hrv || m.rest || m.battery));
}
export async function activities(key: string, who: string, from: string, to: string): Promise<Activity[]> {
  const out: Activity[] = [];
  for (let start = 0; start < 1500; start += 100) {
    const got = rows(await get(key, "/activitylist-service/activities/search/activities", { startDate: from, endDate: to, start, limit: 100 }), "activityId");
    out.push(...got.map((a) => activity(a, who)).filter((a): a is Activity => !!a));
    if (got.length < 100) break;
  }
  return out;
}
/** Garmin allows 28 days at a time. */
export async function nights(key: string, who: string, from: string, to: string): Promise<Morning[]> {
  const out: Morning[] = [];
  for (let s = from; s <= to; s = plus(s, 28)) {
    const e = plus(s, 27) < to ? plus(s, 27) : to, q = { startDate: s, endDate: e };
    const [a, b, c] = await Promise.all([get(key, "/sleep-service/sleep/dailySleepSummariesByDate", q), get(key, `/hrv-service/hrv/daily/${s}/${e}`), get(key, "/usersummary-service/v2/dailysummaries", q)]);
    out.push(...mornings(who, a, b, c));
  }
  return out;
}
/** Height, weight, year of birth and heart rate limits, to fill in setup. Nothing else is kept. */
export async function body(key: string): Promise<Partial<Profile["body"]>> {
  const [set, zones] = await Promise.all([get(key, "/userprofile-service/userprofile/settings"), get(key, "/biometric-service/heartRateZones/v2")]);
  return found(set, zones);
}
export function found(set: unknown, zones: unknown): Partial<Profile["body"]> {
  const u = rows(set, "birthDate")[0] ?? rows(set, "weight")[0] ?? {}, all = rows(zones, "maxHeartRateUsed"), z = all.find((r) => /RUN/i.test(String(r.sport))) ?? all[0] ?? {}, kg = num(u.weight), born = Number(String(u.birthDate ?? "").slice(0, 4));
  return { kg: kg ? Math.round((kg > 400 ? kg / 1000 : kg) * 10) / 10 : null, cm: num(u.height), born: born > 1900 ? born : null, sex: /^f/i.test(String(u.gender)) ? "f" : /^m/i.test(String(u.gender)) ? "m" : null, maxHr: num(z.maxHeartRateUsed), restHr: num(z.restingHeartRateUsed), lthr: num(z.lactateThresholdHeartRateUsed, u.lactateThresholdHeartRate) };
}
