/* SocEnt 360 · Overview (the approved "our portfolio at a glance" design). Every figure is calculated here. */
import { Data, Filters, Org, Subject, scope, grantsIn, anyFilter, val, all, sum, first, SECTORS, SECTOR_NAME, STATE_NAMES, options, cohortName, monthLabel, GROUP_LABEL, GROUPS } from "./data";
import FX from "../../../data/fx.json";
import CCJ from "../../../data/catalytic-capital.json";
import PTOT from "../../../data/programme-totals.json";
export const fx = { rate: (FX as any).inr_per_usd as number, date: (FX as any).date as string, label: (FX as any).label as string };

export interface Tip { definition: string; source: string; period: string; coverage: string }
const STAGES = [["incubator", null, "Incubator", "Grant"], ["accelerator", "Seed", "Accelerator", "Seed"], ["accelerator", "Scale", "Accelerator", "Scale"], ["pragati", "Seed", "Pragati AI for Impact", "Seed"], ["pragati", "Scale", "Pragati AI for Impact", "Scale"]] as const;
const STREAM_ORDER = ["Accelerator", "Pragati AI for Impact", "Incubator", "Meta exit grant", "Other grants", "AIC grant", "Meri Mitti", "Launchpad"];
const P = (D: Data) => ({ r: D.portfolio }) as unknown as Subject;

/* founders: one record per organisation (programme records), with team-confirmed corrections */
export function founders(o: Org) {
  const recs = all(o, "founders_count");
  const tc = val(o, "trans_founders"), lc = val(o, "lgbtqia_founders");
  if (!recs.length) {
    if (tc == null && lc == null) return null;
    const n = Math.max(tc || 0, lc || 0); const isWomen = /women/i.test(o.attr.founder_gender || "");
    return { total: n, women: isWomen ? n : 0, trans: tc || 0, lgbt: lc ?? tc ?? 0 };
  }
  const r = recs.slice().sort((a, b) => (b.num || 0) - (a.num || 0))[0]; const total = r.num || 0, women = Number(r.extra?.women || 0);
  const trans = tc ?? Number(r.extra?.trans || 0);
  const lgbt = val(o, "lgbtqia_founders") ?? trans;
  return { total, women, trans, lgbt };
}
/* the book's grant multiplier: each organisation's multiplier averaged within its cohort, then across cohorts N/1–N/11 */
export const GM_COHORTS = ["N/1", "N/T1", "N/2", "N/T2", "N/3", "N/T3", "N/7", "N/8", "N/9", "N/10", "N/11"];
/* how a cohort is labelled on charts: its name and year from the register's cohort timeline; the code where the register has no name */
export function cohortLabel(D: Data, programme: string, code: string) {
  const c = D.cohorts.find(x => x.programme === programme && x.code === code);
  const nm = c ? cohortName(c) : null;
  return { name: nm ? nm.replace(/^Incubator cohort /, "cohort ").replace(/^Accelerator cohort /, "cohort ") : code, year: c?.start ? c.start.slice(0, 4) : null, startIso: c?.start || null, code, start: monthLabel(c?.start || null), end: monthLabel(c?.end || null), named: !!nm };
}
/* the organisations in a cohort: those the register links to it, plus those with a grant whose tracker row names it
   (N7 = N/7, A1 = A/1, Pragati "Cohort 2" = the second Pragati cohort). A grant counts in that one cohort only. */
