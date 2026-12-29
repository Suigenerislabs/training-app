// The script that a person pastes into Scriptable, a free iPhone app that can show widgets. It only reads.
const SCRIPT = String.raw`// Sun Up widget. The key below opens your day, so don't share this script.
const HOME = "__HOME__", KEY = "__KEY__";
const INK = new Color("#06262b"), WHITE = new Color("#ffffff"), SUN = new Color("#ffd23f");
const files = FileManager.local(), kept = files.joinPath(files.cacheDirectory(), "sun-up-widget.json");
const size = config.widgetFamily || "medium", wide = size === "medium" || size === "large" || size === "extraLarge";

async function load() {
  try {
    const ask = new Request(HOME + "/api/widget");
    ask.headers = { "X-Widget-Key": KEY };
    ask.timeoutInterval = 15;
    const got = await ask.loadJSON();
    if (ask.response.statusCode === 401) {
      if (files.fileExists(kept)) files.remove(kept);
      return { title: "Widget off", lines: ["Make a new one in Settings"] };
    }
    if (!got.until) throw new Error("No answer");
    files.writeString(kept, JSON.stringify(got));
    return got;
  } catch (e) {
    try { const old = JSON.parse(files.readString(kept)); if (old.until > Date.now()) return old; } catch (none) {}
    return { title: "No signal", lines: ["It tries again by itself"] };
  }
}
/** The mountain at the foot of the widget. The sun climbs as the three things get done. */
function scene(done) {
  const W = wide ? 364 : 170, H = size === "large" || size === "extraLarge" ? 382 : 170, draw = new DrawContext(), night = done === 0;
  const from = wide ? 0 : 90, across = wide ? 390 : 210, X = (x) => ((x - from) / across) * W, Y = (y) => H - 38 - ((226 - y) / 96) * 30;
  draw.size = new Size(W, H); draw.opaque = true;
  draw.setFillColor(new Color(["#0e3f52", "#8fcfd0", "#a9dbd8", "#bfe3e0"][done])); draw.fillRect(new Rect(0, 0, W, H));
  if (night) { draw.setFillColor(WHITE); for (const [x, y] of wide ? [[0.42, 0.1], [0.5, 0.3], [0.47, 0.55], [0.93, 0.56], [0.62, 0.6]] : [[0.62, 0.1], [0.9, 0.12], [0.94, 0.4], [0.88, 0.58]]) draw.fillEllipse(new Rect(x * W, y * H, 2, 2)); }
  else { draw.setFillColor(SUN); draw.fillEllipse(new Rect((wide ? 0.495 : 0.82) * W - 15, H - [0, 80, 92, 104][done], 30, 30)); }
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
function bar(part, night) {
  const draw = new DrawContext();
  draw.size = new Size(136, 6); draw.opaque = false; draw.respectScreenScale = true;
  draw.setFillColor(night ? new Color("#ffffff", 0.25) : new Color("#06262b", 0.18)); draw.fillRect(new Rect(0, 0, 136, 6));
  draw.setFillColor(night ? SUN : new Color("#0b4a52")); draw.fillRect(new Rect(0, 0, 136 * part, 6));
  return draw.getImage();
}
function build(c) {
  const w = new ListWidget(), three = c.three || [], meters = c.meters || [], done = three.filter((x) => x.on).length, night = three.length > 0 && done === 0, ink = night ? WHITE : INK;
  w.url = HOME;
  w.refreshAfterDate = next(c);
  if (size.startsWith("accessory")) {
    text(w, c.title, Font.semiboldSystemFont(15), WHITE);
    if (size === "accessoryRectangular") { if (c.lines[0]) text(w, c.lines[0], Font.systemFont(13), WHITE); if (three.length) text(w, done + " of 3 done", Font.systemFont(13), WHITE); }
    return w;
  }
  w.backgroundImage = scene(three.length ? done : 3);
  w.setPadding(14, 16, 10, 16);
  const top = w.addStack();
  top.topAlignContent();
  const left = top.addStack();
  left.layoutVertically();
  if (wide) left.size = new Size(156, 0);
  text(left, "Today", Font.semiboldSystemFont(13), ink);
  left.addSpacer(2);
  text(left, c.title, Font.heavySystemFont(20), ink, 2);
  left.addSpacer(2);
  const tall = size !== "large" && c.title.length > (wide ? 14 : 12);   // two lines of title leave room for one more
  for (const l of tall ? c.lines.slice(0, 1) : c.lines) text(left, l, Font.systemFont(13), ink, three.length ? 1 : 2);
  if (size === "large" && c.next) { left.addSpacer(10); text(left, c.next, Font.semiboldSystemFont(15), ink, 2); }
  if (wide && meters.length) {
    top.addSpacer();
    const right = top.addStack();
    right.layoutVertically();
    meters.forEach((m, i) => {
      if (i) right.addSpacer(7);
      const row = right.addStack();
      row.size = new Size(136, 0);
      text(row, m.l, Font.systemFont(13), ink); row.addSpacer(6); text(row, m.v, Font.semiboldSystemFont(13), ink);
      if (m.part !== null) { right.addSpacer(3); const b = right.addImage(bar(m.part, night)); b.imageSize = new Size(136, 6); }
    });
  }
  w.addSpacer();
  const foot = w.addStack();
  foot.centerAlignContent();
  three.forEach((x, i) => {
    if (i) { if (wide) foot.addSpacer(); else foot.addSpacer(6); }
    const s = SFSymbol.named(x.on ? "checkmark.circle.fill" : "circle"), m = foot.addImage(s.image);
    m.imageSize = new Size(18, 18); m.tintColor = x.on ? SUN : WHITE;
    if (wide) { foot.addSpacer(5); text(foot, x.l, Font.systemFont(13), WHITE); }
  });
  if (!wide && three.length) { foot.addSpacer(8); text(foot, done + " of 3", Font.semiboldSystemFont(13), WHITE); }
  if (!three.length) text(foot, "Sun Up", Font.semiboldSystemFont(13), WHITE);
  return w;
}
/** About once an hour, at the start of a new day, and not through the night. */
function next(c) {
  const now = new Date(), hour = new Date(now.getTime() + 3600000), five = new Date(now);
  five.setHours(5, 0, 0, 0);
  if (now < five && now.getHours() > 0) return five;
  return c.until && c.until < hour.getTime() ? new Date(c.until + 60000) : hour;
}
const widget = build(await load());
if (config.runsInWidget) Script.setWidget(widget); else await widget.presentMedium();
Script.complete();
`;
export const scriptFor = (home: string, key: string) => SCRIPT.replace("__HOME__", () => home).replace("__KEY__", () => key);
