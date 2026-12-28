import { z } from "zod";
import { db } from "@/lib/db";
import { notify, pushKeys, wake } from "@/lib/jobs";
import { answer, gate } from "@/lib/who";

// Only the real notification services, so this can never be pointed at another address.
const HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const endpoint = z.url().max(1000).refine((u) => { const x = new URL(u); return x.protocol === "https:" && !x.port && HOSTS.test(x.hostname); });
const add = z.strictObject({ endpoint, keys: z.strictObject({ p256dh: z.string().max(200), auth: z.string().max(60) }) });

export async function GET() {
  const { stop } = await gate();
  return stop ?? answer(200, { key: (await pushKeys()).publicKey });
}
export async function POST(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  const b = add.safeParse(await req.json().catch(() => null));
  if (!b.success) return answer(400);
  await db().query("insert into phones (endpoint, user_id, who, keys) values ($1, $2, $3, $4) on conflict (endpoint) do update set user_id = $2, who = $3, keys = $4", [b.data.endpoint, me.id, me.name, JSON.stringify(b.data.keys)]);
  try { await notify({ ...b.data, who: me.name }, { title: "Reminders are on", body: "One each morning with the day’s session, and one on Sunday evening.", url: "/", tag: "hello" }); } catch { return answer(502); }
  await wake().catch((e) => console.error("wake", (e as Error).message));
  return answer(200);
}
export async function DELETE(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  const b = z.strictObject({ endpoint }).safeParse(await req.json().catch(() => null));
  if (!b.success) return answer(400);
  await db().query("delete from phones where endpoint = $1 and user_id = $2", [b.data.endpoint, me.id]);
  return answer(200);
}
