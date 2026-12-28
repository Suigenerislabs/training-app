import { z } from "zod";
import { readMeal } from "@/lib/ai";
import { today } from "@/lib/clock";
import { db } from "@/lib/db";
import { mayAsk } from "@/lib/store";
import { answer, gate } from "@/lib/who";

export const maxDuration = 60;
const body = z.union([z.strictObject({ image: z.base64().max(700_000) }), z.strictObject({ text: z.string().trim().min(2).max(500) })]);

/** Reads one new meal. The picture goes to the model and nowhere else: it is not kept. */
export async function POST(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  if (!process.env.ANTHROPIC_API_KEY) return answer(503, { why: "off" });
  const b = body.safeParse(await req.json().catch(() => null));
  if (!b.success) return answer(400);
  if (!(await mayAsk((s, p) => db().query(s, p), me.name, today(), "meal", 25))) return answer(429);
  try { const meal = await readMeal(b.data); return meal ? answer(200, meal) : answer(422); }
  catch (e) { console.error("meal", (e as Error).name); return answer(502); }
}
