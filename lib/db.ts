import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

let pool: Pool | undefined;
export function db(): Pool {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  pool = new Pool({ connectionString: process.env.DATABASE_URL.replace(/sslmode=(require|prefer)\b/, "sslmode=verify-full"), max: 5 });
  attachDatabasePool(pool);
  return pool;
}
