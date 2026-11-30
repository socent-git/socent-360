"use client";
import { useEffect, useState } from "react";
const ROLES: [string, string][] = [["admin", "Admin"], ["program_team", "Program Team"], ["nudge_user", "Other Nudge user"], ["delta_user", "the^delta user"], ["pending", "Waiting for access"]];
export function UsersClient() {
  const [rows, setRows] = useState<any[]>([]); const [msg, setMsg] = useState("");
  const load = async () => setRows(await (await fetch("/api/users")).json());
  useEffect(() => { load(); }, []);
  const change = async (id: string, role: string) => {
    const r = await fetch("/api/users", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, role }) });
    setMsg(r.ok ? "Role changed." : (await r.json()).error); load();
  };
  const pending = rows.filter(r => r.role === "pending").length;
  return <section className="panel">
    {pending ? <div className="notice"><b>{pending} waiting for access.</b> Choose a role for them below.</div> : null}
    <p className="small muted">People sign in with Google; they see nothing until you choose a role. Other Nudge users and the^delta users see portfolio totals, with organisation names but no organisation-level values, contacts or finances.</p>
    <div className="tw"><table><thead><tr><th>Person</th><th>Email</th><th>Role</th><th>Last opened</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}><td><b>{r.name}</b></td><td className="small">{r.email}</td><td><select aria-label={"Role for " + r.name} value={r.role} onChange={e => change(r.id, e.target.value)}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td><td className="small">{r.last_seen ? new Date(r.last_seen).toLocaleString("en-GB") : "never"}</td></tr>)}</tbody></table></div>
    {msg ? <p className="small">{msg}</p> : null}
  </section>;
}
