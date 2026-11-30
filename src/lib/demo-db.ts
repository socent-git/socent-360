/* Demo mode and tests: Postgres running inside the server process (PGlite).
   The schema is loaded from supabase/migrations; the register is imported from REGISTER_XLSX when set.
   No organisation data is kept in the repository. */
import fs from "node:fs";
import path from "node:path";
import type { Db } from "./register/db-types";

let ready: Promise<Db> | null = null;
export async function makePgliteDb(): Promise<Db & { exec(sql: string): Promise<unknown> }> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  const root = process.cwd();
  await pg.exec(fs.readFileSync(path.join(root, "supabase/test/stubs.sql"), "utf8"));
  for (const f of fs.readdirSync(path.join(root, "supabase/migrations")).sort()) await pg.exec(fs.readFileSync(path.join(root, "supabase/migrations", f), "utf8"));
  const db: Db & { exec(sql: string): Promise<unknown> } = {
    query: async (text, params = []) => (await pg.query(text, params as any[])).rows as any[],
    tx: async fn => pg.transaction(async t => fn({ query: async (text, params = []) => (await t.query(text, params as any[])).rows as any[] })) as any,
    exec: (s: string) => pg.exec(s)
  };
  return db;
}
export function demoDb(): Promise<Db> {
  return (ready ||= (async () => {
    const db = await makePgliteDb();
    const file = process.env.REGISTER_XLSX;
    if (file && fs.existsSync(file)) {
      const { importWorkbook } = await import("./register/import");
      try { await importWorkbook(db, fs.readFileSync(file), path.basename(file), null); }
      catch (e) { console.warn("Demo register import failed:", (e as Error).message); }
    }
    return db;
  })());
}
