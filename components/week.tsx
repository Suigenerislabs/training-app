"use client";
import { useState } from "react";
import { DAYS, gap, LONG, monday, plus, short, weekday } from "@/lib/days";
import { swapOps } from "@/lib/make";
import { detail, hms, long, rows, title } from "@/lib/paces";
import { kmOf, ranOf, review, weekOf } from "@/lib/review";
import { BLANK, is, type Op, type Session, type SessionKind, type Thing } from "@/lib/types";
import { Btn, colour, other, Sheet, Tick, Top, useC, uuid } from "./bits";
import { Icon, Shape } from "./draw";
import { Send } from "./send";
import { Move, Sent, start, Work } from "./today";

type S = Extract<Thing, { kind: "session" }>;
export function Week() {
  const { d, today, go, send, say } = useC(), now = monday(today), [at, setAt] = useState(now), [open, setOpen] = useState<S | null>(null), [add, setAdd] = useState<string | null>(null), you = other(d), names = you ? [d.people[0], d.people[1]] : [d.me];
  const begun = monday(start(d, d.me, today)), total = Math.floor(gap(begun, monday(d.mine.goal.day)) / 7) + 1, n = Math.floor(gap(begun, at) / 7) + 1, lists = names.map((w) => weekOf(d.things, w, at)), mine = lists[names.indexOf(d.me)], hard = mine.find((s) => s.data.reps), check = mine.find((s) => s.data.kind === "half" || s.data.kind === "race"), live = open && (d.things.find((t) => t.id === open.id) as S | undefined);
  const head = n < 1 ? "Before the plan began." : check ? (check.data.kind === "race" ? "Race week." : `Week ${n} of ${total}. The half marathon check.`) : `Week ${n} of ${total}. ${hard ? "One hard run, the rest easy." : "All easy."}`;
  return <main className="week"><section><div className="flip"><button type="button" aria-label="Week before" onClick={() => setAt(plus(at, -7))}>{Icon.back}</button><span>{at === now ? "This week" : at === plus(now, 7) ? "Next week" : `${short(at)} to ${short(plus(at, 6))}`}</span><button type="button" aria-label="Week after" onClick={() => setAt(plus(at, 7))}>{Icon.next}</button></div><h1>{head}</h1><p>Wide means long. Tall means hard.{d.mine.home || d.theirs?.home ? " Runs and rides are set apart so one of you is home." : ""}</p></section>
    <div className={`grid n${names.length}`}><div className="row heads"><span />{names.map((w, i) => { const ran = ranOf(lists[i]), km = kmOf(lists[i]); return <span key={w}><i className="dot" style={{ background: colour(d, w) }} />{w}<b className="big s">{ran && at <= now ? `${ran} of ${km} km` : `${km} km`}</b></span>; })}</div>
      {Array.from({ length: 7 }, (_, i) => plus(at, i)).map((day, i) => { const cells = lists.map((l) => l.filter((s) => s.day === day)), a = cells[0]?.find((s) => s.data.kind !== "strength" && !s.data.done && !s.data.skip), b = cells[1]?.find((s) => s.data.kind !== "strength" && !s.data.done && !s.data.skip), both = a && b && a.data.time && b.data.time && (d.mine.home || d.theirs?.home) && day >= today;
        return <div className={`row ${day === today ? "now" : ""}`} key={day}><button type="button" className="day" aria-label={`Add something on ${LONG[i]}`} onClick={() => setAdd(day)}>{DAYS[i]}<b className="big s">{+day.slice(8)}</b></button>{cells.map((l, k) => <div key={k}>{l.length ? l.map((s) => <button type="button" key={s.id} className={`cell ${s.data.skip ? "skip" : ""}`} onClick={() => setOpen(s)}><Shape s={s.data} c={colour(d, s.who)} h={34} /><b>{title(s.data)}{s.data.done && <span className="ok"> ✓</span>}</b><small>{s.data.skip ? "Left out" : s.data.did ? `${s.data.did.km ? `${s.data.did.km} km, ` : ""}${long(s.data.did.mins)}` : [detail(s.data), both && s.data.time && !s.data.done ? `from ${s.data.time}` : ""].filter(Boolean).join(", ")}</small></button>) : <span className="none">Rest</span>}</div>)}
          {both && <p><button type="button" className="link" onClick={() => { send(swapOps(a, b)); say("Swapped who goes first."); }}>Swap who goes first</button></p>}</div>; })}</div>
    <section><Btn kind="soft" onClick={() => go("week/review")}>Do the Sunday review</Btn><Btn kind="quiet" onClick={() => setAdd(at === now ? today : at)}>Add something</Btn></section>
    {live && <Card s={live} close={() => setOpen(null)} />}{add && <Add day={add} close={() => setAdd(null)} />}</main>;
}
function Card({ s, close }: { s: S; close: () => void }) {
  const { d, send, today, go, say } = useC(), [move, setMove] = useState(false), mine = s.who === d.me, x = s.data, steps = rows(x);
  if (move) return <Move s={s} close={close} />;
  return <Sheet label={title(x)} close={close}><p>{mine ? "" : `${s.who}, `}{LONG[weekday(s.day)]} {short(s.day)}{x.time && !x.done ? `, from ${x.time}` : ""}</p><h2>{title(x)}</h2><Shape s={x} c={colour(d, s.who)} h={56} fill />
    {mine && x.kind === "strength" && s.day <= today && !d.mine.paused && <Btn onClick={() => go(s.day === today ? "gym" : `gym/${s.day}`)}>{d.things.some((t) => t.kind === "lift" && t.who === d.me && t.day === s.day) ? "See what you lifted" : "Log weights and reps"}</Btn>}
    {x.did ? <p className="ink">{x.did.km ? `${x.did.km} km in ` : ""}{long(x.did.mins)}{x.did.km && s.data.kind !== "ride" ? `, ${hms(x.did.mins / x.did.km, true)} a kilometre` : ""}{x.did.hr ? `, ${x.did.hr} average heart rate` : ""}.</p> : x.kind === "strength" && mine ? <Work k={d.mine.gentle ? "gentle" : "strength"} c={colour(d, d.me)} /> : <div>{steps.map(([a, b], i) => <div className="line" key={i}><span>{a}</span><small>{b}</small></div>)}</div>}
    {mine && !x.done && !x.skip && <Sent s={s} />}
    {x.did && <Btn kind="soft" onClick={() => go(`run/${x.did!.act}`)}>Look closer</Btn>}
    {mine && !x.done && <><label className="text" htmlFor="tm"><span>Start</span><input id="tm" type="time" value={x.time ?? "06:00"} onChange={(e) => e.target.value && send([{ t: "time", id: s.id, time: e.target.value }])} /></label>{s.day <= today && !x.skip && <Btn kind={x.kind === "strength" ? "quiet" : ""} onClick={() => { send([{ t: "put", kind: "session", id: s.id, data: { done: s.day } }]); close(); }}>Done</Btn>}<div className="pair">{x.kind !== "race" && <Btn kind="quiet" onClick={() => setMove(true)}>Move it</Btn>}<Btn kind="quiet" onClick={() => { const o = (skip: boolean): Op => ({ t: "put", kind: "session", id: s.id, data: { skip } }); send([o(!x.skip)]); close(); if (!x.skip) say("Left out.", [o(false)]); }}>{x.skip ? "Put it back" : "Leave it out"}</Btn></div></>}
    {mine && x.done && !x.did && <button type="button" className="link" onClick={() => send([{ t: "put", kind: "session", id: s.id, data: { done: null } }])}>Not done after all</button>}
    {mine && <Send s={x} />}
    {mine && !x.plan && <button type="button" className="link" onClick={() => { const { id, day, data } = s; send([{ t: "put", kind: "session", id, gone: true }]); close(); say("Removed.", [{ t: "put", kind: "session", id, day, data }]); }}>Remove</button>}</Sheet>;
}
const MORE: [string, SessionKind, number][] = [["Padel", "other", 90], ["Golf", "other", 240], ["Run", "easy", 40], ["Ride", "ride", 60], ["Swim", "swim", 40], ["Strength", "strength", 35], ["Walk", "other", 45], ["Something else", "other", 45]];
export function Add({ day, close }: { day: string; close: () => void }) {
  const { send, today, say } = useC(), [k, setK] = useState(0), [mins, setMins] = useState(90), [name, setName] = useState(""), [on, setOn] = useState(day), done = on <= today, [n, kind] = MORE[k];
  return <Sheet label="Add something" close={close}><h2>{done ? "What did you do?" : "What’s planned?"}</h2><div className="pick wrap" role="group" aria-label="Kind">{MORE.map(([l, , m], i) => <button key={l} type="button" aria-pressed={i === k} onClick={() => { setK(i); setMins(m); }}>{l}</button>)}</div>{n === "Something else" && <label className="text" htmlFor="nm"><span>Name</span><input id="nm" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>}
    <label className="text" htmlFor="dy"><span>Day</span><input id="dy" type="date" value={on} onChange={(e) => e.target.value && setOn(e.target.value)} /></label><div className="line"><span>How long</span><span className="step"><button type="button" aria-label="Less" onClick={() => setMins(Math.max(5, mins - (mins > 60 ? 15 : 5)))}>−</button><b>{long(mins)}</b><button type="button" aria-label="More" onClick={() => setMins(Math.min(720, mins + (mins >= 60 ? 15 : 5)))}>+</button></span></div>
    <Btn onClick={() => { const id = uuid(), data: Session = { ...BLANK.session, kind, mins, km: kind === "easy" ? Math.round(mins / 6 * 2) / 2 : 0, name: kind === "other" ? (n === "Something else" ? name.trim() || n : n) : null, done: done ? on : null }; send([{ t: "put", kind: "session", id, day: on, data }]); close(); say("Added.", [{ t: "put", kind: "session", id, gone: true }]); }}>{done ? "Log it" : "Add it"}</Btn></Sheet>;
}
const STEPS = ["Look back", "Next week"];
/** Two minutes on a Sunday: what happened, and at most three suggestions. */
export function Sunday() {
  const { d, send, today, go, say } = useC(), last = weekday(today) >= 5 ? monday(today) : plus(monday(today), -7), r = review(d, last), [off, setOff] = useState<Record<string, boolean>>({}), on = r.ideas.filter((i) => off[i.key] ?? i.on), you = other(d), sore = d.things.filter(is("feel")).filter((t) => t.who === d.me && t.day >= last && t.day <= plus(last, 6) && t.data.run === "sore").length, next = weekOf(d.things, d.me, plus(last, 7)), done = weekOf(d.things, d.me, last).filter((s) => s.data.done).length, count = weekOf(d.things, d.me, last).filter((s) => !s.data.skip).length;
  const head = !r.planned ? "Next week is ready." : r.next > r.planned + 1 ? `Next week goes up by ${r.next - r.planned}.` : r.next < r.planned - 1 ? "Next week is a lighter one." : "Next week stays about the same.";
  return <main className="setup"><header><Top title="Sunday review" to="week" /><div className="steps">{STEPS.map((s) => <i key={s} className="on" />)}</div><h1>{head}</h1><p>{r.planned ? `Last week: ${r.ran} of ${r.planned} km, ${done} of ${count} sessions.` : "There was no plan last week, so there’s nothing to look back on."}{sore ? ` ${sore} run${sore > 1 ? "s" : ""} left you sore.` : ""}</p></header>
    <div className="body">{r.ideas.length ? <div><h2>{r.ideas.length === 1 ? "One suggestion" : `${["", "", "Two", "Three"][r.ideas.length]} suggestions`}</h2>{r.ideas.map((i) => <label className="idea" key={i.key}><input type="checkbox" checked={off[i.key] ?? i.on} onChange={(e) => setOff({ ...off, [i.key]: e.target.checked })} /><span><b>{i.title}</b><small>{i.why}</small></span></label>)}</div> : <p className="ink">Nothing to change. Do the same again.</p>}
      <div><h2>Next week</h2>{next.map((s) => <div className="line" key={s.id}><span>{DAYS[weekday(s.day)]}<small>{title(s.data)}</small></span><Shape s={s.data} c={colour(d, d.me)} h={26} /></div>)}</div>{you && <p>{you} has a separate review, and neither changes the other’s week.</p>}</div>
    <footer><Btn onClick={() => { if (on.length) send(on.flatMap((i) => i.ops)); go("week"); say(on.length ? "Next week is changed, and on its way to your watch." : "Next week stays as it is."); }}>{on.length ? "Change next week" : "Leave next week as it is"}</Btn></footer></main>;
}
export { Tick };
