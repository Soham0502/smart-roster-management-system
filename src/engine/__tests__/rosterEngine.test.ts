import { describe, expect, it } from 'vitest';
import { createSeedDataset } from '../../data/seedData';
import { buildMonthOperatingCalendar, evaluateProcessCalendarDay, getDayOfWeek } from '../calendarRules';
import { validateRoster } from '../conflictValidator';
import { generateMonthlyRoster } from '../rosterGenerator';

describe('Seed Dataset Integrity', () => {
  it('contains realistic pods, >=30 employees, and ~80/20 single vs multi-employee brands', () => {
    const dataset = createSeedDataset();

    expect(dataset.pods.length).toBe(5);
    expect(dataset.employees.length).toBeGreaterThanOrEqual(32);
    expect(dataset.employees.length).toBeLessThanOrEqual(36);
    expect(dataset.brands.length).toBeGreaterThanOrEqual(15);
    expect(dataset.brands.length).toBeLessThanOrEqual(20);

    const empIds = new Set(dataset.employees.map((e) => e.id));
    const podIds = new Set(dataset.pods.map((p) => p.id));
    const brandIds = new Set(dataset.brands.map((b) => b.id));
    const procIds = new Set(dataset.processes.map((p) => p.id));

    // Distinct pod leads
    const leadIds = new Set(dataset.pods.map((p) => p.podLeadId));
    expect(leadIds.size).toBe(dataset.pods.length);
    for (const leadId of leadIds) {
      expect(empIds.has(leadId)).toBe(true);
    }

    for (const emp of dataset.employees) {
      expect(podIds.has(emp.podId)).toBe(true);
    }

    for (const proc of dataset.processes) {
      expect(brandIds.has(proc.brandId)).toBe(true);
    }

    for (const asg of dataset.assignments) {
      expect(empIds.has(asg.employeeId)).toBe(true);
      expect(brandIds.has(asg.brandId)).toBe(true);
      expect(procIds.has(asg.processId)).toBe(true);
    }

    for (const ovr of dataset.availabilityOverrides) {
      expect(empIds.has(ovr.employeeId)).toBe(true);
    }

    // ~80% single-employee brands, ~20% multi-employee brands (2-3 employees)
    const empsByBrand = new Map<string, Set<string>>();
    for (const b of dataset.brands) empsByBrand.set(b.id, new Set());
    for (const asg of dataset.assignments) empsByBrand.get(asg.brandId)?.add(asg.employeeId);

    const singleCount = [...empsByBrand.values()].filter((s) => s.size === 1).length;
    const multiCount = [...empsByBrand.values()].filter((s) => s.size >= 2 && s.size <= 3).length;

    expect(singleCount).toBe(16);
    expect(multiCount).toBe(4);
    expect(singleCount / dataset.brands.length).toBeCloseTo(0.8, 2);
  });
});

