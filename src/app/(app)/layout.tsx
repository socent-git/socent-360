import { redirect } from "next/navigation";
import { getSession, ROLE_LABEL } from "@/lib/auth";
import { DashNav } from "@/components/dash/DashNav";
import "../dashboard.css";

export const dynamic = "force-dynamic";
/* SocEnt 360 has three tabs: Overview, Impact and Organisations. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role === "pending") redirect("/waiting");
  return <><DashNav role={ROLE_LABEL[s.role]} admin={s.role === "admin"} /><main className="dmain">{children}</main></>;
}
