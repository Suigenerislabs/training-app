"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { now } from "@/lib/clock";
import { DAYS, gap, plus, short, weekday } from "@/lib/days";
import { goodCode } from "@/lib/food";
import { long } from "@/lib/paces";
import { is, type Food, type Op, type Thing } from "@/lib/types";
import { add, change, loggedFrom, total, type Item, type Nums } from "@/lib/usual";
import { Btn, num, Pick, Sheet, still, Switch, toTop, useC, uuid } from "./bits";
import { Bottle, Icon } from "./draw";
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
  const put = (x: Omit<Food, "time">, keep = false) => { const id = uuid(), ops: Op[] = [{ t: "put", kind: "food", id, day, data: { ...x, time: back ? null : now() } }]; if (keep) ops.push({ t: "put", kind: "usual", id: uuid(), day: today, data: x }); send(ops); say(`${x.name} logged.`, [{ t: "put", kind: "food", id, gone: true }]); };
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
  if (read) return <Meal r={read} quiet={quiet} close={() => setRead(null)} log={(x, keep) => { put(x, keep); setRead(null); }} />;
  const Macro = ({ n, v, g }: { n: string; v: number; g: number | null }) => <div><span>{n}</span><span><b>{Math.round(v)}</b>{g ? ` of ${g} g` : " g"}</span><span className="bar"><i style={{ width: `${g ? Math.min(100, (v / g) * 100) : 0}%` }} /></span></div>;
  return <main className="log day-log"><section><div className="flip"><button type="button" aria-label="Day before" onClick={() => setBack(Math.min(30, back + 1))}>{Icon.back}</button><span>{back === 0 ? "Today" : back === 1 ? "Yesterday" : `${DAYS[weekday(day)]} ${short(day)}`}</span><button type="button" aria-label="Day after" disabled={!back} onClick={() => setBack(Math.max(0, back - 1))}>{Icon.next}</button></div><h1>Tap it and get on with your day.</h1></section>
    {p.food.water && <section className="wet"><Bottle part={f.drunk / f.t.water} /><div><span className="big xl">{litres(f.drunk)} l</span><span>of {litres(f.t.water)} l{f.t.extra ? `, ${litres(f.t.extra)} more than a rest day` : ""}</span><div className="pair"><Btn kind="ink" onClick={() => drink(250)}>+ Glass</Btn><Btn kind="ink" onClick={() => drink(500)}>+ Bottle</Btn></div>{f.drunk > 0 && <button type="button" className="link" onClick={() => undo("water")}>Take one off</button>}</div></section>}
    {eats && <section ref={food}><div className="split"><h2>Food</h2>{!quiet && f.t.kcal && <span><b>{num(Math.max(0, f.t.kcal - f.kcal))}</b> to go</span>}</div>
      {!quiet && <><div className="eaten"><span className="big xl">{num(f.kcal)}</span><p>{f.t.kcal ? `of ${num(f.t.kcal)}${f.t.train ? `, with ${num(f.t.train)} for training` : ""}` : "Add your weight, height and age for a target."}{f.t.easing ? ". A little under, to lose slowly" : ""}</p></div><span className="bar fat"><i style={{ width: `${Math.min(100, (f.kcal / (f.t.kcal ?? 2200)) * 100)}%` }} /></span>{(p.food.protein || p.food.carbs) && <div className="macros">{p.food.protein && <Macro n="Protein" v={f.p} g={f.t.p} />}{p.food.carbs && <Macro n="Carbs" v={f.c} g={f.t.c} />}{p.food.protein && p.food.carbs && <Macro n="Fat" v={f.f} g={f.t.f} />}</div>}{!f.t.kcal && <button type="button" className="link" onClick={() => go("me/4")}>Set up targets</button>}</>}
      <div className="tools"><button type="button" className="main" disabled={!!busy} onClick={() => photo.current?.click()}>{Icon.camera}Photo</button><button type="button" disabled={!!busy} onClick={() => code.current?.click()}>{Icon.barcode}Barcode</button><button type="button" disabled={!!busy} onClick={() => setOpen("type")}>{Icon.pen}Type it</button></div>
      <input ref={photo} type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; try { const s = await shrink(file); await ask({ image: s.split(",")[1] }, s); } catch { setBusy(""); setOops("That picture wouldn’t open. Try another."); } }} />
      <input ref={code} type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; setBusy("Reading the barcode"); const c = await readCode(file).catch(() => null); setBusy(""); if (c) await product(c); else setOpen("code"); }} />
      {f.eaten.length > 0 && <div>{f.eaten.map((t) => <button type="button" className="line" key={t.id} onClick={() => setOne(t.id)}><span>{t.data.name}{t.data.time && <small>{t.data.time}</small>}</span>{!quiet && <b>{num(t.data.kcal)}</b>}</button>)}</div>}</section>}
    {eats && <section><h2>Your usuals, one tap</h2>{usual.length ? <div>{usual.map((u) => <div className="usual" key={u.id}><button type="button" className="line" onClick={(e) => still(e.currentTarget, () => put(u.data))}><span>{u.data.name}</span>{!quiet && <small>{num(u.data.kcal)}</small>}<i className="add">{Icon.plus}</i></button><button type="button" className="edit" aria-label={`Change ${u.data.name}`} onClick={() => setEdit(u.id)}>{Icon.pen}</button></div>)}</div> : <p>Save a meal as a usual and it shows here. Usuals work with no signal and never use AI.</p>}</section>}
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
    {item && <Sheet label={item.data.name} close={() => setOne(null)}><h2>{item.data.name}</h2>{!quiet && <p className="ink">{num(item.data.kcal)} kcal, {Math.round(item.data.p)} g protein, {Math.round(item.data.c)} g carbs, {Math.round(item.data.f)} g fat</p>}{!usual.some((u) => u.data.name === item.data.name) && <Btn kind="soft" onClick={() => { const { time, ...x } = item.data; send([{ t: "put", kind: "usual", id: uuid(), day: today, data: x }]); setOne(null); say("Saved as a usual."); }}>Save as a usual</Btn>}<Btn kind="quiet" onClick={() => { const { id, data } = item; send([{ t: "put", kind: "food", id, gone: true }]); setOne(null); say("Removed.", [{ t: "put", kind: "food", id, day, data }]); }}>Remove</Btn>{usual.filter((u) => u.data.name === item.data.name).map((u) => <button key={u.id} type="button" className="link" onClick={() => { setOne(null); setEdit(u.id); }}>Change the usual</button>)}</Sheet>}
    {fix && <Fix key={fix.id} u={fix} logged={loggedFrom(fix, d.things, day)} when={back === 0 ? "today" : back === 1 ? "yesterday" : `on ${short(day)}`} quiet={quiet} ai={d.ai} close={() => setEdit(null)} />}
    {(busy || oops) && <div className="news">{busy ? <p className="busy" role="status">{busy}</p> : <><p role="alert">{oops}</p><button type="button" onClick={() => setOops("")}>OK</button></>}</div>}
  </main>;
}
/** The estimate, to nudge before it counts. */
function Meal({ r, quiet, close, log }: { r: Read; quiet: boolean; close: () => void; log: (x: Omit<Food, "time">, keep: boolean) => void }) {
  const [q, setQ] = useState(r.items.map(() => 1)), [oil, setOil] = useState(r.oil), [name, setName] = useState(r.title), sum = total(r.items, q, oil), out = () => ({ name: name.trim() || r.title, ...sum });
  return <main className="log">{r.photo && <img className="plate" src={r.photo} alt="Your meal" />}<section><h1>{r.title}.{quiet ? "" : ` About ${num(sum.kcal)}.`}</h1><p>{r.photo ? "We read what’s on the plate. You know how much, so nudge anything that looks off." : "Nudge anything that looks off."}</p>
    <div><Parts items={r.items} q={q} set={setQ} quiet={quiet} /><Switch l="Cooked in oil?" s={quiet ? "A photo can’t show this" : "A photo can’t show this. Adds 40."} on={oil} set={setOil} /></div>
    {!quiet && <div className="stats"><div className="stat"><span className="big">{sum.p} g</span><span>protein</span></div><div className="stat"><span className="big">{sum.c} g</span><span>carbs</span></div><div className="stat"><span className="big">{sum.f} g</span><span>fat</span></div></div>}
    <label className="text" htmlFor="mn"><span>Call it</span><input id="mn" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <Btn kind="hot" onClick={() => log(out(), false)}>Log it</Btn><Btn kind="quiet" onClick={() => log(out(), true)}>Log it and save as a usual</Btn><button type="button" className="link" onClick={close}>Don’t log this</button><p>An estimate, good to about a fifth either way. The photo isn’t kept.</p></section></main>;
}
function Parts({ items, q, set, quiet }: { items: Item[]; q: number[]; set: (q: number[]) => void; quiet: boolean }) {
  const step = (i: number, by: number) => set(q.map((x, j) => (j === i ? Math.max(0, Math.min(4, x + by)) : x)));
  return items.map((x, i) => <div className="line" key={i}><span className={q[i] ? "" : "gone"}>{x.name}{!quiet && <small>{num(x.kcal * q[i])} kcal</small>}</span><span className="step"><button type="button" aria-label={`Less ${x.name}`} onClick={() => step(i, -0.25)}>−</button><b>{Math.round((x.grams * q[i]) / 5) * 5} {x.drink ? "ml" : "g"}</b><button type="button" aria-label={`More ${x.name}`} onClick={() => step(i, 0.25)}>+</button></span></div>);
}
type Typed = Record<keyof Nums, string>;
const NONE: Typed = { kcal: "", p: "", c: "", f: "" }, typed = (n: Nums): Typed => ({ kcal: String(n.kcal), p: String(n.p), c: String(n.c), f: String(n.f) }), read = (n: Typed): Nums => ({ kcal: +n.kcal || 0, p: +n.p || 0, c: +n.c || 0, f: +n.f || 0 });
const Four = ({ id, n, set }: { id: string; n: Typed; set: (n: Typed) => void }) => <div className="four">{(["kcal", "p", "c", "f"] as const).map((k) => <label className="num" key={k} htmlFor={`${id}${k}`}><span>{{ kcal: "Calories", p: "Protein, g", c: "Carbs, g", f: "Fat, g" }[k]}</span><input id={`${id}${k}`} type="number" inputMode="decimal" min={0} value={n[k]} onChange={(e) => set({ ...n, [k]: e.target.value })} /></label>)}</div>;
/** Changes a usual: its name, its numbers, or something that always goes with it. */
function Fix({ u, logged, when, quiet, ai, close }: { u: Extract<Thing, { kind: "usual" }>; logged: Extract<Thing, { kind: "food" }>[]; when: string; quiet: boolean; ai: boolean; close: () => void }) {
  const { send, say } = useC(), [name, setName] = useState(u.data.name), [n, setN] = useState(() => typed(u.data)), [also, setAlso] = useState(true), [more, setMore] = useState(false), [added, setAdded] = useState<string[]>([]);
  if (more) return <Sheet key="more" label="Add to it" close={close}><More to={name.trim() || u.data.name} quiet={quiet} ai={ai} back={() => setMore(false)} put={(what, x) => { setN(typed(add(read(n), x))); setAdded([...added, what]); setMore(false); }} /></Sheet>;
  const save = () => { const { ops, undo } = change(u, { name, ...read(n) }, also ? logged : []); send(ops); close(); say("Usual changed.", undo); };
  return <Sheet key="fix" label={`Change ${u.data.name}`} close={close}><h2>Change this usual</h2><label className="text" htmlFor="fn"><span>Call it</span><input id="fn" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
    {(ai || !quiet) && <Btn kind="soft" onClick={() => setMore(true)}>Add something to it</Btn>}{added.length > 0 && <p className="ink" role="status">Added {added.join(", ")}. Save to keep it.</p>}
    {!quiet && <Four id="f" n={n} set={setN} />}
    {logged.length > 0 && <Switch l={`Change what you logged ${when} too`} on={also} set={setAlso} />}
    <Btn disabled={!name.trim()} onClick={save}>Save</Btn>
    <button type="button" className="link" onClick={() => { send([{ t: "put", kind: "usual", id: u.id, gone: true }]); close(); say("No longer a usual.", [{ t: "put", kind: "usual", id: u.id, day: u.day, data: u.data }]); }}>Take off my usuals</button></Sheet>;
}
function More({ to, quiet, ai, back, put }: { to: string; quiet: boolean; ai: boolean; back: () => void; put: (what: string, x: Nums) => void }) {
  const [text, setText] = useState(""), [hand, setHand] = useState(!ai), [n, setN] = useState(NONE), [busy, setBusy] = useState(false), [oops, setOops] = useState(""), [got, setGot] = useState<Omit<Read, "photo"> | null>(null), [q, setQ] = useState<number[]>([]), [oil, setOil] = useState(false);
  const ask = async () => { setOops(""); setBusy(true); const r = await estimate({ text: text.trim() }); setBusy(false); if (typeof r === "string") setOops(r); else { setGot(r); setQ(r.items.map(() => 1)); setOil(r.oil); } };
  if (got) { const x = total(got.items, q, oil); return <><h2>{got.title}.{quiet ? "" : ` About ${num(x.kcal)}.`}</h2><p>Set how much you usually have.</p><div><Parts items={got.items} q={q} set={setQ} quiet={quiet} />{got.oil && <Switch l="Cooked in oil?" s={quiet ? undefined : "Adds 40."} on={oil} set={setOil} />}</div><Btn disabled={!q.some(Boolean)} onClick={() => put(got.items.filter((_, i) => q[i]).map((i) => i.name.toLowerCase()).join(", "), x)}>Add it</Btn><button type="button" className="link" onClick={() => setGot(null)}>Try again</button></>; }
  return <><h2>What goes with {to}?</h2><label className="text" htmlFor="mo"><span className="hide">What to add</span><input id="mo" maxLength={120} placeholder="A cup of full cream milk" value={text} onChange={(e) => setText(e.target.value)} /></label>
    {hand ? <><Four id="m" n={n} set={setN} /><Btn disabled={!Object.values(read(n)).some((v) => v > 0)} onClick={() => put(text.trim() || "your numbers", read(n))}>Add it</Btn>{ai && <button type="button" className="link" onClick={() => setHand(false)}>Work it out for me</button>}</> : <><Btn disabled={busy || text.trim().length < 2} onClick={() => void ask()}>{busy ? "Working it out" : "Work it out"}</Btn>{!quiet && <button type="button" className="link" onClick={() => setHand(true)}>I know the numbers</button>}</>}
    {oops && <p className="warn" role="alert">{oops}</p>}<button type="button" className="link" onClick={back}>Back</button></>;
}
function Type({ close, ask, put, ai, quiet }: { close: () => void; ask: (t: string) => void; put: (x: Omit<Food, "time">, keep: boolean) => void; ai: boolean; quiet: boolean }) {
  const [text, setText] = useState(""), [hand, setHand] = useState(!ai), [n, setN] = useState(NONE), x = () => ({ name: text.trim().slice(0, 120), ...read(n) });
  return <Sheet label="Type it" close={close}><h2>What did you have?</h2><label className="text" htmlFor="ty"><span className="hide">Food</span><textarea id="ty" rows={2} maxLength={500} placeholder="Two eggs on toast with avo, flat white" value={text} onChange={(e) => setText(e.target.value)} /></label>
    {hand ? <>{!quiet && <Four id="n" n={n} set={setN} />}<Btn disabled={!text.trim()} onClick={() => put(x(), false)}>Log it</Btn><Btn kind="quiet" disabled={!text.trim()} onClick={() => put(x(), true)}>Log it and save as a usual</Btn>{ai && <button type="button" className="link" onClick={() => setHand(false)}>Work it out for me</button>}</> : <><Btn disabled={text.trim().length < 2} onClick={() => ask(text.trim())}>Work it out</Btn><button type="button" className="link" onClick={() => setHand(true)}>I know the numbers</button></>}</Sheet>;
}
function Code({ close, go }: { close: () => void; go: (c: string) => void }) { const [c, setC] = useState(""); return <Sheet label="Barcode" close={close}><h2>We couldn’t read the stripes.</h2><label className="text" htmlFor="cd"><span>Type the number under them</span><input id="cd" inputMode="numeric" maxLength={14} value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} /></label><Btn disabled={!goodCode(c)} onClick={() => go(c)}>Look it up</Btn></Sheet>; }
function Kg({ last, close, save }: { last: number; close: () => void; save: (kg: number) => void }) { const [v, setV] = useState(String(last)), n = +v.replace(",", "."); return <Sheet label="Weight" close={close}><h2>Weight</h2><label className="num" htmlFor="kgn"><span>Kilograms</span><input id="kgn" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></label><p>Same time of day, once a week. A single number means little.</p><Btn disabled={!(n >= 20 && n <= 300)} onClick={() => save(Math.round(n * 10) / 10)}>Save</Btn></Sheet>; }
function Packet({ x, quiet, close, log }: { x: { name: string; serving: number; per: { kcal: number; p: number; c: number; f: number } }; quiet: boolean; close: () => void; log: (x: Omit<Food, "time">, keep: boolean) => void }) {
  const [g, setG] = useState(x.serving), k = g / 100, by = g >= 100 ? 25 : 5, out = { name: x.name, kcal: Math.round(x.per.kcal * k), p: Math.round(x.per.p * k), c: Math.round(x.per.c * k), f: Math.round(x.per.f * k) };
  return <Sheet label={x.name} close={close}><h2>{x.name}</h2><div className="line"><span>How much{!quiet && <small>{num(out.kcal)} kcal, {out.p} g protein</small>}</span><span className="step"><button type="button" aria-label="Less" onClick={() => setG(Math.max(5, g - by))}>−</button><b>{g} g</b><button type="button" aria-label="More" onClick={() => setG(Math.min(2000, g + by))}>+</button></span></div><Btn kind="hot" onClick={() => log(out, false)}>Log it</Btn><Btn kind="quiet" onClick={() => log(out, true)}>Log it and save as a usual</Btn><p>From Open Food Facts, which anyone can edit. Check the packet if it looks odd.</p></Sheet>;
}
