/* Import the register workbook from the command line (adds to history; never overwrites):
   DATABASE_URL=... npm run register:import -- path/to/SocEnt360_Master_Register.xlsx */
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { prepare, importWorkbook } from "../src/lib/register/import";
const file = process.argv[2], url = process.env.DATABASE_URL;
if (!file || !url) { console.error("Usage: DATABASE_URL=... npm run register:import -- path/to/workbook.xlsx"); process.exit(1); }
const buf = fs.readFileSync(file);
const { reg, warnings } = prepare(buf, path.basename(file));
for (const c of reg.checks) console.log(`${c.pass ? "PASS" : c.blocking ? "FAIL" : "NOTE"}  ${c.label}: expected ${c.expected}, file ${c.actual}`);
for (const w of warnings) console.log("note:", w);
if (!reg.ok) { console.error("Not imported: a check failed."); process.exit(1); }
const sql = postgres(url, { prepare: false, ssl: url.includes("localhost") ? false : "require" });
const fix = (q: string) => q.replace(/\$(\d+)::jsonb/g, "$$$1::text::jsonb");
const db = { query: async (t: string, p: unknown[] = []) => (await sql.unsafe(fix(t), p as any[])) as any[], tx: async (fn: any) => sql.begin(async (t: any) => fn({ query: async (q: string, p: unknown[] = []) => (await t.unsafe(fix(q), p as any[])) as any[] })) } as any;
const { summary } = await importWorkbook(db, buf, path.basename(file), null);
console.log("Imported:", JSON.stringify(summary, null, 2));
await sql.end();
