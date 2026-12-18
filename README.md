# Smart Roster Management System

A deterministic, browser-based monthly rostering, constraint validation, and post-generation simulation platform for D2C Customer Experience and Operations teams managing **Customer Support (CS)**, **Abandoned Cart Conversions (ACC)**, **Retention**, **Non-Delivery Report management (NDR)**, and **Catalog Ops**. Built with **React + TypeScript + Vite + Tailwind CSS** with `localStorage` persistence (`smart-roster-dataset-v1`), the system separates brand/process operating calendars from individual employee schedules so operations leads can generate monthly rosters, inspect hard vs. soft conflicts, simulate sudden unavailability, and export schedules to CSV without backend setup.

---

## Live Demo & Login Info

- **Live Demo:** https://smart-roster-management-system-one.vercel.app/
- **Login:** No login or authentication is required — the app opens on an overview landing page (`LandingPage`) and loads directly with a pre-seeded 32-employee / 20-brand operational dataset.

---

## Key Features Implemented

- **Landing Overview (`LandingPage.tsx`):** Summarizes live dataset metrics and coverage health with one-click entry into the **Roster** workspace or directly into **What-if** post-generation scenarios.
- **Seven Operational Views:**
  - **Roster (`CompanyView.tsx`):** Full monthly schedule matrix grouped by Pod across all employees, with a daily Hard/Gap alert counter row, pod/name filtering, and click-to-edit day cells.
  - **Pods (`PodView.tsx`):** Pod summary cards (Pod Lead, member count, brands, conflict counts), pod member monthly grid, and pod-scoped alerts with backup lookup.
  - **Brands (`BrandView.tsx`):** Searchable brand directory (distinguishing single-resource vs. multi-employee brands), operating rules, holidays, assigned staff, and daily `Actual / Required` staffing grids.
  - **Processes (`ProcessView.tsx`):** Cross-brand queue views (`CS`, `ACC`, `Retention`, `NDR`, `Catalog Ops`) highlighting process-level `operatingRuleOverride`s and staffing deficits.
  - **People (`EmployeeView.tsx`):** Employee directory, personal constraint summary, monthly status breakdown (`WORKING`, `WEEKLY_OFF`, `HOLIDAY`, `PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`), inline assignment add/remove, and interactive monthly calendar.
  - **Plan changes (`AssignmentsManagerView.tsx`):** Full CRUD for `Assignment`s (with Primary/Secondary toggling) and `AvailabilityOverride`s (`PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`, `FORCE_AVAILABLE`) with instant re-validation.
  - **Setup (`SetupView.tsx`):** Manage core `Pod`, `Employee`, `Brand`, and `Process` records directly in the browser with confirmation dialogs (`ConfirmDialog`) and toast feedback (`Toast`), persisted to `localStorage`.
- **Conflict & Gap Inspector (`ConflictInspector.tsx`):** Plain-language, filterable sidebar distinguishing mandatory constraints (`HARD_CONFLICT`, `COVERAGE_GAP`) from preference/load warnings (`SOFT_WARNING`). Clicking any alert jumps to the relevant view and highlights the target date, brand, process, pod, or employee.
- **What-If Scenario Bar (`ScenarioBar.tsx`):** One-click post-generation simulations for single-resource brand unavailability (*Glowveda Skin* leave gap) and multi-employee brand unavailability (*NutriPulse Labs* peer absorption vs. gap opening).
- **Backup Recommendations (`DayCellEditorModal.tsx`, `rosterOperations.ts`):** Ranks eligible backup employees (`findFallbackCandidates`) by same-pod alignment, Pod Lead role, matching process experience, weekly-off status, `maxConcurrentBrands`, and `maxWeeklyShifts`, and assigns single-day coverage (`assignBackupForDate`).
- **CSV Export (`csvExport.ts`):** RFC 4180-escaped CSV downloads for both the full monthly roster (`smart-roster-YYYY-MM.csv`) and detected conflicts/gaps (`smart-roster-conflicts-YYYY-MM.csv`).
- **Automated Test Suite (`src/engine/__tests__/`):** 11 Vitest tests covering seed integrity, calendar rules/overrides, determinism, hard/soft constraint validation, live post-gen edits, fallback ranking, scenarios, and CSV export.

