/* Loads a register into the database WITHOUT ever overwriting history.
   - Same value again → nothing changes.
   - New value for a new period → added.
   - Different value for the same organisation, measure, period and source → stored as a conflict for an Admin to decide.
   - Identity details (description, website, contacts …) → the newest is shown; earlier values are kept as "replaced".
   - Every import is logged; undoImport removes only what that import added. */
import { createHash } from "node:crypto";
import type { Db, Q } from "./db-types";
import { Register, THEMATIC_ID } from "./parse";
import type { Reading, Alias } from "./extract";

const h = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);
const n = (v: number | null | undefined) => (v == null ? "" : String(Math.round(v * 1e6) / 1e6));
export interface LoadSummary { importId: string; organisations: { added: number; existing: number }; readings: Counts; grants: Counts; memberships: { added: number; unchanged: number }; aliases: { added: number } }
interface Counts { added: number; unchanged: number; conflicts: number; replaced: number }

export async function loadRegister(db: Db, reg: Register, extra: { readings: Reading[]; aliases: Alias[] }, info: { fileName: string; userId: string | null }): Promise<LoadSummary> {
  if (!reg.ok) throw new Error("This workbook failed its checks, so nothing was imported.");
  return db.tx(async q => {
    const J = (v: unknown) => JSON.stringify(v);
    const [imp] = await q.query<{ id: string }>(`insert into register_import (file_name, imported_by, checks) values ($1, $2::uuid, $3::jsonb) returning id::text`, [info.fileName, info.userId, J(reg.checks)]);
    const importId = imp.id;

    /* organisations: create any new canonical IDs; existing organisations are never deleted */
    const before = await q.query<{ org_code: string }>(`select org_code from organisation where org_code is not null`);
    const known = new Set(before.map(r => r.org_code));
    const fresh = reg.orgs.filter(o => !known.has(o.code));
    if (fresh.length) await q.query(`insert into organisation (org_code, display_name, primary_sector) select x.code, x.name, x.sector from jsonb_to_recordset($1::jsonb) as x(code text, name text, sector text)`,
      [J(fresh.map(o => ({ code: o.code, name: o.name, sector: THEMATIC_ID[o.thematic] })))]);
    const ids = new Map((await q.query<{ org_code: string; id: string }>(`select org_code, id::text from organisation where org_code is not null`)).map(r => [r.org_code, r.id]));

    /* cohorts are reference data (schedule dates can be corrected) */
    await q.query(`insert into cohort (programme_id, code, start_date, end_date, schedule_label, is_legacy_code, sort_key)
      select x.programme, x.code, x.start::date, x.end_d::date, x.sched, x.legacy, x.sort from jsonb_to_recordset($1::jsonb) as x(programme text, code text, start text, end_d text, sched text, legacy boolean, sort int)
      on conflict (programme_id, code) do update set start_date = coalesce(excluded.start_date, cohort.start_date), end_date = coalesce(excluded.end_date, cohort.end_date), schedule_label = coalesce(excluded.schedule_label, cohort.schedule_label), is_legacy_code = excluded.is_legacy_code, sort_key = excluded.sort_key`,
      [J(reg.cohorts.map(c => ({ programme: c.programme, code: c.code, start: c.start, end_d: c.end, sched: c.scheduleLabel, legacy: c.legacy, sort: c.sort })))]);
    const cohortId = new Map((await q.query<{ programme_id: string; code: string; id: string }>(`select programme_id, code, id::text from cohort`)).map(r => [`${r.programme_id}|${r.code}`, r.id]));

    /* aliases */
    const al = extra.aliases.filter(a => ids.has(a.org));
    const aliasRes = await q.query<{ n: number }>(`with ins as (insert into org_alias (org_id, alias, source, import_id)
      select x.org::uuid, x.alias, x.source, $2::uuid from jsonb_to_recordset($1::jsonb) as x(org text, alias text, source text) on conflict do nothing returning 1) select count(*)::int as n from ins`,
      [J(al.map(a => ({ org: ids.get(a.org), alias: a.alias, source: a.source }))), importId]);

    /* programme membership */
    const memRes = await q.query<{ n: number }>(`with ins as (insert into programme_membership (org_id, programme_id, cohort_id, track, source_labels, sources, import_id)
      select x.org::uuid, x.programme, x.cohort::uuid, x.track, x.labels, x.sources, $2::uuid from jsonb_to_recordset($1::jsonb) as x(org text, programme text, cohort text, track text, labels text[], sources text[])
      on conflict do nothing returning 1) select count(*)::int as n from ins`,
      [J(reg.memberships.filter(m => ids.has(m.orgCode)).map(m => ({ org: ids.get(m.orgCode), programme: m.programme, cohort: m.cohort ? cohortId.get(`${m.programme}|${m.cohort}`) ?? null : null, track: m.track, labels: m.sourceLabels, sources: m.sources }))), importId]);

    /* grants */
    const grants = reg.txns.map(t => {
      const slot = h(["grant", t.orgCode || t.sourceLabel, t.stream, t.grantType || "", t.cohortLabel || "", t.grantPeriod || "", t.donor || ""].join("|"));
      return { slot, fp: h(slot + "|" + n(t.disbursed) + "|" + n(t.approved)), t };
    });
    const grantCounts = await addWithHistory(q, "funding_transaction", grants.map(g => ({ slot: g.slot, fp: g.fp, attr: false, row: {
      org_id: g.t.orgCode ? ids.get(g.t.orgCode) ?? null : null, source_org_label: g.t.sourceLabel, stream: g.t.stream, stream_kind: g.t.streamKind, programme_id: g.t.programme, stage: g.t.grantType,
      cohort_label: g.t.cohortLabel, cohort_id: g.t.programme && g.t.cohort ? cohortId.get(`${g.t.programme}|${g.t.cohort}`) ?? null : null, grant_period: g.t.grantPeriod, donor: g.t.donor, funding_entity: g.t.entity,
      approved_inr: g.t.approved, disbursed_inr: g.t.disbursed, match_status: g.t.matchStatus, source_sheet: g.t.sourceSheet, source_row: g.t.sourceRow, source_notes: g.t.notes } })), importId);

    /* readings */
    const rs = extra.readings.filter(r => !r.org || ids.has(r.org)).map(r => {
      const who = r.org || `subject:${r.subject}`;
      const attr = r.kind === "attr";
      const slot = h(["r", who, r.measure, r.label || "", attr ? "" : r.period || "", r.source, r.key || ""].join("|"));
      const fp = h(slot + "|" + n(r.num) + "|" + (r.text || "") + (attr ? "" : "|" + (r.asOf || "")));
      return { slot, fp, attr, review: r.kind === "review", row: { org_id: r.org ? ids.get(r.org) : null, subject: r.org ? null : r.subject || "portfolio", measure: r.measure, label: r.label ?? null, value_num: r.num ?? null, value_text: r.text ?? null,
        unit: r.unit ?? null, period: r.period ?? null, as_of: r.asOf ?? null, source: r.source, extra: r.extra || {} } };
    });
    const readingCounts = await addWithHistory(q, "reading", rs, importId);

    await refreshIdentity(q);
    const summary: LoadSummary = { importId, organisations: { added: fresh.length, existing: known.size }, readings: readingCounts, grants: grantCounts,
      memberships: { added: memRes[0].n, unchanged: reg.memberships.length - memRes[0].n }, aliases: { added: aliasRes[0].n } };
    await q.query(`update register_import set summary = $2::jsonb where id = $1::uuid`, [importId, J(summary)]);
    return summary;
  });
}

