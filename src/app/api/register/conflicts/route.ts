import { handle } from "@/lib/api";
import { invalidate } from "@/lib/dashboard/data";
import { requireRole, HttpError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listConflicts, resolveConflict } from "@/lib/register/load";
export const dynamic = "force-dynamic";
export const GET = handle(async () => { await requireRole("admin"); return { conflicts: await listConflicts(await getDb()) }; });
export const POST = handle(async (req: Request) => {
  const s = await requireRole("admin"); const b = await req.json().catch(() => ({}));
  if (!["reading", "grant"].includes(b.kind) || !["use_new", "keep_current"].includes(b.choice) || !/^[0-9a-f-]{36}$/i.test(b.id || "")) throw new HttpError(400, "Choose which value to keep.");
  const r = await resolveConflict(await getDb(), b.kind, b.id, b.choice, s.userId); invalidate(); return r;
});
