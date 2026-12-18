import type {
  Assignment,
  AvailabilityOverride,
  AvailabilityOverrideType,
  ConflictItem,
  Employee,
  OperatingCalendarDay,
  RosterDataset,
  RosterEntry,
  RosterGenerationResult,
  RosterGenerationSummary,
} from '../domain/types';
import { getDayOfWeek, getMonthDates, getWeekKey } from './calendarRules';
import { validateRoster } from './conflictValidator';
import { generateMonthlyRoster } from './rosterGenerator';

export interface FallbackCandidate {
  employee: Employee;
  podName: string;
  score: number;
  isOnWeeklyOff: boolean;
  isCurrentlyWorkingToday: boolean;
  currentBrandsToday: string[];
  weeklyShiftsUsed: number;
  hasBrandCapacity: boolean;
  hasWeeklyShiftCapacity: boolean;
  hasMatchingProcessExperience: boolean;
  samePod: boolean;
  reasons: string[];
  warnings: string[];
}

export function computeSummaryFromState(
  month: string,
  operatingCalendar: OperatingCalendarDay[],
  entries: RosterEntry[],
  conflicts: ConflictItem[],
): RosterGenerationSummary {
  const dates = getMonthDates(month);
  const openProcessDays = operatingCalendar.filter((c) => c.isOpen && c.requiredStaffing > 0);

  const workingEmployeesByDateProc = new Map<string, Set<string>>();
  for (const e of entries) {
    if (e.status === 'WORKING' && e.processId && e.employeeId) {
      const key = `${e.date}|${e.processId}`;
      const set = workingEmployeesByDateProc.get(key) ?? new Set<string>();
      set.add(e.employeeId);
      workingEmployeesByDateProc.set(key, set);
    }
  }

  let coveredOperatingProcessDays = 0;
  let uncoveredOperatingProcessDays = 0;
  for (const cal of openProcessDays) {
    const actual = workingEmployeesByDateProc.get(`${cal.date}|${cal.processId}`)?.size ?? 0;
    if (actual >= cal.requiredStaffing) {
      coveredOperatingProcessDays += 1;
    } else {
      uncoveredOperatingProcessDays += 1;
    }
  }

  return {
    month,
    totalDays: dates.length,
    totalOperatingProcessDays: openProcessDays.length,
    coveredOperatingProcessDays,
    uncoveredOperatingProcessDays,
    totalRosterEntries: entries.length,
    workingEntries: entries.filter((e) => e.status === 'WORKING').length,
    hardConflicts: conflicts.filter((c) => c.severity === 'HARD_CONFLICT').length,
    coverageGaps: conflicts.filter((c) => c.severity === 'COVERAGE_GAP').length,
    softWarnings: conflicts.filter((c) => c.severity === 'SOFT_WARNING').length,
  };
}

/**
 * Re-runs validateRoster and recomputes summary on an existing (possibly manually edited) roster.
 */
export function revalidateRosterResult(
  dataset: RosterDataset,
  current: RosterGenerationResult,
): RosterGenerationResult {
  const conflicts = validateRoster(
    current.month,
    dataset,
    current.operatingCalendar,
    current.entries,
  );
  const summary = computeSummaryFromState(
    current.month,
    current.operatingCalendar,
    current.entries,
    conflicts,
  );
  return {
    ...current,
    conflicts,
    summary,
  };
}

/**
 * Rebuilds UNCOVERED slots for a specific date based on current WORKING entries and operatingCalendar.
 */
function syncUncoveredSlotsForDate(
  month: string,
  date: string,
  operatingCalendar: OperatingCalendarDay[],
  entries: RosterEntry[],
): RosterEntry[] {
  const withoutOldUncovered = entries.filter(
    (e) => !(e.date === date && e.status === 'UNCOVERED'),
  );

  const workingByProc = new Map<string, Set<string>>();
  for (const e of withoutOldUncovered) {
    if (e.date === date && e.status === 'WORKING' && e.processId && e.employeeId) {
      const set = workingByProc.get(e.processId) ?? new Set<string>();
      set.add(e.employeeId);
      workingByProc.set(e.processId, set);
    }
  }

  const newUncovered: RosterEntry[] = [];
  for (const cal of operatingCalendar) {
    if (cal.date !== date || !cal.isOpen || cal.requiredStaffing <= 0) continue;
    const actual = workingByProc.get(cal.processId)?.size ?? 0;
    const deficit = cal.requiredStaffing - actual;
    for (let slot = 1; slot <= deficit; slot += 1) {
      newUncovered.push({
        id: `rst:${date}:UNCOVERED:${cal.processId}:${slot}`,
        month,
        date,
        employeeId: null,
        brandId: cal.brandId,
        processId: cal.processId,
        status: 'UNCOVERED',
        notes: `Missing ${deficit} of ${cal.requiredStaffing} required staffing`,
      });
    }
  }

  return [...withoutOldUncovered, ...newUncovered];
}

