/* Turns the consolidated register workbook into dated, sourced READINGS.
   Organisations, cohorts, programme membership and grants come from parse.ts; everything else comes from here.
   Each reading names its source sheet, so every number on the dashboard can be traced back. */
import * as XLSX from "xlsx";
import type { RegOrg } from "./parse";
import { parseOperatingGeography } from "./geography";

export interface Reading {
  org: string | null;           // canonical ID (ORG-###) or null
  subject?: string | null;      // when not one of the 153: 'portfolio', 'cohort:N/1', or an outside organisation's name
  measure: string; label?: string | null; num?: number | null; text?: string | null; unit?: string | null;
  period?: string | null; asOf?: string | null; source: string; extra?: Record<string, unknown>;
  kind?: "value" | "attr" | "review";  // review = a finding with another value: starts as a conflict for an Admin to decide
  key?: string | null;          // distinguishes readings that legitimately have several values (each state, each founder's award)      // attr = identity detail: the newest value is shown, every earlier one is kept
}
export interface Alias { org: string; alias: string; source: string }
type Row = (string | number | boolean | null)[];
const clean = (v: unknown): string | null => { if (v == null) return null; const s = String(v).replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").trim(); return s ? s : null; };
const num = (v: unknown): number | null => { if (v == null || v === "") return null; if (typeof v === "number") return isFinite(v) ? v : null; const s = String(v).replace(/[,₹\s]/g, ""); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
function rows(wb: XLSX.WorkBook, name: string): Row[] { const ws = wb.Sheets[name]; if (!ws) return []; return XLSX.utils.sheet_to_json<Row>(ws, { header: 1, defval: null, raw: true, blankrows: true }); }
function table(wb: XLSX.WorkBook, name: string, headerRow: number) {
  const all = rows(wb, name); const header = (all[headerRow - 1] || []).map(h => String(h ?? "").replace(/\s+/g, " ").trim());
  const col = (h: string, starts = false) => { const i = header.findIndex(x => (starts ? x.startsWith(h) : x === h)); if (i < 0) throw new Error(`Sheet “${name}” has no column “${h}”.`); return i; };
  return { header, rows: all.slice(headerRow).filter(r => r && r.some(v => v != null && v !== "")), col, all };
}

/* ---------- organisation matching (names, legal names, aliases; suffixes such as Foundation / Trust ignored) ---------- */
const STOP = /\b(foundation|trust|society|india|pvt|private|limited|ltd|the|for|social|welfare|initiatives?|charitable|international|association|org|organisation|organization|forum|registered|as|community|communities)\b/g;
const norm = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(STOP, "").replace(/[^a-z0-9]/g, "");
export function makeMatcher(orgs: RegOrg[], aliases: Alias[]) {
  const exact = new Map<string, string>(), loose = new Map<string, string>();
  const add = (name: string | null, code: string) => { if (!name) return; exact.set(name.trim().toLowerCase().replace(/’/g, "'"), code); const k = norm(name); if (k && !loose.has(k)) loose.set(k, code); };
  for (const o of orgs) { add(o.name, o.code); add(o.legalName, o.code); }
  for (const a of aliases) add(a.alias, a.org);
  return (name: unknown): string | null => {
    const s = clean(name); if (!s) return null;
    const l = s.toLowerCase().replace(/’/g, "'");
    if (exact.has(l)) return exact.get(l)!;
    const k = norm(s); if (k && loose.has(k)) return loose.get(k)!;
    for (const part of s.split(/[|/(),]/)) { const p = part.trim(); if (p && exact.has(p.toLowerCase())) return exact.get(p.toLowerCase())!; if (norm(p) && loose.has(norm(p))) return loose.get(norm(p))!; }
    const cands = new Set([...loose.entries()].filter(([kk]) => k.length >= 5 && kk.length >= 5 && (k.startsWith(kk) || kk.startsWith(k))).map(([, v]) => v));
    return cands.size === 1 ? [...cands][0] : null;
  };
}

export interface Corrections { identity?: { org: string; set?: Record<string, string>; clear?: string[]; sources?: Record<string, string> }[]; source: string; aliases: { org: string; alias: string }[]; founder_identity: { org_name: string; trans_founders?: number; lgbtqia_founders?: number }[]; public_funds_not_in_book_total: { name: string; reason: string }[]; audit?: any; catalytic?: any }

export function extract(wb: XLSX.WorkBook, orgs: RegOrg[], corrections: Corrections | null) {
  const out: Reading[] = []; const warnings: string[] = []; const aliases: Alias[] = [];
  const R = (r: Reading) => out.push(r);
  /* aliases: the workbook's alias map + confirmed corrections */
  const am = rows(wb, "ORGANISATION ALIAS MAP");
  const hi = am.findIndex(r => r && r.some(v => /canonical/i.test(String(v ?? ""))));
  if (hi >= 0) {
    const h = am[hi].map(v => String(v ?? "")); const ai = h.findIndex(x => /alias|source name|variant/i.test(x)); const ci = h.findIndex(x => /canonical organisation id/i.test(x));
    if (ai >= 0 && ci >= 0) for (const r of am.slice(hi + 1)) { const a = clean(r[ai]), c = clean(r[ci]); if (a && c && /^ORG-\d{3}$/.test(c)) aliases.push({ org: c, alias: a, source: "ORGANISATION ALIAS MAP" }); }
  }
  for (const a of corrections?.aliases || []) aliases.push({ org: a.org, alias: a.alias, source: corrections!.source });
  const match = makeMatcher(orgs, aliases);
  const byCode = new Map(orgs.map(o => [o.code, o]));

  /* ---------- identity (directory): every field is an attribute reading, so changes keep their history ---------- */
  const D = table(wb, "ORGANISATION DIRECTORY", 1);
  const ws = wb.Sheets["ORGANISATION DIRECTORY"];
  const dcol = (h: string) => D.header.indexOf(h);
  const liCols = [1, 2, 3, 4, 5].map(k => dcol(`Founder ${k} LinkedIn (hyperlinked)`));
  const orgLi = dcol("Organisation LinkedIn");
  D.rows.forEach((r, idx) => {
    const code = clean(r[dcol("Master organisation ID")]); if (!code) return;
    /* the same link can be written with different escaping (&amp; …); normalise so it never counts as a change */
    const unesc = (u: string) => { let s = u.trim(); for (let i = 0; i < 4 && /&amp;|&#38;/.test(s); i++) s = s.replace(/&amp;/g, "&").replace(/&#38;/g, "&"); return s; };
    const link = (c: number) => { if (c < 0) return null; const cell = ws[XLSX.utils.encode_cell({ r: idx + 1, c })]; const u = cell?.l?.Target || (/^https?:/.test(String(cell?.v ?? "")) ? String(cell.v) : null); return u ? unesc(u) : null; };
    const attr = (measure: string, text: string | null, extra?: Record<string, unknown>) => { if (text) R({ org: code, measure: `attr:${measure}`, text, source: "ORGANISATION DIRECTORY", kind: "attr", extra }); };
    for (const [m, h] of [["legal_name", "Legal name"], ["website", "Website"], ["headquarters", "Headquarters"], ["sector", "Sector / thematic area"], ["sector_provenance", "Thematic classification provenance"],
      ["description", "Organisation description"], ["description_2026", "Latest organisation description (July 2026)"], ["mission", "Latest mission / tagline (July 2026)"], ["founders", "Founders"],
      ["founder_background", "Founder designation / background (Catalysts for Change)"], ["founder_gender", "Gender of founders (portfolio)"], ["year_founded", "Year founded"],
      ["year_incorporated", "Latest year of incorporation (July 2026)"], ["operating_text", "States currently operating (Catalysts for Change)"], ["catalysts_page", "Catalysts for Change profile page"],
      ["emails", "Contact email(s)"], ["phones", "Contact phone number(s)"], ["contact_source", "Contact details source"], ["programmes_text", "Programme memberships"], ["leadership_details", "Cohort-book founder / leadership details"], ["cohort_focus", "Cohort-book programme focus / solution"]] as const) {
      const c = dcol(h); if (c >= 0) attr(m, clean(r[c]));
    }
    liCols.forEach((c, k) => { const url = link(c); if (url) attr(`founder_linkedin_${k + 1}`, url); });
    const ol = link(orgLi); if (ol) attr("org_linkedin", ol);
    const site = link(dcol("Website")); if (site) attr("website_url", site);
  });

  /* ---------- Catalysts for Change submissions (July 2026), including organisations outside the register ---------- */
  const S = table(wb, "BOOK RAW SUBMISSIONS", 4);
  const sc = (h: string) => S.col(h, true);
  const si = { id: sc("Canonical organisation ID"), counted: sc("Counted in book totals"), funds: sc("Counted in funds total"), name: sc("Raw: organization name"), ts: S.header.findIndex(h => /Raw column D|timestamp/i.test(h)),
    year: sc("Raw: year of incorporation"), mission: sc("Raw: one-line mission"), desc: sc("Raw: organization description"), sector: sc("Raw: Sector / area of work"), income: sc("Raw: combined Income"),
    ft: sc("Raw: number of employees"), pt: sc("Raw: part time"), m1: sc("Raw: 4 key impact numbers"), m2: sc("Raw: metric 2"), m3: sc("Raw: metric 3"), m4: sc("Raw: metric 4"),
    n1: sc("Raw: number 1"), n2: sc("Raw: number 2"), n3: sc("Raw: number 3"), n4: sc("Raw: number 4"), part: sc("Raw: program participants"), cat: sc("Raw: Category"), states: sc("Raw: which states"),
    liv: sc("Raw: Livelihood or not?"), a: sc("Raw: number of program participants for whom"), b: sc("Raw: average increase in annual income"), ab: sc("Raw: Total aggregate income enabled"), awards: sc("Raw: List all top recognitions"),
    quality: sc("Raw: Funds Raised: Data Quality Status") };
  const SRC_SUB = "Catalysts for Change submission (July 2026)";
  for (const r of S.rows) {
    if (String(r[si.counted]).trim() !== "Yes") continue;
    const code = clean(r[si.id]); const subj = code ? null : clean(r[si.name]);
    if (!code && !subj) continue;
    const who = { org: code, subject: subj };
    const v = (measure: string, numv: number | null, extra: Partial<Reading> = {}) => { if (numv != null) R({ ...who, measure, num: numv, source: SRC_SUB, ...extra }); };
    R({ ...who, measure: "submission", num: 1, period: "July 2026", source: SRC_SUB, extra: { fundsCounted: String(r[si.funds]).trim() === "Yes", quality: clean(r[si.quality]) } });
    v("funds_raised_fy", num(r[si.income]), { unit: "₹ Cr", period: "FY 2025-26", extra: { countedInTotal: String(r[si.funds]).trim() === "Yes", quality: clean(r[si.quality]) } });
    v("ft_employees", num(r[si.ft]), { unit: "people", period: "31 May 2026", asOf: "2026-05-31" });
    v("pt_employees", num(r[si.pt]), { unit: "people", period: "31 May 2026", asOf: "2026-05-31" });
    v("participants_ltd", num(r[si.part]), { unit: "people", period: "life to date · July 2026" });
    const cat = clean(r[si.cat]); if (cat) R({ ...who, measure: "impact_category", text: cat, period: "July 2026", source: SRC_SUB });
    [[si.m1, si.n1], [si.m2, si.n2], [si.m3, si.n3], [si.m4, si.n4]].forEach(([mi, ni], k) => {
      const label = clean(r[mi]); if (!label) return;
      R({ ...who, measure: "impact", label, num: num(r[ni]), text: num(r[ni]) == null ? clean(r[ni]) : null, period: "July 2026", source: SRC_SUB, extra: { position: k + 1 } });
    });
    const st = clean(r[si.states]); if (st) R({ ...who, measure: "states_reached_text", text: st, period: "July 2026", source: SRC_SUB });
    const liv = clean(r[si.liv]); if (liv) R({ ...who, measure: "livelihood", text: liv, period: "July 2026", source: SRC_SUB });
    v("income_people", num(r[si.a]), { unit: "people", period: "FY 2025-26" });
    v("income_avg_increase", num(r[si.b]), { unit: "₹", period: "FY 2025-26" });
    v("income_enabled_cr", num(r[si.ab]), { unit: "₹ Cr", period: "FY 2025-26" });
    const aw = clean(r[si.awards]); if (aw) R({ ...who, measure: "awards_text", text: aw, period: "July 2026", source: SRC_SUB });
    if (code) {
      for (const [m, c] of [["mission", si.mission], ["description_2026", si.desc], ["year_incorporated", si.year], ["sectors_reported", si.sector]] as const) { const t = clean(r[c]); if (t) R({ org: code, measure: `attr:${m}`, text: t, source: SRC_SUB, kind: "attr" }); }
    }
  }

  /* ---------- April 2025 Key Metrics (earlier readings of income and impact) ---------- */
  const K = table(wb, "SOCENT KEY METRICS IMPACT", 1);
  const SRC_KM = "SocEnt Key Metrics (April 2025)";
  for (const r of K.rows) {
    const code = match(r[K.col("Organisation")]); if (!code) continue;
    const inc = num(r[K.col("Latest income (₹ crore, SocEnt Key Metrics)")]);
    if (inc != null) R({ org: code, measure: "latest_income_cr", num: inc, unit: "₹ Cr", period: "April 2025", source: SRC_KM, extra: { file: clean(r[K.col("Impact source / file")]) } });
    [1, 2, 3].forEach(k => { const label = clean(r[K.col(`Impact metric ${k} label`)]); if (!label) return;
      R({ org: code, measure: "impact", label, num: num(r[K.col(`Impact metric ${k} value`)]), period: "April 2025", source: SRC_KM, extra: { position: k, file: clean(r[K.col("Impact source / file")]) } }); });
  }

  /* ---------- programme records: funds raised around each programme, founders ---------- */
  const P = table(wb, "PROGRAMME FUNDING DETAIL", 1);
  const pc = (h: string) => P.col(h, true);
  for (const r of P.rows) {
    const code = match(r[pc("Master directory organisation")]) || match(r[pc("Organisation (source name)")]); if (!code) continue;
    const cls = clean(r[pc("Record classification")]) || "";
    if (/supplemental/i.test(cls)) continue;   // shown separately in the source; not added to primary figures
    const prog = clean(r[pc("Programme")]), cohort = clean(r[pc("Cohort")]);
    const rkey = `${prog}|${cohort}|${cls}|${clean(r[pc("Grant given (₹ lakh)")]) ?? ""}`;
    const extra = { programme: prog, cohort, cohortLabel: clean(r[pc("Cohort label")]), start: clean(r[pc("Programme start date")]), end: clean(r[pc("Programme end date")]), grantLakh: num(r[pc("Grant given (₹ lakh)")]), record: cls };
    const base = num(r[pc("Baseline funds raised (₹ lakh)")]), after = num(r[pc("Funds raised in measurement period (₹ lakh)")]), mult = num(r[pc("Grant multiplier")]);
    const period = clean(r[pc("Funds raised measurement period")]);
    if (base != null) R({ org: code, measure: "funds_baseline_lakh", num: base, unit: "₹ lakh", period: `${prog} ${cohort} start`, source: "PROGRAMME FUNDING DETAIL", extra, key: rkey });
    if (after != null) R({ org: code, measure: "funds_after_programme_lakh", num: after, unit: "₹ lakh", period: period || `${prog} ${cohort}`, source: "PROGRAMME FUNDING DETAIL", extra: { ...extra, multiplier: mult, baseline: base }, key: rkey });
    const nf = num(r[pc("Number of founders")]);
    if (nf != null) R({ org: code, measure: "founders_count", num: nf, period: "programme record", source: "PROGRAMME FUNDING DETAIL", extra: { women: num(r[pc("Women founders")]) ?? 0, trans: num(r[pc("Trans founders")]) ?? 0, womenLed: clean(r[pc("Women founder led")]) }, key: rkey });
  }

  /* ---------- incubator cohorts and grant multiplier (book method) ---------- */
  const C = rows(wb, "INCUBATOR COHORT METRICS");
  const orgHdr = C.findIndex(r => r && String(r[0] ?? "").trim() === "Cohort" && String(r[1] ?? "").startsWith("Organisation (as in source)"));
  for (const r of C.slice(4, orgHdr > 0 ? orgHdr - 3 : 18)) {
    const label = clean(r[0]); if (!label || !/^(N\/|2026)/.test(label)) continue;
    const coh = label.startsWith("2026") ? "2026-27" : label;
    R({ org: null, subject: `cohort:${coh}`, measure: "incubator_cohort", num: num(r[1]), period: coh, source: "INCUBATOR COHORT METRICS",
      extra: { applications: num(r[9]), satisfaction: num(r[5]), grantLakh: num(r[2]), fundsLakh: num(r[3]) } });
  }
  if (orgHdr > 0) for (const r of C.slice(orgHdr + 1)) {
    const coh = clean(r[0]); if (!coh || !/^N\//.test(coh)) continue;
    const code = clean(r[2]) || match(r[1]);
    R({ org: code, subject: code ? null : clean(r[1]), measure: "incubator_gm", num: num(r[5]), period: coh, key: clean(r[1]), source: "Catalysts for Change raw data › Grant multiplier",
      extra: { grantLakh: num(r[3]), fundsLakh: num(r[4]), founders: num(r[8]), women: num(r[9]), trans: num(r[10]) } });
  }

  /* ---------- awards ---------- */
  const A = table(wb, "BOOK AWARDS", 4);
  const awardCols = A.header.map((h, i) => (i >= 3 && h ? i : -1)).filter(i => i >= 0);
  for (const r of A.rows) {
    const nm = clean(r[0]); if (!nm || /^(Count per award|Book tally|Named awards|Other awards|Total|Organisations with)/i.test(nm)) continue;
    const code = clean(r[1]) || match(nm); const founder = clean(r[2]);
    for (const c of awardCols) { const y = clean(r[c]); if (y) R({ org: code, subject: code ? null : nm, measure: "award", label: A.header[c], text: y, period: y, source: "Catalysts for Change awards tally (matrix)", extra: { founder, kind: "named" }, key: founder }); }
  }
  const tallyRow = A.rows.find(r => /^Book tally/i.test(String(r[0] ?? "")));
  if (tallyRow) for (const c of awardCols) { const n = num(tallyRow[c]); if (n != null) R({ org: null, subject: "portfolio", measure: "award_tally", label: A.header[c], num: n, source: "Catalysts for Change awards tally (row 11)" }); }
  for (const lab of ["Total printed in the book tally", "Organisations with at least one award"]) {
    const row = A.rows.find(r => String(r[0] ?? "").startsWith(lab)); const n = row ? num(row[3]) : null;
    if (n != null) R({ org: null, subject: "portfolio", measure: lab.startsWith("Total") ? "awards_book_total" : "awards_book_orgs", num: n, source: "Catalysts for Change awards tally" });
  }
  const AL = table(wb, "BOOK AWARDS LIST", 4);
  for (const r of AL.rows) {
    const nm = clean(r[0]), award = clean(r[2]); if (!nm || !award) continue;
    const code = clean(r[1]) || match(nm);
    R({ org: code, subject: code ? null : nm, measure: "award", label: award, text: clean(r[4]), period: clean(r[4]), source: "Catalysts for Change awards tally (list)", extra: { founder: clean(r[3]), kind: "other" }, key: clean(r[3]) });
  }

  /* ---------- impact geography (where alumni work) ---------- */
  const G = table(wb, "IMPACT GEOGRAPHY", 4);
  for (const r of G.rows) {
    const nm = clean(r[0]); const type = clean(r[4]); if (!nm || !type) continue;
    const code = clean(r[1]) || match(nm);
    R({ org: code, subject: code ? null : nm, measure: "impact_geo", text: type === "State named" ? clean(r[5]) : type, label: type, source: "Catalysts for Change interactive map", extra: { stateName: clean(r[6]) }, key: type === "State named" ? clean(r[5]) : type });
  }

  /* ---------- status (book 148 list) ---------- */
  const B = table(wb, "BOOK 148 LIST", 4);
  for (const r of B.rows) {
    const nm = clean(r[0]), st = clean(r[1]); if (!nm || !st || !/(submitted|submit|Closed)/i.test(st)) continue;
    const code = clean(r[2]) || match(nm);
    R({ org: code, subject: code ? null : nm, measure: "book_status", text: st, period: "June 2026", source: "Catalysts for Change, 148 list" });
  }
  const mmlp = B.all.find(r => r && String(r[0] ?? "").startsWith("Meri Mitti / Launchpad excluded"));
  if (mmlp && num(mmlp[1]) != null) R({ org: null, subject: "portfolio", measure: "book_mm_lp_excluded", num: num(mmlp[1]), source: "Catalysts for Change, 148 list" });

  /* ---------- readiness matrix ---------- */
  const RM = table(wb, "READINESS MATRIX", 1);
  for (const r of RM.rows) {
    const code = match(r[0]); if (!code) continue;
    const cohort = clean(r[2]);
    for (const [dim, b, a] of [["Product", 3, 4], ["Execution", 5, 6], ["Capital", 7, 8]] as const) {
      const before = String(r[b] ?? "").split("|").map(x => num(x.trim())), after = String(r[a] ?? "").split("|").map(x => num(x.trim()));
      const n = Math.max(before.length, after.length);
      for (let k = 0; k < n; k++) { const bv = before[k] ?? null, av = after[k] ?? null; if (bv == null && av == null) continue;
        R({ org: code, measure: "readiness", label: dim, num: av, period: n > 1 ? `${cohort} · assessment ${k + 1}` : cohort, source: "READINESS MATRIX", extra: { before: bv, after: av, assessment: k + 1 } }); }
    }
  }

  /* ---------- the book's education, public funds and participant workings ---------- */
  const E = rows(wb, "SRC BOOK Education");
  const eh = E.findIndex(r => r && String(r[1] ?? "").trim() === "Organisation" && String(r[2] ?? "").startsWith("Students"));
  if (eh >= 0) for (const r of E.slice(eh + 1)) {
    const nm = clean(r[1]); if (!nm || /^Total/i.test(nm)) break;
    const code = match(nm); if (!code) { warnings.push(`Education sheet: “${nm}” isn't in the register.`); continue; }
    for (const [m, c] of [["edu_students_k", 2], ["edu_teachers_k", 3], ["edu_leaders_k", 4], ["edu_schools_k", 5]] as const) { const n = num(r[c]); if (n != null) R({ org: code, measure: m, num: n, unit: "thousand", period: "life to date", source: "Catalysts for Change › Education (reported)" }); }
  }
  const ov = E.find(r => r && String(r[1] ?? "").startsWith("Overlap adjustment"));
  if (ov) R({ org: null, subject: "portfolio", measure: "edu_overlap_adjustment", num: num(ov[2]), source: "Catalysts for Change › Education" });
  const gb = E.find(r => r && String(r[1] ?? "").startsWith("Govt + Govt-aided combin"));
  if (gb) R({ org: null, subject: "portfolio", measure: "udise_govt_aided", num: null, source: "UDISE+ 2025-26 (via Catalysts for Change › Education)", extra: { schools: num(gb[2]), teachers: num(gb[3]), students: num(gb[4]) } });

  const GF = rows(wb, "SRC BOOK Govt funds unlocked");
  const gh = GF.findIndex(r => r && String(r[1] ?? "").trim() === "Organisation" && String(r[3] ?? "").startsWith("INR"));
  const excluded = new Map((corrections?.public_funds_not_in_book_total || []).map(x => [x.name.toLowerCase(), x.reason]));
  const seenGF = new Set<string>();
  if (gh >= 0) for (const r of GF.slice(gh + 1)) {
    const nm = clean(r[1]); const cr = num(r[3]); if (!nm || cr == null || /^(footnotes|“funds)/i.test(nm)) continue;
    const key = nm.toLowerCase(); if (seenGF.has(key)) continue; seenGF.add(key);   // the source lists Samavesh twice
    const code = match(nm);
    R({ org: code, subject: code ? null : nm, measure: "public_funds_unlocked_cr", num: cr, unit: "₹ Cr", period: "life to date", source: "Catalysts for Change › Government funds unlocked",
      extra: { asReported: clean(r[4]), inBookTotal: !excluded.has(key), excludedReason: excluded.get(key) || null } });
  }

  const PA = rows(wb, "SRC BOOK Participant adj");
  const adj = (label: RegExp) => PA.find(r => r && label.test(String(r[1] ?? "")));
  const SRC_ADJ = "Catalysts for Change › participant adjustments";
  for (const [re, nm, measure] of [[/^exclude IDR/i, "India Development Review", "participants_adjustment"], [/^Add RW children/i, "RightWalk Foundation", "participants_adjustment"], [/^Add Sols Arc children/i, "Sol's Arc", "participants_adjustment"]] as const) {
    const r = adj(re); const code = match(nm); if (r && code) R({ org: code, measure, num: num(r[2]), period: "life to date", source: SRC_ADJ, extra: { note: clean(r[1]) } });
  }
  for (const [re, nm] of [[/^Sols Arc children/i, "Sol's Arc"], [/^Sols Arc others/i, "Sol's Arc"], [/^IDEA/i, "IDEA"], [/^I-Stem/i, "I-Stem"], [/^Mitti Cafe/i, "Mitti Cafe"]] as const) {
    const r = adj(re); const code = match(nm); if (r && code) R({ org: code, measure: "pwd_supported", num: num(r[2]), label: clean(r[1]), period: "life to date", source: SRC_ADJ });
  }
  const IC = rows(wb, "SRC BOOK Impact by category");
  const court = IC.find(r => r && /^Courts? room/i.test(String(r[1] ?? "")));
  if (court) R({ org: match("Adalat AI"), measure: "courtrooms_reached", num: num(court[2]), period: "life to date", source: "Catalysts for Change › Impact" });

  /* ---------- confirmed corrections ---------- */
  for (const f of corrections?.founder_identity || []) {
    const code = match(f.org_name); if (!code) { warnings.push(`Correction for “${f.org_name}” doesn't match an organisation.`); continue; }
    if (f.trans_founders != null) R({ org: code, measure: "trans_founders", num: f.trans_founders, period: "confirmed", source: corrections!.source });
    if (f.lgbtqia_founders != null) R({ org: code, measure: "lgbtqia_founders", num: f.lgbtqia_founders, period: "confirmed", source: corrections!.source });
  }

  /* team corrections to identity details: always shown in preference to the workbook (the workbook's value stays in the history) */
  const fixed = new Set<string>();
  for (const c of corrections?.identity || []) {
    for (const [k, v] of Object.entries(c.set || {})) { R({ org: c.org, measure: `attr:${k}`, text: v, source: corrections!.source, kind: "attr", extra: { why: c.sources?.[k] || null } }); fixed.add(`${c.org}|${k}`); }
    for (const k of c.clear || []) { R({ org: c.org, measure: `attr:${k}`, text: "__not_recorded__", source: corrections!.source, kind: "attr", extra: { cleared: true } }); fixed.add(`${c.org}|${k}`); }
  }
  /* the 11 Dec 2026 data audit: document-proven fixes are applied (as team corrections); every other finding is a review item.
     A review item with another value starts as a conflict for an Admin to decide; one without is an open issue. */
  const AU = corrections?.audit;
  if (AU) { const A = AU;
    for (const d of A.document_fixes || []) {
      const set: Record<string, string> = { ...(d.set || {}) };
      if (set.headquarters && !set.hq_state) { const g = parseOperatingGeography(set.headquarters); if (g.states[0]) set.hq_state = g.states[0]; }
      for (const [k, v] of Object.entries(set)) { R({ org: d.org, measure: `attr:${k}`, text: v, source: A.applied_source, kind: "attr", extra: { why: d.proof, was: d.was, note: d.note || null } }); fixed.add(`${d.org}|${k}`); }
      for (const k of d.clear || []) { R({ org: d.org, measure: `attr:${k}`, text: "__not_recorded__", source: A.applied_source, kind: "attr", extra: { cleared: true, why: d.proof } }); fixed.add(`${d.org}|${k}`); }
      R({ org: d.org, measure: "audit_fix", label: d.field, text: (() => { const e = Object.entries(set).filter(([k]) => k !== "hq_state" && k !== "founder_background"); const L: Record<string, string> = { display_name: "name", legal_name: "legal name", year_incorporated: "incorporated", year_founded: "founded", headquarters: "headquarters", founders: "founders" };
        return !e.length ? "no change needed in the register" : e.length === 1 ? e[0][1] : e.map(([k, v]) => `${L[k] || k} ${v}`).join(" · "); })(), period: "11 Dec 2026", source: A.applied_source, key: d.field, extra: { was: d.was, proof: d.proof, note: d.note || null, name: d.name } });
    }
    for (const r of A.review || []) {
      const extra = { type: r.type, current: r.current, proof: r.proof, note: r.note || null, name: r.name, audit: A.audit };
      if (r.proposed) R({ org: r.org, measure: `review:${r.field}`, text: r.proposed, period: "11 Dec 2026", source: A.review_source, kind: "review", extra });
      else R({ org: r.org, measure: "issue", label: r.field, text: r.current, period: "11 Dec 2026", source: A.review_source, key: `${r.type}|${r.field}`, extra });
    }
    (A.portfolio || []).forEach((p: any, i: number) => R({ org: null, subject: "portfolio", measure: "issue", label: p.problem, text: p.now, period: "11 Dec 2026", source: A.review_source, key: String(i), extra: { type: "portfolio", should: p.should, proof: p.proof } }));
    (A.feedback || []).forEach((p: any, i: number) => R({ org: null, subject: "portfolio", measure: "feedback_point", label: p.point, text: p.how, period: "11 Dec 2026", source: "SocEnt 360 feedback thread (3–11 Dec 2026)", key: String(i), extra: { status: p.status, k: i } }));
  }
  /* catalytic capital: total funds raised by the^delta to support organisations (portfolio-level, not per organisation) */
  const CC = corrections?.catalytic;
  if (CC) (CC.rows || []).forEach((r: any, i: number) => R({ org: null, subject: "portfolio", measure: "catalytic_capital", label: r.donor, num: r.amount, unit: "₹", period: "to 11 Dec 2026", source: CC.source, key: String(i),
    extra: { sn: r.sn, entity: r.entity, altAmount: r.altAmount ?? null, dr: !!r.dr, ...(i === 0 ? { open: CC.open, statedTotal: CC.stated_total } : {}) } }));

  /* headquarters as a state, for the head-office map */
  for (const o of orgs) { if (fixed.has(`${o.code}|hq_state`)) continue; const g = parseOperatingGeography(o.headquarters || ""); if (g.states[0]) R({ org: o.code, measure: "attr:hq_state", text: g.states[0], source: "ORGANISATION DIRECTORY · Headquarters", kind: "attr" }); }
  void byCode;
  return { readings: out, aliases, warnings };
}
