import { handle } from "@/lib/api";
import { invalidate } from "@/lib/dashboard/data";
import { requireRole, HttpError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { prepare, importWorkbook } from "@/lib/register/import";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
/* Admin only. ?dryRun=1 checks the workbook and reports what would change, without saving. Imports only ever ADD to history. */
export const POST = handle(async (req: Request) => {
  const s = await requireRole("admin");
  const form = await req.formData(); const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose the register workbook (.xlsx) to import.");
  if (!/\.xlsx$/i.test(file.name)) throw new HttpError(400, "The register must be an Excel workbook (.xlsx).");
  if (file.size > 25 * 1024 * 1024) throw new HttpError(400, "That file is larger than 25 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  const dry = new URL(req.url).searchParams.get("dryRun") === "1";
  if (dry) { const { reg, ex, warnings } = prepare(buf, file.name); return { dryRun: true, ok: reg.ok, checks: reg.checks, counts: { organisations: reg.orgs.length, grants: reg.txns.length, memberships: reg.memberships.length, readings: ex.readings.length }, warnings }; }
  const db = await getDb();
  const { reg, summary, warnings } = await importWorkbook(db, buf, file.name, s.userId); invalidate();
  return { ok: true, checks: reg.checks, summary, warnings };
});
