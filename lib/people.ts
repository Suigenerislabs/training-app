// "Ann=ann@x.com,Ben=ben@x.com": who may use the app, and what they are called. Never written in the repo.
export const pairs = (setting: string | undefined) => new Map((setting ?? "").split(",").map((p) => { const i = p.indexOf("="); return [p.slice(0, i).trim(), p.slice(i + 1).trim()] as const; }).filter(([a, b]) => a && b));
export const people = (setting = process.env.PEOPLE) => [...pairs(setting).keys()].slice(0, 2);
export function nameOf(email: string, setting = process.env.PEOPLE): string | null {
  const e = email.trim().toLowerCase();
  for (const [name, mail] of [...pairs(setting)].slice(0, 2)) if (e && mail.toLowerCase() === e) return name;
  return null;
}
/** One person's own key from a setting such as GARMIN_KEYS. */
export function keyFor(who: string, setting: string | undefined): string | null {
  for (const [name, key] of pairs(setting)) if (name.toLowerCase() === who.toLowerCase()) return key;
  return null;
}