/**
 * Sets or clears an employee's AvailabilityOverride on a specific date AFTER roster generation,
 * updates only the affected date's entries (preserving other manual edits in the month),
 * syncs UNCOVERED slots for that date, and immediately re-runs conflict validation.
 */
export function applyPostGenAvailabilityChange(
  dataset: RosterDataset,
  currentRoster: RosterGenerationResult,
  employeeId: string,
  date: string,
  overrideType: AvailabilityOverrideType | null,
  reason?: string,
): { dataset: RosterDataset; roster: RosterGenerationResult } {
  const filteredOverrides = dataset.availabilityOverrides.filter(
    (o) => !(o.employeeId === employeeId && o.date === date),
  );

  const nextOverrides: AvailabilityOverride[] = overrideType
    ? [
        ...filteredOverrides,
        {
          id: `ovr:${employeeId}:${date}`,
          employeeId,
          date,
          type: overrideType,
          reason: reason?.trim() || undefined,
        },
      ]
    : filteredOverrides;

  const nextDataset: RosterDataset = {
    ...dataset,
    availabilityOverrides: nextOverrides,
  };

  // Re-evaluate only the affected employee's entries on `date` using the generator
  const freshSingle = generateMonthlyRoster(currentRoster.month, nextDataset);
  const replacementEmpEntries = freshSingle.entries.filter(
    (e) => e.date === date && e.employeeId === employeeId,
  );

  const preservedEntries = currentRoster.entries.filter(
    (e) => !(e.date === date && e.employeeId === employeeId),
  );
  const mergedEntries = syncUncoveredSlotsForDate(
    currentRoster.month,
    date,
    currentRoster.operatingCalendar,
    [...preservedEntries, ...replacementEmpEntries],
  );

  const nextRoster = revalidateRosterResult(nextDataset, {
    ...currentRoster,
    entries: mergedEntries,
  });

  return { dataset: nextDataset, roster: nextRoster };
}

/**
 * Ranks eligible fallback employees who could cover an uncovered/understaffed (date, brandId, processId).
 */
