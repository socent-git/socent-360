"use client";
import { useState } from "react";
import { Info, HSplit, MiniBars, Ring, Spark, Bar, IndiaMap, Legend, Treemap, SectorTabs, FilterBar, Drill, DrillReq, Live, useFilters, useData, cr, crv, n0, pct, big, RED, DARK, SLATE, SC, SC2, stateName, LoadError } from "./ui";

const STREAM_COL = ["#ffffff", "#f6b3b3", "#ee8282", "rgba(255,255,255,.55)", "rgba(255,255,255,.38)", "rgba(255,255,255,.26)", "rgba(255,255,255,.18)"];

export function OverviewView({ staff }: { staff: boolean }) {
  const [f, set] = useFilters();
  const { d, err, loading, retry } = useData<any>("/api/dashboard/overview", { filters: f });
  const [drill, setDrill] = useState<DrillReq>(null);
  const [mapPop, setMapPop] = useState<string | null>(null);
  const [award, setAward] = useState<string | null>(null);
  const open = (kind: string, key = "") => setDrill({ kind, key });
  if (err) return <LoadError err={err} retry={retry} />;
  if (!d && loading) return <div className="loading">Loading the latest numbers…</div>;
  if (!d || d.empty) return <div className="errbox">No register has been imported yet. An Admin can import it from Settings › Import register.</div>;
  const c = d.capital, st = d.status, fo = d.founders, workCounts = Object.fromEntries(d.maps.work.map((s: any) => [s.code, s.n]));
  const pop = mapPop ? d.maps.work.find((s: any) => s.code === mapPop) : null;
  const aw = award ? d.awards.top.find((a: any) => a.award === award) : null;
  const J = d.journey; const maxJ = Math.max(1, ...J.map((j: any) => j.orgs));
  return <div className="dash" style={{ opacity: loading ? 0.7 : 1 }}>
    <div className="band">
      <div className="bh"><div><h1>our portfolio at a glance</h1><div className="sub">{d.supported.n} social enterprises across 7 sectors, backed through {d.supported.programmes.length} programmes</div></div><Live at={d.header.importedAt} /></div>
      <SectorTabs options={d.options} value={f.sector} onChange={v => set("sector", v)} />
      <FilterBar options={d.options} f={f} set={set} />
    </div>

    <div className="ribbon">
      <div className="t hero"><Info tip={c.tip} light /><div className="k">capital disbursed · key metric</div><div className="v">{cr(c.total)}</div><div className="s">grant money paid to alumni organisations, to date</div>
        <div style={{ marginTop: 16 }}><HSplit h={14} parts={c.streams.map((s: any, i: number) => [s.value, STREAM_COL[i] || "rgba(255,255,255,.2)"])} /></div>
        <div className="hl">{c.streams.map((s: any, i: number) => <span key={s.name} className="clickable" onClick={() => open("stream", s.name)}><i style={{ background: STREAM_COL[i] }} />{s.name}<b>{cr(s.value, 1)}</b></span>)}</div>
        <div className="hfoot"><div><b>{n0(c.grants)}</b>grants paid</div><div className="clickable" onClick={() => open("funded")}><b>{n0(c.orgsFunded)}</b>organisations funded</div><div style={{ textAlign: "right" }}><b>{n0(c.donors)}</b>donors</div></div></div>
      <div className="t click" onClick={() => open("all")}><Info tip={d.supported.tip} /><div className="k">organisations supported</div><div className="v">{n0(d.supported.n)}</div><div className="s">{d.filtered ? "matching your filters" : `${n0(d.supported.inBook)} featured in Catalysts for Change`}</div>
        <div className="vis"><MiniBars vals={d.supported.programmes.map((p: any) => p.n)} labels={d.supported.programmes.map((p: any) => ({ incubator: "Inc", accelerator: "Acc", pragati: "Prag", launchpad: "LP", meri_mitti: "MM" } as any)[p.id] || p.name.slice(0, 4))} color={DARK} /></div></div>
      <div className="t"><Info tip={st.tip} /><div className="k">still operating</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 6 }}><Ring p={st.pct} label={pct(st.pct)} size={80} /><div><div className="v m" style={{ margin: 0 }}>{n0(st.operating)}</div>
          <div className="s"><b className="clickable" style={{ color: RED }} onClick={() => open("status", "closed")}>{n0(st.closed)} shut down</b><br />of {n0(st.universe)} · June 2026</div></div></div></div>
      <div className="t"><Info tip={fo.tip} /><div className="k">founders</div><div className="v">{n0(fo.total)}</div><div className="s"><b style={{ color: RED }}>{pct(fo.womenPct)} women</b> · {fo.trans} trans · {fo.lgbtqia} LGBTQIA+</div>
        <div className="vis"><HSplit parts={[[fo.bar.women, RED], [fo.bar.trans, DARK], [fo.bar.men, "#dfe2e2"]]} /><div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8b9192", marginTop: 4 }}><span>women {fo.bar.women}</span><span>men {fo.bar.men}</span></div></div></div>
      <div className="t"><Info tip={d.raised.tip} /><div className="k">capital raised by alumni</div><div className="v">{crv(d.raised.total, 0)}</div><div className="s">in FY 2025-26 · {d.raised.n} reporting</div>
        <div className="vis"><MiniBars vals={d.raised.bands.map((b: any) => b.n)} labels={d.raised.bands.map((b: any) => b.label)} /></div></div>
      <div className="t empty"><Info tip={d.firstCheque.tip} /><div className="k">first cheque</div><div className="v">—</div><div className="s">organisations where the^delta was the first institutional funder</div><div className="vis" style={{ fontSize: 11.5, color: RED, fontWeight: 700 }}>Needs one field in the register: “First institutional funder?”</div></div>
      <div className="t"><Info tip={d.participants.tip} /><div className="k">direct programme participants</div><div className="v">{big(d.participants.total, true)}</div><div className="s">people reached, life to date</div>
        <div className="vis"><MiniBars vals={d.participants.categories.map((x: any) => x.value)} labels={d.participants.categories.map((x: any) => x.label.split(/[ &]/)[0])} hi={0} /></div></div>
      <div className="t"><Info tip={d.employees.tipFt} /><div className="k">full-time employees</div><div className="v">{n0(d.employees.ft)}</div><div className="s">across {d.employees.n} organisations, 31 May 2026</div>
        <div className="vis"><MiniBars vals={d.employees.bands.map((b: any) => b.n)} labels={d.employees.bands.map((b: any) => b.label)} color={DARK} hi={d.employees.bands.reduce((m: number, b: any, i: number, a: any[]) => (b.n > a[m].n ? i : m), 0)} /></div></div>
      <div className="t"><Info tip={d.employees.tipPt} /><div className="k">part-time employees</div><div className="v sl">{n0(d.employees.pt)}</div><div className="s">kept separate from full-time, 31 May 2026</div>
        <div className="vis"><HSplit parts={[[d.employees.ft, "#dfe2e2"], [d.employees.pt, SLATE]]} /><div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#8b9192", marginTop: 4 }}><span>full time {pct(d.employees.ft / (d.employees.ft + d.employees.pt || 1))}</span><span>part time {pct(d.employees.pt / (d.employees.ft + d.employees.pt || 1))}</span></div></div></div>
      <div className="t"><Info tip={d.multiplier.tip} /><div className="k">incubator grant multiplier</div><div className="v r">{d.multiplier.value != null ? `${d.multiplier.value.toFixed(1)}x` : "—"}</div><div className="s">raised in the year after graduation per ₹1 granted</div>
        <div className="vis"><Spark vals={d.multiplier.cohorts.map((x: any) => x.value)} avg={d.multiplier.value} /></div></div>
      <div className="t"><Info tip={d.awards.tip} /><div className="k">awards &amp; recognitions</div><div className="v">{n0(d.awards.total)}</div><div className="s">won by {d.awards.orgs} alumni organisations</div>
        <div className="vis"><MiniBars vals={d.awards.top.slice(0, 4).map((a: any) => a.n)} labels={d.awards.top.slice(0, 4).map((a: any) => a.award.split(" ")[0])} hi={0} /></div></div>
    </div>

    <div className="grid">
      <div className="c" style={{ gridColumn: "1/13", gridRow: "span 2" }}><Info tip={{ definition: "Organisations that received at least one disbursed grant at each stage; an organisation funded at several stages appears in each. Arrows show how many came from the stage before.", source: "Grant tracker (FUNDING TXN AUDIT), Seed / Scale as recorded on each grant", period: "All grants to date", coverage: `${c.grants} grants · ${c.orgsFunded} organisations` }} />
        <h3>funding journey</h3><div className="lede">Organisations that received a grant at each stage · amount disbursed at that stage · click a stage to see the organisations</div>
        <svg className="journey" viewBox="0 0 1530 240">{J.map((j: any, k: number) => { const cw = 252, gap = 52, x = 10 + k * (cw + gap), base = 210, h = Math.max(10, Math.pow(j.orgs / maxJ, 0.62) * 150);
          const col = [DARK, RED, "#8e0a0a", "#d34545", "#a52a2a"][k];
          return <g key={k} className="stage" onClick={() => open("stage", j.key)}>
            <text x={x} y={22} className="stp">{j.programme.toUpperCase()}</text><text x={x} y={48} className="sts">{j.stage}</text><text x={x + cw - 6} y={48} className="sta" textAnchor="end">{cr(j.amount)}</text>
            <rect x={x} y={base - h} width={cw} height={h} fill={col} /><text x={x + 14} y={h > 44 ? base - h + 34 : base - h - 10} className="stn" style={{ fill: h > 44 ? "#fff" : DARK }}>{j.orgs}</text>
            <text x={x} y={base + 22} className="stf">{j.from}</text>
            {k < 4 ? <g><path d={`M${x + cw + 6},${base - 50} l36,0 l-7,-6 M${x + cw + 42},${base - 50} l-7,6`} stroke={SLATE} strokeWidth="2" fill="none" /><text x={x + cw + 26} y={base - 60} className="stl" textAnchor="middle">{J[k + 1].link}</text></g> : null}</g>; })}</svg></div>

      <div className="c" style={{ gridColumn: "1/7", gridRow: "span 3" }}><Info tip={{ definition: "States where alumni organisations run programmes, as they reported. Head offices are shown separately and never counted here.", source: "Catalysts for Change interactive map", period: "June 2026", coverage: `${d.maps.geoRecorded} organisations with geography recorded · ${d.maps.pan.length} work across India` }} />
        <h3>where alumni work {d.maps.pan.length ? <span className="pill clickable" onClick={() => open("pan")}>Pan India presence</span> : null}</h3>
        <div className="lede">Click a state to see who works there · {d.maps.work.length} states &amp; UTs · {d.maps.pan.length} organisations work across India</div>
        <div style={{ display: "flex", gap: 6, flex: 1, position: "relative", minHeight: 0 }}>
          <div className="mapbox" style={{ flex: 1.2 }}><IndiaMap counts={workCounts} selected={mapPop || f.state} onPick={code => setMapPop(workCounts[code] ? code : null)} height={330} /></div>
          <div style={{ flex: 0.85, paddingTop: 4 }}><div className="k" style={{ marginBottom: 5 }}>organisations working</div>
            {d.maps.work.slice(0, 12).map((s: any) => <div key={s.code} className="lr click" style={{ gridTemplateColumns: "100px 1fr 22px" }} onClick={() => setMapPop(s.code)}><span>{s.name}</span><Bar v={s.n} max={d.maps.work[0].n} /><b>{s.n}</b></div>)}<Legend scale={SC} /></div>
          {pop ? <div className="pop" style={{ left: 120, top: 20 }}><button className="x" onClick={() => setMapPop(null)} aria-label="Close">×</button><h4>{pop.name}</h4><div className="cnt">{pop.n} organisations{d.maps.pan.length ? ` + ${d.maps.pan.length} pan-India` : ""}</div>
            <ul>{pop.orgs.slice(0, 8).map((o: string) => <li key={o}>{o}</li>)}</ul>{pop.n > 8 ? <button className="note" style={{ background: "none", border: 0, color: RED, fontWeight: 700, padding: 0 }} onClick={() => open("state", pop.code)}>+ {pop.n - 8} more · open list ›</button> : <button className="note" style={{ background: "none", border: 0, color: RED, fontWeight: 700, padding: 0 }} onClick={() => set("state", pop.code)}>Filter the page to {pop.name} ›</button>}</div> : null}
        </div></div>
      <div className="c" style={{ gridColumn: "7/13", gridRow: "span 3" }}><Info tip={{ definition: "Head office of each organisation. Shown apart because head office is not where the work happens.", source: "Organisation directory › Headquarters", period: "As recorded", coverage: `${d.maps.hqRecorded} of ${d.supported.n} organisations` }} />
        <h3>where alumni are headquartered</h3><div className="lede">Head office of each organisation · {d.maps.hqRecorded} of {d.supported.n} recorded{d.maps.top3Share != null ? <> · <b style={{ color: DARK }}>3 states hold {pct(d.maps.top3Share)}</b></> : null}</div>
        <div style={{ display: "flex", gap: 6, flex: 1, minHeight: 0 }}>
          <div className="mapbox" style={{ flex: 1.2 }}><IndiaMap counts={Object.fromEntries(d.maps.hq.map((s: any) => [s.code, s.n]))} scale={SC2} onPick={code => open("hq", code)} height={330} /></div>
          <div style={{ flex: 0.85, paddingTop: 4 }}><div className="k" style={{ marginBottom: 5 }}>head offices</div>
            {d.maps.hq.slice(0, 12).map((s: any) => <div key={s.code} className="lr click" style={{ gridTemplateColumns: "100px 1fr 22px" }} onClick={() => open("hq", s.code)}><span>{s.name}</span><Bar v={s.n} max={d.maps.hq[0].n} color={DARK} /><b>{s.n}</b></div>)}<Legend scale={SC2} /></div></div></div>

      <div className="c" style={{ gridColumn: "1/6", gridRow: "span 2" }}><Info tip={{ definition: "Organisations by their Catalysts for Change sector. Click a block to filter the whole page.", source: "Organisation directory › Sector", period: "As recorded", coverage: `${d.sectors.reduce((t: number, s: any) => t + s.n, 0)} organisations` }} />
        <h3>organisations by sector</h3><div className="lede">The seven Catalysts for Change sectors · click to filter</div><Treemap items={d.sectors} selected={f.sector} onPick={id => set("sector", f.sector === id ? undefined : id)} /></div>
      <div className="c" style={{ gridColumn: "6/10", gridRow: "span 2" }}><Info tip={{ definition: "Capital disbursed, by the donor named on each grant.", source: "Grant tracker", period: "All grants to date", coverage: `${c.donors} donors` }} />
        <h3>who funds the grants</h3><div className="lede">Capital disbursed by donor · top {d.donors.length} of {c.donors}</div>
        {d.donors.map((x: any, k: number) => <div key={x.donor} className="lr click" style={{ gridTemplateColumns: "100px 1fr 74px" }} onClick={() => open("donor", x.donor)}><span style={x.donor === "Not specified" ? { fontStyle: "italic", color: "#8b9192" } : undefined}>{x.donor}</span><Bar v={x.value} max={d.donors[0].value} color={k === 0 ? RED : SLATE} h={12} /><b>{cr(x.value)}</b></div>)}
        {d.topDonor ? <div className="note" style={{ marginTop: "auto" }}>{d.topDonor}: <b style={{ color: DARK }}>{pct(d.topDonorShare)} of all capital disbursed</b></div> : null}</div>
      <div className="c clip" style={{ gridColumn: "10/13", gridRow: "span 2" }}><Info tip={st.tip} />
        <h3>portfolio health</h3><div className="lede">{n0(st.universe)} organisations, June 2026 · <b style={{ color: RED }}>{pct(st.pct)} operating</b></div>
        {[["Operating, reported", st.reported, DARK, "reported"], ["Operating, no data", st.nodata, SLATE, "nodata"], ["Meri Mitti / Launchpad", st.mmlp, "#c4cbcb", ""], ["Shut down", st.closed, RED, "closed"]].map(([l, v, col, key]: any) => (d.filtered && !key && !v) ? null :
          <div key={l} className={`lr${key ? " click" : ""}`} style={{ gridTemplateColumns: "118px 1fr 26px", margin: "5px 0" }} onClick={() => key && open("status", key)}><span>{l}</span><Bar v={v} max={Math.max(st.reported, 1)} color={col} h={11} /><b>{v}</b></div>)}
        {st.review ? <div className="note">{st.review} entries under review as possible duplicates</div> : null}
        <div className="chips" style={{ marginTop: 8 }}>{st.closedNames.slice(0, 5).map((x: string) => <span key={x}>{x.replace(/\s*\(.*?\)\s*/g, "")}</span>)}{st.closedNames.length > 5 ? <button onClick={() => open("status", "closed")} style={{ color: RED, fontWeight: 800 }}>+{st.closedNames.length - 5} more ›</button> : null}</div></div>

      <div className="c" style={{ gridColumn: "1/9", gridRow: "span 2" }}><Info tip={d.multiplier.tip} />
        <h3>cohort performance</h3><div className="lede">Organisations per cohort (bars) · grant multiplier one year after graduation (line) · later cohorts not yet due</div><Cohorts c={d.cohorts} /></div>
      <div className="c" style={{ gridColumn: "9/13", gridRow: "span 2" }}><Info tip={d.awards.tip} />
        <h3>recognised for creating change</h3><div className="lede">Click an award to see {staff ? "the founders" : "the organisations"}</div>
        <div className="aw">{d.awards.top.map((a: any, k: number) => <button type="button" key={a.award} className={`awr${award === a.award ? " sel" : ""}`} onClick={() => setAward(award === a.award ? null : a.award)}><span>{a.award}</span><Bar v={a.n} max={d.awards.top[0].n} color={k === 0 || award === a.award ? RED : "#d5d9d9"} h={11} /><b>{a.n}</b></button>)}</div>
        {aw ? <div className="pop" style={{ right: 14, top: 62, width: 240 }}><button className="x" onClick={() => setAward(null)} aria-label="Close">×</button><h4>{aw.award}</h4><div className="cnt">{aw.n} {staff ? "founders" : "awards"}</div>
          <ul>{aw.people.map((p: any, i: number) => <li key={i}>{staff && p.founder ? p.founder : p.org}<em>{staff && p.founder ? p.org : p.year}</em></li>)}</ul></div> : null}</div>
    </div>
    <Drill req={drill} f={f} onClose={() => setDrill(null)} />
  </div>;
}

