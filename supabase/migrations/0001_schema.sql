-- =====================================================================
-- SocEnt 360 · Step 1 · Postgres schema (Supabase)
-- Relational source of truth for Overview (and later Impact, Organisations, Data Collection).
--
-- Principles
--   * Every changeable fact is a dated, sourced row. Nothing is overwritten: corrections add a row
--     and mark the old one superseded, so any number can be recomputed "as of" any date.
--   * Only rows with review_status = 'approved' count in Overview. Missing values are excluded, never zero.
--   * Money is stored in rupees (numeric(14,2)); shown as lakh/crore by the app.
--   * Access is enforced here (row-level security). Other Nudge users and the^delta users never read
--     these tables directly; they get Overview numbers through SECURITY DEFINER functions (Step 2)
--     that return totals and organisation names only.
-- =====================================================================

-- gen_random_uuid() is built into Postgres 13+.

-- ---------- enums ----------
do $$ begin
  create type user_role        as enum ('admin', 'program_team', 'nudge_user', 'delta_user', 'pending');
  create type review_status    as enum ('approved', 'held', 'rejected');
  create type gender           as enum ('woman', 'man', 'non_binary', 'unknown');
  create type org_status       as enum ('operating', 'pivoting', 'paused', 'shut_down', 'merged', 'acquired');
  create type participation_status as enum ('active', 'graduated', 'left_early', 'deferred');
  create type programme_outcome as enum ('grant_multiplier', 'funds_increase', 'none');
  create type programme_track  as enum ('seed', 'scale');
  create type legal_form       as enum ('trust', 'society', 'section_8', 'private_limited', 'llp', 'opc', 'partnership', 'producer_company', 'proprietorship', 'cooperative', 'unregistered', 'other');
  create type person_role      as enum ('founder', 'co_founder', 'ceo', 'leadership', 'board', 'contact');
  create type funding_type     as enum ('grant', 'csr', 'equity', 'debt', 'convertible', 'prize', 'donation', 'other');
  create type delta_helped     as enum ('yes', 'partly', 'no', 'unknown');
  create type tranche_status   as enum ('approved', 'disbursed', 'cancelled');
  create type readiness_stage  as enum ('baseline', 'endline');
  create type source_kind      as enum ('spreadsheet', 'update_form', 'manual', 'evaluation', 'document');
  create type metric_kind      as enum ('point', 'period');
exception when duplicate_object then null; end $$;

-- ---------- people who sign in ----------
create table if not exists profile (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  name        text,
  role        user_role not null default 'pending',
  created_at  timestamptz not null default now(),
  last_seen   timestamptz
);

-- ---------- reference lists ----------
create table if not exists sector (
  id    text primary key,                 -- 'education'
  name  text not null unique              -- 'Education'
);
create table if not exists state_ut (
  code  text primary key,                 -- 'MH'
  name  text not null unique              -- 'Maharashtra'
);
create table if not exists delta_entity (
  id    text primary key,                 -- 'foundation', 'trust'
  name  text not null unique              -- 'the^delta Foundation'
);
create table if not exists programme (
  id            text primary key,         -- 'incubator'
  name          text not null unique,     -- 'Incubator'
  family        text not null,            -- groups programmes for reporting
  has_tracks    boolean not null default false,  -- Accelerator: Seed / Scale
  outcome       programme_outcome not null default 'none',
  sort_order    int not null default 0
);
create table if not exists cohort (
  id            uuid primary key default gen_random_uuid(),
  programme_id  text not null references programme (id),
  code          text not null,            -- 'N/11', 'A/6'
  track         programme_track,          -- null unless the programme has tracks
  start_date    date not null,
  end_date      date not null,
  aliases       text[] not null default '{}',   -- other labels in source sheets: 'Cohort 11', 'Inc-11'
  funders       text[] not null default '{}',
  satisfaction  numeric(4,2),
  unique (programme_id, code),
  check (end_date >= start_date)
);
create index if not exists cohort_programme_idx on cohort (programme_id);

-- where every value came from
create table if not exists source (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,             -- 'SocEnt Key Metrics 2025', 'December 2026 update'
  kind         source_kind not null,
  received_on  date,
  notes        text,
  created_at   timestamptz not null default now()
);

