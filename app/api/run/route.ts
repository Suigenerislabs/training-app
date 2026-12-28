import { db } from "@/lib/db";
import { keyFor } from "@/lib/people";
import { readProfile, type Query } from "@/lib/store";
import type { Activity } from "@/lib/types";
import { traceOf } from "@/lib/watch";
import { answer, gate } from "@/lib/who";

/** The heart rate line and splits of one session, read from intervals.icu when it is opened. */
export async function GET(req: Request) {
  const { me, stop } = await gate(req);
  if (stop) return stop;
  const q: Query = (s, p) => db().query(s, p), id = (new URL(req.url).searchParams.get("id") ?? "").slice(0, 40), r = (await q("select id, who, to_char(day, 'YYYY-MM-DD') as day, data from acts where id = $1", [id])).rows[0];
  if (!r) return answer(404);
  const key = keyFor(r.who, process.env.INTERVALS_KEYS);
  if (!key) return answer(404);
  try {
    const t = await traceOf(key, { ...r.data, id: r.id, who: r.who, day: r.day } as Activity);
    if (!t) return answer(404);
    return answer(200, r.who === me.name || (await readProfile(q, r.who)).share.heart ? t : { ...t, hr: t.hr.map(() => null) });
  } catch { return answer(502); }
}
