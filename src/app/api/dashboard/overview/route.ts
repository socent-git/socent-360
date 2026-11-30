import { handle } from "@/lib/api";
import { context, viewerOverview } from "@/lib/dashboard/serve";
import { computeOverview } from "@/lib/dashboard/overview";
export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const { D, f, staff } = await context(await req.json().catch(() => ({})));
  if (!D) return { empty: true };
  const r = computeOverview(D, f); return staff ? r : viewerOverview(r);
});
