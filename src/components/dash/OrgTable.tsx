"use client";
import { useMemo, useState } from "react";
import { Info, SectorTabs, FilterBar, Live, useFilters, useData, RED, SECTOR_COL, LoadError } from "./ui";

const STATUS: Record<string, [string, string]> = { operating: ["#2a6b46", "Operating"], nodata: ["#939a9b", "Operating · no 2026 data"], closed: [RED, "Shut down"], unknown: ["#c4cbcb", "Status not recorded"] };
type SortKey = "name" | "year" | "sector" | "hq" | "raised";
const PER = 20;

export function OrgTable({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, retry } = useData<any>("/api/dashboard/organisations", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [q, setQ] = useState(""); const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "name", dir: 1 }); const [page, setPage] = useState(0);
  const [founded, setFounded] = useState(""); const [hq, setHq] = useState(""); const [status, setStatus] = useState("");
  const rows = useMemo(() => {
    if (!d?.rows) return [];
    const s = q.trim().toLowerCase();
    let r = d.rows.filter((o: any) => (!s || [o.name, o.legal, o.about, o.hq, ...(o.states || []), ...(o.aliases || [])].some(x => (x || "").toLowerCase().includes(s)))
      && (!founded || (founded === "none" ? !Number(o.year) : !!Number(o.year) && (founded === "before2015" ? Number(o.year) < 2015 : founded === "2015-2019" ? Number(o.year) >= 2015 && Number(o.year) <= 2019 : Number(o.year) >= 2020)))
      && (!hq || o.hqState === hq) && (!status || o.status === status));
    /* missing values always sort last, in either direction */
    const key = (o: any) => sort.k === "raised" ? o.raised : sort.k === "year" ? (Number(o.year) || null) : sort.k === "sector" ? o.sectorName : sort.k === "hq" ? (o.hq || null) : o.name.toLowerCase();
    return r.sort((a: any, b: any) => { const x = key(a), y = key(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
  }, [d, q, sort, founded, hq, status]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const pg = Math.min(page, pages - 1); const shown = rows.slice(pg * PER, pg * PER + PER);
  const head = (k: SortKey, label: string, style?: React.CSSProperties, extra?: React.ReactNode) => <th style={style} onClick={() => { setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : (k === "raised" ? -1 : 1) })); setPage(0); }} aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>{label}{sort.k === k ? <span className="ar">{sort.dir === 1 ? "▲" : "▼"}</span> : null}{extra}</th>;
  const hqs = useMemo(() => [...new Set((d?.rows || []).map((o: any) => o.hqState).filter(Boolean))].sort() as string[], [d]);
  const download = () => {
    const cols = ["Organisation", "Legal name", "Founded", "Sector", "About", "Headquarters", "Geography of impact", ...(staff ? ["Latest funds raised (₹ Cr, FY 2025-26)"] : []), "Status"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols, ...rows.map((o: any) => [o.name, o.legal, o.year, o.sectorName, o.about, o.hq, [o.pan ? "Pan India" : "", ...o.states, ...o.intl].filter(Boolean).join("; "), ...(staff ? [o.raised] : []), STATUS[o.status][1]])].map(r => r.map(esc).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = "socent360-organisations.csv"; a.click();
  };
  if (err) return <LoadError err={err} retry={retry} />;
  return <div className="dash">
    <div className="band tight">
      <div className="bh"><div><h1>our organisations</h1><div className="sub">All {d?.total ?? "…"} organisations the^delta has supported · click a row for the full profile</div></div><Live at={d?.importedAt} /></div>
      <div className="search"><input placeholder="Search by organisation, legal name, former name, state or keyword…" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} aria-label="Search organisations" />
        <select className="sort" aria-label="Sort" value={`${sort.k}|${sort.dir}`} onChange={e => { const [k, dir] = e.target.value.split("|"); setSort({ k: k as SortKey, dir: Number(dir) as 1 | -1 }); }}>
          <option value="name|1">Sort: name A–Z</option><option value="name|-1">Sort: name Z–A</option><option value="year|-1">Sort: newest founded</option><option value="year|1">Sort: oldest founded</option>{staff ? <option value="raised|-1">Sort: funds raised</option> : null}</select>
        <button className="exp" onClick={download}>Download ↓</button></div>
      <SectorTabs options={d?.options} value={f.sector} onChange={v => { set("sector", v); setPage(0); }} />
      <FilterBar options={d?.options} f={f} set={(k, v) => { set(k, v); setPage(0); }} hide={["org"]} extra={<>
        <select aria-label="Founded" className={founded ? "set" : ""} value={founded} onChange={e => { setFounded(e.target.value); setPage(0); }}><option value="">Founded: any year</option><option value="before2015">Before 2015</option><option value="2015-2019">2015–2019</option><option value="2020+">2020 or later</option><option value="none">Not recorded</option></select>
        <select aria-label="Headquarters" className={hq ? "set" : ""} value={hq} onChange={e => { setHq(e.target.value); setPage(0); }}><option value="">Headquarters: all</option>{hqs.map(h => <option key={h}>{h}</option>)}</select>
        <select aria-label="Status" className={status ? "set" : ""} value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="">Status: all</option><option value="operating">Operating</option><option value="nodata">No 2026 data</option><option value="closed">Shut down</option><option value="unknown">Status not recorded</option></select></>} />
    </div>
    <div className="tw">
      <div className="tbar"><b>{loading && !d ? "Loading…" : `${rows.length} organisation${rows.length === 1 ? "" : "s"}`}</b><span>{rows.length ? `showing ${pg * PER + 1}–${Math.min(rows.length, pg * PER + PER)}` : ""}</span>
        <span className="legs"><span><i style={{ background: "#2a6b46" }} />Operating</span><span><i style={{ background: "#939a9b" }} />No 2026 data</span><span><i style={{ background: RED }} />Shut down</span></span>
        <span className="pg"><button disabled={pg === 0} onClick={() => setPage(pg - 1)} aria-label="Previous page">‹</button>{Array.from({ length: pages }, (_, i) => i).filter(i => i < 3 || i === pages - 1 || Math.abs(i - pg) < 1).map((i, k, a) => <span key={i} style={{ display: "contents" }}>{k && i - a[k - 1] > 1 ? <span>…</span> : null}<button className={i === pg ? "on" : ""} onClick={() => setPage(i)}>{i + 1}</button></span>)}<button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Next page">›</button></span></div>
      <div className="otw"><table className="ot"><thead><tr>
        {head("name", "organisation", { width: 230 })}{head("year", "founded", { width: 70, textAlign: "center" })}{head("sector", "sector", { width: 190 })}<th style={{ cursor: "default" }}>about</th>{head("hq", "headquarters", { width: 130 })}
        <th style={{ width: 260, cursor: "default" }}>geography of impact<Info tip={{ definition: "States where the organisation runs programmes, as it reported; “Pan India” where it works across India. Never inferred from the head office.", source: "Catalysts for Change interactive map", period: "June 2026", coverage: `${(d?.rows || []).filter((o: any) => o.states.length || o.pan).length} of ${d?.total ?? "…"} organisations` }} /></th>
        {staff ? head("raised", "latest funds raised", { width: 150, textAlign: "right" }, <Info tip={{ definition: "Combined income and grants the organisation raised in its latest reported financial year, as it reported. Not the^delta's grant.", source: "Catalysts for Change submissions, June–August 2026", period: "FY 2025-26", coverage: `${(d?.rows || []).filter((o: any) => o.raised != null).length} of ${d?.total ?? "…"} organisations · others show “Not reported”` }} />) : null}
      </tr></thead><tbody>{shown.map((o: any) => { const [sc, sl] = STATUS[o.status] || STATUS.unknown; const st = o.states as string[];
        return <tr key={o.id} onClick={() => (window.location.href = `/organisations/${o.id}`)}>
          <td><div className="nm"><i style={{ background: sc }} title={sl} /><div><b>{o.name}</b><span>{o.legal || (o.aliases[0] ? `also known as ${o.aliases[0]}` : "")}</span></div></div></td>
          <td className="yc">{o.year || <span className="nr">Not reported</span>}</td>
          <td><span className="sc"><i style={{ background: SECTOR_COL[o.sector] }} />{o.sectorName}</span></td>
          <td className="ab">{o.about ? (o.about.length > 118 ? o.about.slice(0, 118) + "…" : o.about) : <span className="nr">Not reported</span>}</td>
          <td>{o.hq || <span className="nr">Not reported</span>}</td>
          <td className="geo">{o.pan ? <span className="gc pan">Pan India</span> : null}{st.slice(0, 3).map(s => <span key={s} className="gc">{s}</span>)}{st.length > 3 ? <span className="gc more">+{st.length - 3}</span> : null}{o.intl.map((c: string) => <span key={c} className="gc intl">{c}</span>)}{!o.pan && !st.length && !o.intl.length ? <span className="nr">Not reported</span> : null}</td>
          {staff ? <td className="r">{o.raised != null ? <><b>₹{o.raised.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr</b><span>FY 2025-26</span></> : <span className="nr">Not reported</span>}</td> : null}
        </tr>; })}{!shown.length && d ? <tr><td colSpan={7} style={{ padding: 30, textAlign: "center", color: "#8b9192" }}>No organisations match. <button onClick={() => { setQ(""); setFounded(""); setHq(""); setStatus(""); }} style={{ color: RED, background: "none", border: 0, fontWeight: 700 }}>Clear search and filters</button></td></tr> : null}</tbody></table></div>
    </div>
  </div>;
}
