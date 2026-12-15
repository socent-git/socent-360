/* Reads the SocEnt360 Reconciliation Control Workbook and turns it into the register the dashboard uses.
   Every rule here comes from the workbook's own control sheets (DASHBOARD DATA RULES, CLASSIFICATION & COHORT, PROGRAMME TAXONOMY).
   The import refuses to load if any check against the SELECTED PORTFOLIO KPI REGISTER fails. */
import * as XLSX from "xlsx";
import COHORT_DATES from "../../../data/cohort-dates.json";
import { parseOperatingGeography } from "./geography";

export const THEMATIC_AREAS = [
  "Education & Learning", "Health & Well-being", "Agro and Aquatic Livelihoods", "Career Awareness, Skilling and Employability",
  "Employment and Entrepreneurship", "Access & Inclusion", "Ecosystem & Institutional Strengthening"
] as const;
export const THEMATIC_ID: Record<string, string> = {
  "Education & Learning": "education_learning", "Health & Well-being": "health_wellbeing", "Agro and Aquatic Livelihoods": "agro_aquatic",
  "Career Awareness, Skilling and Employability": "career_skilling", "Employment and Entrepreneurship": "employment_entrepreneurship",
  "Access & Inclusion": "access_inclusion", "Ecosystem & Institutional Strengthening": "ecosystem_institutional"
};

export interface RegOrg {
  code: string; name: string; legalName: string | null; thematic: string; provenance: string; catalystsPage: string | null;
  description: string | null; mission: string | null; founders: string | null; founderGender: string | null; yearFounded: string | null; yearIncorporated: string | null;
  headquarters: string | null; website: string | null; operatingText: string | null; states: string[]; panIndia: boolean; indiaUnspecified: boolean; international: string[];
  email: string | null; phone: string | null; fields: Record<string, unknown>;
}
export interface RegCohort { programme: string; code: string; label: string; scheduleLabel: string | null; start: string | null; end: string | null; legacy: boolean; sort: number }
export interface RegMembership { orgCode: string; programme: string; cohort: string | null; track: string | null; sourceLabels: string[]; sources: string[] }
export interface RegTxn {
  auditRow: number; orgCode: string | null; sourceLabel: string; stream: string; streamKind: "programme" | "funding_stream"; programme: string | null;
  cohortLabel: string | null; cohort: string | null; grantPeriod: string | null; donor: string | null; entity: string | null; grantType: string | null;
  approved: number | null; disbursed: number; approvedBelow: boolean; matchStatus: string; matchBasis: string | null; sourceSheet: string | null; sourceRow: number | null; notes: string | null;
}
export interface RegImpact {
  orgCode: string; period: "July 2026" | "April 2025"; source: string; submittedAt: string | null; participants: number | null; ft: number | null; pt: number | null;
  incomeCr: number | null; incomeQuality: string | null; livelihood: string | null; incomeEnabled: string | null; avgIncrease: string | null; statesReached: string | null; category: string | null;
  metrics: { label: string; value: number | string | null }[]; extra: Record<string, unknown>;
}
export interface RegReadiness { orgCode: string; cohort: string | null; productBefore: string | null; productAfter: string | null; executionBefore: string | null; executionAfter: string | null; capitalBefore: string | null; capitalAfter: string | null; source: string | null }
export interface Check { id: string; label: string; expected: string; actual: string; pass: boolean; blocking: boolean }
export interface Register {
  orgs: RegOrg[]; cohorts: RegCohort[]; memberships: RegMembership[]; txns: RegTxn[]; impact: RegImpact[]; readiness: RegReadiness[];
  meta: Record<string, unknown>; checks: Check[]; warnings: string[]; ok: boolean;
}

