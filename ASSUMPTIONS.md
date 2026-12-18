# Smart Roster Management System — Scheduling & Data Assumptions

This document captures all domain, calendar, scheduling, and validation assumptions made where the Day 1 specification left design choices open-ended.

---

## 1. Calendar, Timezone, and Week Boundaries
- **UTC Calendar Math (No Local Timezone Drift):** All `YYYY-MM` and `YYYY-MM-DD` strings are parsed and evaluated strictly in UTC (`Date.UTC`, `getUTCDay()`). This guarantees deterministic day-of-week and month-length calculations regardless of the browser's or server's local timezone.
- **Calendar Week Definition:** A week runs **Sunday (`0`) through Saturday (`6`)** (`getWeekKey` maps any date to that week's Sunday ISO date). `maxWeeklyShifts` is evaluated per Sunday–Saturday calendar week within the generated month.
  - *Tradeoff:* Partial weeks at the start/end of a month only count working days inside that month in Day 1; cross-month lookback can be added later if needed.

---

## 2. Brand vs. Process Operating Rules & Holiday Overrides
- **Separation of Operating Calendar and Employee Schedule:**
  - `calendarRules.ts` (`OperatingCalendarDay`) answers: *"Is Brand B / Process P open on Date D, and how many associates are required?"*
  - `rosterGenerator.ts` (`RosterEntry`) answers: *"What is Employee E doing on Date D (or which required brand/process slot is `UNCOVERED`)?"*
- **Process Override Precedence:**
  - If a `Process` specifies `operatingRuleOverride`, it completely overrides the parent `Brand`'s `operatingRule` for that process (e.g., *Verve Athleisure* operates `365_DAYS` for `CS`/`ACC`, while its `NDR` process overrides to `SUN_AND_HOLIDAYS_OFF` due to courier partner closures).
  - If `operatingRuleOverride === 'CUSTOM'`, `customOperatingConfigOverride` is used (falling back to the brand's `customOperatingConfig` if omitted).
- **Holiday Semantics:**
  - `Brand.holidays` is a list of `YYYY-MM-DD` strings.
  - `365_DAYS`: Ignores `Brand.holidays` and Sundays; always open (`isOpen = true`).
  - `DAILY_EXCEPT_HOLIDAYS`: Open all 7 days of the week except dates in `Brand.holidays`.
  - `SUN_AND_HOLIDAYS_OFF`: Closed every Sunday (`dayOfWeek === 0`) and on every date in `Brand.holidays`.
  - `CUSTOM`: Evaluates in strict order: `extraOpenDates` (forces open) -> `extraClosedDates` (forces closed) -> `closedDaysOfWeek` -> `observeHolidays && isHoliday`.
- **Minimum Staffing Resolution (`minStaffingByDayType`):**
  - When `isOpen === false`, `requiredStaffing` is `0`.
  - When `isOpen === true`, resolution checks: `holiday` (if date is in `Brand.holidays`) -> `sunday` -> `saturday` -> `weekend` (for Sat/Sun) -> `weekday` -> fallback `minStaffingDefault` (default `1` in seed processes unless configured higher, e.g. `2` for shared `CS` queues).

---

## 3. Availability Overrides: Leave, Comp-Off, Unavailability, Force-Available
- **Blocking Overrides (`PLANNED_LEAVE`, `COMP_OFF`, `UNAVAILABLE`):**
  - Treated as **hard non-working blocks**. An employee cannot be scheduled `WORKING` on a date with any of these overrides.
  - Behaviorally, `PLANNED_LEAVE`, `COMP_OFF`, and `UNAVAILABLE` all remove the employee from daily capacity, while preserving distinct `RosterStatus` values for operational reporting and payroll/leave tracking.
  - If multiple blocking overrides exist for the same employee/date, precedence is `PLANNED_LEAVE` > `COMP_OFF` > `UNAVAILABLE`.
- **`FORCE_AVAILABLE` Override:**
  - Overrides the employee's `defaultWeeklyOffDay` (allowing them to work on their normal weekly off, e.g., during a peak sale launch) and bypasses `maxWeeklyShifts` if explicitly forced on a day.
  - **Does NOT override** `PLANNED_LEAVE`, `COMP_OFF`, or `UNAVAILABLE`; if both exist on the same date, the blocking override wins and a `HARD_CONFLICT` (`RULE_VIOLATION`) is emitted.
  - Triggers a `SOFT_WARNING` (`PREFERENCE_VIOLATION`) reminding ops leads to grant a compensatory off (`COMP_OFF`).

---

## 4. Employee Roles, Multi-Brand Prioritization, and Shift Caps
- **Dedicated Pod Leads:** Employees with `role: 'POD_LEAD'` and no brand-specific `Assignment` rows are scheduled as `WORKING` with `brandId: null, processId: null` (`Pod Lead Oversight & Escalations`) on their non-off/non-leave days, while still respecting `defaultWeeklyOffDay`, overrides, and `maxWeeklyShifts`.
- **Brand Closed Day for Assigned Employees:** If an employee is not on leave and not on their `defaultWeeklyOffDay`, but *all* of their assigned brand/processes are closed on that date (e.g., a public holiday or Sunday closed brand), their `RosterEntry` status is `HOLIDAY` with the closure reason in `notes`.
- **Multi-Brand Day Prioritization (`maxConcurrentBrands`):**
  - An employee's open assignments on a given date are sorted deterministically by: `isPrimary` (`true` first) -> `brandId` ascending -> `processId` ascending.
  - The generator schedules the employee on at most `maxConcurrentBrands` distinct brands per day. Any remaining assigned open brands are **not** silently double-booked; they remain unstaffed (producing `UNCOVERED` entries if no backup exists) and `conflictValidator.ts` emits a `HARD_CONFLICT` (`OVERLAPPING_LOAD`).
- **Weekly Shift Cap (`maxWeeklyShifts`):**
  - Tracked per employee per Sunday–Saturday week. Once an employee reaches `maxWeeklyShifts`, subsequent open days in that week are converted to `WEEKLY_OFF` (`Max weekly shifts reached`), surfacing `UNCOVERED` slots + `RULE_VIOLATION` (`HARD_CONFLICT`) if the brand requires more operating days per week than the employee's cap allows.
- **Multi-Employee Shared Processes:**
  - When multiple employees are assigned to the same process (e.g., *Verve Athleisure CS*, *Aether Audio CS*, *NutriPulse Labs CS*), all available assigned employees work on their scheduled days. Having `actualStaffing > requiredStaffing` is treated as healthy redundancy (no conflict), while `0 < actualStaffing < requiredStaffing` emits `INSUFFICIENT_STAFFING` (`COVERAGE_GAP`).

---

## 5. Hard Constraints vs. Soft Constraints
- **Hard Constraints (`HARD_CONFLICT` / `COVERAGE_GAP`):**
  - `UNCOVERED_BRAND` (`HARD_CONFLICT`): An open brand has `0` working employees across all of its open processes.
  - `LEAVE_COVERAGE_COLLISION` (`HARD_CONFLICT`): Leave, comp-off, or unavailability leaves an open brand/process with `0` coverage, or a `WORKING` entry directly collides with a blocking override.
  - `UNCOVERED_PROCESS` (`HARD_CONFLICT` if caused by leave/comp-off, `COVERAGE_GAP` if caused by weekly off / capacity): A specific open process has `0` working employees while the brand has coverage elsewhere.
  - `INSUFFICIENT_STAFFING` (`COVERAGE_GAP`): A process has at least 1 working employee, but fewer than `requiredStaffing`.
  - `OVERLAPPING_LOAD` (`HARD_CONFLICT`): Employee scheduled or assigned to more concurrent open brands than `maxConcurrentBrands`.
  - `RULE_VIOLATION` (`HARD_CONFLICT`): Working on a closed brand/process day, conflicting overrides on the same day, or exceeding / hitting `maxWeeklyShifts`.
- **Soft Constraints (`SOFT_WARNING`):**
  - `PREFERENCE_VIOLATION`: Scheduled `defaultWeeklyOffDay` does not match `preferredOffDays`, or employee is working on their `defaultWeeklyOffDay` via `FORCE_AVAILABLE`.
  - `OVERLAPPING_LOAD` (`SOFT_WARNING`): Employee actively covers `>= 3` processes across `>= 2` brands on the same shift (high context-switching load).

---

## 6. Seed Dataset Composition (`src/data/seedData.ts`)
- **32 Employees across 5 Pods:** 5 `POD_LEAD`s (1 per pod) + 27 `ASSOCIATE`s.
- **20 D2C Brands:**
  - **16 brands (80%)** have exactly **1 dedicated employee** handling all processes for that brand (15 associates; 1 associate covers 2 brands to demonstrate `maxConcurrentBrands` overlap detection).
  - **4 brands (20%)** have **3 employees** each, demonstrating both separate-process specialization (*Kora Botanicals*) and shared-process queues (*Verve Athleisure*, *Aether Audio*, *NutriPulse Labs*).
- **Built-in Demonstration Edge Cases (`2026-12` & `2027-01`):**
  - `emp-06` (`SoleCraft Co.`, `365_DAYS`) on `PLANNED_LEAVE` (`2026-12-10`–`11`) -> `UNCOVERED_BRAND` + `LEAVE_COVERAGE_COLLISION`.
  - `emp-02` (`Verve Athleisure CS`) on `COMP_OFF` (`2026-12-15` Tuesday) while `emp-03` has Tuesday weekly off -> `0/2` `UNCOVERED_PROCESS` + `LEAVE_COVERAGE_COLLISION`; other Tuesdays show `1/2` `INSUFFICIENT_STAFFING`.
  - `emp-25` assigned to both `VoltEdge Accessories` and `PixelDock Gear` with `maxConcurrentBrands: 1` -> `OVERLAPPING_LOAD` + `UNCOVERED_BRAND`.
  - `emp-13` (`DewDrop Organics`, 6-day Mon–Sat ops) with `maxWeeklyShifts: 5` -> Saturday `RULE_VIOLATION` + `UNCOVERED_BRAND`.
  - `emp-07` (`Velvet & Clay`) with `defaultWeeklyOffDay: 0` vs `preferredOffDays: [6]` -> `PREFERENCE_VIOLATION` (`SOFT_WARNING`).
  - `emp-24` (`Aether Audio`) with `FORCE_AVAILABLE` on `2026-12-16` (Wednesday weekly off) -> works peak day + comp-off reminder warning.
  - `Roast & Ritual` uses `CUSTOM` operating rule closing `2026-12-31`.

---

## 7. Determinism
- All entity lists are sorted deterministically by `id` (and assignments by `isPrimary`, `brandId`, `processId`) before generation and validation.
- `generateMonthlyRoster` produces identical `OperatingCalendarDay[]`, `RosterEntry[]`, `ConflictItem[]`, and `RosterGenerationSummary` on repeated runs for the same `month` and `RosterDataset`.
