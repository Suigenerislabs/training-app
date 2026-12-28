import { z } from "zod";
import { ask, coach } from "@/lib/ai";
import { today } from "@/lib/clock";
import { LEFT_FOR_MEALS, limit, most } from "@/lib/cost";
import { db } from "@/lib/db";
import { paid } from "@/lib/paid";
import { people } from "@/lib/people";
import { readAll, spent, type Query } from "@/lib/store";
import { answer, gate } from "@/lib/who";

export const maxDuration = 60;
const body = z.strictObject({ talk: z.array(z.strictObject({ me: z.boolean(), text: z.string().trim().min(1).max(4000) })).min(1).max(9) }).refine((b) => b.talk.every((t, i) => t.me === (i % 2 === 0)) && b.talk.at(-1)!.me);

/** What AI has cost this month, in US cents, and the limit. */
export async function GET() {
  const { stop } = await gate();
  return stop ?? answer(200, { cents: await spent((s, p) => db().query(s, p), today()), limit: limit() });
}
export async function POST(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  if (!process.env.ANTHROPIC_API_KEY) return answer(503, { why: "off" });
  const b = body.safeParse(await req.json().catch(() => null)), q: Query = (s, p) => db().query(s, p), day = today();
  if (!b.success) return answer(400);
  const { model, max } = coach();
  return paid(q, me.name, day, "coach", { aDay: 20, held: most(model, max), limit: limit() - LEFT_FOR_MEALS }, async (cost) => ask(await readAll(q, me.name, people(), day), day, b.data.talk, cost));
}
