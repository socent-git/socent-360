/* SocEnt 360 · Impact (all sectors, and one sector). Every figure is calculated here from active readings. */
import { Data, Filters, Org, Subject, scope, grantsIn, anyFilter, val, all, sum, first, SECTORS, SECTOR_NAME, STATE_NAMES, options } from "./data";
import type { Tip } from "./overview";
const fmtBig = (v: number) => (v >= 1e7 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M` : v >= 1e5 ? `${(v / 1e5).toFixed(1).replace(/\.0$/, "")} lakh` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(Math.round(v)));
import { linkedPairs } from "./organisations";

const WHO: Record<string, string> = {
  education_learning: "Students, teachers, schools", health_wellbeing: "Patients, health workers", agro_aquatic: "Farmers, fishers, forest communities",
  career_skilling: "Youth trained and placed", employment_entrepreneurship: "Jobs and enterprises", access_inclusion: "Persons with disabilities, scheme access",
  ecosystem_institutional: "NGOs, institutions, systems"
};
const P = (D: Data) => ({ r: D.portfolio }) as unknown as Subject;
/* participants after the book's adjustments (IDR excluded; RightWalk and Sol's Arc children added) */
export const participantsOf = (o: Org | Subject) => { const p = val(o, "participants_ltd"); return p == null ? null : p + sum(all(o, "participants_adjustment").map(r => r.num)); };
const reportOrgs = (orgs: Org[]) => orgs.filter(o => first(o, "submission"));

function education(orgs: Org[], D: Data) {
  const ov = val(P(D), "edu_overlap_adjustment") ?? 0; const base = first(P(D), "udise_govt_aided")?.extra || {};
  const tot = (m: string) => sum(orgs.map(o => val(o, m))) * 1000 * (1 - ov);
  const eduOrgs = orgs.filter(o => val(o, "edu_students_k") != null || val(o, "edu_schools_k") != null);
  const s = tot("edu_students_k"), t = tot("edu_teachers_k"), sc = tot("edu_schools_k"), l = tot("edu_leaders_k");
  return { orgs: eduOrgs.length, overlap: ov, students: s, teachers: t, schools: sc, leaders: l,
    studentsShare: base.students ? s / base.students : null, teachersShare: base.teachers ? t / base.teachers : null, schoolsShare: base.schools ? sc / base.schools : null, base };
}
function measuresOf(o: Org | Subject, period = "July 2026") {
  return all(o, "impact").filter(r => r.period === period).sort((a, b) => (a.extra?.position || 0) - (b.extra?.position || 0)).map(r => ({ label: r.label!, value: r.num, text: r.text }));
}

export function computeImpact(D: Data, f: Filters) {
  const orgs = scope(D, f); const filtered = anyFilter(f);
  const subj = filtered ? [] : [...D.subjects.values()];
  const withSub: (Org | Subject)[] = [...orgs, ...subj];
  const rep = reportOrgs(orgs);
  const repAll = [...rep, ...subj.filter(s => first(s, "submission"))];

  /* participants, by sector */
  const partBy = SECTORS.map(s => { const os = rep.filter(o => o.sector === s.id); const ps = os.map(o => ({ o, p: participantsOf(o) })).filter(x => x.p != null) as { o: Org; p: number }[];
    return { id: s.id, name: s.name, who: WHO[s.id], value: sum(ps.map(x => x.p)), orgs: ps.length, top: ps.sort((a, b) => b.p - a.p).slice(0, 3).map(x => x.o.name) }; });
  const subjPart = sum(subj.map(participantsOf));
  const partTotal = sum(partBy.map(x => x.value)) + subjPart;
  const ranked = [...partBy].sort((a, b) => b.value - a.value);
  const orgReach = withSub.map(o => ({ o, p: participantsOf(o) })).filter(x => x.p != null) as { o: Org | Subject; p: number }[];
  const big = orgReach.filter(x => x.p >= 6e6).length;
  const participants = { total: partTotal, reporting: repAll.length, bySector: partBy, top2Share: partTotal ? (ranked[0].value + ranked[1].value) / partTotal : null, top2: [ranked[0].name, ranked[1].name], over6M: big,
    tip: { definition: "People reached by alumni programmes, life to date, as reported; adjusted as in the book (India Development Review excluded; RightWalk and Sol's Arc children added).", source: "Catalysts for Change submissions; book adjustments", period: "Life to date, July 2026", coverage: `${repAll.length} organisations reporting` } as Tip };

  const edu = education(orgs, D);
  /* category tiles use reported participants: the book's adjustments add children enrolled under RTE etc. to total reach, not to these categories */
  const catSum = (re: RegExp) => { const xs = withSub.filter(o => re.test(first(o, "impact_category")?.text || "")); return { value: sum(xs.map(o => val(o, "participants_ltd"))), orgs: xs.length, top: xs.map(o => ({ name: (o as any).name, p: val(o, "participants_ltd") || 0 })).sort((a, b) => b.p - a.p).slice(0, 4) }; };
  const health = catSum(/patients|health/i), skilled = catSum(/skilling/i);
  const career = catSum(/career/i), leaders = catSum(/school leadership/i), jobs = catSum(/^employment$/i);
  /* income enabled */
  const inc = withSub.map(o => ({ name: (o as any).name as string, cr: val(o, "income_enabled_cr"), people: val(o, "income_people"), avg: val(o, "income_avg_increase") })).filter(x => x.cr);
  const incTotal = sum(inc.map(x => x.cr)), incPeople = sum(inc.map(x => x.people)); const incTop = inc.sort((a, b) => (b.cr || 0) - (a.cr || 0));
  const livelihood = repAll.filter(o => /yes/i.test(first(o, "livelihood")?.text || "")).length;
  /* public money unlocked */
  const pubAll = withSub.flatMap(o => all(o, "public_funds_unlocked_cr").map(r => ({ name: (o as any).name as string, cr: r.num || 0, inBook: r.extra?.inBookTotal !== false, reason: r.extra?.excludedReason || null, asReported: r.extra?.asReported || null })));
  const pub = pubAll.filter(x => x.inBook).sort((a, b) => b.cr - a.cr), pubExcluded = pubAll.filter(x => !x.inBook);
  const pwd = withSub.flatMap(o => all(o, "pwd_supported").map(r => ({ name: (o as any).name as string, n: r.num || 0 })));
  const court = withSub.map(o => val(o, "courtrooms_reached")).filter(x => x != null) as number[];

  /* largest reach and each organisation's own measures */
  const reach = orgReach.sort((a, b) => b.p - a.p).slice(0, 8).map(x => ({ id: (x.o as Org).id || null, name: (x.o as any).name, sector: (x.o as Org).sector ? SECTOR_NAME[(x.o as Org).sector] : null, value: x.p,
    measures: measuresOf(x.o), programmes: (x.o as Org).programmes || [], states: (x.o as Org).states || [] }));
  /* where impact happens: state × sector */
  const states = new Map<string, Map<string, number>>();
  for (const o of scope(D, f, ["state"])) for (const s of o.states) { const m = states.get(s) || states.set(s, new Map()).get(s)!; m.set(o.sector, (m.get(o.sector) || 0) + 1); }
  const heat = [...states.entries()].map(([code, m]) => ({ code, name: STATE_NAMES[code] || code, total: sum([...m.values()]), cells: SECTORS.map(s => m.get(s.id) || 0) })).sort((a, b) => b.total - a.total).slice(0, 10);

  const base = {
    header: { importedAt: D.importedAt }, filters: f, filtered, options: options(D),
    participants, education: { ...edu, tip: { definition: "Reach of the education alumni that work with school systems, with overlap between organisations removed as in the book, compared with all government and government-aided schools in India.", source: "Catalysts for Change › Education; UDISE+ 2025-26", period: "Life to date", coverage: `${edu.orgs} organisations · overlap ${Math.round(edu.overlap * 100)}% removed` } as Tip },
    health: { ...health, tip: { definition: "People reached by organisations whose impact category is patients and health beneficiaries.", source: "Catalysts for Change submissions", period: "Life to date", coverage: `${health.orgs} organisations` } as Tip },
    skilled: { ...skilled, career: career.value, leaders: leaders.value, jobs: jobs.value, tip: { definition: "People reached by organisations whose impact category is skilling and employability.", source: "Catalysts for Change submissions", period: "Life to date", coverage: `${skilled.orgs} organisations` } as Tip },
    income: { total: incTotal, people: incPeople, orgs: inc.length, top: incTop.slice(0, 8), livelihood, reporting: repAll.length,
      tip: { definition: "Extra income earned by the people organisations serve: people whose income rose × average annual increase, as each organisation reported.", source: "Catalysts for Change submissions", period: "FY 2025-26", coverage: `${inc.length} organisations` } as Tip },
    publicFunds: { total: sum(pub.map(x => x.cr)), orgs: pub.length, list: pub, excluded: pubExcluded,
      tip: { definition: "Government budgets and schemes alumni helped unlock, as reported and used in the book.", source: "Catalysts for Change › Government funds unlocked", period: "Life to date", coverage: `${pub.length} organisations${pubExcluded.length ? ` · ${pubExcluded.map(x => x.name).join(", ")} not in the book total` : ""}` } as Tip },
    pwd: { total: sum(pwd.map(x => x.n)), list: pwd, tip: { definition: "Persons with disabilities supported, as reported.", source: "Catalysts for Change › participant workings", period: "Life to date", coverage: `${new Set(pwd.map(x => x.name)).size} organisations` } as Tip },
    courtrooms: { total: court.length ? sum(court) : null, tip: { definition: "Courtrooms using Adalat AI's tools. The book describes this as about 25% of India's courtrooms; the national total is not in the source data.", source: "Catalysts for Change › Impact", period: "Life to date", coverage: "1 organisation" } as Tip },
    growth: (() => { const ps = orgs.flatMap(o => linkedPairs(o).map(p => ({ id: o.id, org: o.name, sector: o.sector, measure: p.to.label, from: p.a, to: p.b, change: p.change, relation: p.link.relation, note: p.link.note || null }))).filter(p => p.change != null).sort((a, b) => b.change! - a.change!);
      const ch = ps.map(p => p.change!).sort((a, b) => a - b); const med = ch.length ? ch[Math.floor(ch.length / 2)] : null;
      return { pairs: ps, grew: ps.filter(p => p.change! > 0.005).length, flat: ps.filter(p => Math.abs(p.change!) <= 0.005).length, fell: ps.filter(p => p.change! < -0.005).length, median: med, orgs: new Set(ps.map(p => p.id)).size,
        tip: { definition: "Growth between the April 2025 and July 2026 readings, only for measures an analyst has confirmed are the same (or comparable). Different measures are never compared.", source: "Key Metrics (April 2025); Catalysts for Change (July 2026); analyst review in data/measure-links.json", period: "April 2025 → July 2026", coverage: `${ps.length} measures · ${new Set(ps.map(p => p.id)).size} organisations` } as Tip }; })(),
    spread: (() => { /* how reach is spread across organisations: uses figures already in memory (no extra database work) */
      const xs = orgReach.map(x => x.p).filter(p => p > 0).sort((a, b) => b - a); const T = sum(xs);
      const bands = [[0, 1e4, "under 10K"], [1e4, 1e5, "10K–1 lakh"], [1e5, 1e6, "1–10 lakh"], [1e6, 1e7, "10 lakh–1 crore"], [1e7, Infinity, "1 crore+"]] as const;
      return { n: xs.length, total: T, top5: T ? sum(xs.slice(0, 5)) / T : null, top10: T ? sum(xs.slice(0, 10)) / T : null, median: xs.length ? xs[Math.floor(xs.length / 2)] : null,
        bands: bands.map(([a, b, l], i) => { const v = xs.filter(p => p >= a && p < b); return { key: String(i), label: l, n: v.length, share: T ? sum(v) / T : 0 }; }),
        largest: orgReach.slice().sort((a, b) => b.p - a.p).slice(0, 5).map(x => (x.o as any).name),
        tip: { definition: "How the people reached are spread across organisations: how much of the total the largest organisations account for, and how many organisations work at each scale.", source: "Catalysts for Change submissions, with the book's adjustments", period: "Life to date, July 2026", coverage: `${xs.length} organisations reporting` } as Tip }; })(),
    /* what every ₹1 of the^delta's grants has led to (grants: all years; raised, jobs, income: FY 2025-26) */
    roi: (() => {
      const gAll = grantsIn(D, f, orgs); const granted = sum(gAll.map(x => x.amount));
      const raisedCr = sum(withSub.map(o => { const r = first(o, "funds_raised_fy"); return r && r.extra?.countedInTotal !== false ? r.num : 0; }));
      const ftAll = sum(withSub.map(o => val(o, "ft_employees")));
      const row = (os: (Org | Subject)[], g: number) => { const rc = sum(os.map(o => { const r = first(o, "funds_raised_fy"); return r && r.extra?.countedInTotal !== false ? r.num : 0; }));
        const pp = sum(os.map(participantsOf)), ft = sum(os.map(o => val(o, "ft_employees"))), ic = sum(os.map(o => val(o, "income_enabled_cr")));
        return { granted: g, raised: g ? (rc * 1e7) / g : null, people: g ? pp / (g / 1e5) : null, jobs: g ? ft / (g / 1e7) : null, income: g && ic ? (ic * 1e7) / g : null }; };
      return { portfolio: row(withSub, granted), sectors: SECTORS.map(s => { const os = orgs.filter(o => o.sector === s.id); return { id: s.id, name: s.name, ...row(os, sum(grantsIn(D, f, os).map(x => x.amount))) }; }).filter(r => r.granted > 0),
        raisedCr, ftAll, outcomeOrgs: rep.filter(o => all(o, "impact").some(r => r.period === "July 2026" && /%|recover|proficien|improv|gain|outcome|readiness|averted|saved/i.test((r.label || "") + (r.text || "")))).length,
        tip: { definition: "What the^delta’s grants have led to: funds alumni raised, people reached, full-time jobs and income enabled, divided by the amount granted.", source: "Grant tracker; Catalysts for Change submissions", period: "Grants: all years to date · raised, jobs, income: FY 2025-26", coverage: `${rep.length} organisations reporting` } as Tip };
    })(),
    /* the stand-out result of each sector, from its own data */
    highlights: (() => { const out: Record<string, string> = {};
      const inSec = (id: string) => rep.filter(o => o.sector === id);
      const topIncome = (id: string) => inSec(id).map(o => ({ o, cr: val(o, "income_enabled_cr") || 0, ppl: val(o, "income_people") || 0 })).sort((a, b) => b.cr - a.cr)[0];
      const lead = (id: string) => { const o = inSec(id).map(o => ({ o, p: participantsOf(o) || 0 })).sort((a, b) => b.p - a.p)[0]?.o; const m = o ? measuresOf(o).find(x => x.value != null && !/states|cost/i.test(x.label)) : null; return o && m ? `${fmtBig(m.value!)} ${m.label.toLowerCase()} · ${o.name}` : null; };
      out.education_learning = edu.schools ? `${fmtBig(edu.schools)} schools reached, ${Math.round((edu.schoolsShare || 0) * 100)}% of India’s government and aided schools` : lead("education_learning") || "";
      out.health_wellbeing = lead("health_wellbeing") || "";
      const sk = topIncome("career_skilling"); out.career_skilling = sk?.cr ? `${fmtBig(sk.ppl)} people earning ₹${Math.round(sk.cr).toLocaleString("en-IN")} Cr more a year · ${sk.o.name}` : lead("career_skilling") || "";
      const pw = sum(orgs.filter(o => o.sector === "access_inclusion").flatMap(o => all(o, "pwd_supported").map(r => r.num))); out.access_inclusion = pw ? `${fmtBig(pw)} persons with disabilities supported` : lead("access_inclusion") || "";
      const em = topIncome("employment_entrepreneurship"); out.employment_entrepreneurship = em?.cr ? `${fmtBig(em.ppl)} people earning ₹${em.cr.toFixed(1)} Cr through ${em.o.name}` : lead("employment_entrepreneurship") || "";
      const ag = sum(inSec("agro_aquatic").map(o => val(o, "income_enabled_cr"))); out.agro_aquatic = ag ? `₹${ag.toFixed(1)} Cr of new income for farmers and fishers` : lead("agro_aquatic") || "";
      const ct = sum(orgs.filter(o => o.sector === "ecosystem_institutional").map(o => val(o, "courtrooms_reached"))); out.ecosystem_institutional = ct ? `${ct.toLocaleString("en-IN")} courtrooms using Adalat AI` : lead("ecosystem_institutional") || "";
      return out; })(),
    reach, heat, sectors: SECTORS.map(s => s.name),
    notes: { reporting: repAll.length, total: filtered ? orgs.length : orgs.length, overlap: edu.overlap, idr: !filtered }
  };
  if (!f.sector) return { view: "all" as const, ...base };

  /* ---------- single-sector view ---------- */
  const sec = f.sector; const portfolio = scope(D, { ...f, sector: undefined });
  const pRep = reportOrgs(portfolio); const portPart = sum(pRep.map(participantsOf)) + (filtered && Object.keys(f).length === 1 ? sum([...D.subjects.values()].map(participantsOf)) : 0);
  const g = grantsIn(D, f, orgs), gAll = grantsIn(D, { ...f, sector: undefined }, portfolio);
  const raisedR = rep.map(o => first(o, "funds_raised_fy")).filter(r => r && r.num != null && r.extra?.countedInTotal !== false) as any[];
  const raisedAll = [...pRep, ...[...D.subjects.values()]].map(o => first(o, "funds_raised_fy")).filter(r => r && r.num != null && r.extra?.countedInTotal !== false) as any[];
  const ft = sum(rep.map(o => val(o, "ft_employees"))), pt = sum(rep.map(o => val(o, "pt_employees")));
  const ftAll = sum([...pRep, ...[...D.subjects.values()]].map(o => val(o, "ft_employees"))), ptAll = sum([...pRep, ...[...D.subjects.values()]].map(o => val(o, "pt_employees")));
  const secPart = partBy.find(x => x.id === sec)!;
  const top = rep.map(o => ({ o, p: participantsOf(o) })).filter(x => x.p != null).sort((a, b) => b.p! - a.p!) as { o: Org; p: number }[];
  const womenLed = orgs.filter(o => /women/i.test(o.attr.founder_gender || "")).length, genderKnown = orgs.filter(o => o.attr.founder_gender).length;
  const secStates = new Map<string, number>(); for (const o of orgs) for (const s of o.states) secStates.set(s, (secStates.get(s) || 0) + 1);
  const byProg = new Map<string, { amount: number; orgs: Set<string> }>(); for (const x of g) { const e = byProg.get(x.stream) || { amount: 0, orgs: new Set() }; e.amount += x.amount; if (x.orgId) e.orgs.add(x.orgId); byProg.set(x.stream, e); }
  const outcomes = sec === "education_learning" ? null : top.slice(0, 4).flatMap(x => measuresOf(x.o).filter(m => m.value != null && !/states reached/i.test(m.label)).slice(0, 2).map(m => ({ ...m, org: x.o.name }))).slice(0, 6);
  const secIncome = sum(inc.map(x => x.cr));
  if (outcomes && secIncome > 0.05) outcomes.unshift({ label: "income enabled in FY 2025-26 (₹ Cr)", value: secIncome, text: null, org: `${inc.length} organisation${inc.length === 1 ? "" : "s"}` }), outcomes.splice(6);
  return { view: "sector" as const, ...base, sector: { id: sec, name: SECTOR_NAME[sec],
    orgs: orgs.length, reporting: rep.length, participants: secPart.value, share: portPart ? secPart.value / portPart : null, states: secStates.size,
    disbursed: sum(g.map(x => x.amount)), disbursedShare: sum(gAll.map(x => x.amount)) ? sum(g.map(x => x.amount)) / sum(gAll.map(x => x.amount)) : null, funded: new Set(g.map(x => x.orgId).filter(Boolean)).size,
    raised: sum(raisedR.map(r => r.num)), raisedShare: sum(raisedAll.map(r => r.num)) ? sum(raisedR.map(r => r.num)) / sum(raisedAll.map(r => r.num)) : null,
    ft, pt, ftShare: ftAll ? ft / ftAll : null, ptShare: ptAll ? pt / ptAll : null, portfolioOrgs: D.orgs.length,
    programmes: ["incubator", "accelerator", "pragati"].map(p => ({ p, n: orgs.filter(o => o.programmes.includes(p)).length })),
    incomeEnabled: sum(inc.map(x => x.cr)), livelihood: rep.filter(o => /yes/i.test(first(o, "livelihood")?.text || "")).length,
    publicFunds: { total: sum(pub.map(x => x.cr)), names: pub.map(x => x.name) },
    largest: top[0] ? { name: top[0].o.name, value: top[0].p, share: secPart.value ? top[0].p / secPart.value : null } : null,
    womenLed, genderKnown,
    statesTop: [...secStates.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => ({ code: c, name: STATE_NAMES[c] || c, n })),
    outcomes, education: sec === "education_learning" ? edu : null,
    orgList: top.slice(0, 6).map(x => ({ id: x.o.id, name: x.o.name, value: x.p, lead: measuresOf(x.o).find(m => !/states reached/i.test(m.label)) || null })),
    funding: [...byProg.entries()].map(([s, e]) => ({ stream: s, amount: e.amount, orgs: e.orgs.size })).sort((a, b) => b.amount - a.amount),
    compare: [
      { label: "Organisations", value: portfolio.length ? orgs.length / portfolio.length : null },
      { label: "Participants", value: portPart ? secPart.value / portPart : null },
      { label: "Capital disbursed", value: sum(gAll.map(x => x.amount)) ? sum(g.map(x => x.amount)) / sum(gAll.map(x => x.amount)) : null },
      { label: "Capital raised FY26", value: sum(raisedAll.map(r => r.num)) ? sum(raisedR.map(r => r.num)) / sum(raisedAll.map(r => r.num)) : null },
      { label: "Full-time employees", value: ftAll ? ft / ftAll : null }]
  } };
}
