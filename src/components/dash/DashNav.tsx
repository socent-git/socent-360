"use client";
import { usePathname } from "next/navigation";
const TABS: [string, string][] = [["/overview", "Overview"], ["/impact", "Impact"], ["/organisations", "Organisations"]];
export function DashNav({ role, admin }: { role: string; admin: boolean }) {
  const path = usePathname();
  return <header className="dnav"><a className="brand" href="/overview" aria-label="SocEnt 360 home">
      <svg width="28" height="20" viewBox="0 0 90 63" aria-hidden="true"><polygon points="30,0 60,0 90,63 69,63 45,22 21,63 0,63" fill="#b21010" /></svg><b>the^delta</b><span className="app">SocEnt 360</span></a>
    <nav className="tabs" aria-label="Main">{TABS.map(([h, l]) => <a key={h} href={h} className={path.startsWith(h) ? "on" : ""} aria-current={path.startsWith(h) ? "page" : undefined}>{l}</a>)}</nav>
    <div className="r"><span>{role}</span>{admin ? <a href="/settings/import">Settings</a> : null}<form action="/auth/signout" method="post" style={{ display: "inline" }}><button type="submit">Sign out</button></form></div></header>;
}
