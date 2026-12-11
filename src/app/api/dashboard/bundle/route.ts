/* Everything the three tabs need for "all sectors" and each of the seven sectors, in one response.
   The browser keeps it (labelled with the data version), so switching sectors and tabs needs no server request. */
import { handle } from "@/lib/api";
import { context, viewerOverview, viewerImpact, viewerRows } from "@/lib/dashboard/serve";
import { remember, SECTORS, Filters } from "@/lib/dashboard/data";
import { computeOverview } from "@/lib/dashboard/overview";
import { computeImpact } from "@/lib/dashboard/impact";
import { listOrganisations } from "@/lib/dashboard/organisations";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = handle(async () => {
  const { D, staff } = await context();
  if (!D) return { version: null };
  /* "all", each sector and each programme */
  const keys: [string, Filters][] = [["", {}], ...SECTORS.map(s => [s.id, { sector: s.id }] as [string, Filters]), ...D.programmes.map(p => [`p:${p.id}`, { programme: p.id }] as [string, Filters])];
  const overview: Record<string, unknown> = {}, impact: Record<string, unknown> = {};
  for (const [k, f] of keys) {
    const o = remember(D, `overview|${JSON.stringify(f)}`, () => computeOverview(D, f) as any); overview[k] = staff ? o : viewerOverview(structuredClone(o));
    const i = remember(D, `impact|${JSON.stringify(f)}`, () => computeImpact(D, f) as any); impact[k] = staff ? i : viewerImpact(structuredClone(i));
  }
  const L = remember(D, `organisations|{}`, () => listOrganisations(D, {}) as any) as any;
  return { version: `${D.version}|${staff ? "s" : "v"}`, overview, impact, organisations: staff ? L : { ...L, rows: viewerRows(L.rows) } };
});
