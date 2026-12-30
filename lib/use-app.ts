"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { applyOp, EMPTY, PROFILE, type Data, type Op, type State } from "./types";

const KEY = "training-1";
export type Problem = "offline" | "trouble" | "refused" | null;

/** Changes show at once, wait in a queue on this phone, and go to the server when it can be reached. */
export function useApp() {
  const [data, setData] = useState<Data | null>(null), [waiting, setWaiting] = useState(0), [problem, setProblem] = useState<Problem>(null), [stranger, setStranger] = useState<string | null>(null), [old, setOld] = useState(false);
  const mem = useRef<{ state: State | null; queue: Op[] }>({ state: null, queue: [] }), busy = useRef(false), active = useRef(0);

  const show = useCallback(() => {
    const { state, queue } = mem.current;
    // What this phone kept may be older than the app, so anything new in a profile starts at its default.
    setWaiting(queue.length); setData(state && queue.reduce<Data>((d, o) => applyOp(d, o), { ...EMPTY, ...state, mine: { ...PROFILE, ...state.mine } }));
    try { localStorage.setItem(KEY, JSON.stringify(mem.current)); } catch {}
  }, []);
  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      do {
        const m = mem.current, ops = m.queue.slice(0, 100), v = m.state?.v ?? null;
        let res: Response;
        try { res = await fetch(ops.length ? "/api/sync" : `/api/sync?v=${v ?? ""}`, { cache: "no-store", signal: AbortSignal.timeout(20_000), ...(ops.length ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v, ops }) } : {}) }); }
        catch { setProblem("offline"); return; }
        const build = res.headers.get("X-Build"); if (build && process.env.BUILD) setOld(build !== process.env.BUILD);
        if (res.status === 401) { location.assign("/sign-in"); return; }
        if (res.status === 403) { setStranger((await res.json().catch(() => ({}))).email ?? ""); return; }
        if (res.status === 400) { m.queue.splice(0, ops.length); setProblem("refused"); show(); continue; }
        const got = res.ok ? await res.json().catch(() => null) : null;
        if (!got || !(got.same || got.ok || Array.isArray(got.things))) { setProblem("trouble"); return; }
        setProblem(null); setStranger(null);
        if (got.same) return;
        if (got.ok) { m.state = { ...(ops.reduce<Data>((d, o) => applyOp(d, o), m.state!) as State), v: got.v }; m.queue.splice(0, ops.length); }
        else { if (m.state && m.state.user !== got.user) m.queue = []; else m.queue.splice(0, ops.length); m.state = got; }   // someone else signed in on this phone: drop what the last person left behind
        show();
      } while (mem.current.queue.length);
    } finally { busy.current = false; }
  }, [show]);
  const send = useCallback((ops: Op[]) => { if (!ops.length) return; active.current = Date.now(); mem.current.queue.push(...ops); show(); void sync(); }, [show, sync]);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (s && Array.isArray(s.queue)) { mem.current = s; show(); } } catch {}
    active.current = Date.now(); let t = 0;
    const loop = async () => { if (!document.hidden) await sync(); t = window.setTimeout(loop, Date.now() - active.current < 120_000 ? 5000 : 30_000); };
    const wake = () => { if (!document.hidden) { active.current = Date.now(); void sync(); } };
    void loop(); addEventListener("online", wake); document.addEventListener("visibilitychange", wake);
    return () => { clearTimeout(t); removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake); };
  }, [show, sync]);
  return { data, waiting, problem, stranger, old, send, sync };
}