const normC = (x: string | null) => String(x || "").toUpperCase().replace(/[\s/]/g, "");
export function grantInCohort(D: Data, c: { id: string; programme: string; code: string }, g: { programme: string | null; cohortLabel: string | null }) {
  if (g.programme !== c.programme) return false;
  if (c.programme === "pragati") { const idx = D.cohorts.filter(x => x.programme === "pragati").sort((a, b) => String(a.start).localeCompare(String(b.start))).findIndex(x => x.id === c.id); const n = /cohort\s*(\d+)/i.exec(g.cohortLabel || "")?.[1]; return (n ? Number(n) : 1) === idx + 1; }
  return normC(g.cohortLabel) === normC(c.code);
}
export function cohortOrgs(D: Data, c: { id: string; programme: string; code: string }, orgs: Org[]) {
  return orgs.filter(o => o.memberships.some(m => m.programme === c.programme && m.cohortCode === c.code) || o.grants.some(g => grantInCohort(D, c, g)));
}
export function multiplier(orgs: Org[], D: Data, filtered: boolean) {
  const src: { period: string | null; num: number | null }[] = [...orgs.flatMap(o => all(o, "incubator_gm")), ...(filtered ? [] : [...D.subjects.values()].flatMap(s => all(s, "incubator_gm")))];
  const recs = src.filter(r => r.num != null);
  const by = new Map<string, number[]>(); for (const r of recs) (by.get(r.period!) || by.set(r.period!, []).get(r.period!)!).push(r.num!);
  const cohorts = GM_COHORTS.filter(c => by.has(c)).map(c => ({ cohort: c, value: sum(by.get(c)!) / by.get(c)!.length, orgs: by.get(c)!.length }));
  return { value: cohorts.length ? sum(cohorts.map(c => c.value)) / cohorts.length : null, cohorts, orgs: recs.length };
}
const counted = (r: { extra: any } | null) => !!r && r.extra?.countedInTotal !== false;

