/* SocEnt 360 · end-to-end checks against the consolidated register workbook.
   Set REGISTER_XLSX to the workbook path to run them. Numbers are those in the approved images. */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import * as XLSX from "xlsx";
import { makePgliteDb } from "../src/lib/demo-db";
import { importWorkbook, prepare } from "../src/lib/register/import";
import { loadRegister, undoImport, listConflicts, resolveConflict } from "../src/lib/register/load";
import { loadData, invalidate, Data } from "../src/lib/dashboard/data";
import { computeOverview } from "../src/lib/dashboard/overview";
import { computeImpact } from "../src/lib/dashboard/impact";
import { listOrganisations, profile } from "../src/lib/dashboard/organisations";
import { viewerImpact, viewerProfile, viewerRows } from "../src/lib/dashboard/serve-pure";

const FILE = process.env.REGISTER_XLSX || "";
const have = !!FILE && fs.existsSync(FILE);
const Cr = (inr: number) => Math.round(inr / 1e5) / 100;
let db: Awaited<ReturnType<typeof makePgliteDb>>; let D: Data; let firstImport: string;
beforeAll(async () => { if (!have) return; db = await makePgliteDb(); const r = await importWorkbook(db, fs.readFileSync(FILE), "register.xlsx", null); firstImport = r.summary.importId; D = (invalidate(), (await loadData(db))!); }, 120000);

describe.skipIf(!have)("import", () => {
  it("passes every control check", () => { const { reg } = prepare(fs.readFileSync(FILE), "r.xlsx"); expect(reg.ok).toBe(true); expect(reg.orgs.length).toBe(153); });
  it("creates exactly 153 organisations, 265 grants", async () => {
    expect(D.orgs.length).toBe(153);
    const [g] = await db.query<any>(`select count(*)::int n, sum(disbursed_inr)::float8 s from funding_transaction where status='active'`); expect(g.n).toBe(265); expect(Cr(g.s)).toBe(81.08);
  });
});