/* ---------- reading helpers ---------- */
type Row = (string | number | boolean | Date | null)[];
const clean = (v: unknown): string | null => { if (v == null) return null; const s = String(v).replace(/\r/g, "").trim(); return s ? s : null; };
const num = (v: unknown): number | null => { if (v == null || v === "") return null; if (typeof v === "number") return isFinite(v) ? v : null; const s = String(v).replace(/[,₹\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
function sheet(wb: XLSX.WorkBook, name: string, headerRow = 1): { header: string[]; rows: Row[]; col: (h: string) => number } {
  const ws = wb.Sheets[name]; if (!ws) throw new Error(`The workbook has no sheet called “${name}”. Use the SocEnt360 Reconciliation Control Workbook.`);
  const all = XLSX.utils.sheet_to_json<Row>(ws, { header: 1, defval: null, raw: true, blankrows: false });
  const header = (all[headerRow - 1] || []).map(h => String(h ?? "").replace(/\s+/g, " ").trim());
  const col = (h: string) => { const i = header.findIndex(x => x === h); if (i < 0) throw new Error(`Sheet “${name}” has no column “${h}”.`); return i; };
  return { header, rows: all.slice(headerRow), col };
}
/* Excel stores some timestamps as day serials (46196.49 = 2026-06-23 11:58); text timestamps are kept as written */
function timestamp(v: unknown): string | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") { const ms = Math.round((v - 25569) * 864e5); return new Date(ms).toISOString().replace("T", " ").slice(0, 19); }
  const s = String(v).trim(); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s : null;
}
/* "May'19" → 2019-05-01 (start) or 2019-05-31 (end); "Ongoing" → null */
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function monthYear(s: string | null, end: boolean): string | null {
  if (!s) return null; const m = /^([A-Za-z]{3})[A-Za-z]*\s*'\s*(\d{2})$/.exec(s.trim()); if (!m) return null;
  const mo = MONTHS[m[1].toLowerCase()]; if (!mo) return null; const y = 2000 + Number(m[2]);
  const d = end ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 1;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/* ---------- programme and cohort taxonomy (PROGRAMME TAXONOMY; CLASSIFICATION & COHORT) ---------- */
export const PROGRAMMES = [
  { id: "incubator", name: "Incubator" }, { id: "accelerator", name: "Accelerator" }, { id: "pragati", name: "Pragati AI for Impact" },
  { id: "launchpad", name: "Launchpad" }, { id: "meri_mitti", name: "Meri Mitti" }
];
export const PRAGATI_2025 = "March 2025", PRAGATI_2026 = "March 2026";
const FUNDING_STREAMS: Record<string, string> = { "Meta exit grant": "Meta exit grant", "AIC grant": "AIC grant", "Other grants": "Other grants" };
const PROGRAMME_STREAMS: Record<string, string> = { Incubator: "incubator", Accelerator: "accelerator", "Pragati AI for Impact": "pragati", "Meri Mitti": "meri_mitti", MeriMitti: "meri_mitti", Launchpad: "launchpad" };
/* cohort codes: "N7" and "N/7" are the same code written two ways; codes are never merged by similarity */
function cohortCode(programme: string, label: string | null): string | null {
  if (!label) return null; const s = label.trim();
  let m: RegExpExecArray | null;
  if (programme === "incubator") {
    if ((m = /^N\s*\/?\s*T\s*\/?\s*(\d+)$/i.exec(s))) return `N/T${m[1]}`;
    if ((m = /^N\s*\/?\s*(\d+)\b/i.exec(s))) return `N/${Number(m[1])}`;
  }
  if (programme === "accelerator" && (m = /^A\s*\/?\s*(\d+)\b/i.exec(s))) return `A/${Number(m[1])}`;
  if (programme === "pragati") {
    /* FUNDING TXN AUDIT labels; organisation sets match the directory's 2025 / 2026 labels exactly */
    if (/cohort\s*2/i.test(s) || /2026/.test(s) || /\bPT2\b/i.test(s)) return PRAGATI_2026;
    if (/^pragati ai for impact$/i.test(s) || /2025/.test(s) || /\bPT1\b/i.test(s)) return PRAGATI_2025;
  }
  return null;
}

export function parseRegister(buf: Buffer | ArrayBuffer | Uint8Array, opts: { fileName?: string } = {}): Register {
  const wb = XLSX.read(buf, { type: buf instanceof ArrayBuffer ? "array" : "buffer", cellDates: false });
  const warnings: string[] = [];

  /* ---- organisations ---- */
  const D = sheet(wb, "ORGANISATION DIRECTORY");
  const c = (h: string) => D.col(h);
  const ci = { name: c("Organisation"), legal: c("Legal name"), website: c("Website"), hq: c("Headquarters"), thematic: c("Sector / thematic area"), desc: c("Organisation description"),
    founders: c("Founders"), year: c("Year founded"), gender: c("Gender of founders (portfolio)"), states: c("States currently operating (Catalysts for Change)"), page: c("Catalysts for Change profile page"),
    memberships: c("Programme memberships"), mission: c("Latest mission / tagline (July 2026)"), latestDesc: c("Latest organisation description (July 2026)"), inc: c("Latest year of incorporation (July 2026)"),
    email: c("Contact email(s)"), phone: c("Contact phone number(s)"), kmCohorts: c("SocEnt Key Metrics cohort(s)"), id: c("Master organisation ID"), prov: c("Thematic classification provenance") };
  const orgs: RegOrg[] = [];
  for (const r of D.rows) {
    const name = clean(r[ci.name]); if (!name) continue;
    const g = parseOperatingGeography(clean(r[ci.states]));
    const fields: Record<string, unknown> = {};
    D.header.forEach((h, i) => { const v = clean(r[i]); if (h && v != null) fields[h] = v; });
    orgs.push({
      code: clean(r[ci.id]) || "", name, legalName: clean(r[ci.legal]), thematic: clean(r[ci.thematic]) || "", provenance: clean(r[ci.prov]) || "", catalystsPage: clean(r[ci.page]),
      description: clean(r[ci.latestDesc]) || clean(r[ci.desc]), mission: clean(r[ci.mission]), founders: clean(r[ci.founders]), founderGender: clean(r[ci.gender]),
      yearFounded: clean(r[ci.year]), yearIncorporated: clean(r[ci.inc]), headquarters: clean(r[ci.hq]), website: clean(r[ci.website]),
      operatingText: clean(r[ci.states]), states: g.states, panIndia: g.panIndia, indiaUnspecified: g.indiaUnspecified, international: g.international,
      email: clean(r[ci.email]), phone: clean(r[ci.phone]), fields
    });
  }
  const byName = new Map(orgs.map(o => [o.name.toLowerCase(), o]));

  /* ---- cohorts (COHORT TIMELINE + legacy Key Metrics codes) ---- */
  const T = sheet(wb, "COHORT TIMELINE");
  const cohorts: RegCohort[] = [];
  T.rows.forEach((r, i) => {
    const sched = clean(r[0]), type = clean(r[1]), start = clean(r[2]), end = clean(r[3]), codes = clean(r[4]); if (!codes) return;
    if (/pragati/i.test(codes)) { const code = /2026/.test(codes) ? PRAGATI_2026 : PRAGATI_2025; cohorts.push({ programme: "pragati", code, label: `Pragati ${code}`, scheduleLabel: codes, start: monthYear(start, false), end: monthYear(end, true), legacy: false, sort: 0 }); return; }
    /* the programme comes from the code, the schedule name or the type column, so a new Launchpad or Meri Mitti row lands in the right programme */
    const both = `${codes} ${sched || ""} ${type || ""}`;
    const prog = /launchpad|pre-?incubation/i.test(both) ? "launchpad" : /meri\s*mitti/i.test(both) ? "meri_mitti" : /^A\//.test(codes) || /^accelerat/i.test(sched || "") ? "accelerator" : "incubator";
    cohorts.push({ programme: prog, code: codes, label: codes, scheduleLabel: sched, start: monthYear(start, false), end: monthYear(end, true), legacy: false, sort: 0 });
    void i;
  });
  /* codes the timeline does not list; dates the team confirmed (data/cohort-dates.json) fill in where the register has none */
  for (const code of ["N/7", "N/T1", "N/T2", "N/T3"]) if (!cohorts.some(k => k.code === code)) { const t = (COHORT_DATES as any).incubator?.[code];
    cohorts.push({ programme: "incubator", code, label: code, scheduleLabel: t ? `${t.label} · ${t.source || (COHORT_DATES as any).source}` : null, start: t?.start ?? null, end: t?.end ?? null, legacy: !t, sort: 0 }); }
  cohorts.sort((a, b) => (a.programme === b.programme ? 0 : PROGRAMMES.findIndex(p => p.id === a.programme) - PROGRAMMES.findIndex(p => p.id === b.programme)) || Number(a.legacy) - Number(b.legacy) || String(a.start || "9999").localeCompare(String(b.start || "9999")) || a.code.localeCompare(b.code, "en", { numeric: true }));
  cohorts.forEach((k, i) => (k.sort = i + 1));
  const cohortExists = (p: string, code: string | null) => !!code && cohorts.some(k => k.programme === p && k.code === code);

  /* ---- programme memberships ---- */
  const mem = new Map<string, RegMembership>();
  const addMem = (orgCode: string, programme: string, cohort: string | null, track: string | null, label: string, source: string) => {
    if (cohort && !cohortExists(programme, cohort)) { warnings.push(`Cohort “${cohort}” for ${programme} (${orgCode}) isn't in the cohort list; kept without a cohort.`); cohort = null; }
    const k = `${orgCode}|${programme}|${cohort || ""}`;
    const m = mem.get(k) || { orgCode, programme, cohort, track: null, sourceLabels: [], sources: [] };
    if (track && !m.track) m.track = track;
    if (!m.sourceLabels.includes(label)) m.sourceLabels.push(label);
    if (!m.sources.includes(source)) m.sources.push(source);
    mem.set(k, m);
  };
  const progOf = (label: string): { programme: string; cohort: string | null; track: string | null }[] => {
    const s = label.trim();
    if (/^catalysts for change/i.test(s)) return []; // a submission descriptor, not a programme
    if (/^pragati/i.test(s)) {
      if (/PT1.*PT2/i.test(s)) return [{ programme: "pragati", cohort: PRAGATI_2025, track: /PT1 \(Seed\)/i.test(s) ? "Seed" : null }, { programme: "pragati", cohort: PRAGATI_2026, track: /- Scale\b/i.test(s) ? "Scale" : /- Seed\b/i.test(s) ? "Seed" : null }];
      if (/2026 Seed|PT2.*- Seed/i.test(s)) return [{ programme: "pragati", cohort: PRAGATI_2026, track: "Seed" }];
      if (/2026 Scale|PT2.*- Scale/i.test(s)) return [{ programme: "pragati", cohort: PRAGATI_2026, track: "Scale" }];
      if (/2025|PT1/i.test(s)) return [{ programme: "pragati", cohort: PRAGATI_2025, track: /PT1 \(Seed\)/i.test(s) ? "Seed" : null }];
      return [{ programme: "pragati", cohort: null, track: null }];
    }
    let m: RegExpExecArray | null;
    if ((m = /^(Incubator|Accelerator)\s*(?:—|-)\s*([AN]\s*\/?\s*T?\s*\/?\s*\d+)\s*(?:\((Seed|Scale)\))?/i.exec(s))) { const p = m[1].toLowerCase(); return [{ programme: p, cohort: cohortCode(p, m[2]), track: m[3] ? m[3][0].toUpperCase() + m[3].slice(1).toLowerCase() : null }]; }
    if (/^incubator$/i.test(s)) return [{ programme: "incubator", cohort: null, track: null }];
    if (/^accelerator$/i.test(s)) return [{ programme: "accelerator", cohort: null, track: null }];
    if (/^meri\s*mitti$/i.test(s)) return [{ programme: "meri_mitti", cohort: null, track: null }];
    if (/^launchpad$/i.test(s)) return [{ programme: "launchpad", cohort: null, track: null }];
    warnings.push(`Programme label “${s}” isn't in the programme taxonomy; left out.`);
    return [];
  };
  for (const o of orgs) {
    for (const lab of String(o.fields["Programme memberships"] || "").split(";").map(x => x.trim()).filter(Boolean)) for (const p of progOf(lab)) addMem(o.code, p.programme, p.cohort, p.track, lab, "ORGANISATION DIRECTORY · Programme memberships");
    for (const code of String(o.fields["SocEnt Key Metrics cohort(s)"] || "").split(";").map(x => x.trim()).filter(Boolean)) {
      const p = /^A/i.test(code) ? "accelerator" : /^N/i.test(code) ? "incubator" : null;
      if (p) addMem(o.code, p, cohortCode(p, code), null, code, "ORGANISATION DIRECTORY · SocEnt Key Metrics cohort(s)");
    }
  }
  const P = sheet(wb, "PROGRAMME PARTICIPATION");
  for (const r of P.rows) {
    const name = clean(r[0]), labs = clean(r[1]); if (!name || !labs) continue;
    const o = byName.get(name.toLowerCase()); if (!o) { warnings.push(`PROGRAMME PARTICIPATION names “${name}”, which isn't one of the 153 organisations; left out.`); continue; }
    for (const lab of labs.split("|").map(x => x.trim()).filter(Boolean)) for (const p of progOf(lab)) addMem(o.code, p.programme, p.cohort, p.track, lab, "PROGRAMME PARTICIPATION");
  }

  /* ---- funding transactions (FUNDING TXN AUDIT) ---- */
  const F = sheet(wb, "FUNDING TXN AUDIT", 3);
  const fc = (h: string) => F.col(h);
  const fi = { row: fc("Audit row"), prog: fc("Programme"), cohort: fc("Cohort / period"), period: fc("Grant period"), label: fc("Organisation (source name)"), donor: fc("Donor"), entity: fc("Funding entity / intermediary"),
    type: fc("Grant type / stage"), approved: fc("Approved / MoU (₹)"), disbursed: fc("Disbursed / received (₹)"), sheetCol: fc("Source sheet"), srcRow: fc("Source row"), status: fc("Match status"), basis: fc("Match / exclusion basis"), id: fc("Canonical organisation ID"), notes: fc("Source notes") };
  const txns: RegTxn[] = []; let artefacts = 0;
  for (const r of F.rows) {
    const auditRow = num(r[fi.row]); if (auditRow == null) continue;
    const status = clean(r[fi.status]) || "";
    if (/^excluded/i.test(status)) { artefacts++; continue; }
    const progLabel = clean(r[fi.prog]) || "";
    const programme = PROGRAMME_STREAMS[progLabel] || null, stream = programme ? PROGRAMMES.find(p => p.id === programme)!.name : FUNDING_STREAMS[progLabel] || progLabel;
    if (!programme && !FUNDING_STREAMS[progLabel]) warnings.push(`Funding row ${auditRow}: “${progLabel}” isn't a known programme or funding stream.`);
    const disbursed = num(r[fi.disbursed]); if (disbursed == null) { warnings.push(`Funding row ${auditRow} has no disbursed amount; left out.`); continue; }
    const approved = num(r[fi.approved]);
    const orgCode = clean(r[fi.id]);
    if (orgCode && !orgs.some(o => o.code === orgCode)) warnings.push(`Funding row ${auditRow} links to ${orgCode}, which isn't in the directory.`);
    const cohortLabel = clean(r[fi.cohort]);
    const code = programme ? cohortCode(programme, cohortLabel) : null;
    txns.push({ auditRow, orgCode: orgCode || null, sourceLabel: clean(r[fi.label]) || "", stream, streamKind: programme ? "programme" : "funding_stream", programme,
      cohortLabel, cohort: code && cohortExists(programme!, code) ? code : null, grantPeriod: clean(r[fi.period]), donor: clean(r[fi.donor]), entity: clean(r[fi.entity]), grantType: clean(r[fi.type]),
      approved, disbursed, approvedBelow: approved != null && approved < disbursed, matchStatus: status, matchBasis: clean(r[fi.basis]), sourceSheet: clean(r[fi.sheetCol]), sourceRow: num(r[fi.srcRow]), notes: clean(r[fi.notes]) });
    /* a programme grant to a canonical organisation is evidence of programme membership. Its cohort label is NOT used for membership:
       Seed / Scale / endline tranches are recorded under the tranche period, so the label can differ from the cohort the organisation joined. */
    if (programme && orgCode) addMem(orgCode, programme, null, null, `${progLabel}${cohortLabel ? " " + cohortLabel : ""} (grant)`, "FUNDING TXN AUDIT");
  }
  /* drop programme-level rows without a cohort when the same organisation has a cohort-specific row for that programme */
  const memberships = [...mem.values()].filter(m => m.cohort || ![...mem.values()].some(x => x.orgCode === m.orgCode && x.programme === m.programme && x.cohort));

  /* ---- impact: July 2026 raw submissions (selected) and April 2025 Key Metrics (separate period) ---- */
  const J = sheet(wb, "JULY 2026 RAW IMPACT");
  const jc = (h: string) => J.col(h);
  const ji = { name: jc("Organisation"), raw: jc("Organisation name (raw submission)"), ts: jc("Submission timestamp"), sectors: jc("Sector(s) reported"), income: jc("Combined income / grants raised FY 2025-26 (₹ Cr, as submitted)"),
    ft: jc("Employees as of 31 May 2026"), pt: jc("Part-time employees as of 31 May 2026"), part: jc("Total programme participants (life to date)"), cat: jc("Impact category"), reached: jc("States / countries reached"),
    liv: jc("Livelihood intervention?"), enabled: jc("Participants with income enabled FY 2025-26"), avg: jc("Average increase in annual income (₹) FY 2025-26"), agg: jc("Aggregate income enabled (as submitted)"),
    awards: jc("Awards / recognitions"), quality: jc("Funds Raised: Data Quality Status"), mission: jc("Mission / tagline"), year: jc("Year of incorporation") };
  const impact: RegImpact[] = [];
  for (const r of J.rows) {
    if (!clean(r[ji.raw])) continue;
    const o = byName.get(String(clean(r[ji.name])).toLowerCase()); if (!o) { warnings.push(`July 2026 submission for “${clean(r[ji.name])}” doesn't match the directory.`); continue; }
    const metrics = [1, 2, 3, 4].map(k => ({ label: clean(r[jc(`Impact metric ${k}`)]) || "", value: num(r[jc(`Impact value ${k}`)]) ?? clean(r[jc(`Impact value ${k}`)]) })).filter(m => m.label);
    impact.push({ orgCode: o.code, period: "July 2026", source: "JULY 2026 RAW IMPACT (Catalysts for Change raw data – original submissions)", submittedAt: timestamp(r[ji.ts]), participants: num(r[ji.part]), ft: num(r[ji.ft]), pt: num(r[ji.pt]),
      incomeCr: num(r[ji.income]), incomeQuality: clean(r[ji.quality]), livelihood: clean(r[ji.liv]), incomeEnabled: clean(r[ji.enabled]), avgIncrease: clean(r[ji.avg]), statesReached: clean(r[ji.reached]), category: clean(r[ji.cat]),
      metrics, extra: { sectorsReported: clean(r[ji.sectors]), aggregateIncomeEnabled: clean(r[ji.agg]), awards: clean(r[ji.awards]), mission: clean(r[ji.mission]), yearOfIncorporation: clean(r[ji.year]), rawName: clean(r[ji.raw]) } });
  }
  const K = sheet(wb, "SOCENT KEY METRICS IMPACT");
  const kc = (h: string) => K.col(h);
  for (const r of K.rows) {
    if (!clean(r[kc("Organisation (SocEnt Key Metrics source name)")])) continue;
    const o = byName.get(String(clean(r[kc("Organisation")])).toLowerCase()); if (!o) continue;
    const metrics = [1, 2, 3].map(k => ({ label: clean(r[kc(`Impact metric ${k} label`)]) || "", value: num(r[kc(`Impact metric ${k} value`)]) ?? clean(r[kc(`Impact metric ${k} value`)]) })).filter(m => m.label);
    impact.push({ orgCode: o.code, period: "April 2025", source: "SOCENT KEY METRICS IMPACT (SocEnt Key Metrics – April 2025, Impact)", submittedAt: null, participants: null, ft: null, pt: null,
      incomeCr: num(r[kc("Latest income (₹ crore, SocEnt Key Metrics)")]), incomeQuality: null, livelihood: null, incomeEnabled: null, avgIncrease: null, statesReached: null, category: null, metrics,
      extra: { cohort: clean(r[kc("Cohort")]), impactStar: clean(r[kc("Impact Star")]), sourceNotes: clean(r[kc("Impact source notes")]), sourceFile: clean(r[kc("Impact source / file")]) } });
  }

  /* ---- readiness ---- */
  const RM = sheet(wb, "READINESS MATRIX");
  const readiness: RegReadiness[] = [];
  for (const r of RM.rows) {
    if (!clean(r[1])) continue; const o = byName.get(String(clean(r[0])).toLowerCase()); if (!o) continue;
    readiness.push({ orgCode: o.code, cohort: clean(r[2]), productBefore: clean(r[3]), productAfter: clean(r[4]), executionBefore: clean(r[5]), executionAfter: clean(r[6]), capitalBefore: clean(r[7]), capitalAfter: clean(r[8]), source: clean(r[9]) });
  }

  /* ---- control sheets, kept for display beside the numbers ---- */
  const rowsOf = (name: string, headerRow: number) => { const s = sheet(wb, name, headerRow); return s.rows.filter(r => r.some(v => v != null)).map(r => Object.fromEntries(s.header.map((h, i) => [h, clean(r[i])]).filter(([h]) => h))); };
  const kpiRegister = rowsOf("OVERVIEW - THE NUMBERS", 3);
  const meta: Record<string, unknown> = {
    kpiRegister, dataRules: rowsOf("DASHBOARD DATA RULES", 3), historicalHeadlines: rowsOf("HISTORICAL SOURCE HEADLINES", 1),
    discrepancies: rowsOf("SOURCE DISCREPANCY REGISTER", 3), identityReview: rowsOf("IDENTITY REVIEW", 3), reconciliationControl: rowsOf("RECONCILIATION CONTROL", 3),
    fileName: opts.fileName || null
  };

  /* ---- checks against the selected KPI register ---- */
  const kpi = (name: string) => num((kpiRegister as any[]).find(k => String(k["Dashboard KPI"] || "").toLowerCase().startsWith(name.toLowerCase()))?.["Selected value"]);
  const checks: Check[] = [];
  const add = (id: string, label: string, expected: number | string | null, actual: number | string, blocking = true, tol = 0) => {
    const pass = expected == null ? false : typeof expected === "number" && typeof actual === "number" ? Math.abs(expected - actual) <= tol : String(expected) === String(actual);
    checks.push({ id, label, expected: expected == null ? "not found in the KPI register" : String(expected), actual: String(actual), pass, blocking });
  };
  const codes = orgs.map(o => o.code);
  add("orgs", "Organisations in the directory", 153, orgs.length);
  add("ids", "Distinct canonical IDs (ORG-001 … ORG-153)", 153, new Set(codes.filter(x => /^ORG-\d{3}$/.test(x))).size);
  add("names", "Distinct organisation names", 153, new Set(orgs.map(o => o.name.toLowerCase())).size);
  add("thematic", "Organisations with one of the seven thematic areas", 153, orgs.filter(o => (THEMATIC_AREAS as readonly string[]).includes(o.thematic)).length);
  const sumD = txns.reduce((t, x) => t + x.disbursed, 0), sumA = txns.reduce((t, x) => t + (x.approved ?? 0), 0);
  add("disbursed", "Disbursed / received (₹ Cr) vs KPI register", kpi("Disbursed / received funding"), Number((sumD / 1e7).toFixed(7)), true, 0.0000001);
  add("approved", "Approved / MoU (₹ Cr) vs KPI register", kpi("Approved / MoU funding"), Number((sumA / 1e7).toFixed(7)), true, 0.0000001);
  add("txns", "Portfolio-confirmed transactions", 265, txns.length);
  add("funded", "Organisations with linked transactions vs KPI register", kpi("Organisations with grant-tracker transactions"), new Set(txns.map(t => t.orgCode).filter(Boolean)).size);
  const july = impact.filter(i => i.period === "July 2026");
  add("july", "July 2026 submissions vs KPI register", kpi("July 2026 raw impact submissions"), july.length);
  add("participants", "Reported programme participants (life to date) vs KPI register", kpi("Reported programme participants"), july.reduce((t, i) => t + (i.participants ?? 0), 0));
  add("ft", "Full-time employees (31 May 2026) vs KPI register", kpi("Full-time employees"), july.reduce((t, i) => t + (i.ft ?? 0), 0));
  add("pt", "Part-time employees (31 May 2026) vs KPI register", kpi("Part-time employees"), july.reduce((t, i) => t + (i.pt ?? 0), 0));
  add("geo", "Organisations with operating geography vs KPI register", kpi("Operating geography coverage"), orgs.filter(o => o.operatingText).length);
  add("artefacts", "Source artefacts excluded from totals", 18, artefacts, false);
  add("unallocated", "Portfolio transactions with identity pending", 1, txns.filter(t => !t.orgCode).length, false);
  const ok = checks.every(x => x.pass || !x.blocking);
  return { orgs, cohorts, memberships, txns, impact, readiness, meta, checks, warnings: [...new Set(warnings)], ok };
}
