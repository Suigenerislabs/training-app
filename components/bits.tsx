"use client";
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Data, Op } from "@/lib/types";
import { INK, ONE, SUN, TWO } from "./draw";

export type Ctx = { d: Data; send: (ops: Op[]) => void; today: string; go: (to: string) => void; back: () => void; say: (text: string, undo?: Op[]) => void; check: () => Promise<void>; offline: boolean };
export const C = createContext<Ctx>(null!);
export const useC = () => useContext(C);
export const uuid = () => crypto.randomUUID();
/** The part of the screen that scrolls. The window itself never does. */
export const view = () => document.querySelector<HTMLElement>(".view");
export const toTop = () => { view()?.scrollTo(0, 0); };   // returns nothing on purpose: newer browsers hand back a promise, which an effect would take for its clean-up
/** Makes a change that adds or removes something further up, and keeps `el` where it is under the finger. */
export function still(el: Element, change: () => void) {
  const y = el.getBoundingClientRect().top, fix = () => { const by = el.getBoundingClientRect().top - y; if (by) view()?.scrollBy(0, by); };
  flushSync(change); fix(); requestAnimationFrame(fix);   // the second look is for browsers that also correct it themselves
}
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
