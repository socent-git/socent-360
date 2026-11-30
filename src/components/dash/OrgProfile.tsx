"use client";
import { useEffect, useState } from "react";
import { Info, IndiaMap, RED, DARK, SECTOR_COL, lakh, n0, rnd } from "./ui";
import MAP from "@/data/india-map.json";

const crS = (inr: number | null | undefined) => (inr == null ? "—" : inr >= 1e7 ? `₹${rnd(inr / 1e7, 2).toFixed(2)} Cr` : `₹${String(rnd(inr / 1e5, inr >= 1e6 ? 1 : 2))} L`);
const crv = (v: number | null | undefined) => (v == null ? "—" : `₹${rnd(v, v < 10 ? 2 : 1).toLocaleString("en-IN", { maximumFractionDigits: v < 10 ? 2 : 1 })} Cr`);
const initials = (s: string) => s.replace(/^Dr\s+/, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const T = (definition: string, source: string, period: string, coverage: string) => ({ definition, source, period, coverage });

export function OrgProfile({ id, staff }: { id: string; staff: boolean }) {
  const [p, setP] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [more, setMore] = useState(false);
  useEffect(() => { fetch(`/api/dashboard/organisations/${id}`).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || "Couldn't load this organisation."); setP(j); }).catch(e => setErr(e.message)); }, [id]);
  if (err) return <div className="dash"><div className="errbox">{err} <a href="/organisations">Back to organisations</a></div></div>;
  if (!p) return <div className="dash"><div className="loading">Loading…</div></div>;
  const col = SECTOR_COL[p.sector] || RED; const h = p.headline || {};
  const statusTag = p.status === "closed" ? <span className="bad">● Shut down</span> : p.status === "operating" ? <span className="ok">● Operating · reported July 2026</span> : p.status === "nodata" ? <span>● Operating · no 2026 data</span> : <span>Status not recorded</span>;
  const work = Object.fromEntries((p.states || []).map((s: any) => [s.code, 1]));
  return <div className="dash">
    <div className="band tight" style={{ padding: "16px 28px 96px" }}>
      <div className="crumb"><a href="/organisations">Organisations</a> › <b>{p.name}</b> · {p.code}</div>
      <div className="ph"><div><h1>{p.name}</h1><div className="sub">{[p.legal, p.aliases?.length ? `also known as ${p.aliases.filter((a: string) => !/\(/.test(a)).join(" and ")}` : null].filter(Boolean).join(" · ")}</div>
        <div className="tags"><span style={{ background: col, borderColor: col, color: "#fff" }}>■ {p.sectorName}</span>{statusTag}{p.womenLed ? <span>Women-led</span> : null}{p.page ? <span>Catalysts for Change, {p.page.replace(/^Page/i, "p.").replace(/\s*\(.*\)/, "")}</span> : null}
          {staff ? <span>Profile {Math.round((p.completeness.have / p.completeness.total) * 100)}% complete</span> : null}{p.statusReview?.length ? <span title="Listed twice in the book with different statuses">Status under review</span> : null}</div></div>
        <div className="facts"><div><span>Founded</span>{p.yearFounded ? <b>{p.yearFounded}</b> : <b className="no">not recorded</b>}</div><div><span>Incorporated</span>{p.yearIncorporated ? <b>{p.yearIncorporated}</b> : <b className="no">not recorded</b>}</div>
          <div><span>Headquarters</span>{p.hq ? <b>{p.hq}</b> : <b className="no">not recorded</b>}</div><div><span>Works in</span>{p.pan ? <b>Pan India</b> : p.states.length ? <b>{p.states.map((s: any) => s.name).join(", ")}</b> : <b className="no">not recorded</b>}</div>
          <div><span>Website</span>{p.website ? <a href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">{p.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗</a> : <b className="no">not recorded</b>}</div>
          <div><span>Org LinkedIn</span>{p.orgLinkedin ? <a href={p.orgLinkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a> : <b className="no">not recorded</b>}</div></div></div>
    </div>

    {staff ? <div className="ribbon seven">
      <div className="t" style={{ background: "linear-gradient(140deg,#c21515,#8e0a0a)", color: "#fff" }}><Info light tip={T("Grant money the^delta paid to this organisation, across every grant.", "Grant tracker", "All grants to date", `${h.grants} grants`)} /><div className="k" style={{ color: "rgba(255,255,255,.8)" }}>capital disbursed</div><div className="v" style={{ fontSize: 27 }}>{crS(h.disbursed)}</div><div className="s" style={{ color: "rgba(255,255,255,.9)" }}>{h.grants} grant{h.grants === 1 ? "" : "s"}</div></div>
      <div className="t"><Info tip={T("Combined income and grants raised in the latest financial year, as reported. The change compares with the previous income reading.", "Catalysts for Change submission; Key Metrics (April 2025)", h.raisedPeriod || "FY 2025-26", "This organisation")} /><div className="k">latest funds raised</div><div className="v" style={{ fontSize: 27 }}>{crv(h.raised)}{h.raisedChange != null ? <span className={`ch ${h.raisedChange >= 0 ? "up" : "dn"}`}>{h.raisedChange >= 0 ? "▲" : "▼"} {Math.round(Math.abs(h.raisedChange) * 100)}%</span> : null}</div><div className="s">{h.raised != null ? `FY 2025-26${h.raisedPrev != null ? ` · vs ${crv(h.raisedPrev)} (Apr 2025)` : ""}` : "not reported"}</div></div>
      <div className="t"><Info tip={T("People reached by its programmes, life to date, as it reported.", "Catalysts for Change submission", "Life to date, July 2026", "This organisation")} /><div className="k">people reached</div><div className="v" style={{ fontSize: 27 }}>{lakh(h.reached)}</div><div className="s">life to date, July 2026</div></div>
      <div className="t"><Info tip={T("Full-time employees, excluding volunteers.", "Catalysts for Change submission", "31 May 2026", "This organisation")} /><div className="k">full-time employees</div><div className="v" style={{ fontSize: 27 }}>{n0(h.ft)}</div><div className="s">31 May 2026</div></div>
      <div className="t"><Info tip={T("Part-time employees, kept separate from full-time.", "Catalysts for Change submission", "31 May 2026", "This organisation")} /><div className="k">part-time employees</div><div className="v sl" style={{ fontSize: 27 }}>{n0(h.pt)}</div><div className="s">31 May 2026</div></div>
      <div className="t"><Info tip={T("Average of Product, Execution and Capital readiness after the programme, out of 5. In brackets: change since the assessment before the programme.", "Readiness Matrix", p.readinessPeriod || "—", p.readiness.length ? "This organisation" : "Not assessed yet")} /><div className="k">readiness</div><div className="v" style={{ fontSize: 27 }}>{h.readiness != null ? h.readiness.toFixed(2) : "—"}{h.readinessChange != null ? <span className={`ch ${h.readinessChange >= 0 ? "up" : "dn"}`}>{h.readinessChange >= 0 ? "▲ +" : "▼ "}{h.readinessChange.toFixed(2)}</span> : null}</div><div className="s">{h.readiness != null ? "average of 3 dimensions, out of 5" : "not assessed yet"}</div></div>
      <div className="t"><Info tip={T("Funds raised in the year after Incubator graduation ÷ Incubator grant.", "Catalysts for Change raw data › Grant multiplier", "One year after graduation", "Incubator organisations")} /><div className="k">incubator multiplier</div><div className="v r" style={{ fontSize: 27 }}>{h.multiplier != null ? `${h.multiplier.toFixed(1)}x` : "—"}</div><div className="s">{h.multiplier != null ? "portfolio average 10.1x" : "not measured"}</div></div>
    </div> : <div style={{ height: 1, marginTop: -80 }} />}

    <div className="grid dense">
      <div className="c clip" style={{ gridColumn: "1/6", gridRow: "span 4" }}><Info tip={T("What the organisation does, in its own words, with its mission and identity details.", "Catalysts for Change submission; organisation directory", "July 2026", "This organisation")} /><h3>about</h3>
        <div style={{ fontSize: 12.5, lineHeight: 1.5, margin: "4px 0 8px" }}>{p.about.description || <span className="empty-note">No description recorded.</span>}</div>
        <div className="kv">{p.about.mission ? <><span>Mission</span><b style={{ fontWeight: 600 }}>{p.about.mission}</b></> : null}{p.about.vision ? <><span>Vision</span><b style={{ fontWeight: 600 }}>{p.about.vision}</b></> : null}
          <span>Who it serves</span><b>{p.about.serves || <span className="empty-note">not recorded</span>}</b><span>Legal name</span><b>{p.legal || "—"} · {p.code}</b>{p.aliases?.length ? <><span>Also known as</span><b>{p.aliases.join(" · ")}</b></> : null}
          <span>Programmes</span><b>{p.about.programmes.join(" · ") || "—"}</b></div></div>
      <div className="c" style={{ gridColumn: "6/10", gridRow: "span 4" }}><Info tip={T("Founders with education and LinkedIn where recorded, and contact details.", p.founders.contactSource ? `Contact list (${p.founders.contactSource}); Catalysts for Change` : "Organisation directory", "As recorded", `${p.founders.cards.length} founder${p.founders.cards.length === 1 ? "" : "s"} recorded`)} /><h3>founders &amp; contact</h3>
        <div className="fr" style={{ marginTop: 8, gridTemplateColumns: p.founders.cards.length > 2 ? "1fr 1fr 1fr" : "1fr 1fr" }}>{p.founders.cards.map((fc: any) => <div className="fc" key={fc.name}><div className="av2" style={{ background: col }}>{initials(fc.name)}</div><div><b>{fc.name}</b><span>{fc.role}</span>{fc.education ? <span>{fc.education}</span> : <span className="empty-note">education not recorded</span>}
          {fc.linkedin ? <a href={fc.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a> : <span className="empty-note">LinkedIn not recorded</span>}{fc.awards.length ? <span>{fc.awards.length} award{fc.awards.length === 1 ? "" : "s"} incl. {fc.awards.slice(0, 3).map((a: any) => a.award).join(", ")}</span> : null}</div></div>)}
          {!p.founders.cards.length ? <div className="empty-note">No founders recorded.</div> : null}</div>
        {staff ? <div className="ct"><span>Email</span><b>{p.founders.emails.length ? p.founders.emails.map((e: string, i: number) => <span key={e} style={{ display: "inline", color: "inherit", fontSize: 12 }}>{i ? " · " : ""}<a href={`mailto:${e}`} style={{ color: "inherit" }}>{e}</a></span>) : <span className="empty-note">not recorded</span>}</b>
          <span>Phone</span><b>{p.founders.phones.length ? p.founders.phones.join(" · ") : <span className="empty-note">not recorded</span>}</b>
          <span>Founders</span><b>{p.founders.total != null ? `${p.founders.total} (${p.founders.women} wom${p.founders.women === 1 ? "an" : "en"}${p.founders.trans ? `, ${p.founders.trans} trans` : ", 0 trans"})` : "—"}</b>
          <span>Contact source</span><b>{p.founders.contactSource || "—"}</b></div> : <div className="note">Contact details are visible to Admin and Program Team.</div>}</div>
      <div className="c" style={{ gridColumn: "10/13", gridRow: "span 4" }}><Info tip={T("States where it runs programmes, as reported. Head office outlined, and never counted as a place it works.", "Catalysts for Change interactive map; directory › Headquarters", "June 2026", p.pan ? "Works across India" : `${p.states.length} states`)} /><h3>where it works</h3>
        <div className="lede" style={{ marginBottom: 2 }}><b style={{ color: col }}>■</b> {p.pan ? "Pan India" : `${p.states.length} state${p.states.length === 1 ? "" : "s"}`}{p.hqState ? ` · outlined: HQ (${p.hq})` : ""}</div>
        <IndiaMap counts={p.pan ? {} : work} fills={p.pan ? Object.fromEntries(Object.keys((MAP as any).paths).map(c => [c, col])) : Object.fromEntries(Object.keys(work).map(c => [c, col]))} outline={p.hqState} height={300} /></div>

      {staff ? <><div className="c" style={{ gridColumn: "1/5", gridRow: "span 3" }}><Info tip={T("Readiness before and after the programme on three dimensions, out of 5. Change in brackets.", "Readiness Matrix", p.readinessPeriod || "—", p.readiness.length ? "This organisation" : "Not assessed yet")} /><h3>readiness matrix</h3><div className="lede">Before → after the programme, out of 5 · change in brackets</div>
        {p.readiness.length ? p.readiness.map((r: any) => <div className="rd" key={r.dim}><div className="rl"><b>{r.dim}</b><span>{r.before ?? "—"} → <b>{r.after ?? "—"}</b> {r.before != null && r.after != null ? <em className={r.after < r.before ? "dn" : ""}>({r.after >= r.before ? "+" : ""}{(r.after - r.before).toFixed(2)})</em> : null}</span></div>
          <div className="rt"><div className="ra" style={{ width: `${((Math.min(r.before ?? 0, r.after ?? 0)) / 5) * 100}%` }} /><div className="rb" style={{ left: `${((r.before ?? 0) / 5) * 100}%`, width: `${Math.max(0, ((r.after ?? 0) - (r.before ?? 0)) / 5) * 100}%` }} />{[1, 2, 3, 4].map(k => <i key={k} style={{ left: `${k * 20}%` }} />)}</div></div>)
          : <div className="empty-note" style={{ marginTop: 10 }}>Not assessed yet. Scores appear here once the Readiness Matrix is completed for this organisation.</div>}
        {p.readiness.length ? <div style={{ display: "flex", gap: 14, fontSize: 11, color: "#8b9192", marginTop: 6 }}><span><i style={{ display: "inline-block", width: 10, height: 10, background: "#c4cbcb" }} /> before</span><span><i style={{ display: "inline-block", width: 10, height: 10, background: RED }} /> gain</span><span style={{ marginLeft: "auto" }}>{p.readinessPeriod}</span></div> : null}</div>
      <div className="c" style={{ gridColumn: "5/10", gridRow: "span 3" }}><Info tip={T("Funds raised by the organisation at each reading, as recorded: around each programme, the April 2025 Key Metrics, and the July 2026 submission.", "Programme records; Key Metrics; Catalysts for Change", "As stated on each point", `${p.funding.length} readings`)} /><h3>how funding has grown</h3><div className="lede">Funds raised at each reading, as recorded</div>
        <FundChart pts={p.funding} />
        {p.funding.length > 1 ? <div className="warn">{(() => { const a = p.funding[0], b = p.funding.reduce((m: any, x: any) => (x.value > m.value ? x : m), p.funding[0]); return a.value && b.value > a.value ? `Up ${Math.round(b.value / a.value)}x from ${crv(a.value)} (${a.sub}) to ${crv(b.value)} (${b.sub}). ` : ""; })()}Sources define these figures differently, so the line is dashed.</div> : <div className="empty-note">One reading so far.</div>}</div>
      <div className="c" style={{ gridColumn: "10/13", gridRow: "span 3" }}><Info tip={T("Full-time and part-time employees at each reading, as reported. Each update adds a point.", "Catalysts for Change submissions", "As stated on each reading", `${p.team.length} reading${p.team.length === 1 ? "" : "s"}`)} /><h3>team size over time</h3><div className="lede">Full-time and part-time, at each reading</div>
        <TeamChart team={p.team} />{p.team.length < 2 ? <div className="warn">{p.team.length ? "First recorded headcount. Growth appears after the next update." : "No headcount recorded yet."}</div> : null}</div>

      <div className="c" style={{ gridColumn: "1/8", gridRow: "span 3" }}><Info tip={T("Every grant from the^delta, stage by stage.", "Grant tracker", "All grants to date", `${p.grants.length} grants`)} /><h3>the^delta funding history</h3><div className="lede">Every grant from the^delta, stage by stage · {crS(h.disbursed)} across {p.grants.length} grant{p.grants.length === 1 ? "" : "s"}</div>
        <div className="js2" style={{ margin: "2px 0 8px" }}>{p.stages.map((s: any) => <div key={s.label}><i className={s.funded ? "" : "off"} /><b>{s.label}</b>{s.funded ? <em>{crS(s.amount)}</em> : null}<span>{s.funded ? [s.cohort, s.donors.join(", "), s.note].filter(Boolean).join(" · ") : "not part of journey"}</span></div>)}</div>
        <table className="gt"><thead><tr><th>PERIOD</th><th>PROGRAMME / STREAM</th><th>STAGE</th><th>DONOR</th><th className="r">DISBURSED</th></tr></thead>
          <tbody>{p.grants.map((g: any, i: number) => <tr key={i}><td>{g.period || <span className="empty-note">not recorded</span>}</td><td><b>{g.stream}</b></td><td>{g.stage}</td><td>{g.donor || <span className="empty-note">not specified</span>}</td><td className="r"><b>{crS(g.amount)}</b></td></tr>)}
            {!p.grants.length ? <tr><td colSpan={5} className="empty-note">No grants recorded.</td></tr> : null}</tbody>
          {p.grants.length ? <tfoot><tr><td colSpan={4}>Total · {p.grants.length} grant{p.grants.length === 1 ? "" : "s"}</td><td className="r">{crS(h.disbursed)}</td></tr></tfoot> : null}</table></div>
      <div className="c clip" style={{ gridColumn: "8/13", gridRow: "span 3" }}><Info tip={T("Awards and recognitions received by the organisation or its founders.", "Catalysts for Change awards tally", "To June 2026", `${p.awards.length} awards`)} /><h3>recognition</h3>
        {p.awards.length ? <ul className="aw2" style={{ marginTop: 6, flex: 1, minHeight: 0 }}>{p.awards.map((a: any, i: number) => <li key={i}><b>{/^\d{4}/.test(a.year || "") ? a.year.slice(0, 7) : "—"}</b><div>{a.award}<span>{a.who || "organisation"}</span></div></li>)}</ul> : <div className="empty-note" style={{ marginTop: 10 }}>No awards recorded.</div>}</div>

      <div className="c" style={{ gridColumn: "1/13", gridRow: "span 4" }}><Info tip={T("Every impact measure the organisation has reported, at each reading. A change appears only when the same measure is reported again; similar-looking measures wait for an Admin to confirm them as the same.", "Key Metrics (April 2025); Catalysts for Change submission (July 2026)", "Life to date, except extra income (FY 2025-26)", `${p.impact.periods.length} reading${p.impact.periods.length === 1 ? "" : "s"}`)} />
        <h3>how impact has grown</h3><div className="lede">Each measure at each reading, as reported · growth only when the same measure repeats</div>
        {p.impact.rows.length ? <table className="ia"><thead><tr><th style={{ width: "38%" }}>MEASURE</th>{p.impact.periods.map((x: string) => <th key={x} style={{ width: "18%" }}>{x.toUpperCase()}</th>)}<th>CHANGE</th></tr></thead>
          <tbody>{p.impact.rows.slice(0, more ? 99 : 8).map((r: any, i: number) => <tr key={i}><td><b>{r.measure}</b></td>{p.impact.periods.map((x: string, k: number) => <td key={x} className={k === p.impact.periods.length - 1 ? "v2" : ""}>{r.values[x] ?? <span style={{ color: "#b4babb", fontWeight: 400 }}>not reported</span>}</td>)}
            <td className={`n${r.flag === "possible" ? " warn" : ""}${r.flag === "same" ? " up" : ""}`}>{r.change}</td></tr>)}</tbody></table> : <div className="empty-note">No impact measures reported yet.</div>}
        {p.impact.rows.length > 8 ? <button className="note" style={{ background: "none", border: 0, color: RED, fontWeight: 800, padding: 0, textAlign: "left" }} onClick={() => setMore(!more)}>{more ? "Show fewer" : `Show all ${p.impact.rows.length} measures`}</button> : null}</div>

      <div className="c" style={{ gridColumn: "1/13", gridRow: "span 1", flexDirection: "row", alignItems: "center", gap: 22 }}><Info tip={T("How complete this profile is, the sources behind it, and what is not yet recorded.", "All register sources", "As of the latest import", `${p.completeness.have} of ${p.completeness.total} items`)} />
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flex: "none" }}><h3 style={{ padding: 0 }}>data &amp; sources</h3><b style={{ fontSize: 22, fontWeight: 800 }}>{Math.round((p.completeness.have / p.completeness.total) * 100)}%</b><span style={{ fontSize: 11.5, color: "#4e5557" }}>complete</span></div>
        <div style={{ fontSize: 11.5, color: "#4e5557", flex: "none", maxWidth: 340, lineHeight: 1.35 }}>{p.sources.slice(0, 6).join(" · ")}</div>
        <div className="chips miss" style={{ flex: 1, paddingRight: 24 }}><span style={{ background: "none", border: 0, color: "#8b9192", fontWeight: 800, paddingLeft: 0 }}>NOT YET RECORDED:</span>{p.completeness.missing.slice(0, more ? 99 : 8).map((m: string) => <span key={m}>{m}</span>)}{p.completeness.missing.length > 8 && !more ? <span style={{ borderStyle: "solid", fontWeight: 800, cursor: "pointer" }} onClick={() => setMore(true)}>+{p.completeness.missing.length - 8} more ›</span> : null}</div></div>
      </> : null}
    </div>
  </div>;
}

