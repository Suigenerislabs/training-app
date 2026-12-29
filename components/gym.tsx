"use client";
import { useEffect, useRef, useState } from "react";
import { DAYS, short, weekday } from "@/lib/days";
import { figure } from "@/lib/figures";
import { full, gym, heavier, lighter, offers, setsText, typed, type LiftThing, type Row } from "@/lib/gym";
import { BLANK, is, type Op } from "@/lib/types";
import { Btn, colour, Sheet, Switch, Tick, Top, useC, uuid } from "./bits";
import { Figure, Stage } from "./figure";

const MOST = 999;
/** Used standing up, between sets: big buttons, one exercise open at a time. */
export function Gym({ on }: { on?: string }) {
  const { d, today, go, send, say } = useC(), day = on && /^\d{4}-\d{2}-\d{2}$/.test(on) && on < today ? on : today, [added, setAdded] = useState<{ name: string; secs: boolean }[]>([]), rows = gym(d, day, added), [open, setOpen] = useState<string | null>(() => (rows.find((r) => !full(r)) ?? rows[0]).name), [add, setAdd] = useState(false);
  const lifts = d.things.filter(is("session")).filter((t) => t.who === d.me && t.day === day && t.data.kind === "strength"), s = lifts.find((t) => !t.data.done && !t.data.skip) ?? lifts.find((t) => t.data.done) ?? lifts[0], plan = rows.filter((r) => !r.extra), did = plan.filter(full).length, any = rows.some((r) => r.done), c = colour(d, d.me), title = day === today ? "Today" : `${DAYS[weekday(day)]} ${short(day)}`;
  if (d.mine.paused) return <main className="gym"><section><Top title={title} to="" /><h1>Paused. Nothing is lost.</h1><p className="ink">The gym can wait too. When you’re ready, start again from Today.</p><Btn onClick={() => go("")}>Go to Today</Btn></section></main>;
  const after = (r: Row) => { const i = rows.indexOf(r); return [...rows.slice(i + 1), ...rows.slice(0, i)].find((x) => !full(x)); };
  const finish = () => {
    const id = s?.id ?? uuid(), op: Op = s ? { t: "put", kind: "session", id, data: { done: day, skip: false } } : { t: "put", kind: "session", id, day, data: { ...BLANK.session, kind: "strength", mins: 35, done: day } };
    send([op]); go(day === today ? "" : "week"); say("That’s strength done.", [s ? { t: "put", kind: "session", id, data: { done: s.data.done, skip: s.data.skip } } : { t: "put", kind: "session", id, gone: true }]);
  };
  return <main className="gym"><section><Top title={title} to={day === today ? "" : "week"} /><h1>{did === plan.length ? "That’s all of it." : any ? `${did} of ${plan.length} done.` : "Strength. Slow and tidy beats heavy."}</h1>{!s && !any && <p className="ink">None was planned {day === today ? "today" : "that day"}. You can still log what you do.</p>}<p>Leave out anything that hurts.</p></section>
    <section><div>{rows.map((r) => <div className="move" key={r.name}><button type="button" className="line" aria-expanded={open === r.name} onClick={() => setOpen(open === r.name ? null : r.name)}>{r.moves[r.pick].figure && <span className="thumb"><Figure k={r.moves[r.pick].figure!} c={c} at={1} /></span>}<span>{r.name}<small>{sum(r)}</small></span>{r.done > 0 && (full(r) ? <Tick on /> : <b>{r.done}/{r.sets}</b>)}</button>
      {open === r.name && <Entry key={r.name} r={r} day={day} c={c} next={after(r)} go={(x) => setOpen(x.name)} />}</div>)}</div>
      <Btn kind="soft" onClick={() => setAdd(true)}>Add an exercise</Btn>
      {s?.data.done ? <p className="ink">This session is marked as done. You can still change it here.</p> : (s || any) && <Btn kind={did === plan.length ? "" : "quiet"} onClick={finish}>Finish the session</Btn>}<p>Only you see your weights.</p></section>
    {add && <Add close={() => setAdd(false)} day={day} rows={rows} put={(x) => { const has = rows.find((r) => r.moves.some((m) => m.name.toLowerCase() === x.name.toLowerCase())); if (!has) setAdded([...added, x]); setOpen(has?.name ?? x.name); setAdd(false); }} />}</main>;
}
const sum = (r: Row) => (r.done ? r.moves.filter((m) => m.today.length).map((m) => `${r.moves.length > 1 ? `${m.name}: ` : ""}${setsText(m.today.map((t) => t.data))}`).join(". ") : r.dose || "Added by you");
/** One exercise: last time, the sets so far, and one button to log the next. */
function Entry({ r, day, c, next, go }: { r: Row; day: string; c: string; next: Row | undefined; go: (r: Row) => void }) {
  const [at, setAt] = useState(r.pick), m = r.moves[at], box = useRef<HTMLDivElement>(null);
  // The one above has just closed, which can leave this one out of sight.
  useEffect(() => { const row = box.current!.parentElement!, y = row.getBoundingClientRect().top; if (y < 0 || y > innerHeight * 0.5) row.scrollIntoView(); }, []);
  return <div className="lift" ref={box}>{r.moves.length > 1 && <div className="pick" role="group" aria-label="Which one">{r.moves.map((x, i) => <button key={x.name} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.name}</button>)}</div>}
    {r.dose && r.done > 0 && <p className="ink">Do {r.dose}</p>}{m.last && <p className="ink">Last time, {short(m.last.day)}: <strong>{setsText(m.last.sets)}</strong></p>}
    <Sets key={m.name} r={r} m={m} day={day} next={next} go={go} />
    {m.figure && <><Stage k={m.figure} c={c} /><p className="ink">{figure(m.figure).how}</p></>}</div>;
}
function Sets({ r, m, day, next, go }: { r: Row; m: Row["moves"][number]; day: string; next: Row | undefined; go: (r: Row) => void }) {
  const { send, say } = useC(), [kg, setKg] = useState(String(m.next.kg)), [n, setN] = useState(String(m.next.n)), [fix, setFix] = useState<LiftThing | null>(null), K = typed(kg, 500, false), N = typed(n, MOST, true), ok = K !== null && N !== null && N > 0, by = r.secs ? 5 : 1, all = full(r);
  const show = (x: { kg: number; n: number }) => { setKg(String(x.kg)); setN(String(x.n)); }, shut = () => { setFix(null); if (m.today.length) show(m.today.at(-1)!.data); };
  const log = () => { if (!ok) return; send([{ t: "put", kind: "lift", id: uuid(), day, data: { name: m.name, kg: r.weight ? K : 0, n: N, secs: r.secs, at: Date.now() } }]); };
  const save = () => { if (!ok || !fix) return; send([{ t: "put", kind: "lift", id: fix.id, data: { kg: K, n: N } }]); setFix(null); };
  const drop = () => { if (!fix) return; const { id, data } = fix; send([{ t: "put", kind: "lift", id, gone: true }]); shut(); say("Set removed.", [{ t: "put", kind: "lift", id, day, data }]); };
  return <>{m.today.length > 0 && <div className="pick wrap" role="group" aria-label="Sets so far. Tap one to change it">{m.today.map((t) => <button key={t.id} type="button" aria-pressed={fix?.id === t.id} onClick={() => { if (fix?.id === t.id) shut(); else { setFix(t); show(t.data); } }}>{setsText([t.data])}</button>)}</div>}
    {r.weight && <Dial l="Weight, kg" unit="weight" v={kg} set={setKg} less={() => setKg(String(lighter(K ?? 0)))} more={() => setKg(String(heavier(K ?? 0)))} hint={K === 0 ? "0 is your own body weight" : ""} mode="decimal" />}
    <Dial l={`${r.secs ? "Seconds" : "Reps"}${r.side ? ", each side" : ""}`} unit={r.secs ? "seconds" : "reps"} v={n} set={setN} less={() => setN(String(Math.max(1, (N ?? 1) - by)))} more={() => setN(String(Math.min(MOST, (N ?? 0) + by)))} mode="numeric" />
    {fix ? <div className="pair"><Btn disabled={!ok} onClick={save}>Save this set</Btn><Btn kind="quiet" onClick={drop}>Remove it</Btn></div>
      : <>{all && next && <Btn onClick={() => go(next)}>Next: {next.name}</Btn>}<Btn kind={all ? "quiet" : "hot"} disabled={!ok} onClick={log}>{all && r.sets ? "Log one more set" : r.sets === 1 ? "Log it" : `Log set ${r.done + 1}${r.sets ? ` of ${r.sets}` : ""}`}</Btn></>}</>;
}
function Dial({ l, unit, v, set, less, more, hint, mode }: { l: string; unit: string; v: string; set: (v: string) => void; less: () => void; more: () => void; hint?: string; mode: "decimal" | "numeric" }) {
  return <div className="dial"><span id={`d-${unit}`}>{l}{hint && <small>{hint}</small>}</span><div><button type="button" aria-label={`Less ${unit}`} onClick={less}>−</button><input aria-labelledby={`d-${unit}`} inputMode={mode} enterKeyHint="done" autoComplete="off" maxLength={6} value={v} onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /><button type="button" aria-label={`More ${unit}`} onClick={more}>+</button></div></div>;
}
function Add({ close, day, rows, put }: { close: () => void; day: string; rows: Row[]; put: (x: { name: string; secs: boolean }) => void }) {
  const { d } = useC(), [name, setName] = useState(""), [secs, setSecs] = useState(false), list = offers(d, day, rows);
  return <Sheet label="Add an exercise" close={close}><h2>Add an exercise</h2>{list.length > 0 && <div className="pick wrap" role="group" aria-label="Exercises">{list.map((x) => <button key={x.name} type="button" onClick={() => put(x)}>{x.name}</button>)}</div>}
    <label className="text" htmlFor="xn"><span>{list.length ? "Or type its name" : "Its name"}</span><input id="xn" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label><Switch l="Count seconds" s="For something you hold, not repeat" on={secs} set={setSecs} />
    <Btn disabled={!name.trim()} onClick={() => put({ name: name.trim(), secs })}>Add it</Btn></Sheet>;
}
