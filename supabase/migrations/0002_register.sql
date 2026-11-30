-- =====================================================================
-- SocEnt 360 · 0002 · the register, with full history
--
-- Nothing is ever overwritten:
--   * Every value is a dated, sourced READING. Imports and alumni updates only ADD readings.
--   * Importing the same data again changes nothing (each reading has a content fingerprint).
--   * A different value for the same organisation, measure, period and source is stored as a CONFLICT
--     beside the current value; an Admin decides which counts. The other is kept, never deleted.
--   * Identity details (description, website, contacts …) keep every past value; the newest is shown.
--   * Every import is logged and can be undone; undoing removes only what that import added.
-- =====================================================================

alter table organisation add column if not exists org_code text unique;
alter table organisation add column if not exists thematic_provenance text;
alter table organisation add column if not exists catalysts_page text;
alter table organisation add column if not exists description text;
alter table organisation add column if not exists mission text;
alter table organisation add column if not exists founders text;
alter table organisation add column if not exists founder_gender text;
alter table organisation add column if not exists year_founded text;
alter table organisation add column if not exists year_incorporated text;
alter table organisation add column if not exists headquarters_text text;
alter table organisation add column if not exists operating_text text;
alter table organisation add column if not exists operating_pan_india boolean not null default false;
alter table organisation add column if not exists operating_international text[] not null default '{}';
alter table organisation add column if not exists contact_email text;
alter table organisation add column if not exists contact_phone text;
alter table organisation add column if not exists register_fields jsonb not null default '{}'::jsonb;

alter table cohort alter column start_date drop not null;
alter table cohort alter column end_date drop not null;
alter table cohort drop constraint if exists cohort_check;
alter table cohort drop constraint if exists cohort_dates_order;
alter table cohort add constraint cohort_dates_order check (start_date is null or end_date is null or end_date >= start_date);
alter table cohort add column if not exists schedule_label text;
alter table cohort add column if not exists sort_key int;
alter table cohort add column if not exists is_legacy_code boolean not null default false;

create table if not exists register_import (
  id           uuid primary key default gen_random_uuid(),
  file_name    text not null,
  imported_at  timestamptz not null default now(),
  imported_by  uuid references profile (id),
  summary      jsonb not null default '{}'::jsonb,
  checks       jsonb not null default '[]'::jsonb,
  undone_at    timestamptz,
  undone_by    uuid references profile (id)
);

create table if not exists org_alias (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references organisation (id) on delete cascade,
  alias      text not null,
  source     text not null,
  import_id  uuid references register_import (id) on delete set null
);
create unique index if not exists org_alias_uniq on org_alias (org_id, lower(alias));

create table if not exists programme_membership (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references organisation (id) on delete cascade,
  programme_id  text not null references programme (id),
  cohort_id     uuid references cohort (id),
  track         text,
  source_labels text[] not null default '{}',
  sources       text[] not null default '{}',
  import_id     uuid references register_import (id) on delete set null,
  recorded_at   timestamptz not null default now()
);
create unique index if not exists programme_membership_uniq on programme_membership (org_id, programme_id, coalesce(cohort_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists funding_transaction (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid references organisation (id) on delete set null,
  source_org_label text not null,
  stream           text not null,
  stream_kind      text not null check (stream_kind in ('programme', 'funding_stream')),
  programme_id     text references programme (id),
  stage            text,
  cohort_label     text,
  cohort_id        uuid references cohort (id),
  grant_period     text,
  donor            text,
  funding_entity   text,
  approved_inr     numeric(16,2),
  disbursed_inr    numeric(16,2) not null,
  match_status     text,
  source_sheet     text,
  source_row       int,
  source_notes     text,
  slot_key         text not null,
  fingerprint      text not null unique,
  status           text not null default 'active' check (status in ('active', 'conflict', 'replaced', 'rejected')),
  replaced_by      uuid references funding_transaction (id),
  decided_by       uuid references profile (id),
  decided_at       timestamptz,
  import_id        uuid references register_import (id) on delete set null,
  recorded_at      timestamptz not null default now()
);
create index if not exists funding_transaction_org_idx on funding_transaction (org_id, status);
create index if not exists funding_transaction_slot_idx on funding_transaction (slot_key);

create table if not exists reading (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid references organisation (id) on delete cascade,
  subject      text,
  measure      text not null,
  label        text,
  value_num    numeric,
  value_text   text,
  unit         text,
  period       text,
  as_of        date,
  source       text not null,
  extra        jsonb not null default '{}'::jsonb,
  slot_key     text not null,
  fingerprint  text not null,
  status       text not null default 'active' check (status in ('active', 'conflict', 'replaced', 'rejected')),
  replaced_by  uuid references reading (id),
  note         text,
  decided_by   uuid references profile (id),
  decided_at   timestamptz,
  import_id    uuid references register_import (id) on delete set null,
  recorded_at  timestamptz not null default now(),
  check (org_id is not null or subject is not null)
);
create unique index if not exists reading_fingerprint_uniq on reading (fingerprint);
create index if not exists reading_org_idx on reading (org_id, measure, status);
create index if not exists reading_slot_idx on reading (slot_key, status);
create index if not exists reading_measure_idx on reading (measure, status);

do $$
declare t text;
begin
  foreach t in array array['org_alias','register_import','programme_membership','funding_transaction','reading'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists staff_read on %I', t);
    execute format('create policy staff_read on %I for select to authenticated using (is_staff())', t);
    execute format('drop policy if exists admin_write on %I', t);
    execute format('create policy admin_write on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

insert into sector (id, name) values
  ('education_learning', 'Education & Learning'),
  ('health_wellbeing', 'Health & Well-being'),
  ('agro_aquatic', 'Agro and Aquatic Livelihoods'),
  ('career_skilling', 'Career Awareness, Skilling and Employability'),
  ('employment_entrepreneurship', 'Employment and Entrepreneurship'),
  ('access_inclusion', 'Access & Inclusion'),
  ('ecosystem_institutional', 'Ecosystem & Institutional Strengthening')
on conflict (id) do update set name = excluded.name;
