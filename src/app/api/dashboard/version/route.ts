/* A tiny check: has the data changed since the copy kept in this browser? */
import { handle } from "@/lib/api";
import { context } from "@/lib/dashboard/serve";
export const dynamic = "force-dynamic";
export const GET = handle(async () => { const { D, staff } = await context(); return { version: D ? `${D.version}|${staff ? "s" : "v"}` : null }; });
