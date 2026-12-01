/* Every page needs a signed-in user. Sessions are refreshed here; roles are checked on the server in each page and API. */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const OPEN = [/^\/login/, /^\/auth\//, /^\/api\/cron\//, /^\/_next\//, /^\/favicon/, /^\/brand\//];
export async function middleware(req: NextRequest) {
  if (OPEN.some(r => r.test(req.nextUrl.pathname))) return NextResponse.next();
  if (process.env.DEMO_MODE === "true") {
    if (req.cookies.get("demo_role")) return NextResponse.next();
    return deny(req);
  }
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => req.cookies.getAll(), setAll: list => { for (const c of list) req.cookies.set(c.name, c.value); res = NextResponse.next({ request: req }); for (const c of list) res.cookies.set(c.name, c.value, c.options); } }
  });
  /* data requests check sign-in themselves; here only make sure a sign-in cookie exists (no network call) */
  const hasSession = req.cookies.getAll().some(c => /^sb-.*-auth-token/.test(c.name));
  if (!hasSession) return deny(req);
  if (req.nextUrl.pathname.startsWith("/api/")) return res;
  /* page loads refresh the session, but never wait more than 5 seconds for it */
  try {
    const r: any = await Promise.race([(sb.auth as any).getClaims(), new Promise(ok => setTimeout(() => ok({ timedOut: true }), 5000))]);
    if (!r?.timedOut && !r?.data?.claims?.sub) return deny(req);
  } catch { /* the page itself checks sign-in */ }
  return res;
}
function deny(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const u = req.nextUrl.clone(); u.pathname = "/login"; u.search = ""; return NextResponse.redirect(u);
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
