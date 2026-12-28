import { after } from "next/server";
import { today } from "@/lib/clock";
import { db } from "@/lib/db";
import { wake, watches } from "@/lib/jobs";
import { readOps } from "@/lib/ops";
import { people } from "@/lib/people";
import { applyOps, bump, readAll, version, type Query } from "@/lib/store";
import { answer, gate, type Who } from "@/lib/who";

export const maxDuration = 60;
const q: Query = (s, p) => db().query(s, p);
const all = async (me: Who & { name: string }) => { const v = await version(q); return answer(200, { ...(await readAll(q, me.name, people(), today())), v, user: me.id }); };
const later = (...jobs: (() => Promise<unknown>)[]) => after(async () => { for (const j of jobs) await j().catch((e) => console.error("after", (e as Error).message)); });

export async function GET(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  later(wake, watches);
  return new URL(req.url).searchParams.get("v") === (await version(q)) ? answer(200, { same: true }) : all(me);
}
export async function POST(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  const body = readOps(await req.json().catch(() => null));
  if (!body) return answer(400);
  const c = await db().connect(), one: Query = (s, p) => c.query(s, p);
  let v: string;
  try { await one("begin"); v = await bump(one); await applyOps(one, body.ops, me.name); await one("commit"); }
  catch (e) { await one("rollback").catch(() => {}); throw e; } finally { c.release(); }
  if (body.ops.some((o) => o.t !== "put" || o.kind === "session")) later(() => watches(true));
  // Nobody else changed anything since this phone last looked, so what it already shows is right.
  return body.v !== null && BigInt(v) === BigInt(body.v) + 1n ? answer(200, { ok: true, v }) : all(me);
}