export function computeOverview(D: Data, f: Filters) {
  const orgs = scope(D, f); const filtered = anyFilter(f);
  const subj = filtered ? [] : [...D.subjects.values()];
  const withSub: (Org | Subject)[] = [...orgs, ...subj];
  const g = grantsIn(D, f, orgs);
  const T = sum(g.map(x => x.amount));

  const streams = STREAM_ORDER.map(s => ({ name: s, value: sum(g.filter(x => x.stream === s).map(x => x.amount)) })).filter(s => s.value > 0);
  const donors = new Map<string, number>(); for (const x of g) donors.set(x.donor || "Not specified", (donors.get(x.donor || "Not specified") || 0) + x.amount);
  const topDonors = [...donors.entries()].sort((a, b) => b[1] - a[1]);
  const funded = new Set(g.map(x => x.orgId).filter(Boolean)).size;
  const capital = { total: T, streams, grants: g.length, orgsFunded: funded, donors: donors.size,
    tip: { definition: "Grant money the^delta paid to alumni organisations, summed across every disbursed grant.", source: "Grant tracker (FUNDING TXN AUDIT). Also counted: five tracker rows with shifted columns (Omidyar ₹2.19 Cr, Omidyar research innovation ₹1.13 Cr, Aquasafi ₹0.98 Cr, Mitti Cafe ₹0.19 Cr, SEARCH ₹0.09 Cr; three name no organisation) and Launchpad's programme total of ₹0.60 Cr, on the team's instruction, 15 Dec 2026", period: "All grants to date", coverage: `${g.length} grants · ${funded} organisations` } as Tip };
  /* a programme with no grant-by-grant record (Launchpad): show the register's programme total, which can't be split by organisation, donor or cohort */
  const pt: any = f.programme && !g.length ? (PTOT as any)[f.programme] : null;
  if (pt && !Object.entries(f).some(([k, v]) => v && k !== "programme")) Object.assign(capital, { total: pt.amount, programmeOnly: true,
    tip: { definition: "Grant money the^delta paid to organisations in this programme. The grant tracker has no grant-by-grant record for this programme, so this is the programme total recorded in the register; it can't be split by organisation, donor or cohort.", source: pt.source, period: "All grants to date", coverage: "Programme total only" } as Tip });

  /* catalytic capital: total funds raised by the^delta to support organisations (a portfolio total, never split by organisation) */
  /* read from the database; until the register is re-imported, fall back to the table bundled with the app so the tile is never ₹0 */
  const ccDb = D.portfolio.get("catalytic_capital") || [];
  const CC: any = CCJ;
  const ccR: any[] = ccDb.length ? ccDb : (CC.rows || []).map((r: any, i: number) => ({ label: r.donor, num: r.amount, extra: { sn: r.sn, entity: r.entity, altAmount: r.altAmount ?? null, dr: !!r.dr, ...(i === 0 ? { open: CC.open, statedTotal: CC.stated_total } : {}) } }));
  const ccTotal = sum(ccR.map(r => r.num));
  const ent = new Map<string, number>(); for (const r of ccR) { const e = r.extra?.entity || "Not attributed"; ent.set(e, (ent.get(e) || 0) + (r.num || 0)); }
  const ENT: Record<string, string> = { NLF: "Nudge Lifeskills Foundation (NLF)", EP: "EP", AIC: "AIC N/Core", TNF: "The/Nudge Foundation (TNF)", "Not attributed": "Rows with no entity" };
  const ccOpen: string[] = ccR.find(r => r.extra?.open)?.extra?.open || [];
  const altTotal = sum(ccR.map(r => r.extra?.altAmount ?? r.num));
  /* catalytic capital is recorded for the incubator only; for other programmes it is not available */
  const catalytic = { applies: !f.programme || f.programme === "incubator", total: ccTotal, usd: ccTotal / fx.rate, rows: ccR.length, donors: new Set(ccR.map(r => String(r.label || "").replace(/\s*(\d+|NCore|Ncore|N Core|N\/Core|CSI|25|24|-)\s*$/g, "").trim().toLowerCase())).size,
    byEntity: [...ent.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, label: ENT[k] || k, value: v })), open: ccOpen, altTotal, statedTotal: ccR.find(r => r.extra?.statedTotal)?.extra?.statedTotal ?? null,
    unattributed: ccR.filter(r => !r.extra?.entity).length, dr: ccR.filter(r => r.extra?.dr).length,
    table: ccR.map(r => ({ sn: r.extra?.sn ?? null, entity: r.extra?.entity || null, donor: r.label, amount: r.num, alt: r.extra?.altAmount ?? null, dr: !!r.extra?.dr })),
    tip: { definition: "Catalytic capital unlocked is the total grant money raised by the^delta's social entrepreneurship team to support organisations. It is money raised from donors, which is different from grants disbursed (the money paid out to organisations, shown separately). Definition from Subhashree Dutta, 11 Dec 2026. Recorded for the incubator; it is not split by organisation, so it does not change with the filters. Summed as sent; receipts with no entity recorded are shown together.",
      source: "Table sent by Subhashree Dutta on 11 Dec 2026, summed as sent (Collection (INR) column)", period: "To 11 Dec 2026", coverage: `${ccR.length} rows · US$ at ₹${fx.rate} per US$ (${fx.label})` } as Tip };

  /* first cheque: kept on the overview; it fills in once the register has a "first institutional funder?" field */
  const firstCheque = { tip: { definition: "Organisations where the^delta was the first institutional funder.", source: "Not yet in the register", period: "—", coverage: "Needs one field: “First institutional funder?”" } as Tip };

  const progCounts = D.programmes.map(p => ({ id: p.id, name: p.name, n: orgs.filter(o => o.programmes.includes(p.id)).length }));

  /* status (Catalysts for Change 148 list) */
  const kindOf = (s: string | null) => (s ? (/closed/i.test(s) ? "closed" : /did not/i.test(s) ? "nodata" : "reported") : null);
  const st = { reported: 0, nodata: 0, closed: 0, mmlp: 0, closedNames: [] as string[] };
  let review = 0;
  for (const o of orgs) {
    const k = kindOf(o.bookStatus); if (k) { (st as any)[k]++; if (k === "closed") st.closedNames.push(o.name); }
    for (const rv of all(o, "book_status_review")) { const k2 = kindOf(rv.text); if (k2) { (st as any)[k2]++; review++; } }
  }
  if (!filtered) { for (const s of D.subjects.values()) { const k = kindOf(first(s, "book_status")?.text || null); if (k) { (st as any)[k]++; if (k === "closed") st.closedNames.push(s.name); } } st.mmlp = val(P(D), "book_mm_lp_excluded") || 0; }
  const universe = st.reported + st.nodata + st.closed + st.mmlp;
  const status = { ...st, review, universe, operating: universe - st.closed, pct: universe ? (universe - st.closed) / universe : null,
    tip: { definition: "Organisations in the Catalysts for Change list that are still operating, whether or not they sent 2026 data. Shut down = listed as closed.", source: "Catalysts for Change, 148 list", period: "June 2026", coverage: `${universe} entries in the list${review ? ` · ${review} under review as possible duplicates` : ""}` } as Tip };
  const supported = { n: orgs.length, inBook: universe, programmes: progCounts,
    tip: { definition: "Unique organisations in the master register (one canonical ID each). An organisation in several programmes counts once. Other sheets give other totals (126, 148, 117, 131), each on a different basis; see Settings › Data audit.", source: "Master register", period: "All programmes to date", coverage: `${orgs.length} organisations · ${universe} in Catalysts for Change` } as Tip };

  /* founders */
  const fd = orgs.map(o => ({ o, f: founders(o) })).filter(x => x.f) as { o: Org; f: NonNullable<ReturnType<typeof founders>> }[];
  const fTot = sum(fd.map(x => x.f.total)), fWomen = sum(fd.map(x => x.f.women)), fTrans = sum(fd.map(x => x.f.trans)), fLgbt = sum(fd.map(x => x.f.lgbt));
  const overlap = sum(fd.map(x => (val(x.o, "trans_founders") ? Math.min(val(x.o, "trans_founders")!, x.f.women) : 0)));
  const womenOnly = fWomen - overlap;
  const gk = orgs.filter(o => o.attr.founder_gender); const womenLed = gk.filter(o => /women/i.test(o.attr.founder_gender || "")).length;
  const foundersOut = { womenLed, genderKnown: gk.length, total: fTot, women: fWomen, womenPct: fTot ? fWomen / fTot : null, trans: fTrans, lgbtqia: fLgbt, lgbtqiaOrgs: fd.filter(x => x.f.lgbt > 0).length, orgs: fd.length,
    bar: { women: womenOnly, trans: fTrans, men: Math.max(0, fTot - womenOnly - fTrans) },
    tip: { definition: "Founders of organisations with founder records. LGBTQIA+ only where founders self-identify; shown as counts, never names.", source: "Programme records and team confirmations", period: "As recorded", coverage: `${fd.length} organisations with founder records` } as Tip };

  /* capital raised by alumni */
  const raisedR = withSub.map(o => first(o, "funds_raised_fy")).filter(r => r && r.num != null && counted(r)) as NonNullable<ReturnType<typeof first>>[];
  const bands = [[-1, 1, "<1"], [1, 5, "1-5"], [5, 10, "5-10"], [10, 20, "10-20"], [20, 50, "20-50"], [50, 100, "50+"], [100, 1e12, "100+"]] as const;
  const inBand = (x: number, a: number, b: number) => (a < 0 ? x < 1 : a === 1 ? x >= 1 && x <= b : x > a && x <= b);
  const raised = { total: sum(raisedR.map(r => r.num)), n: raisedR.length, bands: bands.map(([a, b, l]) => ({ label: l, n: raisedR.filter(r => inBand(r.num!, a, b)).length })),
    tip: { definition: "Combined income and grants raised by each alumni organisation in the financial year, as it reported. Bars: organisations per ₹ crore band.", source: "Catalysts for Change submissions, June–August 2026", period: "FY 2025-26", coverage: `${raisedR.length} organisations · implausible entries excluded` } as Tip };

  /* direct programme participants (the book's method) */
  const partR = withSub.map(o => val(o, "participants_ltd")).filter(x => x != null) as number[];
  const adj = sum(orgs.map(o => sum(all(o, "participants_adjustment").map(r => r.num))));
  const cats = new Map<string, number>(); for (const o of withSub) { const c = first(o, "impact_category")?.text; const p = val(o, "participants_ltd"); const a = sum(all(o, "participants_adjustment").map(r => r.num)); if (c && p) cats.set(c, (cats.get(c) || 0) + p + a); }
  const participants = { total: sum(partR) + adj, reported: sum(partR), adjustment: adj, n: partR.length, categories: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ({ label: k, value: v })),
    tip: { definition: "People reached by alumni programmes, life to date, as reported, adjusted as in the book (India Development Review excluded; RightWalk and Sol's Arc children added).", source: "Catalysts for Change submissions; book participant adjustments", period: "Life to date, July 2026", coverage: `${partR.length} organisations` } as Tip };

  /* employees */
  const ftR = withSub.map(o => val(o, "ft_employees")).filter(x => x != null) as number[];
  const ptR = withSub.map(o => val(o, "pt_employees")).filter(x => x != null) as number[];
  const tb = [[-1, 10, "0–10"], [10, 50, "10–50"], [50, 100, "50–100"], [100, 1e9, "100+"]] as const;
  const employees = { ft: sum(ftR), pt: sum(ptR), n: ftR.length, bands: tb.map(([a, b, l]) => ({ label: l, n: ftR.filter(x => x > a && x <= b).length })),
    tipFt: { definition: "Full-time employees of alumni organisations, excluding volunteers, as reported.", source: "Catalysts for Change submissions", period: "As of 31 May 2026", coverage: `${ftR.length} organisations` } as Tip,
    tipPt: { definition: "Part-time employees, kept separate from full-time and never added to it.", source: "Catalysts for Change submissions", period: "As of 31 May 2026", coverage: `${ptR.length} organisations` } as Tip };

  const gm = multiplier(orgs, D, filtered);
  const gmOut = { ...gm, tip: { definition: "Funds raised in the year after Incubator graduation ÷ Incubator grant. Each organisation's multiplier is averaged within its cohort, then across cohorts N/1–N/11 (the book's method).", source: "Catalysts for Change raw data › Grant multiplier", period: "One year after graduation", coverage: `${gm.orgs} organisations · ${gm.cohorts.length} cohorts` } as Tip };

  /* awards */
  const aw = withSub.flatMap(o => all(o, "award").map(r => ({ ...r, org: (o as any).name as string })));
  const named = new Map<string, { n: number; people: { founder: string | null; org: string; year: string | null }[] }>();
  for (const a of aw.filter(a => a.extra?.kind === "named")) { const e = named.get(a.label!) || { n: 0, people: [] }; e.n++; e.people.push({ founder: a.extra?.founder || null, org: a.org, year: a.text }); named.set(a.label!, e); }
  const awardOrgs = new Set(orgs.filter(o => all(o, "award").length).map(o => o.id)).size;
  const unmatched = aw.filter(a => !orgs.some(o => o.name === a.org)).length;
  const bookTotal = filtered ? null : val(P(D), "awards_book_total");
  const awards = { total: aw.length, orgs: awardOrgs, bookTotal, top: [...named.entries()].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).map(([k, v]) => ({ award: k, n: v.n, people: v.people.sort((a, b) => String(b.year).localeCompare(String(a.year))) })),
    tip: { definition: "Awards and recognitions received by alumni organisations or their founders: named awards plus other awards listed in the tally.", source: "Catalysts for Change awards tally", period: "To June 2026", coverage: `${awardOrgs} organisations in the register${unmatched ? ` · ${unmatched} awards to organisations outside it` : ""}${bookTotal ? ` · the book printed ${bookTotal}; ${bookTotal - aw.length} source entries have no organisation name` : ""}` } as Tip };

  /* funding journey */
  const jj = STAGES.map(([p, stage, label, slabel]) => { const gs = g.filter(x => x.programme === p && (stage ? x.stage === stage : true)); return { programme: label, stage: slabel, p, s: stage, ids: new Set(gs.map(x => x.orgId).filter(Boolean) as string[]), amount: sum(gs.map(x => x.amount)) }; });
  /* where each stage's organisations came from looks at all their grants, even when one programme is selected */
  const gAll = f.programme ? grantsIn(D, { ...f, programme: undefined }, orgs) : g;
  const [inc, aS, aC, pS, pC] = STAGES.map(([p, stage]) => new Set(gAll.filter(x => x.programme === p && (stage ? x.stage === stage : true)).map(x => x.orgId).filter(Boolean) as string[]));
  const n = (a: Set<string>, b: Set<string>) => [...a].filter(x => b.has(x)).length;
  const earlier = new Set([...inc, ...aS, ...aC]);
  const links = [null, n(aS, inc), n(aC, aS), n(pS, earlier), n(pC, pS)];
  const from = ["All new to the^delta", `${n(aS, inc)} Incubator alumni · ${aS.size - n(aS, inc)} new`, `All ${n(aC, aS)} from Accelerator Seed`, `${n(pS, earlier)} earlier alumni · ${pS.size - n(pS, earlier)} new`, `All ${n(pC, pS)} from Pragati Seed`];
  const journey = jj.map((j, k) => ({ programme: j.programme, stage: j.stage, key: `${j.p}|${j.s || "Grant"}`, orgs: j.ids.size, amount: j.amount, from: from[k], link: links[k] }));

  /* maps (own filter ignored on the work map) */
  const mOrgs = scope(D, f, ["state"]);
  const work = new Map<string, string[]>(); for (const o of mOrgs) for (const s of o.states) (work.get(s) || work.set(s, []).get(s)!).push(o.name);
  if (!filtered) for (const s of D.subjects.values()) for (const c of s.states || []) (work.get(c) || work.set(c, []).get(c)!).push(s.name);
  const hqm = new Map<string, number>(); for (const o of orgs) if (o.hqState) hqm.set(o.hqState, (hqm.get(o.hqState) || 0) + 1);
  const hqTotal = sum([...hqm.values()]); const top3 = [...hqm.values()].sort((a, b) => b - a).slice(0, 3);
  const maps = { work: [...work.entries()].map(([code, names]) => ({ code, name: STATE_NAMES[code] || code, n: names.length, orgs: names.sort() })).sort((a, b) => b.n - a.n),
    pan: mOrgs.filter(o => o.panIndia).map(o => o.name), geoRecorded: mOrgs.filter(o => o.geoRecorded).length + (filtered ? 0 : [...D.subjects.values()].filter(s => (s.states || []).length || all(s, "impact_geo").length).length), selected: f.state || null,
    hq: [...hqm.entries()].map(([code, c]) => ({ code, name: STATE_NAMES[code] || code, n: c })).sort((a, b) => b.n - a.n), hqRecorded: hqTotal, top3Share: hqTotal ? sum(top3) / hqTotal : null };

  const sOrgs = scope(D, f, ["sector"]);
  const sectors = SECTORS.map(s => ({ id: s.id, name: s.name, n: sOrgs.filter(o => o.sector === s.id).length, total: sOrgs.length }));
  /* one sector each; "see also" lists organisations that also work in a sector without being counted in it */
  const sectorsMeta = { provisional: sOrgs.filter(o => o.sectorProvisional).length, also: Object.fromEntries(SECTORS.map(s => [s.id, sOrgs.filter(o => o.alsoSectors.includes(s.id)).length])) };

  const incCohorts = (filtered ? gm.cohorts.map(c => ({ cohort: c.cohort, orgs: c.orgs, multiplier: c.value as number | null }))
    : [...D.cohortRows.entries()].map(([c, rs]) => ({ cohort: c, orgs: rs[0].num || 0, multiplier: gm.cohorts.find(x => x.cohort === c)?.value ?? null }))).map(c => ({ ...c, ...cohortLabel(D, "incubator", c.cohort) }));
  const accCohorts = D.cohorts.filter(c => c.programme === "accelerator" && !c.legacy).map(c => ({ cohort: c.code, orgs: orgs.filter(o => o.cohorts.includes(c.id)).length })).filter(c => c.orgs);
  /* every cohort as a row: name, code, dates (register only), organisations; click to see them */
  const PN: Record<string, string> = Object.fromEntries(D.programmes.map(p => [p.id, p.name]));
  const progOnly = Object.entries(f).every(([k, v]) => !v || k === "programme");   /* no filter, or a programme only: show every dated cohort */
  const cohortTable = D.cohorts.map(c => { const os = cohortOrgs(D, c, orgs);
    const gmv = c.programme === "incubator" ? gm.cohorts.find(x => x.cohort === c.code) : null;
    /* a cohort in the timeline whose organisations the register does not link to it: show the cohort metrics' count, not clickable */
    const metricN = c.programme === "incubator" && !os.length && progOnly ? (D.cohortRows.get(c.code)?.[0]?.num ?? null) : null;
    const gs = grantsIn(D, f, orgs).filter(x => grantInCohort(D, c, x));
    return { key: `${c.programme}|${c.code}`, programme: PN[c.programme] || (c.programme === "pragati" ? "Pragati AI for Impact" : c.programme), programmeId: c.programme, code: c.code, name: cohortName(c), start: monthLabel(c.start), end: c.end ? monthLabel(c.end) : null, ongoing: !!c.start && !c.end,
      startIso: c.start, endIso: c.end, dateSource: /Confirmed by the/.test(c.schedule || "") ? "confirmed by the^delta team, 11 Dec 2026" : c.start ? "register cohort timeline" : null,
      orgs: os.length || metricN || 0, linked: os.length > 0, multiplier: gmv?.value ?? null, gmOrgs: gmv?.orgs ?? null, legacy: c.legacy,
      grants: sum(gs.map(x => x.amount)), grantN: gs.length, closed: os.filter(o => /closed/i.test(o.bookStatus || "")).length,
      names: os.map(o => o.name).sort((a, b) => a.localeCompare(b)) }; })
    .filter(c => c.orgs || (progOnly && c.start));   /* the register's order: programme, then start date */
  /* who the organisations serve (from book text only) */
  const groups = GROUPS.map(g => ({ id: g.id, label: g.label, n: orgs.filter(o => o.groups.some(x => x.id === g.id)).length })).filter(g => g.n).sort((a, b) => b.n - a.n);
  const groupsKnown = orgs.filter(o => o.groups.length).length;

  return {
    header: { importedAt: D.importedAt, fileName: D.fileName, total: D.orgs.length }, filters: f, filtered,
    firstCheque, capital: { ...capital, usd: capital.total / fx.rate }, catalytic, fx, supported, status, founders: foundersOut, raised: { ...raised, usd: raised.total * 1e7 / fx.rate }, participants, employees, multiplier: gmOut, awards,
    groups: { list: groups, known: groupsKnown, tip: { definition: "Who alumni programmes serve, filled only where a cohort book or the Catalysts for Change book names the group; the words are kept as evidence on each profile. An organisation can serve several groups.", source: "Cohort books; Catalysts for Change book (profiles and July 2026 submissions)", period: "As written in the books", coverage: `${groupsKnown} of ${orgs.length} organisations named a group` } as Tip },
    cohortTable,
    journey, maps, sectors, sectorsMeta, donors: topDonors.slice(0, 6).map(([d, v]) => ({ donor: d, value: v })), topDonorShare: T && topDonors[0] ? topDonors[0][1] / T : null, topDonor: topDonors[0]?.[0] || null,
    cohorts: { incubator: incCohorts, accelerator: accCohorts, average: gm.value },
    options: options(D)
  };
}