---

## Tech Stack & Project Structure

- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), Lucide Icons (`lucide-react`)
- **Testing & Quality:** Vitest 5 (`vitest run`), oxlint (`oxlint`), TypeScript (`tsc -b`)
- **Persistence:** Client-side `localStorage` (`smart-roster-dataset-v1`) with one-click **Reset Seed**

```text
src/
├── domain/
│   └── types.ts                         # Core entities, rules, entries, and ConflictItem types
├── data/
│   └── seedData.ts                      # 32-employee, 5-pod, 20-brand seed dataset + createSeedDataset()
├── engine/
│   ├── calendarRules.ts                 # UTC date math, OperatingRule & minStaffingByDayType evaluation
│   ├── rosterGenerator.ts               # Deterministic monthly roster generator
│   ├── conflictValidator.ts             # Mandatory (HARD_CONFLICT/COVERAGE_GAP) vs SOFT_WARNING validator
│   ├── rosterOperations.ts              # Live edits, fallback candidate ranking, backup assignment, scenarios
│   ├── csvExport.ts                     # RFC 4180 roster & conflict CSV builders
│   └── __tests__/
│       ├── rosterEngine.test.ts         # Calendar, generator, determinism & validator tests
│       └── rosterOperations.test.ts     # Live edit, fallback ranking, scenarios & CSV tests
├── components/
│   ├── LandingPage.tsx                  # Pre-seeded overview & entry screen
│   ├── KpiBar.tsx                       # Headcount, brand split, coverage health & alert KPIs
│   ├── ScenarioBar.tsx                  # Post-generation What-if scenario controls
│   ├── ConflictInspector.tsx            # Filterable conflict/gap sidebar with jump-to-context
│   ├── DayCellEditorModal.tsx           # Live override editor & ranked backup candidate picker
│   ├── rosterUiHelpers.ts               # Status badges, day labels & day summary helpers
│   ├── ui/
│   │   ├── ConfirmDialog.tsx            # Destructive action confirmation modal
│   │   └── Toast.tsx                    # Non-blocking action feedback toast
│   └── views/
│       ├── CompanyView.tsx              # Roster (company-wide pod-grouped matrix)
│       ├── PodView.tsx                  # Pods view
│       ├── BrandView.tsx                # Brands view
│       ├── ProcessView.tsx              # Processes view
│       ├── EmployeeView.tsx             # People view
│       ├── AssignmentsManagerView.tsx   # Plan changes (assignments & overrides)
│       └── SetupView.tsx                # Setup (CRUD for pods, employees, brands, processes)
└── App.tsx                              # Workspace shell, state orchestration & localStorage sync
```

---

## Local Setup & Verification Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run unit & integration tests
npx vitest run

# Run static linter
npx oxlint

