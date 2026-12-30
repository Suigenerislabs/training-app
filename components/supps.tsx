"use client";
import { useState } from "react";
import { DAYS, plus, short, weekday } from "@/lib/days";
import { long } from "@/lib/paces";
import { beside, COMMON, ENOUGH, goal, MOST, taken, toggle, withOne, type Measure } from "@/lib/supps";
import { Btn, colour, Sheet, Tick, Top, useC, uuid } from "./bits";
import { INK, LINE, MUTE, SuppPic } from "./draw";

/** Grey pictures that light up when tapped. `small` puts up to four in a row. */
function Tiles({ day, small }: { day: string; small?: boolean }) {
  const { d, send } = useC(), list = d.mine.supps;
  return <div className={`supps ${small ? "small" : list.length === 3 || list.length > 4 ? "by3" : ""}`}>{list.map((n) => { const on = taken(d, n, day).length > 0; return <button type="button" key={n} aria-pressed={on} onClick={() => send(toggle(d, n, day, uuid()))}><SuppPic name={n} /><b>{n}</b>{on && <Tick on />}</button>; })}</div>;
}
/** The goal on the home page. It has its own tick and stays out of the three things, which decide the sun, the passes and the widget. */
export function SuppGoal() {
  const { d, today } = useC(), g = goal(d, today);
  return g && <div className="suppgoal"><div className="item"><Tick on={g.on} /><div><b>Take your supplements</b><small role="status">{g.on ? "All taken" : `${g.done} of ${g.of} taken. Tap each one as you go`}</small></div></div><Tiles day={today} small /></div>;
}
/** One tap for each supplement, on the day shown in the log. */
export function Supps({ day }: { day: string }) {
  const { d, go } = useC(), list = d.mine.supps, [edit, setEdit] = useState(false);
  return <section><div className="split"><h2>Supplements</h2>{list.length > 0 && <button type="button" className="link" onClick={() => setEdit(true)}>Change</button>}</div>
    {list.length ? <><Tiles day={day} /><Btn kind="soft" onClick={() => go("sleep")}>See them next to your sleep</Btn></>
      : <><p>Magnesium, omega 3, electrolytes, creatine. One tap a day, and nothing to count.</p><Btn kind="soft" onClick={() => setEdit(true)}>Choose yours</Btn></>}
    {edit && <Choose close={() => setEdit(false)} />}</section>;
}
function Choose({ close }: { close: () => void }) {
  const { d, send } = useC(), list = d.mine.supps, [text, setText] = useState(""), more = withOne(list, text), left = COMMON.flatMap((n) => (withOne(list, n) ? [n] : [])), set = (supps: string[]) => send([{ t: "me", data: { supps } }]);
  return <Sheet label="Your supplements" close={close}><h2>Which do you take?</h2><p>Add them once. Then tap each one in the log on the days you take it.</p>
    <div>{list.map((n) => <div className="line" key={n}><span>{n}</span><button type="button" className="link" aria-label={`Take ${n} off the list`} onClick={() => set(list.filter((x) => x !== n))}>Take off</button></div>)}{left.map((n) => <button type="button" className="line" key={n} onClick={() => set([...list, n])}><span>{n}</span><strong>Add</strong></button>)}</div>
    {list.length < MOST && <><label className="text" htmlFor="sn"><span>Something else</span><input id="sn" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} /></label><Btn kind="soft" disabled={!more} onClick={() => { if (more) set(more); setText(""); }}>Add it</Btn></>}
    <p>Taking one off the list keeps the days you ticked.</p><Btn onClick={close}>Done</Btn></Sheet>;
}

