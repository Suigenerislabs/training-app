# Training app

A training and lifestyle logger for two people. It builds each person's plan from their own running history, sends every session to their Garmin watch with a heart rate to hold, and logs food, water, supplements, sleep and how the legs feel.

- **Plan:** `lib/plan.ts` builds the weeks. Next.js, Neon Postgres and Clerk do the rest.
- **History:** each person's own Garmin personal API key.
- **To the watch:** intervals.icu, which passes planned sessions to Garmin Connect.
- **Send to a friend:** the link itself holds the workout, so the friend's page (`/w`) needs no account and reads nothing about either person.
- **Meal photos:** shrunk on the phone, read once by a small Claude model, never stored.

## Set up

1. Import this repo in Vercel.
2. Connect Neon (Frankfurt) and Clerk to the project from Vercel's Storage and Integrations pages.
3. Add the rest of the settings in `.env.example` under Settings, Environment Variables. Never put them in this repo.
4. Deploy. The tables are made by the build.

## Work on it

`npm test` checks the rules, `npm run typecheck` the types, `npm run build` the whole app.
