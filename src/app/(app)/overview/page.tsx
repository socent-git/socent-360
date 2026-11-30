import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { OverviewView } from "@/components/dash/OverviewView";
export const dynamic = "force-dynamic";
export default async function Page() {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  return <OverviewView staff={isStaffRole(s.role)} />;
}
