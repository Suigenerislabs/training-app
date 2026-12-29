# Rules for this repo

- This repo is public. Never write names, email addresses, race times, health details or keys in it, not in tests, comments or commit messages either. Settings go in Vercel.
- No sign-in bypass, not even for tests. To look at screens, bundle `components/app.tsx` outside the repo with a stand-in for `/api`. That file knows nothing about sign-in.
- Planned sessions carry heart rate, never pace. Pace is shown as a guide only.
- The one door besides sign-in is a widget's key (`lib/widget.ts`). It reads one person's own day (`card`) and can add a gym set (`addSet`), nothing else. Only its hash is stored, and the person can turn it off. A test checks it. Never widen it.
- What one person keeps private must never reach the other's phone. `visible` in `lib/store.ts` decides, and a test checks it.
- A workout sent to a friend goes in the link itself (`lib/friend.ts`): no name, day, heart rate or pace. `/w` never reads the database or sign-in, and a test checks what the link holds.
- Gym sets (`lift`) are one record each, and only their owner sees them. What to do, last time and what is logged come from `gym` in `lib/gym.ts`, for the app and the widget alike. `/#gym` opens today’s log; keep that address.
- `applyOp` in `lib/types.ts` (phone) and `applyOps` in `lib/store.ts` (server) must follow the same rule. A test checks it.
- Each change shows at once and waits on the phone until the server has it. Anything new that people log goes through `send`.
- Database changes are a new numbered file in `db/`. Never edit one that has run.
- Meal photos use the small model, are shrunk first and are never stored. The coach only suggests; a tap makes the change.
- Every paid AI call goes through `paid` in `lib/paid.ts`, which keeps the month's spending under `AI_LIMIT`.
- Words: plain, short, no guilt. Never tell anyone to make up a missed session. Pain or worrying signs mean stop, not adjust.
- Look: flat shapes, 4px corners, Sofia Sans. Orange is the first person, lilac the second, yellow is for today and done. Text at least 13px, tap targets at least 44px.
- Before pushing: `npm test`, `npm run typecheck`, `npm run build`.
