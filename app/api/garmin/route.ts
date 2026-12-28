import { watches } from "@/lib/jobs";
import { answer, gate } from "@/lib/who";

export const maxDuration = 120;
/** "Check my watch now". */
export async function POST(req: Request) {
  const { stop } = await gate(req);
  if (stop) return stop;
  await watches(true);
  return answer(200);
}
