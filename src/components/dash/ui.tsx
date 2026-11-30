"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import MAP from "@/data/india-map.json";

export const RED = "#b21010", DARK = "#363d3f", SLATE = "#6e7475";
export const SECTOR_ORDER = ["education_learning", "health_wellbeing", "agro_aquatic", "career_skilling", "employment_entrepreneurship", "access_inclusion", "ecosystem_institutional"];
export const SECTOR_COL: Record<string, string> = { education_learning: "#7a0909", health_wellbeing: "#9c0d0d", agro_aquatic: "#b21010", career_skilling: "#c63a3a", employment_entrepreneurship: "#d66262", access_inclusion: "#df7f7f", ecosystem_institutional: "#e79a9a" };
export const SC = ["#f9e1e1", "#f1b1b1", "#e57b7b", "#d34545", "#b21010", "#8e0a0a", "#650606"];
export const SC2 = ["#eceeee", "#d3d7d7", "#b4babb", "#939a9b", "#6e7475", "#4e5557", "#363d3f"];
export type Tip = { definition: string; source: string; period: string; coverage: string };

/* ---------- formatting ---------- */
/* round half up on the decimal value (₹3.105 Cr shows as ₹3.11 Cr, not ₹3.10 Cr) */
export const rnd = (v: number, d: number) => { const k = Math.pow(10, d); return Math.round(v * k + Math.sign(v) * 1e-6) / k; };
export const cr = (inr: number | null | undefined, d = 2) => (inr == null ? "—" : `₹${rnd(inr / 1e7, d).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d })} Cr`);
export const crv = (v: number | null | undefined, d = 1) => (v == null ? "—" : `₹${rnd(v, d).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: v < 10 && d ? Math.min(d, 2) : 0 })} Cr`);
export const n0 = (v: number | null | undefined) => (v == null ? "—" : Math.round(v).toLocaleString("en-IN"));
export const pct = (v: number | null | undefined, d = 0) => (v == null ? "—" : `${(v * 100).toFixed(d)}%`);
export function big(v: number | null | undefined, plus = false) {
  if (v == null) return "—"; const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace(/\.0$/, "")}M${plus ? "+" : ""}`;
  if (a >= 1e4) return `${Math.round(v / 1e3)}K`;
  return n0(v);
}
export function lakh(v: number | null | undefined) {
  if (v == null) return "—"; const a = Math.abs(v);
  if (a >= 1e7) return `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`; if (a >= 1e5) return `${(v / 1e5).toFixed(2).replace(/\.?0+$/, "")} lakh`; return n0(v);
}

/* ---------- (i) and its card ---------- */
export function Info({ tip, light }: { tip?: Tip | null; light?: boolean }) {
  const [open, setOpen] = useState(false); const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, [open]);
  if (!tip) return null;
  return <span ref={ref}>
    <button type="button" className={`ib${open ? " on" : ""}`} style={light ? { borderColor: "rgba(255,255,255,.5)", color: "#fff", background: "transparent" } : undefined} aria-label="What this number means" aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(!open); }}>i</button>
    {open ? <dl className="tip" role="dialog"><dt>Definition</dt><dd>{tip.definition}</dd><dt>Source</dt><dd>{tip.source}</dd><dt>Reporting period</dt><dd>{tip.period}</dd><dt>Coverage</dt><dd>{tip.coverage}</dd></dl> : null}
  </span>;
}

/* ---------- small charts ---------- */
export function HSplit({ parts, h = 10 }: { parts: [number, string][]; h?: number }) {
  return <div className="hsplit" style={{ height: h }}>{parts.filter(([v]) => v > 0).map(([v, c], i) => <div key={i} style={{ flex: v, background: c }} />)}</div>;
}
export function MiniBars({ vals, labels, color = RED, hi = null, w = 190, h = 50 }: { vals: number[]; labels: string[]; color?: string; hi?: number | null; w?: number; h?: number }) {
  const mx = Math.max(1, ...vals); const bw = w / Math.max(1, vals.length);
  return <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: h, display: "block" }}>
    {vals.map((v, k) => { const hh = (v / mx) * (h - 18); return <g key={k}><rect x={k * bw + 1} y={h - 14 - hh} width={bw - 3} height={hh} fill={hi == null || k === hi ? color : "#d5d9d9"}><title>{`${labels[k]}: ${v.toLocaleString("en-IN")}`}</title></rect>
      <text x={k * bw + bw / 2 - 1} y={h - 2} textAnchor="middle" style={{ fontSize: 8.5, fontWeight: 600, fill: "#8b9192" }}>{labels[k]}</text></g>; })}
  </svg>;
}
export function Ring({ p, size = 86, w = 10, col = DARK, label, sub, bg = "#e3e6e6", tc = DARK }: { p: number | null; size?: number; w?: number; col?: string; label: string; sub?: string; bg?: string; tc?: string }) {
  const r = (size - w) / 2, c = 2 * Math.PI * r;
  return <svg width={size} height={size} style={{ flex: "none" }}><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={bg} strokeWidth={w} />
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={w} strokeDasharray={`${c * Math.max(0, Math.min(1, p || 0))} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    <text x="50%" y={sub ? "46%" : "50%"} textAnchor="middle" dy=".35em" style={{ fontWeight: 800, fontSize: size * 0.24, fill: tc }}>{label}</text>
    {sub ? <text x="50%" y="66%" textAnchor="middle" style={{ fontWeight: 700, fontSize: size * 0.1, fill: "#8b9192" }}>{sub}</text> : null}</svg>;
}
export function Spark({ vals, avg, w = 190, h = 50 }: { vals: number[]; avg?: number | null; w?: number; h?: number }) {
  if (vals.length < 2) return null;
  const mx = Math.max(...vals) * 1.1; const pts = vals.map((v, k) => [k * (w - 8) / (vals.length - 1) + 4, h - 6 - (v / mx) * (h - 12)]);
  return <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height: h, display: "block" }}>
    <path d={`M${pts[0][0]},${h} ${pts.map(([x, y]) => `L${x},${y}`).join(" ")} L${pts[pts.length - 1][0]},${h} Z`} fill={RED} opacity=".08" />
    {avg != null ? <line x1="0" x2={w} y1={h - 6 - (avg / mx) * (h - 12)} y2={h - 6 - (avg / mx) * (h - 12)} stroke={RED} strokeDasharray="3 3" opacity=".55" /> : null}
    <polyline points={pts.map(p => p.join(",")).join(" ")} fill="none" stroke={RED} strokeWidth="2" />{pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill={RED} />)}</svg>;
}
export function Bar({ v, max, color = RED, h = 9 }: { v: number; max: number; color?: string; h?: number }) {
  return <div className="bar" style={{ height: h }}><div style={{ width: `${max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0}%`, background: color }} /></div>;
}

