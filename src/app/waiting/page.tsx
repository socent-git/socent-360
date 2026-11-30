import { DarkBar } from "@/components/Shell";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Waiting() {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.role !== "pending") redirect("/overview");
  return (<>
    <header className="top"><DarkBar><form className="signed" action="/auth/signout" method="post"><span>{s.email}</span><button type="submit">Sign out</button></form></DarkBar></header>
    <main><div className="emptyhero"><h2>waiting for access</h2><p>You're signed in as <b>{s.email}</b>, but an Admin hasn't chosen your role yet.</p><p className="muted">Ask an Admin to open Settings › Users and roles. Then reload this page.</p></div></main>
  </>);
}