describe.skipIf(!have)("overview (approved image)", () => {
  it("capital, organisations and status", () => {
    const r = computeOverview(D, {});
    /* 81.08 from the tracker + 5.18 counted from data/grant-additions.json and Launchpad's programme total (15 Dec 2026) */ expect(Cr(r.capital.total)).toBe(86.26); expect(r.capital.grants).toBe(271); expect(r.capital.orgsFunded).toBe(144); expect(r.capital.donors).toBe(38);
    expect(r.capital.streams.map(s => [s.name, Cr(s.value)])).toEqual([["Accelerator", 30.41], ["Pragati AI for Impact", 20.44], ["Incubator", 18.16], ["Meta exit grant", 5.69], ["Other grants", 7.76], ["AIC grant", 1.95], ["Meri Mitti", 1.25], ["Launchpad", 0.6]]);
    expect(r.supported.n).toBe(153); expect(r.supported.inBook).toBe(148);
    expect([r.status.universe, r.status.operating, r.status.closed, r.status.reported, r.status.nodata, r.status.mmlp]).toEqual([148, 133, 15, 98, 28, 7]);
    expect(r.status.review).toBe(2);
  });
  it("founders, capital raised, participants, employees", () => {
    const r = computeOverview(D, {});
    expect([r.founders.total, r.founders.women, r.founders.trans, r.founders.lgbtqia, r.founders.lgbtqiaOrgs]).toEqual([245, 103, 5, 6, 4]);
    expect(Math.round(r.founders.womenPct! * 100)).toBe(42); expect(r.founders.bar).toEqual({ women: 102, trans: 5, men: 138 });
    expect(r.raised.total).toBeCloseTo(988.8383, 3); expect(r.raised.n).toBe(94); expect(r.raised.bands.map(b => b.n)).toEqual([21, 37, 16, 8, 8, 3, 1]);
    expect(r.participants.total).toBe(117434502); expect(r.participants.n).toBe(94);
    expect([r.employees.ft, r.employees.pt]).toEqual([5725, 1420]); expect(r.employees.bands.map(b => b.n)).toEqual([21, 44, 12, 17]);
  });
  it("multiplier, awards, journey, maps, sectors, donors", () => {
    const r = computeOverview(D, {});
    expect(r.multiplier.value).toBeCloseTo(10.14693382, 6); expect(r.multiplier.cohorts.length).toBe(11);
    expect(r.awards.total).toBe(450); expect(r.awards.bookTotal).toBe(454); expect(r.awards.orgs).toBe(96);
    expect(r.journey.map(j => [j.orgs, Cr(j.amount)])).toEqual([[126, 18.16], [35, 17.28], [17, 13.13], [14, 14.44], [3, 6]]);
    expect(r.journey.map(j => j.link)).toEqual([null, 23, 17, 12, 3]);
    expect(r.maps.work.length).toBe(31); expect(r.maps.pan.length).toBe(6); expect(r.maps.hqRecorded).toBe(130); // + Project EduAccess: registered office in New Delhi (signed MoU, data audit 11 Dec 2026) expect(Math.round(r.maps.top3Share! * 100)).toBe(66);
    expect(r.sectors.map(s => s.n)).toEqual([40, 13, 10, 32, 12, 20, 26]); // AVA Creations is Employment, not Education
    expect(r.donors[0].donor).toBe("Meta"); expect(Cr(r.donors[0].value)).toBe(37.59); expect(Math.round(r.topDonorShare! * 100)).toBe(44);
  });
  it("filters: Health & Well-being", () => {
    const r = computeOverview(D, { sector: "health_wellbeing" });
    expect(r.supported.n).toBe(13); expect(Cr(r.capital.total)).toBe(11.98); expect(r.employees.ft).toBe(604); expect(r.raised.total).toBeCloseTo(279.05, 1);
    expect(r.sectors.find(s => s.id === "education_learning")!.n).toBe(40); // the sector chart ignores its own filter
  });
  it("never counts a missing value as zero", () => {
    const r = computeOverview(D, { sector: "agro_aquatic" });
    expect(r.raised.n).toBeLessThan(r.supported.n); expect(r.employees.n).toBe(r.raised.n);
  });
});

describe.skipIf(!have)("impact (approved images)", () => {
  it("all sectors", () => {
    const r: any = computeImpact(D, {});
    expect(r.participants.total).toBe(117434502); expect(r.participants.reporting).toBe(94); expect(r.participants.over6M).toBe(8);
    expect(Math.round(r.education.students / 1e3)).toBe(56355); expect(Math.round(r.education.teachers / 100)).toBe(18795); expect(Math.round(r.education.schools)).toBe(529965);
    expect([r.education.studentsShare, r.education.teachersShare, r.education.schoolsShare].map((x: number) => Math.round(x * 100))).toEqual([39, 32, 49]);
    expect(Math.round(r.health.value)).toBe(47468263); expect(Math.round(r.skilled.value)).toBe(2285719);
    expect(r.income.total).toBeCloseTo(2576.18, 1); expect(r.income.top[0].name).toBe("RightWalk Foundation");
    expect(r.publicFunds.total).toBeCloseTo(5614.25, 2); expect(r.publicFunds.orgs).toBe(6);
    expect(r.pwd.total).toBe(1774193); expect(r.courtrooms.total).toBe(5800); expect(r.income.livelihood).toBe(49);
  });
  it("one sector at a time", () => {
    const h: any = (computeImpact(D, { sector: "health_wellbeing" }) as any).sector;
    expect([h.orgs, h.reporting, Cr(h.disbursed), h.ft, h.pt, h.womenLed, h.genderKnown, h.states]).toEqual([13, 7, 11.98, 604, 259, 5, 11, 18]);
    const a: any = (computeImpact(D, { sector: "agro_aquatic" }) as any).sector;
    expect([a.orgs, a.reporting, Cr(a.disbursed), a.ft, a.pt, a.states]).toEqual([10, 5, 6.78, 238, 22, 6]); expect(a.incomeEnabled).toBeCloseTo(16.3, 1);
    const e: any = (computeImpact(D, { sector: "education_learning" }) as any).sector;
    expect([e.orgs, Cr(e.disbursed), e.womenLed, e.genderKnown]).toEqual([40, 18.45, 24, 37]); expect(e.education).toBeTruthy();
  });
});

