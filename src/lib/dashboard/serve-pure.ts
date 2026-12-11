/* What Other Nudge users and the^delta users may see: portfolio totals and names, no organisation-level figures, no contacts. */
export function viewerOverview(r: any) {
  r.awards.top = r.awards.top.map((a: any) => ({ ...a, people: a.people.map((p: any) => ({ founder: null, org: p.org, year: p.year })) }));
  return r;
}
export function viewerImpact(r: any) {
  r.reach = r.reach.map((x: any) => ({ ...x, value: null, measures: [] }));
  r.income.top = []; r.publicFunds.list = []; if (r.growth) r.growth.pairs = r.growth.pairs.map((p: any) => ({ ...p, from: null, to: null }));
  if (r.sector) r.sector.orgList = r.sector.orgList.map((o: any) => ({ ...o, value: null }));
  return r;
}
export function viewerRows(rows: any[]) { return rows.map(o => ({ ...o, raised: null, raisedPeriod: null, funders: [] })); }
export function viewerProfile(p: any) {
  return { id: p.id, code: p.code, name: p.name, legal: p.legal, aliases: p.aliases, sector: p.sector, sectorName: p.sectorName, status: p.status, statusReview: [], womenLed: p.womenLed, page: p.page,
    yearFounded: p.yearFounded, yearIncorporated: p.yearIncorporated, hq: p.hq, hqState: p.hqState, states: p.states, pan: p.pan, website: p.website, orgLinkedin: p.orgLinkedin,
    about: p.about, groups: p.groups, provisional: p.provisional, also: p.also, issues: [], fixes: [], checking: {}, founders: { cards: p.founders.cards.map((c: any) => ({ ...c, awards: c.awards })), total: null, women: null, trans: null, emails: [], phones: [], contactSource: null },
    headline: {}, incomeEnabled: null, incomePeople: null, publicFunds: null, stages: [], grants: [], funding: [], team: [], impact: { periods: [], rows: [] }, readiness: [], awards: p.awards, compare: [], completeness: p.completeness, sources: [] };
}
