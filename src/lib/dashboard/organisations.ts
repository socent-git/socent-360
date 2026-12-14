/* SocEnt 360 · Organisations: the table of all organisations, and the full profile of one. */
import { Data, Org, Rd, Filters, scope, val, all, first, sum, SECTOR_NAME, STATE_NAMES, options } from "./data";
import { founders } from "./overview";

import LINKS from "../../../data/measure-links.json";
type Link = { org: string; from: string; to: string; relation: "same" | "comparable"; fromScale?: number; toScale?: number; note?: string };
const startsWith = (label: string | null, want: string) => !!label && (label === want || label.startsWith(want.slice(0, 40)));
/* the analyst-reviewed pairs of readings that measure the same (or a comparable) thing */
export function linkedPairs(o: Org) {
  const rs = all(o, "impact"); const out: { link: Link; from: Rd; to: Rd; a: number; b: number; change: number | null }[] = [];
  for (const l of (LINKS as any).links as Link[]) { if (l.org !== o.code) continue;
    const from = rs.find(r => r.period === "April 2025" && r.label === l.from), to = rs.find(r => r.period === "July 2026" && startsWith(r.label, l.to));
    if (!from || !to || from.num == null || to.num == null) continue;
    const a = from.num * (l.fromScale || 1), b = to.num * (l.toScale || 1);
    out.push({ link: l, from, to, a, b, change: a ? b / a - 1 : null }); }
  return out;
}
export const unitChecks = (o: Org) => ((LINKS as any).unit_checks as { org: string; label: string; note: string }[]).filter(u => u.org === o.code);
/* a year typed into Excel as a date arrives as a day count (40448 = 2010); show the year */
export const asYear = (v: string | null | undefined) => { if (!v) return null; const s = String(v).trim(); const n = Number(s);
  if (/^\d{5}(\.\d+)?$/.test(s) && n > 20000 && n < 60000) return String(new Date(Date.UTC(1899, 11, 30) + n * 864e5).getUTCFullYear());
  const y = s.match(/\b(19|20)\d{2}\b/); return y ? y[0] : s; };
const STATUS = (b: string | null) => (!b ? "unknown" : /closed/i.test(b) ? "closed" : /did not/i.test(b) ? "nodata" : "operating");

export function listOrganisations(D: Data, f: Filters) {
  return { rows: scope(D, f).map(o => {
    const raised = first(o, "funds_raised_fy");
    const about = (o.attr.description_2026 || o.attr.description || o.attr.mission || "").replace(/\s+/g, " ").trim();
    return { id: o.id, code: o.code, name: o.name, legal: o.legal && o.legal !== o.name ? o.legal : null, year: asYear(o.yearFounded), hqState: o.hqState ? STATE_NAMES[o.hqState] || o.hqState : null, sector: o.sector, sectorName: o.sectorName,
      about, hq: o.hq, states: o.states.map(s => STATE_NAMES[s] || s), pan: o.panIndia, intl: (o.attr.operating_text || "").match(/\b(Kyrgyzstan|Kenya|Ethiopia|South Africa|Indonesia|Bangladesh|Nepal|Uganda|Nigeria|United States|Ghana|Sri Lanka)\b/g) || [],
      raised: raised?.num ?? null, raisedPeriod: raised?.period ?? null, status: STATUS(o.bookStatus), programmes: o.programmes, aliases: D.aliases.get(o.id) || [],
      awards: all(o, "award").map(a => ({ name: a.label || "award", year: a.text || null })).sort((a, b) => String(b.year || "").localeCompare(String(a.year || ""))),
      provisional: o.sectorProvisional, also: o.alsoSectors.map(x => SECTOR_NAME[x] || x), groups: o.groups.map(g => g.label), funders: o.funders, checks: o.issues.filter(i => i.pending).length, fixed: o.fixes.length };
  }), options: options(D), total: D.orgs.length, importedAt: D.importedAt };
}

