/* Health check: times each step of loading the dashboard, so slowness can be traced. Admin only.
   Open /api/health in the browser while signed in. */
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadData } from "@/lib/dashboard/data";
import { computeOverview } from "@/lib/dashboard/overview";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET() {
  const steps: { step: string; ms: number; note?: string }[] = []; const t0 = Date.now(); let t = t0;
  const mark = (step: string, note?: string) => { const n = Date.now(); steps.push({ step, ms: n - t, note }); t = n; };
  try {
    await requireRole("admin"); mark("sign-in check");
    const db = await getDb(); mark("database connection set up");
    const [r] = await db.query<any>(`select now()::text as now, (select count(*)::int from reading) as readings, (select count(*)::int from organisation where org_code is not null) as orgs, (select count(*)::int from register_import where undone_at is null) as imports`);
    mark("first database query", `${r.readings} readings · ${r.orgs} organisations · ${r.imports} imports`);
    const D = await loadData(db); mark("load all data", D ? `${D.orgs.length} organisations in memory` : "no register imported");
    if (D) { computeOverview(D, {}); mark("calculate Overview"); }
    const D2 = await loadData(db); mark("second load (should be instant)", D2 === D ? "reused from memory" : "loaded again");
    return NextResponse.json({ ok: true, totalSeconds: (Date.now() - t0) / 1000, region: process.env.VERCEL_REGION || "local", steps });
  } catch (e) {
    return NextResponse.json({ ok: false, failedAfterSeconds: (Date.now() - t0) / 1000, region: process.env.VERCEL_REGION || "local", steps, error: (e as Error).message }, { status: 500 });
  }
}