# Type-check and build production bundle
npx vite build
```

- **Environment Variables (`.env.example`):** None required. The app runs 100% client-side with pre-loaded seed data and zero external API keys or database connections.

---

## Data & Assumptions

### Exact Seed Dataset Counts (`src/data/seedData.ts`)
- **Pods:** `5` Pods (`Alpha`, `Beta`, `Gamma`, `Delta`, `Epsilon`), each with a distinct `POD_LEAD`.
- **Employees:** `32` Employees (`5` Pod Leads + `27` Associates).
- **Brands:** `20` D2C Brands:
  - **16 single-employee brands (80%):** 1 dedicated associate handles all processes for that brand (`brand-01` through `brand-16`, including `emp-25` intentionally assigned to both `brand-11` and `brand-12` to demonstrate an overlapping-load conflict).
  - **4 multi-employee brands (20%):** `3` employees each (`Verve Athleisure`, `Kora Botanicals`, `Aether Audio`, `NutriPulse Labs`), covering both separate-process specialists and shared `CS` queues.
- **Processes:** `49` Process records across `CS`, `ACC`, `Retention`, `NDR`, and `Catalog Ops` (`minStaffingDefault: 1`, or `2` with `minStaffingByDayType: { weekday: 2, weekend: 1, holiday: 1 }` for shared `CS` queues).
- **Assignments & Overrides:** `54` `Assignment` rows and `8` `AvailabilityOverride` rows spanning `2026-12` and `2027-01`.
- **Operating Rules:** Mix of `SUN_AND_HOLIDAYS_OFF` (11 brands), `DAILY_EXCEPT_HOLIDAYS` (4 brands), `365_DAYS` (4 brands), and `CUSTOM` (1 brand — *Roast & Ritual* closing `2026-12-31`), plus process-level `SUN_AND_HOLIDAYS_OFF` overrides on *Verve Athleisure NDR* and *Aether Audio Catalog Ops*.
- **Public Holidays:** `2026-12-25` (Christmas), `2027-01-01` (New Year's Day), `2027-01-26` (Republic Day), plus `2026-12-26` on *ThreadTheory* and *Kora Botanicals*.
- **Weekly Off & Shift Limits:** Staggered `defaultWeeklyOffDay` (`0–6`), `maxWeeklyShifts: 6` (with `emp-13` set to `5` to demonstrate a 6-day brand shift-cap conflict), and `maxConcurrentBrands: 1` for most associates / `2` for Pod Leads and `emp-04`.

### Scheduling Assumptions (`ASSUMPTIONS.md`)
- All `YYYY-MM` and `YYYY-MM-DD` calculations run in **UTC** (`Date.UTC`, `getUTCDay()`) to prevent local timezone drift; calendar weeks run Sunday (`0`) through Saturday (`6`).
- `PLANNED_LEAVE`, `COMP_OFF`, and `UNAVAILABLE` are hard non-working blocks (`PLANNED_LEAVE > COMP_OFF > UNAVAILABLE`); `FORCE_AVAILABLE` overrides `defaultWeeklyOffDay` and `maxWeeklyShifts` but never overrides a blocking leave, emitting a `HARD_CONFLICT` if both exist on the same day.
- Multi-brand days prioritize assignments deterministically by `isPrimary` -> `brandId` -> `processId` up to `maxConcurrentBrands`; excess open brands are left unstaffed and flagged rather than silently double-booked.

---

## Tell Us How You Think

1. **How did you model employees, brands, processes, pods, and their relationships?**
   Entities are normalized in `src/domain/types.ts`: `Pod` groups `Employee`s under a `podLeadId`; `Brand` owns `Process` records (`brandId`) so operating rules and holidays can be set at the brand level and optionally overridden per process (`operatingRuleOverride`, `minStaffingByDayType`). `Assignment` acts as a many-to-many join (`employeeId`, `brandId`, `processId`, `isPrimary`), decoupling team hierarchy from queue coverage and allowing one employee to cover multiple processes or brands. `AvailabilityOverride` stores date-specific exceptions separately from base employee constraints.

2. **How does your system generate a roster and determine whether it satisfies the required constraints?**
   `calendarRules.ts` first builds `OperatingCalendarDay[]` for the month (`isOpen`, `dayType`, `requiredStaffing`). `rosterGenerator.ts` then sorts employees and assignments deterministically, applies blocking overrides and `defaultWeeklyOffDay` (unless `FORCE_AVAILABLE`), enforces `maxWeeklyShifts` and `maxConcurrentBrands`, emits `WORKING`, `WEEKLY_OFF`, `HOLIDAY`, or leave entries, and adds explicit `UNCOVERED` slot entries when actual staffing falls below `requiredStaffing`. Finally, `conflictValidator.ts` (`validateRoster`) independently audits the resulting entries against the operating calendar and employee limits, classifying issues into mandatory (`HARD_CONFLICT`, `COVERAGE_GAP`) and advisory (`SOFT_WARNING`) `ConflictItem`s.

3. **How did you handle the difference between single-resource brands and brands with multiple employees?**
   The engine treats both uniformly through `Process.minStaffingDefault` / `minStaffingByDayType` and `Assignment` rows. For the 16 single-employee brands (80%), one associate holds all `Assignment`s for that brand's processes (`minStaffingDefault: 1`), so any leave or weekly off on an operating day immediately drops staffing from `1/1` to `0/1`. For the 4 multi-employee brands (20%), multiple associates are assigned either to separate processes (*Kora Botanicals*) or shared queues (*Verve Athleisure*, *Aether Audio*, *NutriPulse Labs* `CS` with `minStaffingDefault: 2` on weekdays), allowing staggered weekly offs and peer absorption while still checking per-process minimums.

4. **What happens when an employee manages all processes for a brand but is unavailable on a required working day?**
   In `rosterGenerator.ts`, blocking overrides (`PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`) and weekly offs take precedence over brand demand—the employee is marked with their non-working status rather than silently scheduled. Because no other employee is assigned, `rosterGenerator.ts` emits `UNCOVERED` entries for each open process on that date, and `validateRoster` emits an `UNCOVERED_BRAND` (`HARD_CONFLICT`) plus `LEAVE_COVERAGE_COLLISION` (`HARD_CONFLICT`) if caused by leave/comp-off. In the UI, the manager can click **Suggest Backup** to view ranked fallback candidates from `findFallbackCandidates` and assign a single-day replacement via `assignBackupForDate`.

5. **How does your system handle conflicting requirements or insufficient staffing?**
   It never hides impossible requirements or silently relaxes hard rules. Conflicting same-day overrides (`FORCE_AVAILABLE` + `PLANNED_LEAVE`), working on closed brand days, exceeding `maxWeeklyShifts`, or exceeding `maxConcurrentBrands` emit `HARD_CONFLICT` items. Partial staffing (`0 < actual < required`) emits `INSUFFICIENT_STAFFING` (`COVERAGE_GAP`), while zero staffing on a single process emits `UNCOVERED_PROCESS`. Soft preferences (`preferredOffDays` mismatch, `FORCE_AVAILABLE` on a weekly off, or `>= 3` processes across `>= 2` brands in one shift) are separated as `SOFT_WARNING`s.

6. **Which parts of the process did you automate, and which did you leave under human control? Why?**
   Operating calendar resolution, initial monthly schedule generation, `UNCOVERED` slot detection, full constraint validation, and fallback candidate scoring (`findFallbackCandidates`) are automated because they are deterministic, error-prone to compute manually across 32 employees and 20 brands, and must be consistent. Final reassignment decisions, leave approvals/overrides, `FORCE_AVAILABLE` calls, and structural `Assignment` / `Setup` changes remain under human control—assisted by live re-validation—because deciding whether to pull a Pod Lead, pay out a comp-off, or accept a temporary gap requires operational judgment.

7. **If the company doubled its team and brand count, what would you change about your solution?**
   I would move `RosterDataset` and generated rosters from `localStorage` to a backend API with Postgres persistence, optimistic locking, and audit history so multiple pod leads can collaborate without overwriting each other. On the UI side, I would virtualize the `CompanyView` matrix (64+ rows × 31 columns) and memoize per-date/per-pod lookups incrementally during edits instead of re-scanning all entries on every change, and run `generateMonthlyRoster` in a Web Worker or server job if multi-month batch generation is added.

8. **If you had one additional week to work on this, what would you improve first?**
   First, I would add a **one-click auto-fill / smart weekly-off stagger optimizer** that proposes conflict-free weekly-off rotations and pre-planned Pod Lead float coverage before the month begins. Second, I would add **cross-month week-boundary lookback** so `maxWeeklyShifts` accurately counts shifts in partial weeks spanning month boundaries, along with Playwright end-to-end tests covering the live edit, backup picker, and CSV export flows in a real browser.
