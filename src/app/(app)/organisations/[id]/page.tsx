import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { OrgProfile } from "@/components/dash/OrgProfile";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  const { id } = await params;
  return <OrgProfile id={id} staff={isStaffRole(s.role)} />;
}
