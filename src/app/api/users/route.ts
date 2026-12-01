import { handle } from "@/lib/api";
import { requireRole, HttpError } from "@/lib/auth";
import { forgetSessions } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";
const ROLES = ["admin", "program_team", "nudge_user", "delta_user", "pending"];
export const GET = handle(async () => { await requireRole("admin"); return (await getDb()).query(`select id::text, email, name, role::text as role, created_at::text, last_seen::text from profile order by role = 'pending' desc, name`); });
export const POST = handle(async (req: Request) => {
  await requireRole("admin");
  const { id, role } = await req.json();
  if (!ROLES.includes(role)) throw new HttpError(400, "Unknown role.");
  const db = await getDb();
  const [cur] = await db.query<{ role: string }>(`select role::text as role from profile where id = $1::uuid`, [id]);
  if (!cur) throw new HttpError(404, "Person not found.");
  if (cur.role === "admin" && role !== "admin" && Number((await db.query<{ n: number }>(`select count(*)::int as n from profile where role = 'admin'`))[0].n) <= 1) throw new HttpError(400, "SocEnt 360 needs at least one Admin.");
  await db.query(`update profile set role = $2::user_role where id = $1::uuid`, [id, role]);
  forgetSessions();
  return { ok: true };
});
