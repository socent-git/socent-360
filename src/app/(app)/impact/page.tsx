import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { ImpactView } from "@/components/dash/ImpactView";
export const dynamic = "force-dynamic";
export default async function Page() {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  return <ImpactView staff={isStaffRole(s.role)} />;
}
