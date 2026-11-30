# SocEnt 360 · Portfolio Intelligence & Impact Dashboard

the^delta's portfolio dashboard: **Overview**, **Impact** and **Organisations** (built one page at a time; Overview is complete).
Every figure is calculated from the imported **SocEnt360 Reconciliation Control Workbook**; nothing is typed in.

| Where | What |
|---|---|
| **GitHub** | This folder (private repository). The workbook and any organisation data are **not** kept in the repository. |
| **Supabase** | The database (run `supabase/migrations/0001_schema.sql`, then `0002_register.sql`) and Google sign-in. |
| **Vercel** | Builds from GitHub and hosts the site (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL`). |

## Updating the data

1. Update the reconciliation workbook as usual.
2. In SocEnt 360: **Settings › Import register** (Admin) › choose the file › **Check the workbook**.
3. SocEnt 360 checks it against the workbook's own **SELECTED PORTFOLIO KPI REGISTER** (153 organisations, 153 canonical IDs, seven thematic areas, funding totals, July 2026 coverage, employees, participants, operating geography). If every check passes, **Import it**. The whole register is replaced in one transaction; organisation links stay the same.

Command line alternative: `DATABASE_URL=... npm run register:import -- path/to/workbook.xlsx`

## How the workbook is used

| Dashboard element | Source sheet | Rule (from DASHBOARD DATA RULES) |
|---|---|---|
| Organisations | ORGANISATION DIRECTORY | 153 canonical IDs (ORG-001…153); aliases, programme rows and transactions never create organisations |
| Thematic area | Directory · Sector / thematic area + provenance | Seven Catalysts for Change names; 86 profile-backed, 67 outside the book flagged for review |
| Programmes | Directory memberships, Key Metrics cohorts, PROGRAMME PARTICIPATION, programme grants | Incubator, Accelerator, Pragati AI for Impact (five variants), Launchpad, Meri Mitti. Meta exit / AIC / Other grants are funding streams |
| Cohorts | COHORT TIMELINE + Key Metrics codes + PROGRAMME PARTICIPATION | Exact timeline aliases; N/7, N/T1–N/T3 kept distinct; grant-tracker cohort labels are **not** used for membership |
| Funding | FUNDING TXN AUDIT | 265 portfolio-confirmed transactions; disbursed and approved kept separate; 9 blank approved stay blank; 18 artefacts excluded |
| Impact | JULY 2026 RAW IMPACT | 45 submissions; participants (life to date, not unique people), full-time and part-time employees summed separately; free-text measures never summed |
| Operating geography | Directory · States currently operating | Explicit state names only; never headquarters; Pan India and other countries shown separately; 52/153 coverage shown |

Historical headlines (₹86.5 Cr benchmark, April 2025 Key Metrics, Catalysts for Change book figures) appear only as labelled reference, never added to the figures.

## Filters

Thematic area, programme, cohort, operating state and organisation combine. A programme or cohort filter narrows organisations to members **and** funding to that programme's transactions (cohort: transactions recorded against that cohort). The single portfolio transaction whose organisation identity is pending (₹10 lakh) counts only when no filter is applied.

## Roles

Admin and Program Team see organisation-level detail in drill-down lists; Other Nudge users and the^delta users see portfolio totals and organisation names only (enforced on the server). Only Admins can import.

## Running locally

```bash
npm install
DEMO_MODE=true REGISTER_XLSX=~/path/to/workbook.xlsx npm run dev      # in-process Postgres, no Supabase needed
REGISTER_XLSX=~/path/to/workbook.xlsx npm test                        # checks against the real workbook
```

Map: states are drawn as an equal-sized tile map so that no boundaries are depicted.

## SocEnt 360 dashboard (Overview, Impact, Organisations)

**History is never overwritten.** Every value is a dated, sourced reading.
- Re-importing the same workbook changes nothing.
- New periods (e.g. a December 2026 update) are added beside earlier readings; growth charts use them all.
- A different value for the same organisation, measure, period and source is kept as a **conflict**; the dashboard keeps the current value until an Admin decides in **Settings › Data conflicts**. The other value stays in the history.
- Identity details (description, website, contacts) show the newest value; earlier ones are kept.
- Every import is logged in **Settings › Import register** and can be undone (only what that import added is removed).

**Import:** Settings › Import register (check, then import), or `DATABASE_URL=... npm run register:import -- SocEnt360_Master_Register_with_Catalysts_Data.xlsx`.
Team-confirmed facts not in the workbook (aliases such as RWF and SSS, founder identity counts, public-funds exclusions) are in `data/confirmed-corrections.json` and import as readings with that file as their source.

**Roles:** Admin and Program Team see everything. Other Nudge users and the^delta users see portfolio totals and organisation names only.

**Tests:** `REGISTER_XLSX=path/to/workbook.xlsx npx vitest run` (numbers vs approved designs, history rules, roles).
