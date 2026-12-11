"use client";
import { useEffect, useState } from "react";
/* Values that disagree with what SocEnt 360 already holds for the same organisation, measure and period,
   and the findings of the 11 Dec 2026 data audit where two of our own sheets disagree.
   Nothing changes until an Admin decides; the value not chosen is kept in the history. */
const FINDING: Record<string, string> = { two_sheets: "two sheets disagree", wrong_link: "wrong link", blank: "blank or missing", name: "name differs", call: "needs your call" };
const FIELD: Record<string, string> = { headquarters: "headquarters", website: "website", founders: "founders", legal_name: "legal name", display_name: "name", founder_gender: "gender of founders", year_founded: "year founded", cohort: "cohort", duplicate: "duplicate record" };
export function ConflictsClient() {
  const [rows, setRows] = useState<any[] | null>(null); const [busy, setBusy] = useState("");
  const load = async () => { const r = await fetch("/api/register/conflicts"); setRows(r.ok ? (await r.json()).conflicts : []); };
  useEffect(() => { load(); }, []);
  const decide = async (c: any, choice: "use_new" | "keep_current") => {
    setBusy(c.id); const r = await fetch("/api/register/conflicts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: c.kind, id: c.id, choice }) });
    if (!r.ok) alert((await r.json()).error || "Couldn't save that."); setBusy(""); load();
  };
  const v = (n: any, t: any, kind: string) => (n != null ? (kind === "grant" ? `₹${(n / 1e7).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr` : Number(n).toLocaleString("en-IN")) : t || "—");
  const audit = (rows || []).filter(c => c.measure?.startsWith("review:")), other = (rows || []).filter(c => !c.measure?.startsWith("review:"));
  const Btns = ({ c, a }: { c: any; a?: boolean }) => <td style={{ whiteSpace: "nowrap" }}><button className="btn primary" disabled={busy === c.id} onClick={() => decide(c, "use_new")}>{a ? "Use the other value" : "Use new value"}</button> <button className="btn" disabled={busy === c.id} onClick={() => decide(c, "keep_current")}>Keep current</button></td>;
  return <section className="panel"><h2>data conflicts</h2>
    <p className="small muted" style={{ maxWidth: "86ch" }}>A conflict is a value that disagrees with what SocEnt 360 already holds. Until you decide, the dashboard keeps using the current value and marks it “being checked” on the organisation’s profile. Whichever you choose, the other is kept in the history.</p>
    {rows === null ? <p className="muted">Loading…</p> : !rows.length ? <div className="notice">No conflicts to review.</div> : <>
      {audit.length ? <><h3 style={{ margin: "18px 0 4px" }}>from the data audit of 11 dec 2026 · {audit.length} to decide</h3>
        <p className="small muted" style={{ maxWidth: "86ch", marginTop: 0 }}>Two of our own records disagree and neither is clearly right. The audit names the other value and where it comes from. Pick one.</p>
        <table><thead><tr><th>Organisation</th><th>Field</th><th>Current value</th><th>Other value</th><th>Where the proof is</th><th></th></tr></thead>
          <tbody>{audit.map(c => <tr key={c.id}><td><b>{c.organisation}</b><div className="small muted">{FINDING[c.finding] || c.finding}</div></td><td>{FIELD[c.measure.slice(7)] || c.measure.slice(7)}</td>
            <td>{c.current_text || "—"}</td><td><b>{c.new_text}</b>{c.note ? <div className="small muted">{c.note}</div> : null}</td><td className="small">{c.proof}</td><Btns c={c} a /></tr>)}</tbody></table></> : null}
      {other.length ? <><h3 style={{ margin: "22px 0 4px" }}>from register imports · {other.length}</h3>
        <table><thead><tr><th>Organisation</th><th>What</th><th>Period</th><th>Current value</th><th>New value</th><th>From</th><th></th></tr></thead>
          <tbody>{other.map(c => <tr key={c.id}><td><b>{c.organisation}</b></td><td>{c.measure.replace(/_/g, " ")}{c.label ? ` · ${c.label}` : ""}</td><td>{c.period || "—"}</td>
            <td>{v(c.current_num, c.current_text, c.kind)}</td><td><b>{v(c.new_num, c.new_text, c.kind)}</b></td><td className="small">{c.file_name}</td><Btns c={c} /></tr>)}</tbody></table></> : null}
    </>}
  </section>;
}
