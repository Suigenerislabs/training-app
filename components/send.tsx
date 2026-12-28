"use client";
import { useState } from "react";
import { linkFor, readLink } from "@/lib/friend";
import type { Session } from "@/lib/types";
import { Btn, Sheet, useC } from "./bits";
import { Workout } from "./friend";

/** Sends one workout to a friend, by whatever the phone shares with. */
export function Send({ s }: { s: Session }) {
  const { d, say } = useC(), [open, setOpen] = useState(false), [look, setLook] = useState(false), url = linkFor(s, d.mine.gentle), card = readLink(Object.fromEntries(new URLSearchParams(url.split("?")[1])));   // read back from the link, so the preview can only show what the link holds
  const share = async () => {
    const full = new URL(url, location.origin).href;
    if (navigator.share) { try { await navigator.share({ url: full }); setOpen(false); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(full); setOpen(false); say("Link copied. Paste it in a message."); } catch { say("Couldn’t share it. Please try again."); }
  };
  return <><button type="button" className="link" onClick={() => setOpen(true)}>Send to a friend</button>{open && <Sheet label="Send to a friend" close={() => setOpen(false)}><h2>Send to a friend</h2><p className="ink">They get a page with this workout, and don’t need an account. It leaves out your name, the day, your heart rate and your pace.</p><p>If you change the workout later, send it again.</p><Btn onClick={() => void share()}>Send the link</Btn><Btn kind="quiet" onClick={() => setLook(true)}>See what they’ll see</Btn></Sheet>}
    {look && card && <Sheet label="What they’ll see" close={() => setLook(false)}><Workout card={card} /><Btn kind="quiet" onClick={() => setLook(false)}>Close</Btn></Sheet>}</>;
}
