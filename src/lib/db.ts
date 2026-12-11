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
    /* Serverless functions are frozen between visits, so idle-connection timers cannot run. After an idle gap the
       pooler has already closed our sockets, and reusing one hangs until the function times out (the 504s after
       a few idle minutes). So: start a fresh client after any idle gap, give every query a time limit, and on a
       stalled or dropped connection rebuild the client and try once more. */
    const make = () => postgres(url, { prepare: false, max: 4, idle_timeout: 10, max_lifetime: 60 * 5, connect_timeout: 8, ssl: url.includes("localhost") ? false : "require" });
    /* One client at a time, numbered. Many queries run at once (the overview loads eight together), so when a
       connection drops several of them fail together: only the first rebuilds the client (the others see the
       number has moved on and simply retry on the new one), and the old client is closed gently, letting any
       query still running on it finish instead of being cut off (that cut-off was the CONNECTION_DESTROYED error). */
    let sql = make(); let gen = 0; let lastUsed = Date.now();
    const reset = (seen: number) => { if (seen !== gen) return; const old = sql; sql = make(); gen++; old.end({ timeout: 5 }).catch(() => {}); };
    const fresh = () => { if (Date.now() - lastUsed > 8000) reset(gen); lastUsed = Date.now(); };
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
    const LIMIT = 15000;
    const withLimit = <T,>(work: Promise<T>) => new Promise<T>((ok, fail) => {
      const t = setTimeout(() => fail(Object.assign(new Error("The database did not answer in time."), { code: "SOCENT_TIMEOUT" })), LIMIT);
      work.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); fail(e); });
    });
    const retryable = (e: any) => e?.code === "SOCENT_TIMEOUT" || /CONNECTION_(CLOSED|ENDED|DESTROYED)|ECONNRESET|EPIPE|ETIMEDOUT|terminat/i.test(`${e?.code} ${e?.message}`);
    prod = {
      query: async (text, params = []) => {
        fresh();
        for (let attempt = 0; ; attempt++) {
          const seen = gen;
          try { const r = (await withLimit(run(sql, text, params))) as any[]; lastUsed = Date.now(); return r; }
          catch (e) { if (!retryable(e) || attempt >= 2) throw e; reset(seen); lastUsed = Date.now(); await new Promise(r => setTimeout(r, 150 * (attempt + 1))); }
        }
      },
      /* imports run in one transaction and can take longer, so they get a fresh client but no per-query limit */
      tx: async fn => { fresh(); const r = await sql.begin(async t => fn({ query: async (text, params = []) => (await run(t, text, params)) as any[] })); lastUsed = Date.now(); return r as any; }
    };
  }
  return prod;
}
