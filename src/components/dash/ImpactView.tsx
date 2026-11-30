"use client";
import { useState } from "react";
import { Info, HSplit, MiniBars, Ring, Bar, IndiaMap, Legend, SectorTabs, FilterBar, Drill, DrillReq, Live, useFilters, useData, crv, n0, pct, big, lakh, RED, DARK, SLATE, SC, SECTOR_COL, SECTOR_ORDER, LoadError } from "./ui";

const fmtM = (v: number | null | undefined) => (v == null ? "—" : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : n0(v));
const measureVal = (m: { value: number | null; text: string | null }) => (m.value != null ? (m.value >= 1e5 ? lakh(m.value) : n0(m.value)) : m.text || "—");

export function ImpactView({ staff }: { staff: boolean }) {
  const [f, set] = useFilters();
  const { d, err, loading, retry } = useData<any>("/api/dashboard/impact", { filters: f });
  const [drill, setDrill] = useState<DrillReq>(null);
  const [pick, setPick] = useState<number>(-1);
  if (err) return <LoadError err={err} retry={retry} />;
  if (!d && loading) return <div className="loading">Loading the latest numbers…</div>;
  if (!d || d.empty) return <div className="errbox">No register has been imported yet.</div>;
  const open = (kind: string, key = "") => setDrill({ kind, key });
  return <div className="dash" style={{ opacity: loading ? 0.7 : 1 }}>
    <div className="band">
      <div className="bh"><div>{d.view === "sector" ? <h1>impact · <span className="nc">{d.sector.name}</span></h1> : <h1>the change our alumni create</h1>}
        <div className="sub">{d.view === "sector" ? `One of the seven Catalysts for Change sectors · ${d.sector.orgs} organisations · ${d.sector.reporting} reported impact in June–August 2026` : `Self-reported by ${d.participants.reporting} alumni organisations · life to date unless stated`}</div></div><Live at={d.header.importedAt} /></div>
      <SectorTabs options={d.options} value={f.sector} onChange={v => set("sector", v)} />
      <FilterBar options={d.options} f={f} set={set} extra={<select aria-label="Period" disabled><option>Period: life to date · FY 2025-26</option></select>} />
    </div>
    {d.view === "sector" ? <Sector d={d} f={f} open={open} staff={staff} /> : <All d={d} f={f} set={set} open={open} pick={pick} setPick={setPick} staff={staff} />}
    <Drill req={drill} f={f} onClose={() => setDrill(null)} />
  </div>;
}

