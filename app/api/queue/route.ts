import { handleCallback } from "@vercel/queue";
import { run, type Job } from "@/lib/jobs";

export const maxDuration = 120;
// Vercel makes this route private: vercel.json hands it to the queue, and it has no public address.
export const POST = handleCallback<Job>(async (job) => run(job), { retry: (_e, m) => (m.deliveryCount > 6 ? { acknowledge: true } : { afterSeconds: 60 * m.deliveryCount }) });
