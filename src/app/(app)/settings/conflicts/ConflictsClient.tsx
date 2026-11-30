"use client";
import { useEffect, useState } from "react";
/* Values that disagree with what SocEnt 360 already holds for the same organisation, measure and period.
   Nothing changes until an Admin decides; the value not chosen is kept in the history. */
export function ConflictsClient() {
  const [rows, setRows] = useState<any[] | null>(null); const [busy, setBusy] = useState("");
  const load = async () => { const r = await fetch("/api/register/conflicts"); setRows(r.ok ? (await r.json()).conflicts : []); };
  useEffect(() => { load(); }, []);
  const decide = async (c: any, choice: "use_new" | "keep_current") => {
    setBusy(c.id); const r = await fetch("/api/register/conflicts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: c.kind, id: c.id, choice }) });
    if (!r.ok) alert((await r.json()).error || "Couldn't save that."); setBusy(""); load();
  };
  const v = (n: any, t: any, kind: string) => (n != null ? (kind === "grant" ? `₹${(n / 1e5).toLocaleString("en-IN")} lakh` : Number(n).toLocaleString("en-IN")) : t || "—");
  return <section className="panel"><h2>data conflicts</h2>
    <p className="small muted" style={{ maxWidth: "86ch" }}>A conflict is a value that disagrees with what SocEnt 360 already holds for the same organisation, measure, period and source. Until you decide, the dashboard keeps using the current value. Whichever you choose, the other is kept in the history.</p>
    {rows === null ? <p className="muted">Loading…</p> : !rows.length ? <div className="notice">No conflicts to review.</div> :
      <table><thead><tr><th>Organisation</th><th>What</th><th>Period</th><th>Current value</th><th>New value</th><th>From</th><th></th></tr></thead>
        <tbody>{rows.map(c => <tr key={c.id}><td><b>{c.organisation}</b></td><td>{c.measure.replace(/_/g, " ")}{c.label ? ` · ${c.label}` : ""}</td><td>{c.period || "—"}</td>
          <td>{v(c.current_num, c.current_text, c.kind)}</td><td><b>{v(c.new_num, c.new_text, c.kind)}</b></td><td className="small">{c.file_name}</td>
          <td style={{ whiteSpace: "nowrap" }}><button className="btn primary" disabled={busy === c.id} onClick={() => decide(c, "use_new")}>Use new value</button> <button className="btn" disabled={busy === c.id} onClick={() => decide(c, "keep_current")}>Keep current</button></td></tr>)}</tbody></table>}
  </section>;
}
