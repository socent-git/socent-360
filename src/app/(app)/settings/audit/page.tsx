import { redirect } from "next/navigation";
import { requireRole, isStaffRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { loadData } from "@/lib/dashboard/data";
import { SettingsNav } from "@/components/SettingsNav";
export const dynamic = "force-dynamic";
/* The 11 Dec 2026 data audit and feedback, as the dashboard now holds them: what changed, what is waiting for a decision, what is parked. */
const TYPE: Record<string, string> = { two_sheets: "two sheets disagree", wrong_link: "wrong link", blank: "blank or missing", name: "name differs", call: "needs your call" };
const FIELD: Record<string, string> = { headquarters: "headquarters", website: "website", founders: "founders", legal_name: "legal name", display_name: "name", founder_gender: "gender of founders", year_founded: "year founded", cohort: "cohort", duplicate: "duplicate record", profile: "whole profile", listing: "listing", donor: "donor", year_incorporated: "year incorporated" };
export default async function Page() {
  let s; try { s = await requireRole(); } catch { redirect("/login"); }
  if (!isStaffRole(s.role)) redirect("/overview");
  const D = await loadData(await getDb());
  if (!D) return <div><SettingsNav on="audit" /><div className="notice">No register has been imported yet.</div></div>;
  const orgs = D.orgs.filter(o => o.issues.length || o.fixes.length).sort((a, b) => a.name.localeCompare(b.name));
  const open = orgs.flatMap(o => o.issues.filter(i => i.pending).map(i => ({ o, i })));
  const decided = orgs.flatMap(o => o.issues.filter(i => !i.pending).map(i => ({ o, i })));
  const fixes = orgs.flatMap(o => o.fixes.map(x => ({ o, x })));
  const port = D.portfolio.get("issue") || [], fb = (D.portfolio.get("feedback_point") || []).slice().sort((a, b) => Number(a.extra?.k ?? 0) - Number(b.extra?.k ?? 0));
  const cc = (D.portfolio.get("catalytic_capital") || []).find(r => r.extra?.open)?.extra?.open || [];
  const byType = Object.entries(open.reduce<Record<string, number>>((m, { i }) => ((m[i.type] = (m[i.type] || 0) + 1), m), {}));
  const td = { verticalAlign: "top" as const };
  return <div><SettingsNav on="audit" />
    <section className="panel"><h2>data audit · 11 december 2026</h2>
      <p className="small muted" style={{ maxWidth: "90ch" }}>“What is wrong in the portfolio organisational data” checked the organisation records against each other and against the signed N/12 documents. Corrections proven by a signed MoU, grant letter or cohort book are applied, with the old value kept in the history. Where two of our own sheets disagree, nothing changes until an Admin picks a value in <a href="/settings/conflicts">Data conflicts</a>; the profile shows “being checked” meanwhile. Findings that name no other value stay open here until the source sheet is fixed and re-imported.</p>
      <div style={{ display: "flex", gap: 28, flexWrap: "wrap", margin: "14px 0" }}>{[[fixes.length, "corrected from documents"], [open.filter(x => x.i.proposed).length, "waiting for a decision"], [open.filter(x => !x.i.proposed).length, "open, no other value named"], [decided.length, "decided by an Admin"], [port.length, "portfolio-wide problems"]].map(([n, l]) => <div key={String(l)}><b style={{ fontSize: 26, display: "block" }}>{n}</b><span className="small muted">{l}</span></div>)}</div>
      <p className="small muted">open by type: {byType.map(([k, n]) => `${TYPE[k] || k} ${n}`).join(" · ")}</p></section>

    <section className="panel"><h2>the 3 dec 2026 feedback · what the dashboard now does</h2>
      <table><thead><tr><th>Point</th><th>Status</th><th>What changed</th></tr></thead>
        <tbody>{fb.map((r, k) => <tr key={k}><td style={td}><b>{r.label}</b></td><td style={td}>{r.extra?.status === "done" ? "done" : <b style={{ color: "#b21010" }}>{r.extra?.status}</b>}</td><td style={td} className="small">{r.text}</td></tr>)}</tbody></table></section>

    <section className="panel"><h2>corrected from signed documents · {fixes.length}</h2>
      <table><thead><tr><th>Organisation</th><th>Field</th><th>Now</th><th>Was</th><th>Proof</th></tr></thead>
        <tbody>{fixes.map(({ o, x }, k) => <tr key={k}><td style={td}><a href={`/organisations/${o.id}`}><b>{o.name}</b></a></td><td style={td}>{FIELD[x.field] || x.field}</td><td style={td}>{x.now}{x.note ? <div className="small muted">{x.note}</div> : null}</td><td style={td} className="small">{x.was}</td><td style={td} className="small">{x.proof}</td></tr>)}</tbody></table></section>

    <section className="panel"><h2>still being checked · {open.length}</h2>
      <p className="small muted">Rows with another value are decided in <a href="/settings/conflicts">Data conflicts</a>. The rest need the source sheet fixing, then a re-import.</p>
      <table><thead><tr><th>Organisation</th><th>Problem</th><th>Now</th><th>Other value</th><th>Where the proof is</th></tr></thead>
        <tbody>{open.map(({ o, i }, k) => <tr key={k}><td style={td}><a href={`/organisations/${o.id}`}><b>{o.name}</b></a></td><td style={td}>{FIELD[i.field] || i.field}<div className="small muted">{TYPE[i.type] || i.type}</div></td><td style={td}>{i.current || "—"}</td><td style={td}>{i.proposed ? <b>{i.proposed}</b> : <span className="muted">none named</span>}{i.note ? <div className="small muted">{i.note}</div> : null}</td><td style={td} className="small">{i.proof}</td></tr>)}</tbody></table></section>

    {decided.length ? <section className="panel"><h2>decided · {decided.length}</h2>
      <table><thead><tr><th>Organisation</th><th>Field</th><th>Now</th><th>Was</th></tr></thead>
        <tbody>{decided.map(({ o, i }, k) => <tr key={k}><td><b>{o.name}</b></td><td>{FIELD[i.field] || i.field}</td><td>{i.proposed}</td><td>{i.current}</td></tr>)}</tbody></table></section> : null}

    <section className="panel"><h2>problems that affect the whole portfolio · {port.length}</h2>
      <table><thead><tr><th>Problem</th><th>What it says now</th><th>What it should say</th><th>Where the proof is</th></tr></thead>
        <tbody>{port.map((r, k) => <tr key={k}><td style={td}><b>{r.label}</b></td><td style={td} className="small">{r.text}</td><td style={td} className="small">{r.extra?.should}</td><td style={td} className="small">{r.extra?.proof}</td></tr>)}</tbody></table></section>

    <section className="panel"><h2>catalytic capital · points awaiting confirmation · {cc.length}</h2>
      <ol className="small" style={{ maxWidth: "100ch", lineHeight: 1.5 }}>{cc.map((x: string, k: number) => <li key={k} style={{ marginBottom: 6 }}>{x}</li>)}</ol></section>
  </div>;
}