/* ---------- India map ---------- */
const M = MAP as unknown as { viewBox: string; paths: Record<string, string>; names: Record<string, string> };
export function IndiaMap({ counts, scale = SC, height = 340, selected, outline, onPick, fills }: { counts: Record<string, number>; scale?: string[]; height?: number; selected?: string | null; outline?: string | null; onPick?: (code: string) => void; fills?: Record<string, string> }) {
  const mx = Math.max(1, ...Object.values(counts));
  return <svg viewBox={M.viewBox} style={{ width: "100%", height }} role="img" aria-label="Map of India">
    {Object.entries(M.paths).map(([code, d]) => { const c = counts[code] || 0;
      const fill = fills?.[code] || (c ? scale[Math.min(scale.length - 1, Math.floor((c / mx) * (scale.length - 1)))] : "#f1f2f2");
      return <path key={code} d={d} fill={fill} stroke="#fff" strokeWidth={0.8} onClick={() => onPick?.(code)} style={onPick ? undefined : { cursor: "default" }}><title>{`${M.names[code] || code}${counts[code] != null ? `: ${c}` : ""}`}</title></path>; })}
    {selected && M.paths[selected] ? <path d={M.paths[selected]} fill="none" stroke="#1d2224" strokeWidth={2.4} pointerEvents="none" /> : null}
    {outline && M.paths[outline] ? <path d={M.paths[outline]} fill="none" stroke="#1d2224" strokeWidth={2.4} pointerEvents="none" /> : null}
  </svg>;
}
export const stateName = (c: string) => M.names[c] || c;
export function Legend({ scale }: { scale: string[] }) { return <div className="legend">fewer {scale.map(c => <i key={c} style={{ background: c }} />)} more</div>; }

