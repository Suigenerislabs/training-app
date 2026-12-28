// The Sunday review: what happened, and at most three suggestions for next week. Fixed rules, no AI.
import { gap, LONG, plus, weekday } from "./days.ts";
import { signs } from "./load.ts";
import { isRun } from "./paces.ts";
import { is, type Data, type Op, type Session, type Thing } from "./types.ts";

export type Idea = { key: string; title: string; why: string; on: boolean; ops: Op[] };
const half = (n: number) => Math.round(n * 2) / 2;
export const weekOf = (things: Thing[], who: string, start: string) => things.filter(is("session")).filter((t) => t.who === who && t.day >= start && t.day <= plus(start, 6)).sort((a, b) => a.day.localeCompare(b.day));
export const kmOf = (s: Thing<"session">[]) => Math.round(s.filter((x) => isRun(x.data.kind) && !x.data.skip).reduce((a, x) => a + x.data.km, 0));
export const ranOf = (s: Thing<"session">[]) => Math.round(s.reduce((a, x) => a + (x.data.did && isRun(x.data.kind) ? x.data.did.km : x.data.done && isRun(x.data.kind) ? x.data.km : 0), 0));
/** The same session, made shorter or longer. */
export const scaled = (s: Session, by: number): Partial<Session> => { const km = half(s.km * by); return { km, mins: Math.round(s.km ? (s.mins * km) / s.km : s.mins * by), goalKm: s.goalKm ? Math.min(half(s.goalKm * by), Math.max(0, km - 4)) : 0 }; };
const put = (id: string, data: Partial<Session>): Op => ({ t: "put", kind: "session", id, data });

export function review(d: Data, start: string, most = 34): { planned: number; ran: number; next: number; missed: number; ideas: Idea[] } {
  const last = weekOf(d.things, d.me, start), next = weekOf(d.things, d.me, plus(start, 7)), planned = kmOf(last), ran = ranOf(last), missed = last.filter((s) => !s.data.done && !s.data.skip).length, ideas: Idea[] = [];
  const sore = d.things.filter(is("feel")).some((t) => t.who === d.me && t.day >= start && t.day <= plus(start, 6) && (t.data.run === "sore" || t.data.run === "stop")), tired = signs(d.mornings.filter((m) => m.who === d.me), plus(start, 6)).off >= 2;
  const runs = next.filter((s) => isRun(s.data.kind) && s.data.kind !== "race" && s.data.kind !== "half"), longNext = runs.find((s) => s.data.kind === "long"), longLast = last.find((s) => s.data.kind === "long"), hard = next.find((s) => s.data.reps);
  if (planned && (ran < planned * 0.7 || sore || tired) && runs.length) {
    const by = ran < planned * 0.7 ? Math.max(0.6, Math.min(1, Math.max(ran, planned * 0.6) * 1.08 / Math.max(1, kmOf(next)))) : 0.8;
    if (by < 0.97) ideas.push({ key: "ease", title: `Ease next week to ${Math.round(kmOf(next) * by)} km`, why: sore ? "You marked a run as sore. A softer week costs nothing." : tired ? "Your sleep and heart rate say you’re tired." : `You ran ${ran} of ${planned} km, so building on the full number would be a jump.`, on: true, ops: runs.map((s) => put(s.id, scaled(s.data, by))) });
    if (hard && (sore || tired)) ideas.push({ key: "nohard", title: "Make the hard run easy", why: "Hard running can wait a week.", on: true, ops: [put(hard.id, { kind: "easy", reps: null, km: half(hard.data.km * 0.8), mins: Math.round(hard.data.mins * 0.8) })] });
  } else if (longNext && longLast?.data.did && longLast.data.felt !== null && longLast.data.felt <= 2 && longNext.data.km > longLast.data.km && longNext.data.km + 1 <= Math.min(most, longLast.data.did.km + 2.5)) {
    ideas.push({ key: "longer", title: `Long run goes from ${longNext.data.km} to ${longNext.data.km + 1} km`, why: "You said the last one felt easy, so there’s room for one more.", on: false, ops: [put(longNext.id, scaled(longNext.data, (longNext.data.km + 1) / longNext.data.km))] });
  }
  const lift = last.find((s) => s.data.kind === "strength" && !s.data.done && !s.data.skip), liftNext = next.filter((s) => s.data.kind === "strength")[0];
  if (lift && liftNext && liftNext.data.mins > 20) ideas.push({ key: "lift", title: "Shorter strength, 20 minutes", why: `You didn’t get to ${LONG[weekday(lift.day)]}’s. Twenty minutes done beats thirty-five planned.`, on: false, ops: [put(liftNext.id, { mins: 20 })] });
  return { planned, ran, next: kmOf(next), missed, ideas: ideas.slice(0, 3) };
}
/** Where a session can move to: the next days without another run beside a hard one. */
export function freeDays(d: Pick<Data, "things" | "me">, s: Thing<"session">, today: string): { day: string; note: string }[] {
  const mine = d.things.filter(is("session")).filter((t) => t.who === d.me && t.id !== s.id && !t.data.skip), tough = (x: Session) => !!x.reps || ["long", "half", "race"].includes(x.kind);
  return Array.from({ length: 7 }, (_, i) => plus(today, i)).filter((day) => day !== s.day).map((day) => {
    const here = mine.filter((t) => t.day === day), near = mine.filter((t) => Math.abs(gap(t.day, day)) <= 1 && tough(t.data));
    return { day, note: here.length ? "Something’s on already" : tough(s.data) && near.length ? "Next to a hard day" : "Free" };
  });
}
