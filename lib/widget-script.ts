// What a person pastes into Scriptable, a free iPhone app that can show widgets. It fetches the rest from `public/widget.js`.
const SCRIPT = String.raw`// Sun Up widget. The key below opens your day, so don't share this script.
const HOME = "__HOME__", KEY = "__KEY__";
const files = FileManager.local(), kept = files.joinPath(files.documentsDirectory(), "sun-up-widget.js");
try {
  const r = new Request(HOME + "/widget.js");
  r.timeoutInterval = 10;
  const code = await r.loadString();
  if (r.response.statusCode === 200 && code.startsWith("// Sun Up widget")) files.writeString(kept, code);
} catch (e) {}
await importModule(kept).run(HOME, KEY);
`;
export const scriptFor = (home: string, key: string) => SCRIPT.replace("__HOME__", () => home).replace("__KEY__", () => key);
