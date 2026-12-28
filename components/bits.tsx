"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { linkFor } from "@/lib/friend";
import type { Data, Op, Session } from "@/lib/types";
import { INK, ONE, SUN, TWO } from "./draw";

export type Ctx = { d: Data; send: (ops: Op[]) => void; today: string; go: (to: string) => void; back: () => void; say: (text: string, undo?: Op[]) => void; check: () => Promise<void>; offline: boolean };
export const C = createContext<Ctx>(null!);
export const useC = () => useContext(C);
export const uuid = () => crypto.randomUUID();
export const colour = (d: Data, who: string) => (d.people.indexOf(who) === 1 ? TWO : ONE);
export const other = (d: Data) => d.people.find((p) => p !== d.me) ?? null;
export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " ");

export function Btn({ children, onClick, kind = "", disabled, type = "button", href }: { children: ReactNode; onClick?: () => void; kind?: string; disabled?: boolean; type?: "button" | "submit"; href?: string }) {
  return href ? <a className={`btn ${kind}`} href={href}>{children}</a> : <button type={type} className={`btn ${kind}`} onClick={onClick} disabled={disabled}>{children}</button>;
}
export const Tick = ({ on }: { on: boolean }) => <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="tick"><circle cx="14" cy="14" r="12.5" fill={on ? SUN : "none"} stroke={on ? SUN : "currentColor"} strokeWidth="2" />{on && <path d="M8.5 14.5l4 4 7.5-8.5" fill="none" stroke={INK} strokeWidth="2.6" />}</svg>;
export const Stat = ({ v, l, small }: { v: ReactNode; l: string; small?: boolean }) => <div className="stat"><span className={`big ${small ? "s" : ""}`}>{v}</span><span>{l}</span></div>;
export const Line = ({ l, v, x, warn, onClick }: { l: string; v: ReactNode; x?: string; warn?: boolean; onClick?: () => void }) => { const body = <><span>{l}{x && <small>{x}</small>}</span><b className={warn ? "warn" : ""}>{v}</b></>; return onClick ? <button type="button" className="line" onClick={onClick}>{body}</button> : <div className="line">{body}</div>; };
export function Choice<T extends string>({ name, value, of, set }: { name: string; value: T | null; of: [T, string][]; set: (v: T) => void }) {
  return <fieldset className="choice"><legend className="hide">{name}</legend>{of.map(([v, l]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => set(v)} /><span>{l}</span></label>)}</fieldset>;
}
export const Switch = ({ l, s, on, set, off }: { l: string; s?: string; on: boolean; set?: (v: boolean) => void; off?: boolean }) => <label className="switch"><span>{l}{s && <small>{s}</small>}</span><input type="checkbox" role="switch" checked={on} disabled={off} onChange={(e) => set?.(e.target.checked)} /></label>;
export function Step({ v, less, more, l }: { v: ReactNode; less: () => void; more: () => void; l: string }) { return <span className="step"><button type="button" aria-label={`Less, ${l}`} onClick={less}>−</button><b>{v}</b><button type="button" aria-label={`More, ${l}`} onClick={more}>+</button></span>; }
export const Pick = <T extends string | number>({ of, value, set, label }: { of: [T, string][]; value: T | null; set: (v: T) => void; label: string }) => <div className="pick" role="group" aria-label={label}>{of.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)}>{l}</button>)}</div>;
/** A number box that may be empty. */
export function Num({ id, l, v, set, unit, step = "any", min, max }: { id: string; l: string; v: number | null; set: (n: number | null) => void; unit?: string; step?: string; min?: number; max?: number }) {
  return <label className="num" htmlFor={id}><span>{l}</span><input id={id} type="number" inputMode="decimal" step={step} min={min} max={max} defaultValue={v ?? ""} onBlur={(e) => { const n = e.target.value === "" ? null : +e.target.value; if (n !== null && ((min !== undefined && n < min) || (max !== undefined && n > max))) { e.target.value = v === null ? "" : String(v); return; } set(n); }} />{unit && <i>{unit}</i>}</label>;
}
/** A panel that slides up. */
export function Sheet({ children, close, label }: { children: ReactNode; close: () => void; label: string }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} aria-label={label} onClose={(e) => { if (e.target === box.current) close(); }} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}><div className="sheet"><button type="button" className="shut" aria-label="Close" onClick={() => box.current?.close()}>×</button>{children}</div></dialog>;
}
export function Top({ title, to }: { title: string; to?: string }) { const { back, go } = useC(); return <div className="top"><button type="button" aria-label="Back" onClick={() => (to ? go(to) : back())}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button><span>{title}</span></div>; }
/** Sends one workout to a friend, by whatever the phone shares with. */
export function Send({ s }: { s: Session }) {
  const { d, say } = useC(), [open, setOpen] = useState(false), url = linkFor(s, d.mine.gentle);
  const share = async () => {
    const full = new URL(url, location.origin).href;
    if (navigator.share) { try { await navigator.share({ url: full }); setOpen(false); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(full); setOpen(false); say("Link copied. Paste it in a message."); } catch { say("Couldn’t share it. Open the page and copy its address."); }
  };
  return <><button type="button" className="link" onClick={() => setOpen(true)}>Send to a friend</button>{open && <Sheet label="Send to a friend" close={() => setOpen(false)}><h2>Send to a friend</h2><p className="ink">They get a page with this workout, and don’t need an account. It leaves out your name, the day, your heart rate and your pace.</p><p>If you change the workout later, send it again.</p><Btn onClick={() => void share()}>Send the link</Btn><a className="btn quiet" href={url} target="_blank" rel="noreferrer">See what they’ll see</a></Sheet>}</>;
}
