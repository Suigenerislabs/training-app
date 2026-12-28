// The sentences the app chooses for itself.
import { gap, LONG, weekday } from "./days.ts";
import { hms, title } from "./paces.ts";
import type { reach } from "./plan.ts";
import type { Activity, Session } from "./types.ts";

const km = (n: number) => String(Math.round(n * 10) / 10);
export function headline(s: Session | undefined, gentle: boolean): string {
  if (!s) return "Rest today. That’s when you get stronger.";
  switch (s.kind) {
    case "easy": return gentle ? `Easy ${km(s.km)} today. You should be able to chat.` : `Easy ${km(s.km)} today. Easier than you want to.`;
    case "long": return s.goalKm ? `Long ${km(s.km)}, with ${km(s.goalKm)} at race effort.` : `Long ${km(s.km)}. Slow is the point.`;
    case "threshold": return s.reps ? `${s.reps.n} times ${s.reps.on} minutes hard. Not flat out.` : "A hard one today. Not flat out.";
    case "marathon": return "Race effort today. Learn how it feels.";
    case "half": return "Half marathon today. This one tells us a lot.";
    case "race": return "Race day. The work is done.";
    case "strength": return `Strength today. ${s.mins} minutes, then you’re free.`;
    case "ride": return "Easy ride today. Give the legs a turn.";
    case "swim": return "Swim today. Long and loose.";
    default: return `${title(s)} today. Enjoy it.`;
  }
}
export function note(s: Session, day: string, acts: Activity[], gentle: boolean): string {
  const big = acts.filter((a) => a.type === "run" && gap(a.day, day) > 0 && gap(a.day, day) <= 5).sort((a, b) => b.km - a.km)[0];
  if (s.kind === "easy" && big && big.km >= Math.max(16, s.km * 2)) return `You ran ${Math.round(big.km)} km on ${LONG[weekday(big.day)]}. Today is only for loosening up.`;
  if (s.kind === "easy") return s.strides ? `Finish with ${s.strides} quick, light strides of 20 seconds. Walk or jog between them.` : gentle ? "Walk any time you like. It still counts." : "If you can’t speak in full sentences, slow down.";
  if (s.kind === "long") return s.goalKm ? "Hold back early. The race effort comes near the end, on tired legs." : s.mins >= 90 ? "Take water, and something to eat every 40 minutes." : "Time on your feet is what counts, not pace.";
  if (s.kind === "threshold") return "Hard, but you could do one more. If you couldn’t, the first one was too fast.";
  if (s.kind === "marathon") return "The effort you’ll hold on race day. It should feel almost too easy at first.";
  if (s.kind === "half") return "Two easy kilometres to warm up, then race it evenly.";
  if (s.kind === "race") return "Nothing new today. Start slower than you want to.";
  if (s.kind === "strength") return "Slow and tidy beats heavy.";
  return "Keep it comfortable.";
}
export function reachText(r: ReturnType<typeof reach>, goal: { mins: number; km: number }, weeks: number, first: "time" | "healthy", check: boolean): string {
  const then = check ? ` A half marathon of ${hms(r.half)} or faster on the way keeps it on.` : "";
  if (r.says === "unknown") return `We don’t have a recent race to go on, so we start gently and learn as you run.${then}`;
  if (r.says === "there") return `Your last race already points here. ${goal.km >= 42 ? "Long runs decide this one, not speed." : "Now it’s about arriving fresh."}${then}`;
  if (r.says === "close") return `Within reach in ${weeks} weeks of steady training.${then}`;
  if (r.says === "far") return `That is a big gap for ${weeks} weeks. ${first === "time" ? "We’ll train for it and look again halfway." : "We’ll train safely, and take what comes."}${then}`;
  return `Your last race says this is more than one training block away. Something nearer ${hms(r.now! * 0.93)} is realistic this time.`;
}
export const WORK: Record<"care" | "gentle" | "strength", { title: string; items: [string, string][] }> = {
  care: { title: "Ten minutes for calves and hips", items: [["Calf raises", "2 × 15 on each leg, slow on the way down"], ["Side plank", "2 × 30 seconds a side"], ["Single-leg bridge", "2 × 10 a side"], ["Hip flexor stretch", "45 seconds a side"], ["Ankle rocks against a wall", "10 a side"]] },
  gentle: { title: "Core and hips, twelve minutes", items: [["Breathing, lying down", "1 minute. Belly and ribs wide on the way in"], ["Heel slides", "2 × 8 a side, breathing out as you slide"], ["Glute bridge", "2 × 12, breathing out on the way up"], ["Clamshell", "2 × 12 a side"], ["Bird dog", "2 × 6 a side, slow"], ["Calf raises", "2 × 12, both feet"]] },
  strength: { title: "Strength", items: [["Squat", "3 × 8"], ["Romanian deadlift", "3 × 8"], ["Step-up or split squat", "3 × 8 a side"], ["Row or press-up", "3 × 10"], ["Calf raise", "3 × 12 a side"], ["Plank", "3 × 30 to 45 seconds"]] },
};
