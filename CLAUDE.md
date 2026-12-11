# SocEnt 360 · project handoff

the^delta's internal 360° view of every organisation it supports. This document captures the whole project to date (November 2026) so work can continue in Claude Code.

---

## 1. What to upload with this document

| File | What it is | Needed? |
|---|---|---|
| `socent360-code.zip` | The Next.js app (no `node_modules`). Unzip and run `npm install`. | **Yes** |
| `SocEnt360_Master_Register_with_Catalysts_Data.xlsx` | The consolidated workbook the app imports. It merges the reconciliation workbook, Catalysts for Change raw data and the map data. | **Yes, this is the one sheet to upload** |
| `approved-mockups.zip` | The 7 approved screen images. The build must match these. | **Yes** |
| `the_delta__catalysts_for_change_raw_data.xlsx` | Raw Catalysts for Change Tally data. | Optional (its contents are already in the consolidated workbook) |
| `SocEnt360_Reconciliation_Control_Workbook_FINAL.xlsx` | Original reconciliation workbook. | Optional (already merged) |
| `index.html` | The original interactive map. | Optional (its shapes are already in `src/data/india-map.json`) |

---

## 2. How to work with the user (standing rules)

- Work **one page at a time** and wait for approval before moving on.
- **Don't assume** where a definition is open: ask.
- When told "just give me images", give images only. When told not to build, don't.
- Never present book figures labelled "BOOK". Call them calculated figures, with their source.
- The user is the product owner at the^delta (Nudge Lifeskills Foundation).

### Brand

- **Colours:** red `#b21010`, slate `#6e7475`, dark `#363d3f`, light grey `#f0f0f0`. Yellow `#f4c024` is for warnings only, under 10% of a screen.
- **Type:** Nunito Sans (the Avenir substitute). Headings are lowercase and bold.
- **Shape:** sharp corners, no rounding.
- **Spelling:** UK spelling, except "program". Always write **the^delta**.

### Data rules (non-negotiable)

- Exactly **153 organisations**. Never count programme participation rows or grant transactions as organisations.
- Keep **approved and disbursed** funding separate. The user asked to **hide approved / MoU** (₹74.58 Cr) on the dashboard.
- **Never treat missing as zero.** Show "Not reported".
- **Never infer where an organisation works from its headquarters.** Show the head-office map separately.
- Say which figures are reported, calculated, missing or unverified.
- **History is never overwritten** (section 6).
- The seven sectors are named **exactly as in Catalysts for Change**, in this order, everywhere:
  1. Education & Learning
  2. Health & Well-being
  3. Agro and Aquatic Livelihoods
  4. Career Awareness, Skilling and Employability
  5. Employment and Entrepreneurship
  6. Access & Inclusion
  7. Ecosystem & Institutional Strengthening
- Each sector keeps one fixed colour on every chart: `#7a0909`, `#9c0d0d`, `#b21010`, `#c63a3a`, `#d66262`, `#df7f7f`, `#e79a9a`, in the order above.
- The filter is called **Sector** (not "thematic area"). It's the same selector on every tab.
- **Every tile has an (i).** It opens a card with definition, source, reporting period and coverage.
- **LGBTQIA+ and trans identity** is shown only as counts, never names, and only where self-identified or confirmed by the team.

---

## 3. Current state (where things stand)

| Area | Status |
|---|---|
| History-keeping storage, importer, undo, conflicts | **Done**, tested |
| Calculations for Overview, Impact (all and per sector), Organisations table, profile | **Done**; every number matches the approved images (16/16 tests) |
| Screens for all three tabs and the profile | **Done**, screenshot-verified against the mockups |
| Settings: import with dry run, import history with undo, data-conflicts screen | **Done** |
| Role filtering (staff vs view-only) | **Done**, tested |
| Type check | **Passes** on the final code |
| Production build | Passed before the final round of layout fixes. **First job: run `npm run build` again**, then re-screenshot every page (section 12). |
| Deployment to Supabase + Vercel | Not yet done for this version (steps in section 13) |

