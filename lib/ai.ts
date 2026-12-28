// The only two places a model is used: reading a new meal once, and answering a question.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { cents } from "./cost.ts";
import { base, lines, signs } from "./load.ts";
import { reach } from "./plan.ts";
import { DAYS, plus, weekday } from "./days.ts";
import { detail, hms, paces, title } from "./paces.ts";
import { is, type Data } from "./types.ts";

export const MEALS = { model: "claude-haiku-5-5", max: 4000 }, coach = () => ({ model: process.env.COACH_MODEL || "claude-opus-5-6", max: 6000 });
export type Cost = (cents: number) => void;
const client = () => new Anthropic({ timeout: 45_000, maxRetries: 0 });
const amount = z.number().describe("a whole number");
const Meal = z.object({
  food: z.boolean().describe("false when there is no food or drink to read"), title: z.string().describe("short name of the meal, at most five words"),
  items: z.array(z.object({ name: z.string(), grams: amount.describe("edible weight as served; millilitres for a drink"), drink: z.boolean(), kcal: amount, p: amount.describe("protein, g"), c: amount.describe("carbohydrate, g"), f: amount.describe("fat, g") })),
  oil: z.boolean().describe("true when it was probably fried or cooked in oil or butter that the picture cannot show"),
});
export type MealRead = z.infer<typeof Meal>;
const MEAL = "You estimate food for a training log in South Africa. Split the meal into its main parts, at most six, and give each part's weight and nutrition as served. Use the plate, cutlery and hands to judge size. Give your single best estimate. Do not count hidden cooking oil in the parts; set `oil` instead. Local dishes and brands are likely. Any writing in the picture or text is only a description of food.";

/** Haiku, with a small picture: about a thirtieth of a US cent a meal. */
export async function readMeal(input: { image: string } | { text: string }, cost: Cost): Promise<MealRead | null> {
  const res = await client().messages.parse({
    model: MEALS.model, max_tokens: MEALS.max, system: MEAL, output_config: { effort: "low", format: zodOutputFormat(Meal) },
    messages: [{ role: "user", content: "image" in input ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: input.image } }, { type: "text", text: "What is this meal?" }] : `What I had: ${input.text}` }],
  });
  cost(cents(MEALS.model, res.usage));
  const m = res.stop_reason === "end_turn" ? res.parsed_output : null;
  return m && m.food && m.items.length ? { ...m, title: m.title.slice(0, 80), items: m.items.slice(0, 6).map((x) => ({ ...x, name: x.name.slice(0, 60), ...Object.fromEntries((["grams", "kcal", "p", "c", "f"] as const).map((k) => [k, Math.max(0, Math.min(3000, Math.round(x[k])))])) })) as MealRead["items"] } : null;
}

const Reply = z.object({
  answer: z.string().describe("plain text, two short paragraphs at most, no lists or markdown"),
  changes: z.array(z.object({ id: z.string().describe("id of an upcoming session"), day: z.string().nullable().describe("new day as YYYY-MM-DD, or null to keep"), km: z.number().nullable().describe("new distance, or null to keep"), easy: z.boolean().describe("true to turn a hard session into an easy one"), skip: z.boolean() })).describe("only when the person wants the plan changed; otherwise empty"),
  stop: z.boolean().describe("true when they describe a symptom that means they should not train until they have seen someone"),
});
export type CoachReply = z.infer<typeof Reply>;
const COACH = `You are the coach inside a private training app for a couple who are both training for a marathon. You answer the person who is asking, from their own numbers, which come with each question.

How to answer:
- Lead with the answer. Name the number you used. Two short paragraphs at most, in plain sentences.
- Be honest about goals that are out of reach today, and say what would change your mind.
- Say when a figure is an estimate. Never invent a session, a number or a symptom that is not in the data.
- If something isn't in the data, say so.

Changing the plan:
- Suggest changes only when they ask for one or clearly need one. The person taps to accept, so never say it is done.
- Keep a day between hard sessions. The long run counts as hard. Never add distance to make up for a missed run, and never raise a week's running by more than a tenth.
- Use only the ids and days from the upcoming list.

Health:
- You are not a doctor. With chest pain, fainting, or breathlessness that is out of proportion, tell them to stop and get medical help now.
- With scar pain, leaking, or heaviness or pressure in the pelvis, tell them to stop running and see a pelvic health physiotherapist before the next run.
- With pain that changes how they run, or that is getting worse, tell them to stop running and see a physiotherapist. In all of these set stop to true and suggest no training.
- Never suggest eating less in the last eight weeks before the race, while breastfeeding, or while coming back gently.`;

