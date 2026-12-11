"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ProgrammeTabs, FilterBar, useFilters, useData, RED, SECTOR_COL, LoadError, Skeleton, PageHead, PrintFoot, plural } from "./ui";

const STATUS: Record<string, [string, string]> = { operating: ["#363d3f", "Operating"], nodata: ["#939a9b", "Operating · no 2026 data"], closed: [RED, "Shut down"], unknown: ["#c4cbcb", "Status not recorded"] };
type SortKey = "name" | "year" | "sector" | "hq" | "raised";
const PER = 20;

export function OrgTable({ staff, initial }: { staff: boolean; initial?: { filters: any; data: any } | null }) {
  const router = useRouter();
  const [f, set] = useFilters(initial?.filters);
  const { d, err, loading, stale, retry } = useData<any>("/api/dashboard/organisations", { filters: f }, initial ? { key: JSON.stringify({ filters: initial.filters }), data: initial.data } : null);
  const [q, setQ] = useState(""); const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "name", dir: 1 }); const [page, setPage] = useState(0);
  const [founded, setFounded] = useState(""); const [hq, setHq] = useState(""); const [status, setStatus] = useState(""); const [check, setCheck] = useState("");
  const rows = useMemo(() => {
    if (!d?.rows || stale) return [];
    const s = q.trim().toLowerCase();
    let r = d.rows.filter((o: any) => (!s || [o.name, o.legal, o.about, o.hq, ...(o.states || []), ...(o.aliases || [])].some(x => (x || "").toLowerCase().includes(s)))
      && (!founded || (founded === "none" ? !Number(o.year) : !!Number(o.year) && (founded === "before2015" ? Number(o.year) < 2015 : founded === "2015-2019" ? Number(o.year) >= 2015 && Number(o.year) <= 2019 : Number(o.year) >= 2020)))
      && (!hq || o.hqState === hq) && (!status || o.status === status)
      && (!check || (check === "open" ? o.checks > 0 : check === "fixed" ? o.fixed > 0 : !o.checks)));
    /* missing values always sort last, in either direction */
    const key = (o: any) => sort.k === "raised" ? o.raised : sort.k === "year" ? (Number(o.year) || null) : sort.k === "sector" ? o.sectorName : sort.k === "hq" ? (o.hq || null) : o.name.toLowerCase();
    return r.sort((a: any, b: any) => { const x = key(a), y = key(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * sort.dir; });
  }, [d, q, sort, founded, hq, status, check]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const pg = Math.min(page, pages - 1); const shown = rows.slice(pg * PER, pg * PER + PER);
  const head = (k: SortKey, label: string, style?: React.CSSProperties, extra?: React.ReactNode) => <th style={style} onClick={() => { setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : (k === "raised" ? -1 : 1) })); setPage(0); }} aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>{label}{sort.k === k ? <span className="ar">{sort.dir === 1 ? "▲" : "▼"}</span> : null}{extra}</th>;
  const hqs = useMemo(() => [...new Set((d?.rows || []).map((o: any) => o.hqState).filter(Boolean))].sort() as string[], [d]);
  const download = () => {
    const cols = ["Organisation", "Legal name", "Founded", "Sector", "Sector basis", "See also", "Participant groups (from the books)", "Funders", "About", "Headquarters", "Geography of impact", ...(staff ? ["Latest funds raised (₹ Cr, FY 2025-26)"] : []), "Status", "Open data checks (11 Dec 2026 audit)"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [cols, ...rows.map((o: any) => [o.name, o.legal, o.year, o.sectorName, o.provisional ? "provisional (no Catalysts profile)" : "Catalysts for Change", (o.also || []).join("; "), (o.groups || []).join("; "), (o.funders || []).join("; "), o.about, o.hq, [o.pan ? "Pan India" : "", ...o.states, ...o.intl].filter(Boolean).join("; "), ...(staff ? [o.raised != null ? o.raised.toFixed(2) : ""] : []), STATUS[o.status][1], o.checks || ""])].map(r => r.map(esc).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" })); a.download = "socent360-organisations.csv"; a.click();
  };
  if (err) return <LoadError err={err} retry={retry} />;
  if ((!d || stale) && loading) return <Skeleton />;
  const shownLabel = rows.length ? `showing ${pg * PER + 1}–${Math.min(rows.length, pg * PER + PER)}` : "";
  const H = (k: SortKey, label: string, cls = "") => <th className={cls} onClick={() => { setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : (k === "raised" ? -1 : 1) })); setPage(0); }} aria-sort={sort.k === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>{label}{sort.k === k ? <span className="ar">{sort.dir === 1 ? "▲" : "▼"}</span> : null}</th>;
  return <div className="dash">
    <PageHead title="our organisations" sub={`all ${d?.total ?? "…"} organisations the^delta has supported · click a row for the full profile`} at={d?.importedAt} f={f} options={d?.options}>
      <ProgrammeTabs options={d?.options} value={f.programme} onChange={v => { set("programme", v); setPage(0); }} />
      <FilterBar options={d?.options} f={f} set={(k, v) => { set(k, v); setPage(0); }} hide={["org", "programme"]} lead={<input className="full" placeholder="search by name, legal name, former name, state or keyword…" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} aria-label="Search organisations" />} extra={<>
        <select aria-label="Founded" className={founded ? "set" : ""} value={founded} onChange={e => { setFounded(e.target.value); setPage(0); }}><option value="">founded: any year</option><option value="before2015">before 2015</option><option value="2015-2019">2015–2019</option><option value="2020+">2020 or later</option><option value="none">not recorded</option></select>
        <select aria-label="Headquarters" className={hq ? "set" : ""} value={hq} onChange={e => { setHq(e.target.value); setPage(0); }}><option value="">headquarters: all</option>{hqs.map(h => <option key={h}>{h}</option>)}</select>
        <select aria-label="Status" className={status ? "set" : ""} value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="">status: all</option><option value="operating">operating</option><option value="nodata">no 2026 data</option><option value="closed">shut down</option><option value="unknown">status not recorded</option></select>
        <select aria-label="Data checks" className={check ? "set" : ""} value={check} onChange={e => { setCheck(e.target.value); setPage(0); }}><option value="">data checks: all</option><option value="open">being checked (data audit)</option><option value="fixed">corrected from documents</option><option value="clean">no open checks</option></select></>} />
    </PageHead>
    <div className="tw">
      <div className="tbar"><b>{plural(rows.length, "organisation")}</b><span>{shownLabel}{sort.k === "name" ? " · A–Z" : ""}</span>
        <span className="pg"><button disabled={pg === 0} onClick={() => setPage(pg - 1)} aria-label="Previous page">‹</button>{Array.from({ length: pages }, (_, i) => i).filter(i => i < 3 || i === pages - 1 || Math.abs(i - pg) < 1).map(i => <button key={i} className={i === pg ? "on" : ""} onClick={() => setPage(i)}>{i + 1}</button>)}<button disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Next page">›</button>
          <button className="exp" onClick={download}>download CSV</button></span></div>
      <table className="t ot"><colgroup><col style={{ width: "17%" }} /><col style={{ width: "7%" }} /><col style={{ width: "15%" }} /><col style={{ width: "27%" }} /><col style={{ width: "10%" }} /><col style={{ width: "14%" }} />{staff ? <col style={{ width: "10%" }} /> : null}</colgroup>
        <thead><tr>{H("name", "organisation")}{H("year", "founded")}{H("sector", "sector")}<th className="nosort">about</th>{H("hq", "headquarters")}<th className="nosort">geography of impact</th>{staff ? H("raised", "latest funds raised", "n") : null}</tr></thead>
        <tbody>{shown.map((o: any) => { const [sc, sl] = STATUS[o.status] || STATUS.unknown; const st = o.states as string[];
          return <tr key={o.id} className="click" onClick={() => (window.location.href = `/organisations/${o.id}`)}>
            <td><div className="nm"><b><span className="dotst" style={{ background: sc }} title={sl} />{o.name}{o.checks ? <span className="flag chk" title="The 11 Dec 2026 data audit found something to check on this record. Open the profile to see it.">being checked</span> : null}</b><span>{o.legal || (o.aliases[0] ? `also known as ${o.aliases[0]}` : "")}</span></div></td>
            <td data-l="founded">{o.year || <span className="nr">not reported</span>}</td>
            <td data-l="sector"><span className="sq" style={{ display: "inline-block", width: 8, height: 8, marginRight: 6, background: SECTOR_COL[o.sector] }} />{o.sectorName}{o.provisional ? <span className="flag" title="No Catalysts for Change profile: the directory's sector is used until confirmed">provisional</span> : null}{o.also?.length ? <span className="muted" style={{ display: "block", fontSize: 11 }}>see also: {o.also.map((x: string) => x.split(/ (&|and) /)[0].toLowerCase()).join(", ")}</span> : null}</td>
            <td data-l="about" style={{ color: "#4e5557" }}>{o.about ? (o.about.length > 140 ? o.about.slice(0, 140).replace(/\s+\S*$/, "") + "…" : o.about) : <span className="nr">not reported</span>}</td>
            <td data-l="headquarters">{o.hq || <span className="nr">not reported</span>}</td>
            <td data-l="geography of impact"><span>{o.pan ? <span className="tag pan">Pan India</span> : null}{st.slice(0, 3).map(s => <span key={s} className="tag">{s}</span>)}{st.length > 3 ? <span className="tag more">+{st.length - 3}</span> : null}{o.intl.map((c: string) => <span key={c} className="tag">{c}</span>)}{!o.pan && !st.length && !o.intl.length ? <span className="nr">not reported</span> : null}</span></td>
            {staff ? <td data-l="latest funds raised" className="n">{o.raised != null ? <span><b>₹{o.raised.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr</b><span className="muted" style={{ display: "block" }}>FY 2025-26</span></span> : <span className="nr">not reported</span>}</td> : null}
          </tr>; })}{stale ? <tr><td colSpan={7} style={{ padding: 30, textAlign: "center", color: "#8b9192" }}>loading the organisations for this selection…</td></tr> : null}{!shown.length && d && !stale ? <tr><td colSpan={7} style={{ padding: 30, textAlign: "center", color: "#8b9192" }}>No organisations match. <button className="linkish" onClick={() => { setQ(""); setFounded(""); setHq(""); setStatus(""); }}>clear search and filters</button></td></tr> : null}</tbody></table>
    </div>
    <PrintFoot />
  </div>;
}
