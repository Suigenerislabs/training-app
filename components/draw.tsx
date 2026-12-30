// Every drawing in the app. Orange is the first person, lilac the second.
import type { ReactNode } from "react";
import { parts } from "@/lib/paces";
import type { Session } from "@/lib/types";

export const INK = "#06262b", D = "#0b4a52", DD = "#07323a", SKY = "#bfe3e0", LINE = "#c5d8d6", MUTE = "#47646a", SUN = "#ffd23f", ONE = "#ff5a36", TWO = "#a892ff";
const COND = "'Sofia Sans Extra Condensed Variable','Arial Narrow',sans-serif";

/** A session as a silhouette: width is minutes, height is effort. */
export function Shape({ s, c, h = 38, per, fill }: { s: Session; c: string; h?: number; per?: number; fill?: boolean }) {
  const all = parts(s), total = all.reduce((a, x) => a + x.mins, 0), w = fill ? 350 : Math.min(140, Math.max(24, total * (per ?? 0.9))); let x = 0;
  return <svg className="shape" width={fill ? "100%" : w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">{all.map((p, i) => { const b = (p.mins / total) * w, y = (h * p.effort) / 5, at = x; x += b; return <rect key={i} x={at} y={h - y} width={Math.max(b - (all.length > 1 ? 0.8 : 0), 0.8)} height={y} fill={c} />; })}</svg>;
}
const Runner = ({ x, y, c, s = 1 }: { x: number; y: number; c: string; s?: number }) => <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={c} strokeLinecap="round" strokeLinejoin="round"><path d="M2-22L-8-15L-13-21" strokeWidth="4.6" /><path d="M0 0L-7 11L-19 9L-21 13" strokeWidth="5.6" /><path d="M0-1L3-22" strokeWidth="9" /><path d="M0 0L11 6L8 19L14 20" strokeWidth="5.6" /><path d="M4-23L11-13L20-18" strokeWidth="4.6" /><circle cx="7" cy="-36" r="6" fill={c} stroke="none" /></g>;
export const SKIES = ["#0e3f52", "#8fcfd0", "#a9dbd8", SKY];
const STARS = [[40, 40, 1.3], [96, 72, 1], [150, 30, 1.4], [205, 64, 1], [262, 34, 1.5], [330, 58, 1.1], [362, 26, 1.3], [120, 112, 1], [300, 104, 1]];
/** The road to the mountain. The sun comes up as the day's three things get done, and the runners move along by the week. */
export function Scene({ done, part, h = 260, label }: { done: 0 | 1 | 2 | 3; part: number; h?: number; label: string }) {
  const night = done === 0, px = 46 + Math.min(1, Math.max(0, part)) * 270;
  return <svg className="scene" viewBox={`0 ${300 - h} 390 ${h}`} role="img" aria-label={label}>
    <rect width="390" height="300" fill={SKIES[done]} />{night && STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" />)}
    <circle className="sun" cx="286" cy="0" r="34" fill={SUN} style={{ transform: `translateY(${[190, 172, 120, 78][done]}px)`, opacity: night ? 0 : 1 }} />
    <path d="M0 206C30 196 52 190 70 178L92 146L104 160L118 150L128 132L262 130L272 140L284 172C300 190 312 178 322 160C328 150 336 150 342 162C352 184 372 196 390 200V300H0Z" fill={night ? "#06232c" : D} />
    <path d="M128 132L262 130L272 140L278 156L262 150L250 168L236 152L220 172L204 152L188 170L172 153L158 170L146 154L134 166L122 158Z" fill={["#0a3344", "#4d9aa0", "#6fb3b5", "#6fb3b5"][done]} opacity=".5" />
    <path d="M0 226C60 206 120 222 190 214C260 206 330 220 390 210V300H0Z" fill={night ? "#041a21" : DD} /><rect y="246" width="390" height="54" fill={night ? "#0b2a33" : "#35575d"} />
    <path d="M0 275H390" stroke="#fff" strokeWidth="3" strokeDasharray="18 14" opacity=".85" /><path d="M362 214V262" stroke="#fff" strokeWidth="3" /><path d="M362 214H338L345 222L338 230H362Z" fill={SUN} />
    <Runner x={px + 34} y={248} c={TWO} /><Runner x={px} y={262} c={ONE} s={1.12} />
  </svg>;
}
/** Where you are and where the goal is, on one line of finish times. */
export function Gap({ goal, now, c, say, name }: { goal: number; now: number | null; c: string; say: (m: number) => string; name: string }) {
  const lo = Math.min(goal, now ?? goal), hi = Math.max(goal, now ?? goal), pad = Math.max(8, (hi - lo) * 0.45), a = lo - pad, b = hi + pad, X = (v: number) => 14 + ((v - a) / (b - a)) * 322, step = b - a > 80 ? 30 : b - a > 35 ? 15 : b - a > 18 ? 10 : 5, ticks: number[] = [];
  for (let t = Math.ceil(a / step) * step; t < b; t += step) ticks.push(t);
  const near = now !== null && Math.abs(X(now) - X(goal)) < 110, side = (v: number, other: number | null) => (!near ? "middle" : v < other! || (v === other && v === goal) ? "end" : "start"), clampX = (v: number, anchor: string) => X(v) + (anchor === "end" ? -4 : anchor === "start" ? 4 : 0);
  const Mark = ({ v, top, main, fill, other }: { v: number; top: string; main: string; fill: string; other: number | null }) => { const s = side(v, other); return <><circle cx={X(v)} cy="62" r="9" fill={fill} stroke={INK} strokeWidth="2" /><text x={clampX(v, s)} y="20" fontSize="14" textAnchor={s} fill={MUTE}>{top}</text><text x={clampX(v, s)} y="45" fontSize="26" fontWeight="800" textAnchor={s} fill={INK} fontFamily={COND}>{main}</text></>; };
  return <svg className="wide" viewBox="0 0 350 92" role="img" aria-label={`Goal ${say(goal)}${now ? `, ${name} ${say(now)}` : ""}`}><path d="M14 62H336" stroke={INK} strokeWidth="2" />{ticks.map((t) => <g key={t}><path d={`M${X(t)} 57v10`} stroke={INK} strokeWidth="2" /><text x={X(t)} y="87" fontSize="14" textAnchor="middle" fill={MUTE}>{say(t)}</text></g>)}{now !== null && <Mark v={now} top={name} main={say(now)} fill={c} other={goal} />}<Mark v={goal} top="Goal" main={say(goal)} fill={SUN} other={now} /></svg>;
}
export function Bars({ weeks, c, now, h = 110 }: { weeks: { start: string; km: number; race?: boolean; ran?: number }[]; c: string; now?: string; h?: number }) {
  const most = Math.max(20, ...weeks.map((w) => w.km)), b = 350 / Math.max(1, weeks.length); let last = "";
  return <svg className="wide" viewBox={`0 0 350 ${h + 22}`} role="img" aria-label={`Kilometres a week, up to ${Math.round(most)}`}>{weeks.map((w, i) => { const y = (w.km / most) * h, m = MON[+w.start.slice(5, 7) - 1], show = m !== last && (i === 0 ? +w.start.slice(8) < 16 : +w.start.slice(8) <= 7) && i < weeks.length - 1; if (show) last = m; return <g key={w.start}><rect x={i * b + 1.2} y={h - y} width={Math.max(1, b - 2.4)} height={y} fill={w.race ? SUN : c} opacity={now && w.start < now ? 0.45 : 1} />{w.ran ? <rect x={i * b + 1.2} y={h - (w.ran / most) * h} width={Math.max(1, b - 2.4)} height={(w.ran / most) * h} fill={INK} opacity=".55" /> : null}{show && <text x={i * b + 1} y={h + 17} fontSize="13" fill={MUTE}>{m}</text>}</g>; })}</svg>;
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function Bottle({ part }: { part: number }) {
  const h = Math.min(1, part) * 128, d = "M28 14H58V28C70 34 76 42 76 54V136a12 12 0 01-12 12H22a12 12 0 01-12-12V54C10 42 16 34 28 28Z";
  return <svg width="86" height="156" viewBox="0 0 86 156" role="img" aria-label={`Water bottle, ${Math.round(part * 100)}% full`} style={{ flex: "none" }}><defs><clipPath id="bottle"><path d={d} /></clipPath></defs><g clipPath="url(#bottle)"><rect width="86" height="156" fill="#fff" /><rect className="water" y="146" width="86" height="128" fill="#1f8fa3" style={{ transform: `translateY(${-h}px)` }} /></g><path d={d} fill="none" stroke={INK} strokeWidth="3" /><rect x="25" y="4" width="36" height="12" rx="3" fill={INK} /></svg>;
}
export const Pass = ({ on = true, label }: { on?: boolean; label: string }) => <svg className="wide" viewBox="0 0 168 84" role="img" aria-label={`Rest pass, ${label}`}><path d="M2 2H166V32a10 10 0 000 20V82H2V52a10 10 0 000-20Z" fill={on ? SUN : "#e6f1f0"} /><path d="M118 8V76" stroke={INK} strokeWidth="2" strokeDasharray="4 4" /><path d="M148 30a14 14 0 10 0 24 12 12 0 010-24Z" fill={INK} /><text x="14" y="38" fontSize="27" fontWeight="800" fill={INK} fontFamily={COND}>Rest pass</text><text x="14" y="59" fontSize="14" fill={INK}>{label}</text></svg>;
const SEA = "#1f8fa3", PILL = "M-20-11H20a11 11 0 010 22H-20a11 11 0 010-22Z";
/** A picture for each supplement, in colour. The page greys it out until it is ticked. Anything typed in gets a capsule. */
export function SuppPic({ name }: { name: string }) {
  const n = name.toLowerCase(), box = (kids: ReactNode) => <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true">{kids}</svg>;
  if (/magnes/.test(n)) return box(<><circle cx="33" cy="36" r="23" fill={SEA} /><path d="M17 36H49" stroke={DD} strokeWidth="4" /><ellipse cx="55" cy="62" rx="21" ry="9" fill={DD} /><ellipse cx="55" cy="57" rx="21" ry="9" fill="#fff" stroke={DD} strokeWidth="3" /></>);
  if (/omega|fish|cod/.test(n)) return box(<><path d="M8 26C20 8 44 8 56 26L72 14V38L56 26C44 44 20 44 8 26Z" fill={SEA} /><circle cx="21" cy="23" r="3" fill="#fff" /><path d="M33 17C38 22 38 30 33 35" fill="none" stroke={DD} strokeWidth="3" /><g transform="translate(46 63) rotate(-12)"><path d={PILL} fill={SUN} stroke={DD} strokeWidth="3" /><path d="M-18-4H4" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g></>);
  if (/electro|salt|hydrat/.test(n)) return box(<><path d="M18 10H66L60 76H24Z" fill="#fff" /><path d="M20.2 34H63.8L60 76H24Z" fill={SEA} /><path d="M18 10H66L60 76H24Z" fill="none" stroke={DD} strokeWidth="3" strokeLinejoin="round" /><path d="M46 28L31 53H41L37 70L54 45H43Z" fill={SUN} stroke={DD} strokeWidth="2.5" strokeLinejoin="round" /></>);
  if (/creatin|protein|collagen/.test(n)) return box(<><path d="M16 26H68V70a6 6 0 01-6 6H22a6 6 0 01-6-6Z" fill={SEA} /><rect x="12" y="10" width="60" height="16" rx="3" fill={DD} /><rect x="16" y="38" width="52" height="24" fill="#fff" /><path d="M24 43H42A9 9 0 0124 43Z" fill={DD} /><path d="M41 45H60" stroke={DD} strokeWidth="4" strokeLinecap="round" /></>);
  return box(<g transform="translate(42 42) rotate(-38)"><path d={PILL} transform="scale(1.25)" fill="#fff" /><path d="M0-13.75H25a13.75 13.75 0 010 27.5H0Z" fill={SEA} /><path d={PILL} transform="scale(1.25)" fill="none" stroke={DD} strokeWidth="2.6" /></g>);
}
/** Two lines over the same days. */
export function Lines({ a, b, c }: { a: number[]; b: number[]; c: string }) {
  const hi = Math.max(20, ...a, ...b) * 1.08, p = (l: number[]) => l.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, l.length - 1)) * 350).toFixed(1)} ${(128 - (v / hi) * 124).toFixed(1)}`).join("");
  return <svg className="wide" viewBox="0 0 350 132" role="img" aria-label={`Fitness ${Math.round(a.at(-1) ?? 0)}, fatigue ${Math.round(b.at(-1) ?? 0)}`}><path d="M0 128H350" stroke={LINE} /><path d={p(b)} fill="none" stroke={D} strokeWidth="2" strokeDasharray="5 4" /><path d={p(a)} fill="none" stroke={c} strokeWidth="4" strokeLinejoin="round" /></svg>;
}
/** Heart rate over the climb, for one session. */
export function Trace({ km, hr, up, band, c }: { km: number[]; hr: (number | null)[]; up: (number | null)[]; band: [number, number] | null; c: string }) {
  const end = km.at(-1) || 1, X = (v: number) => 32 + (v / end) * 316, beats = hr.filter((x): x is number => !!x), lo = Math.min(110, ...beats.slice(4)) - 5, hi = Math.max(...beats, 150) + 6, Y = (v: number) => 128 - ((Math.max(lo, v) - lo) / (hi - lo)) * 118, alt = up.map((v) => v ?? 0), a0 = Math.min(...alt), a1 = Math.max(...alt, a0 + 20), step = end > 24 ? 10 : end > 12 ? 5 : end > 5 ? 2 : 1, marks: number[] = [];
  for (let k = 0; k <= end; k += step) marks.push(k);
  const grid = [120, 140, 160, 180].filter((v) => v > lo + 4 && v < hi - 2);
  return <svg className="wide" viewBox="0 0 350 232" role="img" aria-label="Heart rate through the session, over the climb">{band && beats.length > 0 && <rect x="32" y={Y(band[1])} width="316" height={Math.max(2, Y(band[0]) - Y(band[1]))} fill="#fff3c4" />}{beats.length > 0 && grid.map((v) => <g key={v}><path d={`M32 ${Y(v)}H348`} stroke={LINE} /><text x="26" y={Y(v) + 4} fontSize="13" textAnchor="end" fill={MUTE}>{v}</text></g>)}<path d={`M32 208${alt.map((v, i) => `L${X(km[i]).toFixed(1)} ${(204 - ((v - a0) / (a1 - a0)) * 46).toFixed(1)}`).join("")}L348 208Z`} fill={SKY} />{beats.length > 0 && <path d={hr.map((v, i) => (v ? `${i && hr[i - 1] ? "L" : "M"}${X(km[i]).toFixed(1)} ${Y(v).toFixed(1)}` : "")).join("")} fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round" />}{marks.map((k) => <text key={k} x={X(k)} y="226" fontSize="13" textAnchor={k ? "middle" : "start"} fill={MUTE}>{k}{k + step > end ? " km" : ""}</text>)}</svg>;
}
const P = ({ d, s = 26, w = 2, children }: { d?: string; s?: number; w?: number; children?: ReactNode }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} aria-hidden="true">{d && <path d={d} />}{children}</svg>;
export const Icon = {
  Today: (w: number) => <P s={24} w={w} d="M3 19h18M6 19a6 6 0 0112 0M12 6V3M4.5 10L3 8.5M19.5 10L21 8.5" />, Week: (w: number) => <P s={24} w={w} d="M4 20V12M9 20V6M14 20v-5M19 20V9" />, Log: (w: number) => <P s={24} w={w} d="M12 7v10M7 12h10M12 2.5a9.5 9.5 0 100 19 9.5 9.5 0 000-19Z" />, Road: (w: number) => <P s={24} w={w} d="M9 3L5 21M15 3l4 18M12 4v3M12 11v3M12 18v3" />, Coach: (w: number) => <P s={24} w={w} d="M4 5h16v11H11l-5 4v-4H4z" />,
  camera: <P d="M3 7h4l2-3h6l2 3h4v13H3Z"><circle cx="12" cy="13" r="4" /></P>, barcode: <P d="M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14" />, pen: <P d="M4 20l1-5L16 4l4 4L9 19Z" />, plus: <P w={2.6} d="M12 4v16M4 12h16" />, watch: <P s={22} w={2.2} d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4M9.5 12l2 2 3.5-4"><circle cx="12" cy="12" r="6.5" /></P>, back: <P w={2.6} d="M15 4l-8 8 8 8" />, next: <P w={2.6} d="M9 4l8 8-8 8" />, cog: <P s={24} d="M4 7h10M18 7h2M4 17h2M10 17h10"><circle cx="16" cy="7" r="2.4" /><circle cx="8" cy="17" r="2.4" /></P>, bin: <P s={22} d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
};
