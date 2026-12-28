// What AI may cost. One limit for both people, for each calendar month.
type Usage = { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
/** US dollars per million tokens, in and out. Rounded up where a stand-in model could answer at a higher price. */
const PRICE: [RegExp, number, number][] = [[/haiku-5-5/, 0.1, 0.5], [/sonnet-5/, 3, 15], [/opus-5|opus-4-8/, 5, 25], [/./, 10, 50]];
/** US cents for one answer. */
export function cents(model: string, u: Usage): number {
  const [, i, o] = PRICE.find(([m]) => m.test(model))!;
  return ((u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * i + u.output_tokens * o) / 10_000;
}
/** The most one answer can cost: all the output it is allowed, and more input than the app ever sends. */
export const most = (model: string, output: number, input = 15_000) => cents(model, { input_tokens: 0, cache_creation_input_tokens: input, output_tokens: output });
/** Three dollars, unless AI_LIMIT says otherwise. A mistyped limit counts as none set. */
export const limit = () => { const n = Number(process.env.AI_LIMIT || 3); return (Number.isFinite(n) && n >= 0 ? n : 3) * 100; };
/** Questions stop a little earlier, so that meals can still be read. */
export const LEFT_FOR_MEALS = 50;
