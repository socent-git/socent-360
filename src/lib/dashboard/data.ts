/* SocEnt 360 · dashboard data. Everything shown is calculated from ACTIVE readings, grants and memberships.
   Loaded once and reused until the data changes (any import, undo or conflict decision). */
import type { Q } from "../register/db-types";
import MAP from "../../data/india-map.json";

export const SECTORS = [
  { id: "education_learning", name: "Education & Learning" }, { id: "health_wellbeing", name: "Health & Well-being" },
  { id: "agro_aquatic", name: "Agro and Aquatic Livelihoods" }, { id: "career_skilling", name: "Career Awareness, Skilling and Employability" },
  { id: "employment_entrepreneurship", name: "Employment and Entrepreneurship" }, { id: "access_inclusion", name: "Access & Inclusion" },
  { id: "ecosystem_institutional", name: "Ecosystem & Institutional Strengthening" }
];
export const SECTOR_NAME: Record<string, string> = Object.fromEntries(SECTORS.map(s => [s.id, s.name]));
export const STATE_NAMES: Record<string, string> = (MAP as any).names;
/* the operating-geography parser uses a few different codes from the map */
const TO_MAP: Record<string, string> = { CG: "CT", OD: "OR", TS: "TG", UK: "UT", DH: "DN" };
export const toMapCode = (c: string) => TO_MAP[c] || c;

export interface Rd { measure: string; label: string | null; num: number | null; text: string | null; period: string | null; source: string; extra: any; asOf: string | null; recordedAt: string }
export interface Grant { orgId: string | null; label: string; stream: string; kind: string; programme: string | null; stage: string | null; cohortLabel: string | null; period: string | null; donor: string | null; amount: number }
export interface Org {
  id: string; code: string; name: string; legal: string | null; sector: string; sectorName: string; provenance: string | null;
  hq: string | null; hqState: string | null; states: string[]; panIndia: boolean; geoRecorded: boolean; yearFounded: string | null; yearIncorporated: string | null;
  bookStatus: string | null; programmes: string[]; cohorts: string[]; memberships: { programme: string; cohortId: string | null; cohortCode: string | null; track: string | null }[];
  r: Map<string, Rd[]>;       // active readings by measure
  attr: Record<string, string>;
  grants: Grant[];
}
export interface Subject { name: string; r: Map<string, Rd[]>; states?: string[] }
export interface Data {
  version: string; importedAt: string | null; fileName: string | null;
  orgs: Org[]; byId: Map<string, Org>; subjects: Map<string, Subject>; portfolio: Map<string, Rd[]>; cohortRows: Map<string, Rd[]>;
  grants: Grant[]; programmes: { id: string; name: string }[]; cohorts: { id: string; programme: string; code: string; sort: number; legacy: boolean }[];
  aliases: Map<string, string[]>;
}

let cache: Data | null = null; let checkedAt = 0; let checking: Promise<Data | null> | null = null;
/* Data changes only on an import, an undo or a conflict decision. Check for changes at most every 10 seconds;
   in between, answer straight from memory. Concurrent requests share one check. */