**Final layout fixes made after the last screenshots, still to verify:**
- removed the dark frame around pages
- treemap rows get a minimum height
- shut-down chips shortened
- heatmap headings wrap
- headline values don't wrap
- lead measures sit on their own line in the sector list
- money rounds half up, so ₹3.105 Cr shows as ₹3.11 Cr
- profile sections taller
- the table's "Live" date shows

---

## 4. Product summary

**Users and roles**

| Role | Can see |
|---|---|
| Admin | Everything; imports the register, decides conflicts, manages users |
| Program Team | Everything except Settings |
| Other Nudge users | Portfolio totals and organisation names only; no organisation-level figures, no contacts |
| the^delta users | Same as Other Nudge users |

**Three tabs:** Overview, Impact, Organisations (with a profile page for each organisation).

**Updates automatically:** every page is calculated from the database each time it loads, so new data shows straight away. The calculation cache resets on any import, undo or conflict decision.

---

## 5. Tech stack and code map

- **Stack:** Next.js 15.5 (App Router), React 19, TypeScript, Supabase (Postgres + auth), PGlite for demo mode, SheetJS `xlsx` for reading workbooks, Vitest for tests.
- **Sign-in:** email and password via Supabase. `cleanUrl()` in the Supabase client tolerates pasted URLs with extra paths.
- **Demo mode:** `DEMO_MODE=true` with `REGISTER_XLSX=/path/to/workbook.xlsx` runs on PGlite and imports the workbook at start. You choose a role at `/login` (a POST form to `/auth/demo`). Demo mode can never run in production (guarded).

```
supabase/migrations/0001_schema.sql      base schema: organisations, programmes, cohorts, roles, RLS
supabase/migrations/0002_register.sql    the history-keeping register (rewritten; section 6)
data/confirmed-corrections.json          team-confirmed facts stored as data (aliases, founder identity counts, public-funds exclusions)
src/data/india-map.json                  India state shapes from the original index.html (37 paths, codes like KA, OR, TG, CT, UT)
src/lib/register/parse.ts                reads organisations, cohorts, memberships, grants; runs the control checks
src/lib/register/extract.ts              turns every other sheet into dated, sourced readings
src/lib/register/load.ts                 additive loader: fingerprints, conflicts, identity history, undo, conflict decisions
src/lib/register/import.ts               one entry point: prepare (dry run) / importWorkbook
src/lib/register/geography.ts            reads state names from text (explicit state names only)
src/lib/dashboard/data.ts                loads active readings into per-organisation facts (cached); filters; sector list
src/lib/dashboard/overview.ts            Overview calculations + drill-through ("which organisations are behind this number")
src/lib/dashboard/impact.ts              Impact (all sectors and one sector)
src/lib/dashboard/organisations.ts       table rows + full profile
src/lib/dashboard/serve.ts / serve-pure.ts   what each role may see
src/app/api/dashboard/{overview,impact,organisations,organisations/[id],drill}/route.ts
src/app/api/register/{import,imports,conflicts}/route.ts   (Admin only)
src/app/(app)/{overview,impact,organisations,organisations/[id],settings/*}
src/components/dash/{ui,OverviewView,ImpactView,OrgTable,OrgProfile,DashNav}.tsx
src/app/dashboard.css                    the approved design system, scoped under .dash
scripts/import-register.ts               command-line import (DATABASE_URL=… npm run register:import -- file.xlsx)
tests/dashboard.test.ts                  16 tests (REGISTER_XLSX=… npx vitest run)
```

---

## 6. Data model: history is never overwritten

The user asked for this explicitly: "if new data comes in, old data doesn't get overridden".

