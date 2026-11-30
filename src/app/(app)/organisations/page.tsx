import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { OrgTable } from "@/components/dash/OrgTable";
export const dynamic = "force-dynamic";
export default async function Page() {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  return <OrgTable staff={isStaffRole(s.role)} />;
}