function All({ d, f, set, open, pick, setPick, staff }: any) {
  const p = d.participants, e = d.education; const sel = d.reach[pick >= 0 ? pick : d.reach.findIndex((r: any) => r.measures?.length)] || null;
  const order = SECTOR_ORDER.map(id => p.bySector.find((s: any) => s.id === id)).filter(Boolean);
  const heatMax = Math.max(1, ...d.heat.flatMap((h: any) => h.cells));
  const hc = (n: number) => { if (!n) return ["#f4f5f5", "#c4cbcb"]; const k = n / heatMax; const cols = ["#f9e1e1", "#f1b1b1", "#e57b7b", "#d34545", "#b21010", "#8e0a0a"]; return [cols[Math.min(5, Math.floor(k * 5.99))], k > 0.45 ? "#fff" : DARK]; };
  const sectorOther = p.bySector.filter((s: any) => !["education_learning", "health_wellbeing", "career_skilling"].includes(s.id)).reduce((t: number, s: any) => t + s.value, 0);
  const sv = (id: string) => p.bySector.find((s: any) => s.id === id)?.value || 0;
  return <>
    <div className="ribbon">
      <div className="t hero"><Info tip={p.tip} light /><div className="k">direct programme participants · life to date</div><div className="v">{big(p.total, true)}</div><div className="s">people reached by alumni programmes, as reported</div>
        <div style={{ marginTop: 16 }}><HSplit h={14} parts={[[sv("education_learning"), "#fff"], [sv("health_wellbeing"), "#f6b3b3"], [sv("career_skilling"), "#ee8282"], [sectorOther, "rgba(255,255,255,.4)"]]} /></div>
        <div className="hl"><span><i style={{ background: "#fff" }} />Education &amp; Learning<b>{fmtM(sv("education_learning"))}</b></span><span><i style={{ background: "#f6b3b3" }} />Health &amp; Well-being<b>{fmtM(sv("health_wellbeing"))}</b></span>
          <span><i style={{ background: "#ee8282" }} />Career Awareness, Skilling and Employability<b>{fmtM(sv("career_skilling"))}</b></span><span><i style={{ background: "rgba(255,255,255,.4)" }} />Four other sectors<b>{fmtM(sectorOther)}</b></span></div>
        <div className="hfoot"><div><b>{p.reporting}</b>organisations reporting</div><div><b>{p.over6M}</b>reach 6M+ each</div><div style={{ textAlign: "right" }}><b>2</b>sectors drive {pct(p.top2Share)}</div></div></div>
      <EduTile tip={e.tip} k="students reached" v={fmtM(e.students)} s={`by ${e.orgs} education alumni`} p={e.studentsShare} note="of students in govt & aided schools" />
      <EduTile tip={e.tip} k="teachers supported" v={fmtM(e.teachers)} s="trained or supported" p={e.teachersShare} note="of teachers in govt & aided schools" />
      <EduTile tip={e.tip} k="schools reached" v={fmtM(e.schools)} s="government & government-aided" p={e.schoolsShare} note="of govt & aided schools in India" />
      <div className="t"><Info tip={d.health.tip} /><div className="k">healthcare access</div><div className="v">{fmtM(d.health.value)}</div><div className="s">patients and health beneficiaries</div>
        <div className="vis"><MiniBars vals={d.health.top.map((x: any) => x.p)} labels={d.health.top.map((x: any) => x.name.split(" ")[0])} /></div></div>
      <div className="t"><Info tip={d.income.tip} /><div className="k">income enabled · FY 2025-26</div><div className="v r">{crv(d.income.total, 0)}</div><div className="s">for {lakh(d.income.people)} people</div>
        <div className="vis">{d.income.top[0] ? <><HSplit parts={[[d.income.top[0].cr, RED], [d.income.total - d.income.top[0].cr, "#f1b1b1"]]} /><div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8b9192", marginTop: 4 }}><span>{d.income.top[0].name.split(" ")[0]} {crv(d.income.top[0].cr, 0)}</span><span>others {crv(d.income.total - d.income.top[0].cr, 0)}</span></div></> : null}</div></div>
      <div className="t"><Info tip={d.publicFunds.tip} /><div className="k">government funds unlocked</div><div className="v">{crv(d.publicFunds.total, 0)}</div><div className="s">public money unlocked by {d.publicFunds.orgs} alumni</div>
        <div className="vis"><MiniBars vals={d.publicFunds.list.slice(0, 6).map((x: any) => x.cr)} labels={d.publicFunds.list.slice(0, 6).map((x: any) => x.name.split(" ")[0].slice(0, 6))} color={DARK} hi={0} /></div></div>
      <div className="t"><Info tip={d.pwd.tip} /><div className="k">persons with disabilities</div><div className="v">{fmtM(d.pwd.total)}</div><div className="s">supported, life to date</div><div className="vis" style={{ fontSize: 11.5, color: "#8b9192" }}>{[...new Set(d.pwd.list.map((x: any) => x.name))].join(" · ")}</div></div>
      <div className="t"><Info tip={d.courtrooms.tip} /><div className="k">justice</div><div className="v">{n0(d.courtrooms.total)}</div><div className="s">courtrooms reached</div><div className="vis" style={{ fontSize: 11, color: "#8b9192" }}>Adalat AI · about 25% of India’s courtrooms, as published</div></div>
      <div className="t"><Info tip={d.skilled.tip} /><div className="k">people skilled</div><div className="v">{fmtM(d.skilled.value)}</div><div className="s">youth, farmers &amp; women trained</div>
        <div className="vis"><MiniBars vals={[d.skilled.value, d.skilled.career, d.skilled.leaders, d.skilled.jobs]} labels={["Skilling", "Career", "Leaders", "Jobs"]} hi={0} /></div></div>
      <div className="t"><Info tip={{ ...d.income.tip, definition: "Organisations that said they run a livelihood intervention; those that also reported how much income it created." }} /><div className="k">livelihood organisations</div><div className="v">{d.income.livelihood}</div><div className="s">of {d.income.reporting} run a livelihood intervention</div>
        <div className="vis"><HSplit parts={[[d.income.livelihood, DARK], [d.income.reporting - d.income.livelihood, "#e6e8e8"]]} /><div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8b9192", marginTop: 4 }}><span>{d.income.orgs} report income enabled</span><span>{pct(d.income.livelihood / (d.income.reporting || 1))}</span></div></div></div>
    </div>

    <div className="grid">
      <div className="c clip" style={{ gridColumn: "1/9", gridRow: "span 3" }}><Info tip={p.tip} /><h3>impact by sector</h3><div className="lede">Participants reached, life to date · the seven Catalysts for Change sectors · click a sector to open it</div>
        <div className="thead"><span>SECTOR · WHO IS REACHED</span><span>PARTICIPANTS (LOG SCALE)</span><span>REACH</span><span>LARGEST CONTRIBUTORS</span></div>
        {order.map((s: any) => <div className="trw" key={s.id} onClick={() => set("sector", s.id)}><div className="tn"><i style={{ background: SECTOR_COL[s.id] }} /><div><b>{s.name}</b><span>{s.who}</span></div></div>
          <div><Bar v={s.value ? Math.log10(s.value) - 3 : 0} max={Math.log10(Math.max(...order.map((x: any) => x.value || 1))) - 3} color={SECTOR_COL[s.id]} h={16} /></div>
          <div className="tv"><b>{fmtM(s.value)}</b><span>{s.orgs} orgs</span></div><div className="tt">{s.top.join(" · ") || "—"}</div></div>)}</div>
      <div className="c clip" style={{ gridColumn: "9/13", gridRow: "span 3" }}><Info tip={d.spread.tip} /><h3>how reach is spread</h3><div className="lede">{d.spread.n} organisations reporting · click a band to see its organisations</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 10 }}>{[[pct(d.spread.top5), "of all reach from 5 organisations"], [pct(d.spread.top10), "from the largest 10"], [n0(d.spread.median), "reached by the typical organisation"]].map(([v, l]: any) =>
          <div key={l} style={{ background: "#f7f7f7", padding: "8px 10px", borderLeft: `3px solid ${RED}` }}><b style={{ display: "block", fontSize: 21, fontWeight: 800, lineHeight: 1.05 }}>{v}</b><span style={{ fontSize: 11, color: "#4e5557" }}>{l}</span></div>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "92px 1fr 1fr", gap: 10, fontSize: 9.5, fontWeight: 800, color: "#8b9192", letterSpacing: ".06em", paddingBottom: 4, borderBottom: "1px solid #e3e6e6" }}><span>REACH EACH</span><span>ORGANISATIONS</span><span>SHARE OF REACH</span></div>
        {d.spread.bands.map((b: any) => <div key={b.key} className="clickable" onClick={() => open("reach", b.key)} style={{ display: "grid", gridTemplateColumns: "92px 1fr 1fr", gap: 10, alignItems: "center", padding: "5px 0", borderBottom: "1px solid #f2f3f3", fontSize: 12 }}>
          <b>{b.label}</b><span style={{ display: "grid", gridTemplateColumns: "1fr 26px", gap: 6, alignItems: "center" }}><Bar v={b.n} max={Math.max(...d.spread.bands.map((x: any) => x.n))} color={SLATE} h={11} /><b style={{ textAlign: "right" }}>{b.n}</b></span>
          <span style={{ display: "grid", gridTemplateColumns: "1fr 42px", gap: 6, alignItems: "center" }}><Bar v={b.share} max={1} h={11} /><b style={{ textAlign: "right", color: RED }}>{b.share >= 0.01 ? pct(b.share) : pct(b.share, 1)}</b></span></div>)}
        <div className="note">Largest five: {d.spread.largest.join(", ")}.</div></div>


      <div className="c" style={{ gridColumn: "1/7", gridRow: "span 3" }}><Info tip={d.income.tip} /><h3>livelihoods &amp; income</h3><div className="lede">Income enabled in FY 2025-26 = people whose income rose × average annual increase, as reported</div>
        {d.income.top[0] ? <div className="split2"><div style={{ flex: Math.max(d.income.top[0].cr, 1), background: RED }}><b>{crv(d.income.top[0].cr, 0)}</b><span>{d.income.top[0].name} · {lakh(d.income.top[0].people)} people</span></div>
          <div style={{ flex: Math.max(d.income.total - d.income.top[0].cr, d.income.top[0].cr * 0.4), background: "#d66262" }}><b>{crv(d.income.total - d.income.top[0].cr, 0)}</b><span>{d.income.orgs - 1} others · {lakh(d.income.people - (d.income.top[0].people || 0))} people</span></div></div> : null}
        {staff ? d.income.top.map((x: any, k: number) => <div key={x.name} className="lr" style={{ gridTemplateColumns: "170px 1fr 84px 120px", margin: "5px 0" }}><span><b style={{ fontWeight: 700 }}>{x.name}</b></span><Bar v={Math.log10(x.cr + 1)} max={Math.log10(d.income.top[0].cr + 1)} color={k === 0 ? RED : SLATE} h={12} /><b>{crv(x.cr, 1)}</b><span style={{ color: "#8b9192", fontSize: 11.5 }}>{x.people ? `${lakh(x.people)} people` : ""}</span></div>)
          : <div className="note">Organisation-level figures are visible to Admin and Program Team.</div>}
        <div className="note" style={{ marginTop: "auto" }}>Bars on a log scale · {d.income.livelihood} organisations run livelihood programmes; {d.income.orgs} report income enabled</div></div>
      <div className="c" style={{ gridColumn: "7/13", gridRow: "span 3" }}><Info tip={d.publicFunds.tip} /><h3>public money unlocked</h3><div className="lede">Government budgets and schemes alumni helped unlock, as reported · ₹ crore</div>
        {staff ? d.publicFunds.list.map((x: any, k: number) => <div key={x.name} className="lr" style={{ gridTemplateColumns: "170px 1fr 86px", margin: "9px 0" }}><span><b style={{ fontWeight: 700 }}>{x.name}</b></span><Bar v={Math.log10(x.cr + 1)} max={Math.log10(d.publicFunds.list[0].cr + 1)} color={k === 0 ? RED : DARK} h={16} /><b>{crv(x.cr, 0)}</b></div>)
          : <div className="note">Organisation-level figures are visible to Admin and Program Team.</div>}
        <div className="note" style={{ marginTop: "auto" }}>Total {crv(d.publicFunds.total, 0)} (log scale).{d.publicFunds.excluded.length ? ` Not counted: ${d.publicFunds.excluded.map((x: any) => `${x.name} (${x.reason})`).join("; ")}` : ""}</div></div>

      <div className="c clip" style={{ gridColumn: "1/7", gridRow: "span 3" }}><Info tip={p.tip} /><h3>largest reach, by organisation</h3><div className="lede">Participants life to date · click an organisation to see the measures it reports</div>
        <div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}><div style={{ flex: 1 }}>{d.reach.map((x: any, k: number) => <div key={x.name} className={`lb${sel === x ? " sel" : ""}`} onClick={() => setPick(k)}><span className="rk">{k + 1}</span><span>{x.name}<br />{x.sector ? <span className="tg" style={{ borderLeft: `3px solid ${SECTOR_COL[SECTOR_ORDER.find(id => d.options.sector.find((s: any) => s.value === id)?.label === x.sector) || ""] || "#ccc"}` }}>{x.sector}</span> : null}</span><b>{staff ? fmtM(x.value) : ""}</b></div>)}</div>
          {sel && staff ? <div className="orgcard"><h4>{sel.name}</h4><div className="meta2">{sel.sector}</div><div className="om">{sel.measures.slice(0, 4).map((m: any, i: number) => <div key={i}><b>{measureVal(m)}</b><span>{m.label}</span></div>)}</div>
            <div className="note" style={{ marginTop: 8 }}>Its own measures, as reported in July 2026 · life to date</div>{sel.id ? <a href={`/organisations/${sel.id}`} style={{ color: RED, fontWeight: 800, fontSize: 12, display: "block", marginTop: 6 }}>Open full profile ›</a> : null}</div> : null}</div></div>
      <div className="c" style={{ gridColumn: "7/13", gridRow: "span 3" }}><Info tip={{ definition: "Organisations working in each state, by sector, as reported on the Catalysts for Change map.", source: "Catalysts for Change interactive map; organisation directory › Sector", period: "June 2026", coverage: "Top 10 states" }} />
        <h3>where impact happens, by sector</h3><div className="lede">Organisations working in each state, by sector · top 10 states · click a cell to see them</div>
        <table className="hm"><thead><tr><th style={{ width: 92 }} />{SECTOR_ORDER.map(id => <th key={id}>{d.options.sector.find((s: any) => s.value === id)?.label}</th>)}</tr></thead>
          <tbody>{d.heat.map((h: any) => <tr key={h.code}><td className="st">{h.name}</td>{h.cells.map((n: number, i: number) => { const [bg, fg] = hc(n); return <td key={i} style={{ background: bg, color: fg }} onClick={() => n && open("state", h.code)} title={`${h.name} · ${n}`}>{n || "·"}</td>; })}</tr>)}</tbody></table></div>

      {d.growth?.pairs?.length ? <div className="c clip" style={{ gridColumn: "1/13", gridRow: "span 4" }}><Info tip={d.growth.tip} />
        <h3>how reach has grown since april 2025</h3><div className="lede">The same measure reported in April 2025 and July 2026, for {d.growth.orgs} organisations · <b style={{ color: "#2a6b46" }}>{d.growth.grew} grew</b> · {d.growth.flat} unchanged · <b style={{ color: RED }}>{d.growth.fell} fell</b>{d.growth.median != null ? ` · typical change ${d.growth.median >= 0 ? "+" : ""}${Math.round(d.growth.median * 100)}%` : ""}</div>
        <div style={{ columnCount: 2, columnGap: 28 }}>{d.growth.pairs.map((p: any, i: number) => { const c = Math.max(-1, Math.min(3, p.change)); const w = Math.abs(c) / 3 * 50;
          return <div key={i} style={{ breakInside: "avoid", display: "grid", gridTemplateColumns: "1.25fr 1fr 64px", gap: 10, alignItems: "center", fontSize: 12, padding: "3px 0", borderBottom: "1px solid #f2f3f3" }}>
            <a href={`/organisations/${p.id}`} style={{ color: "inherit", textDecoration: "none", minWidth: 0 }}><b>{p.org}</b><span style={{ display: "block", fontSize: 11, color: "#8b9192", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.measure}{p.relation === "comparable" ? " · comparable" : ""}{staff && p.from != null ? ` · ${fmtM(p.from)} → ${fmtM(p.to)}` : ""}</span></a>
            <div style={{ position: "relative", height: 12, background: "#f4f5f5" }}><div style={{ position: "absolute", left: "50%", top: -2, bottom: -2, width: 1, background: "#c4cbcb" }} />
              <div style={{ position: "absolute", top: 0, bottom: 0, background: p.change >= 0 ? "#2a6b46" : RED, left: p.change >= 0 ? "50%" : `${50 - w}%`, width: `${Math.max(w, 0.6)}%` }} /></div>
            <b style={{ textAlign: "right", color: p.change >= 0 ? "#2a6b46" : RED }}>{p.change >= 0 ? "+" : ""}{Math.round(p.change * 100)}%</b></div>; })}</div>
        <div className="note">Bars capped at +300%. Only measures confirmed as the same or comparable are compared; a sharp fall usually means the organisation reported a narrower scope, so it is worth a check.</div></div> : null}
      <div className="c" style={{ gridColumn: "1/13", gridRow: "span 1" }}><Info tip={{ definition: "How to read the figures on this page.", source: "Catalysts for Change submissions and book workings", period: "June–August 2026", coverage: `${d.notes.reporting} organisations` }} /><h3>reading these numbers</h3>
        <div className="qstrip" style={{ marginTop: 8 }}><div><b>{d.notes.reporting} of {d.notes.total}</b>organisations reported in June–August 2026</div><div><b>Self-reported</b>figures as submitted; not independently verified</div><div><b>Compared only when comparable</b>growth uses measures confirmed as the same or comparable</div><div><b>Overlap removed</b>education reach reduced by {pct(d.notes.overlap)}{d.notes.idr ? "; IDR’s 20M excluded" : ""}</div><div><b>Two periods</b>life to date, except income enabled (FY 2025-26)</div></div></div>
    </div></>;
}
function EduTile({ tip, k, v, s, p, note }: any) {
  return <div className="t"><Info tip={tip} /><div className="k">{k}</div><div className="v">{v}</div><div className="s">{s}</div><div className="vis" style={{ display: "flex", alignItems: "center", gap: 10 }}><Ring p={p} size={54} w={7} col={RED} label={pct(p)} /><span style={{ fontSize: 11.5, color: "#8b9192" }}>{note}</span></div></div>;
}

