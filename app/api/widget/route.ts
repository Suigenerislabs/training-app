import { after } from "next/server";
import { today } from "@/lib/clock";
import { db } from "@/lib/db";
import { watches } from "@/lib/jobs";
import { people } from "@/lib/people";
import { readAll, type Query } from "@/lib/store";
import { addSet, card, dropKey, hasKey, makeKey, whose } from "@/lib/widget";
import { answer, gate } from "@/lib/who";

export const maxDuration = 60;
const q: Query = (s, p) => db().query(s, p);

/** With a widget's key: that person's own day, to read only. Signed in: whether there is a widget. */
export async function GET(req: Request) {
  const key = req.headers.get("x-widget-key");
  if (key === null) { const { me, stop } = await gate(); return stop ?? answer(200, { on: await hasKey(q, me.name) }); }
  const who = await whose(q, key, people());
  if (!who) return answer(401);
  after(() => watches().catch((e) => console.error("widget", (e as Error).message)));
  return answer(200, card(await readAll(q, who, [who], today()), today()));
}
/** With a widget's key: adds one gym set, and answers with the day. Signed in: makes a key. */
export async function POST(req: Request) {
  const key = req.headers.get("x-widget-key");
  if (key !== null) {
    const who = await whose(q, key, people()), read = () => readAll(q, who!, [who!], today());
    if (!who) return answer(401);
    if (Number(req.headers.get("content-length") ?? 0) > 2000 || !(await addSet(q, await read(), today(), await req.json().catch(() => null)))) return answer(400);
    return answer(200, card(await read(), today()));
  }
  const { me, stop } = await gate(req);
  return stop ?? answer(200, { key: await makeKey(q, me.name) });
}
export async function DELETE(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  await dropKey(q, me.name);
  return answer(200);
}