/* split "Name — Education" lines and LinkedIn links into one card per founder */
function founderCards(o: Org) {
  const bg = (o.attr.founder_background || "").split(/\n+/).map(s => s.trim()).filter(Boolean);
  const names = bg.length ? bg.map(l => l.split(/\s+[—–-]\s+/)[0].trim()) : (o.attr.founders || "").replace(/\n/g, " ").split(/,|&| and /).map(s => s.replace(/\s+/g, " ").trim()).filter(s => s.length > 2);
  return names.slice(0, 5).map((n, k) => {
    const line = bg.find(l => l.startsWith(n)) || ""; const edu = line.includes("—") ? line.split("—").slice(1).join("—").trim() : null;
    const awards = all(o, "award").filter(a => (a.extra?.founder || "").toLowerCase().includes(n.split(" ")[0].toLowerCase()));
    return { name: n.replace(/^Dr\.?\s+/i, "Dr "), education: edu, linkedin: o.attr[`founder_linkedin_${k + 1}`] || null, role: k === 0 ? "Founder" : "Co-founder",
      awards: awards.map(a => ({ award: a.label, year: a.text })) };
  });
}
const uniqueList = (s: string | undefined) => [...new Set((s || "").split(/[;\n,]+/).map(x => x.replace(/^[^<]*<|>.*$/g, "").trim()).filter(x => x.length > 4))];

