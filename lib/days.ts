// Days are "2027-01-05" strings. Noon keeps them clear of clock changes.
const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const date = (s: string) => new Date(`${s}T12:00:00`);
export const plus = (s: string, n: number) => { const d = date(s); d.setDate(d.getDate() + n); return iso(d); };
export const gap = (a: string, b: string) => Math.round((+date(b) - +date(a)) / 864e5);
/** 0 is Monday, 6 is Sunday. */
export const weekday = (s: string) => (date(s).getDay() + 6) % 7;
export const monday = (s: string) => plus(s, -weekday(s));
export const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const clock = (m: number) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "28 Dec" */
export const short = (s: string) => `${+s.slice(8)} ${MONTHS[+s.slice(5, 7) - 1]}`;