describe('Calendar Rules Engine', () => {
  it('distinguishes 365_DAYS, DAILY_EXCEPT_HOLIDAYS, SUN_AND_HOLIDAYS_OFF, CUSTOM, and process overrides', () => {
    const dataset = createSeedDataset();
    const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
    const procMap = new Map(dataset.processes.map((p) => [p.id, p]));

    // 2026-12-06 is Sunday; 2026-12-25 is Christmas (Friday)
    expect(getDayOfWeek('2026-12-06')).toBe(0);
    expect(getDayOfWeek('2026-12-25')).toBe(5);

    // 365_DAYS: SoleCraft Co. CS is open on Sunday and Dec 25
    const soleCraft = brandMap.get('brand-02')!;
    const soleCs = procMap.get('proc-02-cs')!;
    expect(evaluateProcessCalendarDay('2026-12-06', soleCraft, soleCs).isOpen).toBe(true);
    expect(evaluateProcessCalendarDay('2026-12-25', soleCraft, soleCs).isOpen).toBe(true);

    // DAILY_EXCEPT_HOLIDAYS: Velvet & Clay CS open on Sunday, closed on Dec 25
    const velvet = brandMap.get('brand-05')!;
    const velvetCs = procMap.get('proc-05-cs')!;
    expect(evaluateProcessCalendarDay('2026-12-06', velvet, velvetCs).isOpen).toBe(true);
    const velvetXmas = evaluateProcessCalendarDay('2026-12-25', velvet, velvetCs);
    expect(velvetXmas.isOpen).toBe(false);
    expect(velvetXmas.closedReason).toBe('HOLIDAY');

    // SUN_AND_HOLIDAYS_OFF: Loom & Linen closed Sunday and Dec 25
    const loom = brandMap.get('brand-01')!;
    const loomCs = procMap.get('proc-01-cs')!;
    expect(evaluateProcessCalendarDay('2026-12-06', loom, loomCs).closedReason).toBe('SUNDAY_OFF');
    expect(evaluateProcessCalendarDay('2026-12-25', loom, loomCs).closedReason).toBe('HOLIDAY');

    // Process override & minStaffingByDayType: Verve Athleisure (365_DAYS) -> CS open (2 weekday / 1 weekend), NDR closed Sunday & holiday
    const verve = brandMap.get('brand-17')!;
    const verveCs = procMap.get('proc-17-cs')!;
    const verveNdr = procMap.get('proc-17-ndr')!;
    expect(evaluateProcessCalendarDay('2026-12-07', verve, verveCs).requiredStaffing).toBe(2); // Monday
    expect(evaluateProcessCalendarDay('2026-12-06', verve, verveCs).requiredStaffing).toBe(1); // Sunday
    expect(evaluateProcessCalendarDay('2026-12-06', verve, verveNdr).isOpen).toBe(false);
    expect(evaluateProcessCalendarDay('2026-12-25', verve, verveNdr).isOpen).toBe(false);

    // CUSTOM rule: Roast & Ritual extraClosedDates includes 2026-12-31
    const roast = brandMap.get('brand-14')!;
    const roastCs = procMap.get('proc-14-cs')!;
    const dec31 = evaluateProcessCalendarDay('2026-12-31', roast, roastCs);
    expect(dec31.isOpen).toBe(false);
    expect(dec31.closedReason).toBe('EXTRA_CLOSED_DATE');
  });
});

