"use client";
import { rows, title } from "@/lib/paces";
import { sum, type Card } from "@/lib/friend";
import { note } from "@/lib/words";
import { D, Shape } from "./draw";
import { Work } from "./today";

/** One workout, for someone without an account. It knows only what the link says. */
export function Friend({ card }: { card: Card | null }) {
  if (!card) return <main className="door"><h1>This link is broken.</h1><p>Part of it may have been cut off. Ask for it to be sent again.</p></main>;
  const { s, list } = card;
  return <div className="app alone"><main><section><p>A workout for you</p><h1>{title(s)}</h1>{sum(card) && <p className="ink">{sum(card)}</p>}<Shape s={s} c={D} h={72} fill /></section>
    <section>{list ? <Work k={list} /> : <><div>{rows(s).map(([a, b], i) => <div className="line" key={i}><span>{a}</span><small>{b}</small></div>)}</div><p className="ink">{note(s, "", [], false)}</p><p>Stop if anything hurts.</p></>}</section></main></div>;
}
