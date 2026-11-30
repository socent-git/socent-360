/* What each role may see. Admin and Program Team: everything. Other Nudge users and the^delta users:
   portfolio totals and organisation names, but no organisation-level figures and no contact details. */
import "server-only";
import { getDb } from "../db";
import { loadData, cleanFilters, Data } from "./data";
import { requireRole, isStaffRole, Session } from "../auth";

export async function context(body?: any): Promise<{ s: Session; D: Data | null; f: ReturnType<typeof cleanFilters>; staff: boolean }> {
  const s = await requireRole();
  const D = await loadData(await getDb());
  return { s, D, f: cleanFilters(body?.filters), staff: isStaffRole(s.role) };
}
export { viewerOverview, viewerImpact, viewerRows, viewerProfile } from "./serve-pure";
