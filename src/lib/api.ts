import "server-only";
import { NextResponse } from "next/server";
import { HttpError } from "./auth";
export function handle<T extends unknown[]>(fn: (...a: T) => Promise<Response | unknown>) {
  return async (...a: T) => {
    try { const r = await fn(...a); return r instanceof Response ? r : NextResponse.json(r); }
    catch (e: any) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}
