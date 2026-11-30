import { DarkBar } from "@/components/Shell";
import { LoginForm } from "./LoginForm";
export const dynamic = "force-dynamic";
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const demo = process.env.DEMO_MODE === "true";
  return (<>
    <header className="top"><DarkBar /></header>
    <main>
      <div className="emptyhero login">
        <h2>sign in</h2>
        {demo ? (<>
          <p className="muted">Demo mode: invented data, no real accounts. Choose who to sign in as.</p>
          <form action="/auth/demo" method="post" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            {[["admin", "Admin"], ["program_team", "Program Team"], ["nudge_user", "Other Nudge user"], ["delta_user", "the^delta user"]].map(([v, l]) => <button key={v} className={"btn" + (v === "admin" ? " primary" : "")} name="role" value={v} type="submit">{l}</button>)}
          </form>
        </>) : <LoginForm passwordLogin={process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"} />}
        {sp.error ? <p className="small" style={{ color: "#b21010", marginTop: 12 }}>That sign-in didn't work ({sp.error}). Try again.</p> : null}
      </div>
    </main>
  </>);
}
