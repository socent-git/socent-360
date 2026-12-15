"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { startBundle, clearBundle } from "./ui";
const TABS: [string, string][] = [["/overview", "Overview"], ["/impact", "Impact"], ["/organisations", "Organisations"]];
export function DashNav({ role, admin }: { role: string; admin: boolean }) {
  const path = usePathname();
  useEffect(() => { startBundle(); }, []);
  return <header className="dnav"><Link className="brand" href="/overview" prefetch aria-label="SocEnt 360 home">
      <svg width="28" height="20" viewBox="0 0 90 63" aria-hidden="true"><polygon points="30,0 60,0 90,63 69,63 45,22 21,63 0,63" fill="#b21010" /></svg><b>the^delta</b><span className="app">SocEnt 360</span></Link>
    <nav className="tabs" aria-label="Main">{/* in-app navigation, with each tab and its first numbers fetched in the background */}
    {TABS.map(([h, l]) => <Link key={h} href={h} prefetch className={path.startsWith(h) ? "on" : ""} aria-current={path.startsWith(h) ? "page" : undefined}>{l}</Link>)}</nav>
    <div className="r">{admin ? <a href="/settings/import" title="Settings: import the register, data conflicts, data audit, users">{role} · settings</a> : <span>{role}</span>}<form action="/auth/signout" method="post" style={{ display: "inline" }} onSubmit={() => clearBundle()}><button type="submit">Sign out</button></form></div></header>;
}
