import { NextResponse } from "next/server";
import { cookies } from "next/headers";
export async function POST(req: Request) {
  if (process.env.DEMO_MODE === "true") (await cookies()).delete("demo_role");
  else { const { supabaseServer } = await import("@/lib/supabase/server"); await (await supabaseServer()).auth.signOut(); }
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
