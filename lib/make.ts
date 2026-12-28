// Turns a plan into changes for the phone to send, with start times that fit around the other person.
import { gap } from "./days.ts";
import { apart, buildPlan, usualTime } from "./plan.ts";
import { BLANK, is, type Data, type Op, type Profile, type Thing } from "./types.ts";

const outside = (k: string) => k !== "strength";
export function planOps(d: Data, p: Profile, from: string, uuid: () => string): Op[] {
  const taken = new Set(d.things.filter(is("session")).filter((t) => t.who === d.me && t.day === from && t.data.done).map((t) => t.day)), ops: Op[] = [];
  const list = buildPlan(p, from).sessions.filter((s) => !taken.has(s.day)).map((s) => { const { day, ...rest } = s; return { id: uuid(), day, data: { ...BLANK.session, ...rest, plan: true, time: s.kind === "race" ? null : usualTime(p.when, day) } }; });
  if (p.home || d.theirs?.home) {
    const theirs = d.things.filter(is("session")).filter((t) => t.who !== d.me && !t.data.done && !t.data.skip && t.day >= from);
    for (const s of list) {
      const other = theirs.find((t) => t.day === s.day && outside(t.data.kind)); if (!other || !outside(s.data.kind) || s.data.kind === "race" || s.data.time! > "12:00" || (other.data.time ?? "05") > "12:00") continue;
      const t = apart({ id: s.id, mins: s.data.mins }, { id: other.id, mins: other.data.mins });
      s.data.time = t[s.id]; if (other.data.time !== t[other.id]) ops.push({ t: "time", id: other.id, time: t[other.id] });
    }
  }
  return [{ t: "plan", from, sessions: list }, ...ops];
}
/** Swaps who goes first that day. */
export function swapOps(a: Extract<Thing, { kind: "session" }>, b: Extract<Thing, { kind: "session" }>): Op[] {
  const first = (a.data.time ?? "") <= (b.data.time ?? "") ? b : a, t = apart({ id: a.id, mins: a.data.mins }, { id: b.id, mins: b.data.mins }, first.id);
  return [a, b].map((x) => ({ t: "time", id: x.id, time: t[x.id] }));
}
export const weekNo = (start: string, day: string) => Math.floor(gap(start, day) / 7) + 1;