export function findFallbackCandidates(
  date: string,
  brandId: string,
  processId: string,
  dataset: RosterDataset,
  entries: RosterEntry[],
): FallbackCandidate[] {
  const targetProcess = dataset.processes.find((p) => p.id === processId);
  const podById = new Map(dataset.pods.map((p) => [p.id, p]));
  const processById = new Map(dataset.processes.map((p) => [p.id, p]));

  // Determine the brand's primary pod(s) from existing assignments
  const brandPodIds = new Set<string>();
  for (const asg of dataset.assignments) {
    if (asg.brandId === brandId) {
      const emp = dataset.employees.find((e) => e.id === asg.employeeId);
      if (emp) brandPodIds.add(emp.podId);
    }
  }

  const dow = getDayOfWeek(date);
  const weekKey = getWeekKey(date);

  const candidates: FallbackCandidate[] = [];

  for (const emp of dataset.employees) {
    // Exclude employees already working this specific process on `date`
    const alreadyWorkingThisProcess = entries.some(
      (e) =>
        e.date === date &&
        e.employeeId === emp.id &&
        e.processId === processId &&
        e.status === 'WORKING',
    );
    if (alreadyWorkingThisProcess) continue;

    // Exclude employees with blocking leave/comp-off/unavailable on `date`
    const blocking = dataset.availabilityOverrides.find(
      (o) =>
        o.employeeId === emp.id &&
        o.date === date &&
        (o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE'),
    );
    if (blocking) continue;

    const empEntriesToday = entries.filter((e) => e.date === date && e.employeeId === emp.id);
    const workingToday = empEntriesToday.filter((e) => e.status === 'WORKING');
    const currentBrandsToday = Array.from(
      new Set(workingToday.map((e) => e.brandId).filter((b): b is string => Boolean(b))),
    );

    const forceAvailable = dataset.availabilityOverrides.some(
      (o) => o.employeeId === emp.id && o.date === date && o.type === 'FORCE_AVAILABLE',
    );
    const isOnWeeklyOff = dow === emp.defaultWeeklyOffDay && !forceAvailable;

    // Count distinct working dates this week
    const weekDatesWorked = new Set<string>();
    for (const e of entries) {
      if (e.employeeId === emp.id && e.status === 'WORKING' && getWeekKey(e.date) === weekKey) {
        weekDatesWorked.add(e.date);
      }
    }
    const weeklyShiftsUsed = weekDatesWorked.size;
    const isAlreadyWorkingToday = workingToday.length > 0;
    const projectedWeeklyShifts = isAlreadyWorkingToday ? weeklyShiftsUsed : weeklyShiftsUsed + 1;
    const hasWeeklyShiftCapacity = projectedWeeklyShifts <= emp.maxWeeklyShifts;

    const projectedBrands = currentBrandsToday.includes(brandId)
      ? currentBrandsToday.length
      : currentBrandsToday.length + 1;
    const hasBrandCapacity = projectedBrands <= emp.maxConcurrentBrands;

    const empAssignments = dataset.assignments.filter((a) => a.employeeId === emp.id);
    const hasMatchingProcessExperience = Boolean(
      targetProcess &&
        empAssignments.some((a) => processById.get(a.processId)?.name === targetProcess.name),
    );
    const samePod = brandPodIds.has(emp.podId);

    const reasons: string[] = [];
    const warnings: string[] = [];
    let score = 0;

    if (samePod) {
      score += 35;
      reasons.push('Same Pod peer');
    }
    if (emp.role === 'POD_LEAD') {
      score += 25;
      reasons.push('Pod Lead escalation backup');
    }
    if (hasMatchingProcessExperience) {
      score += 30;
      reasons.push(`Experienced in ${targetProcess?.name}`);
    }
    if (!isOnWeeklyOff) {
      score += 20;
      reasons.push('Scheduled working day (no off-day override needed)');
    } else {
      score -= 10;
      warnings.push('On Weekly Off — requires FORCE_AVAILABLE override');
    }
    if (hasBrandCapacity) {
      score += 20;
      reasons.push(`Within maxConcurrentBrands (${projectedBrands}/${emp.maxConcurrentBrands})`);
    } else {
      score -= 25;
      warnings.push(
        `Exceeds maxConcurrentBrands (${projectedBrands}/${emp.maxConcurrentBrands}) — triggers OVERLAPPING_LOAD`,
      );
    }
    if (hasWeeklyShiftCapacity) {
      score += 10;
    } else {
      score -= 20;
      warnings.push(
        `Exceeds maxWeeklyShifts (${projectedWeeklyShifts}/${emp.maxWeeklyShifts})`,
      );
    }
    if (currentBrandsToday.length === 0 && !isOnWeeklyOff) {
      score += 15;
      reasons.push('No conflicting brand load today');
    }

    candidates.push({
      employee: emp,
      podName: podById.get(emp.podId)?.name ?? emp.podId,
      score,
      isOnWeeklyOff,
      isCurrentlyWorkingToday: isAlreadyWorkingToday,
      currentBrandsToday,
      weeklyShiftsUsed,
      hasBrandCapacity,
      hasWeeklyShiftCapacity,
      hasMatchingProcessExperience,
      samePod,
      reasons,
      warnings,
    });
  }

  return candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.employee.id.localeCompare(b.employee.id);
  });
}

/**
 * Assigns a backup employee to cover (date, brandId, processId) for that day only,
 * optionally adding FORCE_AVAILABLE if the employee was on their weekly off, and re-validates.
 */
export function assignBackupForDate(
  dataset: RosterDataset,
  currentRoster: RosterGenerationResult,
  employeeId: string,
  date: string,
  brandId: string,
  processId: string,
): { dataset: RosterDataset; roster: RosterGenerationResult } {
  const emp = dataset.employees.find((e) => e.id === employeeId);
  if (!emp) return { dataset, roster: currentRoster };

  const dow = getDayOfWeek(date);
  let nextOverrides = dataset.availabilityOverrides;
  const hasForce = nextOverrides.some(
    (o) => o.employeeId === employeeId && o.date === date && o.type === 'FORCE_AVAILABLE',
  );

  if (dow === emp.defaultWeeklyOffDay && !hasForce) {
    nextOverrides = [
      ...nextOverrides,
      {
        id: `ovr:backup:${employeeId}:${date}`,
        employeeId,
        date,
        type: 'FORCE_AVAILABLE',
        reason: `Backup coverage for ${brandId}`,
      },
    ];
  }

  const existingLocked = dataset.lockedAssignments ?? [];
  const lockId = `lock:${date}:${employeeId}:${processId}`;
  const hasLock = existingLocked.some(
    (l) => l.date === date && l.employeeId === employeeId && l.processId === processId,
  );
  const nextLocked = hasLock
    ? existingLocked
    : [
        ...existingLocked,
        {
          id: lockId,
          date,
          employeeId,
          brandId,
          processId,
          notes: 'Manual backup coverage assignment',
        },
      ];

  const nextDataset: RosterDataset = {
    ...dataset,
    availabilityOverrides: nextOverrides,
    lockedAssignments: nextLocked,
  };

  // Remove any WEEKLY_OFF / HOLIDAY / non-working placeholder for this employee on `date`
  const cleanedEntries = currentRoster.entries.filter((e) => {
    if (e.date !== date || e.employeeId !== employeeId) return true;
    return e.status === 'WORKING' && e.brandId !== null;
  });

  const backupEntryId = `rst:${date}:${employeeId}:${processId}:BACKUP`;
  const alreadyPresent = cleanedEntries.some(
    (e) => e.date === date && e.employeeId === employeeId && e.processId === processId && e.status === 'WORKING',
  );

  const withBackup = alreadyPresent
    ? cleanedEntries
    : [
        ...cleanedEntries,
        {
          id: backupEntryId,
          month: currentRoster.month,
          date,
          employeeId,
          brandId,
          processId,
          status: 'WORKING' as const,
          notes: 'Manual backup coverage assignment',
        },
      ];

  const synced = syncUncoveredSlotsForDate(
    currentRoster.month,
    date,
    currentRoster.operatingCalendar,
    withBackup,
  );

  return {
    dataset: nextDataset,
    roster: revalidateRosterResult(nextDataset, {
      ...currentRoster,
      entries: synced,
    }),
  };
}

