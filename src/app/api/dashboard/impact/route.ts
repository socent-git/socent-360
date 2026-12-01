import { handle } from "@/lib/api";
import { remember } from "@/lib/dashboard/data";
import { context, viewerImpact } from "@/lib/dashboard/serve";
import { computeImpact } from "@/lib/dashboard/impact";
export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const { D, f, staff } = await context(await req.json().catch(() => ({})));
  if (!D) return { empty: true };
  const r = remember(D, `impact|${JSON.stringify(f)}`, () => computeImpact(D, f)); return staff ? r : viewerImpact(r);
});
