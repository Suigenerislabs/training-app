// Every paid call goes through here: the day's share, then the month's money, then the call.
import "server-only";
import type { Cost } from "./ai.ts";
import { hold, mayAsk, settle, type Query } from "./store.ts";
import { answer } from "./who.ts";

export async function paid<T extends object>(q: Query, who: string, day: string, what: "meal" | "coach", o: { aDay: number; held: number; limit: number }, call: (cost: Cost) => Promise<T | null>): Promise<Response> {
  if (!(await mayAsk(q, who, day, what, o.aDay))) return answer(429, { why: "day" });
  if (!(await hold(q, day, o.held, o.limit))) return answer(429, { why: "month" });
  let real = o.held;   // if nobody can say what it cost, count the most it could have been
  try {
    const r = await call((c) => { real = c; });
    return r ? answer(200, r) : answer(422);
  } catch (e) {
    if ((e as { status?: number }).status) real = 0;   // turned away, so not charged
    console.error(what, (e as Error).name);
    return answer(502);
  } finally { await settle(q, day, o.held, real); }
}