export function addOrUpdateAssignment(
  dataset: RosterDataset,
  input: { id?: string; employeeId: string; brandId: string; processId: string; isPrimary: boolean },
): RosterDataset {
  const duplicate = dataset.assignments.find(
    (a) =>
      a.id !== input.id &&
      a.employeeId === input.employeeId &&
      a.brandId === input.brandId &&
      a.processId === input.processId,
  );
  if (duplicate) {
    return {
      ...dataset,
      assignments: dataset.assignments.map((a) =>
        a.id === duplicate.id ? { ...a, isPrimary: input.isPrimary } : a,
      ),
    };
  }

  if (input.id) {
    return {
      ...dataset,
      assignments: dataset.assignments.map((a) =>
        a.id === input.id
          ? {
              ...a,
              employeeId: input.employeeId,
              brandId: input.brandId,
              processId: input.processId,
              isPrimary: input.isPrimary,
            }
          : a,
      ),
    };
  }

  const nextId = `asg-custom-${Date.now()}-${dataset.assignments.length + 1}`;
  const created: Assignment = {
    id: nextId,
    employeeId: input.employeeId,
    brandId: input.brandId,
    processId: input.processId,
    isPrimary: input.isPrimary,
  };
  return {
    ...dataset,
    assignments: [...dataset.assignments, created],
  };
}

export function deleteAssignment(dataset: RosterDataset, assignmentId: string): RosterDataset {
  return {
    ...dataset,
    assignments: dataset.assignments.filter((a) => a.id !== assignmentId),
  };
}

export interface ScenarioDescriptor {
  id: 'single-brand-leave' | 'multi-brand-absorbed' | 'multi-brand-gap';
  title: string;
  subtitle: string;
  month: string;
  date: string;
  employeeId: string;
  brandId: string;
  processId: string;
  overrideType: AvailabilityOverrideType;
  reason: string;
}

export const POST_GEN_SCENARIOS: ScenarioDescriptor[] = [
  {
    id: 'single-brand-leave',
    title: 'Single-Resource Brand Unavailability',
    subtitle:
      'Put Glowveda Skin sole owner (Siddharth Roy) on Planned Leave on Dec 14 -> flags coverage gap & surfaces pod/process backup candidates.',
    month: '2026-12',
    date: '2026-12-14',
    employeeId: 'emp-12',
    brandId: 'brand-06',
    processId: 'proc-06-cs',
    overrideType: 'PLANNED_LEAVE',
    reason: 'Scenario: Emergency leave on single-resource brand',
  },
  {
    id: 'multi-brand-absorbed',
    title: 'Multi-Employee Brand (Absorbed by Peers)',
    subtitle:
      'Mark Rahul Banerjee unavailable on Dec 11 (Fri) for NutriPulse Labs (3-agent CS, min 2) -> remaining 2 peers keep CS 2/2 covered.',
    month: '2026-12',
    date: '2026-12-11',
    employeeId: 'emp-16',
    brandId: 'brand-20',
    processId: 'proc-20-cs',
    overrideType: 'UNAVAILABLE',
    reason: 'Scenario: 1 of 3 CS agents unavailable (absorbed by remaining 2)',
  },
  {
    id: 'multi-brand-gap',
    title: 'Multi-Employee Brand (Gap Opens)',
    subtitle:
      'Mark Rahul Banerjee unavailable on Dec 08 (Tue, while teammate Ishita Bose has Tuesday Weekly Off) -> NutriPulse CS drops 2/2 to 1/2.',
    month: '2026-12',
    date: '2026-12-08',
    employeeId: 'emp-16',
    brandId: 'brand-20',
    processId: 'proc-20-cs',
    overrideType: 'UNAVAILABLE',
    reason: 'Scenario: Teammate weekly off + unavailability opens 1/2 CS gap',
  },
];
