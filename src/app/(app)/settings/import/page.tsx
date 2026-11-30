import { requireRole } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SettingsNav } from "@/components/SettingsNav";
import { ImportClient } from "./ImportClient";
export const dynamic = "force-dynamic";
export default async function ImportPage() {
  try { await requireRole("admin"); } catch { redirect("/overview"); }
  return <div><SettingsNav on="import" /><ImportClient /></div>;
}
