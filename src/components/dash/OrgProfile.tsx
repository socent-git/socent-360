"use client";
import { useEffect, useState } from "react";
import { IndiaMap, RED, DARK, SECTOR_COL, lakh, n0, rnd, plural, usd, usdCr, PageHead, PrintFoot, Hero, St, Panel, Card } from "./ui";
import MAP from "@/data/india-map.json";

/* one unit, two decimals (₹ crore), as agreed in the 3 Dec 2026 feedback */
const crS = (inr: number | null | undefined) => (inr == null ? "—" : `₹${rnd(inr / 1e7, 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`);
const crv = (v: number | null | undefined) => (v == null ? "—" : `₹${rnd(v, 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`);
const FIELD: Record<string, string> = { headquarters: "headquarters", website: "website", founders: "founders", legal_name: "legal name", display_name: "name", founder_gender: "gender of founders", year_founded: "year founded", cohort: "cohort", duplicate: "duplicate record", profile: "whole profile", listing: "listing", donor: "donor", year_incorporated: "year incorporated" };
const TYPE: Record<string, string> = { two_sheets: "two sheets disagree", wrong_link: "wrong link", blank: "blank or missing", name: "name differs", call: "needs a decision", document: "document conflict" };
const initials = (s: string) => s.replace(/^Dr\s+/, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
/* a grant period written as an Excel day number (44609) is shown as a date (Feb 2022) */
const fmtPeriod = (x: string) => /^\d{5}$/.test(String(x).trim()) ? (() => { const d = new Date(Date.UTC(1899, 11, 30) + Number(x) * 864e5); return d.toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }); })() : x;
const T = (definition: string, source: string, period: string, coverage: string) => ({ definition, source, period, coverage });

