"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import MAP from "@/data/india-map.json";
import FX from "../../../data/fx.json";

export const RED = "#b21010", DARK = "#363d3f", SLATE = "#6e7475";
export const SECTOR_ORDER = ["education_learning", "health_wellbeing", "agro_aquatic", "career_skilling", "employment_entrepreneurship", "access_inclusion", "ecosystem_institutional"];
export const SECTOR_COL: Record<string, string> = { education_learning: "#7a0909", health_wellbeing: "#9c0d0d", agro_aquatic: "#b21010", career_skilling: "#c63a3a", employment_entrepreneurship: "#d66262", access_inclusion: "#df7f7f", ecosystem_institutional: "#e79a9a" };
export const SC = ["#f9e1e1", "#f1b1b1", "#e57b7b", "#d34545", "#b21010", "#8e0a0a", "#650606"];
export const SC2 = ["#eceeee", "#d3d7d7", "#b4babb", "#939a9b", "#6e7475", "#4e5557", "#363d3f"];
export type Tip = { definition: string; source: string; period: string; coverage: string };

/* ---------- formatting ---------- */
export const plural = (n: number, word: string) => `${Math.round(n).toLocaleString("en-IN")} ${word}${Math.round(n) === 1 ? "" : "s"}`;
/* round half up on the decimal value (₹3.105 Cr shows as ₹3.11 Cr, not ₹3.10 Cr) */
export const rnd = (v: number, d: number) => { const k = Math.pow(10, d); return Math.round(v * k + Math.sign(v) * 1e-6) / k; };
/* money: one unit (₹ crore) and two decimals everywhere, as agreed in the 3 Dec 2026 feedback; the second argument is ignored */
export const cr = (inr: number | null | undefined, _d?: number) => (inr == null ? "—" : `₹${rnd(inr / 1e7, 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`);
export const crv = (v: number | null | undefined, _d?: number) => (v == null ? "—" : `₹${rnd(v, 2).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`);
/* dollars at one dated reference rate (data/fx.json), always shown with that date */
export const FXR = { rate: (FX as any).inr_per_usd as number, date: (FX as any).date as string, label: (FX as any).label as string };
export const usd = (inr: number | null | undefined) => (inr == null ? "—" : `US$${rnd(inr / FXR.rate / 1e6, 2).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} M`);
export const usdCr = (crore: number | null | undefined) => (crore == null ? "—" : usd(crore * 1e7));
export const FX_NOTE = `money in ₹ crore, to 2 decimals · US$ at ₹${FXR.rate} per US$ (${FXR.label})`;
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
    <button type="button" data-tip={JSON.stringify(tip)} className={`ib${open ? " on" : ""}`} aria-label="What this number means" aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(!open); }}>i</button>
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
export type Filters = { sector?: string; programme?: string; cohort?: string; state?: string; org?: string; funder?: string; group?: string };
export const FILTER_KEYS = ["programme", "sector", "cohort", "state", "funder", "group", "org"] as const;
type Opt = { value: string; label: string };
export type Options = { sector: Opt[]; programme: Opt[]; cohort: (Opt & { programme: string })[]; state: Opt[]; org: Opt[]; funder?: Opt[]; group?: Opt[] };
/* the main switch on every tab: programme (radio buttons). Sector, cohort, state, funder and participant group sit in the filter row */
export function ProgrammeTabs({ options, value, onChange }: { options?: Options; value?: string; onChange: (v?: string) => void }) {
  const ps = options?.programme || [];
  return <>
    <div className="ctl no-m" role="radiogroup" aria-label="Programme"><button type="button" role="radio" aria-checked={!value} className={!value ? "on" : ""} onClick={() => onChange(undefined)}>All programmes</button>
      {ps.map(p => <button type="button" role="radio" key={p.value} className={value === p.value ? "on" : ""} onClick={() => onChange(p.value)} aria-checked={value === p.value}>{p.label}</button>)}</div>
    <div className="ctl only-m"><select className={`full${value ? " set" : ""}`} aria-label="Programme" value={value || ""} onChange={e => onChange(e.target.value || undefined)}><option value="">programme: All programmes</option>{ps.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
  </>;
}
export function SectorTabs({ options, value, onChange }: { options?: Options; value?: string; onChange: (v?: string) => void }) {
  const sectors = SECTOR_ORDER.map(id => options?.sector.find(s => s.value === id)).filter(Boolean) as { value: string; label: string }[];
  return <>
    <div className="ctl no-m" role="tablist" aria-label="Sector"><button type="button" className={!value ? "on" : ""} onClick={() => onChange(undefined)}>All sectors</button>
      {sectors.map(s => <button type="button" key={s.value} className={value === s.value ? "on" : ""} onClick={() => onChange(s.value)} aria-pressed={value === s.value}>{s.label}</button>)}</div>
    <div className="ctl only-m"><select className={`full${value ? " set" : ""}`} aria-label="Sector" value={value || ""} onChange={e => onChange(e.target.value || undefined)}><option value="">sector: All sectors</option>{sectors.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
  </>;
}
export function FilterBar({ options, f, set, extra, hide = [], lead }: { options?: Options; f: Filters; set: (k: keyof Filters, v?: string) => void; extra?: React.ReactNode; hide?: (keyof Filters)[]; lead?: React.ReactNode }) {
  const sel = (k: keyof Filters, all: string, opts: { value: string; label: string }[]) => hide.includes(k) ? null :
    <select key={k} aria-label={all} className={f[k] ? "set" : ""} value={f[k] || ""} onChange={e => set(k, e.target.value || undefined)}><option value="">{all}</option>{opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
  const cohorts = (options?.cohort || []).filter(c => !f.programme || c.programme === f.programme);
  const any = Object.values(f).some(Boolean);
  const sectors = SECTOR_ORDER.map(id => options?.sector.find(s => s.value === id)).filter(Boolean) as Opt[];
  return <div className="ctl">{lead}
    {sel("programme", "All programmes", options?.programme || [])}{sel("sector", "All sectors", sectors)}{sel("cohort", "All cohorts", cohorts)}{sel("state", "All states", options?.state || [])}
    {sel("funder", "All funders", options?.funder || [])}{sel("group", "All participant groups", options?.group || [])}{sel("org", "All organisations", options?.org || [])}
    {extra}{any ? <button type="button" className="reset" onClick={() => FILTER_KEYS.forEach(k => set(k, undefined))}>reset all</button> : null}
  </div>;
}
/* filters live in the address, so a view can be bookmarked or shared */
export function useFilters(initial?: Filters): [Filters, (k: keyof Filters, v?: string) => void] {
  const read = () => { if (typeof window === "undefined") return {}; const p = new URLSearchParams(window.location.search); const f: Filters = {}; for (const k of FILTER_KEYS) { const v = p.get(k); if (v) f[k] = v; } return f; };
  const [f, setF] = useState<Filters>(initial || {});
  useEffect(() => { if (!initial) setF(read()); const h = () => setF(read()); window.addEventListener("popstate", h); return () => window.removeEventListener("popstate", h); }, []);
  const set = useCallback((k: keyof Filters, v?: string) => {
    setF(prev => { const next = { ...prev, [k]: v }; if (k === "programme" && v !== prev.programme) next.cohort = undefined; if (!v) delete next[k];
      const p = new URLSearchParams(); for (const [a, b] of Object.entries(next)) if (b) p.set(a, b); window.history.pushState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`); return next; });
  }, []);
  return [f, set];
}
/* ---------- loading the numbers fast ----------
   1. One bundle holds every sector's figures for all three tabs. It is fetched once, kept in this browser with the data
      version, and reused: switching sectors or tabs needs no server request. A tiny version check refreshes it after an import.
   2. Other combinations (programme, cohort, state, organisation) are fetched once each and remembered for the session.
   3. A request that times out or fails on the server is retried once, quietly, before any message is shown. */
const STORE = "socent360-bundle-v2";
type Bundle = { version: string; overview: Record<string, any>; impact: Record<string, any>; organisations: any };
let bundle: Bundle | null = null; let bundleStarted = false; const listeners = new Set<() => void>();
function setBundle(b: Bundle) { bundle = b; listeners.forEach(l => l()); }
async function getJSON(url: string, init?: RequestInit, timeoutMs = 40000): Promise<any> {
  for (let tryNo = 0; tryNo < 2; tryNo++) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(url, { ...init, signal: ctl.signal }); const txt = await r.text(); let j: any = null; try { j = JSON.parse(txt); } catch { /* not JSON */ }
      if (r.ok && j) return j;
      if (r.status < 500 && j?.error) throw Object.assign(new Error(j.error), { final: true });
      if (tryNo === 1) throw new Error(r.status === 504 ? "The server took too long to answer (timeout)." : `The server answered with an error (${r.status}).`);
    } catch (e: any) {
      if (e.final || tryNo === 1) throw e.name === "AbortError" ? new Error("The numbers took longer than 40 seconds to load.") : e;
    } finally { clearTimeout(timer); }
  }
  throw new Error("Couldn't load the numbers.");
}
export function startBundle() {
  if (bundleStarted || typeof window === "undefined") return; bundleStarted = true;
  try { const raw = localStorage.getItem(STORE); if (raw) setBundle(JSON.parse(raw)); } catch { /* storage unavailable */ }
  const refresh = async () => {
    try {
      const v = await getJSON("/api/dashboard/version", undefined, 20000);
      if (!v?.version || v.version === bundle?.version) return;
      const b = await getJSON("/api/dashboard/bundle", undefined, 60000);
      if (b?.version) { setBundle(b); try { localStorage.setItem(STORE, JSON.stringify(b)); } catch { /* too large or private mode: keep in memory */ } }
    } catch { /* the pages still fetch what they need themselves */ }
  };
  const idle = (window as any).requestIdleCallback || ((fn: () => void) => setTimeout(fn, 400));
  idle(() => refresh());
}
export function clearBundle() { try { localStorage.removeItem(STORE); } catch { /* ignore */ } bundle = null; }
function fromBundle(url: string, key: string): any | null {
  if (!bundle) return null;
  let f: any; try { f = JSON.parse(key).filters || {}; } catch { return null; }
  const ks = Object.keys(f).filter(k => f[k]);
  /* the bundle holds "all", each sector and each programme on its own */
  if (ks.length > 1 || ks.some(k => k !== "sector" && k !== "programme")) return null;
  const bk = f.programme ? `p:${f.programme}` : f.sector || "";
  if (url.endsWith("/overview")) return bundle.overview?.[bk] ?? null;
  if (url.endsWith("/impact")) return bundle.impact?.[bk] ?? null;
  if (url.endsWith("/organisations") && bundle.organisations) return f.sector ? { ...bundle.organisations, rows: bundle.organisations.rows.filter((r: any) => r.sector === f.sector) } : f.programme ? { ...bundle.organisations, rows: bundle.organisations.rows.filter((r: any) => (r.programmes || []).includes(f.programme)) } : bundle.organisations;
  return null;
}
const seen = new Map<string, { at: number; data: unknown }>();
export function useData<T>(url: string, body: unknown, initial?: { key: string; data: T } | null) {
  const key = JSON.stringify(body);
  if (initial && initial.key === key && !seen.has(url + key)) seen.set(url + key, { at: Date.now(), data: initial.data });
  const pick = () => (initial && initial.key === key ? initial.data : (seen.get(url + key)?.data as T) ?? (fromBundle(url, key) as T) ?? null);
  const [d, setD] = useState<T | null>(pick); const [dKey, setDKey] = useState<string>(pick() ? key : "");
  const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(!pick()); const [attempt, setAttempt] = useState(0);
  useEffect(() => { startBundle(); const l = () => { const b = fromBundle(url, key); if (b) { setD(b); setDKey(key); setLoading(false); setErr(null); } }; listeners.add(l); return () => { listeners.delete(l); }; }, [url, key]);
  useEffect(() => {
    const ready = (initial && initial.key === key && attempt === 0) ? initial.data : (attempt === 0 ? ((seen.get(url + key)?.data as T) ?? fromBundle(url, key)) : null);
    if (ready) { setD(ready as T); setDKey(key); setLoading(false); setErr(null); return; }
    let live = true; setLoading(true); setErr(null);
    getJSON(url, { method: "POST", headers: { "content-type": "application/json" }, body: key })
      .then(j => { seen.set(url + key, { at: Date.now(), data: j }); if (live) { setD(j); setDKey(key); } })
      .catch(e => live && setErr(e.message)).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [url, key, attempt]);
  /* stale: the figures on screen belong to a different selection (e.g. the previous sector) */
  return { d, err, loading, stale: !!d && dKey !== key, retry: () => setAttempt(a => a + 1) };
}

/* ---------- the organisations behind a number ---------- */
export type DrillReq = { kind: string; key: string } | null;
export function Drill({ req, f, onClose }: { req: DrillReq; f: Filters; onClose: () => void }) {
  const [d, setD] = useState<{ title: string; orgs: { id: string; name: string; sector: string; detail?: string }[]; also?: { id: string; name: string; sector: string; detail?: string }[] } | null>(null);
  useEffect(() => { if (!req) return; setD(null);
    fetch("/api/dashboard/drill", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ filters: f, ...req }) }).then(r => r.json()).then(setD).catch(() => setD({ title: "Couldn't load", orgs: [] })); }, [req, f]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!req) return null;
  return <><div className="drill-bg" onClick={onClose} /><aside className="drill" role="dialog" aria-label="Organisations">
    <header><div><h3>{d?.title || "Loading…"}</h3><div className="note" style={{ marginTop: 2 }}>{d ? `${d.orgs.length} organisation${d.orgs.length === 1 ? "" : "s"}` : ""}</div></div><button className="x" onClick={onClose} aria-label="Close">×</button></header>
    <div className="drill-body"><ul>{(d?.orgs || []).map(o => <li key={o.id || o.name}>{o.id ? <a href={`/organisations/${o.id}`}>{o.name}</a> : <b>{o.name}</b>}<span>{o.sector}{o.detail ? ` · ${o.detail}` : ""}</span></li>)}</ul>
    {d?.also?.length ? <><div className="drill-sub"><b>other organisations also working in this space · {d.also.length}</b><span>counted in their main sector, they also work here</span></div>
      <ul>{d.also.map(o => <li key={o.id || o.name}><a href={`/organisations/${o.id}`}>{o.name}</a><span>main sector: {o.sector}{o.detail ? ` · ${o.detail}` : ""}</span></li>)}</ul></> : null}</div></aside></>;
}

export function Skeleton() {
  return <div className="dash" aria-busy="true" aria-label="Loading the latest numbers"><div className="skel-band" /><div className="skel">{Array.from({ length: 11 }, (_, i) => <div key={i} />)}</div></div>;
}
export function LoadError({ err, retry }: { err: string; retry: () => void }) {
  return <div className="dash"><div className="errbox"><b>{err}</b><p style={{ margin: "8px 0 12px", color: "#4e5557" }}>Try again. If it keeps happening, an Admin can open <a href="/api/health" target="_blank" rel="noreferrer">/api/health</a> to see which step is slow.</p>
    <button type="button" onClick={retry} style={{ background: "#b21010", color: "#fff", border: 0, padding: "8px 16px", fontWeight: 700 }}>Try again</button></div></div>;
}
export function Live({ at }: { at?: string | null }) {
  const d = at ? new Date(at) : null;
  return <span className="live"><i className="dot" />live · last data {d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>;
}

/* ---------- style C: small red line icons beside each card label, picked from the label's words ---------- */
const ICONS: [RegExp, string][] = [
  [/survival|operating|status/, '<path d="M20 6 9 17l-5-5"/>'],
  [/founder|women|led/, '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 11a3 3 0 1 0 0-6M21 20c0-2-1-4-4-5"/>'],
  [/employee|team|staff/, '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6"/>'],
  [/multiplier|grown|growth/, '<path d="M4 18 10 12l4 4 6-8M14 8h6v6"/>'],
  [/award|recognition/, '<circle cx="12" cy="9" r="5"/><path d="M8.5 13 7 21l5-3 5 3-1.5-8"/>'],
  [/cheque/, '<rect x="3" y="6" width="18" height="12"/><path d="M3 10h18"/>'],
  [/capital|funds|raised|income|disbursed|money/, '<path d="M6 4h12M6 9h12M6 4c5 0 7 2 7 5s-3 5-7 5l8 6"/>'],
  [/student|school|teacher|education/, '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>'],
  [/health|patient/, '<path d="M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>'],
  [/disabilit|access/, '<circle cx="12" cy="4" r="2"/><path d="M12 7v6h5l2 5M12 10H8M9 21a5 5 0 1 1 5-7"/>'],
  [/justice|court/, '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>'],
  [/skill|livelihood/, '<path d="M14 7l3-3 3 3-3 3M17 4v6M4 20l9-9"/>'],
  [/state|where|geograph/, '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>'],
  [/participant|reach|people/, '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'],
  [/organisation|sector|programme/, '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>'],
  [/readiness/, '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>']
];
export function Lbl({ t }: { t: string }) {
  const p = ICONS.find(([re]) => re.test(t.toLowerCase()))?.[1] || ICONS[ICONS.length - 2][1];
  void p; /* icons removed at the team's request; labels only */
  return <div className="k kc">{t}</div>;
}
export const Pill = ({ children }: { children: React.ReactNode }) => <span className="pill">{children}</span>;

/* ---------- the final design's building blocks ---------- */
export function PdfButton({ title }: { title: string }) {
  const [open, setOpen] = useState(false); const [size, setSize] = useState<"landscape" | "portrait">("landscape"); const [defs, setDefs] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f); }, [open]);
  const go = () => {
    setOpen(false);
    /* the PDF is made by the browser from this page: A4, chosen orientation, cards never split; nothing extra to load */
    const st = document.createElement("style"); st.id = "pdf-page"; st.textContent = `@page { size: A4 ${size}; margin: 12mm; }`; document.head.appendChild(st);
    let defsEl: HTMLElement | null = null;
    if (defs) { const items = [...document.querySelectorAll<HTMLElement>("[data-tip]")].map(b => { const t = JSON.parse(b.dataset.tip || "{}"); const card = b.closest(".st, .c, .hero, .scard"); const name = card?.querySelector("h3, .k")?.textContent || ""; return { name, ...t }; }).filter((x, i, a) => x.name && a.findIndex(y => y.name === x.name) === i);
      defsEl = document.createElement("div"); defsEl.className = "pdefs print-only"; defsEl.innerHTML = `<h2>definitions</h2><dl>${items.map(x => `<dt>${x.name}</dt><dd>${x.definition} Source: ${x.source}. Period: ${x.period}. Coverage: ${x.coverage}.</dd>`).join("")}</dl>`;
      document.querySelector(".dash")?.appendChild(defsEl); }
    const old = document.title; document.title = `SocEnt 360 · ${title} · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
    const done = () => { st.remove(); defsEl?.remove(); document.title = old; window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done); window.print(); setTimeout(done, 60000);
  };
  return <div className="pdfw" ref={ref}>
    <button type="button" className="pdf" onClick={() => setOpen(!open)} aria-expanded={open}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>Download PDF</button>
    {open ? <div className="pmenu" role="dialog" aria-label="Download this page"><div className="h">download this page</div>
      <label className={size === "landscape" ? "sel" : ""}><input type="radio" name="pdfsize" checked={size === "landscape"} onChange={() => setSize("landscape")} /><div><b>PDF · A4 landscape</b><span>this page with your current filters</span></div></label>
      <label className={size === "portrait" ? "sel" : ""}><input type="radio" name="pdfsize" checked={size === "portrait"} onChange={() => setSize("portrait")} /><div><b>PDF · A4 portrait</b><span>best for printing</span></div></label>
      <label><input type="checkbox" checked={defs} onChange={e => setDefs(e.target.checked)} /><div><b>include definitions</b><span>adds the (i) notes as a final page</span></div></label>
      <button type="button" className="go" onClick={go}>Download PDF</button><div className="h" style={{ paddingTop: 0 }}>in the print window, choose “Save as PDF”</div></div> : null}
  </div>;
}
/* page header: title, subtitle, live note, Download PDF, then controls; prints with the filters used and a footer */
export function PageHead({ title, titleNode, sub, at, children, crumb, flat, f, options }: { title: string; titleNode?: React.ReactNode; sub?: React.ReactNode; at?: string | null; children?: React.ReactNode; crumb?: React.ReactNode; flat?: boolean; f?: Filters; options?: Options }) {
  const ctx = f ? FILTER_KEYS.map(k => { const v = f[k]; const lab = v ? ((options as any)?.[k] || []).find((o: any) => o.value === v)?.label || v : "all"; return `${k}: ${lab}`; }) : [];
  return <div className={`band${flat ? " flat" : ""}`}>{crumb ? <div className="crumb">{crumb}</div> : null}
    <div className="bh"><h1>{titleNode || title}</h1>{sub ? <span className="sub">{sub}</span> : null}<div className="act"><Live at={at} /><PdfButton title={title} /></div></div>
    {ctx.length ? <div className="pctx">{ctx.map(c => <span key={c}>{c}</span>)}<span>downloaded {new Date().toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span></div> : null}
    {children}</div>;
}
export function PrintFoot() { return <><div className="fxnote">{FX_NOTE}</div><div className="pfoot"><span>SocEnt 360 · the^delta · confidential, for internal use</span><span>figures as reported by organisations · {FX_NOTE} · definitions in the (i) notes</span></div></>; }
export type Row = { label: string; value: number; text: string; onClick?: () => void };
export function Hero({ k, v, s, rows, ft, tip, pill }: { k: string; v: string; s?: React.ReactNode; rows?: Row[]; ft?: { b: string; t: string; onClick?: () => void }[]; tip?: Tip | null; pill?: string }) {
  const mx = Math.max(1, ...(rows || []).map(r => r.value));
  return <div className="hero"><Info tip={tip} /><div className="k">{k}</div><div className="v">{v}</div>{s ? <div className="s">{s}</div> : null}{pill ? <span className="pill">{pill}</span> : null}
    {rows?.length ? <ul>{rows.map(r => <li key={r.label} className={r.onClick ? "click" : ""} onClick={r.onClick}><span>{r.label}</span><i><b style={{ width: `${(r.value / mx) * 100}%` }} /></i><em>{r.text}</em></li>)}</ul> : null}
    {ft?.length ? <div className="ft">{ft.map(x => <div key={x.t} className={x.onClick ? "click" : ""} onClick={x.onClick}><b>{x.b}</b>{x.t}</div>)}</div> : null}</div>;
}
export function St({ k, v, s, tip, red, grey, onClick }: { k: string; v: React.ReactNode; s?: React.ReactNode; tip?: Tip | null; red?: boolean; grey?: boolean; onClick?: () => void }) {
  return <div className={`st${onClick ? " click" : ""}`} onClick={onClick}><Info tip={tip} /><div className="k">{k}</div><div className={`v${red ? " r" : ""}${grey ? " g" : ""}`}>{typeof v === "string" && v.length > 9 ? <span className="vm">{v}</span> : v}</div>{s ? <div className="s">{s}</div> : null}</div>;
}
export function Panel({ hero, children }: { hero: React.ReactNode; children: React.ReactNode }) { return <div className="wrap">{hero}<div className="grid10">{children}</div></div>; }
export function Card({ span, title, lede, tip, children, className = "" }: { span: number; title: React.ReactNode; lede?: React.ReactNode; tip?: Tip | null; children: React.ReactNode; className?: string }) {
  return <section className={`c s${span} ${className}`}><Info tip={tip} /><h3>{title}</h3>{lede ? <div className="lede">{lede}</div> : null}{children}</section>;
}
