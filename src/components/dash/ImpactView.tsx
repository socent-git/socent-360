"use client";
import { useState } from "react";
import { plural, Lbl, Pill, Info, HSplit, MiniBars, Ring, Bar, IndiaMap, Legend, SectorTabs, FilterBar, Drill, DrillReq, Live, useFilters, useData, crv, n0, pct, big, lakh, RED, DARK, SLATE, SC, SECTOR_COL, SECTOR_ORDER, LoadError, Skeleton } from "./ui";

const fmtM = (v: number | null | undefined) => (v == null ? "—" : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : n0(v));
const measureVal = (m: { value: number | null; text: string | null }) => (m.value != null ? (m.value >= 1e5 ? lakh(m.value) : Math.abs(m.value) < 10 && m.value % 1 ? String(Number(m.value.toFixed(2))) : n0(m.value)) : m.text || "—");

export function ImpactView({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, retry } = useData<any>("/api/dashboard/impact", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [drill, setDrill] = useState<DrillReq>(null);
  const [pick, setPick] = useState<number>(-1);
  if (err) return <LoadError err={err} retry={retry} />;
  if (!d && loading) return <Skeleton />;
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
      <div className="t hero"><Info tip={p.tip} /><div className="k">direct programme participants · life to date</div><div className="v">{big(p.total, true)}</div><div className="s">people reached by alumni programmes, as reported</div>
        <div className="streams">{([["Education & Learning", sv("education_learning")], ["Health & Well-being", sv("health_wellbeing")], ["Career Awareness, Skilling…", sv("career_skilling")], ["Four other sectors", sectorOther]] as [string, number][]).map(([n, v]) =>
          <button type="button" key={n}><span>{n}</span><i><b style={{ width: `${(v / Math.max(sv("education_learning"), 1)) * 100}%` }} /></i><span>{fmtM(v)}</span></button>)}</div>
        <div className="hfoot"><div><b>{p.reporting}</b>organisations reporting</div><div><b>{p.over6M}</b>reach 6M+ each</div><div style={{ textAlign: "right" }}><b>2</b>sectors drive {pct(p.top2Share)}</div></div></div>
      <KT tip={e.tip} k="students reached" v={fmtM(e.students)} s={`by ${e.orgs} education alumni`} lines={[["Share of students in govt & aided schools", pct(e.studentsShare)]]} />
      <KT tip={e.tip} k="teachers supported" v={fmtM(e.teachers)} s="trained or supported" lines={[["Share of teachers in govt & aided schools", pct(e.teachersShare)]]} />
      <KT tip={e.tip} k="schools reached" v={fmtM(e.schools)} s="government & government-aided" lines={[["Share of all such schools in India", pct(e.schoolsShare)]]} />
      <KT tip={d.health.tip} k="healthcare access" v={fmtM(d.health.value)} s="patients and health beneficiaries" lines={d.health.top.slice(0, 2).map((x: any) => [x.name, fmtM(x.p)])} />
      <KT tip={d.income.tip} k="income enabled · FY 2025-26" v={crv(d.income.total, 0)} red s={`for ${lakh(d.income.people)} people`} lines={d.income.top[0] ? [[d.income.top[0].name, crv(d.income.top[0].cr, 0)], ["All others", crv(d.income.total - d.income.top[0].cr, 0)]] : []} />
      <KT tip={d.publicFunds.tip} k="government funds unlocked" v={crv(d.publicFunds.total, 0)} s={`public money unlocked by ${plural(d.publicFunds.orgs, "alumni organisation")}`} lines={d.publicFunds.list.slice(0, 2).map((x: any) => [x.name, crv(x.cr, 0)])} />
      <KT tip={d.pwd.tip} k="persons with disabilities" v={fmtM(d.pwd.total)} s="supported, life to date" lines={[["Organisations", String(new Set(d.pwd.list.map((x: any) => x.name)).size)]]} />
      <KT tip={d.courtrooms.tip} k="justice" v={n0(d.courtrooms.total)} s="courtrooms reached by Adalat AI" lines={[["Share of India’s courtrooms", "about 25%"]]} />
      <KT tip={d.skilled.tip} k="people skilled" v={fmtM(d.skilled.value)} s="youth, farmers & women trained" lines={[["Career awareness", fmtM(d.skilled.career)], ["School leaders", fmtM(d.skilled.leaders)]]} />
      <KT tip={{ ...d.income.tip, definition: "Organisations that run a livelihood intervention, and those that also reported the income it created." }} k="livelihood organisations" v={String(d.income.livelihood)} s={`of ${d.income.reporting} run a livelihood intervention`} lines={[["Report income enabled", String(d.income.orgs)], ["Share of reporting", pct(d.income.livelihood / (d.income.reporting || 1))]]} />
    </div>

    <div className="grid">
      <div className="c clip" style={{ gridColumn: "1/9", gridRow: "span 3" }}><Info tip={p.tip} /><h3>impact by sector</h3><div className="lede">Participants reached, life to date · the seven Catalysts for Change sectors · click a sector to open it</div>
        <div className="thead"><span>sector · who is reached</span><span>participants (log scale)</span><span>reach</span><span>largest contributors</span></div>
        {order.map((s: any) => <div className="trw" key={s.id} onClick={() => set("sector", s.id)}><div className="tn"><i style={{ background: SECTOR_COL[s.id] }} /><div><b>{s.name}</b><span>{s.who}</span></div></div>
          <div><Bar v={s.value ? Math.log10(s.value) - 3 : 0} max={Math.log10(Math.max(...order.map((x: any) => x.value || 1))) - 3} color={SECTOR_COL[s.id]} h={16} /></div>
          <div className="tv"><b>{fmtM(s.value)}</b><span>{s.orgs} orgs</span></div><div className="tt">{s.top.join(" · ") || "—"}</div></div>)}</div>
      <div className="c clip" style={{ gridColumn: "9/13", gridRow: "span 3" }}><Info tip={d.spread.tip} /><h3>how reach is spread</h3><div className="lede">{d.spread.n} organisations reporting · click a band to see its organisations</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 10 }}>{[[pct(d.spread.top5), "of all reach from 5 organisations"], [pct(d.spread.top10), "from the largest 10"], [n0(d.spread.median), "reached by the typical organisation"]].map(([v, l]: any) =>
          <div key={l} style={{ background: "#f7f7f7", padding: "8px 10px", borderLeft: `3px solid ${RED}` }}><b style={{ display: "block", fontSize: 21, fontWeight: 800, lineHeight: 1.05 }}>{v}</b><span style={{ fontSize: 11, color: "#4e5557" }}>{l}</span></div>)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "92px 1fr 1fr", gap: 10, fontSize: 9.5, fontWeight: 800, color: "#8b9192", letterSpacing: ".06em", paddingBottom: 4, borderBottom: "1px solid #e3e6e6" }}><span>reach each</span><span>organisations</span><span>share of reach</span></div>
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

      <div className="c clip" style={{ gridColumn: "1/7", gridRow: "span 3" }}><Info tip={p.tip} /><h3>largest reach, by organisation</h3><div className="lede">People reached, life to date · each organisation’s own lead measure · click to open its profile</div>
        <div className="rl2">{d.reach.map((x: any, k: number) => { const m = (x.measures || []).find((mm: any) => mm.value != null && !/states|cost/i.test(mm.label));
          return <a key={x.name} className="rr" href={x.id ? `/organisations/${x.id}` : undefined}><span className="rk">{k + 1}</span><span className="rn"><b>{x.name}</b><span>{x.sector}{m && staff ? ` · ${measureVal(m)} ${m.label.toLowerCase()}` : ""}</span></span><b className="rv">{staff ? fmtM(x.value) : ""}</b></a>; })}</div></div>
      <div className="c" style={{ gridColumn: "7/13", gridRow: "span 3" }}><Info tip={{ definition: "Organisations working in each state, by sector, as reported on the Catalysts for Change map.", source: "Catalysts for Change interactive map; organisation directory › Sector", period: "June 2026", coverage: "Top 10 states" }} />
        <h3>where impact happens, by sector</h3><div className="lede">Organisations working in each state, by sector · top 10 states · click a cell to see them</div>
        <table className="hm"><thead><tr><th style={{ width: 92 }} />{SECTOR_ORDER.map(id => <th key={id}>{d.options.sector.find((s: any) => s.value === id)?.label}</th>)}</tr></thead>
          <tbody>{d.heat.map((h: any) => <tr key={h.code}><td className="st">{h.name}</td>{h.cells.map((n: number, i: number) => { const [bg, fg] = hc(n); return <td key={i} style={{ background: bg, color: fg }} onClick={() => n && open("statesector", `${h.code}|${SECTOR_ORDER[i]}`)} title={`${h.name} · ${n}`}>{n || "·"}</td>; })}</tr>)}</tbody></table></div>

      {d.growth?.pairs?.length ? <div className="c" style={{ gridColumn: "1/13" }}><Info tip={d.growth.tip} />
        <h3>how reach has grown since april 2025</h3><div className="lede">The same measure reported in April 2025 and July 2026, for {plural(d.growth.orgs, "organisation")} · <b style={{ color: "#2a6b46" }}>{d.growth.grew} grew</b> · {d.growth.flat} unchanged · <b style={{ color: RED }}>{d.growth.fell} fell</b>{d.growth.median != null ? ` · typical change ${d.growth.median >= 0 ? "+" : ""}${Math.round(d.growth.median * 100)}%` : ""}</div>
        <div className="gt2"><div className="gh"><span>organisation · measure</span>{staff ? <span className="n">april 2025</span> : null}{staff ? <span className="n">july 2026</span> : null}<span className="n">change</span></div>
          {d.growth.pairs.map((x: any, i: number) => <a key={i} className="gr" href={`/organisations/${x.id}`}><span><b>{x.org}</b><em>{x.measure}{x.relation === "comparable" ? " · comparable" : ""}</em></span>{staff ? <span className="n">{fmtM(x.from)}</span> : null}{staff ? <span className="n">{fmtM(x.to)}</span> : null}
            <b className="n" style={{ color: Math.abs(x.change) < 0.005 ? "#6e7475" : x.change > 0 ? "#2a6b46" : RED }}>{Math.abs(x.change) < 0.005 ? "no change" : `${x.change > 0 ? "+" : "−"}${Math.round(Math.abs(x.change) * 100).toLocaleString("en-IN")}%`}</b></a>)}</div>
        <div className="note">Only measures confirmed as the same or comparable are compared. A sharp fall usually means the organisation reported a narrower scope, so it is worth a check.</div></div> : null}
      <div className="c" style={{ gridColumn: "1/13", gridRow: "span 1" }}><Info tip={{ definition: "How to read the figures on this page.", source: "Catalysts for Change submissions and book workings", period: "June–August 2026", coverage: `${d.notes.reporting} organisations` }} /><h3>reading these numbers</h3>
        <div className="qstrip" style={{ marginTop: 8 }}><div><b>{d.notes.reporting} of {d.notes.total}</b>organisations reported in June–August 2026</div><div><b>Self-reported</b>figures as submitted; not independently verified</div><div><b>Compared only when comparable</b>growth uses measures confirmed as the same or comparable</div><div><b>Overlap removed</b>education reach reduced by {pct(d.notes.overlap)}{d.notes.idr ? "; IDR’s 20M excluded" : ""}</div><div><b>Two periods</b>life to date, except income enabled (FY 2025-26)</div></div></div>
    </div></>;
}
function KT({ tip, k, v, s, lines, red, sl, onClick }: { tip: any; k: string; v: string; s: string; lines: [string, string][]; red?: boolean; sl?: boolean; onClick?: () => void }) {
  /* the first supporting fact becomes the green tag; the rest join the one-line description */
  const [first, ...rest] = lines;
  return <div className={`t${onClick ? " click" : ""}`} onClick={onClick}><Info tip={tip} /><Lbl t={k} /><div className={`v${red ? " r" : ""}${sl ? " sl" : ""}`}>{v}</div>
    {first ? <Pill>{first[1]} {first[0].toLowerCase()}</Pill> : null}<div className="s">{[s, ...rest.map(([a, b]) => `${a.toLowerCase()} ${b}`)].filter(Boolean).join(" · ")}</div></div>;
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
      <div className="t hero"><Info tip={d.participants.tip} /><div className="k">participants reached · life to date</div><div className="v">{fmtM(S.participants)}</div><div className="s">people reached by {plural(S.reporting, "organisation")} in this sector</div>
        <Pill>{share(S.share)} of all participants</Pill>
        <div className="hfoot"><div><b>{S.orgs}</b>organisations</div><div><b>{S.reporting}</b>reporting impact</div><div style={{ textAlign: "right" }}><b>{S.states}</b>states reached</div></div></div>
      <KT tip={tipS("Grant money the^delta paid to organisations in this sector.")} k="capital disbursed to this sector" v={`₹${(S.disbursed / 1e7).toFixed(2)} Cr`} red s={`to ${plural(S.funded, "organisation")}`} lines={[["Share of all capital disbursed", share(S.disbursedShare)]]} />
      <KT tip={tipS("Combined income and grants raised in FY 2025-26 by organisations in this sector, as reported.")} k="capital raised in this sector" v={crv(S.raised, 0)} s="FY 2025-26, as reported" lines={[["Share of all capital raised", share(S.raisedShare)]]} />
      <KT tip={tipS("Full-time employees of organisations in this sector, as of 31 May 2026.")} k="full-time employees" v={n0(S.ft)} s="31 May 2026" lines={[["Share of portfolio jobs", share(S.ftShare)]]} />
      <KT tip={tipS("Part-time employees, kept separate from full-time.")} k="part-time employees" v={n0(S.pt)} sl s="kept separate, 31 May 2026" lines={[["Share of portfolio part-time staff", share(S.ptShare)]]} />
      <KT tip={tipS("Organisations whose Catalysts for Change sector is this one, by programme.")} k="organisations in this sector" v={String(S.orgs)} s={`${pct(S.orgs / S.portfolioOrgs)} of the portfolio`} onClick={() => open("sector", S.id)} lines={S.programmes.filter((x: any) => x.n).map((x: any) => [({ incubator: "Incubator", accelerator: "Accelerator", pragati: "Pragati AI for Impact" } as any)[x.p] || x.p, String(x.n)])} />
      <KT tip={d.income.tip} k="income enabled · FY26" v={S.incomeEnabled >= 0.05 ? crv(S.incomeEnabled, 1) : "—"} s={S.incomeEnabled >= 0.05 ? "for people whose income rose" : "none reported in this sector"} lines={[["Run a livelihood intervention", `${S.livelihood} of ${S.reporting}`]]} />
      <KT tip={d.publicFunds.tip} k="government funds unlocked" v={S.publicFunds.total ? crv(S.publicFunds.total, 0) : "—"} s={S.publicFunds.total ? S.publicFunds.names.join(", ") : "none reported in this sector"} lines={[]} />
      <KT tip={d.participants.tip} k="largest single reach" v={S.largest ? fmtM(S.largest.value) : "—"} s={S.largest?.name || ""} lines={S.largest ? [["Share of the sector’s reach", pct(S.largest.share)]] : []} />
      <KT tip={tipS("Organisations with at least one woman founder, of those with founder gender recorded.")} k="women-led organisations" v={String(S.womenLed)} s={`of ${S.genderKnown} with founder data`} lines={[["Women-led share", pct(S.womenLed / (S.genderKnown || 1))]]} />
      <KT tip={tipS("States where organisations in this sector run programmes.")} k="states reached" v={String(S.states)} s="by organisations in this sector" lines={S.statesTop.slice(0, 2).map((x: any) => [x.name, plural(x.n, "organisation")])} />
    </div>
    <div className="grid">
      <div className="c" style={{ gridColumn: "1/9", gridRow: "span 3" }}><Info tip={e ? d.education.tip : { definition: "Each organisation reports its own measures; they are shown side by side, never added together.", source: "Catalysts for Change submissions", period: "Life to date unless stated", coverage: `Largest organisations in ${S.name}` }} />
        <h3><span className="nc">{S.name}</span> outcomes</h3><div className="lede">{e ? `Reach of the ${e.orgs} organisations working with school systems, overlap removed (${pct(e.overlap)}), compared with government & aided schools in India` : "Each organisation reports its own measures; they are shown side by side, never added together"}</div>
        {e ? <div className="ocg four">{[[e.schoolsShare, fmtM(e.schools), "schools reached", "of govt & aided schools"], [e.studentsShare, fmtM(e.students), "students reached", "of their students"], [e.teachersShare, fmtM(e.teachers), "teachers supported", "of their teachers"], [null, fmtM(e.leaders), "school leaders supported", "heads and principals"]].map(([p, v, l, s]: any) =>
          <div className="oce" key={l}>{p != null ? <Ring p={p} size={92} w={11} col={RED} label={pct(p)} /> : <div style={{ width: 92, height: 92, borderRadius: "50%", border: "11px solid #eceeee", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#8b9192", textAlign: "center" }}>no national<br />base</div>}<b>{v}</b><span>{l}</span><em>{p != null ? `${pct(p)} ${s}` : s}</em></div>)}</div>
          : <div className="ocg">{(S.outcomes || []).map((m: any, i: number) => <div className="oc2" key={i}><b>{/income/i.test(m.label) ? crv(m.value, 1) : measureVal(m)}</b><span>{m.label.replace(" (₹ Cr)", "")}</span><em>{m.org}</em></div>)}{!(S.outcomes || []).length ? <div className="empty-note">No measures reported yet.</div> : null}</div>}</div>
      <div className="c" style={{ gridColumn: "9/13", gridRow: "span 3" }}><Info tip={tipS("This sector's share of the whole portfolio on each measure.")} /><h3>this sector vs the portfolio</h3><div className="lede">Share of the whole portfolio</div>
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