-- ---------- organisations ----------
create table if not exists organisation (
  id                  uuid primary key default gen_random_uuid(),
  display_name        text not null,
  legal_name          text,
  former_names        text[] not null default '{}',
  primary_sector      text references sector (id),
  secondary_sectors   text[] not null default '{}',
  hq_city             text,
  hq_state            text references state_ut (code),
  states_of_operation text[] not null default '{}',     -- state_ut codes
  year_started        int check (year_started between 1900 and 2100),
  incorporated_on     date,
  website             text,
  linkedin            text,
  bright_spark        boolean not null default false,
  merged_into         uuid references organisation (id),  -- duplicates merged in SocEnt 360 (not a business merger)
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists organisation_sector_idx on organisation (primary_sector);
create index if not exists organisation_state_idx on organisation (hq_state);

-- status over time (operating, pivoting, paused, shut down, merged, acquired)
create table if not exists org_status_event (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisation (id) on delete cascade,
  status          org_status not null,
  effective_date  date not null,          -- when it became true
  observed_on     date not null,          -- when we learnt it (used for the 18-month freshness rule)
  source_id       uuid references source (id),
  review_status   review_status not null default 'held',
  superseded_by   uuid references org_status_event (id),
  recorded_at     timestamptz not null default now()
);
create index if not exists org_status_event_org_idx on org_status_event (org_id, effective_date);

-- legal form over time (for "converted to for-profit")
create table if not exists org_legal_form_event (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisation (id) on delete cascade,
  form            legal_form not null,
  effective_date  date not null,
  source_id       uuid references source (id),
  review_status   review_status not null default 'held',
  superseded_by   uuid references org_legal_form_event (id),
  recorded_at     timestamptz not null default now()
);
create index if not exists org_legal_form_event_org_idx on org_legal_form_event (org_id, effective_date);

create or replace function is_for_profit(f legal_form) returns boolean
language sql immutable as $$
  select f in ('private_limited', 'llp', 'opc', 'partnership', 'producer_company', 'proprietorship');
$$;
create or replace function is_non_profit(f legal_form) returns boolean
language sql immutable as $$
  select f in ('trust', 'society', 'section_8');
$$;

-- related entities (e.g. a for-profit arm created while the non-profit continues)
create table if not exists related_entity (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organisation (id) on delete cascade,
  name           text not null,
  form           legal_form,
  relationship   text not null check (relationship in ('for_profit_arm', 'non_profit_arm', 'parent', 'subsidiary', 'sister', 'other')),
  created_on     date,
  source_id      uuid references source (id),
  review_status  review_status not null default 'held'
);

-- ---------- people in organisations ----------
create table if not exists person (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  gender      gender not null default 'unknown',
  linkedin    text,
  education   text
);
create table if not exists org_person_role (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organisation (id) on delete cascade,
  person_id      uuid not null references person (id) on delete cascade,
  role           person_role not null,
  is_leadership  boolean not null default true,   -- holds a leadership position in the organisation
  title          text,                            -- 'CEO', 'COO'
  start_date     date,                            -- null = from founding / not known
  end_date       date,                            -- null = still in the role
  source_id      uuid references source (id),
  review_status  review_status not null default 'held'
);
create index if not exists org_person_role_org_idx on org_person_role (org_id);
create index if not exists org_person_role_person_idx on org_person_role (person_id);

-- contact details live apart so they can be locked to Admin and Program Team
create table if not exists contact_detail (
  person_id     uuid primary key references person (id) on delete cascade,
  email         text,
  phone         text,
  whatsapp      text,
  consent       boolean,
  consent_date  date
);

-- ---------- programmes, participations, money ----------
create table if not exists participation (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references organisation (id) on delete cascade,
  cohort_id        uuid not null references cohort (id),
  track            programme_track,     -- Accelerator Seed / Scale; null = the cohort's track
  status           participation_status not null default 'active',
  start_date       date,                -- null = cohort start
  end_date         date,                -- null = cohort end
  graduation_date  date,                -- set when status = graduated; null = end date
  stage_at_entry   text,
  goals            text,
  goals_achieved   text,
  source_id        uuid references source (id),
  unique (org_id, cohort_id)
);
create index if not exists participation_org_idx on participation (org_id);
create index if not exists participation_cohort_idx on participation (cohort_id);

-- effective dates of a participation, falling back to the cohort's dates
create or replace view participation_dates as
select p.id as participation_id, p.org_id, p.cohort_id, c.programme_id, coalesce(p.track, c.track) as track, p.status,
       coalesce(p.start_date, c.start_date) as start_date,
       coalesce(p.end_date, c.end_date) as end_date,
       case when p.status = 'graduated' then coalesce(p.graduation_date, p.end_date, c.end_date) end as graduation_date
from participation p join cohort c on c.id = p.cohort_id;

create table if not exists grant_tranche (
  id                uuid primary key default gen_random_uuid(),
  participation_id  uuid not null references participation (id) on delete cascade,
  tranche_no        int,
  amount_inr        numeric(14,2) not null check (amount_inr > 0),
  status            tranche_status not null default 'approved',
  approved_on       date,
  disbursed_date    date,
  delta_entity_id   text references delta_entity (id),
  source_id         uuid references source (id),
  review_status     review_status not null default 'held',
  check (status <> 'disbursed' or disbursed_date is not null)
);
create index if not exists grant_tranche_participation_idx on grant_tranche (participation_id);

create table if not exists funding_round (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references organisation (id) on delete cascade,
  funder          text not null,
  type            funding_type not null default 'other',
  amount_inr      numeric(14,2) not null check (amount_inr > 0),
  round_date      date not null,
  delta_helped    delta_helped not null default 'unknown',
  is_delta_money  boolean not null default false,   -- the^delta's own grants are excluded from external funds
  source_id       uuid references source (id),
  review_status   review_status not null default 'held',
  superseded_by   uuid references funding_round (id),
  recorded_at     timestamptz not null default now()
);
create index if not exists funding_round_org_idx on funding_round (org_id, round_date);

-- ---------- dated observations (team, money raised, revenue, stage …) ----------
create table if not exists metric_def (
  key        text primary key,
  label      text not null,
  unit       text not null,                 -- 'inr', 'people', 'text'
  kind       metric_kind not null,          -- point = as of a date; period = over a span (e.g. a financial year)
  is_text    boolean not null default false
);
insert into metric_def (key, label, unit, kind, is_text) values
  ('funds_raised_cumulative', 'External funds raised since founding (excluding the^delta)', 'inr', 'point', false),
  ('ft_employees',            'Full-time employees',                                       'people', 'point', false),
  ('pt_employees',            'Part-time employees',                                       'people', 'point', false),
  ('women_ft_employees',      'Women full-time employees',                                 'people', 'point', false),
  ('revenue_earned',          'Earned revenue',                                            'inr', 'period', false),
  ('revenue_grants',          'Grant and donation income',                                 'inr', 'period', false),
  ('stage',                   'Organisation stage',                                        'text', 'point', true)
on conflict (key) do nothing;

create table if not exists observation (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references organisation (id) on delete cascade,
  metric         text not null references metric_def (key),
  value_num      numeric(16,2),
  value_text     text,
  as_of_date     date,
  period_start   date,
  period_end     date,
  is_full_year   boolean generated always as (period_start is not null and period_end is not null and period_end - period_start between 360 and 370) stored,
  source_id      uuid references source (id),
  review_status  review_status not null default 'held',
  superseded_by  uuid references observation (id),
  recorded_by    uuid references profile (id),
  recorded_at    timestamptz not null default now(),
  check ((as_of_date is not null) <> (period_start is not null and period_end is not null)),
  check (period_end is null or period_end >= period_start),
  check (value_num is not null or value_text is not null)
);
create index if not exists observation_lookup_idx on observation (org_id, metric, as_of_date);
create index if not exists observation_period_idx on observation (org_id, metric, period_end);

-- the counting set: approved and not superseded
create or replace view observation_current as
select * from observation where review_status = 'approved' and superseded_by is null;

-- ---------- readiness ----------
create table if not exists readiness_assessment (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references organisation (id) on delete cascade,
  participation_id   uuid references participation (id) on delete set null,
  stage              readiness_stage not null,
  assessed_on        date not null,
  framework_version  text not null,
  product            numeric(5,2),
  execution          numeric(5,2),
  capital            numeric(5,2),
  overall            numeric(5,2),          -- as scored in the Readiness Matrix; if blank, the mean of the three (Step 2, pending confirmation)
  matrix_link        text,
  source_id          uuid references source (id),
  review_status      review_status not null default 'held'
);
create index if not exists readiness_org_idx on readiness_assessment (org_id, participation_id, stage);

-- ---------- recognition ----------
create table if not exists recognition (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid references organisation (id) on delete cascade,
  person_id      uuid references person (id) on delete cascade,
  award          text not null,             -- 'Echoing Green Fellowship'
  awarding_body  text,
  year           int check (year between 1950 and 2100),
  is_major       boolean not null default false,   -- counts towards "recognised organisations"
  source_id      uuid references source (id),
  review_status  review_status not null default 'held',
  check (org_id is not null or person_id is not null)
);

-- ---------- Phase 2: update cycles (for "December update in progress: x% responded") ----------
create table if not exists collection_cycle (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,                 -- 'December 2026 update'
  opens_on   date not null,
  closes_on  date not null,
  is_open    boolean not null default false
);
create table if not exists collection_response (
  cycle_id      uuid not null references collection_cycle (id) on delete cascade,
  org_id        uuid not null references organisation (id) on delete cascade,
  status        text not null check (status in ('not_sent', 'sent', 'opened', 'submitted', 'approved')),
  submitted_at  timestamptz,
  primary key (cycle_id, org_id)
);

-- ---------- saved views, snapshots, scheduled reports ----------
create table if not exists saved_view (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references profile (id) on delete cascade,
  name        text not null,
  config      jsonb not null,               -- view, programme, filters, grouping, comparison
  shared      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table if not exists snapshot (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,                -- 'Board report, 31 Dec 2026'
  as_of       date not null,
  config      jsonb not null,
  results     jsonb not null,               -- frozen numbers, coverage and lists, so downloads reproduce exactly
  created_by  uuid not null references profile (id),
  created_at  timestamptz not null default now()
);
create table if not exists scheduled_report (
  id             uuid primary key default gen_random_uuid(),
  saved_view_id  uuid not null references saved_view (id) on delete cascade,
  format         text not null check (format in ('pdf', 'pptx', 'xlsx')),
  schedule       jsonb not null,            -- e.g. {"weekday":1,"hour":9,"months":[12]}
  recipients     text[] not null,
  active         boolean not null default true,
  last_run_at    timestamptz,
  created_by     uuid not null references profile (id)
);

-- ---------- data freshness ("Data as of") ----------
create or replace view data_as_of as
select max(t) as as_of from (
  select max(recorded_at) as t from observation where review_status = 'approved'
  union all select max(recorded_at) from org_status_event where review_status = 'approved'
  union all select max(recorded_at) from org_legal_form_event where review_status = 'approved'
) x;

-- =====================================================================
-- Access
-- =====================================================================
create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profile where id = auth.uid()), 'pending'::user_role);
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select my_role() in ('admin', 'program_team');
$$;
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select my_role() = 'admin';
$$;