/* ---------- treemap of sectors ---------- */
export function Treemap({ items, selected, onPick }: { items: { id: string; name: string; n: number; total: number }[]; selected?: string; onPick?: (id: string) => void }) {
  const sorted = [...items].filter(i => i.n > 0).sort((a, b) => b.n - a.n);
  const rows = [sorted.slice(0, 2), sorted.slice(2, 4), sorted.slice(4)].filter(r => r.length);
  return <div className="trees">{rows.map((r, k) => <div className="trow" key={k} style={{ flex: r.reduce((t, x) => t + x.n, 0) }}>
    {r.map(x => <button key={x.id} type="button" className={`tcell${selected && selected !== x.id ? " dim" : ""}`} style={{ flex: x.n, background: SECTOR_COL[x.id] }} onClick={() => onPick?.(x.id)} title={`${x.name}: ${x.n}`}>
      <b>{x.n}</b><span>{x.name}</span><em>{x.total ? Math.round((x.n / x.total) * 100) : 0}%</em></button>)}</div>)}</div>;
}

/* ---------- sector selector and filters (shared by every tab) ---------- */
export type Filters = { sector?: string; programme?: string; cohort?: string; state?: string; org?: string };
export type Options = { sector: { value: string; label: string }[]; programme: { value: string; label: string }[]; cohort: { value: string; label: string; programme: string }[]; state: { value: string; label: string }[]; org: { value: string; label: string }[] };
export function SectorTabs({ options, value, onChange }: { options?: Options; value?: string; onChange: (v?: string) => void }) {
  const sectors = SECTOR_ORDER.map(id => options?.sector.find(s => s.value === id)).filter(Boolean) as { value: string; label: string }[];
  return <div className="sect" role="tablist" aria-label="Sector"><span className="lab">SECTOR</span>
    <button type="button" className={`all${!value ? " on" : ""}`} onClick={() => onChange(undefined)}>All sectors</button>
    {sectors.map(s => <button type="button" key={s.value} className={value === s.value ? "on" : ""} onClick={() => onChange(s.value)} aria-pressed={value === s.value}><i style={{ background: SECTOR_COL[s.value] }} />{s.label}</button>)}</div>;
}
export function FilterBar({ options, f, set, extra, hide = [] }: { options?: Options; f: Filters; set: (k: keyof Filters, v?: string) => void; extra?: React.ReactNode; hide?: (keyof Filters)[] }) {
  const sel = (k: keyof Filters, all: string, opts: { value: string; label: string }[]) => hide.includes(k) ? null :
    <select key={k} aria-label={all} className={f[k] ? "set" : ""} value={f[k] || ""} onChange={e => set(k, e.target.value || undefined)}><option value="">{all}</option>{opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
  const cohorts = (options?.cohort || []).filter(c => !f.programme || c.programme === f.programme);
  const any = Object.values(f).some(Boolean);
  return <div className="fil">
    {sel("programme", "All programmes", options?.programme || [])}{sel("cohort", "All cohorts", cohorts)}{sel("state", "All states", options?.state || [])}{sel("org", "All organisations", options?.org || [])}
    {extra}{any ? <button type="button" className="reset" onClick={() => (["sector", "programme", "cohort", "state", "org"] as const).forEach(k => set(k, undefined))}>Reset all</button> : null}
  </div>;
}
/* filters live in the address, so a view can be bookmarked or shared */
export function useFilters(): [Filters, (k: keyof Filters, v?: string) => void] {
  const read = () => { if (typeof window === "undefined") return {}; const p = new URLSearchParams(window.location.search); const f: Filters = {}; for (const k of ["sector", "programme", "cohort", "state", "org"] as const) { const v = p.get(k); if (v) f[k] = v; } return f; };
  const [f, setF] = useState<Filters>({});
  useEffect(() => { setF(read()); const h = () => setF(read()); window.addEventListener("popstate", h); return () => window.removeEventListener("popstate", h); }, []);
  const set = useCallback((k: keyof Filters, v?: string) => {
    setF(prev => { const next = { ...prev, [k]: v }; if (k === "programme" && v !== prev.programme) next.cohort = undefined; if (!v) delete next[k];
      const p = new URLSearchParams(); for (const [a, b] of Object.entries(next)) if (b) p.set(a, b); window.history.pushState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`); return next; });
  }, []);
  return [f, set];
}
export function useData<T>(url: string, body: unknown) {
  const [d, setD] = useState<T | null>(null); const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(true);
  const key = JSON.stringify(body); const [attempt, setAttempt] = useState(0);
  useEffect(() => { let live = true; setLoading(true); setErr(null);
    /* never spin forever: give up after 40 seconds and say why */
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 40000);
    fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: key, signal: ctl.signal })
      .then(async r => { const txt = await r.text(); let j: any = null; try { j = JSON.parse(txt); } catch { /* not JSON */ }
        if (!r.ok) throw new Error(j?.error || (r.status === 504 ? "The server took too long to answer (timeout)." : `The server answered with an error (${r.status}).`));
        if (!j) throw new Error("The server's answer couldn't be read."); if (live) setD(j); })
      .catch(e => live && setErr(e.name === "AbortError" ? "The numbers took longer than 40 seconds to load." : e.message))
      .finally(() => { clearTimeout(timer); if (live) setLoading(false); });
    return () => { live = false; clearTimeout(timer); ctl.abort(); }; }, [url, key, attempt]);
  return { d, err, loading, retry: () => setAttempt(a => a + 1) };
}

/* ---------- the organisations behind a number ---------- */
export type DrillReq = { kind: string; key: string } | null;
export function Drill({ req, f, onClose }: { req: DrillReq; f: Filters; onClose: () => void }) {
  const [d, setD] = useState<{ title: string; orgs: { id: string; name: string; sector: string; detail?: string }[] } | null>(null);
  useEffect(() => { if (!req) return; setD(null);
    fetch("/api/dashboard/drill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ filters: f, ...req }) }).then(r => r.json()).then(setD).catch(() => setD({ title: "Couldn't load", orgs: [] })); }, [req, f]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!req) return null;
  return <><div className="drill-bg" onClick={onClose} /><aside className="drill" role="dialog" aria-label="Organisations">
    <header><div><h3>{d?.title || "Loading…"}</h3><div className="note" style={{ marginTop: 2 }}>{d ? `${d.orgs.length} organisation${d.orgs.length === 1 ? "" : "s"}` : ""}</div></div><button className="x" onClick={onClose} aria-label="Close">×</button></header>
    <ul>{(d?.orgs || []).map(o => <li key={o.id || o.name}>{o.id ? <a href={`/organisations/${o.id}`}>{o.name}</a> : <b>{o.name}</b>}<span>{o.sector}{o.detail ? ` · ${o.detail}` : ""}</span></li>)}</ul></aside></>;
}

export function LoadError({ err, retry }: { err: string; retry: () => void }) {
  return <div className="dash"><div className="errbox"><b>{err}</b><p style={{ margin: "8px 0 12px", color: "#4e5557" }}>Try again. If it keeps happening, an Admin can open <a href="/api/health" target="_blank" rel="noreferrer">/api/health</a> to see which step is slow.</p>
    <button type="button" onClick={retry} style={{ background: "#b21010", color: "#fff", border: 0, padding: "8px 16px", fontWeight: 700 }}>Try again</button></div></div>;
}
export function Live({ at }: { at?: string | null }) {
  const t = at ? new Date(at) : null;
  return <span className="live"><i className="dot" />Live · updates with every new submission{t ? ` · last data ${t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, ${t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}</span>;
}
