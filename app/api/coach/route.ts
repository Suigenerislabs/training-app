import { z } from "zod";
import { ask } from "@/lib/ai";
import { today } from "@/lib/clock";
import { db } from "@/lib/db";
import { people } from "@/lib/people";
import { mayAsk, readAll, type Query } from "@/lib/store";
import { answer, gate } from "@/lib/who";

export const maxDuration = 60;
const body = z.strictObject({ talk: z.array(z.strictObject({ me: z.boolean(), text: z.string().trim().min(1).max(4000) })).min(1).max(9) }).refine((b) => b.talk.every((t, i) => t.me === (i % 2 === 0)) && b.talk.at(-1)!.me);

export async function POST(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  if (!process.env.ANTHROPIC_API_KEY) return answer(503, { why: "off" });
  const b = body.safeParse(await req.json().catch(() => null)), q: Query = (s, p) => db().query(s, p), day = today();
  if (!b.success) return answer(400);
  if (!(await mayAsk(q, me.name, day, "coach", 20))) return answer(429);
  try { const r = await ask(await readAll(q, me.name, people(), day), day, b.data.talk); return r ? answer(200, r) : answer(422); }
  catch (e) { console.error("coach", (e as Error).name); return answer(502); }
}
