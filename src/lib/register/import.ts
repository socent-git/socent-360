/* One entry point for every import: Settings upload, command line, demo mode and tests. */
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import type { Db } from "./db-types";
import { parseRegister } from "./parse";
import { extract, Corrections } from "./extract";
import { loadRegister } from "./load";

const readJson = (f: string) => { const p = path.join(process.cwd(), "data", f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null; };
/* team corrections, the 11 Dec 2026 data audit and the catalytic capital table all enter as dated, sourced readings */
export function readCorrections(): Corrections | null {
  const c = readJson("confirmed-corrections.json"); if (!c) return null;
  return { ...c, audit: readJson("audit-2026-12-11.json"), catalytic: readJson("catalytic-capital.json") };
}
export function prepare(buf: Buffer | Uint8Array, fileName: string) {
  const reg = parseRegister(buf, { fileName });
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false });
  const ex = extract(wb, reg.orgs, readCorrections());
  return { reg, ex, warnings: [...reg.warnings, ...ex.warnings] };
}
export async function importWorkbook(db: Db, buf: Buffer | Uint8Array, fileName: string, userId: string | null) {
  const { reg, ex, warnings } = prepare(buf, fileName);
  const summary = await loadRegister(db, reg, { readings: ex.readings, aliases: ex.aliases }, { fileName, userId });
  return { reg, summary, warnings };
}
