import { handle } from "@/lib/api";
import { HttpError } from "@/lib/auth";
import { context, viewerProfile } from "@/lib/dashboard/serve";
import { profile } from "@/lib/dashboard/organisations";
export const dynamic = "force-dynamic";
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const { D, staff } = await context();
  if (!D) throw new HttpError(404, "No register has been imported yet.");
  const o = /^[0-9a-f-]{36}$/i.test(id) ? D.byId.get(id) : D.orgs.find(x => x.code === id.toUpperCase());
  const p = o ? profile(D, o.id) : null;
  if (!p) throw new HttpError(404, "That organisation isn't in the register.");
  return staff ? p : viewerProfile(p);
});
