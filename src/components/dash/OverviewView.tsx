"use client";
import { useState } from "react";
import PINFO from "../../../data/programme-info.json";
import { IndiaMap, Legend, ProgrammeTabs, FilterBar, Drill, DrillReq, useFilters, useData, cr, crv, usd, usdCr, n0, pct, big, plural, SC, SC2, SECTOR_COL, SECTOR_ORDER, LoadError, Skeleton, PageHead, PrintFoot, St, Card, Info, Hero, Panel, FILTER_KEYS } from "./ui";
const CCOL = ["#ffffff", "#f2c7c7", "#e58f8f", "#d65c5c", "#c43a3a"];
const GCOL = ["#363d3f", "#6e7475", "#9aa0a1", "#c4cbcb"];

export function OverviewView({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, stale, retry } = useData<any>("/api/dashboard/overview", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [drill, setDrill] = useState<DrillReq>(null);
  const [pop, setPop] = useState<string | null>(null);
  const [award, setAward] = useState<string | null>(null);
  const [allAw, setAllAw] = useState(false);
  const open = (kind: string, key = "") => setDrill({ kind, key });
  if (err) return <LoadError err={err} retry={retry} />;
  /* never show another selection's figures as if they were current */
  if ((!d || stale) && loading) return <Skeleton />;
  if (!d || d.empty) return <div className="dash"><div className="errbox">No register has been imported yet. An Admin can import it from Settings › Import register.</div></div>;
  const c = d.capital, st = d.status, fo = d.founders, cc = d.catalytic;
  const work = Object.fromEntries(d.maps.work.map((s: any) => [s.code, s.n]));
  const popS = pop ? d.maps.work.find((s: any) => s.code === pop) : null;
  const aw = award ? d.awards.top.find((a: any) => a.award === award) : null;
  const progs = d.supported.programmes.filter((p: any) => p.n).length;
  const progName = d.options.programme.find((p: any) => p.value === f.programme)?.label || "this programme";
  const coh = f.programme ? (d.cohortTable || []).filter((x: any) => x.programmeId === f.programme) : [];
  const tree = [...d.sectors].filter((s: any) => s.n).sort((a: any, b: any) => b.n - a.n);
  const inc = d.cohorts.incubator.filter((x: any) => x.multiplier != null).map((x: any, i: number) => ({ ...x, _i: i })).sort((a: any, b: any) => String(a.startIso || "9999").localeCompare(String(b.startIso || "9999")) || a._i - b._i);
  const mxM = Math.max(1, ...inc.map((x: any) => x.multiplier));
  const ct = d.cohortTable || [];
  const mxC = Math.max(1, ...ct.map((x: any) => x.multiplier || 0));
  const groups = d.groups?.list || [];
  const stages = d.journey.filter((j: any) => j.orgs);
  const avgGrant = c.orgsFunded ? c.total / c.orgsFunded : null;
  /* the key figures, the same on every page; the grant multiplier is measured for the incubator only */
  const tiles = <>
    <St tip={d.supported.tip} k="organisations supported" v={n0(d.supported.n)} s={f.programme ? `of ${n0(d.header?.total)} in the portfolio` : `${plural(progs, "programme")} · 7 sectors`} onClick={() => open("all")} />
    <St tip={st.tip} k="still operating" v={n0(st.operating)} s={<>{st.universe < d.supported.n ? `${n0(st.universe)} of ${n0(d.supported.n)} have a status on record` : `${pct(st.pct)} of ${n0(st.universe)}`} · <span className="rd lk" onClick={e => { e.stopPropagation(); open("status", "closed"); }}>{n0(st.closed)} shut down</span></>} />
    <St tip={fo.tip} k="founders" v={n0(fo.total)} s={<>{pct(fo.womenPct)} women · {fo.trans} trans · {fo.lgbtqia} LGBTQIA+</>} />
    <St tip={d.raised.tip} k="capital raised by alumni" v={crv(d.raised.total)} s={<>{usdCr(d.raised.total)} · FY 2025-26</>} />
    <St tip={d.participants.tip} k="programme participants" v={big(d.participants.total, true)} s="life to date" />
    <St tip={d.employees.tipFt} k="employees" v={n0(d.employees.ft)} s={`full-time · + ${n0(d.employees.pt)} part-time`} />
    {!f.programme || f.programme === "incubator" ? <St tip={d.multiplier.tip} k="grant multiplier" v={d.multiplier.value != null ? `${d.multiplier.value.toFixed(2)}x` : "—"} red s="incubator · raised per ₹1 granted" />
      : <St tip={c.tip} k="grant per organisation" v={avgGrant != null ? cr(avgGrant) : "—"} s={c.programmeOnly ? "not recorded by organisation" : `average across ${plural(c.orgsFunded, "organisation")}`} />}
    <St tip={d.awards.tip} k="awards" v={n0(d.awards.total)} s={`won by ${plural(d.awards.orgs, "organisation")}`} />
    <St tip={d.firstCheque.tip} k="first cheque" v="—" grey s="needs one field in the register" />
  </>;
  const awardsCard = (span: number) => <Card span={span} title="recognised for creating change" lede={`${n0(d.awards.total)} awards · ${d.awards.top.length} named · click one to see ${staff ? "the founders" : "the organisations"}`} tip={d.awards.tip}>
    <div style={{ position: "relative" }}><div className={allAw ? "awlist" : ""}>{(allAw ? d.awards.top : d.awards.top.slice(0, 8)).map((a: any, i: number) => <div key={a.award} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 70px 28px" }} onClick={() => setAward(award === a.award ? null : a.award)}><span>{a.award}</span><span className={`bar${award !== a.award ? " g" : ""}`}><b style={{ width: `${(a.n / d.awards.top[0].n) * 100}%` }} /></span><b>{a.n}</b></div>)}</div>
      {d.awards.top.length > 8 ? <button type="button" className="morebtn" onClick={() => setAllAw(!allAw)}>{allAw ? "show fewer ↑" : `see all ${d.awards.top.length} awards ↓`}</button> : null}
      {aw ? <div className="pop" style={{ right: 0, top: 0 }}><button className="x" onClick={() => setAward(null)} aria-label="Close">×</button><h4>{aw.award}</h4><div className="cnt">{plural(aw.n, staff ? "founder" : "award")}</div>
        <ul>{aw.people.map((p: any, i: number) => <li key={i}><span>{staff && p.founder ? p.founder : p.org}</span><em>{staff && p.founder ? p.org : p.year}</em></li>)}</ul></div> : null}</div>
  </Card>;
  /* grants by stream for the headline bar: the three largest, then the rest together */
  const gStreams = (() => { const xs = [...c.streams].sort((a: any, b: any) => b.value - a.value); const top = xs.slice(0, 3); const rest = xs.slice(3).reduce((t: number, x: any) => t + x.value, 0); return rest ? [...top, { name: "other streams", value: rest }] : top; })();
  return <div className="dash">
    <PageHead title="our portfolio at a glance" sub={`${plural(d.supported.n, "social enterprise")} · 7 sectors · ${plural(progs, "programme")}`} at={d.header.importedAt} f={f} options={d.options}>
      <ProgrammeTabs options={d.options} value={f.programme} onChange={v => set("programme", v)} />
      <FilterBar options={d.options} f={f} set={set} hide={["programme"]} />
      {f.programme ? <ProgrammeAbout id={f.programme} name={(d.options.programme || []).find((p: any) => p.value === f.programme)?.label || f.programme} d={d} /> : null}
    </PageHead>

    {/* one header panel: the headline on the left, the key figures beside it (no stacked blocks) */}
    {!f.programme ? <Panel hero={<Hero tip={cc.tip} k="catalytic capital unlocked" v={cr(cc.total)} s={<>{usd(cc.total)} · total grants raised by the^delta’s social entrepreneurship team to support organisations{Object.entries(f).some(([, v]) => v) ? <><br /><b>a portfolio total · the filters don’t change it</b></> : null}</>}
        rows={[...cc.byEntity.filter((e: any) => e.key !== "Not attributed"), ...cc.byEntity.filter((e: any) => e.key === "Not attributed")].map((e: any) => ({ label: e.key === "Not attributed" ? "entity not recorded" : e.key === "AIC" ? "AIC N/Core" : e.key === "TNF" ? "The/Nudge Foundation" : e.key === "NLF" ? "Nudge Lifeskills Foundation" : e.key, value: e.value, text: cr(e.value) }))}
        ft={[{ b: n0(cc.rows), t: "receipts" }, { b: plural(progs, "programme").split(" ")[0], t: "programmes" }]} />}>
      <St tip={c.tip} k="grants disbursed" v={cr(c.total)} red s={<>{usd(c.total)}<br />{n0(c.grants)} grants · <span className="lk" onClick={e => { e.stopPropagation(); open("funded"); }}>{plural(c.orgsFunded, "organisation")}</span></>} />
      {tiles}
    </Panel>
    : <Panel hero={<Hero tip={c.tip} k={`grants disbursed · ${progName.toLowerCase()}`} v={cr(c.total)} s={c.programmeOnly ? <>{usd(c.total)} · programme total · the grant tracker has no grant-by-grant record for this programme</> : <>{usd(c.total)} · {n0(c.grants)} grants to <span className="lk" onClick={() => open("funded")}>{plural(c.orgsFunded, "organisation")}</span></>}
        rows={(stages.length > 1 ? stages.map((j: any) => ({ label: `${j.stage.toLowerCase()} · ${plural(j.orgs, "organisation")}`, value: j.amount, text: cr(j.amount), onClick: () => open("stage", j.key) }))
          : d.donors.slice(0, 5).map((x: any) => ({ label: x.donor, value: x.value, text: cr(x.value), onClick: () => set("funder", x.donor) })))}
        ft={[{ b: n0(coh.length), t: "cohorts" }, { b: c.programmeOnly ? "—" : n0(c.donors), t: "donors" }, { b: avgGrant != null && !c.programmeOnly ? cr(avgGrant) : "—", t: "per organisation" }]} />}>
      <St tip={d.supported.tip} k="cohorts" v={n0(coh.length)} s={!coh.length ? "none recorded" : coh.some((x: any) => x.start) ? <>{coh.find((x: any) => x.start)?.start} to {[...coh].reverse().find((x: any) => x.start)?.end || "today"}</> : plural(d.supported.n, "organisation")} />
      {tiles}
    </Panel>}
    {d.filtered && !d.supported.n ? <div className="errbox"><b>No organisations match these filters.</b> <button type="button" className="linkish" onClick={() => FILTER_KEYS.forEach(k => set(k, undefined))}>reset all</button></div> : null}

    <div className="sec">
      {!f.programme ? <>
        <Card span={12} title="funding journey" lede="organisations funded at each stage · amount disbursed at that stage · click a stage to see them" tip={{ definition: "Organisations that received at least one disbursed grant at each stage; an organisation funded at several stages appears in each.", source: "Grant tracker", period: "All grants to date", coverage: `${c.grants} grants · ${c.orgsFunded} organisations` }}>
          <div className="steps">{d.journey.map((j: any) => <button type="button" key={j.key} className="stp" onClick={() => open("stage", j.key)}><div className="p">{j.programme.toLowerCase()} · {j.stage.toLowerCase()}</div><div className="n">{j.orgs}</div><div className="a">{cr(j.amount)}</div><div className="f">{j.from}</div></button>)}</div>
        </Card>
        <Card span={8} title="cohort performance" lede={`incubator grant multiplier by cohort · red: above the portfolio average of ${d.cohorts.average?.toFixed(2)}x`} tip={d.multiplier.tip}>
          {inc.length ? <><div className="cohc" style={{ ["--n" as any]: inc.length }}>{inc.map((x: any) => <div key={x.cohort} title={`${x.cohort}${x.year ? ` · ${x.year}` : ""}: ${x.orgs} organisations, ${x.multiplier.toFixed(2)}x`}><span className="m">{x.multiplier.toFixed(1)}x</span><span className="b" style={{ height: `${(x.multiplier / mxM) * 120}px`, background: x.multiplier >= (d.cohorts.average || 0) ? "#b21010" : "#d5d9d9" }} /></div>)}</div>
            <div className="cohl" style={{ ["--n" as any]: inc.length }}>{inc.map((x: any) => <span key={x.cohort}><b>{x.cohort}</b><i>{x.year || "year not recorded"}</i><i>{plural(x.orgs, "org")}</i></span>)}</div></> : <div className="empty-note">No cohort multipliers for these filters.</div>}
        </Card>
        {awardsCard(4)}
      </> : coh.length ? <CohortTable rows={coh} prog={progName} incubator={f.programme === "incubator"} avg={d.cohorts.average} open={open} /> : null}

      <Card span={4} title="organisations by sector" lede="each organisation counted once, in its main sector" tip={{ definition: "Each organisation counts in one sector only: its Catalysts for Change sector, or the directory's sector where there is no Catalysts profile. Other areas an organisation ticked in its July 2026 submission appear under 'see also' and are never added to a sector's count.", source: "Organisation directory › Sector; Catalysts for Change submissions › area of work", period: "As recorded", coverage: `${tree.reduce((t: number, s: any) => t + s.n, 0)} organisations` }}>
        <div className="sbars">{(() => { const mx = Math.max(1, ...tree.map((t: any) => t.n)); return tree.map((s: any) =>
          <div key={s.id} className={`row click${f.sector && f.sector !== s.id ? " dim" : ""}`} style={{ gridTemplateColumns: "minmax(0,1fr) 90px 30px" }} onClick={() => open("sector", s.id)} title={`see the organisations in ${s.name}`}>
            <span><i className="sq" style={{ background: SECTOR_COL[s.id] }} />{s.name}</span>
            <span className="bar"><b style={{ width: `${(s.n / mx) * 100}%`, background: SECTOR_COL[s.id] }} /></span>
            <b>{s.n}</b></div>); })()}</div>
        <div className="note">many organisations work in overlapping sectors · click on each sector to see more</div>
      </Card>
      <Card span={4} title="who alumni serve" lede={`named in the books · ${d.groups.known} of ${d.supported.n} organisations · click to filter`} tip={d.groups.tip}>
        {groups.length ? groups.map((g: any, i: number) => <div key={g.id} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 70px 30px" }} onClick={() => set("group", f.group === g.id ? undefined : g.id)}><span>{g.label}</span><span className="bar g"><b style={{ width: `${(g.n / groups[0].n) * 100}%` }} /></span><b>{g.n}</b></div>)
          : <div className="empty-note">No participant groups named for these organisations.</div>}
      </Card>
      {!f.programme ? <Card span={4} title="who funds the grants" lede={`grants disbursed by donor · top ${Math.min(8, d.donors.length)} of ${c.donors} · click to filter`} tip={{ definition: "Grants disbursed, by the donor named on each grant.", source: "Grant tracker", period: "All grants to date", coverage: `${c.donors} donors` }}>
        {d.donors.slice(0, 8).map((x: any, i: number) => <div key={x.donor} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 70px 78px" }} onClick={() => set("funder", f.funder === x.donor ? undefined : x.donor)}><span>{x.donor}</span><span className="bar g"><b style={{ width: `${(x.value / d.donors[0].value) * 100}%` }} /></span><b>{cr(x.value)}</b></div>)}
      </Card> : awardsCard(4)}

      <Card span={6} title="where alumni work" lede={`states where alumni run programmes · ${d.maps.work.length} states & UTs · ${d.maps.pan.length} across India · click a state`} tip={{ definition: "States where alumni organisations run programmes, as they reported. Head offices are shown separately.", source: "Catalysts for Change interactive map", period: "June 2026", coverage: `${d.maps.geoRecorded} organisations` }}>
        <div className="mapw" style={{ position: "relative" }}><IndiaMap counts={work} height={280} selected={pop || f.state} onPick={code => setPop(work[code] ? code : null)} />
          <div>{d.maps.work.slice(0, 8).map((s: any) => <div key={s.code} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 80px 30px" }} onClick={() => setPop(s.code)}><span>{s.name}</span><span className="bar"><b style={{ width: `${(s.n / d.maps.work[0].n) * 100}%` }} /></span><b>{s.n}</b></div>)}<Legend scale={SC} /></div>
          {popS ? <div className="pop" style={{ left: 12, top: 12 }}><button className="x" onClick={() => setPop(null)} aria-label="Close">×</button><h4>{popS.name}</h4><div className="cnt">{plural(popS.n, "organisation")}{d.maps.pan.length ? ` + ${d.maps.pan.length} across India` : ""}</div>
            <ul>{popS.orgs.slice(0, 8).map((o: string) => <li key={o}>{o}</li>)}</ul><button className="linkish" style={{ marginTop: 6 }} onClick={() => open("state", popS.code)}>{popS.n > 8 ? `+ ${popS.n - 8} more · open the list ›` : "open the list ›"}</button></div> : null}</div>
      </Card>
      <Card span={6} title="where alumni are headquartered" lede={`head office only · ${d.maps.hqRecorded} of ${d.supported.n} recorded${d.maps.top3Share != null ? ` · 3 states hold ${pct(d.maps.top3Share)}` : ""}`} tip={{ definition: "Head office of each organisation, shown apart because head office is not where the work happens. Where a signed MoU or grant letter gives the registered office, that is used.", source: "Organisation directory › Headquarters; N/12 MoUs", period: "As recorded", coverage: `${d.maps.hqRecorded} organisations` }}>
        <div className="mapw"><IndiaMap counts={Object.fromEntries(d.maps.hq.map((s: any) => [s.code, s.n]))} scale={SC2} height={280} onPick={code => open("hq", code)} />
          <div>{d.maps.hq.slice(0, 8).map((s: any) => <div key={s.code} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 80px 30px" }} onClick={() => open("hq", s.code)}><span>{s.name}</span><span className="bar g"><b style={{ width: `${(s.n / d.maps.hq[0].n) * 100}%` }} /></span><b>{s.n}</b></div>)}<Legend scale={SC2} /></div></div>
      </Card>
    </div>
    <PrintFoot />
    <Drill req={drill} f={f} onClose={() => setDrill(null)} />
  </div>;
}

/* a programme's cohorts as compact cards: name, dates and the three numbers that matter; click a card for its organisations */
function CohortTable({ rows, prog, incubator, avg, open }: { rows: any[]; prog: string; incubator: boolean; avg: number | null; open: (k: string, key?: string) => void }) {
  const shown = [...rows.filter(r => r.startIso).sort((a, b) => a.startIso.localeCompare(b.startIso)), ...rows.filter(r => !r.startIso)];
  const short = (r: any) => (r.programmeId === "pragati" ? `${(r.startIso || "").slice(0, 4) || r.code} cohort` : r.name ? r.name.replace(/^(Incubator|Accelerator) /, "") : `cohort ${r.code}`);
  const span = (r: any) => { if (!r.start) return ""; const [m1, y1] = r.start.split(" "); if (!r.end) return `${r.start} – ongoing`; const [m2, y2] = r.end.split(" "); return y1 === y2 ? `${m1}–${m2} ${y1}` : `${m1} ${y1.slice(2)} – ${m2} ${y2.slice(2)}`; };
  return <Card span={12} title={`${prog.toLowerCase()} cohorts`} lede={`${plural(rows.length, "cohort")} · click a cohort to see its organisations`}
    tip={{ definition: "Each cohort, when it ran, how many organisations it held and what was granted to them. A grant counts in the cohort named on its grant-tracker row.", source: "Master register › COHORT TIMELINE and programme memberships; grant tracker", period: "All cohorts to date", coverage: `${rows.length} cohorts` }}>
    <div className="cgrid">{shown.map(r => <button type="button" key={r.key} className="ccd" disabled={!r.linked} onClick={() => r.linked && open("cohort", r.key)} title={r.names?.length ? r.names.join(" · ") : undefined}>
      <div className="h"><b>{short(r)}</b>{r.programmeId === "incubator" || r.programmeId === "accelerator" ? <span className="code">{r.code}</span> : null}</div>
      {span(r) ? <div className="d">{span(r)}</div> : null}
      <div className="n"><span><b>{r.orgs || "—"}</b>organisations</span><span><b>{r.grants ? cr(r.grants) : "—"}</b>granted</span>
        {incubator ? <span><b className={r.multiplier != null && avg != null && r.multiplier >= avg ? "rd" : ""}>{r.multiplier != null ? `${r.multiplier.toFixed(2)}x` : "—"}</b>multiplier</span> : null}</div>
      {r.closed ? <div className="x">{r.closed} shut down</div> : null}
    </button>)}</div>
    {incubator && avg != null ? <div className="note">multiplier in red: above the portfolio average of {avg.toFixed(2)}x</div> : null}
  </Card>;
}

/* a short description at the top of each programme tab: the team's own words (data/programme-info.json), then the facts from the data */
function ProgrammeAbout({ id, name, d }: { id: string; name: string; d: any }) {
  const info = (PINFO as any)[id] || {};
  const coh = (d.cohortTable || []).filter((r: any) => r.programmeId === id);
  const yrs = coh.map((r: any) => r.startIso && r.startIso.slice(0, 4)).filter(Boolean).sort();
  const when = yrs.length ? (yrs[0] === yrs[yrs.length - 1] ? `in ${yrs[0]}` : `from ${yrs[0]} to ${yrs[yrs.length - 1]}`) : "";
  const top = [...(d.sectors || [])].filter((x: any) => x.n).sort((a: any, b: any) => b.n - a.n)[0];
  const facts = [`${plural(Math.max(coh.length, 1), "cohort")}${when ? ` ${when}` : ""}`, plural(d.supported.n, "organisation"), d.capital.total ? `${cr(d.capital.total)} in grants` : null, top ? `most in ${top.name}` : null].filter(Boolean).join(" · ");
  return <section className="pabout"><h2>about {name}</h2>{info.about ? <p title={info.source ? `source: ${info.source}` : undefined}>{info.about}</p> : null}<p className="facts">{facts}</p></section>;
}