- **`reading`**: every value as a dated, sourced row. Columns include `org_id`, or `subject` for things that aren't one of the 153 (`portfolio`, `cohort:N/1`, an outside organisation such as Margshala). Also `measure`, `label`, `value_num`, `value_text`, `period`, `as_of`, `source`, `extra`, `slot_key`, `fingerprint`, `status`, `replaced_by` and `import_id`.
- **Status values:**
  - `active`: in use
  - `conflict`: a different value for the same slot, waiting for an Admin
  - `replaced`: an old value kept as history
  - `rejected`: a conflict the Admin declined; kept, not used
- **Slot** = organisation + measure + label + period + source (+ a key for measures that legitimately have several values, such as each state or each founder's award). **Fingerprint** = slot + value.
- **Import rules:**
  - Same fingerprint: unchanged, skipped.
  - New slot (for example a new period): added.
  - Same slot with a different value: **conflict**. The current value stays in use until an Admin decides.
  - Identity details (`attr:*` such as description, website, contacts): the newest is shown, and earlier values are kept as `replaced`.
- **`funding_transaction`** follows the same rules (slot = organisation, stream, stage, cohort, period, donor).
- **`programme_membership`** and **`org_alias`** only ever add.
- **`register_import`** logs every import. **Undo** deletes only what that import added and makes the values it replaced current again.
- **Conflicts screen:** Settings › Data conflicts, with "Use new value" or "Keep current".
- **Links** are normalised (HTML entities decoded) so the same link written differently never counts as a change.

**Conflicts present in the current workbook (both real):**
- **Aaroogya:** listed in the book's 148 list both as "Aaroogya AI Foundation" (submitted) and as "Aaroogya Foundation" (did not submit).
- **Ayang Trust:** listed both as submitted and as did not submit.

These are counted as "2 entries under review as possible duplicates".

---

## 7. Source workbook: sheets the app reads

From `SocEnt360_Master_Register_with_Catalysts_Data.xlsx` (56 sheets; 179 formulas recalculated, 0 errors):

| Sheet | Used for |
|---|---|
| ORGANISATION DIRECTORY | Identity: names, legal names, website, HQ, sector, descriptions, mission, founders, founder background (education), founder LinkedIn (hyperlinks, columns "Founder 1–5 LinkedIn"), emails, phones, year founded and incorporated, Catalysts page |
| FUNDING TXN AUDIT (header row 3) | 265 grants; Seed / Scale stage in "Grant type / stage" |
| Programme membership sources (via parse.ts) | Memberships and cohorts |
| BOOK RAW SUBMISSIONS (header row 4) | July 2026 submissions (98 rows; 94 counted). Funds raised FY26, FT/PT employees, participants, category, 4 impact measures, states, livelihood, income enabled (people, average increase, total), awards text. Includes **Margshala** (not in the register; kept as an outside "subject" in portfolio totals) |
| SOCENT KEY METRICS IMPACT | April 2025 readings: latest income and 3 impact measures, used for "how it has grown" |
| PROGRAMME FUNDING DETAIL | Funds raised before and after each programme, founder counts (total, women, trans); supplemental records skipped |
| INCUBATOR COHORT METRICS | Cohort table (orgs, applications, satisfaction) and per-organisation grant multipliers |
| BOOK AWARDS (matrix) + BOOK AWARDS LIST | Named awards (year per cell, founder) and the list of other awards. **Fixed this session:** the source had two blocks that were previously read as one |
| IMPACT GEOGRAPHY | States each organisation works in, Pan India, not recorded |
| BOOK 148 LIST | Status: submitted, did not submit, closed; Meri Mitti / Launchpad excluded = 7 |
| READINESS MATRIX | Product / Execution / Capital, before and after (some organisations have two assessments, written "3 \| 3.3") |
| SRC BOOK Education | Students, teachers, leaders, schools per organisation; overlap adjustment 25%; UDISE+ government + aided base |
| SRC BOOK Govt funds unlocked | Public money per organisation (Samavesh appears twice in the source; de-duplicated) |
| SRC BOOK Participant adj | Book adjustments (exclude IDR −20,000,000; add RightWalk children +1,464,000; add Sol's Arc children +1,700,000) and persons-with-disabilities rows |
| SRC BOOK Impact by category | Courtrooms 5,800 (Adalat AI) |
| OVERVIEW - THE NUMBERS | Control checks (15) run before any import |

**Confirmed corrections** (in `data/confirmed-corrections.json`, imported as readings with their source):
- **Aliases:** RWF / "RightWalk Foundation (RWF)" / "Right Walk" → ORG-018 RightWalk; **SSS → ORG-021 Slam Out Loud**; India Development Review → ORG-137 IDR; Sol's Arc variants → ORG-093; Leadership For Skilled Education Foundation → ORG-019; Rocket Learning → ORG-066 Ekho; CLiC → ORG-098; Asudé → ORG-109; Inclusive Divyangjan Entrepreneur Association → ORG-088 IDEA; Humsafar → ORG-051.
- **Founder identity (counts only):** Pleqsus 2 trans and 2 LGBTQIA+; Misfyt 2 trans and 2 LGBTQIA+; Akam 1 trans and 1 LGBTQIA+ (a woman founder); Adalat AI 1 LGBTQIA+ (Utkarsh Saxena, self-identified gay). Totals: **5 trans, 6 LGBTQIA+ across 4 organisations.**
- **Public funds not in the book total:** EduAccess (the book's ₹5,614.25 Cr excludes it), and Rocket Learning's projected $4 billion.

---

## 8. Approved screens and their verified numbers

All numbers below are calculated from the workbook and asserted in `tests/dashboard.test.ts`.

### 8.1 Overview ("our portfolio at a glance")

**Layout:** dark band (title, Live date, sector selector, filters for programme / cohort / state / organisation, reset). Headline row: a red hero tile plus 10 tiles in 5 columns × 2 rows. Then the grid below.

| Tile | Value | Rule |
|---|---|---|
| Capital disbursed (key metric, hero) | **₹81.08 Cr**; Accelerator 30.41, Pragati 20.44, Incubator 18.16, Meta exit 5.69, Other 3.18, AIC 1.95, Meri Mitti 1.25; 265 grants, 144 organisations, 33 donors | Sum of disbursed grants |
| Organisations supported | **153**; 148 in Catalysts for Change; programme mini-bars: Incubator 132, Accelerator 36, Pragati 14, Launchpad 5, Meri Mitti 5 | Unique canonical IDs |
| Still operating | **90%**, **133**, **15 shut down**, of 148 (June 2026) | 98 submitted + 28 did not + 7 Meri Mitti/LP; 15 closed |
| Founders | **245**, **42% women** (103), 5 trans, 6 LGBTQIA+ | Programme founder records plus confirmed corrections; bar: women 102 / trans 5 / men 138 |
| Capital raised by alumni | **₹989 Cr** (988.84), FY 2025-26, 94 reporting | Bands with upper limit included: <1: 21 · 1–5: 37 · 5–10: 16 · 10–20: 8 · 20–50: 8 · 50–100: 3 · 100+: 1 |
| First cheque | **—** | Needs a new register field: "First institutional funder?" (funds raised before joining is empty for all 153) |
| Direct programme participants | **117M+** (117,434,502), 94 organisations | Reported 134,270,502 with the book's adjustments |
| Full-time employees | **5,725** | Team bands with upper limit included: 0–10: 21 · 10–50: 44 · 50–100: 12 · 100+: 17 |
| Part-time employees | **1,420** (shown separately, never added) | |
| Incubator grant multiplier | **10.1x** (10.14693382) | Each organisation's multiplier averaged within its cohort, then across N/1–N/11 (117 organisations) |
| Awards & recognitions | **450**, won by **95** organisations in the register | The book printed 454; 4 source entries have no organisation name. 23 awards go to organisations outside the register |

**Sections below the headline row:**
- **Funding journey** (full width), with arrows showing how many came from the stage before:
  - Incubator: 126 organisations, ₹18.16 Cr, all new
  - Accelerator Seed: 35, ₹17.28 Cr; 23 Incubator alumni and 12 new
  - Accelerator Scale: 17, ₹13.13 Cr; all from Seed
  - Pragati Seed: 14, ₹14.44 Cr; 12 earlier alumni and 2 new
  - Pragati Scale: 3, ₹6.00 Cr; all from Pragati Seed
- **Where alumni work:** map plus list, 31 states and UTs, 6 Pan India. Click a state for a popover of organisations, then "open list" or "filter the page".
- **Where alumni are headquartered:** a separate map, 130 of 153 recorded; 3 states hold 66% (Maharashtra 36, Karnataka 29, Delhi 21).
- **Organisations by sector:** treemap. Education & Learning 41, Health & Well-being 13, Agro and Aquatic Livelihoods 10, Career Awareness, Skilling and Employability 32, Employment and Entrepreneurship 11, Access & Inclusion 20, Ecosystem & Institutional Strengthening 26. Click to filter.
- **Who funds the grants:** Meta ₹37.59 Cr (46%), Mphasis 13.05, Statestreet 4.97, Not specified 4.95, Skoll 3.13, Bajaj 2.30.
- **Portfolio health:** operating and reported 98, operating with no data 28, Meri Mitti / Launchpad 7, shut down 15, with the shut-down names as chips.
- **Cohort performance:** incubator cohort bars with the multiplier line (N/1 11.7, N/T1 4.8, N/2 10.5, N/T2 5.1, N/3 11.0, N/T3 4.6, N/7 14.7, N/8 9.9, N/9 21.4, N/10 7.0, N/11 10.9; N/12 and 2026-27 not yet due), plus accelerator cohorts A/1–A/6.
- **Recognised for creating change:** top awards. Clicking one shows the founders (staff) or organisations (viewers).

**Health & Well-being filter check:** 13 organisations, ₹11.98 Cr, 604 full-time, ₹279 Cr raised.

### 8.2 Impact: all sectors ("the change our alumni create")

**Headline row:**
- Participants **117M+**, split Education & Learning 63.4M / Health & Well-being 48.4M / Career… 4.9M / four others 0.8M (sector figures include the book's adjustments). 94 reporting, 8 organisations reach 6M+ each, 2 sectors drive 95–96%.
- **Students 56.4M (39%)**, **teachers 1.9M (32%)**, **schools 530K (49%)** of government and aided schools. That's 9 organisations, with 25% overlap removed.
- **Healthcare access 47.5M** and **people skilled 2.3M**. These category tiles use reported figures without the book's adjustments.
- **Income enabled ₹2,576 Cr** for 2.56 lakh people (RightWalk ₹2,220 Cr for 1.47 lakh apprentices; others ₹356 Cr).
- **Government funds unlocked ₹5,614 Cr** from 6 organisations (the book prints ₹5,600 Cr).
- **Persons with disabilities 17.7 lakh** (17,74,193: Sol's Arc 17,00,693, I-Stem 65,000, Mitti Cafe 6,500, IDEA 2,000).
- **Justice: 5,800 courtrooms** (Adalat AI). The book's "25% of India's courtrooms" needs a national total that isn't in the data, so it's shown as "as published".
- **Livelihood organisations 49 of 94** (46 report income enabled).

**Sections:**
- **Impact by sector:** a table in book order with log-scale bars, reach, organisation count and largest contributors.
- **Education reach vs India:** three rings against the UDISE+ 2025-26 government + aided base.
- **Livelihoods & income:** RightWalk vs the rest, then top organisations by income enabled.
- **Public money unlocked:** by organisation, with exclusions explained.
- **Largest reach, by organisation:** click one to see its own 4 measures.
- **Where impact happens, by sector:** a grid of states × sectors (top 10 states).
- **Reading these numbers:** a strip of caveats.

### 8.3 Impact: one sector (same page, sector selected)

**Headline row:** participants and share of the total; capital disbursed to the sector and its share; capital raised and share; full-time and share; part-time and share; organisations with programme mini-bars; income enabled; government funds; largest single reach; women-led organisations (at least one woman founder); states reached.

**Sections:**
- **Sector outcomes:** Education shows 4 rings (schools, students, teachers, leaders). Other sectors show up to 6 measures from their largest organisations, side by side and never added together. Income enabled comes first where present.
- **This sector vs the portfolio:** shares of organisations, participants, capital disbursed, capital raised and full-time staff.
- **Organisations in this sector**, with each one's lead measure.
- **Where this sector works:** map.
- **Funding into this sector:** by programme.

**Verified:**
- Health & Well-being: 13 organisations, 7 reporting, ₹11.98 Cr, 604 FT / 259 PT, 5 of 11 women-led, 18 states.
- Agro and Aquatic Livelihoods: 10, 5, ₹6.78 Cr, 238 / 22, income ₹16.3 Cr, 6 states.
- Education & Learning: 41, ₹18.45 Cr, 25 of 38 women-led.

### 8.4 Organisations table

- **Columns:** organisation (with legal name or alias and a status dot), founded, sector, about (shortened), headquarters, geography of impact (state chips, Pan India, countries), **latest funds raised as plain text** ("₹2.50 Cr, FY 2025-26"; staff only).
- **Controls:** search (names, legal names, aliases such as RWF, states, keywords), the shared sector selector, filters (programme, cohort, state, founded, headquarters, status), sort, 20 rows per page, CSV download. Click a row to open the profile.

### 8.5 Organisation profile (fixed template for every organisation; example RightWalk, ORG-018)

**Header:**
- Name, legal name, and "also known as RWF and Right Walk"
- Tags: sector, status, women-led, Catalysts page, profile completeness
- Facts: founded 2017, incorporated 2017, HQ Uttar Pradesh, works in 4 states, website, organisation LinkedIn (or "not recorded")

**Headline row (staff only):**
- Capital disbursed **₹3.11 Cr** (4 grants)
- Latest funds raised **₹8 Cr ▼18%** vs ₹9.7 Cr (April 2025)
- People reached 4.15 lakh
- Full-time 78, part-time 114
- Readiness **4.77 ▲ +1.52**
- Incubator multiplier 10.7x

**Sections:**
- **About:** the full description, plus mission, vision, who it serves, legal name, aliases and programmes. Not just the tagline (the user flagged that).
- **Founders & contact:** a card per founder with role, education and LinkedIn (Samina Bano, IIMB (PGP); Shipra Srivastava, UP Technical University (MBA)), and award counts. All emails and phones (staff only). No "Admin & Program Team" label (removed on request).
- **Where it works:** map with the HQ outlined.
- **Readiness matrix:** before and after, with the change in brackets. Product 3.5→4.8 (+1.30), Execution 3→4.5 (+1.50), Capital 3.25→5 (+1.75).
- **How funding has grown:** funds raised at each reading, as a dashed line because sources define them differently: ₹1.07 Cr (year after Incubator) → ₹5.5 Cr (at Accelerator start) → ₹8.7 Cr (year after Accelerator) → ₹9.7 Cr (April 2025) → ₹8 Cr (FY26).
- **Team size over time:** full-time and part-time bars per reading. There's only one reading so far (May 2026), and the next update shows as "due".
- **The^delta funding history:** a five-stage strip (unfunded stages greyed) plus the grant table. The **cohort column was removed** from the table on request; cohorts stay in the strip. The user said the separate "journey with the^delta" section repeated this, so it was merged in.
- **Recognition:** awards by year, with the founder named.
- **How impact has grown:** every measure at every reading. A % change shows only when the same measure repeats. Similar measures (Apprenticeships "enabled 1 lakh" vs "engaged 4 lakh") are flagged "possible match · Admin to confirm". Income enabled and government funds appear here as clearly worded rows. The user found a separate "livelihoods & public money" box confusing, so it was removed.
- **Data & sources:** a slim strip with completeness %, sources, and what's not yet recorded.

**Not yet recorded anywhere** (shown as missing chips):
- legal form & history; registrations (12A, 80G, FCRA)
- how it earns money; stage
- head of organisation; WhatsApp consent; relationship owner
- programme goals; funding rounds
- women employees; earned vs grant income
- evaluations (Sattva, Deloitte); stories
- documents & Drive links; ecosystem support; notes & follow-ups

---

## 9. Decisions log (user-confirmed)

- **Scope:** keep only the Overview, Impact and Organisations tabs. Launchpad counts as a programme.
- **Headline:** capital disbursed is the key metric. Remove: capital approved / MoU, impact reporting coverage, reported programme participants (9.63 crore), the 28 "operating states" count (replaced by Pan India presence), "from application to impact", "latest submissions", "who the founders are" (the founders tile stays), the separate journey section, and the "livelihoods & public money" box.
- **Additions:** organisations shut down; part-time shown separately; awards beside the multiplier; the head-office map beside the work map; the funding journey by stage; the first-cheque tile (needs data); readiness movement; growth over time for funding, team and impact; founder LinkedIn and education.
- **Organisations tab** is a table, not cards.
- **Impact tab** is filtered by sector, using the book's names. Its layout stays the same for each sector; only the data changes.
- **Aliases:** RightWalk is also called RWF. SSS is Slam Out Loud.

---

## 10. Open questions and data gaps for the user

1. **Barefoot Edu (ORG-073):** confirm it's the right match for "The Right Pitch | The Unifly Collective".
2. **Spelling variants to confirm:** Kaarigar Clinic → Karigar Clinic; Farmers for Forests → Farmer 4 Forests; Karghewale → Khargewale. Prefix matches to confirm: Aaroogya AI Foundation → ORG-047, Waatavaran → ORG-086, Tech4Good Community → ORG-030.
3. **Margshala Foundation:** add to the register? It's in the book but not among the 153.
4. **Neural Defend:** on the map but not in the register.
5. **The 2 conflicts:** Aaroogya (are the two names the same organisation?) and Ayang Trust.
6. **AVA Creations:** carries Anthill Creations' legal name and description in the directory. Fix at source.
7. **RightWalk founders:** the directory says "Women & Men"; programme records say 2 women founders. The dashboard uses 2 women.
8. **RightWalk public funds:** its own description claims "$2.2Bn+"; the book uses $500M (₹4,750 Cr).
9. **Missing inputs:** 2026-27 cohort applications (selectivity 2.18% vs the book's 2.01%); founder totals for N/12 and 2026-27; N/12 grant and funds raised; the source of the ₹136 Cr catalytic capital; ₹988.84 Cr vs ₹990.71 Cr (which is final); the impact-by-area adjustment rules.
10. **Courtrooms:** to show "25% of India's courtrooms" as a calculation, the national courtroom total is needed.
11. **Fields to add to the register:**
    - "First institutional funder?" (for the first-cheque tile)
    - headcount history (for team growth before 2026)
    - legal form; registrations; revenue split; relationship owner; programme goals; funding rounds
12. **Admin "link these two measures as the same" action:** not built yet. Measures are flagged as possible matches but can't yet be confirmed in the app.

---

## 11. Commands

```bash
npm install
# demo mode with the workbook (PGlite, no Supabase needed)
DEMO_MODE=true REGISTER_XLSX=./SocEnt360_Master_Register_with_Catalysts_Data.xlsx npm run dev
# then open /login and choose a role
# tests (16): numbers vs the approved images, history rules, roles
REGISTER_XLSX=./SocEnt360_Master_Register_with_Catalysts_Data.xlsx npx vitest run tests/dashboard.test.ts
npx tsc --noEmit -p .
npm run build
# command-line import into a real database (adds to history)
DATABASE_URL=postgres://... npm run register:import -- ./SocEnt360_Master_Register_with_Catalysts_Data.xlsx
```

---

## 12. Next steps in order

1. `npm install`, `npx tsc --noEmit`, `npm run build`. The final layout fixes haven't been through a full build yet.
2. Run demo mode and screenshot `/overview`, `/impact`, `/impact?sector=health_wellbeing`, `/impact?sector=education_learning`, `/organisations` and a profile (search "RWF"). Do it as Admin and as a the^delta user. Compare each with `approved-mockups.zip`. Check that there's no dark frame around the page, sector-chart labels aren't clipped, heatmap headings are readable, headline values don't wrap, and the profile sections aren't clipped.
3. Check the role views: viewers must see no organisation-level figures, no contacts and no founder names in awards.
4. Deploy (section 13), then import the workbook from Settings › Import register (check first, then import).
5. Work through the open questions in section 10 with the user, one page at a time.

---

## 13. Deployment (Supabase + Vercel)

1. **Supabase:** create a project (earlier choice: name "socent360", region Mumbai ap-south-1). In the SQL editor, run `supabase/migrations/0001_schema.sql`, then `0002_register.sql`.
2. **Copy** the Project URL (base URL only, with no path; a pasted path once caused "Invalid path specified in request URL") and the anon key. Copy the database connection string for server queries as `DATABASE_URL`.
3. **Email:** Supabase's built-in email has a low sending limit. Either turn off "Confirm email" or create users manually.
4. **Vercel:** import the repository and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `DATABASE_URL`. Never set `DEMO_MODE` in production (the app refuses to start if it is).
5. **First user:** the first person to sign up becomes Admin. Later sign-ups wait as "pending" until an Admin gives them a role (Settings › Users and roles).
6. **Import:** an Admin imports the workbook at Settings › Import register. Later workbooks add to history and never overwrite; conflicts go to Settings › Data conflicts; any import can be undone.

---

## 14. Earlier work (for context only; superseded)

- **A vanilla-JS app** on Supabase / Vercel (`socent360-repo.zip`), replaced by Next.js.
- **`socent360-v2`:** a Next.js rebuild of the Overview with a 30-metric engine and seed data (61 tests). Superseded by the register-based app.
- **`socent360-v3`:** the current app (`socent360-code.zip`).
- **The consolidated workbook** was built with Python (`build.py` and `common.py` in the earlier session). It includes START HERE, BOOK HEADLINES (calculated vs published), DATA GAPS, CHANGE LOG and the SRC BOOK copies.

---

## 14. Changes of 11 Dec 2026 (feedback of 3 Dec + data audit)

- **Overview headline is catalytic capital** (₹136.05 Cr, `data/catalytic-capital.json`, Subhashree's table of 11 Dec 2026), flagged "awaiting confirmation" with its five open points. Capital disbursed is now a tile; the first-cheque tile is removed (parked).
- **Money**: ₹ crore, 2 decimals everywhere; US$ at the RBI/FBIL reference rate in `data/fx.json` (₹92.554, 8 Dec 2026). Change that file to move the rate.
- **Programme radio buttons** on every tab; sector moved to the filter row. New filters: **funder** (donor on each grant) and **participant group** (only where a cohort book or the Catalysts book names the group; the sentence is kept as evidence).
- **One sector per organisation** (Catalysts sector; 67 marked provisional) plus **see also** from the July 2026 submission's tick-boxes, never counted in sector totals.
- **Cohort table** on the Overview (register dates only, as decided); multiplier chart labelled by cohort name. N/7 and N/T1–T3 have no name or dates in the register; D/1 is not in the register.
- **Impact**: per-rupee card and "states reached" tile removed; "who alumni serve" card added.
- **Data audit** (`data/audit-2026-12-11.json`): document-proven fixes applied as team corrections; 44 findings with another value start as conflicts (Settings › Data conflicts); the rest are open issues. Profiles show "being checked"; Settings › Data audit lists everything. Panaah's register row carried Online Saathi's details; corrected from its MoU.