describe('Roster Generator & Constraint Validator', () => {
  it('generates deterministic rosters across repeated runs', () => {
    const dataset = createSeedDataset();
    const run1 = generateMonthlyRoster('2026-12', dataset);
    const run2 = generateMonthlyRoster('2026-12', dataset);

    expect(run1).toEqual(run2);
    expect(run1.summary.totalDays).toBe(31);
  });

  it('detects planned leave collision, insufficient staffing, overlapping load, weekly shift cap, and preference warnings', () => {
    const dataset = createSeedDataset();
    const result = generateMonthlyRoster('2026-12', dataset);

   // 1. emp-06 planned leave on Dec 10-11 -> Pass 2 AUTO_BACKUP covers SoleCraft Co.
    const dec10SoleEntries = result.entries.filter(
      (e) => e.date === '2026-12-10' && e.brandId === 'brand-02',
    );
    expect(
      dec10SoleEntries.some((e) => e.status === 'WORKING' && e.isAutoBackup === true),
    ).toBe(true);

    const dec10Sole = result.conflicts.filter(
      (c) => c.date === '2026-12-10' && c.brandId === 'brand-02',
    );
    expect(
      dec10Sole.some((c) => c.category === 'UNCOVERED_BRAND' && c.severity === 'HARD_CONFLICT'),
    ).toBe(false);

    // Ensure emp-06 is NOT scheduled WORKING on Dec 10
    expect(
      result.entries.some((e) => e.date === '2026-12-10' && e.employeeId === 'emp-06' && e.status === 'WORKING'),
    ).toBe(false);
    expect(
      result.entries.some(
        (e) => e.date === '2026-12-10' && e.employeeId === 'emp-06' && e.status === 'PLANNED_LEAVE',
      ),
    ).toBe(true);

   // 2. Verve Athleisure CS: Dec 01 (Tue) & Dec 15 (Tue + COMP_OFF) -> Pass 2 AUTO_BACKUP covers both
    expect(
      result.entries.some(
        (e) =>
          e.date === '2026-12-01' &&
          e.processId === 'proc-17-cs' &&
          e.status === 'WORKING' &&
          e.isAutoBackup === true,
      ),
    ).toBe(true);
    expect(
      result.conflicts.some(
        (c) =>
          c.date === '2026-12-01' &&
          c.processId === 'proc-17-cs' &&
          c.category === 'INSUFFICIENT_STAFFING' &&
          c.severity === 'COVERAGE_GAP',
      ),
    ).toBe(false);
    expect(
      result.entries.some(
        (e) =>
          e.date === '2026-12-15' &&
          e.processId === 'proc-17-cs' &&
          e.status === 'WORKING' &&
          e.isAutoBackup === true,
      ),
    ).toBe(true);
    expect(
      result.conflicts.some(
        (c) =>
          c.date === '2026-12-15' &&
          c.processId === 'proc-17-cs' &&
          c.category === 'UNCOVERED_PROCESS' &&
          c.severity === 'HARD_CONFLICT',
      ),
    ).toBe(false);

    // 3. emp-25 assigned to brand-11 & brand-12 with maxConcurrentBrands=1 -> OVERLAPPING_LOAD
    expect(
      result.conflicts.some(
        (c) => c.employeeId === 'emp-25' && c.category === 'OVERLAPPING_LOAD' && c.severity === 'HARD_CONFLICT',
      ),
    ).toBe(true);

    // 4. emp-13 maxWeeklyShifts=5 on 6-day brand-07 -> RULE_VIOLATION
    expect(
      result.conflicts.some(
        (c) => c.employeeId === 'emp-13' && c.category === 'RULE_VIOLATION' && c.severity === 'HARD_CONFLICT',
      ),
    ).toBe(true);

    // 5. emp-07 defaultWeeklyOffDay=0 vs preferredOffDays=[6] -> SOFT_WARNING PREFERENCE_VIOLATION
    expect(
      result.conflicts.some(
        (c) =>
          c.employeeId === 'emp-07' &&
          c.category === 'PREFERENCE_VIOLATION' &&
          c.severity === 'SOFT_WARNING',
      ),
    ).toBe(true);

    // 6. emp-24 FORCE_AVAILABLE on Dec 16 (Wednesday off) -> works Dec 16 + soft comp-off reminder
    expect(
      result.entries.some(
        (e) => e.date === '2026-12-16' && e.employeeId === 'emp-24' && e.status === 'WORKING',
      ),
    ).toBe(true);
    expect(
      result.conflicts.some(
        (c) =>
          c.date === '2026-12-16' &&
          c.employeeId === 'emp-24' &&
          c.category === 'PREFERENCE_VIOLATION' &&
          c.severity === 'SOFT_WARNING',
      ),
    ).toBe(true);
  });

  it('flags manually injected hard rule violations in validateRoster', () => {
    const dataset = createSeedDataset();
    const cal = buildMonthOperatingCalendar('2026-12', dataset.brands, dataset.processes);
    const result = generateMonthlyRoster('2026-12', dataset);

    // Inject an illegal WORKING entry for emp-05 on Christmas holiday (brand-01 closed)
    const tamperedEntries = [
      ...result.entries,
      {
        id: 'tampered-xmas',
        month: '2026-12',
        date: '2026-12-25',
        employeeId: 'emp-05',
        brandId: 'brand-01',
        processId: 'proc-01-cs',
        status: 'WORKING' as const,
      },
    ];

    const conflicts = validateRoster('2026-12', dataset, cal, tamperedEntries);
    expect(
      conflicts.some(
        (c) =>
          c.date === '2026-12-25' &&
          c.employeeId === 'emp-05' &&
          c.category === 'RULE_VIOLATION' &&
          c.severity === 'HARD_CONFLICT',
      ),
    ).toBe(true);
  });
});
