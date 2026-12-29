"use client";
import { useEffect, useState, type ReactNode } from "react";
import { hms } from "@/lib/paces";
import { planOps } from "@/lib/make";
import { Btn, Line, Sheet, Top, useC, uuid } from "./bits";
import { Setup, STEPS } from "./setup";
import { Widget } from "./widget";

/** Settings: every setup step again, the connections, and reminders. */
export function Me({ part, account }: { part?: string; account: ReactNode }) {
  const { d, today, send, go, say, check } = useC(), [ask, setAsk] = useState(part === "again"), [busy, setBusy] = useState(false), l = d.links[0], p = d.mine, n = part === undefined ? NaN : +part;
  if (n >= 0 && n <= 4) return <Setup only={n} done={() => go("me")} saved={() => go(n <= 3 ? "me/again" : "me")} />;
  const G = { none: "Not connected", ok: "Connected", key: "Key refused", away: "Not answering" };
  return <main><section><Top title="Settings" to="" /><h1>{d.me}</h1></section>
    <section><h2>Your answers</h2><div>{STEPS.slice(0, 5).map((s, i) => <Line key={s} l={s} v={i === 1 ? hms(p.goal.mins) : "Change"} onClick={() => go(`me/${i}`)} />)}</div><Btn kind="quiet" onClick={() => setAsk(true)}>Build my plan again</Btn></section>
    <section><h2>Your watch</h2><div><Line l="Garmin history" x="Runs, sleep, heart rate" v={l ? G[l.garmin] : ""} warn={l?.garmin === "key"} /><Line l="Sending sessions" x="Through intervals.icu" v={l ? G[l.watch] : ""} warn={l?.watch === "key"} />{l?.at && <Line l="Last checked" v={new Date(l.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} />}</div>{l && (l.garmin !== "none" || l.watch !== "none") && <Btn kind="soft" disabled={busy} onClick={async () => { setBusy(true); await check(); setBusy(false); say("Checked."); }}>{busy ? "Checking" : "Check now"}</Btn>}</section>
    {d.ai && <Spend />}
    <Remind />
    <Widget />
    <section><h2>Your account</h2>{account}</section>
    {ask && <Sheet label="Build the plan again" close={() => { setAsk(false); if (part) go("me"); }}><h2>Build the plan again from today?</h2><p className="ink">What you’ve done stays. Everything still to come is replaced, including sessions you moved.</p><Btn onClick={() => { send(planOps(d, p, today, uuid)); setAsk(false); go("week"); say("New plan, from today."); }}>Build it again</Btn><Btn kind="quiet" onClick={() => setAsk(false)}>Keep the plan I have</Btn></Sheet>}</main>;
}
/** What AI has cost both people together. */
function Spend() {
  const [s, setS] = useState<{ cents: number; limit: number } | null>(null);
  useEffect(() => { fetch("/api/coach").then(async (r) => { if (r.ok) setS(await r.json()); }).catch(() => {}); }, []);
  return s && <section><h2>AI this month</h2><div><Line l="Spent by both of you" x="Meal photos and the coach" v={"$" + (s.cents / 100).toFixed(2)} /><Line l="It stops by itself at" v={"$" + (s.limit / 100).toFixed(2)} /></div></section>;
}
type How = "" | "home" | "off" | "on" | "blocked" | "busy" | "failed";
const json = (method: string, body: object) => fetch("/api/phone", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
/** iPhones only allow notifications once the app is on the Home Screen. */
function Remind() {
  const [how, setHow] = useState<How>("");
  useEffect(() => { if (!("serviceWorker" in navigator)) return; if (!("PushManager" in window)) { if (/iPhone|iPad/.test(navigator.userAgent)) setHow("home"); return; } navigator.serviceWorker.getRegistration().then(async (r) => setHow((await r?.pushManager.getSubscription()) ? "on" : Notification.permission === "denied" ? "blocked" : "off")).catch(() => {}); }, []);
  async function on() {
    setHow("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setHow("blocked");
      const { key } = await (await fetch("/api/phone")).json(), reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw })), { endpoint, keys } = sub.toJSON();
      if (!(await json("POST", { endpoint, keys })).ok) { await sub.unsubscribe(); return setHow("failed"); }
      setHow("on");
    } catch { setHow("failed"); }
  }
  async function off() { setHow("busy"); try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (sub) { await json("DELETE", { endpoint: sub.endpoint }); await sub.unsubscribe(); } setHow("off"); } catch { setHow("on"); } }
  if (!how) return null;
  return <section><h2>Reminders</h2><p>{{ home: "Add this app to your Home Screen first: Share, then Add to Home Screen. Open it from there and come back here.", blocked: "Notifications are blocked for this app in your phone’s settings.", failed: "That didn’t work. Try once more.", on: "One each morning with the day’s session, and one on Sunday evening.", off: "One each morning with the day’s session, and one on Sunday evening.", busy: "One moment" }[how]}</p>{how === "on" ? <Btn kind="quiet" onClick={off}>Turn off</Btn> : how !== "home" && how !== "blocked" && <Btn disabled={how === "busy"} onClick={on}>Turn on</Btn>}</section>;
}