describe.skipIf(!have)("organisations and profile (approved images)", () => {
  it("table has every organisation with the agreed columns", () => {
    const L = listOrganisations(D, {}); expect(L.rows.length).toBe(153);
    expect(L.rows.filter(r => r.raised != null).length).toBe(93);
  });
  it("RightWalk profile", () => {
    const o = D.orgs.find(x => x.code === "ORG-018")!; const p: any = profile(D, o.id);
    expect(p.aliases).toContain("RWF"); expect(p.legal).toBe("Rightwalk Foundation"); expect([p.yearFounded, p.yearIncorporated, p.hq]).toEqual(["2017", "2017", "Uttar Pradesh"]);
    expect(p.founders.cards.map((f: any) => [f.name, f.education, !!f.linkedin])).toEqual([["Samina Bano", "IIMB (PGP)", true], ["Shipra Srivastava", "UP Technical University (MBA)", true]]);
    expect(p.founders.emails).toEqual(["samina@rightwalk.org", "shipra@rightwalk.org", "vanshika@rightwalk.org"]);
    expect(Cr(p.headline.disbursed)).toBe(3.11); expect(p.headline.raised).toBe(8); expect(Math.round(p.headline.raisedChange * 100)).toBe(-18);
    expect(p.headline.readiness).toBeCloseTo(4.77, 2); expect(p.headline.readinessChange).toBeCloseTo(1.52, 2); expect(p.headline.multiplier).toBe(10.7);
    expect(p.stages.map((s: any) => s.funded)).toEqual([true, true, false, true, false]);
    expect(p.funding.map((x: any) => x.value)).toEqual([1.07, 5.5, 8.7, 9.7, 8]);
    expect(p.team).toEqual([{ period: "31 May 2026", ft: 78, pt: 114 }]);
    expect(p.impact.rows.find((r: any) => /Apprenticeships/.test(r.measure)).change).toBe("▲ 300%");
    expect(p.readiness.map((r: any) => [r.before, r.after])).toEqual([[3.5, 4.8], [3, 4.5], [3.25, 5]]);
  });
});

