/* Database access for the server only.
   Production: Postgres connection to Supabase (DATABASE_URL, transaction pooler).
   Demo and tests: an in-process Postgres (PGlite) with the schema, loaded from a register workbook if REGISTER_XLSX is set. */
import "server-only";
import type { Db } from "./register/db-types";
import { demoDb } from "./demo-db";

let prod: Db | null = null;
export const DEMO = process.env.DEMO_MODE === "true";
if (DEMO && process.env.VERCEL_ENV === "production") throw new Error("DEMO_MODE must never be switched on in production.");

export async function getDb(): Promise<Db> {
  if (DEMO) return demoDb();
  if (!prod) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. See README.");
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 15, ssl: url.includes("localhost") ? false : "require" });
    /* JSON parameters are sent as text and converted by Postgres. Without this, the driver encodes them twice
       ("cannot call jsonb_to_recordset on a non-array"). */
    const fix = (text: string) => text.replace(/\$(\d+)::jsonb/g, "$$$1::text::jsonb");
    prod = {
      query: async (text, params = []) => (await sql.unsafe(fix(text), params as any[])) as any[],
      tx: async fn => (await sql.begin(async t => fn({ query: async (text, params = []) => (await t.unsafe(fix(text), params as any[])) as any[] }))) as any
    };
  }
  return prod;
}
