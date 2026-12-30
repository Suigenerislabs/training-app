import "server-only";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { nameOf } from "./people.ts";

export type Who = { id: string; email: string; name: string | null };
const seen = new Map<string, { who: Who; until: number }>();

/** Who is asking. `name` is null for anyone who is not one of the two. Null when signed out. */
export async function who(): Promise<Who | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const hit = seen.get(userId);
  if (hit && hit.until > Date.now()) return hit.who;
  const mail = (await (await clerkClient()).users.getUser(userId)).primaryEmailAddress, email = mail?.emailAddress ?? "";
  const me = { id: userId, email, name: mail?.verification?.status === "verified" ? nameOf(email) : null };
  seen.set(userId, { who: me, until: Date.now() + (me.name ? 300_000 : 10_000) });
  return me;
}
export const answer = (status: number, body: object = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Build": process.env.BUILD ?? "" } });
/** Only this app's own pages may change anything. */
export const own = (req: Request) => { const s = req.headers.get("sec-fetch-site"); return (!s || s === "same-origin") && !!req.headers.get("content-type")?.startsWith("application/json"); };
/** The start of every API route: one of the two people, or an answer that says no. */
export async function gate(req?: Request): Promise<{ me: Who & { name: string }; stop?: undefined } | { stop: Response; me?: undefined }> {
  if (req && req.method !== "GET" && !own(req)) return { stop: answer(403) };
  const me = await who();
  if (!me) return { stop: answer(401) };
  return me.name ? { me: { ...me, name: me.name } } : { stop: answer(403, { email: me.email }) };
}
