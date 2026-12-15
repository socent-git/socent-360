/* SocEnt 360 · dashboard data. Everything shown is calculated from ACTIVE readings, grants and memberships.
   Loaded once and reused until the data changes (any import, undo or conflict decision). */
import type { Q } from "../register/db-types";
import GADD from "../../../data/grant-additions.json";
import PTOT from "../../../data/programme-totals.json";
import CDATES from "../../../data/cohort-dates.json";
import MAP from "../../data/india-map.json";
import { parseOperatingGeography } from "../register/geography";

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
/* who an organisation's programmes serve: filled only where a cohort book or the Catalysts for Change book says so, with the words kept as evidence */
export const GROUPS: { id: string; label: string; re: RegExp }[] = [
  { id: "women", label: "Women & girls", re: /\b(women|woman|girls?|mothers|female)\b/i },
  { id: "children", label: "Children", re: /\b(children|child|kids|early childhood|anganwadis?|pre-?school(ers)?)\b/i },
  { id: "youth", label: "Adolescents & youth", re: /\b(youth|young people|young adults?|adolescen\w*|teenagers?|care[- ]leavers?)\b/i },
  { id: "pwd", label: "Persons with disabilities", re: /\b(disabilit\w*|disabled|divyang\w*|PwDs?|visually impaired|blind|deaf|hearing[- ]impaired|neurodiverg\w*|autis\w*|special needs|differently[- ]abled)\b/i },
  { id: "farmers", label: "Farmers & fishers", re: /\b(farmers?|fishers?|fish farmers|fisherfolk|smallholders?|agricultural workers)\b/i },
  { id: "tribal", label: "Tribal & Adivasi communities", re: /\b(tribal|tribes?|adivasis?|indigenous)\b/i },
  { id: "trans", label: "Transgender & queer people", re: /\b(transgender|trans people|trans persons|queer|LGBTQIA?\+?|gender and sexual minorit\w*)\b/i },
  { id: "workers", label: "Migrants & informal workers", re: /\b(migrants?|migrant workers|informal (sector )?workers?|daily[- ]wage\w*|gig workers|domestic workers|truck drivers|drivers|artisans?|weavers?|waste[- ]pickers?)\b/i }
];
export const GROUP_LABEL: Record<string, string> = Object.fromEntries(GROUPS.map(g => [g.id, g.label]));
/* the Catalysts for Change submission ticks five broad areas; each maps to one of the seven sectors */
const REPORTED_TO_SECTOR: [RegExp, string][] = [[/skilling|employment$/i, "career_skilling"], [/^education/i, "education_learning"], [/ecosystem/i, "ecosystem_institutional"], [/entrepreneur/i, "employment_entrepreneurship"], [/health/i, "health_wellbeing"]];
export interface Issue { field: string; type: string; current: string | null; proposed: string | null; proof: string | null; note: string | null; pending: boolean }
export interface Fix { field: string; now: string | null; was: string | null; proof: string | null; note: string | null }
export interface Org {
  id: string; code: string; name: string; legal: string | null; sector: string; sectorName: string; provenance: string | null;
  sectorProvisional: boolean; alsoSectors: string[]; groups: { id: string; label: string; evidence: string; source: string }[]; funders: string[]; issues: Issue[]; fixes: Fix[];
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
  grants: Grant[]; programmes: { id: string; name: string }[]; cohorts: { id: string; programme: string; code: string; sort: number; legacy: boolean; start: string | null; end: string | null; schedule: string | null }[];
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
    db.query<any>(`select org_id::text, subject, case when status = 'conflict' then measure || '_review' else measure end as measure, label, value_num::float8 as num, value_text as text, period, source, extra, as_of::text, recorded_at::text from reading where status = 'active' or (status = 'conflict' and (measure = 'book_status' or measure like 'review:%'))`),
    db.query<any>(`select org_id::text, source_org_label, stream, stream_kind, programme_id, stage, cohort_label, grant_period, donor, disbursed_inr::float8 as amount from funding_transaction where status = 'active'`),
    db.query<any>(`select m.org_id::text, m.programme_id, m.cohort_id::text, c.code, m.track from programme_membership m left join cohort c on c.id = m.cohort_id`),
    db.query<any>(`select id, name from programme where id in (select distinct programme_id from programme_membership) order by sort_order`),
    db.query<any>(`select id::text, programme_id, code, coalesce(sort_key, 999) as sort_key, is_legacy_code, start_date::text, end_date::text, schedule_label from cohort order by sort_key`),
    db.query<any>(`select org_id::text, alias from org_alias`),
    db.query<any>(`select imported_at::text, file_name from register_import where undone_at is null order by imported_at desc limit 1`)
  ]);
  const byId = new Map<string, Org>();
  for (const o of orgs) byId.set(o.id, { id: o.id, code: o.org_code, name: o.display_name, legal: o.legal_name, sector: o.primary_sector, sectorName: SECTOR_NAME[o.primary_sector] || o.primary_sector,
    provenance: o.thematic_provenance, hq: o.headquarters_text ? String(o.headquarters_text).trim() : null, hqState: null, states: [], panIndia: false, geoRecorded: false,
    yearFounded: o.year_founded, yearIncorporated: o.year_incorporated, bookStatus: null, programmes: [], cohorts: [], memberships: [], r: new Map(), attr: {}, grants: [],
    sectorProvisional: false, alsoSectors: [], groups: [], funders: [], issues: [], fixes: [] });
  const subjects = new Map<string, Subject>(); const portfolio = new Map<string, Rd[]>(); const cohortRows = new Map<string, Rd[]>();
  const push = (m: Map<string, Rd[]>, k: string, x: Rd) => (m.get(k) || m.set(k, []).get(k)!).push(x);
  for (const r of rds) {
    const x: Rd = { measure: r.measure, label: r.label, num: r.num, text: r.text, period: r.period, source: r.source, extra: r.extra || {}, asOf: r.as_of, recordedAt: r.recorded_at };
    if (r.org_id) {
      const o = byId.get(r.org_id); if (!o) continue;
      /* an audit finding: waiting for an Admin (listed on the profile), or decided (the chosen value wins over the workbook) */
      if (r.measure.startsWith("review:")) { const pending = r.measure.endsWith("_review"); const field = r.measure.slice(7).replace(/_review$/, ""); const e = r.extra || {};
        o.issues.push({ field, type: e.type || "review", current: e.current ?? null, proposed: r.text, proof: e.proof ?? null, note: e.note ?? null, pending });
        if (!pending) { const cur = (o as any)["_p_" + field] ?? -1; if (2 >= cur) { o.attr[field] = r.text; (o as any)["_t_" + field] = r.recorded_at; (o as any)["_p_" + field] = 2; (o as any)._decided = { ...((o as any)._decided || {}), [field]: true }; } }
        continue; }
      if (r.measure === "issue") { const e = r.extra || {}; o.issues.push({ field: r.label || "", type: e.type || "issue", current: r.text, proposed: null, proof: e.proof ?? null, note: e.note ?? null, pending: true }); continue; }
      if (r.measure === "audit_fix") { const e = r.extra || {}; o.fixes.push({ field: r.label || "", now: r.text, was: e.was ?? null, proof: e.proof ?? null, note: e.note ?? null }); continue; }
      if (r.measure.startsWith("attr:")) { /* team corrections win over the workbook; otherwise the newest value */
        const k = r.measure.slice(5); const pri = /^Confirmed by the/.test(r.source) ? 1 : 0; const cur = (o as any)["_p_" + k] ?? -1;
        if (pri > cur || (pri === cur && r.recorded_at > (o as any)["_t_" + k])) { o.attr[k] = r.text; (o as any)["_t_" + k] = r.recorded_at; (o as any)["_p_" + k] = pri; } continue; }
      push(o.r, r.measure, x);
    } else if (r.subject === "portfolio") push(portfolio, r.measure, x);
    else if (String(r.subject).startsWith("cohort:")) push(cohortRows, r.subject.slice(7), x);
    else { const s = subjects.get(r.subject) || { name: r.subject, r: new Map() }; push(s.r, r.measure, x); subjects.set(r.subject, s); }
  }
  const G: Grant[] = grants.map((g: any) => ({ orgId: g.org_id, label: g.source_org_label, stream: g.stream, kind: g.stream_kind, programme: g.programme_id, stage: g.stage, cohortLabel: g.cohort_label, period: g.grant_period, donor: g.donor, amount: g.amount }));
  /* rows the register can't read (shifted columns, "see below") and Launchpad's programme total: counted on the team's instruction, 15 Dec 2026.
     Each is skipped if the register already has a grant with the same donor and amount, so fixing the register never double counts. */
  { const byCode = new Map(orgs.map((o: any) => [o.org_code, o.id]));
    const has = (donor: string, amt: number) => G.some(g => Math.abs(g.amount - amt) < 1 && (!donor || (g.donor || "").toLowerCase().includes(donor.toLowerCase().split(" ")[0])));
    for (const a of (GADD as any).rows) if (!has(a.donor, a.amount)) G.push({ orgId: a.org_code ? (byCode.get(a.org_code) as string) ?? null : null, label: a.label, stream: "Other grants", kind: "funding_stream", programme: null, stage: null, cohortLabel: null, period: a.period, donor: a.donor, amount: a.amount });
    for (const [pid, t] of Object.entries(PTOT as any)) { if (pid === "note") continue; const x = t as any;
      if (!G.some(g => g.programme === pid)) G.push({ orgId: null, label: `${pid} programme total (no grant-by-grant record)`, stream: "Launchpad", kind: "programme", programme: pid, stage: null, cohortLabel: null, period: null, donor: null, amount: x.amount }); } }
  for (const g of G) if (g.orgId) { const o = byId.get(g.orgId); if (o) { o.grants.push(g); const d = g.donor || "Not specified"; if (!o.funders.includes(d)) o.funders.push(d); } }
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
    /* identity values chosen by the team (corrections, audit fixes, decided audit findings) */
    if (o.attr.display_name) o.name = o.attr.display_name.trim();
    if (o.attr.headquarters) o.hq = o.attr.headquarters.trim();
    if (o.attr.year_founded) o.yearFounded = o.attr.year_founded;
    if ((o as any)._decided?.headquarters) { const g = parseOperatingGeography(o.attr.headquarters); o.attr.hq_state = g.states[0] || ""; if (!o.attr.hq_state) delete o.attr.hq_state; }
    for (const k of ["website", "website_url"]) if (o.attr[k] && /^https?:\/\/-?\/?$|^-$/.test(o.attr[k].trim())) delete o.attr[k];   /* "-" is a placeholder, not a link */
    if ((o as any)._decided?.website) o.attr.website_url = o.attr.website;
    o.hqState = o.attr.hq_state ? toMapCode(o.attr.hq_state) : null;
    /* one sector each: the Catalysts for Change sector; provisional where there is no Catalysts profile. Other areas it ticked = "see also" */
    o.sectorProvisional = !/catalysts for change profile-backed/i.test(o.attr.sector_provenance || o.provenance || "");
    o.alsoSectors = [...new Set((o.attr.sectors_reported || "").split(/[,;\n]+/).map(t => t.trim()).map(t => REPORTED_TO_SECTOR.find(([re]) => re.test(t))?.[1]).filter((x): x is string => !!x && x !== o.sector))];
    /* who it serves, only from book text */
    const texts: [string | undefined, string][] = [[o.attr.cohort_focus, "Cohort book"], [o.attr.description_2026, "Catalysts for Change book (July 2026 submission)"], [o.attr.catalysts_page ? o.attr.description : undefined, `Catalysts for Change book (${String(o.attr.catalysts_page || "").replace(/\s*\(.*\)/, "")})`], [o.attr.mission, "Catalysts for Change book (July 2026 submission)"]];
    for (const g of GROUPS) for (const [t, src] of texts) { if (!t) continue; const m = g.re.exec(t); if (!m) continue;
      const sentence = (t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).find(x => g.re.test(x)) || t).trim();
      o.groups.push({ id: g.id, label: g.label, evidence: sentence.length > 220 ? sentence.slice(0, 217).replace(/\s\S*$/, "") + "…" : sentence, source: src }); break; }
    o.bookStatus = (o.r.get("book_status") || [])[0]?.text || null;
    if (o.attr.legal_name) o.legal = o.attr.legal_name;
  }
  cache = { version: v.v, importedAt: imp[0]?.imported_at || null, fileName: imp[0]?.file_name || null, orgs: [...byId.values()], byId, subjects, portfolio, cohortRows, grants: G,
    programmes: progs, cohorts: cohorts.map((c: any) => { const t = (CDATES as any)[c.programme_id]?.[c.code]; /* team-confirmed dates (data/cohort-dates.json) fill in until the register is re-imported */
      return { id: c.id, programme: c.programme_id, code: c.code, sort: c.sort_key, legacy: c.is_legacy_code && !t, start: c.start_date || t?.start || null, end: c.end_date || t?.end || null, schedule: c.schedule_label || (t ? `${t.label} · ${t.source || (CDATES as any).source}` : null) }; }), aliases: al };
  /* programmes the register gives no cohort list (Launchpad, Meri Mitti) ran one cohort each (the^delta team, 14 Dec 2026): every member belongs to it */
  for (const p of ["launchpad", "meri_mitti"]) { if (cache.cohorts.some(c => c.programme === p)) continue;
    const t = (CDATES as any)[p]?.["Cohort 1"]; const id = `one:${p}`;
    cache.cohorts.push({ id, programme: p, code: "Cohort 1", sort: 900, legacy: false, start: t?.start || null, end: t?.end || null, schedule: "Cohort 1" });
    for (const o of cache.orgs) for (const m of o.memberships) if (m.programme === p && !m.cohortId) { m.cohortId = id; m.cohortCode = "Cohort 1"; if (!o.cohorts.includes(id)) o.cohorts.push(id); } }
  return cache;
}

