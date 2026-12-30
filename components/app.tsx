"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { today as now } from "@/lib/clock";
import { useApp } from "@/lib/use-app";
import type { Op } from "@/lib/types";
import { Btn, C, toTop, type Ctx } from "./bits";
import { Coach } from "./coach";
import { Icon } from "./draw";
import { Gym } from "./gym";
import { Log } from "./log";
import { Me } from "./me";
import { Load, Road, Run, Year } from "./road";
import { Sleep } from "./supps";
import { Setup } from "./setup";
import { Today } from "./today";
import { Sunday, Week } from "./week";

const TABS = [["", "Today"], ["week", "Week"], ["log", "Log"], ["road", "Road"], ["coach", "Coach"]] as const;
const at = () => decodeURIComponent(location.hash.slice(1));
/** The whole app. `account` is the sign-out button, passed in so that this file knows nothing about sign-in. */
export function App({ account }: { account: ReactNode }) {
  const { data: d, waiting, problem, stranger, old, send, sync } = useApp(), [where, setWhere] = useState(""), [today, setToday] = useState(now), [toast, setToast] = useState<{ text: string; undo?: Op[] } | null>(null), timer = useRef(0);
  useEffect(() => { const h = () => { setWhere(at()); toTop(); }, t = setInterval(() => setToday(now()), 30_000); h(); addEventListener("hashchange", h); if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); return () => { removeEventListener("hashchange", h); clearInterval(t); }; }, []);
  useLayoutEffect(toTop, [where]);
  // The iPhone pushes the whole page up for its keyboard, and sometimes forgets to put it back.
  useEffect(() => {
    let t = 0; const v = window.visualViewport, typing = () => !!document.activeElement?.matches("textarea, input:not([type=radio], [type=checkbox])"), back = () => { clearTimeout(t); t = window.setTimeout(() => { if (!typing() && document.querySelector(".shell") && (scrollY || v?.offsetTop)) scrollTo(0, 0); }, 100); };
    document.addEventListener("focusout", back); v?.addEventListener("resize", back); v?.addEventListener("scroll", back);
    return () => { clearTimeout(t); document.removeEventListener("focusout", back); v?.removeEventListener("resize", back); v?.removeEventListener("scroll", back); };
  }, []);
  const go = useCallback((to: string) => { if (at() === to) toTop(); else location.hash = to; }, []), say = useCallback((text: string, undo?: Op[]) => { clearTimeout(timer.current); setToast({ text, undo }); timer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 3000); }, []);
  const check = useCallback(async () => { await fetch("/api/garmin", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", signal: AbortSignal.timeout(120_000) }).catch(() => {}); await sync(); }, [sync]);
  const ctx = useMemo<Ctx | null>(() => d && { d, send, today, go, back: () => (history.length > 1 ? history.back() : go("")), say, check, offline: problem === "offline" }, [d, send, today, go, say, check, problem]);
  if (stranger !== null) return <main className="door"><h1>This one’s private.</h1><p>{stranger ? `${stranger} isn’t on the list.` : "This account isn’t on the list."} If it should be, check the address in Vercel.</p>{account}</main>;
  if (!ctx || !d) return <main className="door"><h1>{problem === "offline" ? "No signal yet." : problem ? "Something’s not answering." : "One moment."}</h1>{problem && <><p>{problem === "offline" ? "The app opens as soon as you’re back in range." : "If this is the first time, the database may still need connecting."}</p><Btn onClick={() => void sync()}>Try again</Btn></>}</main>;
  const [tab, sub, more] = where.split("/"), on = tab === "load" || tab === "year" ? "road" : tab === "sleep" ? "log" : tab === "run" || tab === "me" || tab === "gym" ? "" : tab, alone = !d.mine.ready || (tab === "me" && /^\d$/.test(sub ?? "")) || (tab === "week" && sub === "review");
  const page = !d.mine.ready ? <Setup done={() => go("")} /> : tab === "week" ? (sub === "review" ? <Sunday /> : <Week />) : tab === "log" ? <Log /> : tab === "sleep" ? <Sleep /> : tab === "gym" ? <Gym key={sub ?? ""} on={sub} /> : tab === "road" ? <Road /> : tab === "load" ? <Load /> : tab === "year" ? <Year /> : tab === "coach" ? <Coach /> : tab === "run" ? <Run key={sub} id={[sub, more].filter(Boolean).join("/")} /> : tab === "me" ? <Me key={sub ?? "me"} part={sub} account={account} /> : <Today />;
  return <C.Provider value={ctx}><div className={`app shell ${alone ? "alone" : ""}`}>{(problem === "offline" || problem === "trouble" || problem === "refused") && <p className="wait" role="status">{problem === "refused" ? "One change didn’t save. Please do it again." : problem === "offline" ? `No signal.${waiting ? ` ${waiting} ${waiting > 1 ? "changes" : "change"} saved on this phone.` : " What you log is kept on this phone."}` : "The app’s server isn’t answering. What you log is kept on this phone."}</p>}{old && !problem && <p className="wait newer" role="status"><span>There’s a newer version of the app.</span><button type="button" onClick={() => location.reload()}>Update</button></p>}<div className="view">{page}</div>
    {toast && <div className="toast" role="status"><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { send(toast.undo!); setToast(null); }}>Undo</button>}</div>}
    {!alone && <nav aria-label="Main">{TABS.map(([k, l]) => <a key={k} href={`#${k}`} aria-current={on === k ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(k); }}>{Icon[l](on === k ? 2.6 : 1.9)}{l}</a>)}</nav>}</div></C.Provider>;
}
