"use client";
import { useState } from "react";
import { DAYS, gap, plus, short, weekday } from "@/lib/days";
import { targets } from "@/lib/food";
import { bedtime, passes, plannedOn, three } from "@/lib/good";
import { signs } from "@/lib/load";
import { planOps } from "@/lib/make";
import { beats, detail, hms, isRun, long, parts, paces, title, zoneOf } from "@/lib/paces";
import { freeDays, scaled } from "@/lib/review";
import { headline, note, WORK } from "@/lib/words";
import { BLANK, is, type Op, type Session, type Thing } from "@/lib/types";
import { Btn, colour, num, other, Sheet, Stat, Tick, useC, uuid, toTop } from "./bits";
import { Icon, ONE, Pass, Scene, Shape, SKIES } from "./draw";
import { Moves } from "./figure";
import { Send } from "./send";
import { SuppGoal } from "./supps";

type S = Extract<Thing, { kind: "session" }>;
export function start(d: { acts: { who: string; day: string }[]; things: Thing[] }, who: string, today: string) { const mine = d.things.filter(is("session")).filter((t) => t.who === who && t.data.plan); return mine.length ? mine.reduce((a, t) => (t.day < a ? t.day : a), today) : today; }
export function Who({ sel, set }: { sel: string; set: (w: string) => void }) {
  const { d, today, go } = useC();
  return <div className="who">{d.people.map((p) => <button key={p} type="button" aria-pressed={p === sel} onClick={() => set(p)}><i style={{ background: p === sel ? colour(d, p) : "transparent", boxShadow: `inset 0 0 0 2.5px ${colour(d, p)}` }} />{p}</button>)}<span>{DAYS[weekday(today)]} {short(today)}</span><button type="button" className="cog" aria-label="Settings" onClick={() => go("me")}>{Icon.cog}</button></div>;
}
/** What to do, how long, and the heart rate to hold. */
export function Facts({ s, mine }: { s: Session; mine: boolean }) {
  const { d } = useC(), p = d.mine, zone = zoneOf(s), hr = mine && s.kind !== "strength" && s.kind !== "swim" && s.kind !== "other" ? beats(p.body, zone) : null, pace = paces(p), at = s.kind === "race" ? p.goal.mins / p.goal.km : s.kind === "half" ? pace.half : zone === "hard" ? pace.threshold : zone === "steady" ? pace.marathon : pace.easy;
  return <div className="stats"><Stat v={s.km ? `${s.km} km` : long(s.mins)} l={s.km ? `about ${long(s.mins)}` : "give or take"} />{hr && <Stat v={hr} l={s.reps ? "heart rate, hard parts" : "heart rate"} />}{mine && isRun(s.kind) && <Stat v={hms(at, true)} l="pace, a guide only" />}</div>;
}
export function Today() {
  const { d, send, today, go, say } = useC(), [who, setWho] = useState(d.me), [open, setOpen] = useState<"" | "move" | "not" | "wrong" | "care">(""), me = who === d.me, p = d.mine;
  const all = plannedOn(d.things, who, today), s = all.find((x) => !x.data.done) ?? all[0], c = colour(d, who), begun = start(d, who, today), goal = (me ? p.goal : d.theirs?.goal) ?? p.goal, total = Math.max(1, Math.ceil((gap(begun, goal.day) + 1) / 7)), week = Math.min(total, Math.floor(gap(begun, today) / 7) + 1);
  const items = three(d, d.me, p, today), count = (me ? items.filter((x) => x.on).length : all.length && all.every((x) => x.data.done) ? 3 : 1) as 0 | 1 | 2 | 3, night = count === 0, lift = me ? all.find((x) => x.data.kind === "strength") : undefined, sets = d.things.filter(is("lift")).filter((t) => t.who === d.me && t.day === today).length, you = other(d);
  const paused = me ? p.paused : d.theirs?.paused, sign = signs(d.mornings.filter((m) => m.who === d.me), today), feel = d.things.filter(is("feel")).find((t) => t.who === d.me && t.day === today), mark = (x: S, on: boolean) => { const o: Op = { t: "put", kind: "session", id: x.id, data: { done: on ? today : null, skip: false } }; send([o]); };
  const setFeel = (run: "good" | "sore" | "stop") => { send([{ t: "put", kind: "feel", id: feel?.id ?? uuid(), day: today, data: { run } }]); if (run === "stop") setOpen("wrong"); else say(run === "good" ? "Good. Noted." : "Noted. Next week stays softer."); };
  const h1 = paused ? (me ? "Paused. Nothing is lost." : `${who} is resting for now.`) : !me ? (s ? `${who}: ${title(s.data).replace(/^./, (x) => x.toLowerCase())}${s.data.done ? ", done" : ""}.` : `${who} rests today.`) : count === 3 && s ? "Sun’s up. That’s today done." : s?.data.done ? "That’s the training done." : headline(s?.data, p.gentle);
  const quick = me && <Quick />;
  return <main className={`today ${night ? "night" : ""}`}>
    <div className="sky" style={{ background: SKIES[count] }}><Who sel={who} set={(w) => { setWho(w); setOpen(""); }} /><h1>{h1}</h1></div>
    <Scene done={count} part={(week - 1) / Math.max(1, total - 1)} label={`Two runners on the road to the mountain, week ${week} of ${total}${me ? `, ${count} of 3 done today` : ""}`} />
    <section>
      {paused ? (me ? <><p className="ink">Your sessions are off your watch. When you come back, the plan starts again from what you can do then, not from where you stopped.</p><Btn onClick={() => { const kept = Math.max(0.5, 1 - gap(p.paused!, today) * 0.02), now = { ...p, paused: null, base: { ...p.base, weekly: p.base.weekly * kept, best: p.base.best * kept, longest: p.base.longest * kept } }; send([{ t: "me", data: { paused: null, base: now.base } }, ...planOps(d, now, today, uuid)]); say("Welcome back. The plan starts gently."); }}>I’m ready to start again</Btn></> : <p>Their plan is paused.</p>)
        : s ? <div className="sess"><Shape s={s.data} c={c} h={60} fill />{s.data.did ? <div className="stats"><Stat v={s.data.did.km ? `${s.data.did.km} km` : long(s.data.did.mins)} l={s.data.km ? `of ${s.data.km} planned` : "done"} />{s.data.did.hr && <Stat v={s.data.did.hr} l="average heart rate" />}{s.data.did.km > 0 && isRun(s.data.kind) && <Stat v={hms(s.data.did.mins / s.data.did.km, true)} l="a kilometre" />}</div> : <Facts s={s.data} mine={me} />}
          {me && !s.data.done && <p className="ink">{note(s.data, today, d.acts.filter((a) => a.who === d.me), p.gentle)}</p>}
          {me && !s.data.done && <Sent s={s} />}
          {me && !s.data.done && sign.off >= 2 && s.data.km > 0 && <div className="sun"><strong>You look tired this morning.</strong><p>Two of your three signs are off. A softer day now costs nothing.</p><Btn kind="quiet" onClick={() => { send([{ t: "put", kind: "session", id: s.id, data: { ...scaled(s.data, 0.7), ...(s.data.reps ? { kind: "easy" as const, reps: null } : {}) } }]); say("Made softer."); }}>Make today softer</Btn></div>}
          {s.data.did && <Btn kind="soft" onClick={() => go(`run/${s.data.did!.act}`)}>See the {s.data.kind === "ride" ? "ride" : isRun(s.data.kind) ? "run" : "session"}</Btn>}
          {lift && <Btn kind={lift === s && !s.data.done ? "" : "soft"} onClick={() => go("gym")}>{lift.data.done ? (sets ? "See what you lifted" : "Log your weights") : sets ? "Carry on with strength" : "Start strength"}</Btn>}
          {me && !s.data.done && <><div className="pair"><Btn kind="quiet" onClick={() => setOpen("move")}>Move it</Btn><Btn kind="quiet" onClick={() => setOpen("not")}>Not today</Btn></div>{(s.data.kind === "strength" || s.data.kind === "other" || s.data.kind === "swim" || d.links[0]?.garmin !== "ok") && <Btn kind={lift === s ? "quiet" : ""} onClick={() => mark(s, true)}>{lift === s ? "Done, without logging" : "Done"}</Btn>}</>}
          {me && s.data.done && !s.data.did && <button type="button" className="link" onClick={() => mark(s, false)}>Not done after all</button>}
          {me && !s.data.done && <Send s={s.data} />}
          {me && s.data.done && <div><h2>How did it feel?</h2><div className="pick" role="group" aria-label="Effort">{["Easy", "Fine", "Hard", "All out"].map((l, i) => <button key={l} type="button" aria-pressed={s.data.felt === i + 1} onClick={() => send([{ t: "put", kind: "session", id: s.id, data: { felt: i + 1 } }])}>{l}</button>)}</div></div>}
          {all.length > 1 && <p>Also today: {all.filter((x) => x !== s).map((x) => title(x.data)).join(", ")}</p>}</div>
        : me ? <p className="ink">Nothing planned. Walk, sleep, eat well. {tomorrow(d.things, d.me, today)}</p> : <p>Nothing planned for {who} today.</p>}
      {quick}
      {me && !paused && <div className="three"><h2>{count === 3 ? "All three." : "Three things. Then the sun is up."}</h2>{items.map((x) => x.key === "feel" ? <div className="item" key={x.key}><Tick on={x.on} /><div><b>{x.title}</b><small>{x.sub}</small><div className="pick" role="group" aria-label="How the run felt">{([["good", "Good"], ["sore", "Sore"], ["stop", "Not right"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={feel?.data.run === v} onClick={() => setFeel(v)}>{l}</button>)}</div></div></div>
        : <button type="button" className="item" key={x.key} disabled={x.auto} onClick={() => { if (x.key === "train") { if (s) mark(s, !s.data.done); return; } const t = d.things.filter(is("tick")).find((y) => y.who === d.me && y.day === today && y.data.what === x.key); send([t ? { t: "put", kind: "tick", id: t.id, gone: true } : { t: "put", kind: "tick", id: uuid(), day: today, data: { what: x.key as "care" | "bed" } }]); }}><Tick on={x.on} /><span><b>{x.title}</b><small>{x.sub}</small></span></button>)}<button type="button" className="link" onClick={() => setOpen("care")}>Show me the {p.gentle ? "twelve" : "ten"} minutes</button></div>}
      {me && <SuppGoal />}
      {me && !paused && <Passes />}
      {me && !paused && <div className="card"><strong>Something not right?</strong><p>Stop and walk home. The plan can wait, and it never asks you to make up a run.</p><Btn kind="quiet" onClick={() => setOpen("wrong")}>Pause my plan</Btn></div>}
    </section>
    {you && me && (() => { const t = plannedOn(d.things, you, today)[0], k = colour(d, you); return <button type="button" className="mate" onClick={() => { setWho(you); toTop(); }}><i style={{ background: k }} /><span><b>{you}</b>: {d.theirs?.paused ? "resting for now" : t ? `${title(t.data)}${t.data.done ? ", done" : ""}` : d.theirs?.ready ? "rest day" : "still to set up"}<small>{t && !t.data.done && t.data.time ? `From ${t.data.time}` : t?.data.did ? `${t.data.did.km || ""}${t.data.did.km ? " km" : long(t.data.did.mins)}` : "Tap to look"}</small></span>{t && <Shape s={t.data} c={k} h={32} />}</button>; })()}
    {open === "move" && s && <Move s={s} close={() => setOpen("")} />}
    {open === "not" && s && <Sheet label="Not today" close={() => setOpen("")}><h2>That’s fine.</h2><p className="ink">You don’t need to make it up. The plan carries on tomorrow.</p><Btn onClick={() => { send([{ t: "put", kind: "session", id: s.id, data: { skip: true } }]); setOpen(""); say("Left out.", [{ t: "put", kind: "session", id: s.id, data: { skip: false } }]); }}>Leave it out</Btn>{s.data.km > 0 && <Btn kind="quiet" onClick={() => { send([{ t: "put", kind: "session", id: s.id, data: { ...scaled(s.data, 0.5), kind: "easy", reps: null, goalKm: 0, strides: 0 } }]); setOpen(""); say("Half of it, easy."); }}>Do half, easy</Btn>}</Sheet>}
    {open === "wrong" && <Wrong close={() => setOpen("")} />}
    {open === "care" && <Sheet label="Exercises" close={() => setOpen("")}><Work k={p.gentle ? "gentle" : "care"} c={colour(d, d.me)} /></Sheet>}
  </main>;
}
const tomorrow = (things: Thing[], who: string, today: string) => { const t = plannedOn(things, who, plus(today, 1))[0]; return t ? `Tomorrow: ${title(t.data).toLowerCase().replace("km", "km")}, bed by ${bedtime(things, who, today)}.` : ""; };
export function Sent({ s }: { s: S }) {
  const { d } = useC(), l = d.links[0], name = d.mine.watch || "watch", can = isRun(s.data.kind) || s.data.kind === "ride";
  if (!can) return null;
  const t = l?.watch === "none" ? "Not on your watch yet: intervals.icu isn’t connected" : l?.watch === "key" ? "intervals.icu didn’t accept your key" : l?.sent.includes(s.id) ? `Sent to your ${name}. Sync the watch to fetch it` : `Goes to your ${name} within the hour`;
  return <p className="sent">{Icon.watch}<span>{t}</span></p>;
}
/** Also shown to friends, who have no account: no `useC` and no `/api` in here. */
export function Work({ k, c = ONE }: { k: "care" | "gentle" | "strength"; c?: string }) { const w = WORK[k]; return <><h2>{w.title}</h2><Moves items={w.items} c={c} /><p>Leave out anything that hurts.</p></>; }
export function Move({ s, close }: { s: S; close: () => void }) {
  const { d, send, today, say } = useC();
  return <Sheet label="Move it" close={close}><h2>Move {title(s.data).replace(/^./, (x) => x.toLowerCase())} to</h2><div>{freeDays(d, s, today).map((f) => <button type="button" className="line" key={f.day} onClick={() => { send([{ t: "put", kind: "session", id: s.id, day: f.day }]); close(); say(`Moved to ${DAYS[weekday(f.day)]}.`, [{ t: "put", kind: "session", id: s.id, day: s.day }]); }}><span>{DAYS[weekday(f.day)]} {short(f.day)}</span><small className={f.note === "Free" ? "" : "warn"}>{f.note}</small></button>)}</div></Sheet>;
}
export function Wrong({ close }: { close: () => void }) {
  const { d, send, today, say } = useC();
  return <Sheet label="Something not right" close={close}><h2>Stop here for today.</h2>
    <p className="ink"><strong>Chest pain, fainting, or breathless out of proportion:</strong> get help now. Call <a href="tel:112">112</a> from a cellphone.</p>
    {d.mine.gentle && <p className="ink"><strong>Scar pain, leaking, or a heavy or dragging feeling in the pelvis:</strong> no more running until you’ve seen a pelvic health physiotherapist.</p>}
    <p className="ink"><strong>Pain that changes how you run, or gets worse:</strong> see a physiotherapist before the next run.</p>
    <Btn onClick={() => { send([{ t: "me", data: { paused: today } }]); close(); say("Paused.", [{ t: "me", data: { paused: null } }]); }}>Pause my plan</Btn><Btn kind="quiet" onClick={close}>I’m fine, carry on</Btn></Sheet>;
}
function Passes() {
  const { d, today, go } = useC(), p = passes(d, d.me, d.mine, start(d, d.me, today), today);
  return <button type="button" className="passrow" onClick={() => go("year")}><span className="mini"><Pass label="" on={p.kept > 0} /></span><span><b>{p.kept ? `${p.kept} rest ${p.kept > 1 ? "passes" : "pass"} in your pocket.` : `${p.toGo} more good ${p.toGo > 1 ? "days earn" : "day earns"} a rest pass.`}</b> It covers a missed day, so one gap never sets you back.</span></button>;
}
export function useFood(day?: string) {
  const { d, today } = useC(), at = day ?? today, mine = d.things.filter((t) => t.who === d.me && t.day === at), eaten = mine.filter(is("food")), drunk = mine.filter(is("drink")).filter((t) => t.data.what === "water").reduce((a, t) => a + t.data.ml, 0), sum = (k: "kcal" | "p" | "c" | "f") => eaten.reduce((a, t) => a + t.data[k], 0);
  return { t: targets(d.mine, plannedOn(d.things, d.me, at).map((x) => x.data), plannedOn(d.things, d.me, plus(at, 1)).map((x) => x.data), at), eaten, drunk, kcal: sum("kcal"), p: sum("p"), c: sum("c"), f: sum("f"), coffee: mine.filter(is("drink")).filter((t) => t.data.what === "coffee").length };
}
export const litres = (ml: number) => String(Math.round(ml / 10) / 100);
function Quick() {
  const { d, send, today, go, say } = useC(), f = useFood(), food = d.mine.food;
  if (!food.water && food.aim === "off") return null;
  const Bar = ({ n }: { n: number }) => <span className="bar"><i style={{ width: `${Math.min(100, n * 100)}%` }} /></span>;
  return <div className="quick">{food.water && <button type="button" onClick={() => { const id = uuid(); send([{ t: "put", kind: "drink", id, day: today, data: { ...BLANK.drink, ml: 250 } }]); say("One glass.", [{ t: "put", kind: "drink", id, gone: true }]); }}><small>Water</small><span className="big s">{litres(f.drunk)} of {litres(f.t.water)} l</span><Bar n={f.drunk / f.t.water} /><b>Add a glass</b></button>}
    {food.aim !== "off" && <button type="button" onClick={() => go("log")}><small>Food</small><span className="big s">{food.aim === "quiet" ? `${f.eaten.length} logged` : f.t.kcal ? `${num(f.kcal)} of ${num(f.t.kcal)}` : num(f.kcal)}</span><Bar n={food.aim === "quiet" ? f.eaten.length / 4 : f.kcal / (f.t.kcal ?? 2200)} /><b>Snap or type</b></button>}</div>;
}
export const partsLine = (s: Session) => parts(s).filter((x) => x.part !== "recovery").map((x) => x.name);
export { detail };