export async function loadData(db: Q): Promise<Data | null> {
  if (cache && Date.now() - checkedAt < 10000) return cache;
  if (checking) return checking;
  checking = reload(db).finally(() => { checking = null; });
  return checking;
}
export function invalidate() { checkedAt = 0; results.clear(); }
/* finished results per page and filter combination, reused until the data changes */
const results = new Map<string, unknown>();
export function remember<T>(D: Data, key: string, make: () => T): T {
  const k = `${D.version}|${key}`; if (results.has(k)) return results.get(k) as T;
  const v = make(); if (results.size > 300) results.clear(); results.set(k, v); return v;
}
async function reload(db: Q): Promise<Data | null> {
  const [v] = await db.query<{ v: string; n: number }>(`select concat_ws('|', (select max(imported_at)::text from register_import), (select count(*) from register_import where undone_at is not null),
    (select max(decided_at)::text from reading), (select max(decided_at)::text from funding_transaction), (select count(*) from reading where status='active'), (select count(*) from funding_transaction where status='active')) as v,
    (select count(*)::int from register_import) as n`);
  checkedAt = Date.now();
  if (!v || !v.n) return null;
  if (cache && cache.version === v.v) return cache;
  const [orgs, rds, grants, mems, progs, cohorts, aliases, imp] = await Promise.all([
    db.query<any>(`select o.id::text, o.org_code, o.display_name, o.legal_name, o.primary_sector, o.thematic_provenance, o.headquarters_text, o.year_founded, o.year_incorporated from organisation o where o.org_code is not null order by o.display_name`),
    db.query<any>(`select org_id::text, subject, case when status = 'conflict' then measure || '_review' else measure end as measure, label, value_num::float8 as num, value_text as text, period, source, extra, as_of::text, recorded_at::text from reading where status = 'active' or (status = 'conflict' and measure = 'book_status')`),
    db.query<any>(`select org_id::text, source_org_label, stream, stream_kind, programme_id, stage, cohort_label, grant_period, donor, disbursed_inr::float8 as amount from funding_transaction where status = 'active'`),
    db.query<any>(`select m.org_id::text, m.programme_id, m.cohort_id::text, c.code, m.track from programme_membership m left join cohort c on c.id = m.cohort_id`),
    db.query<any>(`select id, name from programme where id in (select distinct programme_id from programme_membership) order by sort_order`),
    db.query<any>(`select id::text, programme_id, code, coalesce(sort_key, 999) as sort_key, is_legacy_code from cohort where id in (select cohort_id from programme_membership where cohort_id is not null) order by sort_key`),
    db.query<any>(`select org_id::text, alias from org_alias`),
    db.query<any>(`select imported_at::text, file_name from register_import where undone_at is null order by imported_at desc limit 1`)
  ]);
  const byId = new Map<string, Org>();
  for (const o of orgs) byId.set(o.id, { id: o.id, code: o.org_code, name: o.display_name, legal: o.legal_name, sector: o.primary_sector, sectorName: SECTOR_NAME[o.primary_sector] || o.primary_sector,
    provenance: o.thematic_provenance, hq: o.headquarters_text ? String(o.headquarters_text).trim() : null, hqState: null, states: [], panIndia: false, geoRecorded: false,
    yearFounded: o.year_founded, yearIncorporated: o.year_incorporated, bookStatus: null, programmes: [], cohorts: [], memberships: [], r: new Map(), attr: {}, grants: [] });
  const subjects = new Map<string, Subject>(); const portfolio = new Map<string, Rd[]>(); const cohortRows = new Map<string, Rd[]>();
  const push = (m: Map<string, Rd[]>, k: string, x: Rd) => (m.get(k) || m.set(k, []).get(k)!).push(x);
  for (const r of rds) {
    const x: Rd = { measure: r.measure, label: r.label, num: r.num, text: r.text, period: r.period, source: r.source, extra: r.extra || {}, asOf: r.as_of, recordedAt: r.recorded_at };
    if (r.org_id) {
      const o = byId.get(r.org_id); if (!o) continue;
      if (r.measure.startsWith("attr:")) { /* team corrections win over the workbook; otherwise the newest value */
        const k = r.measure.slice(5); const pri = /^Confirmed by the/.test(r.source) ? 1 : 0; const cur = (o as any)["_p_" + k] ?? -1;
        if (pri > cur || (pri === cur && r.recorded_at > (o as any)["_t_" + k])) { o.attr[k] = r.text; (o as any)["_t_" + k] = r.recorded_at; (o as any)["_p_" + k] = pri; } continue; }
      push(o.r, r.measure, x);
    } else if (r.subject === "portfolio") push(portfolio, r.measure, x);
    else if (String(r.subject).startsWith("cohort:")) push(cohortRows, r.subject.slice(7), x);
    else { const s = subjects.get(r.subject) || { name: r.subject, r: new Map() }; push(s.r, r.measure, x); subjects.set(r.subject, s); }
  }
  const G: Grant[] = grants.map((g: any) => ({ orgId: g.org_id, label: g.source_org_label, stream: g.stream, kind: g.stream_kind, programme: g.programme_id, stage: g.stage, cohortLabel: g.cohort_label, period: g.grant_period, donor: g.donor, amount: g.amount }));
  for (const g of G) if (g.orgId) byId.get(g.orgId)?.grants.push(g);
  for (const m of mems) { const o = byId.get(m.org_id); if (!o) continue; o.memberships.push({ programme: m.programme_id, cohortId: m.cohort_id, cohortCode: m.code, track: m.track }); if (!o.programmes.includes(m.programme_id)) o.programmes.push(m.programme_id); if (m.cohort_id && !o.cohorts.includes(m.cohort_id)) o.cohorts.push(m.cohort_id); }
  const al = new Map<string, string[]>(); for (const a of aliases) (al.get(a.org_id) || al.set(a.org_id, []).get(a.org_id)!).push(a.alias);
  /* a name once outside the register that is now linked to an organisation (by alias) is no longer counted separately */
  const known = new Set([...byId.values()].flatMap(o => [o.name, o.legal || ""]).concat(aliases.map((a: any) => a.alias)).map(s => String(s).trim().toLowerCase()).filter(Boolean));
  for (const k of [...subjects.keys()]) if (known.has(k.trim().toLowerCase())) subjects.delete(k);
  for (const s of subjects.values()) s.states = (s.r.get("impact_geo") || []).filter(g => g.label === "State named" && g.text).map(g => g.text!);
  for (const o of byId.values()) {
    for (const g of o.r.get("impact_geo") || []) { if (g.label === "State named" && g.text) { if (!o.states.includes(g.text)) o.states.push(g.text); o.geoRecorded = true; } else if (g.label === "Pan India") { o.panIndia = true; o.geoRecorded = true; } }
    for (const k of Object.keys(o.attr)) if (o.attr[k] === "__not_recorded__") delete o.attr[k];
    if (o.attr.legal_name) o.legal = o.attr.legal_name;
    if (o.attr.headquarters === undefined && (o as any)._p_headquarters === 1) o.hq = null;
    if (o.attr.year_founded === undefined && (o as any)._p_year_founded === 1) o.yearFounded = null;
    if (o.attr.year_incorporated === undefined && (o as any)._p_year_incorporated === 1) o.yearIncorporated = null;
    if (o.attr.sector) { const s = SECTORS.find(x => x.name === o.attr.sector); if (s) { o.sector = s.id; o.sectorName = s.name; } }
    o.hqState = o.attr.hq_state ? toMapCode(o.attr.hq_state) : null;
    o.bookStatus = (o.r.get("book_status") || [])[0]?.text || null;
    if (o.attr.legal_name) o.legal = o.attr.legal_name;
  }
  cache = { version: v.v, importedAt: imp[0]?.imported_at || null, fileName: imp[0]?.file_name || null, orgs: [...byId.values()], byId, subjects, portfolio, cohortRows, grants: G,
    programmes: progs, cohorts: cohorts.map((c: any) => ({ id: c.id, programme: c.programme_id, code: c.code, sort: c.sort_key, legacy: c.is_legacy_code })), aliases: al };
  return cache;
}

