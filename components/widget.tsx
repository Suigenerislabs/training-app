"use client";
import { useEffect, useState } from "react";
import { scriptFor } from "@/lib/widget-script";
import { Btn, Sheet, useC } from "./bits";

const call = (method: string) => fetch("/api/widget", { method, headers: { "Content-Type": "application/json" }, body: "{}" });
/** iPhones don't let a web app have a widget of its own, so a free app shows it. */
export function Widget() {
  const { say } = useC(), [on, setOn] = useState<boolean | null>(null), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [script, setScript] = useState(""), [copied, setCopied] = useState(false);
  useEffect(() => { fetch("/api/widget").then(async (r) => { if (r.ok) setOn((await r.json()).on); }).catch(() => {}); }, []);
  if (on === null) return null;
  const make = async () => { setBusy(true); try { const r = await call("POST"); if (!r.ok) throw 0; setScript(scriptFor(location.origin, (await r.json()).key)); setCopied(false); setOn(true); } catch { say("That didn’t work. Try once more."); } setBusy(false); };
  const off = async () => { setBusy(true); try { if (!(await call("DELETE")).ok) throw 0; setOn(false); setScript(""); say("The widget is off."); } catch { say("That didn’t work. Try once more."); } setBusy(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(script); setCopied(true); } catch { say("Your phone didn’t allow the copy. Try once more."); } };
  return <section><h2>Home Screen widget</h2><p>Three pages: today, gym, and food and water. Save a set without opening the app. For iPhone, through a free app called Scriptable.</p>
    <Btn onClick={() => { setScript(""); setOpen(true); }}>{on ? "Set it up again" : "Set it up"}</Btn>{on && <Btn kind="quiet" disabled={busy} onClick={off}>Turn off</Btn>}
    {open && <Sheet label="Home Screen widget" close={() => setOpen(false)}><h2>Your widget, in five steps</h2>
      <ol className="how"><li><b>Get Scriptable</b><span>It’s free, and it does the showing.</span><Btn kind="soft" href="https://apps.apple.com/app/scriptable/id1405459188">Open the App Store</Btn></li>
        <li><b>Copy your widget</b><span>It holds a key that shows your day and can add gym sets, nothing else. Don’t pass it on.{on && !script ? " A new one stops the one you have." : ""}</span>{script ? <Btn onClick={copy}>{copied ? "Copied" : "Copy it"}</Btn> : <Btn disabled={busy} onClick={make}>{busy ? "One moment" : "Make my widget"}</Btn>}</li>
        <li><b>Paste it into Scriptable</b><span>Open Scriptable, tap the plus, paste, then Done.</span></li>
        <li><b>Put it on your Home Screen</b><span>Hold an empty spot, tap Edit, Add Widget, Scriptable, and pick small or medium. Then hold the new widget, tap Edit Widget, and choose your script.</span></li>
        <li><b>Let the buttons work</b><span>In that same Edit Widget screen, set When Interacting to Run Script.</span></li></ol>
      <p>It looks for news about once an hour, and your iPhone decides exactly when. Extra exercises are added in the app. If you want two widgets, type gym or food under Parameter in one of them.</p></Sheet>}</section>;
}