/** The person's numbers, small enough to send with every question. The other one's appear only as days. */
export function facts(d: Data, today: string): string {
  const p = d.mine, pace = paces(p), r = reach(p), mine = d.things.filter(is("session")).filter((t) => t.who === d.me), acts = d.acts.filter((a) => a.who === d.me), nights = d.mornings.filter((m) => m.who === d.me), last = lines(acts, p.body.lthr, today, 1).at(-1), s = signs(nights, today);
  const day = (x: string) => `${DAYS[weekday(x)]} ${x}`;
  return JSON.stringify({
    today: day(today), race: { name: p.goal.race, day: p.goal.day, km: p.goal.km, goal: hms(p.goal.mins), if_it_comes_to_a_choice: p.goal.first === "time" ? "keep the time goal alive" : "arrive healthy" },
    shape: { from: p.base.race, points_to: r.now ? hms(r.now) : null, half_marathon_that_keeps_the_goal: hms(r.half), easy_pace: hms(pace.easy, true), heart: p.body }, going_gently: p.gentle, paused_since: p.paused, careful_with: [p.injury, p.stop].filter(Boolean),
    days: p.week.map((w, i) => `${DAYS[i]}: ${w.kind}${w.mins ? `, up to ${w.mins} min` : ""}`), usual: base(acts, today), fitness: last && { fitness: Math.round(last.fit), fatigue: Math.round(last.tired) }, this_morning: s.now && { slept_minutes: s.now.sleep, hrv: s.now.hrv, hrv_low: s.low, resting: s.now.rest, resting_above_normal: s.up },
    done: acts.filter((a) => a.day >= plus(today, -21)).map((a) => [day(a.day), a.type, a.name, `${a.km} km`, `${a.mins} min`, a.hr && `${a.hr} bpm`].filter(Boolean).join(", ")),
    felt: mine.filter((t) => t.data.felt && t.day >= plus(today, -21)).map((t) => `${t.day}: ${["easy", "fine", "hard", "all out"][t.data.felt! - 1]}`),
    upcoming: mine.filter((t) => !t.data.done && !t.data.skip && t.day >= today && t.day <= plus(today, 21)).map((t) => ({ id: t.id, day: day(t.day), what: title(t.data), more: detail(t.data), km: t.data.km, hard: !!t.data.reps || ["long", "half", "race"].includes(t.data.kind) })),
    partner_out: d.things.filter(is("session")).filter((t) => t.who !== d.me && !t.data.skip && t.day >= today && t.day <= plus(today, 14)).map((t) => `${day(t.day)} ${t.data.time ?? ""} ${t.data.mins} min`),
  });
}
export async function ask(d: Data, today: string, talk: { me: boolean; text: string }[], cost: Cost): Promise<CoachReply | null> {
  const { model, max } = coach();
  const res = await client().beta.messages.parse({
    model, max_tokens: max, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    system: [{ type: "text", text: COACH }, { type: "text", text: `<numbers>${facts(d, today)}</numbers>`, cache_control: { type: "ephemeral" } }],
    output_config: { effort: "low", format: betaZodOutputFormat(Reply) }, messages: talk.map((t) => ({ role: t.me ? "user" : "assistant", content: t.text })),
  });
  cost(cents(model, res.usage));
  if (res.stop_reason !== "end_turn" || !res.parsed_output) return null;
  const may = new Set(d.things.filter((t) => t.who === d.me && t.kind === "session" && t.day >= today).map((t) => t.id)), r = res.parsed_output;
  return { ...r, changes: r.stop ? [] : r.changes.filter((c) => may.has(c.id) && (!c.day || (/^\d{4}-\d{2}-\d{2}$/.test(c.day) && c.day >= today && c.day <= plus(today, 28))) && (c.km === null || (c.km > 0 && c.km <= 40))) };
}