const NAMES: Record<Measure, string> = { sleep: "Slept", score: "Sleep score", hrv: "Heart rate variability", rest: "Resting heart rate" }, N = 28;
const show = (k: Measure, n: number) => (k === "sleep" ? long(n) : String(n));
/** The last four weeks of nights, with a dot under each night that followed a day you took it. */
function Nights() {
  const { d, today } = useC(), list = d.mine.supps, days = Array.from({ length: N }, (_, i) => plus(today, i - N + 1)), slept = days.map((day) => d.mornings.find((m) => m.who === d.me && m.day === day)?.sleep ?? null);
  const L = 26, w = (350 - L) / N, X = (i: number) => L + i * w, H = 120, top = Math.max(540, ...slept.map((x) => x ?? 0)), Y = (m: number) => H - (m / top) * (H - 8), row = 42, at = H + 26;
  const on = list.map((n) => days.map((day) => taken(d, n, plus(day, -1)).length > 0)), count = slept.filter((x) => x !== null).length;
  return <svg className="wide" viewBox={`0 0 350 ${at + list.length * row}`} role="img" aria-label={`Sleep on ${count} of the last ${N} nights. ${list.map((n, i) => `${n} taken before ${on[i].filter(Boolean).length} of them`).join(", ")}.`}>
    {[240, 480].map((m) => <g key={m}><path d={`M${L} ${Y(m)}H350`} stroke={LINE} /><text x={L - 5} y={Y(m) + 4} fontSize="13" textAnchor="end" fill={MUTE}>{m / 60}h</text></g>)}
    {slept.map((m, i) => m !== null && <rect key={days[i]} x={X(i) + 1} y={Y(m)} width={w - 2} height={H - Y(m)} fill={colour(d, d.me)}><title>{`${DAYS[weekday(days[i])]} ${short(days[i])}: ${long(m)}`}</title></rect>)}
    <path d={`M${L} ${H}H350`} stroke={MUTE} />
    {days.map((day, i) => weekday(day) === 0 && i < N - 3 && <text key={day} x={X(i)} y={H + 17} fontSize="13" fill={MUTE}>{short(day)}</text>)}
    {list.map((n, r) => <g key={n}><text x={L} y={at + r * row + 14} fontSize="14" fontWeight="700" fill={INK}>{n}</text>{on[r].map((yes, i) => <circle key={i} cx={X(i) + w / 2} cy={at + r * row + 27} r={yes ? 4.6 : 1.6} fill={yes ? INK : "#8aa5a8"} />)}</g>)}
  </svg>;
}
export function Sleep() {
  const { d, today, go } = useC(), list = d.mine.supps, any = d.mornings.some((m) => m.who === d.me && m.sleep !== null);
  return <main><section><Top title="Supplements and sleep" to="log" /><h1>What you took, and how you slept.</h1>
    {!list.length ? <><p>Choose your supplements in the log first.</p><Btn onClick={() => go("log")}>Go to the log</Btn></> : <><Nights /><p>{any ? "Each bar is a night, by the morning it ended. A big dot means you took it the day before." : "No sleep has come in from your watch yet. Your ticks are kept, and the nights fill in once it does."}</p></>}</section>
    {list.map((n) => { const b = beside(d, n, today); return <section key={n}><h2>{n}</h2>
      {b.sides.length ? <><div className="sides"><span /><small>Nights with</small><small>Without</small>{b.sides.map((s) => <div key={s.key}><span>{NAMES[s.key]}<small>{s.apart ? "Further apart than chance usually gives" : "Too close to tell apart"}</small></span><b>{show(s.key, s.yes)}</b><b>{show(s.key, s.no)}</b></div>)}</div><p>Averages from {b.yes} nights with and {b.no} without.</p></>
        : <p className="ink">{b.yes + b.no === 0 ? "Nothing to set side by side yet." : `So far ${b.yes} ${b.yes === 1 ? "night" : "nights"} with it and ${b.no} without.`} Averages show from {ENOUGH} of each.{b.yes >= ENOUGH && b.no < 3 ? " If you take it every day, that may never come, and that’s fine." : ""}</p>}</section>; })}
    {list.length > 0 && <section><div className="card"><strong>This can’t show that a supplement did it.</strong><p>Training, coffee, stress and late nights move sleep too, and often on the same days. A day you forgot to tick counts as a day without.</p></div></section>}</main>;
}