/* the core rule: add, never overwrite */
async function addWithHistory(q: Q, table: "reading" | "funding_transaction", items: { slot: string; fp: string; attr: boolean; review?: boolean; row: Record<string, unknown> }[], importId: string): Promise<Counts> {
  const counts: Counts = { added: 0, unchanged: 0, conflicts: 0, replaced: 0 };
  const existing = await q.query<{ id: string; slot_key: string; fingerprint: string; status: string }>(`select id::text, slot_key, fingerprint, status from ${table}`);
  const byFp = new Set(existing.map(e => e.fingerprint));
  const activeBySlot = new Map(existing.filter(e => e.status === "active").map(e => [e.slot_key, e.id]));
  const toInsert: Record<string, unknown>[] = []; const toReplace: { oldId: string; fp: string }[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    if (byFp.has(it.fp) || seen.has(it.fp)) { counts.unchanged++; continue; }
    seen.add(it.fp);
    const current = activeBySlot.get(it.slot);
    let status = "active";
    if (current) {
      if (it.attr) { toReplace.push({ oldId: current, fp: it.fp }); counts.replaced++; }
      else { status = "conflict"; counts.conflicts++; }
    } else if (seen.has("slot:" + it.slot) && !it.attr) { status = "conflict"; counts.conflicts++; }
    else if (it.review) { status = "conflict"; counts.conflicts++; }   /* an audit finding waits for an Admin; nothing changes until then */
    if (status === "active") { counts.added++; seen.add("slot:" + it.slot); }
    toInsert.push({ ...it.row, slot_key: it.slot, fingerprint: it.fp, status, import_id: importId, as_of: it.attr ? new Date().toISOString().slice(0, 10) : (it.row as any).as_of ?? null });
  }
  for (let i = 0; i < toInsert.length; i += 500) {
    const chunk = toInsert.slice(i, i + 500);
    if (table === "reading") await q.query(`insert into reading (org_id, subject, measure, label, value_num, value_text, unit, period, as_of, source, extra, slot_key, fingerprint, status, import_id)
      select x.org_id::uuid, x.subject, x.measure, x.label, x.value_num, x.value_text, x.unit, x.period, x.as_of::date, x.source, coalesce(x.extra, '{}'::jsonb), x.slot_key, x.fingerprint, x.status, x.import_id::uuid
      from jsonb_to_recordset($1::jsonb) as x(org_id text, subject text, measure text, label text, value_num numeric, value_text text, unit text, period text, as_of text, source text, extra jsonb, slot_key text, fingerprint text, status text, import_id text)`, [JSON.stringify(chunk)]);
    else await q.query(`insert into funding_transaction (org_id, source_org_label, stream, stream_kind, programme_id, stage, cohort_label, cohort_id, grant_period, donor, funding_entity, approved_inr, disbursed_inr, match_status, source_sheet, source_row, source_notes, slot_key, fingerprint, status, import_id)
      select x.org_id::uuid, x.source_org_label, x.stream, x.stream_kind, x.programme_id, x.stage, x.cohort_label, x.cohort_id::uuid, x.grant_period, x.donor, x.funding_entity, x.approved_inr, x.disbursed_inr, x.match_status, x.source_sheet, x.source_row, x.source_notes, x.slot_key, x.fingerprint, x.status, x.import_id::uuid
      from jsonb_to_recordset($1::jsonb) as x(org_id text, source_org_label text, stream text, stream_kind text, programme_id text, stage text, cohort_label text, cohort_id text, grant_period text, donor text, funding_entity text, approved_inr numeric, disbursed_inr numeric, match_status text, source_sheet text, source_row int, source_notes text, slot_key text, fingerprint text, status text, import_id text)`, [JSON.stringify(chunk)]);
  }
  for (const r of toReplace) await q.query(`update ${table} set status = 'replaced', replaced_by = (select id from ${table} where fingerprint = $2) where id = $1::uuid`, [r.oldId, r.fp]);
  return counts;
}

