"use client";
import { rows, title } from "@/lib/paces";
import { sum, type Card } from "@/lib/friend";
import { note } from "@/lib/words";
import { D, Shape } from "./draw";
import { Work } from "./today";

/** The workout itself, the same on the friend's page and in the sender's preview. */
export function Workout({ card }: { card: Card }) {
  const { s, list } = card;
  return <><p>A workout for you</p><h1>{title(s)}</h1>{sum(card) && <p className="ink">{sum(card)}</p>}<Shape s={s} c={D} h={72} fill />
    {list ? <div className="work"><Work k={list} /></div> : <><div>{rows(s).map(([a, b], i) => <div className="line" key={i}><span>{a}</span><small>{b}</small></div>)}</div><p className="ink">{note(s, "", [], false)}</p><p>Stop if anything hurts.</p></>}</>;
}
/** One workout, for someone without an account. It knows only what the link says. */
export function Friend({ card }: { card: Card | null }) {
  if (!card) return <main className="door"><h1>This link is broken.</h1><p>Part of it may have been cut off. Ask for it to be sent again.</p></main>;
  return <div className="app alone"><main><section><Workout card={card} /></section></main></div>;
}
