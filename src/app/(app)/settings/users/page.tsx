import { requireRole } from "@/lib/auth";
import { redirect } from "next/navigation";
import { UsersClient } from "./UsersClient";
import { SettingsNav } from "@/components/SettingsNav";
export const dynamic = "force-dynamic";
export default async function Users() {
  try { await requireRole("admin"); } catch { redirect("/overview"); }
  return <div><SettingsNav on="users" /><UsersClient /></div>;
}
