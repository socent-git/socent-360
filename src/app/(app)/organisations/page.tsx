import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadData, cleanFilters, remember } from "@/lib/dashboard/data";
import { listOrganisations } from "@/lib/dashboard/organisations";
import { viewerRows } from "@/lib/dashboard/serve-pure";
import { OrgTable } from "@/components/dash/OrgTable";
export const dynamic = "force-dynamic";
/* The first numbers are calculated on the server and sent with the page (no second request, no second sign-in check). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  const staff = isStaffRole(s.role);
  const filters = cleanFilters(await searchParams);
  let initial: { filters: any; data: any } | null = null;
  try {
    const D = await loadData(await getDb());
    if (D) { const r = remember(D, `orgs|${JSON.stringify(filters)}`, () => listOrganisations(D, filters) as any); initial = { filters, data: staff ? r : { ...r, rows: viewerRows(r.rows) } }; }
  } catch { initial = null; /* the page then fetches the numbers itself and shows Try again if needed */ }
  return <OrgTable staff={staff} initial={initial} />;
}
