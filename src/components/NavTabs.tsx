"use client";
import { usePathname } from "next/navigation";
export function NavTabs({ tabs, note }: { tabs: [string, string][]; note: string }) {
  const path = usePathname();
  return <nav className="tabs" aria-label="Main"><div className="tabs-in">
    {tabs.map(([href, label]) => <a key={href} href={href} className={path.startsWith(href.split("/").slice(0, 2).join("/")) ? "on" : ""} aria-current={path.startsWith(href) ? "page" : undefined}>{label}</a>)}
    {note ? <span className="right">{note}</span> : null}
  </div></nav>;
}
