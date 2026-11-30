import { NextResponse } from "next/server";
import { cookies } from "next/headers";
/* Demo mode only: choose a role to see Overview as that person would. */
export async function POST(req: Request) {
  if (process.env.DEMO_MODE !== "true") return new Response("Not available", { status: 404 });
  const role = String((await req.formData()).get("role"));
  if (!["admin", "program_team", "nudge_user", "delta_user"].includes(role)) return new Response("Unknown role", { status: 400 });
  (await cookies()).set("demo_role", role, { httpOnly: true, sameSite: "lax", path: "/" });
  return NextResponse.redirect(new URL("/overview", req.url), { status: 303 });
}