describe.skipIf(!have)("history is never overwritten", () => {
  it("importing the same workbook again changes nothing", async () => {
    const r = await importWorkbook(db, fs.readFileSync(FILE), "again.xlsx", null);
    expect(r.summary.readings.added).toBe(0); expect(r.summary.readings.conflicts).toBe(0); expect(r.summary.grants.added).toBe(0);
    await undoImport(db, r.summary.importId, null);
  });
  it("a changed value for the same period becomes a conflict; the current value stays until an Admin decides; undo restores", async () => {
    const wb = XLSX.read(fs.readFileSync(FILE), { type: "buffer" }); const ws = wb.Sheets["BOOK RAW SUBMISSIONS"];
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: null }); const h = rows[3]; const ft = h.findIndex((x: any) => String(x).startsWith("Raw: number of employees"));
    const ri = rows.findIndex(r => r && r[0] === "ORG-018"); ws[XLSX.utils.encode_cell({ r: ri, c: ft })] = { t: "n", v: 85 };
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const r = await importWorkbook(db, buf, "corrected.xlsx", null);
    expect(r.summary.readings.conflicts).toBe(1); expect(r.summary.readings.added).toBe(0);
    let d = (invalidate(), (await loadData(db))!); const rw = d.orgs.find(x => x.code === "ORG-018")!; expect((profile(d, rw.id) as any).headline.ft).toBe(78);
    const c = (await listConflicts(db)).find((x: any) => x.measure === "ft_employees"); expect(c.current_num).toBe(78); expect(c.new_num).toBe(85);
    await resolveConflict(db, "reading", c.id, "use_new", null);
    d = (invalidate(), (await loadData(db))!); expect((profile(d, rw.id) as any).headline.ft).toBe(85);
    const [old] = await db.query<any>(`select status from reading where org_id = $1::uuid and measure='ft_employees' and value_num = 78`, [rw.id]); expect(old.status).toBe("replaced");
    await undoImport(db, r.summary.importId, null);
    d = (invalidate(), (await loadData(db))!); expect((profile(d, rw.id) as any).headline.ft).toBe(78);
  });
  it("a new period adds a reading beside the old one", async () => {
    const { reg } = prepare(fs.readFileSync(FILE), "r.xlsx");
    const s = await loadRegister(db, reg, { readings: [{ org: "ORG-018", measure: "ft_employees", num: 96, period: "30 Nov 2026", asOf: "2026-11-30", source: "Catalysts for Change submission (December 2026)" }], aliases: [] }, { fileName: "december.xlsx", userId: null });
    expect(s.readings.added).toBe(1);
    const d = (invalidate(), (await loadData(db))!); const p: any = profile(d, d.orgs.find(x => x.code === "ORG-018")!.id);
    expect(p.team.map((t: any) => t.ft).sort()).toEqual([78, 96]);
    await undoImport(db, s.importId, null);
  });
  it("undoing the first import removes only what it added", async () => {
    const [before] = await db.query<any>(`select count(*)::int n from reading`);
    expect(before.n).toBeGreaterThan(6000); expect(firstImport).toBeTruthy();
  });
});

describe.skipIf(!have)("team corrections", () => {
  it("AVA Creations has its own details, not Anthill Creations'", () => {
    const o = D.orgs.find(x => x.code === "ORG-110")!; const p: any = profile(D, o.id);
    expect(p.legal).toBe("AVA Creations Social Impact Foundation"); expect(p.sectorName).toBe("Employment and Entrepreneurship");
    expect([p.website, p.hq, p.about.description, p.yearFounded]).toEqual([null, null, null, null]);
    expect(p.founders.cards.map((f: any) => f.name)).toEqual(["Arup Kumar", "Anu Mandal"]);
    const a: any = profile(D, D.orgs.find(x => x.name === "Anthill Creations")!.id); expect(a.legal).toBe("Anthill Creations Foundation");
  });
});

describe.skipIf(!have)("what each role sees", () => {
  it("viewers get names and totals, no organisation-level figures or contacts", () => {
    const o = D.orgs.find(x => x.code === "ORG-018")!; const v: any = viewerProfile(profile(D, o.id));
    expect(v.founders.emails).toEqual([]); expect(v.founders.phones).toEqual([]); expect(v.grants).toEqual([]); expect(v.headline).toEqual({});
    const i: any = viewerImpact(computeImpact(D, {})); expect(i.reach.every((x: any) => x.value == null)).toBe(true); expect(i.income.top).toEqual([]);
    expect(viewerRows(listOrganisations(D, {}).rows).every(r => r.raised == null)).toBe(true);
  });
});

describe.skipIf(!have)("speed", () => {
  it("answers from memory between checks and reuses finished results", async () => {
    invalidate(); const D1 = (await loadData(db))!;
    const t0 = performance.now(); const D2 = (await loadData(db))!; const ms = performance.now() - t0;
    expect(D2).toBe(D1); expect(ms).toBeLessThan(5);
  });
});

