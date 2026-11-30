import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
/* Google (and email) sign-in returns here with a code that becomes a session. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) { const sb = await supabaseServer(); const { error } = await sb.auth.exchangeCodeForSession(code); if (error) return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(error.message), url.origin)); }
  return NextResponse.redirect(new URL(url.searchParams.get("next") || "/overview", url.origin));
}
