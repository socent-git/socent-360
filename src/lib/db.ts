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
    /* JSON parameters travel base64-encoded and are decoded by Postgres itself, so the driver can never
       re-encode them ("cannot call jsonb_to_recordset on a non-array"). */
    const prep = (text: string, params: unknown[]) => {
      const p = [...params];
      const q = text.replace(/\$(\d+)::jsonb/g, (_m, n) => {
        const i = Number(n) - 1; const v = p[i];
        if (typeof v === "string") p[i] = Buffer.from(v, "utf8").toString("base64");
        else if (v != null) p[i] = Buffer.from(JSON.stringify(v), "utf8").toString("base64");
        return `convert_from(decode($${n}::text, 'base64'), 'UTF8')::jsonb`;
      });
      return [q, p] as const;
    };
    const run = (x: any, text: string, params: unknown[]) => { const [q, p] = prep(text, params); return x.unsafe(q, p as any[]); };
    prod = {
      query: async (text, params = []) => (await run(sql, text, params)) as any[],
      tx: async fn => (await sql.begin(async t => fn({ query: async (text, params = []) => (await run(t, text, params)) as any[] }))) as any
    };
  }
  return prod;
}
