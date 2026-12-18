import type {
  Assignment,
  AvailabilityOverride,
  OperatingCalendarDay,
  RosterDataset,
  RosterEntry,
  RosterGenerationResult,
  RosterGenerationSummary,
} from '../domain/types';
import { buildMonthOperatingCalendar, getDayOfWeek, getMonthDates, getWeekKey } from './calendarRules';
import { validateRoster } from './conflictValidator';

function sortAssignmentsByPriority(assignments: Assignment[]): Assignment[] {
  return [...assignments].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    const brandCmp = a.brandId.localeCompare(b.brandId);
    if (brandCmp !== 0) return brandCmp;
    return a.processId.localeCompare(b.processId);
  });
}

type BlockingOverrideType = 'PLANNED_LEAVE' | 'COMP_OFF' | 'UNAVAILABLE';
type BlockingOverride = AvailabilityOverride & { type: BlockingOverrideType };

function isBlockingOverride(ovr: AvailabilityOverride): ovr is BlockingOverride {
  return ovr.type === 'PLANNED_LEAVE' || ovr.type === 'COMP_OFF' || ovr.type === 'UNAVAILABLE';
}

function pickBlockingOverride(overrides: AvailabilityOverride[]): BlockingOverride | undefined {
  const priority: Record<BlockingOverrideType, number> = {
    PLANNED_LEAVE: 0,
    COMP_OFF: 1,
    UNAVAILABLE: 2,
  };
  const blocking = overrides.filter(isBlockingOverride);
  if (blocking.length === 0) return undefined;
  return [...blocking].sort((a, b) => priority[a.type] - priority[b.type])[0];
}

