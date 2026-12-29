"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { figure, loop, outline, PARTS, shows, type FigureKey, type Part } from "@/lib/figures";
import { INK } from "./draw";

const WIDE: Record<Part, number> = { arm2: 8, leg2: 11, foot2: 7, back: 16, belly: 16, head: 19, leg: 11, foot: 7, arm: 8, weight: 15 };
const still = () => matchMedia("(prefers-reduced-motion: reduce)");
const useStill = () => useSyncExternalStore((f) => { const m = still(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => still().matches, () => false);

/** One exercise, drawn. `at` holds it still at a point in the movement, 0 to 1; without it the figure moves. */
export function Figure({ k, c, at }: { k: FigureKey; c: string; at?: number }) {
  const f = figure(k), moving = at === undefined, run = useMemo(() => (moving ? loop(k) : null), [k, moving]), now = outline(k, at ?? 0), shade = `color-mix(in srgb, ${c} 62%, ${INK})`;
  const ink: Record<Part, string> = { arm2: shade, leg2: shade, foot2: shade, back: "#0b4a52", belly: "#0b4a52", head: c, leg: c, foot: c, arm: c, weight: INK };
  return <svg className="wide" viewBox={f.box} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M-20 142H230" stroke="#8fb0b2" strokeWidth="4" />{f.props?.map((p) => <rect key={`${p.x} ${p.y}`} x={p.x} y={p.y} width={p.w} height={p.h} fill="#b3cfcf" />)}
    {PARTS.filter((p) => (p !== "weight" || f.weight) && (p !== "belly" || f.poses[0].belly)).map((p) => <path key={p} d={now[p]} fill={p === "belly" ? ink[p] : "none"} stroke={ink[p]} strokeWidth={WIDE[p]} strokeLinecap="round" strokeLinejoin="round">{run && <animate attributeName="d" values={run.values[p]} keyTimes={run.times} dur={`${run.secs}s`} repeatCount="indefinite" />}</path>)}
  </svg>;
}
/** One exercise being done. Someone who turned movement off sees its start and end instead. */
export function Stage({ k, c }: { k: FigureKey; c: string }) { const calm = useStill(); return <div className={`stage ${calm ? "calm" : ""}`}>{calm ? <><Figure k={k} c={c} at={0} /><Figure k={k} c={c} at={1} /></> : <Figure k={k} c={c} />}</div>; }
/** A list of exercises. Tap one to see it done; only the open one moves. */
export function Moves({ items, c }: { items: [string, string][]; c: string }) {
  const [open, setOpen] = useState<string | null>(items[0][0]);
  return <div>{items.map(([name, dose]) => { const all = shows(name, dose), on = open === name; return <div className="move" key={name}>
    <button type="button" className="line" aria-expanded={on} onClick={() => setOpen(on ? null : name)}>{all[0] && <span className="thumb"><Figure k={all[0]} c={c} at={1} /></span>}<span>{name}<small>{dose}</small></span><svg className="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M4 8l8 8 8-8" /></svg></button>
    {on && <div className="shown">{all.map((k) => <div key={k}><Stage k={k} c={c} /><p className="ink">{all.length > 1 && <strong>{figure(k).name}. </strong>}{figure(k).how}</p></div>)}</div>}</div>; })}</div>;
}
