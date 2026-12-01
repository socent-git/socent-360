import { handle } from "@/lib/api";
import { invalidate } from "@/lib/dashboard/data";
import { requireRole, HttpError } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { undoImport } from "@/lib/register/load";
export const dynamic = "force-dynamic";
export const GET = handle(async () => {
  await requireRole("admin");
  const db = await getDb();
  return { imports: await db.query(`select i.id::text, i.file_name, i.imported_at::text, i.summary, i.undone_at::text, p.name as imported_by from register_import i left join profile p on p.id = i.imported_by order by i.imported_at desc limit 50`) };
});
export const POST = handle(async (req: Request) => {
  const s = await requireRole("admin");
  const b = await req.json().catch(() => ({}));
  if (b.action !== "undo" || !/^[0-9a-f-]{36}$/i.test(b.id || "")) throw new HttpError(400, "Say which import to undo.");
  const r = await undoImport(await getDb(), b.id, s.userId); invalidate(); return r;
});
