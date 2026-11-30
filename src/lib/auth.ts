/* Who is signed in, and their role. Checked on the server for every page and API call. */
import "server-only";
import { cookies } from "next/headers";
import { getDb, DEMO } from "./db";
export type Role = "admin" | "program_team" | "nudge_user" | "delta_user";

export type AnyRole = Role | "pending";
export interface Session { userId: string; email: string; name: string; role: AnyRole }
export const ROLE_LABEL: Record<AnyRole, string> = { admin: "Admin", program_team: "Program Team", nudge_user: "Other Nudge user", delta_user: "the^delta user", pending: "Waiting for access" };
export const DEMO_USERS: Record<Role, Session> = {
  admin: { userId: "00000000-0000-4000-8000-00000000d001", email: "admin@demo", name: "Demo Admin", role: "admin" },
  program_team: { userId: "00000000-0000-4000-8000-00000000d002", email: "team@demo", name: "Demo Program Team", role: "program_team" },
  nudge_user: { userId: "00000000-0000-4000-8000-00000000d003", email: "nudge@demo", name: "Demo Nudge user", role: "nudge_user" },
  delta_user: { userId: "00000000-0000-4000-8000-00000000d004", email: "delta@demo", name: "Demo the^delta user", role: "delta_user" }
};

export async function getSession(): Promise<Session | null> {
  if (DEMO) {
    const r = (await cookies()).get("demo_role")?.value as Role | undefined;
    if (!r || !DEMO_USERS[r]) return null;
    const s = DEMO_USERS[r];
    const db = await getDb();
    await db.query(`insert into auth.users (id, email) values ($1::uuid, $2) on conflict (id) do nothing`, [s.userId, s.email]);
    await db.query(`insert into profile (id, email, name, role) values ($1::uuid,$2,$3,$4::user_role) on conflict (id) do update set role = excluded.role`, [s.userId, s.email, s.name, s.role]);
    return s;
  }
  const { supabaseServer } = await import("./supabase/server");
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const db = await getDb();
  let rows = await db.query<{ role: AnyRole; name: string | null }>(`select role::text as role, name from profile where id = $1::uuid`, [user.id]);
  if (!rows.length) { // the sign-up trigger normally creates this; make sure it exists
    await db.query(`insert into profile (id, email, name, role) values ($1::uuid, $2, $3, case when exists (select 1 from profile) then 'pending'::user_role else 'admin'::user_role end) on conflict (id) do nothing`, [user.id, user.email, user.user_metadata?.full_name || user.email]);
    rows = await db.query(`select role::text as role, name from profile where id = $1::uuid`, [user.id]);
  }
  db.query(`update profile set last_seen = now() where id = $1::uuid`, [user.id]).catch(() => {});
  return { userId: user.id, email: user.email || "", name: rows[0]?.name || user.email || "", role: rows[0]?.role || "pending" };
}
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function requireRole(...allowed: AnyRole[]): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, "Sign in to continue.");
  if (s.role === "pending" || (allowed.length && !allowed.includes(s.role))) throw new HttpError(403, "Your role can't open this.");
  return s;
}
export const isStaffRole = (r: AnyRole) => r === "admin" || r === "program_team";