export function OrgProfile({ id, staff }: { id: string; staff: boolean }) {
  const [p, setP] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [more, setMore] = useState(false);
  useEffect(() => { fetch(`/api/dashboard/organisations/${id}`).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error || "Couldn't load this organisation."); setP(j); }).catch(e => setErr(e.message)); }, [id]);
  if (err) return <div className="dash"><div className="errbox">{err} <a href="/organisations">Back to organisations</a></div></div>;
  if (!p) return <div className="dash"><div className="loading">Loading…</div></div>;
  const col = SECTOR_COL[p.sector] || RED; const h = p.headline || {};
  const status = p.status === "closed" ? "shut down" : p.status === "operating" ? "operating · reported July 2026" : p.status === "nodata" ? "operating · no 2026 data" : "status not recorded";
  const work = Object.fromEntries((p.states || []).map((s: any) => [s.code, 1]));
  const pctDone = Math.round((p.completeness.have / Math.max(1, p.completeness.total)) * 100);
  const stagesFunded = p.stages.filter((s: any) => s.funded);
  const chip = (x: React.ReactNode, cls = "chip") => <span className={cls}>{x}</span>;
  const chk = (_field: string) => null;
  const open = (p.issues || []).filter((i: any) => i.pending), decided = (p.issues || []).filter((i: any) => !i.pending);
  return <div className="dash">
    <PageHead title={p.name} titleNode={<span className="nc">{p.name}</span>} sub={[p.legal, p.aliases?.length ? `also known as ${p.aliases.filter((a: string) => !/\(/.test(a)).join(", ")}` : null].filter(Boolean).join(" · ")}
      at={null} crumb={<><a href="/organisations">organisations</a> › <b>{p.name}</b> · {p.code}</>}>
      <div className="ctl">{chip(<>{p.sectorName}</>, "chip on")}{p.also?.length ? <span className="chip" title={`also works in: ${p.also.map((x: any) => x.name).join(", ")}`}>also works in {plural(p.also.length, "other sector")}</span> : null}{chip(status)}{p.womenLed ? chip("women-led") : null}{p.yearFounded ? chip(<>founded {p.yearFounded}{chk("year_founded")}</>) : null}{p.hq ? chip(<>HQ {p.hq}{chk("headquarters")}</>) : null}
        {p.pan ? chip("works across India") : p.states.length ? chip(`works in ${p.states.map((s: any) => s.name).join(", ")}`) : null}
        {p.website ? <a className="chip" href={/^https?:/.test(p.website) ? p.website : `https://${p.website}`} target="_blank" rel="noreferrer">{p.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗{chk("website")}</a> : chip(<>website not recorded{chk("website")}</>)}
        {p.page ? chip(`Catalysts for Change, ${p.page.replace(/^Page/i, "p.").replace(/\s*\(.*\)/, "")}`) : null}</div>
    </PageHead>

    {staff ? <Panel hero={<Hero tip={T("Grant money the^delta paid to this organisation, by stage.", "Grant tracker", "All grants to date", `${h.grants} grants`)} k="capital disbursed" v={crS(h.disbursed)} s={`${usd(h.disbursed)} · ${plural(h.grants || 0, "grant")} from the^delta`}
        rows={p.grants.map((g: any) => ({ label: `${g.stream}${g.stage && g.stage !== "Funding stream" && g.stage !== "Grant" ? ` · ${g.stage.toLowerCase()}` : ""}`, value: g.amount, text: crS(g.amount) })).sort((a: any, b: any) => b.value - a.value).slice(0, 6)}
        ft={[{ b: String(h.grants || 0), t: "grants" }, { b: String(stagesFunded.length), t: "stages" }, { b: p.grants[0]?.donor ? [...new Set(p.grants.map((g: any) => g.donor).filter(Boolean))].length + "" : "—", t: "donors" }]} />}>
      <St tip={T("Combined income and grants raised in the latest financial year, as reported; change against the previous income reading.", "Catalysts for Change; Key Metrics (April 2025)", "FY 2025-26", "This organisation")} k="latest funds raised" v={crv(h.raised)} grey={h.raised == null}
        s={h.raised != null ? <>{usdCr(h.raised)} · FY 2025-26{h.raisedChange != null ? <> · <span className={h.raisedChange < -0.005 ? "rd" : ""}>{Math.abs(h.raisedChange) < 0.005 ? "no change" : `${h.raisedChange > 0 ? "▲" : "▼"} ${Math.round(Math.abs(h.raisedChange) * 100)}%`}</span> vs {crv(h.raisedPrev)}</> : null}</> : "not reported"} />
      <St tip={T("People reached by its programmes, life to date, as reported.", "Catalysts for Change", "Life to date, July 2026", "This organisation")} k="people reached" v={lakh(h.reached)} grey={h.reached == null} s={h.reached != null ? "life to date, July 2026" : "not reported"} />
      <St tip={T("Full-time employees, excluding volunteers.", "Catalysts for Change", "31 May 2026", "This organisation")} k="full-time employees" v={n0(h.ft)} grey={h.ft == null} s="31 May 2026" />
      <St tip={T("Part-time employees, kept separate from full-time.", "Catalysts for Change", "31 May 2026", "This organisation")} k="part-time employees" v={n0(h.pt)} grey={h.pt == null} s="31 May 2026" />
      <St tip={T("Average of Product, Execution and Capital readiness after the programme, out of 5.", "Readiness Matrix", p.readinessPeriod || "—", p.readiness.length ? "This organisation" : "Not assessed yet")} k="readiness" v={h.readiness != null ? h.readiness.toFixed(2) : "—"} grey={h.readiness == null}
        s={h.readiness != null ? <>out of 5{h.readinessChange != null ? <> · <b>{h.readinessChange >= 0 ? "▲ +" : "▼ "}{h.readinessChange.toFixed(2)}</b> since start</> : null}</> : "not assessed yet"} />
      <St tip={T("Funds raised in the year after Incubator graduation ÷ Incubator grant.", "Catalysts for Change raw data › Grant multiplier", "One year after graduation", "Incubator organisations")} k="incubator grant multiplier" v={h.multiplier != null ? `${h.multiplier.toFixed(2)}x` : "—"} red={h.multiplier != null} grey={h.multiplier == null} s={h.multiplier != null ? "portfolio average 10.15x" : "not measured"} />
      <St tip={T("Extra income earned by the people it serves, as reported.", "Catalysts for Change", "FY 2025-26", "This organisation")} k="income enabled · FY26" v={p.incomeEnabled != null ? crv(p.incomeEnabled) : "—"} grey={p.incomeEnabled == null} s={p.incomeEnabled != null ? `for ${lakh(p.incomePeople)} people` : "not reported"} />
      <St tip={T("Government funds the organisation helped unlock, as used in the book.", "Catalysts for Change › Government funds unlocked", "Life to date", "This organisation")} k="government funds unlocked" v={p.publicFunds != null ? crv(p.publicFunds) : "—"} grey={p.publicFunds == null} s={p.publicFunds != null ? "as used in the book" : "not reported"} />
      <St tip={T("Awards and recognitions received by the organisation or its founders.", "Catalysts for Change awards tally", "To June 2026", `${p.awards.length} awards`)} k="awards" v={String(p.awards.length)} s={p.awards.length ? `${p.awards[0].year?.slice(0, 4) || ""}${p.awards.length > 1 ? ` – ${p.awards[p.awards.length - 1].year?.slice(0, 4) || ""}` : ""}` : "none recorded"} />
      <St tip={T("How much of this profile is filled in.", "All register sources", "Latest import", `${p.completeness.have} of ${p.completeness.total} items`)} k="profile complete" v={`${pctDone}%`} s={`${p.completeness.have} of ${p.completeness.total} items`} />
    </Panel> : <div style={{ height: 1, marginTop: -56 }} />}

    <div className="sec">
      <Card span={5} title="about" lede="what it does, in its own words" tip={T("What the organisation does, with its mission and identity details.", "Catalysts for Change; organisation directory", "July 2026", "This organisation")}>
        <div style={{ fontSize: 13, lineHeight: 1.55, marginBottom: 12 }}>{p.about.description || <span className="empty-note">No description recorded.</span>}</div>
        <div className="kv">{p.about.mission ? <><span>mission</span><b className="clamp3" title={p.about.mission}>{p.about.mission}</b></> : null}{p.about.vision ? <><span>vision</span><b>{p.about.vision}</b></> : null}
          <span>who it serves</span><b>{p.groups?.length ? <span className="gchips">{p.groups.map((g: any) => <span key={g.id} title={`${g.source}: “${g.evidence}”`}>{g.label}</span>)}</span> : <span className="empty-note">not named in the books</span>}{p.about.serves ? <span className="muted" style={{ display: "block", fontWeight: 400, marginTop: 4 }}>reported category: {p.about.serves}</span> : null}</b><span>legal name</span><b>{p.legal || "—"} · {p.code}</b>
          {p.aliases?.length ? <><span>also known as</span><b>{p.aliases.join(" · ")}</b></> : null}<span>incorporated</span><b>{p.yearIncorporated || <span className="empty-note">not recorded</span>}</b><span>programmes</span><b>{p.about.programmes.join(" · ") || "—"}</b>
          {p.funders?.length ? <><span>funders</span><b>{p.funders.join(" · ")}</b></> : null}<span>sector</span><b>{p.sectorName}{p.also?.length ? <span className="muted" style={{ display: "block", fontWeight: 400 }}>also works in: {p.also.map((x: any) => x.name).join(", ")}</span> : null}</b></div>
      </Card>
      <Card span={4} title={<>founders &amp; contact{chk("founders")}</>} lede="founders, education and contacts" tip={T("Founders with education and LinkedIn where recorded, and contact details.", p.founders.contactSource ? `Contact list (${p.founders.contactSource})` : "Organisation directory", "As recorded", `${p.founders.cards.length} founders recorded`)}>
        {p.founders.cards.length ? <div className="fnd">{p.founders.cards.map((fc: any) => <div key={fc.name}><b>{fc.name}</b><span>{fc.role}{fc.education ? ` · ${fc.education}` : ""}</span>{fc.linkedin ? <a href={fc.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a> : <span className="empty-note">LinkedIn not recorded</span>}</div>)}</div> : <div className="empty-note" style={{ marginBottom: 10 }}>No founders recorded.</div>}
        {staff ? <div className="kv" style={{ gridTemplateColumns: "70px minmax(0,1fr)" }}><span>email</span><b>{p.founders.emails.length ? p.founders.emails.join(" · ") : <span className="empty-note">not recorded</span>}</b><span>phone</span><b>{p.founders.phones.length ? p.founders.phones.join(" · ") : <span className="empty-note">not recorded</span>}</b>
          <span>founders</span><b>{p.founders.total != null ? `${p.founders.total} (${p.founders.women} women, ${p.founders.trans || 0} trans)` : "—"}</b></div> : <div className="note">Contact details are visible to Admin and Program Team.</div>}
      </Card>
      <Card span={3} title="where it works" lede={`${p.pan ? "across India" : plural(p.states.length, "state")}${p.hqState ? ` · head office outlined` : ""}`} tip={T("States where it runs programmes, as reported. Head office outlined, never counted as a place it works.", "Catalysts for Change map; directory › Headquarters", "June 2026", p.pan ? "across India" : `${p.states.length} states`)}>
        <IndiaMap counts={p.pan ? {} : work} fills={Object.fromEntries((p.pan ? Object.keys((MAP as any).paths) : Object.keys(work)).map(c => [c, col]))} outline={p.hqState} height={230} />
      </Card>
      {staff ? <>
        {p.readiness.length ? <Card span={4} title="readiness matrix" lede="before → after the programme, out of 5" tip={T("Readiness before and after the programme, on three dimensions.", "Readiness Matrix", p.readinessPeriod || "—", p.readiness.length ? "This organisation" : "Not assessed yet")}>
          {p.readiness.length ? p.readiness.map((r: any) => <div className="rdx" key={r.dim}><div className="h"><b>{r.dim.toLowerCase()}</b><span>{r.before ?? "—"} → <b>{r.after ?? "—"}</b>{r.before != null && r.after != null ? <b style={{ color: r.after < r.before ? "#b21010" : "#363d3f" }}> ({r.after >= r.before ? "+" : ""}{(r.after - r.before).toFixed(2)})</b> : null}</span></div>
            <div className="t2"><i style={{ left: 0, width: `${(Math.min(r.before ?? 0, r.after ?? 0) / 5) * 100}%`, background: "#c4cbcb" }} /><i style={{ left: `${((r.before ?? 0) / 5) * 100}%`, width: `${Math.max(0, ((r.after ?? 0) - (r.before ?? 0)) / 5) * 100}%`, background: "#b21010" }} /></div></div>)
            : null}
        </Card> : null}
        <Card span={(p.readiness.length ? 5 : 8) + (p.team.length ? 0 : (p.readiness.length ? 3 : 4))} title="how funding has grown" lede="funds raised at each reading, as recorded" tip={T("Funds raised by the organisation at each reading: around each programme, April 2025 Key Metrics, and the July 2026 submission.", "Programme records; Key Metrics; Catalysts for Change", "As stated on each point", `${p.funding.length} readings`)}>
          {p.funding.length ? (() => { const fx = p.funding.slice(-5); const mx = Math.max(...fx.map((x: any) => x.value), 0.01); return <><div className="fbars" style={{ ["--n" as any]: fx.length }}>{fx.map((x: any, i: number) => <div key={i}><span className="m">{crv(x.value)}</span><span className="b" style={{ height: `${(x.value / mx) * 105}px`, background: i === fx.length - 1 ? "#b21010" : "#d5d9d9" }} /></div>)}</div>
            <div className="fbl" style={{ ["--n" as any]: fx.length }}>{fx.map((x: any, i: number) => <span key={i}><b>{x.label}</b>{x.sub}</span>)}</div></>; })() : <div className="empty-note">No funds-raised readings recorded.</div>}
        </Card>
        {p.team.length ? <Card span={p.readiness.length ? 3 : 4} title="team size over time" lede="full-time and part-time, at each reading" tip={T("Employees at each reading; each update adds a point.", "Catalysts for Change", "As stated", `${p.team.length} readings`)}>
          {p.team.length ? <>{p.team.map((x: any) => <div key={x.period} className="row" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }}><span>{x.period}</span><b>{n0(x.ft)} full-time · {n0(x.pt)} part-time</b></div>)}
            <div className="note">{p.team.length < 2 ? "first recorded headcount · growth appears after the next update" : `${p.team.length} readings`}</div></> : <div className="empty-note">No headcount recorded yet.</div>}
        </Card> : null}
        <Card span={p.awards.length ? 7 : 12} title="the^delta funding history" lede={`every grant from the^delta, stage by stage · ${crS(h.disbursed)} in total`} tip={T("Every grant from the^delta.", "Grant tracker", "All grants to date", `${p.grants.length} grants`)}>
          <div className="js3">{p.stages.map((s: any) => <div key={s.label}><div className={`p${s.funded ? "" : " off"}`}>{s.label.toLowerCase()}</div>{s.funded ? <><div className="a">{crS(s.amount)}</div><div className="f">{[s.cohort, s.donors.join(", ")].filter(Boolean).join(" · ")}</div></> : <div className="f off">not part of the journey</div>}</div>)}</div>
          {p.grants.length ? <table className="t"><colgroup><col style={{ width: "24%" }} /><col style={{ width: "30%" }} /><col style={{ width: "16%" }} /><col style={{ width: "14%" }} /><col style={{ width: "16%" }} /></colgroup>
            <thead><tr><th>period</th><th>programme / stream</th><th>stage</th><th>donor</th><th className="n">disbursed</th></tr></thead>
            <tbody>{p.grants.map((g: any, i: number) => <tr key={i}><td>{g.period ? fmtPeriod(g.period) : <span className="nr">not recorded</span>}</td><td data-l="programme / stream"><b>{g.stream}</b></td><td data-l="stage">{g.stage.toLowerCase()}</td><td data-l="donor">{g.donor || <span className="nr">not specified</span>}</td><td data-l="disbursed" className="n"><b>{crS(g.amount)}</b></td></tr>)}</tbody></table> : <div className="empty-note">No grants recorded.</div>}
        </Card>
        {p.awards.length ? <Card span={5} title="recognition" lede="awards and fellowships, founders and organisation" tip={T("Awards and recognitions received.", "Catalysts for Change awards tally", "To June 2026", `${p.awards.length} awards`)}>
          {p.awards.length ? <ul className="aw2">{p.awards.slice(0, more ? 99 : 8).map((a: any, i: number) => <li key={i}><b>{/^\d{4}/.test(a.year || "") ? a.year.slice(0, 7) : "—"}</b><div>{a.award}<span>{a.who || "organisation"}</span></div></li>)}</ul> : <div className="empty-note">No awards recorded.</div>}
          {p.awards.length > 8 ? <button type="button" className="morebtn" onClick={() => setMore(!more)}>{more ? "show fewer ↑" : `see all ${p.awards.length} awards ↓`}</button> : null}
        </Card> : null}
        <Card span={12} title="how impact has grown" lede="each measure at each reading · growth only when the same or a comparable measure repeats" tip={T("Every impact measure reported, at each reading. Growth appears only for measures confirmed as the same or comparable.", "Key Metrics (April 2025); Catalysts for Change (July 2026); analyst review", "As stated", `${p.impact.periods.length} readings`)}>
          {p.impact.rows.length ? <table className="t"><colgroup><col style={{ width: "40%" }} />{p.impact.periods.map((x: string) => <col key={x} style={{ width: "17%" }} />)}<col /></colgroup>
            <thead><tr><th>measure</th>{p.impact.periods.map((x: string) => <th key={x} className="n">{x.toLowerCase()}</th>)}<th className="n">change</th></tr></thead>
            <tbody>{p.impact.rows.map((r: any, i: number) => <tr key={i}><td><b>{r.measure}</b></td>{p.impact.periods.map((x: string) => <td key={x} data-l={x.toLowerCase()} className="n">{r.values[x] ?? <span className="nr">not reported</span>}</td>)}
              <td data-l="change" className="n" style={{ color: r.flag === "possible" ? "#b21010" : "#6e7475", fontWeight: r.flag === "same" ? 800 : 400 }}>{r.change}</td></tr>)}</tbody></table> : <div className="empty-note">No impact measures reported yet.</div>}
        </Card>
        {staff && (open.length || p.fixes?.length || decided.length) ? <Card span={6} title="data audit · 11 dec 2026" lede="what was corrected from signed documents, and where two of our own records give different values" tip={T("Findings of the 11 Dec 2026 data audit for this organisation. Corrections proven by a signed MoU, grant letter or cohort book are applied. Where two of our own sheets disagree, the current value stays until an Admin decides in Settings › Data conflicts.", "What is wrong in the portfolio organisational data (11 Dec 2026)", "11 Dec 2026", `${open.length} open · ${p.fixes?.length || 0} corrected · ${decided.length} decided`)}>
        {open.length ? <><div className="sub2" style={{ marginTop: 0 }}>two of our records give different values · an Admin picks one in Settings › Data conflicts</div><ul className="fixes">{open.map((i: any, k: number) => <li key={k}><b>{FIELD[i.field] || i.field}</b> · {TYPE[i.type] || i.type}: now <b>{i.current || "—"}</b>{i.proposed ? <> · other record says <b>{i.proposed}</b></> : null}{i.note ? <> · {i.note}</> : null}<br /><em>{i.proof}</em></li>)}</ul></> : null}
        {p.fixes?.length ? <><div className="sub2" style={{ marginTop: 0 }}>corrected from signed documents</div><ul className="fixes">{p.fixes.map((x: any, k: number) => <li key={k}><b>{FIELD[x.field] || x.field}</b>: {x.now}{x.was ? ` (was ${x.was})` : ""}{x.note ? ` · ${x.note}` : ""}<br /><em>{x.proof}</em></li>)}</ul></> : null}
        {decided.length ? <><div className="sub2">decided by an Admin</div><ul className="fixes">{decided.map((x: any, k: number) => <li key={k}><b>{FIELD[x.field] || x.field}</b>: now {x.proposed} (was {x.current})</li>)}</ul></> : null}
      </Card> : null}
        <Card span={staff && (open.length || p.fixes?.length || decided.length) ? 6 : 12} title="data & sources" lede={`${pctDone}% complete · ${p.sources.slice(0, 5).join(" · ")}`} tip={T("How complete this profile is, its sources, and what is not yet recorded.", "All register sources", "Latest import", `${p.completeness.have} of ${p.completeness.total} items`)}>
          <div className="miss">{p.completeness.missing.map((m: string) => <span key={m}>{m.toLowerCase()}</span>)}</div>
        </Card>
      </> : null}
    </div>
    <PrintFoot />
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
