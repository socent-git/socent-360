"use client";
import { useState } from "react";
import { IndiaMap, Legend, SectorTabs, FilterBar, Drill, DrillReq, useFilters, useData, crv, n0, pct, lakh, plural, SC, SECTOR_COL, SECTOR_ORDER, LoadError, Skeleton, PageHead, PrintFoot, Hero, St, Panel, Card } from "./ui";

const M = (v: number | null | undefined) => (v == null ? "—" : v >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : n0(v));
const share = (x: number | null | undefined) => (x == null ? "—" : x >= 0.01 ? pct(x) : pct(x, 1));
const measureVal = (m: { value: number | null; text: string | null }) => (m.value != null ? (m.value >= 1e5 ? lakh(m.value) : Math.abs(m.value) < 10 && m.value % 1 ? String(Number(m.value.toFixed(2))) : n0(m.value)) : m.text || "—");
const x1 = (v: number | null | undefined) => (v == null ? "—" : `${v >= 10 ? Math.round(v) : v.toFixed(1)}x`);

export function ImpactView({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, stale, retry } = useData<any>("/api/dashboard/impact", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [drill, setDrill] = useState<DrillReq>(null);
  if (err) return <LoadError err={err} retry={retry} />;
  /* never show another selection's figures as if they were current */
  if ((!d || stale) && loading) return <Skeleton />;
  if (!d || d.empty) return <div className="dash"><div className="errbox">No register has been imported yet.</div></div>;
  const open = (kind: string, key = "") => setDrill({ kind, key });
  const S = d.view === "sector" ? d.sector : null;
  return <div className="dash">
    <PageHead title={S ? `impact · ${S.name}` : "the change our alumni create"} titleNode={S ? <>impact · <span className="nc">{S.name}</span></> : undefined}
      sub={S ? `${plural(S.orgs, "organisation")} · ${S.reporting} reported impact in June–August 2026` : `self-reported by ${d.participants.reporting} organisations · life to date unless stated`} at={d.header.importedAt} f={f} options={d.options}>
      <SectorTabs options={d.options} value={f.sector} onChange={v => set("sector", v)} />
      <FilterBar options={d.options} f={f} set={set} />
    </PageHead>
    {S ? <Sector d={d} S={S} open={open} staff={staff} /> : <All d={d} set={set} open={open} staff={staff} />}
    <PrintFoot />
    <Drill req={drill} f={f} onClose={() => setDrill(null)} />
  </div>;
}

function All({ d, set, open, staff }: any) {
  const p = d.participants, e = d.education, R = d.roi;
  const sv = (id: string) => p.bySector.find((s: any) => s.id === id)?.value || 0;
  const other = p.bySector.filter((s: any) => !["education_learning", "health_wellbeing", "career_skilling"].includes(s.id)).reduce((t: number, s: any) => t + s.value, 0);
  const heatMax = Math.max(1, ...d.heat.flatMap((h: any) => h.cells));
  const hc = (n: number) => { if (!n) return ["#f4f5f5", "#c4cbcb"]; const k = n / heatMax; const cs = ["#f9e1e1", "#f1b1b1", "#e57b7b", "#d34545", "#b21010", "#8e0a0a"]; return [cs[Math.min(5, Math.floor(k * 5.99))], k > 0.45 ? "#fff" : "#363d3f"]; };
  const names = SECTOR_ORDER.map(id => d.options.sector.find((s: any) => s.value === id)?.label || id);
  const nat = [
    e.schoolsShare ? [e.schoolsShare >= 0.45 && e.schoolsShare <= 0.55 ? "1 in 2" : pct(e.schoolsShare), "government and aided schools in India reached", `${M(e.schools)} of ${lakh(e.base?.schools)} schools · UDISE+ 2025-26`] : null,
    e.studentsShare ? [pct(e.studentsShare), "of students in those schools", `${M(e.students)} of ${lakh(e.base?.students)} students`] : null,
    d.courtrooms.total ? ["~1 in 4", "courtrooms in India use Adalat AI", `${n0(d.courtrooms.total)} courtrooms, as published`] : null,
    d.publicFunds.total ? [crv(d.publicFunds.total, 0), "of public money unlocked for citizens", `by ${plural(d.publicFunds.orgs, "alumni organisation")}`] : null].filter(Boolean) as string[][];
  return <>
    <Panel hero={<Hero tip={p.tip} k="programme participants" v={`${M(p.total)}+`} s={`people reached, life to date · ${p.reporting} reporting`}
      rows={[{ label: "Education & Learning", value: sv("education_learning"), text: M(sv("education_learning")), onClick: () => set("sector", "education_learning") }, { label: "Health & Well-being", value: sv("health_wellbeing"), text: M(sv("health_wellbeing")), onClick: () => set("sector", "health_wellbeing") },
        { label: "Career Awareness, Skilling and Employability", value: sv("career_skilling"), text: M(sv("career_skilling")), onClick: () => set("sector", "career_skilling") }, { label: "four other sectors", value: other, text: M(other) }]}
      ft={[{ b: String(p.over6M), t: "reach 6M+ each" }, { b: pct(p.top2Share), t: "from 2 sectors" }]} />}>
      <St tip={e.tip} k="students reached" v={M(e.students)} s={<><b>{pct(e.studentsShare)}</b> of govt &amp; aided school students</>} />
      <St tip={e.tip} k="teachers supported" v={M(e.teachers)} s={<><b>{pct(e.teachersShare)}</b> of govt &amp; aided teachers</>} />
      <St tip={e.tip} k="schools reached" v={M(e.schools)} s={<><b>{pct(e.schoolsShare)}</b> of govt &amp; aided schools</>} />
      <St tip={d.health.tip} k="healthcare access" v={M(d.health.value)} s="patients and health beneficiaries" />
      <St tip={d.income.tip} k="income enabled · FY26" v={crv(d.income.total, 0)} red s={`for ${lakh(d.income.people)} people`} />
      <St tip={d.publicFunds.tip} k="government funds unlocked" v={crv(d.publicFunds.total, 0)} s={`by ${plural(d.publicFunds.orgs, "alumni organisation")}`} />
      <St tip={d.pwd.tip} k="persons with disabilities" v={M(d.pwd.total)} s="supported, life to date" />
      <St tip={d.courtrooms.tip} k="justice" v={n0(d.courtrooms.total)} s="courtrooms reached by Adalat AI" />
      <St tip={d.skilled.tip} k="people skilled" v={M(d.skilled.value)} s="youth, farmers & women trained" />
      <St tip={d.income.tip} k="livelihood organisations" v={String(d.income.livelihood)} s={`of ${d.income.reporting} · ${d.income.orgs} report income`} />
    </Panel>

    {nat.length ? <><div className="nath"><h3>at national scale</h3><span>alumni reach compared with India as a whole</span></div>
      <div className="nat">{nat.map(([v, l, s]) => <div key={l}><b>{v}</b><span>{l}</span><i>{s}</i></div>)}</div></> : null}

    <div className="nath"><h3>impact by sector</h3><span>people reached, life to date · each sector’s stand-out result · click a sector to open it</span></div>
    <div className="scards">{SECTOR_ORDER.map(id => p.bySector.find((s: any) => s.id === id)).filter(Boolean).map((s: any) =>
      <button type="button" key={s.id} className="scard" style={{ ["--c" as any]: SECTOR_COL[s.id] }} onClick={() => set("sector", s.id)}><span className="nm">{s.name}</span><span className="v">{M(s.value)}</span><span className="o">people reached · {plural(s.orgs, "organisation")}</span>{d.highlights?.[s.id] ? <span className="hl">{d.highlights[s.id]}</span> : null}</button>)}
      <button type="button" className="scard more" onClick={() => open("all")}><b>all organisations reporting</b><span>see every organisation behind these figures ›</span></button></div>

    <div className="sec">
      <Card span={7} title="what every ₹1 granted has led to" lede="the^delta’s grants compared with what alumni raised, reached, employed and enabled · click a sector to open it" tip={R.tip}>
        <div className="gsum four">{[[x1(R.portfolio.raised), "raised by alumni per ₹1 granted"], [n0(R.portfolio.people), "people reached per ₹1 lakh"], [n0(R.portfolio.jobs), "full-time jobs per ₹1 Cr"], [x1(R.portfolio.income), "income enabled per ₹1 granted"]].map(([v, l]) => <div key={l}><b className="r">{v}</b><span>{l}</span></div>)}</div>
        <table className="t roi"><colgroup><col style={{ width: "36%" }} /><col style={{ width: "13%" }} /><col style={{ width: "12%" }} /><col style={{ width: "15%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup>
          <thead><tr><th>sector</th><th className="n">granted</th><th className="n">raised per ₹1</th><th className="n">people per ₹1 lakh</th><th className="n">jobs per ₹1 Cr</th><th className="n">income per ₹1</th></tr></thead>
          <tbody>{SECTOR_ORDER.map(id => R.sectors.find((s: any) => s.id === id)).filter(Boolean).map((s: any) => <tr key={s.id} className="click" onClick={() => set("sector", s.id)}>
            <td><span className="sq" style={{ background: SECTOR_COL[s.id] }} /><b>{s.name}</b></td><td className="n" data-l="granted">{crv(s.granted / 1e7, 1)}</td><td className="n" data-l="raised per ₹1"><b>{x1(s.raised)}</b></td>
            <td className="n" data-l="people per ₹1 lakh">{n0(s.people)}</td><td className="n" data-l="jobs per ₹1 Cr">{n0(s.jobs)}</td><td className="n" data-l="income per ₹1">{s.income && s.income >= 0.05 ? x1(s.income) : "—"}</td></tr>)}</tbody></table>
        <div className="note">grants: all years to date · funds raised, jobs and income enabled: FY 2025-26, as reported · {R.outcomeOrgs} of {p.reporting} organisations also report outcomes, not just reach</div>
      </Card>
      <Card span={5} title="how reach is spread" lede={`${d.spread.n} organisations reporting · click a band to see them`} tip={d.spread.tip}>
        <div className="gsum">{[[pct(d.spread.top5), "of reach from 5 organisations"], [pct(d.spread.top10), "from the largest 10"], [n0(d.spread.median), "the typical organisation"]].map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
        {d.spread.bands.map((b: any) => <div key={b.key} className="row click" style={{ gridTemplateColumns: "100px minmax(0,1fr) 28px 50px" }} onClick={() => open("reach", b.key)}><span>{b.label}</span><span className="bar g"><b style={{ width: `${(b.n / Math.max(...d.spread.bands.map((x: any) => x.n))) * 100}%` }} /></span><b>{b.n}</b><b style={{ color: "#b21010" }}>{share(b.share)}</b></div>)}
        <div className="note">grey: organisations in each band · red: their share of all reach</div>
        <div className="sub2">the five largest</div>
        {d.reach.slice(0, 5).map((x: any, i: number) => <a key={x.name} className="mv" href={x.id ? `/organisations/${x.id}` : undefined}><span className="rk">{i + 1}</span><span><b>{x.name}</b><em>{x.sector}</em></span><span className="ch">{staff ? M(x.value) : ""}</span></a>)}
      </Card>
      <Card span={12} title="where impact happens, by sector" lede="organisations working in each state · top 10 states · click a cell to see them" tip={{ definition: "Organisations working in each state, by sector, as reported on the Catalysts for Change map.", source: "Catalysts for Change interactive map; organisation directory › Sector", period: "June 2026", coverage: "Top 10 states" }}>
        <table className="hm"><colgroup><col style={{ width: 150 }} />{names.map(n => <col key={n} />)}</colgroup>
          <thead><tr className="full"><th />{names.map(n => <th key={n}>{n}</th>)}</tr><tr className="numh"><th />{names.map((n, i) => <th key={n}>{i + 1}</th>)}</tr></thead>
          <tbody>{d.heat.map((h: any) => <tr key={h.code}><td className="s">{h.name}</td>{h.cells.map((n: number, i: number) => { const [bg, fg] = hc(n); return <td key={i} style={{ background: bg, color: fg }} onClick={() => n && open("statesector", `${h.code}|${SECTOR_ORDER[i]}`)} title={`${h.name} · ${names[i]} · ${n}`}>{n || "·"}</td>; })}</tr>)}</tbody></table>
        <div className="note hm-key">{names.map((n, i) => `${i + 1} ${n}`).join(" · ")}</div>
      </Card>
    </div></>;
}

function Sector({ d, S, open, staff }: any) {
  const e = S.education; const st = Object.fromEntries(S.statesTop.map((x: any) => [x.code, x.n]));
  const tipS = (def: string) => ({ definition: def, source: "Catalysts for Change submissions; grant tracker; organisation directory", period: "As stated", coverage: `${plural(S.orgs, "organisation")} in ${S.name}` });
  const top = S.orgList.slice(0, 4);
  return <>
    <Panel hero={<Hero tip={d.participants.tip} k="participants reached" v={M(S.participants)} s={`people reached by ${plural(S.reporting, "organisation")} · ${share(S.share)} of all`}
      rows={top.map((o: any) => ({ label: o.name, value: o.value || 0, text: staff ? M(o.value) : "" }))} ft={[{ b: String(S.orgs), t: "organisations", onClick: () => open("sector", S.id) }, { b: String(S.reporting), t: "reporting" }, { b: String(S.states), t: "states" }]} />}>
      <St tip={tipS("Grant money the^delta paid to organisations in this sector.")} k="capital disbursed to this sector" v={crv(S.disbursed / 1e7, 2)} red s={<>to {plural(S.funded, "organisation")} · <b>{share(S.disbursedShare)}</b> of all</>} />
      <St tip={tipS("Combined income and grants raised in FY 2025-26, as reported.")} k="capital raised in this sector" v={crv(S.raised, 0)} s={<>FY 2025-26 · <b>{share(S.raisedShare)}</b> of all raised</>} />
      <St tip={tipS("Full-time employees, 31 May 2026.")} k="full-time employees" v={n0(S.ft)} s={<><b>{share(S.ftShare)}</b> of portfolio jobs</>} />
      <St tip={tipS("Part-time employees, kept separate from full-time.")} k="part-time employees" v={n0(S.pt)} s={<><b>{share(S.ptShare)}</b> of portfolio part-time staff</>} />
      <St tip={tipS("Organisations in this sector, by programme.")} k="organisations in this sector" v={String(S.orgs)} onClick={() => open("sector", S.id)} s={S.programmes.filter((x: any) => x.n).map((x: any) => `${({ incubator: "incubator", accelerator: "accelerator", pragati: "pragati" } as any)[x.p] || x.p} ${x.n}`).join(" · ")} />
      <St tip={d.income.tip} k="income enabled · FY26" v={S.incomeEnabled >= 0.05 ? crv(S.incomeEnabled, 1) : "—"} grey={S.incomeEnabled < 0.05} s={S.incomeEnabled >= 0.05 ? `${S.livelihood} of ${S.reporting} run a livelihood intervention` : "none reported in this sector"} />
      <St tip={d.publicFunds.tip} k="government funds unlocked" v={S.publicFunds.total ? crv(S.publicFunds.total, 0) : "—"} grey={!S.publicFunds.total} s={S.publicFunds.total ? S.publicFunds.names.join(", ") : "none reported in this sector"} />
      <St tip={d.participants.tip} k="largest single reach" v={S.largest ? M(S.largest.value) : "—"} s={S.largest ? <>{S.largest.name} · <b>{pct(S.largest.share)}</b> of the sector</> : ""} />
      <St tip={tipS("Organisations with at least one woman founder, of those with founder gender recorded.")} k="women-led organisations" v={String(S.womenLed)} s={<>of {S.genderKnown} with founder data · <b>{pct(S.womenLed / (S.genderKnown || 1))}</b></>} />
      <St tip={tipS("States where organisations in this sector run programmes.")} k="states reached" v={String(S.states)} s={`most: ${S.statesTop.slice(0, 2).map((x: any) => x.name).join(", ") || "—"}`} />
    </Panel>
    <div className="sec">
      <Card span={8} title={<><span className="nc">{S.name}</span> outcomes</>} lede={e ? `reach of the ${e.orgs} organisations working with school systems, overlap removed (${pct(e.overlap)}), compared with government and aided schools in India` : "each organisation’s own measures, shown side by side, never added together"} tip={e ? d.education.tip : tipS("Each organisation's own measures, side by side.")}>
        {e ? <div className="outg">{[[M(e.schools), "schools reached", `${pct(e.schoolsShare)} of govt & aided schools`], [M(e.students), "students reached", `${pct(e.studentsShare)} of their students`], [M(e.teachers), "teachers supported", `${pct(e.teachersShare)} of their teachers`], [M(e.leaders), "school leaders supported", "heads and principals"]].map(([v, l, s]) => <div key={l}><b>{v}</b><span>{l}</span><em>{s}</em></div>)}</div>
          : (S.outcomes || []).length ? <div className="outg">{S.outcomes.map((m: any, i: number) => <div key={i}><b>{/income/i.test(m.label) ? crv(m.value, 1) : measureVal(m)}</b><span>{m.label.replace(" (₹ Cr)", "")}</span><em>{m.org}</em></div>)}</div> : <div className="empty-note">No measures reported yet.</div>}
      </Card>
      <Card span={4} title="this sector vs the portfolio" lede="share of the whole portfolio" tip={tipS("This sector's share of the whole portfolio on each measure.")}>
        {S.compare.map((x: any) => <div key={x.label} className="row" style={{ gridTemplateColumns: "minmax(0,1fr) 100px 46px" }}><span>{x.label.toLowerCase()}</span><span className="bar"><b style={{ width: `${(x.value || 0) * 100}%` }} /></span><b>{share(x.value)}</b></div>)}
      </Card>
      <Card span={6} title="organisations in this sector" lede="by people reached · each one’s own lead measure · click to open" tip={d.participants.tip}>
        {S.orgList.map((o: any, i: number) => <a key={o.id} className="mv" href={`/organisations/${o.id}`}><span className="rk">{i + 1}</span><span><b>{o.name}</b><em>{o.lead ? `${measureVal(o.lead)} ${o.lead.label.toLowerCase()}` : ""}</em></span><span className="ch">{staff ? M(o.value) : ""}</span></a>)}
        {S.orgs > S.orgList.length ? <button className="linkish" style={{ marginTop: 8 }} onClick={() => open("sector", S.id)}>all {S.orgs} organisations ›</button> : null}
      </Card>
      <Card span={6} title="where this sector works" lede="organisations working in each state · click a state" tip={tipS("States where organisations in this sector run programmes, as reported.")}>
        <div className="mapw"><IndiaMap counts={st} height={300} onPick={c => st[c] && open("state", c)} />
          <div>{S.statesTop.slice(0, 10).map((x: any) => <div key={x.code} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 80px 24px" }} onClick={() => open("state", x.code)}><span>{x.name}</span><span className="bar"><b style={{ width: `${(x.n / S.statesTop[0].n) * 100}%` }} /></span><b>{x.n}</b></div>)}<Legend scale={SC} /></div></div>
      </Card>
      <Card span={12} title="funding into this sector" lede="capital disbursed by programme or stream · organisations funded" tip={tipS("Capital disbursed to organisations in this sector, by programme or funding stream.")}>
        {S.funding.map((x: any, i: number) => <div key={x.stream} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,2fr) 90px 110px" }} onClick={() => open("stream", x.stream)}><span>{x.stream}</span><span className={`bar${i ? " g" : ""}`}><b style={{ width: `${(x.amount / S.funding[0].amount) * 100}%` }} /></span><b>{crv(x.amount / 1e7, 2)}</b><span style={{ textAlign: "right", color: "#8b9192" }}>{plural(x.orgs, "organisation")}</span></div>)}
      </Card>
    </div></>;
}
