"use client";
import { useState } from "react";
import { Info, IndiaMap, Legend, SectorTabs, FilterBar, Drill, DrillReq, useFilters, useData, cr, crv, n0, pct, big, plural, SC, SC2, SECTOR_COL, LoadError, Skeleton, PageHead, PrintFoot, Hero, St, Panel, Card } from "./ui";

export function OverviewView({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, stale, retry } = useData<any>("/api/dashboard/overview", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [drill, setDrill] = useState<DrillReq>(null);
  const [pop, setPop] = useState<string | null>(null);
  const [award, setAward] = useState<string | null>(null);
  const open = (kind: string, key = "") => setDrill({ kind, key });
  if (err) return <LoadError err={err} retry={retry} />;
  /* never show another selection's figures as if they were current */
  if ((!d || stale) && loading) return <Skeleton />;
  if (!d || d.empty) return <div className="dash"><div className="errbox">No register has been imported yet. An Admin can import it from Settings › Import register.</div></div>;
  const c = d.capital, st = d.status, fo = d.founders;
  const work = Object.fromEntries(d.maps.work.map((s: any) => [s.code, s.n]));
  const popS = pop ? d.maps.work.find((s: any) => s.code === pop) : null;
  const aw = award ? d.awards.top.find((a: any) => a.award === award) : null;
  const progs = d.supported.programmes.filter((p: any) => p.n).length;
  const tree = [...d.sectors].filter((s: any) => s.n).sort((a: any, b: any) => b.n - a.n);
  const inc = d.cohorts.incubator.filter((x: any) => x.multiplier != null);
  const mxM = Math.max(1, ...inc.map((x: any) => x.multiplier));
  return <div className="dash">
    <PageHead title="our portfolio at a glance" sub={`${plural(d.supported.n, "social enterprise")} · 7 sectors · ${plural(progs, "programme")}`} at={d.header.importedAt} f={f} options={d.options}>
      <SectorTabs options={d.options} value={f.sector} onChange={v => set("sector", v)} />
      <FilterBar options={d.options} f={f} set={set} />
    </PageHead>

    <Panel hero={<Hero tip={c.tip} k="capital disbursed" v={cr(c.total)} s="paid to alumni organisations, to date"
      rows={c.streams.map((s: any) => ({ label: s.name, value: s.value, text: cr(s.value, 1), onClick: () => open("stream", s.name) }))}
      ft={[{ b: n0(c.grants), t: "grants" }, { b: n0(c.orgsFunded), t: "organisations", onClick: () => open("funded") }, { b: n0(c.donors), t: "donors" }]} />}>
      <St tip={d.supported.tip} k="organisations supported" v={n0(d.supported.n)} s={`${plural(progs, "programme")} · 7 sectors`} onClick={() => open("all")} />
      <St tip={st.tip} k="still operating" v={n0(st.operating)} s={<><b>{pct(st.pct)}</b> of {n0(st.universe)} · <span className="rd lk" onClick={() => open("status", "closed")}>{n0(st.closed)} shut down</span></>} />
      <St tip={fo.tip} k="founders" v={n0(fo.total)} s={<><b>{pct(fo.womenPct)} women</b> · {fo.trans} trans<br /><b>{fo.lgbtqia} LGBTQIA+</b>{fo.genderKnown ? ` · ${n0(fo.womenLed)} women-led organisations` : ""}</>} />
      <St tip={d.raised.tip} k="capital raised by alumni" v={crv(d.raised.total, 0)} s={`FY 2025-26 · ${d.raised.n} reporting`} />
      <St tip={d.firstCheque.tip} k="first cheque" v="—" grey s="needs one field in the register" />
      <St tip={d.participants.tip} k="programme participants" v={big(d.participants.total, true)} s={`life to date · ${d.participants.categories.slice(0, 2).map((x: any) => `${x.label.split(" ")[0].toLowerCase()} ${big(x.value)}`).join(", ")}`} />
      <St tip={d.employees.tipFt} k="full-time employees" v={n0(d.employees.ft)} s={`${d.employees.n} organisations · 31 May 2026`} />
      <St tip={d.employees.tipPt} k="part-time employees" v={n0(d.employees.pt)} s={`${pct(d.employees.pt / (d.employees.ft + d.employees.pt || 1))} of all staff`} />
      <St tip={d.multiplier.tip} k="incubator grant multiplier" v={d.multiplier.value != null ? `${d.multiplier.value.toFixed(1)}x` : "—"} red s="raised per ₹1 granted, year after" />
      <St tip={d.awards.tip} k="awards & recognitions" v={n0(d.awards.total)} s={`won by ${plural(d.awards.orgs, "organisation")}`} />
    </Panel>
    {d.filtered && !d.supported.n ? <div className="errbox"><b>No organisations match these filters.</b> <button type="button" className="linkish" onClick={() => (["sector", "programme", "cohort", "state", "org"] as const).forEach(k => set(k, undefined))}>reset all</button></div> : null}

    <div className="sec">
      <Card span={12} title="funding journey" lede="organisations funded at each stage · amount disbursed at that stage · click a stage to see them" tip={{ definition: "Organisations that received at least one disbursed grant at each stage; an organisation funded at several stages appears in each.", source: "Grant tracker", period: "All grants to date", coverage: `${c.grants} grants · ${c.orgsFunded} organisations` }}>
        <div className="steps">{d.journey.map((j: any) => <button type="button" key={j.key} className="stp" onClick={() => open("stage", j.key)}><div className="p">{j.programme.toLowerCase()} · {j.stage.toLowerCase()}</div><div className="n">{j.orgs}</div><div className="a">{cr(j.amount)}</div><div className="f">{j.from}</div></button>)}</div>
      </Card>
      <Card span={6} title="where alumni work" lede={`states where alumni run programmes · ${d.maps.work.length} states & UTs · ${d.maps.pan.length} work across India · click a state`} tip={{ definition: "States where alumni organisations run programmes, as they reported. Head offices are shown separately.", source: "Catalysts for Change interactive map", period: "June 2026", coverage: `${d.maps.geoRecorded} organisations` }}>
        <div className="mapw" style={{ position: "relative" }}><IndiaMap counts={work} height={300} selected={pop || f.state} onPick={code => setPop(work[code] ? code : null)} />
          <div>{d.maps.work.slice(0, 10).map((s: any) => <div key={s.code} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 30px" }} onClick={() => setPop(s.code)}><span>{s.name}</span><span className="bar"><b style={{ width: `${(s.n / d.maps.work[0].n) * 100}%` }} /></span><b>{s.n}</b></div>)}<Legend scale={SC} /></div>
          {popS ? <div className="pop" style={{ left: 12, top: 12 }}><button className="x" onClick={() => setPop(null)} aria-label="Close">×</button><h4>{popS.name}</h4><div className="cnt">{plural(popS.n, "organisation")}{d.maps.pan.length ? ` + ${d.maps.pan.length} across India` : ""}</div>
            <ul>{popS.orgs.slice(0, 8).map((o: string) => <li key={o}>{o}</li>)}</ul><button className="linkish" style={{ marginTop: 6 }} onClick={() => open("state", popS.code)}>{popS.n > 8 ? `+ ${popS.n - 8} more · open the list ›` : "open the list ›"}</button></div> : null}</div>
      </Card>
      <Card span={6} title="where alumni are headquartered" lede={`head office only · ${d.maps.hqRecorded} of ${d.supported.n} recorded${d.maps.top3Share != null ? ` · 3 states hold ${pct(d.maps.top3Share)}` : ""}`} tip={{ definition: "Head office of each organisation, shown apart because head office is not where the work happens.", source: "Organisation directory › Headquarters", period: "As recorded", coverage: `${d.maps.hqRecorded} organisations` }}>
        <div className="mapw"><IndiaMap counts={Object.fromEntries(d.maps.hq.map((s: any) => [s.code, s.n]))} scale={SC2} height={300} onPick={code => open("hq", code)} />
          <div>{d.maps.hq.slice(0, 10).map((s: any) => <div key={s.code} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 30px" }} onClick={() => open("hq", s.code)}><span>{s.name}</span><span className="bar g"><b style={{ width: `${(s.n / d.maps.hq[0].n) * 100}%` }} /></span><b>{s.n}</b></div>)}<Legend scale={SC2} /></div></div>
      </Card>
      <Card span={5} title="organisations by sector" lede="the seven Catalysts for Change sectors · click to filter the page" tip={{ definition: "Organisations by their Catalysts for Change sector.", source: "Organisation directory › Sector", period: "As recorded", coverage: `${tree.reduce((t: number, s: any) => t + s.n, 0)} organisations` }}>
        <div className="tree">{tree.map((s: any, i: number) => <button type="button" key={s.id} className={`tc${f.sector && f.sector !== s.id ? " dim" : ""}`} style={{ background: SECTOR_COL[s.id], gridColumn: `span ${i < 2 ? 2 : 1}` }} onClick={() => set("sector", f.sector === s.id ? undefined : s.id)}><b>{s.n}</b><span>{s.name}</span><em>{Math.round((s.n / (s.total || 1)) * 100)}%</em></button>)}</div>
      </Card>
      <Card span={4} title="who funds the grants" lede={`capital disbursed by donor · top ${d.donors.length} of ${c.donors}`} tip={{ definition: "Capital disbursed, by the donor named on each grant.", source: "Grant tracker", period: "All grants to date", coverage: `${c.donors} donors` }}>
        {d.donors.map((x: any, i: number) => <div key={x.donor} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 82px" }} onClick={() => open("donor", x.donor)}><span>{x.donor}</span><span className={`bar${i ? " g" : ""}`}><b style={{ width: `${(x.value / d.donors[0].value) * 100}%` }} /></span><b>{cr(x.value)}</b></div>)}
        {d.topDonor ? <div className="note">{d.topDonor}: {pct(d.topDonorShare)} of all capital disbursed</div> : null}
      </Card>
      <Card span={3} title="portfolio health" lede={`${n0(st.universe)} organisations, June 2026 · ${pct(st.pct)} operating`} tip={st.tip}>
        {([["operating, reported", st.reported, "reported", true], ["operating, no 2026 data", st.nodata, "nodata", true], ["meri mitti / launchpad", st.mmlp, "", true], ["shut down", st.closed, "closed", false]] as [string, number, string, boolean][]).filter(([, v, k]) => k || v).map(([l, v, k, g]) =>
          <div key={l} className={`row${k ? " click" : ""}`} style={{ gridTemplateColumns: "minmax(0,1fr) 70px 30px" }} onClick={() => k && open("status", k)}><span>{l}</span><span className={`bar${g ? " g" : ""}`}><b style={{ width: `${(v / Math.max(st.reported, 1)) * 100}%` }} /></span><b>{v}</b></div>)}
        {st.review ? <div className="note">{st.review} {st.review === 1 ? "entry" : "entries"} under review as possible duplicates</div> : null}
      </Card>
      <Card span={8} title="cohort performance" lede={`incubator grant multiplier by cohort · red: above the portfolio average of ${d.cohorts.average?.toFixed(1)}x`} tip={d.multiplier.tip}>
        {inc.length ? <><div className="cohc" style={{ ["--n" as any]: inc.length }}>{inc.map((x: any) => <div key={x.cohort} title={`${x.cohort}: ${x.orgs} organisations, ${x.multiplier.toFixed(1)}x`}><span className="m">{x.multiplier.toFixed(1)}x</span><span className="b" style={{ height: `${(x.multiplier / mxM) * 120}px`, background: x.multiplier >= (d.cohorts.average || 0) ? "#b21010" : "#d5d9d9" }} /></div>)}</div>
          <div className="cohl" style={{ ["--n" as any]: inc.length }}>{inc.map((x: any) => <span key={x.cohort}>{x.cohort}</span>)}</div></> : <div className="empty-note">No cohort multipliers for these filters.</div>}
      </Card>
      <Card span={4} title="recognised for creating change" lede={`most frequent awards · click to see ${staff ? "the founders" : "the organisations"}`} tip={d.awards.tip}>
        <div style={{ position: "relative" }}>{d.awards.top.slice(0, 6).map((a: any, i: number) => <div key={a.award} className="row click" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 28px" }} onClick={() => setAward(award === a.award ? null : a.award)}><span>{a.award}</span><span className={`bar${i && award !== a.award ? " g" : ""}`}><b style={{ width: `${(a.n / d.awards.top[0].n) * 100}%` }} /></span><b>{a.n}</b></div>)}
          {aw ? <div className="pop" style={{ right: 0, top: 0 }}><button className="x" onClick={() => setAward(null)} aria-label="Close">×</button><h4>{aw.award}</h4><div className="cnt">{plural(aw.n, staff ? "founder" : "award")}</div>
            <ul>{aw.people.map((p: any, i: number) => <li key={i}><span>{staff && p.founder ? p.founder : p.org}</span><em>{staff && p.founder ? p.org : p.year}</em></li>)}</ul></div> : null}</div>
      </Card>
    </div>
    <PrintFoot />
    <Drill req={drill} f={f} onClose={() => setDrill(null)} />
  </div>;
}