-- first person to sign in becomes admin; everyone else waits
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profile (id, email, name, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          case when not exists (select 1 from profile) then 'admin'::user_role else 'pending'::user_role end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Row-level security: staff read everything; Admin writes; others read nothing directly.
do $$
declare t text;
begin
  foreach t in array array['sector','state_ut','delta_entity','programme','cohort','source','organisation','org_status_event',
    'org_legal_form_event','related_entity','person','org_person_role','participation','grant_tranche','funding_round',
    'metric_def','observation','readiness_assessment','recognition','collection_cycle','collection_response']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists staff_read on %I', t);
    execute format('create policy staff_read on %I for select to authenticated using (is_staff())', t);
    execute format('drop policy if exists admin_write on %I', t);
    execute format('create policy admin_write on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- contact details: staff only (already covered), never through Overview functions
alter table contact_detail enable row level security;
drop policy if exists staff_read on contact_detail;
create policy staff_read on contact_detail for select to authenticated using (is_staff());
drop policy if exists admin_write on contact_detail;
create policy admin_write on contact_detail for all to authenticated using (is_admin()) with check (is_admin());

-- profiles: see yourself; staff see everyone; roles change only through set_role()
alter table profile enable row level security;
drop policy if exists profile_read on profile;
create policy profile_read on profile for select to authenticated using (id = auth.uid() or is_staff());

create or replace function set_role(target uuid, new_role user_role) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'only an admin can change roles' using errcode = '42501'; end if;
  if new_role <> 'admin' and (select role from profile where id = target) = 'admin'
     and (select count(*) from profile where role = 'admin') <= 1 then
    raise exception 'SocEnt 360 needs at least one admin';
  end if;
  update profile set role = new_role where id = target;
end $$;

-- saved views: everyone signed in (not pending) can save; shared views readable by all signed-in users
alter table saved_view enable row level security;
drop policy if exists sv_read on saved_view;
create policy sv_read on saved_view for select to authenticated using (my_role() <> 'pending' and (shared or owner_id = auth.uid()));
drop policy if exists sv_write on saved_view;
create policy sv_write on saved_view for all to authenticated using (owner_id = auth.uid() or is_admin()) with check (owner_id = auth.uid() and my_role() <> 'pending');

-- snapshots and schedules: Admin creates; everyone signed in can read snapshots (they hold totals and names only)
alter table snapshot enable row level security;
drop policy if exists snap_read on snapshot;
create policy snap_read on snapshot for select to authenticated using (my_role() <> 'pending');
drop policy if exists snap_write on snapshot;
create policy snap_write on snapshot for insert to authenticated with check (is_admin() and created_by = auth.uid());

alter table scheduled_report enable row level security;
drop policy if exists sched_admin on scheduled_report;
create policy sched_admin on scheduled_report for all to authenticated using (is_admin()) with check (is_admin());

revoke all on all tables in schema public from anon;

-- ---------- reference data ----------
insert into programme (id, name, family, has_tracks, outcome, sort_order) values
  ('incubator',   'Incubator',             'incubation',   false, 'grant_multiplier', 1),
  ('accelerator', 'Accelerator',           'acceleration', true,  'funds_increase',   2),
  ('pragati',     'Pragati AI for Impact', 'acceleration', false, 'funds_increase',   3),
  ('launchpad',   'Launchpad',             'early_stage',  false, 'none',             4),
  ('meri_mitti',  'Meri Mitti',            'thematic',     false, 'none',             5),
  ('pioneer',     'Project Pioneer',       'thematic',     false, 'none',             6)
on conflict (id) do nothing;

insert into state_ut (code, name) values
  ('AN','Andaman and Nicobar Islands'),('AP','Andhra Pradesh'),('AR','Arunachal Pradesh'),('AS','Assam'),('BR','Bihar'),
  ('CH','Chandigarh'),('CG','Chhattisgarh'),('DH','Dadra and Nagar Haveli and Daman and Diu'),('DL','Delhi'),('GA','Goa'),
  ('GJ','Gujarat'),('HR','Haryana'),('HP','Himachal Pradesh'),('JK','Jammu and Kashmir'),('JH','Jharkhand'),('KA','Karnataka'),
  ('KL','Kerala'),('LA','Ladakh'),('LD','Lakshadweep'),('MP','Madhya Pradesh'),('MH','Maharashtra'),('MN','Manipur'),
  ('ML','Meghalaya'),('MZ','Mizoram'),('NL','Nagaland'),('OD','Odisha'),('PY','Puducherry'),('PB','Punjab'),('RJ','Rajasthan'),
  ('SK','Sikkim'),('TN','Tamil Nadu'),('TS','Telangana'),('TR','Tripura'),('UP','Uttar Pradesh'),('UK','Uttarakhand'),('WB','West Bengal')
on conflict (code) do nothing;