/* the organisation row shows the newest identity values (history stays in reading) */
export async function refreshIdentity(q: Q) {
  await q.query(`
    with a0 as (select org_id, measure, value_text, row_number() over (partition by org_id, measure order by (source like 'Confirmed by the%') desc, recorded_at desc) as k
                from reading where status = 'active' and measure like 'attr:%' and org_id is not null),
         a as (select org_id, measure, nullif(value_text, '__not_recorded__') as value_text from a0 where k = 1)
    update organisation o set
      legal_name = case when exists (select 1 from a where a.org_id = o.id and measure = 'attr:legal_name') then (select value_text from a where a.org_id = o.id and measure = 'attr:legal_name' limit 1) else o.legal_name end,
      website = case when exists (select 1 from a where a.org_id = o.id and measure = 'attr:website') then (select value_text from a where a.org_id = o.id and measure = 'attr:website' limit 1) else o.website end,
      description = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:description_2026' and value_text is not null limit 1), (select value_text from a where a.org_id = o.id and measure = 'attr:description' limit 1), o.description),
      mission = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:mission' limit 1), o.mission),
      founders = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:founders' limit 1), o.founders),
      founder_gender = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:founder_gender' limit 1), o.founder_gender),
      year_founded = case when exists (select 1 from a where a.org_id = o.id and measure = 'attr:year_founded') then (select value_text from a where a.org_id = o.id and measure = 'attr:year_founded' limit 1) else o.year_founded end,
      year_incorporated = case when exists (select 1 from a where a.org_id = o.id and measure = 'attr:year_incorporated') then (select value_text from a where a.org_id = o.id and measure = 'attr:year_incorporated' limit 1) else o.year_incorporated end,
      headquarters_text = case when exists (select 1 from a where a.org_id = o.id and measure = 'attr:headquarters') then (select value_text from a where a.org_id = o.id and measure = 'attr:headquarters' limit 1) else o.headquarters_text end,
      operating_text = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:operating_text' limit 1), o.operating_text),
      catalysts_page = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:catalysts_page' limit 1), o.catalysts_page),
      thematic_provenance = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:sector_provenance' limit 1), o.thematic_provenance),
      contact_email = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:emails' limit 1), o.contact_email),
      contact_phone = coalesce((select value_text from a where a.org_id = o.id and measure = 'attr:phones' limit 1), o.contact_phone),
      updated_at = now()
    where o.org_code is not null`);
}

