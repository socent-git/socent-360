import { handle } from "@/lib/api";
import { remember } from "@/lib/dashboard/data";
import { context, viewerRows } from "@/lib/dashboard/serve";
import { listOrganisations } from "@/lib/dashboard/organisations";
export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const { D, f, staff } = await context(await req.json().catch(() => ({})));
  if (!D) return { rows: [], total: 0, options: null };
  const r = remember(D, `orgs|${JSON.stringify(f)}`, () => listOrganisations(D, f)); return staff ? r : { ...r, rows: viewerRows(r.rows) };
});