/* the organisations behind any number */
export function drill(D: Data, f: Filters, kind: string, key: string) {
  let orgs = scope(D, f); let title = "Organisations";
  const g = (o: Org) => grantsIn(D, f, [o]);
  let also: Org[] = [];
  if (kind === "sector") { orgs = scope(D, { ...f, sector: key }); title = SECTOR_NAME[key] || key; also = scope(D, { ...f, sector: undefined }).filter(o => o.sector !== key && o.alsoSectors.includes(key)); }
  else if (kind === "state") { orgs = scope(D, { ...f, state: key }); title = `Working in ${STATE_NAMES[key] || key}`; }
  else if (kind === "statesector") { const [st, sec] = key.split("|"); orgs = scope(D, { ...f, state: st, sector: sec }); title = `${SECTOR_NAME[sec] || sec} · working in ${STATE_NAMES[st] || st}`; }
  else if (kind === "hq") { orgs = orgs.filter(o => o.hqState === key); title = `Headquartered in ${STATE_NAMES[key] || key}`; }
  else if (kind === "programme") { orgs = orgs.filter(o => o.programmes.includes(key)); title = D.programmes.find(p => p.id === key)?.name || key; }
  else if (kind === "stage") { const [p, s] = key.split("|"); orgs = orgs.filter(o => g(o).some(x => x.programme === p && (s === "Grant" || x.stage === s))); title = `Funded at ${p === "incubator" ? "the Incubator" : (p === "pragati" ? "Pragati " : "Accelerator ") + s}`; }
  else if (kind === "status") { orgs = orgs.filter(o => { const b = o.bookStatus || ""; return key === "closed" ? /closed/i.test(b) : key === "nodata" ? /did not/i.test(b) : /submitted/i.test(b) && !/did not/i.test(b); }); title = ({ closed: "Shut down", nodata: "Operating, no 2026 data", reported: "Operating, reported in 2026" } as any)[key] || key; }
  else if (kind === "donor") { orgs = orgs.filter(o => g(o).some(x => (x.donor || "Not specified") === key)); title = `Funded by ${key}`; }
  else if (kind === "stream") { orgs = orgs.filter(o => g(o).some(x => x.stream === key)); title = key; }
  else if (kind === "award") { orgs = orgs.filter(o => all(o, "award").some(a => a.label === key)); title = key; }
  else if (kind === "pan") { orgs = orgs.filter(o => o.panIndia); title = "Working across India"; }
  else if (kind === "cohort") { const [p, code] = key.split("|"); const cc0 = D.cohorts.find(x => x.programme === p && x.code === code); orgs = cc0 ? cohortOrgs(D, cc0, orgs) : []; const c = D.cohorts.find(x => x.programme === p && x.code === code); const nm = c ? cohortName(c) : null;
    title = `${nm || D.programmes.find(x => x.id === p)?.name || p} · ${code}${c?.start ? ` · ${monthLabel(c.start)}${c.end ? ` – ${monthLabel(c.end)}` : " – ongoing"}` : ""}`; }
  else if (kind === "group") { orgs = orgs.filter(o => o.groups.some(g => g.id === key)); title = `Serving ${GROUP_LABEL[key] || key}`; }
  else if (kind === "seealso") { orgs = scope(D, { ...f, sector: undefined }).filter(o => o.alsoSectors.includes(key)); title = `Also working in ${SECTOR_NAME[key] || key} (see also)`; }
  else if (kind === "funded") { orgs = orgs.filter(o => g(o).length); title = "Organisations funded"; }
  else if (kind === "reach") { const B = [[0, 1e4, "under 10K"], [1e4, 1e5, "10K–1 lakh"], [1e5, 1e6, "1–10 lakh"], [1e6, 1e7, "10 lakh–1 crore"], [1e7, Infinity, "1 crore+"]] as const; const [a, b, l] = B[Number(key)] || B[0];
    orgs = orgs.filter(o => { const p = val(o, "participants_ltd"); if (p == null) return false; const q = p + sum(all(o, "participants_adjustment").map(r => r.num)); return q > 0 && q >= a && q < b; }); title = `Reach of ${l}`; }
  /* organisations outside the register (named in a source but not one of the 153), so lists match their tiles */
  const outside: string[] = [];
  if (!anyFilter(f) && kind === "status") for (const s of D.subjects.values()) { const b = first(s, "book_status")?.text || ""; if (key === "closed" ? /closed/i.test(b) : key === "nodata" ? /did not/i.test(b) : /submitted/i.test(b) && !/did not/i.test(b)) outside.push(s.name); }
  return { title, orgs, outside, also };
}