/* undo: remove only what one import added; values it had replaced become current again */
export async function undoImport(db: Db, importId: string, userId: string | null) {
  return db.tx(async q => {
    const [imp] = await q.query<{ undone_at: string | null }>(`select undone_at::text from register_import where id = $1::uuid`, [importId]);
    if (!imp) throw new Error("Import not found.");
    if (imp.undone_at) throw new Error("This import has already been undone.");
    for (const t of ["reading", "funding_transaction"]) {
      await q.query(`update ${t} set status = 'active', replaced_by = null where replaced_by in (select id from ${t} where import_id = $1::uuid)`, [importId]);
      await q.query(`delete from ${t} where import_id = $1::uuid`, [importId]);
    }
    await q.query(`delete from programme_membership where import_id = $1::uuid`, [importId]);
    await q.query(`delete from org_alias where import_id = $1::uuid`, [importId]);
    await q.query(`update register_import set undone_at = now(), undone_by = $2::uuid where id = $1::uuid`, [importId, userId]);
    await refreshIdentity(q);
    return { ok: true };
  });
}

/* conflicts: an Admin keeps the current value or uses the new one; nothing is deleted */
export async function listConflicts(q: Q) {
  return q.query<any>(`
    select 'reading' as kind, c.id::text, coalesce(o.display_name, c.subject) as organisation, c.measure, c.label, c.period, c.source, c.value_num::float8 as new_num, c.value_text as new_text,
           a.value_num::float8 as current_num, coalesce(a.value_text, c.extra->>'current') as current_text, i.file_name, i.imported_at::text, c.extra->>'proof' as proof, c.extra->>'note' as note, c.extra->>'type' as finding
    from reading c left join reading a on a.slot_key = c.slot_key and a.status = 'active' left join organisation o on o.id = c.org_id left join register_import i on i.id = c.import_id
    where c.status = 'conflict'
    union all
    select 'grant', c.id::text, coalesce(o.display_name, c.source_org_label), c.stream, c.stage, c.grant_period, c.donor, c.disbursed_inr::float8, null, a.disbursed_inr::float8, null, i.file_name, i.imported_at::text, null, null, null
    from funding_transaction c left join funding_transaction a on a.slot_key = c.slot_key and a.status = 'active' left join organisation o on o.id = c.org_id left join register_import i on i.id = c.import_id
    where c.status = 'conflict' order by 2`);
}
export async function resolveConflict(db: Db, kind: "reading" | "grant", id: string, choice: "use_new" | "keep_current", userId: string | null) {
  const t = kind === "grant" ? "funding_transaction" : "reading";
  return db.tx(async q => {
    const [c] = await q.query<{ slot_key: string; status: string }>(`select slot_key, status from ${t} where id = $1::uuid`, [id]);
    if (!c || c.status !== "conflict") throw new Error("That conflict has already been decided.");
    if (choice === "use_new") {
      await q.query(`update ${t} set status = 'replaced', replaced_by = $1::uuid, decided_by = $2::uuid, decided_at = now() where slot_key = $3 and status = 'active'`, [id, userId, c.slot_key]);
      await q.query(`update ${t} set status = 'active', decided_by = $2::uuid, decided_at = now() where id = $1::uuid`, [id, userId]);
    } else await q.query(`update ${t} set status = 'rejected', decided_by = $2::uuid, decided_at = now() where id = $1::uuid`, [id, userId]);
    return { ok: true };
  });
}
