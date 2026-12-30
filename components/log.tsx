"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { now } from "@/lib/clock";
import { DAYS, gap, plus, short, weekday } from "@/lib/days";
import { goodCode } from "@/lib/food";
import { long } from "@/lib/paces";
import { is, type Op, type Thing, type Usual } from "@/lib/types";
import { add, change, correct, frac, inPortions, loggedFrom, portions, rename, resize, scale, single, total, type Item, type Nums } from "@/lib/usual";
import { Btn, num, Pick, Sheet, still, Switch, toTop, useC, uuid } from "./bits";
import { Bottle, Icon } from "./draw";
import { Supps } from "./supps";
import { litres, useFood } from "./today";
import { Add } from "./week";

type Read = { title: string; items: Item[]; oil: boolean; photo: string | null };
/** A phone photo is several megabytes. This makes it about sixty kilobytes, which is also what keeps it cheap. */
export async function shrink(file: Blob, edge = 768): Promise<string> {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally { URL.revokeObjectURL(url); }
}
async function readCode(file: Blob): Promise<string | null> {
  const { prepareZXingModule, readBarcodes } = await import("zxing-wasm/reader");
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing_reader.wasm" : prefix + path) } });
  const small = await (await fetch(await shrink(file, 1600))).blob();
  return (await readBarcodes(small, { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], tryHarder: true })).map((r) => r.text).find(goodCode) ?? null;
}
const WHY: Record<number, string> = { 422: "We couldn’t find food in that. Try another photo, or type it.", 429: "That’s the day’s limit for new photos. Type the numbers, or use a usual.", 503: "Photo reading isn’t switched on yet. It needs an Anthropic key in Vercel.", 0: "No signal. Your usuals still work." };
/** Asks for one estimate. Gives back the parts, or the words that say why not. */
async function estimate(body: { image: string } | { text: string }): Promise<Omit<Read, "photo"> | string> {
  try { const res = await fetch("/api/meal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) }); if (res.ok) return await res.json(); return res.status === 429 && (await res.json().catch(() => ({}))).why === "month" ? "This month’s AI limit is used up, so nothing more is spent. Usuals, barcodes and typed numbers still work." : WHY[res.status] ?? "That didn’t work. Try once more, or type it."; } catch { return WHY[0]; }
}

export function Log() {
  const { d, send, today, say, go } = useC(), [back, setBack] = useState(0), day = plus(today, -back), f = useFood(day), p = d.mine, quiet = p.food.aim === "quiet", eats = p.food.aim !== "off", [busy, setBusy] = useState(""), [oops, setOops] = useState(""), [read, setRead] = useState<Read | null>(null), [packet, setPacket] = useState<{ name: string; serving: number; per: { kcal: number; p: number; c: number; f: number } } | null>(null), [open, setOpen] = useState<"" | "type" | "sport" | "weight" | "code">(""), [one, setOne] = useState<string | null>(null), [edit, setEdit] = useState<string | null>(null);
  const photo = useRef<HTMLInputElement>(null), code = useRef<HTMLInputElement>(null), usual = d.things.filter(is("usual")).filter((t) => t.who === d.me).sort((a, b) => a.data.name.localeCompare(b.data.name)), night = d.mornings.find((m) => m.who === d.me && m.day === day), feel = d.things.filter(is("feel")).find((t) => t.who === d.me && t.day === day), weights = d.things.filter(is("weight")).filter((t) => t.who === d.me).sort((a, b) => a.day.localeCompare(b.day)), drinks = d.things.filter(is("drink")).filter((t) => t.who === d.me && t.day === day), item = d.things.filter(is("food")).find((t) => t.id === one), fix = usual.find((u) => u.id === edit);
  const put = (x: Usual, keep = false, part = 1) => { const id = uuid(), ops: Op[] = [{ t: "put", kind: "food", id, day, data: { name: x.name, ...scale(x, part), part, time: back ? null : now() } }]; if (keep) ops.push({ t: "put", kind: "usual", id: uuid(), day: today, data: x }); send(ops); say(`${x.name} logged.`, [{ t: "put", kind: "food", id, gone: true }]); };
  const drink = (ml: number, what: "water" | "coffee" = "water") => { const id = uuid(); send([{ t: "put", kind: "drink", id, day, data: { ml, what } }]); };
  const undo = (what: "water" | "coffee") => { const t = drinks.filter((x) => x.data.what === what).at(-1); if (t) send([{ t: "put", kind: "drink", id: t.id, gone: true }]); };
  async function ask(body: { image: string } | { text: string }, shown: string | null) {
    setOops(""); setBusy(shown ? "Reading your plate" : "Working it out");
    const got = await estimate(body); if (typeof got === "string") setOops(got); else setRead({ ...got, photo: shown });
    setBusy("");
  }
  async function product(c: string) { setBusy("Looking it up"); setOops(""); try { const res = await fetch(`/api/code?c=${c}`); if (res.ok) setPacket(await res.json()); else setOops(res.status === 404 ? "That product isn’t in the free food list. Take a photo of the label instead." : "The food list didn’t answer. Try a photo instead."); } catch { setOops(WHY[0]); } setBusy(""); }
  // An estimate opens from its top, and closing it lands on the food list, where the meal now is.
  const seen = useRef(false), food = useRef<HTMLElement>(null), reading = !!read;
  useLayoutEffect(() => { if (reading) toTop(); else if (seen.current) food.current?.scrollIntoView(); seen.current = reading; }, [reading]);
  if (read) return <Meal r={read} quiet={quiet} ai={d.ai} close={() => setRead(null)} log={(x, keep) => { put(x, keep); setRead(null); }} />;
  const Macro = ({ n, v, g }: { n: string; v: number; g: number | null }) => <div><span>{n}</span><span><b>{Math.round(v)}</b>{g ? ` of ${g} g` : " g"}</span><span className="bar"><i style={{ width: `${g ? Math.min(100, (v / g) * 100) : 0}%` }} /></span></div>;
  return <main className="log day-log"><section><div className="flip"><button type="button" aria-label="Day before" onClick={() => setBack(Math.min(30, back + 1))}>{Icon.back}</button><span>{back === 0 ? "Today" : back === 1 ? "Yesterday" : `${DAYS[weekday(day)]} ${short(day)}`}</span><button type="button" aria-label="Day after" disabled={!back} onClick={() => setBack(Math.max(0, back - 1))}>{Icon.next}</button></div><h1>Tap it and get on with your day.</h1></section>
    {p.food.water && <section className="wet"><Bottle part={f.drunk / f.t.water} /><div><span className="big xl">{litres(f.drunk)} l</span><span>of {litres(f.t.water)} l{f.t.extra ? `, ${litres(f.t.extra)} more than a rest day` : ""}</span><div className="pair"><Btn kind="ink" onClick={() => drink(250)}>+ Glass</Btn><Btn kind="ink" onClick={() => drink(500)}>+ Bottle</Btn></div>{f.drunk > 0 && <button type="button" className="link" onClick={() => undo("water")}>Take one off</button>}</div></section>}
    {eats && <section ref={food}><div className="split"><h2>Food</h2>{!quiet && f.t.kcal && <span><b>{num(Math.max(0, f.t.kcal - f.kcal))}</b> to go</span>}</div>
      {!quiet && <><div className="eaten"><span className="big xl">{num(f.kcal)}</span><p>{f.t.kcal ? `of ${num(f.t.kcal)}${f.t.train ? `, with ${num(f.t.train)} for training` : ""}` : "Add your weight, height and age for a target."}{f.t.easing ? ". A little under, to lose slowly" : ""}</p></div><span className="bar fat"><i style={{ width: `${Math.min(100, (f.kcal / (f.t.kcal ?? 2200)) * 100)}%` }} /></span>{(p.food.protein || p.food.carbs) && <div className="macros">{p.food.protein && <Macro n="Protein" v={f.p} g={f.t.p} />}{p.food.carbs && <Macro n="Carbs" v={f.c} g={f.t.c} />}{p.food.protein && p.food.carbs && <Macro n="Fat" v={f.f} g={f.t.f} />}</div>}{!f.t.kcal && <button type="button" className="link" onClick={() => go("me/4")}>Set up targets</button>}</>}
      <div className="tools"><button type="button" className="main" disabled={!!busy} onClick={() => photo.current?.click()}>{Icon.camera}Photo</button><button type="button" disabled={!!busy} onClick={() => code.current?.click()}>{Icon.barcode}Barcode</button><button type="button" disabled={!!busy} onClick={() => setOpen("type")}>{Icon.pen}Type it</button></div>
      <input ref={photo} type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; try { const s = await shrink(file); await ask({ image: s.split(",")[1] }, s); } catch { setBusy(""); setOops("That picture wouldn’t open. Try another."); } }} />
      <input ref={code} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setBusy("Reading the barcode"); const c = await readCode(file).catch(() => null); setBusy(""); if (c) await product(c); else setOpen("code"); }} />
      {f.eaten.length > 0 && <div>{f.eaten.map((t) => <button type="button" className="line" key={t.id} onClick={() => setOne(t.id)}><span>{t.data.name}{(t.data.time || portions(t) !== 1) && <small>{[t.data.time, portions(t) !== 1 && inPortions(portions(t))].filter(Boolean).join(", ")}</small>}</span>{!quiet && <b>{num(t.data.kcal)}</b>}</button>)}</div>}</section>}
    {eats && <section><h2>Your usuals, one tap</h2>{usual.length ? <div>{usual.map((u) => <div className="usual" key={u.id}><button type="button" className="line" onClick={(e) => still(e.currentTarget, () => put(u.data))}><span>{u.data.name}</span>{!quiet && <small>{num(u.data.kcal)}</small>}<i className="add">{Icon.plus}</i></button><button type="button" className="edit" aria-label={`Change ${u.data.name}`} onClick={() => setEdit(u.id)}>{Icon.pen}</button></div>)}</div> : <p>Save a meal as a usual and it shows here. Usuals work with no signal and never use AI.</p>}</section>}
    <Supps day={day} />
    <section><h2>And the rest</h2><div>{night?.sleep && <div className="line"><span>Slept, from your watch</span><b>{long(night.sleep)}</b></div>}
      <div className="line"><span>Legs</span><Pick label="Legs" of={[[1, "Heavy"], [2, "Fine"], [3, "Fresh"]]} value={feel?.data.legs ?? null} set={(legs) => send([{ t: "put", kind: "feel", id: feel?.id ?? uuid(), day, data: { legs } }])} /></div>
      {p.food.coffee && <div className="line"><span>Coffee</span><span className="step"><button type="button" aria-label="Less coffee" onClick={() => undo("coffee")}>−</button><b>{f.coffee}</b><button type="button" aria-label="More coffee" onClick={() => drink(200, "coffee")}>+</button></span></div>}
      {p.food.weight && <button type="button" className="line" onClick={() => setOpen("weight")}><span>Weight{weights.length > 0 && gap(weights.at(-1)!.day, today) < 7 && <small>Once a week is plenty</small>}</span><b>{weights.length ? `${weights.at(-1)!.data.kg} kg` : "Add"}</b></button>}
      <button type="button" className="line" onClick={() => setOpen("sport")}><span>Golf, padel or something else</span><b>Add</b></button></div><p>{d.mine.share.food && d.people.length > 1 ? `${d.people.find((x) => x !== d.me)} can see your food, water and weight. ` : "Only you see this screen. "}<button type="button" className="link" onClick={() => go("me/3")}>Change</button></p></section>
    {open === "sport" && <Add day={day} close={() => setOpen("")} />}
    {open === "type" && <Type close={() => setOpen("")} ask={(text) => { setOpen(""); void ask({ text }, null); }} put={(x, keep) => { put(x, keep); setOpen(""); }} ai={d.ai} quiet={quiet} />}
    {open === "code" && <Code close={() => setOpen("")} go={(c) => { setOpen(""); void product(c); }} />}
    {open === "weight" && <Kg last={weights.at(-1)?.data.kg ?? p.body.kg ?? 70} close={() => setOpen("")} save={(kg) => { const t = weights.find((x) => x.day === day); send([{ t: "put", kind: "weight", id: t?.id ?? uuid(), day, data: { kg } }, { t: "me", data: { body: { ...p.body, kg } } }]); setOpen(""); say("Noted."); }} />}
    {packet && <Packet x={packet} quiet={quiet} close={() => setPacket(null)} log={(x, keep) => { put(x, keep); setPacket(null); }} />}
    {item && <Eaten key={item.id} t={item} usual={usual.find((u) => u.data.name === item.data.name)} quiet={quiet} ai={d.ai} close={() => setOne(null)} edit={(id) => { setOne(null); setEdit(id); }} />}
    {fix && <Fix key={fix.id} u={fix} logged={loggedFrom(fix, d.things, day)} when={back === 0 ? "today" : back === 1 ? "yesterday" : `on ${short(day)}`} quiet={quiet} ai={d.ai} close={() => setEdit(null)} log={(part) => { put(fix.data, false, part); setEdit(null); }} />}
    {(busy || oops) && <div className="news">{busy ? <p className="busy" role="status">{busy}</p> : <><p role="alert">{oops}</p><button type="button" onClick={() => setOops("")}>OK</button></>}</div>}
  </main>;
}
/** The estimate, to nudge before it counts. */
function Meal({ r, quiet, ai, close, log }: { r: Read; quiet: boolean; ai: boolean; close: () => void; log: (x: Usual, keep: boolean) => void }) {
  const [items, setItems] = useState(r.items), [q, setQ] = useState(r.items.map(() => 1)), [oil, setOil] = useState(r.oil), [name, setName] = useState(r.title), [at, setAt] = useState<number | null>(null), sum = total(items, q, oil), out = () => ({ name: name.trim() || r.title, ...sum }), wrong = at === null ? undefined : items[at];
  // Puts new parts where the wrong one was, or at the end when something was missed. The rest stays as it was nudged.
  const swap = (by: Item[], called: string, much = 1) => { const i = at ?? items.length; setItems(items.toSpliced(i, 1, ...by)); setQ(q.toSpliced(i, 1, ...by.map(() => much))); if (wrong) setName(rename(name, wrong.name, called)); setAt(null); };
  return <main className="log">{r.photo && <img className="plate" src={r.photo} alt="Your meal" />}<section><h1>{name.trim() || r.title}.{quiet ? "" : ` About ${num(sum.kcal)}.`}</h1><p>{r.photo ? "We read what’s on the plate. If a food is wrong, tap it. If the amount is off, nudge it." : "If a food is wrong, tap it. If the amount is off, nudge it."}</p>
    <div><Parts items={items} q={q} set={setQ} quiet={quiet} wrong={setAt} /><button type="button" className="line" onClick={() => setAt(items.length)}><span>Something missing?</span><i className="add">{Icon.plus}</i></button><Switch l="Cooked in oil?" s={quiet ? "A photo can’t show this" : "A photo can’t show this. Adds 40."} on={oil} set={setOil} /></div>
    {at !== null && <Sheet key={at} label={wrong ? `Change ${wrong.name}` : "Add what’s missing"} close={() => setAt(null)}><Look title={wrong ? `Not ${wrong.name.toLowerCase()}? What was it?` : "What did we miss?"} hint={wrong ? "Bacon" : "Maple syrup"} about={wrong && wrong.grams ? `in place of ${wrong.name}, which looked like about ${Math.round(wrong.grams * (q[at] || 1))} ${wrong.drink ? "ml" : "g"}` : undefined} quiet={quiet} ai={ai} got={(x) => swap(x.items, x.items.length === 1 ? x.items[0].name : x.title)} hand={(what, n) => swap([{ name: what || wrong?.name || "Something else", grams: 0, drink: false, ...n }], what || wrong?.name || "")} same={wrong && ((what) => swap([{ ...wrong, name: what }], what, q[at]))} />{wrong && items.length > 1 && <button type="button" className="link" onClick={() => { setItems(items.toSpliced(at, 1)); setQ(q.toSpliced(at, 1)); setAt(null); }}>It wasn’t there at all</button>}</Sheet>}
    {!quiet && <div className="stats"><div className="stat"><span className="big">{sum.p} g</span><span>protein</span></div><div className="stat"><span className="big">{sum.c} g</span><span>carbs</span></div><div className="stat"><span className="big">{sum.f} g</span><span>fat</span></div></div>}
    <label className="text" htmlFor="mn"><span>Call it</span><input id="mn" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <Btn kind="hot" onClick={() => log(out(), false)}>Log it</Btn><Btn kind="quiet" onClick={() => log(out(), true)}>Log it and save as a usual</Btn><button type="button" className="link" onClick={close}>Don’t log this</button><p>An estimate, good to about a fifth either way. The photo isn’t kept.</p></section></main>;
}
function Parts({ items, q, set, quiet, wrong }: { items: Item[]; q: number[]; set: (q: number[]) => void; quiet: boolean; wrong?: (i: number) => void }) {
  const step = (i: number, by: number) => set(q.map((x, j) => (j === i ? Math.max(0, Math.min(4, x + by)) : x)));
  return items.map((x, i) => { const cal = quiet ? "" : `${num(x.kcal * q[i])} kcal`, what = <><span className={q[i] ? "" : "gone"}>{x.name}</span>{(cal || wrong) && <small>{cal}{wrong && <>{cal && ", "}<u>change</u></>}</small>}</>;
    return <div className="line" key={i}>{wrong ? <button type="button" className="what" aria-label={`${x.name}${cal && `, ${cal}`}. Change it`} onClick={() => wrong(i)}>{what}</button> : <span>{what}</span>}<span className="step"><button type="button" aria-label={`Less ${x.name}`} onClick={() => step(i, -0.25)}>−</button><b>{x.grams ? `${Math.round((x.grams * q[i]) / 5) * 5} ${x.drink ? "ml" : "g"}` : `× ${frac(q[i])}`}</b><button type="button" aria-label={`More ${x.name}`} onClick={() => step(i, 0.25)}>+</button></span></div>; });
}
/** How many portions, in quarters. */
const Portion = ({ n, set, x, quiet }: { n: number; set: (n: number) => void; x: Nums; quiet: boolean }) => <div className="line"><span>Portion{!quiet && <small>{num(x.kcal * n)} kcal, {Math.round(x.p * n)} g protein</small>}</span><span className="step"><button type="button" aria-label="Smaller portion" disabled={n <= 0.25} onClick={() => set(n - 0.25)}>−</button><b role="status">{frac(n)}</b><button type="button" aria-label="Bigger portion" disabled={n >= 6} onClick={() => set(n + 0.25)}>+</button></span></div>;
type Typed = Record<keyof Nums, string>;
const NONE: Typed = { kcal: "", p: "", c: "", f: "" }, typed = (n: Nums): Typed => ({ kcal: String(n.kcal), p: String(n.p), c: String(n.c), f: String(n.f) }), read = (n: Typed): Nums => ({ kcal: +n.kcal || 0, p: +n.p || 0, c: +n.c || 0, f: +n.f || 0 });
const Four = ({ id, n, set }: { id: string; n: Typed; set: (n: Typed) => void }) => <div className="four">{(["kcal", "p", "c", "f"] as const).map((k) => <label className="num" key={k} htmlFor={`${id}${k}`}><span>{{ kcal: "Calories", p: "Protein, g", c: "Carbs, g", f: "Fat, g" }[k]}</span><input id={`${id}${k}`} type="number" inputMode="decimal" min={0} value={n[k]} onChange={(e) => set({ ...n, [k]: e.target.value })} /></label>)}</div>;
/** A usual, this once in another portion, or changed for good. */
function Fix({ u, logged, when, quiet, ai, close, log }: { u: Extract<Thing, { kind: "usual" }>; logged: Extract<Thing, { kind: "food" }>[]; when: string; quiet: boolean; ai: boolean; close: () => void; log: (part: number) => void }) {
  const { send, say } = useC(), [part, setPart] = useState(1), [good, setGood] = useState(false), [also, setAlso] = useState(true);
  if (good) return <Form title="Change this usual" was={u.data} quiet={quiet} ai={ai} close={close} save={(to) => { const { ops, undo } = change(u, to, also ? logged : []); send(ops); say("Usual changed.", undo); }}>{logged.length > 0 && <Switch l={`Change what you logged ${when} too`} on={also} set={setAlso} />}</Form>;
  return <Sheet key="once" label={u.data.name} close={close}><h2>{u.data.name}</h2><Portion n={part} set={setPart} x={u.data} quiet={quiet} /><Btn kind="hot" onClick={() => log(part)}>Log it</Btn><p>This changes only what you log now. The usual stays one portion.</p><Btn kind="soft" onClick={() => setGood(true)}>Change the usual itself</Btn>
    <button type="button" className="link" onClick={() => { send([{ t: "put", kind: "usual", id: u.id, gone: true }]); close(); say("No longer a usual.", [{ t: "put", kind: "usual", id: u.id, day: u.day, data: u.data }]); }}>Take off my usuals</button></Sheet>;
}
/** Something already logged: how much it was, or what it was. */
function Eaten({ t, usual, quiet, ai, close, edit }: { t: Extract<Thing, { kind: "food" }>; usual?: Extract<Thing, { kind: "usual" }>; quiet: boolean; ai: boolean; close: () => void; edit: (id: string) => void }) {
  const { send, say, today } = useC(), was = portions(t), one = single(t), [part, setPart] = useState(was), [fix, setFix] = useState(false);
  if (fix) return <Form title="Fix this one" was={t.data} quiet={quiet} ai={ai} close={close} save={(to) => { const { ops, undo } = correct(t, to); send(ops); say("Changed.", undo); }} />;
  return <Sheet key="eaten" label={t.data.name} close={close}><h2>{t.data.name}</h2><Portion n={part} set={setPart} x={one} quiet={quiet} /><p>Had a second helping? Make it bigger.</p><Btn disabled={part === was} onClick={() => { const { ops, undo } = resize(t, part); send(ops); close(); say("Portion changed.", undo); }}>Save</Btn><Btn kind="soft" onClick={() => setFix(true)}>Something’s not right</Btn>
    <Btn kind="quiet" onClick={() => { send([{ t: "put", kind: "food", id: t.id, gone: true }]); close(); say("Removed.", [{ t: "put", kind: "food", id: t.id, day: t.day, data: t.data }]); }}>Remove</Btn>
    {usual ? <button type="button" className="link" onClick={() => edit(usual.id)}>Open the usual</button> : <button type="button" className="link" onClick={() => { send([{ t: "put", kind: "usual", id: uuid(), day: today, data: one }]); close(); say("Saved as a usual."); }}>Save as a usual</button>}</Sheet>;
}
/** The name and numbers of a meal, and anything that should be added to it. */
function Form({ title, was, quiet, ai, close, save, children }: { title: string; was: Usual; quiet: boolean; ai: boolean; close: () => void; save: (to: Usual) => void; children?: ReactNode }) {
  const [name, setName] = useState(was.name), [n, setN] = useState(() => typed(was)), [more, setMore] = useState(false), [added, setAdded] = useState<string[]>([]);
  if (more) return <Sheet key="more" label="Add to it" close={close}><More to={name.trim() || was.name} quiet={quiet} ai={ai} back={() => setMore(false)} put={(what, x) => { setN(typed(add(read(n), x))); setAdded([...added, what]); setMore(false); }} /></Sheet>;
  return <Sheet key="form" label={`Change ${was.name}`} close={close}><h2>{title}</h2><label className="text" htmlFor="fn"><span>Call it</span><input id="fn" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
    {(ai || !quiet) && <Btn kind="soft" onClick={() => setMore(true)}>Add something to it</Btn>}{added.length > 0 && <p className="ink" role="status">Added {added.join(", ")}. Save to keep it.</p>}
    {!quiet && <Four id="f" n={n} set={setN} />}{children}
    <Btn disabled={!name.trim()} onClick={() => { save({ name, ...read(n) }); close(); }}>Save</Btn></Sheet>;
}
type Got = Omit<Read, "photo">;
/** Asks what a food was, and works out its numbers or takes them by hand. `same` keeps the numbers and changes only the name. */
function Look({ title, hint, about, quiet, ai, got, hand, same }: { title: string; hint: string; about?: string; quiet: boolean; ai: boolean; got: (r: Got) => void; hand: (what: string, n: Nums) => void; same?: (what: string) => void }) {
  const [text, setText] = useState(""), [own, setOwn] = useState(!ai && !quiet), [n, setN] = useState(NONE), [busy, setBusy] = useState(false), [oops, setOops] = useState(""), what = text.trim();
  const ask = async () => { setOops(""); setBusy(true); const r = await estimate({ text: about ? `${what} (${about})` : what }); setBusy(false); if (typeof r === "string") setOops(r); else got(r); };
  return <><h2>{title}</h2><label className="text" htmlFor="lk"><span className="hide">Food</span><input id="lk" maxLength={120} placeholder={hint} value={text} onChange={(e) => setText(e.target.value)} /></label>
    {own ? <><Four id="m" n={n} set={setN} /><Btn disabled={!Object.values(read(n)).some((v) => v > 0)} onClick={() => hand(what, read(n))}>Use these</Btn>{ai && <button type="button" className="link" onClick={() => setOwn(false)}>Work it out for me</button>}</> : <>{ai && <Btn disabled={busy || what.length < 2} onClick={() => void ask()}>{busy ? "Working it out" : "Work it out"}</Btn>}{!quiet && <button type="button" className="link" onClick={() => setOwn(true)}>I know the numbers</button>}</>}
    {same && <button type="button" className="link" disabled={busy || !what} onClick={() => same(what)}>{quiet ? "Only change the name" : "Only change the name, keep the numbers"}</button>}{oops && <p className="warn" role="alert">{oops}</p>}</>;
}
/** Something that goes with a meal, and how much of it. */
function More({ to, quiet, ai, back, put }: { to: string; quiet: boolean; ai: boolean; back: () => void; put: (what: string, x: Nums) => void }) {
  const [got, setGot] = useState<Got | null>(null), [q, setQ] = useState<number[]>([]), [oil, setOil] = useState(false);
  if (got) { const x = total(got.items, q, oil); return <><h2>{got.title}.{quiet ? "" : ` About ${num(x.kcal)}.`}</h2><p>Set how much you have.</p><div><Parts items={got.items} q={q} set={setQ} quiet={quiet} />{got.oil && <Switch l="Cooked in oil?" s={quiet ? undefined : "Adds 40."} on={oil} set={setOil} />}</div><Btn disabled={!q.some(Boolean)} onClick={() => put(got.items.filter((_, i) => q[i]).map((i) => i.name.toLowerCase()).join(", "), x)}>Add it</Btn><button type="button" className="link" onClick={() => setGot(null)}>Try again</button></>; }
  return <><Look title={`What goes with ${to}?`} hint="A cup of full cream milk" quiet={quiet} ai={ai} got={(r) => { setGot(r); setQ(r.items.map(() => 1)); setOil(r.oil); }} hand={(what, n) => put(what || "your numbers", n)} /><button type="button" className="link" onClick={back}>Back</button></>;
}
function Type({ close, ask, put, ai, quiet }: { close: () => void; ask: (t: string) => void; put: (x: Usual, keep: boolean) => void; ai: boolean; quiet: boolean }) {
  const [text, setText] = useState(""), [hand, setHand] = useState(!ai), [n, setN] = useState(NONE), x = () => ({ name: text.trim().slice(0, 120), ...read(n) });
  return <Sheet label="Type it" close={close}><h2>What did you have?</h2><label className="text" htmlFor="ty"><span className="hide">Food</span><textarea id="ty" rows={2} maxLength={500} placeholder="Two eggs on toast with avo, flat white" value={text} onChange={(e) => setText(e.target.value)} /></label>
    {hand ? <>{!quiet && <Four id="n" n={n} set={setN} />}<Btn disabled={!text.trim()} onClick={() => put(x(), false)}>Log it</Btn><Btn kind="quiet" disabled={!text.trim()} onClick={() => put(x(), true)}>Log it and save as a usual</Btn>{ai && <button type="button" className="link" onClick={() => setHand(false)}>Work it out for me</button>}</> : <><Btn disabled={text.trim().length < 2} onClick={() => ask(text.trim())}>Work it out</Btn><button type="button" className="link" onClick={() => setHand(true)}>I know the numbers</button></>}</Sheet>;
}
function Code({ close, go }: { close: () => void; go: (c: string) => void }) { const [c, setC] = useState(""); return <Sheet label="Barcode" close={close}><h2>We couldn’t read the stripes.</h2><label className="text" htmlFor="cd"><span>Type the number under them</span><input id="cd" inputMode="numeric" maxLength={14} value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} /></label><Btn disabled={!goodCode(c)} onClick={() => go(c)}>Look it up</Btn></Sheet>; }
function Kg({ last, close, save }: { last: number; close: () => void; save: (kg: number) => void }) { const [v, setV] = useState(String(last)), n = +v.replace(",", "."); return <Sheet label="Weight" close={close}><h2>Weight</h2><label className="num" htmlFor="kgn"><span>Kilograms</span><input id="kgn" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></label><p>Same time of day, once a week. A single number means little.</p><Btn disabled={!(n >= 20 && n <= 300)} onClick={() => save(Math.round(n * 10) / 10)}>Save</Btn></Sheet>; }
function Packet({ x, quiet, close, log }: { x: { name: string; serving: number; per: { kcal: number; p: number; c: number; f: number } }; quiet: boolean; close: () => void; log: (x: Usual, keep: boolean) => void }) {
  const [g, setG] = useState(x.serving), k = g / 100, by = g >= 100 ? 25 : 5, out = { name: x.name, kcal: Math.round(x.per.kcal * k), p: Math.round(x.per.p * k), c: Math.round(x.per.c * k), f: Math.round(x.per.f * k) };
  return <Sheet label={x.name} close={close}><h2>{x.name}</h2><div className="line"><span>How much{!quiet && <small>{num(out.kcal)} kcal, {out.p} g protein</small>}</span><span className="step"><button type="button" aria-label="Less" onClick={() => setG(Math.max(5, g - by))}>−</button><b>{g} g</b><button type="button" aria-label="More" onClick={() => setG(Math.min(2000, g + by))}>+</button></span></div><Btn kind="hot" onClick={() => log(out, false)}>Log it</Btn><Btn kind="quiet" onClick={() => log(out, true)}>Log it and save as a usual</Btn><p>From Open Food Facts, which anyone can edit. Check the packet if it looks odd.</p></Sheet>;
}