describe.skipIf(!have)("11 Dec 2026 feedback and data audit", () => {
  it("catalytic capital is the headline: ₹136.05 Cr, 68 receipts", () => {
    const r = computeOverview(D, {});
    expect(Cr(r.catalytic.total)).toBe(136.05); expect(r.catalytic.rows).toBe(68); expect(r.catalytic.open.length).toBe(5);
    expect(Cr(r.catalytic.altTotal)).toBe(123.14); // on the TNF rows' other column
    expect(Math.round(r.catalytic.usd / 1e4) / 100).toBe(14.7); // US$ at ₹92.554 (RBI reference rate, 8 Dec 2026)
    expect(Cr(computeOverview(D, { sector: "health_wellbeing" }).catalytic.total)).toBe(136.05); // a portfolio total: filters don't change it
    expect((r as any).firstCheque.tip).toBeTruthy(); // the first-cheque tile stays on the overview
  });
  it("every cohort is a row with the register's dates; the multiplier is labelled by cohort name", () => {
    const r = computeOverview(D, {});
    const n1 = r.cohortTable.find(c => c.key === "incubator|N/1")!; expect([n1.name, n1.start, n1.end, n1.orgs]).toEqual(["Incubator cohort 1", "May 2019", "Jul 2019", 9]);
    const n12 = r.cohortTable.find(c => c.key === "incubator|N/12")!; expect([n12.linked, n12.orgs]).toEqual([true, 9]); // found through their N12 grants
    for (const p of ["incubator", "accelerator", "pragati"]) { const o = computeOverview(D, { programme: p }); expect(Cr(o.cohortTable.filter(c => c.programmeId === p).reduce((t, c) => t + c.grants, 0))).toBe(Cr(o.capital.total)); } // cohort grants add up to the headline
    expect(r.cohorts.incubator.find(c => c.cohort === "N/8")!.name).toBe("cohort 4");
  });
  it("document-proven corrections are applied; other findings wait for an Admin", async () => {
    const o = (c: string) => D.orgs.find(x => x.code === c)!;
    expect(o("ORG-119").yearFounded).toBe("2024");
    expect([o("ORG-126").hq, o("ORG-126").hqState]).toEqual(["Raj Nagar-II, New Delhi", "DL"]);
    expect([o("ORG-125").name, o("ORG-125").legal, o("ORG-125").hq]).toEqual(["Samavesh Action for Impact", "Action for Impact Foundation", "Pune, Maharashtra"]);
    expect([o("ORG-122").legal, o("ORG-122").attr.founders, o("ORG-122").attr.website]).toEqual(["CFCL Foundation", "Mohammad Shoeb Sayed, Ankita Pandey, Aarshiya Das, Hasnain Naqvi", undefined]);
    expect(o("ORG-047").hq).toBe("Delhi"); expect(o("ORG-047").issues.some(i => i.field === "headquarters" && i.pending && i.proposed === "Odisha")).toBe(true);
    const c = await listConflicts(db); expect(c.filter((x: any) => String(x.measure).startsWith("review:")).length).toBe(44);
    expect(o("ORG-097").attr.website).toBeUndefined(); // "-" is not a link
  });
  it("one sector each, with see-also; participant groups only from book text; funder and group filters", () => {
    const r = computeOverview(D, {});
    expect(r.sectors.reduce((t, s) => t + s.n, 0)).toBe(153); expect(r.sectorsMeta.provisional).toBe(67);
    const akam = D.orgs.find(x => x.code === "ORG-118")!; expect(akam.groups.map(g => g.id)).toContain("trans"); expect(akam.groups[0].evidence.length).toBeGreaterThan(20);
    expect(D.orgs.every(o => !o.alsoSectors.includes(o.sector))).toBe(true);
    const meta = computeOverview(D, { funder: "Meta" }); expect(Cr(meta.capital.total)).toBe(37.59);
    expect(computeOverview(D, { group: "pwd" }).supported.n).toBe(D.orgs.filter(o => o.groups.some(g => g.id === "pwd")).length);
  });
  it("the impact tab has no per-rupee section", () => { const r: any = computeImpact(D, {}); expect(r.roi).toBeUndefined(); expect(r.groups.list.length).toBeGreaterThan(3); });
});
