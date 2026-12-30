// Sun Up widget. Runs inside Scriptable, which fetches it anew each time, so a change here needs no new paste.
const INK = new Color("#06262b"), WHITE = new Color("#ffffff"), SUN = new Color("#ffd23f"), DEEP = new Color("#0b4a52");
const files = FileManager.local(), dir = files.cacheDirectory(), HOUR = 3600000;
const read = (name) => { try { return JSON.parse(files.readString(files.joinPath(dir, name))); } catch (e) { return null; } };
const write = (name, value) => files.writeString(files.joinPath(dir, name), JSON.stringify(value));
const size = config.widgetFamily || "medium", wide = size === "medium" || size === "large" || size === "extraLarge", tall = size === "large" || size === "extraLarge", lock = size.startsWith("accessory");
const PAGES = { today: "Today", gym: "Gym", food: "Food" };

async function ask(home, key, body) {
  const r = new Request(home + "/api/widget");
  r.headers = Object.assign({ "X-Widget-Key": key }, body ? { "Content-Type": "application/json" } : {});
  r.timeoutInterval = 15;
  if (body) { r.method = "POST"; r.body = JSON.stringify(body); }
  const got = await r.loadJSON();
  return { status: r.response.statusCode, got };
}
/** The day, as fresh as can be had. What was kept is only shown on its own day. */
async function load(home, key, quick) {
  const kept = read("sun-up-card.json"), old = kept && kept.key === key && kept.card.until > Date.now() ? kept.card : null;
  if (quick && old) return old;
  try {
    const { status, got } = await ask(home, key);
    if (status === 401) { write("sun-up-card.json", null); return { title: "Widget off", lines: ["Make a new one in Settings"] }; }
    if (!got.until) throw new Error("No answer");
    write("sun-up-card.json", { key, card: got });
    return got;
  } catch (e) { return old || { title: "No signal", lines: ["It tries again by itself"] }; }
}
/** Sets wait here until the server has them, so a gym with no signal loses nothing. True when one got through. */
async function send(home, key) {
  let sent = false;
  for (const set of (read("sun-up-sets.json") || []).filter((x) => x.key === key)) {
    const { key: own, ...body } = set;
    let r;
    try { r = await ask(home, key, body); } catch (e) { return sent; }
    if (r.status !== 200 && r.status !== 400) return sent;
    if (r.got.until) { write("sun-up-card.json", { key, card: r.got }); sent = true; }
    write("sun-up-sets.json", (read("sun-up-sets.json") || []).filter((x) => x.id !== set.id));
  }
  return sent;
}
/** Plates go up in 2.5, light dumbbells in 1. The same steps as lib/gym.ts. */
const heavier = (kg) => Math.min(500, kg < 10 ? kg + 1 : kg + 2.5), lighter = (kg) => Math.max(0, kg <= 10 ? kg - 1 : Math.max(10, kg - 2.5));
const full = (x) => x.done >= Math.max(1, x.sets);
/** Which exercise is up, and the weight and reps set for it. Starts at the first one not finished. */
function lifting(c, key) {
  const wait = (read("sun-up-sets.json") || []).filter((x) => x.key === key && x.day === c.day);
  const list = (c.gym || []).map((x) => { const w = wait.filter((y) => y.name === x.name); return w.length ? Object.assign({}, x, { done: x.done + w.length, kg: w[w.length - 1].kg, n: w[w.length - 1].n, now: w.length + (w.length > 1 ? " sets" : " set") + " waiting for signal" }) : x; });
  const g = read("sun-up-gym.json"), at = g && g.day === c.day ? list.findIndex((x) => x.name === g.name) : -1, i = at >= 0 ? at : Math.max(0, list.findIndex((x) => !full(x))), x = list[i];
  return { list, i, kg: at >= 0 && g.kg !== null ? g.kg : x ? x.kg : 0, n: at >= 0 && g.n !== null ? g.n : x ? x.n : 0, t: g ? g.t || 0 : 0 };
}
/** One tap on the gym page. */
function lift(c, key, what) {
  const g = lifting(c, key), x = g.list[g.i];
  if (!x) return;
  const keep = (name, kg, n, t) => write("sun-up-gym.json", { day: c.day, name, kg, n, t: t || g.t }), step = x.secs ? 5 : 1, go = (i) => keep(g.list[(i + g.list.length) % g.list.length].name, null, null);
  if (what === "kg+") keep(x.name, heavier(g.kg), g.n);
  else if (what === "kg-") keep(x.name, lighter(g.kg), g.n);
  else if (what === "n+") keep(x.name, g.kg, Math.min(999, g.n + step));
  else if (what === "n-") keep(x.name, g.kg, Math.max(1, g.n - step));
  else if (what === "next") go(g.i + 1);
  else if (what === "prev") go(g.i - 1);
  else if (what.startsWith("at")) go(+what.slice(2));
  else if (what === "save" && Date.now() - g.t > 2500) {   // a double tap is one set
    const set = { id: UUID.string(), day: c.day, name: x.name, kg: x.weight ? g.kg : 0, n: g.n, secs: x.secs, at: Date.now(), key };
    write("sun-up-sets.json", (read("sun-up-sets.json") || []).concat([set]));
    const after = x.done + 1 >= Math.max(1, x.sets) && x.sets ? g.list.findIndex((y, i) => i > g.i && !full(y)) : -1;
    if (after >= 0) keep(g.list[after].name, null, null, Date.now()); else keep(x.name, g.kg, g.n, Date.now());
  }
}
/** The mountain at the foot of the widget. The sun climbs as the three things get done. */
function scene(done, hills) {
  const W = wide ? 364 : 170, H = tall ? 382 : 170, draw = new DrawContext(), night = done === 0;
  const from = wide ? 0 : 90, across = wide ? 390 : 210, X = (x) => ((x - from) / across) * W, Y = (y) => H - 38 - ((226 - y) / 96) * (hills ? 21 : 4);
  draw.size = new Size(W, H); draw.opaque = true;
  draw.setFillColor(new Color(["#0e3f52", "#8fcfd0", "#a9dbd8", "#bfe3e0"][done])); draw.fillRect(new Rect(0, 0, W, H));
  if (!night && hills) { draw.setFillColor(SUN); draw.fillEllipse(new Rect((wide ? 0.495 : 0.82) * W - 15, H - [0, 70, 82, 96][done], 30, 30)); }
  const hill = new Path();
  hill.move(new Point(0, H));
  if (!wide) hill.addLine(new Point(0, Y(150)));
  for (const [x, y] of [[0, 206], [70, 178], [92, 146], [104, 160], [118, 150], [128, 132], [262, 130], [272, 140], [284, 172], [322, 160], [342, 162], [390, 200]]) if (x >= from && x <= from + across) hill.addLine(new Point(X(x), Y(y)));
  if (!wide) hill.addLine(new Point(W, Y(170)));
  hill.addLine(new Point(W, H)); hill.closeSubpath();
  draw.addPath(hill); draw.setFillColor(new Color(night ? "#06232c" : "#0b4a52")); draw.fillPath();
  draw.setFillColor(new Color(night ? "#041a21" : "#07323a")); draw.fillRect(new Rect(0, H - 38, W, 38));
  return draw.getImage();
}
function text(box, words, font, color, lines) {
  const t = box.addText(words);
  t.font = font; t.textColor = color; t.lineLimit = lines || 1; t.minimumScaleFactor = 0.75;
  return t;
}
const small = Font.systemFont(13), strong = Font.semiboldSystemFont(13);
/** Buttons came with Scriptable 1.8. Before that the first page still shows. */
const can = (box) => typeof box.setAction === "function";
function button(row, words, id, fill, ink, w, h, font) {
  const b = row.addStack();
  b.size = new Size(w, h); b.cornerRadius = 4; b.backgroundColor = fill; b.centerAlignContent();
  text(b, words, Font.semiboldSystemFont(font || 15), ink);
  if (can(b)) b.setAction(words, { id });
}
function bar(part, w, night) {
  const draw = new DrawContext();
  draw.size = new Size(w, 6); draw.opaque = false; draw.respectScreenScale = true;
  draw.setFillColor(night ? new Color("#ffffff", 0.25) : new Color("#06262b", 0.18)); draw.fillRect(new Rect(0, 0, w, 6));
  draw.setFillColor(night ? SUN : DEEP); draw.fillRect(new Rect(0, 0, w * part, 6));
  return draw.getImage();
}
function meter(box, m, w, look) {
  const row = box.addStack();
  row.size = new Size(w, 0);
  text(row, m.l, small, look.ink); row.addSpacer(6); text(row, m.v, strong, look.ink); row.addSpacer();
  if (m.part !== null) { box.addSpacer(3); box.addImage(bar(m.part, w, look.night)).imageSize = new Size(w, 6); }
}
/** The names of the pages. The small widget has room for one, which goes to the next. */
function tabs(w, c, page, look) {
  const names = Object.keys(PAGES).filter((p) => p === "today" || (p === "gym" ? (c.gym || []).length : (c.meters || []).length)), row = w.addStack();
  row.centerAlignContent();
  if (!can(row)) return void text(row, wide ? "For buttons, update Scriptable" : "Update Scriptable", strong, look.ink);
  if (names.length < 2) return void text(row, PAGES[page], strong, look.ink);
  for (const p of wide ? names : [page]) {
    const t = row.addStack(), on = p === page;
    t.size = new Size(wide ? 58 : 76, 26); t.cornerRadius = 4; t.centerAlignContent();
    if (on) t.backgroundColor = look.night ? new Color("#ffffff", 0.18) : new Color("#06262b", 0.12);
    text(t, wide ? PAGES[p] : PAGES[p] + " \u203a", on ? strong : small, look.ink);
    t.setAction(PAGES[p], { id: "page:" + (wide ? p : names[(names.indexOf(page) + 1) % names.length]) });
    if (wide) row.addSpacer(4);
  }
  row.addSpacer();
  if (wide && page === "gym") text(row, look.gym.i + 1 + " of " + look.gym.list.length, small, look.ink);
}
const amount = (x, kg, n) => (x.weight && kg ? kg + " kg \u00d7 " : "") + n + (x.secs ? " s" : x.weight && kg ? "" : n === 1 ? " rep" : " reps");
const PARTS = {
  gym(w, c, look) {
    const g = look.gym, x = g.list[g.i], pale = look.night ? new Color("#ffffff", 0.18) : new Color("#06262b", 0.12), top = w.addStack(), under = x.last ? (wide ? "Last time " : "Last: ") + x.last : x.dose;
    top.centerAlignContent();
    text(top, x.name, Font.heavySystemFont(wide ? 18 : 16), look.ink);
    if (wide) { top.addSpacer(); text(top, x.sets ? "Set " + Math.min(x.done + 1, x.sets) + " of " + x.sets : "", strong, look.ink); }
    text(w, wide && x.last && x.dose ? x.dose + ". " + under : under, small, look.ink);
    w.addSpacer(5);
    const row = w.addStack();
    row.centerAlignContent();
    if (!wide) return button(row, "Save " + amount(x, g.kg, g.n), "gym:save", SUN, INK, 126, 32, 13);
    const step = (id, words, W) => {
      button(row, "\u2212", "gym:" + id + "-", pale, look.ink, 32, 32);
      const v = row.addStack(); v.size = new Size(W, 32); v.centerAlignContent(); v.addSpacer(); text(v, words, Font.semiboldSystemFont(15), look.ink); v.addSpacer();
      button(row, "+", "gym:" + id + "+", pale, look.ink, 32, 32);
    };
    if (x.weight) { step("kg", g.kg + " kg", 60); row.addSpacer(6); }
    step("n", amount({ secs: x.secs }, 0, g.n), 56);
    row.addSpacer();
    button(row, "Save", "gym:save", SUN, INK, x.weight ? 54 : 90, 32);
    if (!tall) return;
    w.addSpacer(12);
    g.list.slice(0, 7).forEach((y, i) => {
      const line = w.addStack();
      line.size = new Size(306, 24); line.centerAlignContent(); if (can(line)) line.setAction(y.name, { id: "gym:at" + i });
      const m = line.addImage(SFSymbol.named(full(y) ? "checkmark.circle.fill" : "circle").image);
      m.imageSize = new Size(16, 16); m.tintColor = full(y) && look.night ? SUN : look.ink;
      line.addSpacer(8); text(line, y.name, i === g.i ? strong : small, look.ink); line.addSpacer(); text(line, y.now || y.dose, small, look.ink);
    });
  },
  today(w, c, look) {
    const top = w.addStack(), left = top.addStack(), three = c.three || [], meters = (c.meters || []).slice(0, 2);
    top.topAlignContent(); left.layoutVertically();
    if (wide) left.size = new Size(156, 0);
    text(left, c.title, Font.heavySystemFont(20), look.ink, 2);
    left.addSpacer(2);
    const long = !tall && c.title.length > (wide ? 14 : 12);   // two lines of title leave room for one more
    for (const l of long ? c.lines.slice(0, 1) : c.lines) text(left, l, small, look.ink, three.length ? 1 : 2);
    if (tall && c.next) { left.addSpacer(10); text(left, c.next, Font.semiboldSystemFont(15), look.ink, 2); }
    if (wide && meters.length) {
      top.addSpacer();
      const right = top.addStack();
      right.layoutVertically();
      meters.forEach((m, i) => { if (i) right.addSpacer(5); meter(right, m, 136, look); });
    }
  },
  food(w, c, look) {
    const all = c.meters.concat(c.more || []), per = wide ? 2 : 1, shown = wide ? all : all.slice(0, 2), W = wide ? 146 : 126;
    for (let i = 0; i < shown.length; i += per) {
      if (i) w.addSpacer(8);
      const row = w.addStack();
      shown.slice(i, i + per).forEach((m, k) => { if (k) row.addSpacer(14); const col = row.addStack(); col.layoutVertically(); meter(col, m, W, look); });
    }
  },
};
function foot(w, c, page, look) {
  const row = w.addStack(), three = c.three || [];
  row.centerAlignContent();
  if (page === "gym") {
    const g = look.gym, x = g.list[g.i];
    button(row, "\u2039", "gym:prev", DEEP, WHITE, 34, 26); row.addSpacer();
    text(row, wide ? x.now || "No sets yet" : x.sets ? x.done + " of " + x.sets : x.done + (x.done === 1 ? " set" : " sets"), small, WHITE);
    row.addSpacer(); button(row, "\u203a", "gym:next", DEEP, WHITE, 34, 26);
    return;
  }
  if (!three.length) return void text(row, "Sun Up", strong, WHITE);
  three.forEach((x, i) => {
    if (i) { if (wide) row.addSpacer(); else row.addSpacer(6); }
    const m = row.addImage(SFSymbol.named(x.on ? "checkmark.circle.fill" : "circle").image);
    m.imageSize = new Size(18, 18); m.tintColor = x.on ? SUN : WHITE;
    if (wide) { row.addSpacer(5); text(row, x.l, small, WHITE); }
  });
  if (!wide) { row.addSpacer(8); text(row, three.filter((x) => x.on).length + " of 3", strong, WHITE); }
}
function build(home, key, c, page) {
  const w = new ListWidget(), three = c.three || [], done = three.filter((x) => x.on).length, night = three.length > 0 && done === 0, look = { night, ink: night ? WHITE : INK };
  // An address on the whole widget overrides "When Interacting: Run Script", which the buttons need.
  const taps = typeof w.addButton === "function";   // the widget itself has addButton, its rows have setAction
  if (lock || !taps) w.url = home;
  w.refreshAfterDate = next(c);
  if (lock) {
    text(w, c.title, Font.semiboldSystemFont(15), WHITE);
    if (size === "accessoryRectangular") { if (c.lines[0]) text(w, c.lines[0], small, WHITE); if (three.length) text(w, done + " of 3 done", small, WHITE); }
    return w;
  }
  if (!PARTS[page] || (page === "food" && !(c.meters || []).length) || (page === "gym" && !(c.gym || []).length)) page = "today";
  if (page === "gym") { look.gym = lifting(c, key); if (!taps) w.url = home + "/#gym"; }
  w.backgroundImage = scene(three.length ? done : 3, page === "today");
  w.setPadding(9, 16, 10, 16);
  tabs(w, c, page, look);
  w.addSpacer(page === "today" ? 3 : page === "gym" ? 5 : 8);
  PARTS[page](w, c, look);
  w.addSpacer();
  foot(w, c, page, look);
  return w;
}
/** About once an hour, at the start of a new day, and not through the night. */
function next(c) {
  const now = new Date(), hour = new Date(now.getTime() + HOUR), five = new Date(now);
  five.setHours(5, 0, 0, 0);
  if (now < five && now.getHours() > 0) return five;
  return c.until && c.until < hour.getTime() ? new Date(c.until + 60000) : hour;
}
/** A page stays for three hours after the last tap, then it is today again. Two widgets can hold two pages. */
async function run(home, key) {
  const own = String(args.widgetParameter || "today").trim().toLowerCase(), name = "sun-up-page-" + size + "-" + (PAGES[own] ? own : "today") + ".json", act = args.widgetAction, id = act && act.id ? String(act.id) : "";
  let at = read(name);
  if (!at || Date.now() - at.t > 3 * HOUR) at = { page: PAGES[own] ? own : "today", t: 0 };
  if (id.startsWith("page:") && PAGES[id.slice(5)]) { at = { page: id.slice(5), t: Date.now() }; write(name, at); }
  if (id.startsWith("gym:")) { const c = await load(home, key, true); at = { page: "gym", t: Date.now() }; write(name, at); if (c.day) lift(c, key, id.slice(4)); }
  // A tap beside the buttons runs the script inside Scriptable. It goes on to the app.
  if (!config.runsInWidget && !id) { Safari.open(home + (at.page === "gym" ? "/#gym" : "")); return Script.complete(); }
  const sent = await send(home, key), widget = build(home, key, await load(home, key, !!id || sent), at.page);
  Script.setWidget(widget);
  Script.complete();
}
module.exports = { run, heavier, lighter };