/* ---------- filters (shared by every tab) ---------- */
export interface Filters { sector?: string; programme?: string; cohort?: string; state?: string; org?: string }
const KEYS: (keyof Filters)[] = ["sector", "programme", "cohort", "state", "org"];
export function cleanFilters(f: any): Filters { const o: Filters = {}; for (const k of KEYS) if (typeof f?.[k] === "string" && f[k] && f[k].length < 80) o[k] = f[k]; return o; }
export const anyFilter = (f: Filters) => KEYS.some(k => f[k]);
export function inScope(o: Org, f: Filters, ignore: (keyof Filters)[] = []) {
  const on = (k: keyof Filters) => f[k] && !ignore.includes(k);
  if (on("sector") && o.sector !== f.sector) return false;
  if (on("programme") && !o.programmes.includes(f.programme!)) return false;
  if (on("cohort")) { const [pg, code] = f.cohort!.includes("|") ? f.cohort!.split("|") : [null, null];
    if (!(pg ? o.memberships.some(m => m.programme === pg && m.cohortCode === code) : o.cohorts.includes(f.cohort!))) return false; }
  if (on("state") && !o.states.includes(f.state!)) return false;
  if (on("org") && o.id !== f.org) return false;
  return true;
}
export const scope = (D: Data, f: Filters, ignore: (keyof Filters)[] = []) => D.orgs.filter(o => inScope(o, f, ignore));
export function grantsIn(D: Data, f: Filters, orgs: Org[]) {
  const ids = new Set(orgs.map(o => o.id));
  return D.grants.filter(g => (g.orgId ? ids.has(g.orgId) : !anyFilter(f)) && (!f.programme || g.programme === f.programme));
}
/* helpers */
export const first = (o: Org | Subject, m: string) => (o.r.get(m) || [])[0] || null;
export const val = (o: Org | Subject, m: string) => first(o, m)?.num ?? null;
export const all = (o: Org | Subject, m: string) => o.r.get(m) || [];
export const sum = (xs: (number | null | undefined)[]) => xs.reduce<number>((t, x) => t + (x ?? 0), 0);
export function options(D: Data) {
  const states = [...new Set(D.orgs.flatMap(o => o.states))].map(c => ({ value: c, label: STATE_NAMES[c] || c })).sort((a, b) => a.label.localeCompare(b.label));
  return { sector: SECTORS.map(s => ({ value: s.id, label: s.name })), programme: D.programmes.map(p => ({ value: p.id, label: p.name })),
    cohort: (() => { const seen = new Map<string, { value: string; label: string; programme: string; sort: number }>();
      for (const o of D.orgs) for (const m of o.memberships) { if (!m.cohortCode) continue; const v = `${m.programme}|${m.cohortCode}`;
        if (!seen.has(v)) seen.set(v, { value: v, label: `${D.programmes.find(p => p.id === m.programme)?.name || m.programme} · ${m.cohortCode}`, programme: m.programme, sort: D.cohorts.find(c => c.programme === m.programme && c.code === m.cohortCode)?.sort ?? 999 }); }
      return [...seen.values()].sort((a, b) => a.programme.localeCompare(b.programme) || a.sort - b.sort || a.label.localeCompare(b.label)).map(({ sort, ...x }) => x); })(), state: states, org: D.orgs.map(o => ({ value: o.id, label: o.name })) };
}
