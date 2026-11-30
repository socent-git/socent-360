"use client";
import { useEffect, useState } from "react";
/* Import the register workbook. Imports only ADD to history: unchanged values are skipped, new values are added,
   and a different value for the same period is kept as a conflict for an Admin to decide. Any import can be undone. */
const fmt = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export function ImportClient() {
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<any>(null); const [done, setDone] = useState<any>(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const load = async () => { const r = await fetch("/api/register/imports"); if (r.ok) setHistory((await r.json()).imports); };
  useEffect(() => { load(); }, []);
  const send = async (dry: boolean) => {
    if (!file) return; setBusy(true); setErr("");
    const fd = new FormData(); fd.append("file", file);
    const r = await fetch(`/api/register/import${dry ? "?dryRun=1" : ""}`, { method: "POST", body: fd }); const j = await r.json();
    if (!r.ok) setErr(j.error || "The import failed."); else if (dry) { setCheck(j); setDone(null); } else { setDone(j); load(); }
    setBusy(false);
  };
  const undo = async (id: string, name: string) => {
    if (!confirm(`Undo the import of “${name}”? Only what that import added is removed; everything else stays.`)) return;
    const r = await fetch("/api/register/imports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "undo", id }) });
    const j = await r.json(); if (!r.ok) alert(j.error || "Couldn't undo."); load();
  };
  const S = done?.summary;
  return <div style={{ display: "grid", gap: 12 }}>
    <section className="panel">
      <h2>import the register</h2>
      <p className="small muted" style={{ maxWidth: "86ch" }}>Upload the master register workbook. SocEnt 360 checks it against its own control figures first. <b>Nothing already in SocEnt 360 is ever overwritten:</b> values that haven’t changed are skipped, new readings are added beside the old ones, and a different value for the same period is kept as a conflict for you to decide. You can undo any import.</p>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
        <input type="file" accept=".xlsx" onChange={e => { setFile(e.target.files?.[0] || null); setCheck(null); setDone(null); }} />
        <button className="btn" disabled={!file || busy} onClick={() => send(true)}>{busy && !check ? "Checking…" : "Check the workbook"}</button>
        {check?.ok && !done ? <button className="btn primary" disabled={busy} onClick={() => send(false)}>{busy ? "Importing…" : "Import it"}</button> : null}
      </div>
      {err ? <p className="small" style={{ color: "#b21010" }}>{err}</p> : null}
      {check && !done ? <div style={{ marginTop: 14 }}>
        <div className="notice" style={check.ok ? undefined : { borderLeftColor: "#b21010" }}><b>{check.ok ? "All checks passed. Import when ready." : "This workbook failed a check, so it can't be imported."}</b> {check.counts.organisations} organisations · {check.counts.grants} grants · {check.counts.memberships} programme memberships · {check.counts.readings.toLocaleString("en-IN")} readings</div>
        <table><thead><tr><th>Check</th><th>Expected</th><th>In this file</th><th></th></tr></thead><tbody>{check.checks.map((c: any) => <tr key={c.label}><td>{c.label}</td><td>{String(c.expected)}</td><td>{String(c.actual)}</td><td style={{ color: c.pass ? "#2a6b46" : "#b21010", fontWeight: 700 }}>{c.pass ? "✓" : "✗"}</td></tr>)}</tbody></table>
        {check.warnings?.length ? <p className="small muted">Notes: {check.warnings.slice(0, 6).join(" · ")}</p> : null}</div> : null}
      {S ? <div className="notice" style={{ marginTop: 14 }}><b>Imported.</b> Readings: {S.readings.added.toLocaleString("en-IN")} added, {S.readings.unchanged.toLocaleString("en-IN")} unchanged, {S.readings.replaced} identity details updated (old values kept){S.readings.conflicts ? <>, <b style={{ color: "#b21010" }}>{S.readings.conflicts} conflicts to review</b></> : null}. Grants: {S.grants.added} added, {S.grants.unchanged} unchanged{S.grants.conflicts ? <>, <b style={{ color: "#b21010" }}>{S.grants.conflicts} conflicts</b></> : null}. {S.organisations.added ? `${S.organisations.added} new organisations. ` : ""}{(S.readings.conflicts || S.grants.conflicts) ? <a href="/settings/conflicts">Review conflicts ›</a> : null}</div> : null}
    </section>
    <section className="panel">
      <h2>import history</h2>
      <table><thead><tr><th>When</th><th>File</th><th>By</th><th>Added</th><th>Unchanged</th><th>Conflicts</th><th></th></tr></thead>
        <tbody>{history.map(h => <tr key={h.id} style={h.undone_at ? { color: "#8b9192", textDecoration: "line-through" } : undefined}><td>{fmt(h.imported_at)}</td><td>{h.file_name}</td><td>{h.imported_by || "—"}</td>
          <td>{((h.summary?.readings?.added || 0) + (h.summary?.grants?.added || 0)).toLocaleString("en-IN")}</td><td>{((h.summary?.readings?.unchanged || 0) + (h.summary?.grants?.unchanged || 0)).toLocaleString("en-IN")}</td><td>{(h.summary?.readings?.conflicts || 0) + (h.summary?.grants?.conflicts || 0)}</td>
          <td>{h.undone_at ? <span className="small" style={{ textDecoration: "none" }}>undone {fmt(h.undone_at)}</span> : <button className="btn" onClick={() => undo(h.id, h.file_name)}>Undo</button>}</td></tr>)}
          {!history.length ? <tr><td colSpan={7} className="muted">No imports yet.</td></tr> : null}</tbody></table>
    </section>
  </div>;
}
