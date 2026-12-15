"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm(_: { passwordLogin?: boolean }) {
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const password = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    if (error) { setMsg(/invalid login/i.test(error.message) ? "That email and password don't match." : error.message); setBusy(false); return; }
    location.href = "/overview";
  };
  return (<>
    <form onSubmit={password} style={{ marginTop: 10, display: "grid", gap: 8, maxWidth: 360 }}>
      <span className="small muted">Sign in with your email and password</span>
      <input name="email" type="email" required placeholder="you@thedelta.org.in" autoComplete="email" />
      <input name="password" type="password" required placeholder="Password" autoComplete="current-password" />
      <div><button className="btn primary" type="submit" disabled={busy}>Sign in</button></div>
    </form>
    {msg ? <p className="small" style={{ color: "#b21010" }}>{msg}</p> : null}
  </>);
}