function FundChart({ pts }: { pts: { label: string; sub: string; value: number }[] }) {
  if (!pts.length) return <div className="empty-note">No funds-raised readings recorded.</div>;
  const W = 520, Y0 = 160; const mx = Math.max(1, ...pts.map(p => p.value)) * 1.15; const step = mx > 50 ? 20 : mx > 20 ? 10 : mx > 8 ? 5 : 2;
  const xs = pts.map((_, k) => 34 + (pts.length === 1 ? (W - 68) / 2 : (k * (W - 68)) / (pts.length - 1))); const ys = pts.map(p => Y0 - (p.value / mx) * 135);
  const grid = Array.from({ length: Math.floor(mx / step) + 1 }, (_, i) => i * step);
  return <svg viewBox={`0 0 ${W} 200`} style={{ width: "100%", height: 200 }}>
    {grid.map(v => <g key={v}><line x1={34} x2={W - 8} y1={Y0 - (v / mx) * 135} y2={Y0 - (v / mx) * 135} stroke="#eef0f0" /><text x={29} y={Y0 - (v / mx) * 135 + 4} className="ax2" textAnchor="end">₹{v}</text></g>)}
    <polyline points={xs.map((x, i) => `${x},${ys[i]}`).join(" ")} fill="none" stroke={RED} strokeWidth="2.5" strokeDasharray="6 4" />
    {pts.map((p, i) => <g key={i}><circle cx={xs[i]} cy={ys[i]} r={5.5} fill={RED}><title>{`${p.label} · ${p.sub}: ₹${p.value} Cr`}</title></circle><text x={xs[i]} y={ys[i] - 10} className="pv2" textAnchor="middle">₹{Number(p.value.toFixed(2))} Cr</text>
      <text x={xs[i]} y={Y0 + 15} className="ax2" textAnchor="middle">{p.label.length > 18 ? p.label.slice(0, 18) + "…" : p.label}</text><text x={xs[i]} y={Y0 + 27} className="ax3" textAnchor="middle">{p.sub}</text></g>)}</svg>;
}
function TeamChart({ team }: { team: { period: string; ft: number | null; pt: number | null }[] }) {
  const W = 300, base = 140; const mx = Math.max(10, ...team.flatMap(t => [t.ft || 0, t.pt || 0])) * 1.1;
  const slots = [...team.map(t => ({ ...t, ghost: false })), { period: "next update", ft: null, pt: null, ghost: true }].slice(-4);
  const gap = (W - 40) / slots.length;
  return <svg viewBox={`0 0 ${W} 176`} style={{ width: "100%", height: 175 }}><line x1={10} x2={W - 10} y1={base} y2={base} stroke="#c4cbcb" />
    {slots.map((s, i) => { const x = 30 + i * gap; const fh = ((s.ft || 0) / mx) * 110, ph = ((s.pt || 0) / mx) * 110;
      return <g key={i}>{s.ghost ? <><rect x={x} y={base - 70} width={22} height={70} fill="none" stroke="#c4cbcb" strokeDasharray="4 3" /><rect x={x + 26} y={base - 70} width={22} height={70} fill="none" stroke="#c4cbcb" strokeDasharray="4 3" /><text x={x + 24} y={base - 78} className="ax3" textAnchor="middle">due</text></>
        : <><rect x={x} y={base - fh} width={22} height={fh} fill={DARK} /><text x={x + 11} y={base - fh - 5} className="pv3" textAnchor="middle">{s.ft ?? "—"}</text><rect x={x + 26} y={base - ph} width={22} height={ph} fill="#939a9b" /><text x={x + 37} y={base - ph - 5} className="pv3" textAnchor="middle">{s.pt ?? "—"}</text></>}
        <text x={x + 24} y={base + 16} className="ax2" textAnchor="middle">{s.period}</text></g>; })}
    <rect x={10} y={162} width={9} height={9} fill={DARK} /><text x={23} y={170} className="ax2">full-time</text><rect x={90} y={162} width={9} height={9} fill="#939a9b" /><text x={103} y={170} className="ax2">part-time</text></svg>;
}
