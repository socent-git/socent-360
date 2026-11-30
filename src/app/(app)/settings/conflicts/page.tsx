import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { SettingsNav } from "@/components/SettingsNav";
import { ConflictsClient } from "./ConflictsClient";
export const dynamic = "force-dynamic";
export default async function Page() {
  try { await requireRole("admin"); } catch { redirect("/overview"); }
  return <div><SettingsNav on="conflicts" /><ConflictsClient /></div>;
}