export function generateMonthlyRoster(
  month: string,
  dataset: RosterDataset,
): RosterGenerationResult {
  const dates = getMonthDates(month);
  const operatingCalendar = buildMonthOperatingCalendar(month, dataset.brands, dataset.processes);

  const calByDateProcess = new Map<string, OperatingCalendarDay>();
  for (const cal of operatingCalendar) {
    calByDateProcess.set(`${cal.date}|${cal.processId}`, cal);
  }

  const processById = new Map(dataset.processes.map((p) => [p.id, p]));
  const empById = new Map(dataset.employees.map((e) => [e.id, e]));

  const assignmentsByEmp = new Map<string, Assignment[]>();
  const brandPodId = new Map<string, string>();
  const empProcessNames = new Map<string, Set<string>>();

  for (const asg of dataset.assignments) {
    const list = assignmentsByEmp.get(asg.employeeId) ?? [];
    list.push(asg);
    assignmentsByEmp.set(asg.employeeId, list);

    const emp = empById.get(asg.employeeId);
    if (emp && !brandPodId.has(asg.brandId)) {
      brandPodId.set(asg.brandId, emp.podId);
    }

    const proc = processById.get(asg.processId);
    if (proc) {
      const names = empProcessNames.get(asg.employeeId) ?? new Set<string>();
      names.add(proc.name.toLowerCase());
      empProcessNames.set(asg.employeeId, names);
    }
  }
  for (const [empId, list] of assignmentsByEmp.entries()) {
    assignmentsByEmp.set(empId, sortAssignmentsByPriority(list));
  }

  const overridesByEmpDate = new Map<string, AvailabilityOverride[]>();
  for (const ovr of dataset.availabilityOverrides) {
    const key = `${ovr.employeeId}|${ovr.date}`;
    const list = overridesByEmpDate.get(key) ?? [];
    list.push(ovr);
    overridesByEmpDate.set(key, list);
  }

  const lockedByDate = new Map<string, NonNullable<RosterDataset['lockedAssignments']>>();
  for (const lock of dataset.lockedAssignments ?? []) {
    const list = lockedByDate.get(lock.date) ?? [];
    list.push(lock);
    lockedByDate.set(lock.date, list);
  }

  const sortedEmployees = [...dataset.employees].sort((a, b) => a.id.localeCompare(b.id));
  const weeklyShiftsWorked = new Map<string, number>();
  const entries: RosterEntry[] = [];

  const autoCount = new Map<string, number>();
  const assignedProcessIds = new Set(dataset.assignments.map((a) => a.processId)); // 1b

  for (const date of dates) {
    const dow = getDayOfWeek(date);
    const isOffDay = (empId: string, defaultOff: number) =>
      dow === defaultOff &&
      !(overridesByEmpDate.get(`${empId}|${date}`) ?? []).some(
        (o) => o.type === 'FORCE_AVAILABLE',
      );
    const weekKey = getWeekKey(date);
    const workingByProcess = new Map<string, Set<string>>();
    const workingBrandsByEmp = new Map<string, Set<string>>();
    const isWorkingToday = new Set<string>();
    const blockedToday = new Set<string>();

    // Track placeholder entries (WEEKLY_OFF / HOLIDAY / POD_OVERSIGHT) so Pass 2 can replace them cleanly if pulled in as backup
    const replaceableEntryIdxByEmp = new Map<string, number>();

    // Pre-mark blocked employees so Pass 0 respects leave/comp-off/unavailability
    for (const emp of sortedEmployees) {
      const ovrs = overridesByEmpDate.get(`${emp.id}|${date}`) ?? [];
      if (pickBlockingOverride(ovrs)) {
        blockedToday.add(emp.id);
      }
    }

    // ── PASS 0: Apply locked manual backup assignments first ────────────────
    const lockedToday = lockedByDate.get(date) ?? [];
    const lockedEmpProc = new Set<string>();
    for (const lock of lockedToday) {
      const emp = empById.get(lock.employeeId);
      if (!emp) continue;
      if (blockedToday.has(lock.employeeId)) continue;

      entries.push({
        id: `rst:${date}:${lock.employeeId}:${lock.processId}:BACKUP`,
        month,
        date,
        employeeId: lock.employeeId,
        brandId: lock.brandId,
        processId: lock.processId,
        status: 'WORKING',
        notes: lock.notes ?? 'Manual backup coverage assignment (locked)',
      });

      const procSet = workingByProcess.get(lock.processId) ?? new Set<string>();
      procSet.add(lock.employeeId);
      workingByProcess.set(lock.processId, procSet);

      const empBrands = workingBrandsByEmp.get(lock.employeeId) ?? new Set<string>();
      empBrands.add(lock.brandId);
      workingBrandsByEmp.set(lock.employeeId, empBrands);

      if (!isWorkingToday.has(lock.employeeId)) {
        isWorkingToday.add(lock.employeeId);
        const weKey = `${weekKey}|${lock.employeeId}`;
        weeklyShiftsWorked.set(weKey, (weeklyShiftsWorked.get(weKey) ?? 0) + 1);
      }

      lockedEmpProc.add(`${lock.employeeId}|${lock.processId}`);
    }

    // ── PASS 1: Primary & assigned scheduling ───────────────────────────────
    for (const emp of sortedEmployees) {
      const empAssignments = assignmentsByEmp.get(emp.id) ?? [];
      const primaryAsg = empAssignments[0];
      const ovrs = overridesByEmpDate.get(`${emp.id}|${date}`) ?? [];
      const blockingOvr = pickBlockingOverride(ovrs);
      const forceAvailable = ovrs.some((o) => o.type === 'FORCE_AVAILABLE');

      // 1. Approved leave / comp-off / unavailability blocks work
      if (blockingOvr) {
        entries.push({
          id: `rst:${date}:${emp.id}:${blockingOvr.type}`,
          month,
          date,
          employeeId: emp.id,
          brandId: primaryAsg?.brandId ?? null,
          processId: primaryAsg?.processId ?? null,
          status: blockingOvr.type,
          notes: blockingOvr.reason,
        });
        continue;
      }

      // 2. Weekly off unless forced available (skip placeholder if already working a locked backup)
      if (dow === emp.defaultWeeklyOffDay && !forceAvailable) {
        if (!isWorkingToday.has(emp.id)) {
          replaceableEntryIdxByEmp.set(emp.id, entries.length);
          entries.push({
            id: `rst:${date}:${emp.id}:WEEKLY_OFF`,
            month,
            date,
            employeeId: emp.id,
            brandId: primaryAsg?.brandId ?? null,
            processId: primaryAsg?.processId ?? null,
            status: 'WEEKLY_OFF',
          });
        }
        continue;
      }

      const weKey = `${weekKey}|${emp.id}`;
      const shiftsThisWeek = weeklyShiftsWorked.get(weKey) ?? 0;

      // 3. Employees without brand-specific assignments (e.g., dedicated Pod Leads)
      if (empAssignments.length === 0) {
        if (isWorkingToday.has(emp.id)) {
          continue;
        }
        if (shiftsThisWeek >= emp.maxWeeklyShifts && !forceAvailable) {
          replaceableEntryIdxByEmp.set(emp.id, entries.length);
          entries.push({
            id: `rst:${date}:${emp.id}:WEEKLY_OFF_CAP`,
            month,
            date,
            employeeId: emp.id,
            brandId: null,
            processId: null,
            status: 'WEEKLY_OFF',
            notes: 'Max weekly shifts cap reached',
          });
        } else {
          replaceableEntryIdxByEmp.set(emp.id, entries.length);
          entries.push({
            id: `rst:${date}:${emp.id}:POD_OVERSIGHT`,
            month,
            date,
            employeeId: emp.id,
            brandId: null,
            processId: null,
            status: 'WORKING',
            notes: emp.role === 'POD_LEAD' ? 'Pod Lead Oversight & Escalations' : 'Cross-Pod Support',
          });
          isWorkingToday.add(emp.id);
          weeklyShiftsWorked.set(weKey, shiftsThisWeek + 1);
        }
        continue;
      }

      // 4. Filter assignments to processes open on this date
      const openAssignments = empAssignments.filter((asg) => {
        const cal = calByDateProcess.get(`${date}|${asg.processId}`);
        return Boolean(cal?.isOpen && cal.requiredStaffing > 0);
      });

      if (openAssignments.length === 0) {
        if (!isWorkingToday.has(emp.id)) {
          const sampleClosed = calByDateProcess.get(`${date}|${primaryAsg.processId}`);
          replaceableEntryIdxByEmp.set(emp.id, entries.length);
          entries.push({
            id: `rst:${date}:${emp.id}:HOLIDAY`,
            month,
            date,
            employeeId: emp.id,
            brandId: primaryAsg.brandId,
            processId: primaryAsg.processId,
            status: 'HOLIDAY',
            notes: sampleClosed?.closedReason
              ? `Assigned brand/process closed (${sampleClosed.closedReason})`
              : 'Assigned brand/process closed',
          });
        }
        continue;
      }

      // 5. Enforce maxWeeklyShifts cap (unless forced available or already working today via lock)
      if (!isWorkingToday.has(emp.id) && shiftsThisWeek >= emp.maxWeeklyShifts && !forceAvailable) {
        entries.push({
          id: `rst:${date}:${emp.id}:SHIFT_CAP_OFF`,
          month,
          date,
          employeeId: emp.id,
          brandId: openAssignments[0].brandId,
          processId: openAssignments[0].processId,
          status: 'WEEKLY_OFF',
          notes: `Max weekly shifts (${emp.maxWeeklyShifts}) reached`,
        });
        continue;
      }

      // 6. Enforce maxConcurrentBrands by prioritizing primary/ordered brands (accounting for locked brands)
      const existingEmpBrands = workingBrandsByEmp.get(emp.id) ?? new Set<string>();
      const allowedBrands = new Set<string>(existingEmpBrands);
      for (const asg of openAssignments) {
        if (allowedBrands.has(asg.brandId)) continue;
        if (allowedBrands.size < emp.maxConcurrentBrands) {
          allowedBrands.add(asg.brandId);
        }
      }

      const scheduledAssignments = openAssignments.filter((asg) => allowedBrands.has(asg.brandId));
      const wasWorkingToday = isWorkingToday.has(emp.id);
      let addedNewWorking = false;

      for (const asg of scheduledAssignments) {
        if (lockedEmpProc.has(`${emp.id}|${asg.processId}`)) continue;

        entries.push({
          id: `rst:${date}:${emp.id}:${asg.processId}`,
          month,
          date,
          employeeId: emp.id,
          brandId: asg.brandId,
          processId: asg.processId,
          status: 'WORKING',
          notes: forceAvailable && dow === emp.defaultWeeklyOffDay ? 'FORCE_AVAILABLE override' : undefined,
        });

        const set = workingByProcess.get(asg.processId) ?? new Set<string>();
        set.add(emp.id);
        workingByProcess.set(asg.processId, set);
        existingEmpBrands.add(asg.brandId);
        addedNewWorking = true;
      }

      if (addedNewWorking) {
        workingBrandsByEmp.set(emp.id, existingEmpBrands);
        if (!wasWorkingToday) {
          isWorkingToday.add(emp.id);
          weeklyShiftsWorked.set(weKey, shiftsThisWeek + 1);
        }
      }
    }

    // ── PASS 2: Auto-backup fill for open processes still below staffing ────
    const openCalToday = operatingCalendar
      .filter((c) => c.date === date && c.isOpen && c.requiredStaffing > 0)
      .sort((a, b) => a.processId.localeCompare(b.processId));

    for (const cal of openCalToday) {
      // 1b: leave processes with zero assigned owners uncovered so they stay flagged
      if (!assignedProcessIds.has(cal.processId)) continue;

      const currentWorkers = workingByProcess.get(cal.processId) ?? new Set<string>();
      let deficit = cal.requiredStaffing - currentWorkers.size;
      if (deficit <= 0) continue;

      const targetPodId = brandPodId.get(cal.brandId);
      const targetProcName = processById.get(cal.processId)?.name.toLowerCase() ?? '';

      while (deficit > 0) {
        const candidates = sortedEmployees.filter((emp) => {
          if (blockedToday.has(emp.id)) return false;
          if (currentWorkers.has(emp.id)) return false;

          const alreadyWorking = isWorkingToday.has(emp.id);
          const weKey = `${weekKey}|${emp.id}`;
          const shiftsThisWeek = weeklyShiftsWorked.get(weKey) ?? 0;

          // If not already on a shift today, must be within weekly shift cap
          if (!alreadyWorking && shiftsThisWeek >= emp.maxWeeklyShifts) return false;

          // Must respect maxConcurrentBrands
          const brandsToday = workingBrandsByEmp.get(emp.id) ?? new Set<string>();
          if (!brandsToday.has(cal.brandId) && brandsToday.size >= emp.maxConcurrentBrands) {
            return false;
          }

          return true;
        });

        if (candidates.length === 0) break;

        // 1a: Prefer employees who are NOT on their weekly off
        const onDay = candidates.filter((c) => !isOffDay(c.id, c.defaultWeeklyOffDay));
        const pool = onDay.length > 0 ? onDay : candidates;

        pool.sort((a, b) => {
          const aSamePod = a.podId === targetPodId ? 1 : 0;
          const bSamePod = b.podId === targetPodId ? 1 : 0;
          if (aSamePod !== bSamePod) return bSamePod - aSamePod;

          const aExp = empProcessNames.get(a.id)?.has(targetProcName) ? 1 : 0;
          const bExp = empProcessNames.get(b.id)?.has(targetProcName) ? 1 : 0;
          if (aExp !== bExp) return bExp - aExp;

          const aWorking = isWorkingToday.has(a.id) ? 1 : 0;
          const bWorking = isWorkingToday.has(b.id) ? 1 : 0;
          if (aWorking !== bWorking) return bWorking - aWorking;

          const aLead = a.role === 'POD_LEAD' ? 1 : 0;
          const bLead = b.role === 'POD_LEAD' ? 1 : 0;
          if (aLead !== bLead) return bLead - aLead;

          // 1a: Fairness tie-break — fewest auto-backups so far this month
          const aBk = autoCount.get(a.id) ?? 0;
          const bBk = autoCount.get(b.id) ?? 0;
          if (aBk !== bBk) return aBk - bBk;

          const aShifts = weeklyShiftsWorked.get(`${weekKey}|${a.id}`) ?? 0;
          const bShifts = weeklyShiftsWorked.get(`${weekKey}|${b.id}`) ?? 0;
          if (aShifts !== bShifts) return aShifts - bShifts;

          return a.id.localeCompare(b.id);
        });

        const chosen = pool[0];
        autoCount.set(chosen.id, (autoCount.get(chosen.id) ?? 0) + 1);

        const weKey = `${weekKey}|${chosen.id}`;
        const wasWorking = isWorkingToday.has(chosen.id);

        // If the chosen employee only had a placeholder (POD_OVERSIGHT / WEEKLY_OFF / HOLIDAY), replace it cleanly
        const replaceIdx = replaceableEntryIdxByEmp.get(chosen.id);
        const backupEntry: RosterEntry = {
          id: `rst:${date}:${chosen.id}:${cal.processId}:AUTO_BACKUP`,
          month,
          date,
          employeeId: chosen.id,
          brandId: cal.brandId,
          processId: cal.processId,
          status: 'WORKING',
          isAutoBackup: true,
          isOffDayBackup: isOffDay(chosen.id, chosen.defaultWeeklyOffDay),
          notes: `AUTO_BACKUP: Filled gap for ${cal.brandId} (${processById.get(cal.processId)?.name ?? cal.processId})`,
        };

        if (replaceIdx !== undefined) {
          entries[replaceIdx] = backupEntry;
          replaceableEntryIdxByEmp.delete(chosen.id);
        } else {
          entries.push(backupEntry);
        }

        currentWorkers.add(chosen.id);
        workingByProcess.set(cal.processId, currentWorkers);

        const empBrands = workingBrandsByEmp.get(chosen.id) ?? new Set<string>();
        empBrands.add(cal.brandId);
        workingBrandsByEmp.set(chosen.id, empBrands);

        if (!wasWorking) {
          isWorkingToday.add(chosen.id);
          weeklyShiftsWorked.set(weKey, (weeklyShiftsWorked.get(weKey) ?? 0) + 1);
        }

        deficit -= 1;
      }
    }

    // 7. Emit UNCOVERED slot entries only if deficit still remains after Pass 2
    for (const cal of openCalToday) {
      const actualCount = workingByProcess.get(cal.processId)?.size ?? 0;
      const deficit = cal.requiredStaffing - actualCount;
      for (let slot = 1; slot <= deficit; slot += 1) {
        entries.push({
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
  }

  const conflicts = validateRoster(month, dataset, operatingCalendar, entries);

  const openProcessDays = operatingCalendar.filter((c) => c.isOpen && c.requiredStaffing > 0);
  const workingCountByDateProc = new Map<string, number>();
  for (const e of entries) {
    if (e.status === 'WORKING' && e.processId) {
      const key = `${e.date}|${e.processId}`;
      workingCountByDateProc.set(key, (workingCountByDateProc.get(key) ?? 0) + 1);
    }
  }

  let coveredOperatingProcessDays = 0;
  let uncoveredOperatingProcessDays = 0;
  for (const cal of openProcessDays) {
    const actual = workingCountByDateProc.get(`${cal.date}|${cal.processId}`) ?? 0;
    if (actual >= cal.requiredStaffing) {
      coveredOperatingProcessDays += 1;
    } else {
      uncoveredOperatingProcessDays += 1;
    }
  }

  const summary: RosterGenerationSummary = {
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

  return {
    month,
    generatedAt: `${month}-01T00:00:00.000Z`,
    operatingCalendar,
    entries,
    conflicts,
    summary,
  };
}