"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm({ passwordLogin }: { passwordLogin: boolean }) {
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const google = async () => {
    setBusy(true);
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/auth/callback", queryParams: { prompt: "select_account" } } });
    if (error) { setMsg(error.message); setBusy(false); }
  };
  const password = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setMsg("");
    const f = new FormData(e.currentTarget);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    if (error) { setMsg(/invalid login/i.test(error.message) ? "That email and password don't match." : error.message); setBusy(false); return; }
    location.href = "/overview";
  };
  return (<>
    <p className="muted">Sign in with your work Google account.</p>
    <button className="btn primary" type="button" onClick={google} disabled={busy} style={{ marginTop: 10, padding: "9px 16px", fontSize: 15 }}>Sign in with Google</button>
    {passwordLogin ? (<form onSubmit={password} style={{ marginTop: 20, display: "grid", gap: 8 }}>
      <span className="small muted">Or with email and password</span>
      <input name="email" type="email" required placeholder="you@thedelta.org" autoComplete="email" />
      <input name="password" type="password" required placeholder="Password" autoComplete="current-password" />
      <div><button className="btn" type="submit" disabled={busy}>Sign in</button></div>
    </form>) : null}
    {msg ? <p className="small" style={{ color: "#b21010" }}>{msg}</p> : null}
  </>);
}