function Sector({ d, f, open, staff }: any) {
  const S = d.sector; const e = S.education; const stCounts = Object.fromEntries(S.statesTop.map((x: any) => [x.code, x.n]));
  const share = (x: number | null) => (x == null ? "—" : x >= 0.01 ? pct(x) : pct(x, 1));
  const tipS = (def: string) => ({ definition: def, source: "Catalysts for Change submissions; grant tracker; organisation directory", period: "As stated", coverage: `${S.orgs} organisations in ${S.name}` });
  return <>
    <div className="ribbon">
      <div className="t hero"><Info tip={d.participants.tip} light /><div className="k">participants reached · life to date</div><div className="v">{fmtM(S.participants)}</div><div className="s">people reached by {S.reporting} organisations in this sector</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14 }}><Ring p={Math.max(S.share || 0, 0.012)} size={84} w={10} col="#fff" bg="rgba(255,255,255,.25)" tc="#fff" label={share(S.share)} /><div style={{ fontSize: 13, color: "rgba(255,255,255,.9)" }}>of all participants reached<br />by alumni organisations</div></div>
        <div className="hfoot"><div><b>{S.orgs}</b>organisations</div><div><b>{S.reporting}</b>reporting impact</div><div style={{ textAlign: "right" }}><b>{S.states}</b>states reached</div></div></div>
      <ShareTile tip={tipS("Grant money the^delta paid to organisations in this sector.")} k="capital disbursed to this sector" v={`₹${(S.disbursed / 1e7).toFixed(2)} Cr`} red s={`to ${S.funded} organisations`} part={S.disbursedShare} col={RED} note="of all capital disbursed" />
      <ShareTile tip={tipS("Combined income and grants raised in FY 2025-26 by organisations in this sector, as reported.")} k="capital raised in this sector" v={crv(S.raised, 0)} s="FY 2025-26, as reported" part={S.raisedShare} col={DARK} note="of all capital raised" />
      <ShareTile tip={tipS("Full-time employees of organisations in this sector, as of 31 May 2026.")} k="full-time employees" v={n0(S.ft)} s="31 May 2026" part={S.ftShare} col={DARK} note="of portfolio jobs" />
      <ShareTile tip={tipS("Part-time employees, kept separate from full-time.")} k="part-time employees" v={n0(S.pt)} sl s="kept separate, 31 May 2026" part={S.ptShare} col={SLATE} note="of portfolio part-time staff" />
      <div className="t click" onClick={() => open("sector", S.id)}><Info tip={tipS("Organisations whose Catalysts for Change sector is this one, by programme.")} /><div className="k">organisations in this sector</div><div className="v">{S.orgs}</div><div className="s">{pct(S.orgs / S.portfolioOrgs)} of the portfolio</div>
        <div className="vis"><MiniBars vals={S.programmes.map((x: any) => x.n)} labels={["Inc", "Acc", "Prag"]} color={DARK} /></div></div>
      <div className="t"><Info tip={d.income.tip} /><div className="k">income enabled · FY26</div><div className="v">{S.incomeEnabled >= 0.05 ? crv(S.incomeEnabled, 1) : "—"}</div><div className="s">{S.incomeEnabled >= 0.05 ? "for people whose income rose" : "none reported in this sector"}</div><div className="vis" style={{ fontSize: 11.5, color: "#8b9192" }}>{S.livelihood} of {S.reporting} run a livelihood intervention</div></div>
      <div className="t"><Info tip={d.publicFunds.tip} /><div className="k">government funds unlocked</div><div className="v">{S.publicFunds.total ? crv(S.publicFunds.total, 0) : "—"}</div><div className="s">{S.publicFunds.total ? S.publicFunds.names.join(", ") : "none reported in this sector"}</div></div>
      <div className="t"><Info tip={d.participants.tip} /><div className="k">largest single reach</div><div className="v">{S.largest ? fmtM(S.largest.value) : "—"}</div><div className="s">{S.largest?.name || ""}</div>
        {S.largest ? <div className="vis"><HSplit parts={[[S.largest.value, RED], [Math.max(S.participants - S.largest.value, 1), "#e6e8e8"]]} /><div style={{ fontSize: 10.5, color: "#8b9192", marginTop: 4 }}>{pct(S.largest.share)} of the sector’s reach</div></div> : null}</div>
      <div className="t"><Info tip={tipS("Organisations with at least one woman founder, of those with founder gender recorded.")} /><div className="k">women-led organisations</div><div className="v">{S.womenLed}</div><div className="s">of {S.genderKnown} with founder data</div>
        <div className="vis"><HSplit parts={[[S.womenLed, RED], [S.genderKnown - S.womenLed, "#e6e8e8"]]} /><div style={{ fontSize: 10.5, color: "#8b9192", marginTop: 4 }}>{pct(S.womenLed / (S.genderKnown || 1))} women-led</div></div></div>
      <div className="t"><Info tip={tipS("States where organisations in this sector run programmes.")} /><div className="k">states reached</div><div className="v">{S.states}</div><div className="s">most: {S.statesTop.slice(0, 2).map((x: any) => x.name).join(", ") || "—"}</div>
        <div className="vis"><MiniBars vals={S.statesTop.slice(0, 6).map((x: any) => x.n)} labels={S.statesTop.slice(0, 6).map((x: any) => x.code)} hi={0} /></div></div>
    </div>
    <div className="grid">
      <div className="c" style={{ gridColumn: "1/9", gridRow: "span 2" }}><Info tip={e ? d.education.tip : { definition: "Each organisation reports its own measures; they are shown side by side, never added together.", source: "Catalysts for Change submissions", period: "Life to date unless stated", coverage: `Largest organisations in ${S.name}` }} />
        <h3><span className="nc">{S.name}</span> outcomes</h3><div className="lede">{e ? `Reach of the ${e.orgs} organisations working with school systems, overlap removed (${pct(e.overlap)}), compared with government & aided schools in India` : "Each organisation reports its own measures; they are shown side by side, never added together"}</div>
        {e ? <div className="ocg four">{[[e.schoolsShare, fmtM(e.schools), "schools reached", "of govt & aided schools"], [e.studentsShare, fmtM(e.students), "students reached", "of their students"], [e.teachersShare, fmtM(e.teachers), "teachers supported", "of their teachers"], [null, fmtM(e.leaders), "school leaders supported", "heads and principals"]].map(([p, v, l, s]: any) =>
          <div className="oce" key={l}>{p != null ? <Ring p={p} size={92} w={11} col={RED} label={pct(p)} /> : <div style={{ width: 92, height: 92, borderRadius: "50%", border: "11px solid #eceeee", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#8b9192", textAlign: "center" }}>no national<br />base</div>}<b>{v}</b><span>{l}</span><em>{p != null ? `${pct(p)} ${s}` : s}</em></div>)}</div>
          : <div className="ocg">{(S.outcomes || []).map((m: any, i: number) => <div className="oc2" key={i}><b>{/income/i.test(m.label) ? crv(m.value, 1) : measureVal(m)}</b><span>{m.label.replace(" (₹ Cr)", "")}</span><em>{m.org}</em></div>)}{!(S.outcomes || []).length ? <div className="empty-note">No measures reported yet.</div> : null}</div>}</div>
      <div className="c" style={{ gridColumn: "9/13", gridRow: "span 2" }}><Info tip={tipS("This sector's share of the whole portfolio on each measure.")} /><h3>this sector vs the portfolio</h3><div className="lede">Share of the whole portfolio</div>
        {S.compare.map((x: any) => <div className="cmp" key={x.label}><span>{x.label}</span><Bar v={x.value || 0} max={1} h={14} /><b>{share(x.value)}</b></div>)}</div>
      <div className="c" style={{ gridColumn: "1/6", gridRow: "span 3" }}><Info tip={d.participants.tip} /><h3>organisations in this sector</h3><div className="lede">By participants reached · their own lead measure shown · click to open</div>
        {S.orgList.map((o: any, k: number) => <div className="orw" key={o.id}><span className="rk">{k + 1}</span><a href={`/organisations/${o.id}`}><b>{o.name}</b><span>{o.lead ? `${measureVal(o.lead)} ${o.lead.label.toLowerCase()}` : ""}</span></a><b className="pv">{staff ? fmtM(o.value) : ""}</b></div>)}
        {S.orgs > S.orgList.length ? <button className="note" style={{ background: "none", border: 0, color: RED, fontWeight: 800, textAlign: "left", padding: 0, marginTop: 8 }} onClick={() => open("sector", S.id)}>All {S.orgs} organisations ›</button> : null}</div>
      <div className="c" style={{ gridColumn: "6/10", gridRow: "span 3" }}><Info tip={tipS("States where organisations in this sector run programmes, as reported.")} /><h3>where this sector works</h3><div className="lede">Organisations working in each state · click a state</div>
        <div style={{ display: "flex", gap: 8, flex: 1, minHeight: 0 }}><div className="mapbox" style={{ flex: 1.2 }}><IndiaMap counts={stCounts} height={330} onPick={c => stCounts[c] && open("state", c)} /></div>
          <div style={{ flex: 1 }}>{S.statesTop.slice(0, 10).map((x: any) => <div key={x.code} className="lr click" style={{ gridTemplateColumns: "96px 1fr 20px" }} onClick={() => open("state", x.code)}><span>{x.name}</span><Bar v={x.n} max={S.statesTop[0].n} /><b>{x.n}</b></div>)}<Legend scale={SC} /></div></div></div>
      <div className="c" style={{ gridColumn: "10/13", gridRow: "span 3" }}><Info tip={tipS("Capital disbursed to organisations in this sector, by programme or funding stream.")} /><h3>funding into this sector</h3><div className="lede">Capital disbursed by programme · organisations funded</div>
        {S.funding.slice(0, 5).map((x: any, k: number) => <div key={x.stream} style={{ margin: "7px 0" }} className="clickable" onClick={() => open("stream", x.stream)}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}><b>{x.stream}</b><span>₹{(x.amount / 1e7).toFixed(2)} Cr</span></div><div style={{ marginTop: 4 }}><Bar v={x.amount} max={S.funding[0].amount} color={k === 0 ? RED : SLATE} h={12} /></div><div className="note" style={{ marginTop: 2 }}>{x.orgs} organisation{x.orgs === 1 ? "" : "s"}</div></div>)}</div>
    </div></>;
}
function ShareTile({ tip, k, v, s, part, col, note, red, sl }: any) {
  return <div className="t"><Info tip={tip} /><div className="k">{k}</div><div className={`v${red ? " r" : ""}${sl ? " sl" : ""}`}>{v}</div><div className="s">{s}</div>
    <div className="vis"><HSplit parts={[[part || 0, col], [1 - (part || 0), "#e6e8e8"]]} /><div style={{ fontSize: 10.5, color: "#8b9192", marginTop: 4 }}>{part == null ? "—" : part >= 0.01 ? pct(part) : pct(part, 1)} {note}</div></div></div>;
}
