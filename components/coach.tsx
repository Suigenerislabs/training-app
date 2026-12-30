"use client";
import { useEffect, useRef, useState } from "react";
import { DAYS, short, weekday } from "@/lib/days";
import { scaled } from "@/lib/review";
import { is, type Op, type Session } from "@/lib/types";
import { Btn, colour, useC } from "./bits";
import { Shape } from "./draw";

type Change = { id: string; day: string | null; km: number | null; easy: boolean; skip: boolean };
type Turn = { me: boolean; text: string; changes?: Change[]; stop?: boolean; settled?: "made" | "kept" };
const KEY = "coach-1", TRY = ["Am I on track for my goal?", "My legs are heavy. Can today wait?", "What should I eat before Sunday’s long run?"];
const changed = (s: Session, c: Change): Session => ({ ...s, ...(c.easy ? { kind: "easy" as const, reps: null, goalKm: 0 } : {}), ...(c.km ? scaled(c.easy ? { ...s, goalKm: 0 } : s, c.km / Math.max(1, s.km)) : {}), skip: c.skip });
export function Coach() {
  const { d, send, today, say, offline, go } = useC(), [talk, setTalk] = useState<Turn[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [oops, setOops] = useState(""), end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); if (s?.who === d.me) setTalk(s.talk); } catch {} }, [d.me]);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify({ who: d.me, talk })); } catch {} if (talk.length) end.current?.scrollIntoView({ block: "end" }); }, [talk, d.me]);
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    const before = talk, next = [...talk, { me: true, text: q.trim().slice(0, 1500) }]; setTalk(next); setText(""); setBusy(true); setOops("");
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ talk: next.slice(-7).map(({ me, text }) => ({ me, text })) }), signal: AbortSignal.timeout(60_000) });
      if (res.ok) { const r = await res.json(); setTalk([...next, { me: false, text: r.answer.slice(0, 4000), changes: r.changes, stop: r.stop }]); }
      else { setTalk(before); setText(q); setOops(res.status === 429 && (await res.json().catch(() => ({}))).why === "month" ? "This month’s AI limit is used up, so nothing more is spent. The coach is back on the 1st." : res.status === 429 ? "That’s the day’s limit for questions. Back tomorrow." : res.status === 503 ? "The coach isn’t switched on yet. It needs an Anthropic key in Vercel." : "No answer that time. Try again."); }
    } catch { setTalk(before); setText(q); setOops("No signal. Try again when you’re back."); }
    setBusy(false);
  }
  const settle = (i: number, how: "made" | "kept") => setTalk(talk.map((t, j) => (j === i ? { ...t, settled: how } : t))), find = (id: string) => d.things.filter(is("session")).find((t) => t.id === id && t.who === d.me);
  return <main className="coach"><section><h1>Ask about your own training.</h1><p>It reads your sessions, sleep and plan, and says which number it used.</p></section>
    <section className="talk">{!talk.length && <div className="tries">{TRY.map((q) => <Btn key={q} kind="soft" onClick={() => ask(q)}>{q}</Btn>)}</div>}
      {talk.map((t, i) => t.me ? <p key={i} className="mine" style={{ background: colour(d, d.me) }}>{t.text}</p> : <div key={i} className="said">{t.text.split(/\n+/).filter(Boolean).map((x, k) => <p key={k} className="ink">{x}</p>)}
        {t.stop && !d.mine.paused && <Btn kind="quiet" onClick={() => { send([{ t: "me", data: { paused: today } }]); say("Paused.", [{ t: "me", data: { paused: null } }]); }}>Pause my plan</Btn>}
        {!!t.changes?.length && (() => { const list = t.changes.map((c) => ({ c, s: find(c.id) })).filter((x) => x.s && !x.s.data.done); if (!list.length) return null; return <div className="offer">{list.map(({ c, s }) => { const n = changed(s!.data, c), day = c.day ?? s!.day; return <div key={c.id}><b>{DAYS[weekday(day)]}<small>{short(day)}</small></b>{c.skip ? <span>Left out</span> : <Shape s={n} c={colour(d, d.me)} h={32} per={1.6} />}<small>{c.skip ? "" : `${n.kind === "easy" ? "Easy" : n.reps ? "Hard" : n.kind === "long" ? "Long" : ""} ${n.km ? `${n.km} km` : `${n.mins} min`}`}</small></div>; })}
          {t.settled ? <p>{t.settled === "made" ? "Changed. Your watch follows within the hour." : "Kept as it was."}</p> : <><div className="pair"><Btn onClick={() => { const ops: Op[] = list.map(({ c, s }) => { const { kind, km, mins, reps, goalKm, skip } = changed(s!.data, c); return { t: "put", kind: "session", id: s!.id, ...(c.day ? { day: c.day } : {}), data: { kind, km, mins, reps, goalKm, skip } }; }), undo: Op[] = list.map(({ s }) => ({ t: "put", kind: "session", id: s!.id, day: s!.day, data: s!.data })); send(ops); settle(i, "made"); say("Changed.", undo); }}>Make the change</Btn><Btn kind="quiet" onClick={() => settle(i, "kept")}>Keep it</Btn></div><p>Your plan and watch change only when you tap.</p></>}</div>; })()}</div>)}
      {busy && <p role="status" className="busy">Looking at your numbers</p>}{oops && <p className="warn" role="alert">{oops}</p>}{!d.ai && !oops && <p>The coach switches on once there’s an Anthropic key in Vercel. The <button type="button" className="link" onClick={() => go("week/review")}>Sunday review</button> works without it.</p>}<div className="end" ref={end} /></section>
    <form className="ask" onSubmit={(e) => { e.preventDefault(); void ask(text); }}><label className="hide" htmlFor="q">Your question</label><input id="q" autoComplete="off" maxLength={1500} placeholder="Ask about your training" value={text} onChange={(e) => setText(e.target.value)} /><Btn type="submit" disabled={busy || offline || !text.trim()}>Ask</Btn></form></main>;
}
