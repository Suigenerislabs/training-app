import { z } from "zod";
import { MEALS, readMeal } from "@/lib/ai";
import { today } from "@/lib/clock";
import { limit, most } from "@/lib/cost";
import { db } from "@/lib/db";
import { paid } from "@/lib/paid";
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
  return paid((s, p) => db().query(s, p), me.name, today(), "meal", { aDay: 25, held: most(MEALS.model, MEALS.max), limit: limit() }, (cost) => readMeal(b.data, cost));
}
