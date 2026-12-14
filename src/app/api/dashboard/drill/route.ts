import { handle } from "@/lib/api";
import { context } from "@/lib/dashboard/serve";
import { drill } from "@/lib/dashboard/overview";
import { first } from "@/lib/dashboard/data";
export const dynamic = "force-dynamic";
/* the organisations behind a number: names for everyone; a short detail line for Admin and Program Team */
export const POST = handle(async (req: Request) => {
  const body = await req.json().catch(() => ({}));
  const { D, f, staff } = await context(body);
  if (!D) return { title: "No data yet", orgs: [] };
  const r = drill(D, f, String(body.kind || "").slice(0, 20), String(body.key || "").slice(0, 120));
  const row = (o: any) => { const fr = first(o, "funds_raised_fy");
    return { id: o.id, name: o.name, sector: o.sectorName, detail: staff ? [o.hq ? `HQ ${o.hq}` : null, fr?.num != null ? `raised ₹${fr.num.toFixed(2)} Cr in FY26` : null].filter(Boolean).join(" · ") : undefined }; };
  const byName = (a: any, b: any) => a.name.localeCompare(b.name);
  return { title: r.title, also: (r.also || []).sort(byName).map(row), orgs: r.orgs.sort(byName).map(row)
    .concat((r.outside || []).sort().map(n => ({ id: "", name: n, sector: "Not in the register", detail: "Named in Catalysts for Change" }))) };
});
