// Runs each new file in db/ once, in order. Vercel calls this on every deploy.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (process.env.VERCEL_ENV === "preview") {
  console.log("A test version never changes the app's tables.");
} else if (!url) {
  console.log("No DATABASE_URL yet, so no tables were made. Connect Neon and deploy again.");
} else {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("begin");
    await db.query("select pg_advisory_xact_lock(727384)");
    await db.query("create table if not exists migrations (name text primary key, ran_at timestamptz not null default now())");
    const done = new Set((await db.query("select name from migrations")).rows.map((r) => r.name));
    const dir = new URL("../db/", import.meta.url);
    for (const name of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await db.query(await readFile(new URL(name, dir), "utf8"));
      await db.query("insert into migrations (name) values ($1)", [name]);
      console.log("Applied", name);
    }
    await db.query("commit");
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  } finally {
    await db.end();
  }
}