export function profile(D: Data, id: string) {
  const o = D.byId.get(id); if (!o) return null;
  const f = founders(o);
  const grants = o.grants.slice().sort((a, b) => (a.programme === "incubator" ? -1 : 0) - (b.programme === "incubator" ? -1 : 0));
  /* the^delta funding history: five stages */
  const stage = (p: string, s: string | null) => o.grants.filter(g => g.programme === p && (!s || g.stage === s));
  const mem = (p: string) => o.memberships.filter(m => m.programme === p);
  const gm = first(o, "incubator_gm");
  const stages = [
    { label: "Incubator", g: stage("incubator", null), cohort: mem("incubator").map(m => m.cohortCode).filter(Boolean).join(", ") || gm?.period || null, note: gm?.num != null ? `${gm.num.toFixed(1)}x grant multiplier` : null },
    { label: "Accelerator Seed", g: stage("accelerator", "Seed"), cohort: mem("accelerator").map(m => m.cohortCode).filter(Boolean)[0] || null, note: null },
    { label: "Accelerator Scale", g: stage("accelerator", "Scale"), cohort: mem("accelerator").map(m => m.cohortCode).filter(Boolean)[1] || null, note: null },
    { label: "Pragati Seed", g: stage("pragati", "Seed"), cohort: mem("pragati").filter(m => !m.track || m.track === "Seed").map(m => m.cohortCode).filter(Boolean)[0] || null, note: null },
    { label: "Pragati Scale", g: stage("pragati", "Scale"), cohort: mem("pragati").filter(m => m.track === "Scale").map(m => m.cohortCode).filter(Boolean)[0] || null, note: null }
  ].map(s => ({ label: s.label, cohort: s.cohort, amount: sum(s.g.map(x => x.amount)), donors: [...new Set(s.g.map(x => x.donor).filter(Boolean))], period: s.g[0]?.period || null, funded: s.g.length > 0, note: s.note }));
  const exit = o.grants.filter(g => g.kind === "funding_stream");
  /* how funding has grown: every recorded reading of funds raised or income, in time order */
  const pts: { label: string; sub: string; value: number; source: string }[] = [];
  /* one start value and one "year after" value per programme cohort (some cohorts have two source records) */
  const byPc = new Map<string, { after: typeof pts[number] | null; start: typeof pts[number] | null }>();
  const short = (s: string) => s.replace(/\s*\(.*?\)\s*/g, "").replace(/'(\d{2})/g, " $1").replace(/–/g, " – ").replace(/\s+/g, " ").trim();
  for (const r of all(o, "funds_after_programme_lakh")) { const k = `${r.extra?.programme}|${r.extra?.cohort}`; const e = byPc.get(k) || { after: null, start: null }; const v = (r.num || 0) / 100;
    if (!e.after || v > e.after.value) e.after = { label: short(r.period || ""), sub: `year after ${r.extra?.programme || "programme"}`, value: v, source: r.source }; byPc.set(k, e); }
  for (const r of all(o, "funds_baseline_lakh")) { const k = `${r.extra?.programme}|${r.extra?.cohort}`; const e = byPc.get(k) || { after: null, start: null };
    if (!e.start || (r.extra?.grantLakh || 0) > 0) e.start = { label: short(r.extra?.start || ""), sub: `at ${r.extra?.programme || "programme"} start`, value: (r.num || 0) / 100, source: r.source }; byPc.set(k, e); }
  for (const e of byPc.values()) { if (e.start) pts.push(e.start); if (e.after) pts.push(e.after); }
  const li = first(o, "latest_income_cr"); if (li) pts.push({ label: "Apr 2025 report", sub: "latest income", value: li.num || 0, source: li.source });
  const fy = first(o, "funds_raised_fy"); if (fy) pts.push({ label: "FY 2025-26", sub: "raised, Jul 2026", value: fy.num || 0, source: fy.source });
  const yr = (s: string) => { const m = s.match(/(\d{2,4})/); if (!m) return 9999; const y = Number(m[1]); return y < 100 ? 2000 + y : y; };
  const order = (p: typeof pts[number]) => (p.label === "FY 2025-26" ? 2026.5 : p.label.startsWith("Apr 2025") ? 2025.3 : yr(p.label) + (/start/.test(p.sub) ? 0 : 0.5));
  const funding = pts.filter(p => p.value > 0).filter((p, i, a) => a.findIndex(q => q.label === p.label && Math.abs(q.value - p.value) < 1e-6) === i).sort((a, b) => order(a) - order(b));
  /* team size over time */
  const team = [...new Set([...all(o, "ft_employees"), ...all(o, "pt_employees")].map(r => r.period || ""))].map(p => ({ period: p, ft: all(o, "ft_employees").find(r => r.period === p)?.num ?? null, pt: all(o, "pt_employees").find(r => r.period === p)?.num ?? null }));
  /* how impact has grown: every measure at every reading */
  const readings = all(o, "impact");
  const periods = [...new Set(readings.map(r => r.period || ""))].sort((a, b) => yr(a) - yr(b));
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\b(total|number|of|no|the|and|under|for)\b/g, "").replace(/\s+/g, " ").trim();
  const key = (s: string) => norm(s).split(" ").filter(w => w.length >= 6);
  const rowsI: { measure: string; values: Record<string, string | null>; change: string; flag: "same" | "possible" | "new" | "dropped" | "different" }[] = [];
  const used = new Set<string>();
  const latest = periods[periods.length - 1], prev = periods.length > 1 ? periods[periods.length - 2] : null;
  const fmtv = (r: { num: number | null; text: string | null } | undefined) => (r ? (r.num != null ? fmtNum(r.num) : r.text) : null);
  const pairs = linkedPairs(o); const checks = unitChecks(o);
  const pct = (c: number) => (Math.abs(c) < 0.005 ? "no change" : `${c >= 0 ? "▲" : "▼"} ${Math.round(Math.abs(c) * 100)}%`);
  const reviewed = ((LINKS as any).reviewed || []).includes(o.code);
  for (const r of readings.filter(x => x.period === latest)) {
    const pr = pairs.find(p => p.to === r);
    const chk = checks.find(c => startsWith(r.label, c.label));
    if (pr) { used.add(pr.from.label!);
      const ch = pr.change == null ? "—" : pct(pr.change);
      const note = [pr.link.relation === "comparable" ? "comparable measure" : null, pr.link.note || null, pr.change != null && pr.change < -0.25 ? "sharp fall, worth checking" : null].filter(Boolean).join(" · ");
      rowsI.push({ measure: r.label!, values: { ...(prev ? { [prev]: `${fmtNum(pr.a)}${pr.from.label !== r.label ? ` (${pr.from.label})` : ""}` } : {}), [latest]: fmtNum(pr.b) + (pr.link.toScale ? ` (reported as ${r.num})` : "") },
        change: note ? `${ch} · ${note}` : ch, flag: pr.change != null && pr.change < -0.25 ? "possible" : "same" });
      continue; }
    const similar = prev && !reviewed ? readings.find(x => x.period === prev && !used.has(x.label!) && !pairs.some(p => p.from === x) && key(x.label || "").some(w => key(r.label || "").includes(w))) : undefined;
    if (similar) used.add(similar.label!);
    rowsI.push({ measure: r.label!, values: { ...(prev ? { [prev]: similar ? `${fmtv(similar)} (${similar.label})` : null } : {}), [latest]: fmtv(r) },
      change: chk ? `check units · ${chk.note}` : similar ? "possible match with an April measure" : prev ? (reviewed ? "new measure · not comparable with April" : "new measure") : "first reading", flag: chk || similar ? "possible" : "new" });
  }
  if (prev) for (const r of readings.filter(x => x.period === prev && !used.has(x.label!) && (x.num != null || x.text))) rowsI.push({ measure: r.label!, values: { [prev]: fmtv(r), [latest]: null }, change: "not in latest submission", flag: "dropped" });
  const incPeople = val(o, "income_people"), incCr = val(o, "income_enabled_cr"), incAvg = val(o, "income_avg_increase");
  if (incCr) rowsI.unshift({ measure: "Extra income earned by the people it serves (FY 2025-26)", values: { ...(prev ? { [prev]: null } : {}), [latest || "July 2026"]: `₹${fmtNum(incCr)} Cr` }, change: `new · ${incPeople ? fmtNum(incPeople) + " people" : ""}${incAvg ? `, ₹${fmtNum(incAvg)} each` : ""}`, flag: "new" });
  const pub = first(o, "public_funds_unlocked_cr");
  if (pub) rowsI.splice(incCr ? 1 : 0, 0, { measure: "Government funds it helped unlock", values: { ...(prev ? { [prev]: null } : {}), [latest || "July 2026"]: `₹${fmtNum(pub.num || 0)} Cr` }, change: pub.extra?.inBookTotal === false ? "not in the book total" : `new · ${pub.extra?.asReported || "as used in the book"}`, flag: "new" });
  const part = val(o, "participants_ltd");
  if (part != null) rowsI.push({ measure: "People reached, life to date", values: { ...(prev ? { [prev]: null } : {}), [latest || "July 2026"]: fmtNum(part) }, change: prev ? "new measure" : "first reading", flag: "new" });
  /* readiness */
  const rd = all(o, "readiness");
  const latestAssess = Math.max(0, ...rd.map(r => r.extra?.assessment || 1));
  const readiness = ["Product", "Execution", "Capital"].map(d => { const r = rd.filter(x => x.label === d).sort((a, b) => (b.extra?.assessment || 1) - (a.extra?.assessment || 1))[0]; return r ? { dim: d, before: r.extra?.before ?? null, after: r.extra?.after ?? null, period: r.period } : null; }).filter(Boolean) as { dim: string; before: number | null; after: number | null; period: string | null }[];
  const rAfter = readiness.filter(r => r.after != null), rBefore = readiness.filter(r => r.before != null);
  const readyAvg = rAfter.length ? sum(rAfter.map(r => r.after)) / rAfter.length : null, readyBefore = rBefore.length ? sum(rBefore.map(r => r.before)) / rBefore.length : null;
  /* recognition */
  const awards = [...all(o, "award").map(a => ({ year: a.text, award: a.label!, who: a.extra?.founder || null }))].sort((a, b) => String(a.year).localeCompare(String(b.year)));
  /* completeness: the items the profile asks for */
  const items: [string, boolean][] = [["Legal name", !!o.attr.legal_name], ["Website", !!o.attr.website], ["Founded", !!o.yearFounded], ["Incorporated", !!o.attr.year_incorporated], ["Headquarters", !!o.hq],
    ["Where it works", o.geoRecorded], ["Sector", !!o.sector], ["Description", !!(o.attr.description || o.attr.description_2026)], ["Mission", !!o.attr.mission], ["Founders", !!(o.attr.founders || o.attr.founder_background)],
    ["Founder education", /—/.test(o.attr.founder_background || "")], ["Founder LinkedIn", !!o.attr.founder_linkedin_1], ["Contacts", !!(o.attr.emails || o.attr.phones)], ["Programmes", o.programmes.length > 0],
    ["the^delta grants", o.grants.length > 0], ["Funds raised over time", funding.length > 1], ["Readiness", readiness.length > 0], ["Impact measures", readings.length > 0], ["Team size", team.length > 0],
    ["Awards", awards.length > 0], ["Status", !!o.bookStatus], ["Former names", (D.aliases.get(o.id) || []).length > 0], ["Who it serves", !!first(o, "impact_category")], ["Organisation LinkedIn", !!o.attr.org_linkedin],
    ["Legal form & history", false], ["Registrations (12A, 80G, FCRA)", false], ["How it earns money", false], ["Stage", false], ["Head of organisation", false], ["WhatsApp consent", false],
    ["Relationship owner", false], ["Programme goals", false], ["Funding rounds", false], ["Women employees", false], ["Earned vs grant income", false], ["Evaluations (Sattva, Deloitte)", false],
    ["Stories", false], ["Documents & Drive links", false], ["Ecosystem support", false], ["Notes & follow-ups", false]];
  const sources = [...new Set([...[...o.r.values()].flat().map(r => r.source), "ORGANISATION DIRECTORY", o.grants.length ? "Grant tracker" : ""])].filter(Boolean);
  /* sector comparison */
  const peers = D.orgs.filter(x => x.sector === o.sector);
  const avg = (fn: (x: Org) => number | null) => { const v = peers.map(fn).filter(x => x != null) as number[]; return v.length ? sum(v) / v.length : null; };
  const compare = [
    { label: "Capital disbursed", value: sum(o.grants.map(g => g.amount)), avg: avg(x => sum(x.grants.map(g => g.amount))), unit: "inr" },
    { label: "Latest funds raised", value: fy?.num != null ? fy.num * 1e7 : null, avg: avg(x => { const r = first(x, "funds_raised_fy"); return r?.num != null && r.extra?.countedInTotal !== false ? r.num * 1e7 : null; }), unit: "inr" },
    { label: "Full-time employees", value: val(o, "ft_employees"), avg: avg(x => val(x, "ft_employees")), unit: "n" },
    { label: "People reached", value: val(o, "participants_ltd"), avg: avg(x => val(x, "participants_ltd")), unit: "n" }];
  const raisedChange = fy?.num != null && li?.num ? (fy.num - li.num) / li.num : null;
  return {
    id: o.id, code: o.code, name: o.name, legal: o.attr.legal_name || o.legal, aliases: D.aliases.get(o.id) || [], sector: o.sector, sectorName: o.sectorName,
    provisional: o.sectorProvisional, also: o.alsoSectors.map(x => ({ id: x, name: SECTOR_NAME[x] || x })), groups: o.groups, funders: o.funders,
    issues: o.issues, fixes: o.fixes, checking: Object.fromEntries(o.issues.filter(i => i.pending).map(i => [i.field, true])),
    status: STATUS(o.bookStatus), bookStatus: o.bookStatus, statusReview: all(o, "book_status_review").map(r => r.text),
    womenLed: /women/i.test(o.attr.founder_gender || "") || (f?.women || 0) > 0, page: o.attr.catalysts_page || null,
    yearFounded: asYear(o.yearFounded), yearIncorporated: asYear(o.attr.year_incorporated || o.yearIncorporated), hq: o.hq, hqState: o.hqState,
    states: o.states.map(s => ({ code: s, name: STATE_NAMES[s] || s })), pan: o.panIndia, operatingText: o.attr.operating_text || null,
    website: o.attr.website_url || o.attr.website || null, orgLinkedin: o.attr.org_linkedin || null,
    about: { description: (o.attr.description_2026 || o.attr.description || "").replace(/\s+/g, " ").trim() || null, earlier: o.attr.description_2026 && o.attr.description ? o.attr.description.replace(/\s+/g, " ").trim() : null,
      mission: o.attr.mission ? o.attr.mission.replace(/\s+/g, " ").replace(/^Mission:\s*/i, "").split(/Vision:/i)[0].trim() : null,
      vision: /Vision:/i.test(o.attr.mission || "") ? o.attr.mission!.split(/Vision:/i)[1].replace(/\s+/g, " ").trim() : null,
      serves: first(o, "impact_category")?.text || null, sectorsReported: o.attr.sectors_reported || null, programmes: o.programmes.map(p => D.programmes.find(x => x.id === p)?.name || p) },
    founders: { cards: founderCards(o), total: f?.total ?? null, women: f?.women ?? null, trans: f?.trans ?? null,
      emails: uniqueList(o.attr.emails), phones: uniqueList(o.attr.phones), contactSource: o.attr.contact_source || null },
    headline: { disbursed: sum(o.grants.map(g => g.amount)), grants: o.grants.length, raised: fy?.num ?? null, raisedPeriod: fy?.period ?? null, raisedPrev: li?.num ?? null, raisedChange,
      reached: part, ft: val(o, "ft_employees"), pt: val(o, "pt_employees"), readiness: readyAvg, readinessChange: readyAvg != null && readyBefore != null ? readyAvg - readyBefore : null,
      multiplier: gm?.num ?? null },
    stages, exit: exit.map(g => ({ stream: g.stream, amount: g.amount, period: g.period, donor: g.donor })),
    grants: grants.map(g => ({ period: g.period, stream: g.stream, stage: g.stage || (g.kind === "funding_stream" ? "Funding stream" : "Grant"), donor: g.donor, amount: g.amount })),
    incomeEnabled: incCr ?? null, incomePeople: incPeople ?? null, publicFunds: pub?.num ?? null,
    funding, team, impact: { periods: prev ? [prev, latest] : latest ? [latest] : [], rows: rowsI }, readiness, readinessPeriod: readiness[0]?.period || null, awards,
    compare, completeness: { have: items.filter(i => i[1]).length, total: items.length, missing: items.filter(i => !i[1]).map(i => i[0]) }, sources
  };
}
export function fmtNum(v: number) {
  const a = Math.abs(v);
  if (a >= 1e7) return `${(v / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 })} crore`.replace(" crore", " Cr").replace(/^(\d+(\.\d)?) Cr$/, "$1 Cr");
  if (a >= 1e5) return `${(v / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })} lakh`;
  return v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