function Cohorts({ c }: { c: any }) {
  const inc = c.incubator, acc = c.accelerator; const cols = [...inc.map((x: any) => ({ ...x, kind: "inc" })), null, ...acc.map((x: any) => ({ ...x, kind: "acc" }))];
  const W = 1010, X0 = 34, bw = (W - X0 - 10) / Math.max(1, cols.length); const mxO = Math.max(16, ...cols.filter(Boolean).map((x: any) => x.orgs)), mxM = Math.max(22, ...inc.map((x: any) => x.multiplier || 0));
  const pts: [number, number, number][] = [];
  const bars = cols.map((it: any, k: number) => { if (!it) { const x = X0 + k * bw + bw / 2; return <line key={k} x1={x} x2={x} y1={20} y2={206} stroke="#e3e6e6" />; }
    const x = X0 + k * bw + bw * 0.16, h = (it.orgs / mxO) * 120, isAcc = it.kind === "acc";
    if (it.multiplier != null) pts.push([x + bw * 0.34, 206 - (it.multiplier / mxM) * 175, it.multiplier]);
    return <g key={k}><rect x={x} y={206 - h} width={bw * 0.68} height={h} fill={isAcc ? DARK : it.multiplier == null ? "#e6e8e8" : "#c4cbcb"}><title>{`${it.cohort}: ${it.orgs} organisations${it.multiplier != null ? `, ${it.multiplier.toFixed(1)}x` : ""}`}</title></rect>
      <text x={x + bw * 0.34} y={200} className="bn" style={{ fill: isAcc ? "#fff" : DARK }}>{it.orgs}</text><text x={x + bw * 0.34} y={222} className="ax">{it.cohort}</text></g>; });
  const avgY = c.average != null ? 206 - (c.average / mxM) * 175 : null;
  return <svg viewBox={`0 0 ${W} 250`} style={{ width: "100%", height: 232 }}>
    <text x={X0} y={244} className="gl">INCUBATOR</text>{acc.length ? <text x={X0 + (inc.length + 1) * bw + 4} y={244} className="gl">ACCELERATOR</text> : null}
    {avgY != null ? <><line x1={X0} x2={X0 + inc.length * bw} y1={avgY} y2={avgY} stroke={RED} strokeDasharray="5 4" opacity=".55" /><text x={X0 + inc.length * bw - 4} y={avgY - 6} className="avg" textAnchor="end">portfolio average {c.average.toFixed(1)}x</text></> : null}
    {bars}<polyline points={pts.map(p => `${p[0]},${p[1]}`).join(" ")} fill="none" stroke={RED} strokeWidth="2.6" />
    {pts.map(([x, y, m], i) => <g key={i}><circle cx={x} cy={y} r={5.5} fill="#fff" stroke={RED} strokeWidth={2.5} /><text x={x} y={y - 11} className="mv">{m.toFixed(1)}x</text></g>)}</svg>;
}