/* a cohort's name and dates as the register's cohort timeline gives them; codes (N/1, A/4) are shown beside, never instead */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthLabel = (d: string | null) => (d ? `${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : null);
export function cohortName(c: { programme: string; code: string; schedule: string | null; start: string | null }) {
  const sch = c.schedule || ""; let m;
  if (c.programme === "pragati") return `Pragati AI for Impact · ${c.start ? c.start.slice(0, 4) : c.code}`;
  if ((m = /^accelerator cohort\s*(\d+)/i.exec(sch))) return `Accelerator cohort ${m[1]}`;
  if ((m = /^cohort\s*(\d+)/i.exec(sch))) return `Incubator cohort ${m[1]}`;
  if ((m = /^tech cohort\s*(\d+)/i.exec(sch))) return `Incubator tech cohort ${m[1]}`;
  if (c.programme === "launchpad") return "Launchpad cohort 1";
  if (c.programme === "meri_mitti") return "Meri Mitti cohort 1";
  return null;
}

/* ---------- filters (shared by every tab) ---------- */
export interface Filters { sector?: string; programme?: string; cohort?: string; state?: string; org?: string; funder?: string; group?: string }
const KEYS: (keyof Filters)[] = ["sector", "programme", "cohort", "state", "org", "funder", "group"];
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
  if (on("funder") && !o.funders.includes(f.funder!)) return false;
  if (on("group") && !o.groups.some(g => g.id === f.group)) return false;
  return true;
}
export const scope = (D: Data, f: Filters, ignore: (keyof Filters)[] = []) => D.orgs.filter(o => inScope(o, f, ignore));
export function grantsIn(D: Data, f: Filters, orgs: Org[]) {
  const ids = new Set(orgs.map(o => o.id));
  return D.grants.filter(g => (g.orgId ? ids.has(g.orgId) : !anyFilter(f)) && (!f.programme || g.programme === f.programme) && (!f.funder || (g.donor || "Not specified") === f.funder));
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
        if (!seen.has(v)) { const c = D.cohorts.find(c => c.programme === m.programme && c.code === m.cohortCode); const nm = c ? cohortName(c) : null;
          seen.set(v, { value: v, label: nm ? (/^Cohort /.test(m.cohortCode) ? nm : `${nm} (${m.cohortCode})`) : `${D.programmes.find(p => p.id === m.programme)?.name || m.programme} · ${m.cohortCode}`, programme: m.programme, sort: c?.sort ?? 999 }); } }
      return [...seen.values()].sort((a, b) => a.programme.localeCompare(b.programme) || a.sort - b.sort || a.label.localeCompare(b.label)).map(({ sort, ...x }) => x); })(), state: states, org: D.orgs.map(o => ({ value: o.id, label: o.name })).sort((a, b) => a.label.localeCompare(b.label)),
    funder: (() => { const m = new Map<string, number>(); for (const g of D.grants) if (g.orgId) m.set(g.donor || "Not specified", (m.get(g.donor || "Not specified") || 0) + g.amount);
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([d]) => ({ value: d, label: d })); })(),
    group: GROUPS.map(g => ({ value: g.id, label: `${g.label} (${D.orgs.filter(o => o.groups.some(x => x.id === g.id)).length})` })) };
}
