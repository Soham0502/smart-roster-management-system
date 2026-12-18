import type {
  AvailabilityOverride,
  ConflictItem,
  DayOfWeek,
  OperatingCalendarDay,
  RosterDataset,
  RosterEntry,
} from '../domain/types';
import { getDayOfWeek, getMonthDates, getWeekKey } from './calendarRules';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

function makeConflictId(
  date: string,
  category: ConflictItem['category'],
  ...parts: Array<string | undefined>
): string {
  const suffix = parts.filter(Boolean).join(':');
  return `cnf:${date}:${category}${suffix ? `:${suffix}` : ''}`;
}

export function validateRoster(
  month: string,
  dataset: RosterDataset,
  operatingCalendar: OperatingCalendarDay[],
  entries: RosterEntry[],
): ConflictItem[] {
  const conflicts: ConflictItem[] = [];
  const seenIds = new Set<string>();

  const pushConflict = (item: ConflictItem) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    conflicts.push(item);
  };

  const employeeById = new Map(dataset.employees.map((e) => [e.id, e]));
  const brandById = new Map(dataset.brands.map((b) => [b.id, b]));
  const processById = new Map(dataset.processes.map((p) => [p.id, p]));

  // Index overrides by employeeId|date
  const overridesByEmpDate = new Map<string, AvailabilityOverride[]>();
  for (const ovr of dataset.availabilityOverrides) {
    const key = `${ovr.employeeId}|${ovr.date}`;
    const list = overridesByEmpDate.get(key) ?? [];
    list.push(ovr);
    overridesByEmpDate.set(key, list);
  }

  // Index assignments by processId and by employeeId
  const assignmentsByProcess = new Map<string, typeof dataset.assignments>();
  const assignmentsByEmployee = new Map<string, typeof dataset.assignments>();
  for (const asg of dataset.assignments) {
    const pList = assignmentsByProcess.get(asg.processId) ?? [];
    pList.push(asg);
    assignmentsByProcess.set(asg.processId, pList);

    const eList = assignmentsByEmployee.get(asg.employeeId) ?? [];
    eList.push(asg);
    assignmentsByEmployee.set(asg.employeeId, eList);
  }

  // Index operating calendar by date|processId and by date|brandId
  const calByDateProcess = new Map<string, OperatingCalendarDay>();
  const openCalByDateBrand = new Map<string, OperatingCalendarDay[]>();
  for (const day of operatingCalendar) {
    calByDateProcess.set(`${day.date}|${day.processId}`, day);
    if (day.isOpen && day.requiredStaffing > 0) {
      const key = `${day.date}|${day.brandId}`;
      const list = openCalByDateBrand.get(key) ?? [];
      list.push(day);
      openCalByDateBrand.set(key, list);
    }
  }

  // Index WORKING entries
  const workingByDateProcess = new Map<string, Set<string>>();
  const workingByDateBrand = new Map<string, Set<string>>();
  const workingBrandsByDateEmp = new Map<string, Set<string>>();
  const workingProcsByDateEmp = new Map<string, Set<string>>();
  const workingDatesByWeekEmp = new Map<string, Set<string>>();

  for (const entry of entries) {
    if (entry.status !== 'WORKING' || !entry.employeeId) continue;

    if (entry.processId) {
      const dpKey = `${entry.date}|${entry.processId}`;
      const set = workingByDateProcess.get(dpKey) ?? new Set<string>();
      set.add(entry.employeeId);
      workingByDateProcess.set(dpKey, set);
    }

    if (entry.brandId) {
      const dbKey = `${entry.date}|${entry.brandId}`;
      const bSet = workingByDateBrand.get(dbKey) ?? new Set<string>();
      bSet.add(entry.employeeId);
      workingByDateBrand.set(dbKey, bSet);

      const deKey = `${entry.date}|${entry.employeeId}`;
      const ebSet = workingBrandsByDateEmp.get(deKey) ?? new Set<string>();
      ebSet.add(entry.brandId);
      workingBrandsByDateEmp.set(deKey, ebSet);
    }

    if (entry.processId) {
      const deKey = `${entry.date}|${entry.employeeId}`;
      const epSet = workingProcsByDateEmp.get(deKey) ?? new Set<string>();
      epSet.add(entry.processId);
      workingProcsByDateEmp.set(deKey, epSet);
    }

    const weekKey = getWeekKey(entry.date);
    const weKey = `${weekKey}|${entry.employeeId}`;
    const wSet = workingDatesByWeekEmp.get(weKey) ?? new Set<string>();
    wSet.add(entry.date);
    workingDatesByWeekEmp.set(weKey, wSet);
  }

  // 1. Validate direct RosterEntry rule/leave violations
  for (const entry of entries) {
    if (entry.status !== 'WORKING' || !entry.employeeId) continue;
    const emp = employeeById.get(entry.employeeId);
    if (!emp) continue;

    const empOverrides = overridesByEmpDate.get(`${entry.employeeId}|${entry.date}`) ?? [];
    const blockingOvr = empOverrides.find(
      (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
    );
    if (blockingOvr) {
      pushConflict({
        id: makeConflictId(entry.date, 'LEAVE_COVERAGE_COLLISION', entry.employeeId, entry.processId ?? 'emp'),
        date: entry.date,
        severity: 'HARD_CONFLICT',
        category: 'LEAVE_COVERAGE_COLLISION',
        employeeId: entry.employeeId,
        brandId: entry.brandId ?? undefined,
        processId: entry.processId ?? undefined,
        podId: emp.podId,
        message: `${emp.name} is scheduled WORKING while marked ${blockingOvr.type} on ${entry.date}.`,
        details: {
          summary: `Scheduled shift conflicts with ${blockingOvr.type}${blockingOvr.reason ? ` (${blockingOvr.reason})` : ''}.`,
        },
      });
    }

    if (entry.processId) {
      const cal = calByDateProcess.get(`${entry.date}|${entry.processId}`);
      if (cal && !cal.isOpen) {
        const brand = entry.brandId ? brandById.get(entry.brandId) : undefined;
        const proc = processById.get(entry.processId);
        pushConflict({
          id: makeConflictId(entry.date, 'RULE_VIOLATION', entry.employeeId, entry.processId),
          date: entry.date,
          severity: 'HARD_CONFLICT',
          category: 'RULE_VIOLATION',
          employeeId: entry.employeeId,
          brandId: entry.brandId ?? undefined,
          processId: entry.processId,
          podId: emp.podId,
          message: `${emp.name} is scheduled on closed ${brand?.name ?? ''} (${proc?.name ?? entry.processId}) on ${entry.date}.`,
          details: {
            summary: `Process is closed (${cal.closedReason ?? 'OFF'}) under ${cal.effectiveRule}.`,
            operatingRule: cal.effectiveRule,
          },
        });
      }
    }
  }

  // 2. Validate conflicting overrides for the same employee/date
  for (const [key, list] of overridesByEmpDate.entries()) {
    const [employeeId, date] = key.split('|');
    if (!date.startsWith(`${month}-`)) continue;
    const emp = employeeById.get(employeeId);
    if (!emp) continue;

    const hasForce = list.some((o) => o.type === 'FORCE_AVAILABLE');
    const blocking = list.find(
      (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
    );
    if (hasForce && blocking) {
      pushConflict({
        id: makeConflictId(date, 'RULE_VIOLATION', employeeId, 'override-collision'),
        date,
        severity: 'HARD_CONFLICT',
        category: 'RULE_VIOLATION',
        employeeId,
        podId: emp.podId,
        message: `${emp.name} has conflicting overrides (${blocking.type} and FORCE_AVAILABLE) on ${date}.`,
        details: {
          summary: `Blocking override ${blocking.type} takes precedence over FORCE_AVAILABLE.`,
        },
      });
    }
  }

  // 3. Validate Brand & Process coverage + Leave/Coverage collisions
  const dates = getMonthDates(month);
  const sortedBrands = [...dataset.brands].sort((a, b) => a.id.localeCompare(b.id));

  for (const date of dates) {
    for (const brand of sortedBrands) {
      const openProcesses = openCalByDateBrand.get(`${date}|${brand.id}`) ?? [];
      if (openProcesses.length === 0) continue;

      const brandWorkingEmps = workingByDateBrand.get(`${date}|${brand.id}`) ?? new Set<string>();

      // If entire brand has 0 working employees across all open processes
      if (brandWorkingEmps.size === 0) {
        const assignedEmpIds = new Set<string>();
        const unavailableReasons: Record<string, string> = {};
        let hasLeaveBlock = false;

        for (const cal of openProcesses) {
          const asgs = assignmentsByProcess.get(cal.processId) ?? [];
          for (const asg of asgs) {
            assignedEmpIds.add(asg.employeeId);
            const emp = employeeById.get(asg.employeeId);
            const ovrs = overridesByEmpDate.get(`${asg.employeeId}|${date}`) ?? [];
            const blocking = ovrs.find(
              (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
            );
            if (blocking) {
              hasLeaveBlock = true;
              unavailableReasons[asg.employeeId] = `${blocking.type}${blocking.reason ? `: ${blocking.reason}` : ''}`;
            } else if (emp && getDayOfWeek(date) === emp.defaultWeeklyOffDay) {
              unavailableReasons[asg.employeeId] = 'WEEKLY_OFF';
            } else {
              unavailableReasons[asg.employeeId] = 'CAPACITY_OR_UNSCHEDULED';
            }
          }
        }

        const primaryPodId = (() => {
          const firstId = [...assignedEmpIds][0];
          return firstId ? employeeById.get(firstId)?.podId : undefined;
        })();

        pushConflict({
          id: makeConflictId(date, 'UNCOVERED_BRAND', brand.id),
          date,
          severity: 'HARD_CONFLICT',
          category: 'UNCOVERED_BRAND',
          brandId: brand.id,
          podId: primaryPodId,
          message: `${brand.name} has 0 coverage across ${openProcesses.length} open process(es) on ${date}.`,
          details: {
            summary: `Entire brand is uncovered on an operating day (${openProcesses[0].effectiveRule}).`,
            requiredStaffing: openProcesses.reduce((sum, p) => sum + p.requiredStaffing, 0),
            actualStaffing: 0,
            assignedEmployeeIds: [...assignedEmpIds],
            unavailableReasons,
            operatingRule: openProcesses[0].effectiveRule,
          },
        });

        if (hasLeaveBlock) {
          pushConflict({
            id: makeConflictId(date, 'LEAVE_COVERAGE_COLLISION', brand.id),
            date,
            severity: 'HARD_CONFLICT',
            category: 'LEAVE_COVERAGE_COLLISION',
            brandId: brand.id,
            podId: primaryPodId,
            message: `Leave/unavailability on ${brand.name} leaves brand uncovered on ${date}.`,
            details: {
              summary: 'Approved leave, comp-off, or unavailability removed all available coverage.',
              assignedEmployeeIds: [...assignedEmpIds],
              unavailableReasons,
            },
          });
        }
        continue;
      }

      // Brand has partial coverage -> inspect each open process individually
      for (const cal of openProcesses) {
        const proc = processById.get(cal.processId);
        if (!proc) continue;

        const workingSet = workingByDateProcess.get(`${date}|${proc.id}`) ?? new Set<string>();
        const actualStaffing = workingSet.size;
        const requiredStaffing = cal.requiredStaffing;

        if (actualStaffing >= requiredStaffing) continue;

        const asgs = assignmentsByProcess.get(proc.id) ?? [];
        const assignedIds = asgs.map((a) => a.employeeId);
        const unavailableReasons: Record<string, string> = {};
        let hasLeaveBlock = false;

        for (const empId of assignedIds) {
          if (workingSet.has(empId)) continue;
          const emp = employeeById.get(empId);
          const ovrs = overridesByEmpDate.get(`${empId}|${date}`) ?? [];
          const blocking = ovrs.find(
            (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
          );
          if (blocking) {
            hasLeaveBlock = true;
            unavailableReasons[empId] = `${blocking.type}${blocking.reason ? `: ${blocking.reason}` : ''}`;
          } else if (emp && getDayOfWeek(date) === emp.defaultWeeklyOffDay) {
            unavailableReasons[empId] = 'WEEKLY_OFF';
          } else {
            unavailableReasons[empId] = 'CAPACITY_OR_UNSCHEDULED';
          }
        }

        const primaryPodId = assignedIds[0] ? employeeById.get(assignedIds[0])?.podId : undefined;

        if (actualStaffing === 0) {
          pushConflict({
            id: makeConflictId(date, 'UNCOVERED_PROCESS', proc.id),
            date,
            severity: hasLeaveBlock ? 'HARD_CONFLICT' : 'COVERAGE_GAP',
            category: 'UNCOVERED_PROCESS',
            brandId: brand.id,
            processId: proc.id,
            podId: primaryPodId,
            message: `${brand.name} — ${proc.name} has 0/${requiredStaffing} coverage on ${date}.`,
            details: {
              summary: `Process requires ${requiredStaffing} associate(s) but has 0 working.`,
              requiredStaffing,
              actualStaffing: 0,
              assignedEmployeeIds: assignedIds,
              unavailableReasons,
              operatingRule: cal.effectiveRule,
            },
          });

          if (hasLeaveBlock) {
            pushConflict({
              id: makeConflictId(date, 'LEAVE_COVERAGE_COLLISION', proc.id),
              date,
              severity: 'HARD_CONFLICT',
              category: 'LEAVE_COVERAGE_COLLISION',
              brandId: brand.id,
              processId: proc.id,
              podId: primaryPodId,
              message: `Leave/comp-off on ${brand.name} — ${proc.name} caused 0 coverage on ${date}.`,
              details: {
                summary: 'Leave or comp-off collided with minimum staffing requirement.',
                requiredStaffing,
                actualStaffing: 0,
                assignedEmployeeIds: assignedIds,
                unavailableReasons,
              },
            });
          }
        } else {
          pushConflict({
            id: makeConflictId(date, 'INSUFFICIENT_STAFFING', proc.id),
            date,
            severity: 'COVERAGE_GAP',
            category: 'INSUFFICIENT_STAFFING',
            brandId: brand.id,
            processId: proc.id,
            podId: primaryPodId,
            message: `${brand.name} — ${proc.name} is understaffed (${actualStaffing}/${requiredStaffing}) on ${date}.`,
            details: {
              summary: `Scheduled ${actualStaffing} of ${requiredStaffing} required associate(s).`,
              requiredStaffing,
              actualStaffing,
              assignedEmployeeIds: assignedIds,
              unavailableReasons,
              operatingRule: cal.effectiveRule,
            },
          });
        }
      }
    }
  }

  // 4. Employee-level hard & soft constraint checks
  const sortedEmployees = [...dataset.employees].sort((a, b) => a.id.localeCompare(b.id));
  const weeksSeen = new Set<string>(dates.map(getWeekKey));

  for (const emp of sortedEmployees) {
    const empAssignments = assignmentsByEmployee.get(emp.id) ?? [];

    for (const date of dates) {
      const dow = getDayOfWeek(date);
      const deKey = `${date}|${emp.id}`;
      const workingBrands = workingBrandsByDateEmp.get(deKey) ?? new Set<string>();
      const workingProcs = workingProcsByDateEmp.get(deKey) ?? new Set<string>();
      const empOvrs = overridesByEmpDate.get(`${emp.id}|${date}`) ?? [];

      // Hard check: scheduled concurrent brands exceed maxConcurrentBrands
      if (workingBrands.size > emp.maxConcurrentBrands) {
        pushConflict({
          id: makeConflictId(date, 'OVERLAPPING_LOAD', emp.id, 'scheduled'),
          date,
          severity: 'HARD_CONFLICT',
          category: 'OVERLAPPING_LOAD',
          employeeId: emp.id,
          podId: emp.podId,
          message: `${emp.name} is scheduled across ${workingBrands.size} brands on ${date} (limit ${emp.maxConcurrentBrands}).`,
          details: {
            summary: 'Concurrent brand count exceeds employee maxConcurrentBrands.',
            concurrentBrands: workingBrands.size,
            maxConcurrentBrands: emp.maxConcurrentBrands,
          },
        });
      }

      // Hard check: assigned open brands exceed maxConcurrentBrands (capacity bottleneck)
      const isBlockedByLeave = empOvrs.some(
        (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
      );
      const isOffDay =
        dow === emp.defaultWeeklyOffDay && !empOvrs.some((o) => o.type === 'FORCE_AVAILABLE');

      if (!isBlockedByLeave && !isOffDay && empAssignments.length > 0) {
        const openAssignedBrands = new Set<string>();
        for (const asg of empAssignments) {
          const cal = calByDateProcess.get(`${date}|${asg.processId}`);
          if (cal?.isOpen && cal.requiredStaffing > 0) {
            openAssignedBrands.add(asg.brandId);
          }
        }
        if (openAssignedBrands.size > emp.maxConcurrentBrands) {
          pushConflict({
            id: makeConflictId(date, 'OVERLAPPING_LOAD', emp.id, 'assigned'),
            date,
            severity: 'HARD_CONFLICT',
            category: 'OVERLAPPING_LOAD',
            employeeId: emp.id,
            podId: emp.podId,
            message: `${emp.name} is assigned to ${openAssignedBrands.size} open brands on ${date} but maxConcurrentBrands is ${emp.maxConcurrentBrands}.`,
            details: {
              summary: 'Assignment exceeds maxConcurrentBrands; secondary brand(s) left uncovered.',
              concurrentBrands: openAssignedBrands.size,
              maxConcurrentBrands: emp.maxConcurrentBrands,
            },
          });
        }
      }

      // Soft check: multi-process cognitive overload (>= 3 processes in a single day)
      if (workingProcs.size >= 3 && workingBrands.size >= 2) {
        pushConflict({
          id: makeConflictId(date, 'OVERLAPPING_LOAD', emp.id, 'procs'),
          date,
          severity: 'SOFT_WARNING',
          category: 'OVERLAPPING_LOAD',
          employeeId: emp.id,
          podId: emp.podId,
          message: `${emp.name} is covering ${workingProcs.size} processes across ${workingBrands.size} brands on ${date}.`,
          details: {
            summary: 'High multi-brand process context switching on a single shift.',
            concurrentBrands: workingBrands.size,
          },
        });
      }

      // Soft check: preferredOffDays mismatch on employee's defaultWeeklyOffDay
      if (
        dow === emp.defaultWeeklyOffDay &&
        emp.preferredOffDays.length > 0 &&
        !emp.preferredOffDays.includes(dow as DayOfWeek)
      ) {
        const prefLabels = emp.preferredOffDays.map((d) => DAY_NAMES[d]).join(', ');
        pushConflict({
          id: makeConflictId(date, 'PREFERENCE_VIOLATION', emp.id, 'weekly-off'),
          date,
          severity: 'SOFT_WARNING',
          category: 'PREFERENCE_VIOLATION',
          employeeId: emp.id,
          podId: emp.podId,
          message: `${emp.name}'s scheduled off on ${DAY_NAMES[dow]} (${date}) differs from preferred off day(s): ${prefLabels}.`,
          details: {
            summary: 'Assigned weekly off day does not match employee preference.',
            preferredOffDays: emp.preferredOffDays,
            actualDayOfWeek: dow,
          },
        });
      }

      // Soft check: forced available on defaultWeeklyOffDay
      if (
        dow === emp.defaultWeeklyOffDay &&
        empOvrs.some((o) => o.type === 'FORCE_AVAILABLE') &&
        !isBlockedByLeave
      ) {
        pushConflict({
          id: makeConflictId(date, 'PREFERENCE_VIOLATION', emp.id, 'force-available'),
          date,
          severity: 'SOFT_WARNING',
          category: 'PREFERENCE_VIOLATION',
          employeeId: emp.id,
          podId: emp.podId,
          message: `${emp.name} is forced available on weekly off (${DAY_NAMES[dow]}, ${date}); schedule a comp-off.`,
          details: {
            summary: 'Employee working on default weekly off via FORCE_AVAILABLE override.',
            actualDayOfWeek: dow,
          },
        });
      }
    }

    // Weekly shift limit check per week in month
    for (const weekKey of weeksSeen) {
      const workedDates = workingDatesByWeekEmp.get(`${weekKey}|${emp.id}`) ?? new Set<string>();
      if (workedDates.size > emp.maxWeeklyShifts) {
        pushConflict({
          id: makeConflictId(weekKey, 'RULE_VIOLATION', emp.id, 'max-shifts'),
          date: weekKey,
          severity: 'HARD_CONFLICT',
          category: 'RULE_VIOLATION',
          employeeId: emp.id,
          podId: emp.podId,
          message: `${emp.name} worked ${workedDates.size} shifts in week of ${weekKey} (limit ${emp.maxWeeklyShifts}).`,
          details: {
            summary: 'Weekly shift count exceeds employee maxWeeklyShifts.',
            weeklyShifts: workedDates.size,
            maxWeeklyShifts: emp.maxWeeklyShifts,
          },
        });
      }

      // Check if maxWeeklyShifts prevented covering an open assigned day in this week
      const weekDatesInMonth = dates.filter((d) => getWeekKey(d) === weekKey);
      const openEligibleDays = weekDatesInMonth.filter((d) => {
        const dow = getDayOfWeek(d);
        const ovrs = overridesByEmpDate.get(`${emp.id}|${d}`) ?? [];
        const blocked = ovrs.some(
          (o) => o.type === 'PLANNED_LEAVE' || o.type === 'COMP_OFF' || o.type === 'UNAVAILABLE',
        );
        const off = dow === emp.defaultWeeklyOffDay && !ovrs.some((o) => o.type === 'FORCE_AVAILABLE');
        if (blocked || off) return false;
        return empAssignments.some((asg) => {
          const cal = calByDateProcess.get(`${d}|${asg.processId}`);
          return Boolean(cal?.isOpen && cal.requiredStaffing > 0);
        });
      });

      if (openEligibleDays.length > emp.maxWeeklyShifts) {
        const skippedDate = openEligibleDays[emp.maxWeeklyShifts];
        if (skippedDate) {
          pushConflict({
            id: makeConflictId(skippedDate, 'RULE_VIOLATION', emp.id, 'shift-cap-hit'),
            date: skippedDate,
            severity: 'HARD_CONFLICT',
            category: 'RULE_VIOLATION',
            employeeId: emp.id,
            podId: emp.podId,
            message: `${emp.name} hit maxWeeklyShifts (${emp.maxWeeklyShifts}) in week of ${weekKey}, leaving ${skippedDate} unstaffed.`,
            details: {
              summary: 'Brand operating days per week exceed employee maxWeeklyShifts.',
              weeklyShifts: workedDates.size,
              maxWeeklyShifts: emp.maxWeeklyShifts,
            },
          });
        }
      }
    }
  }

  // 5. Off-day auto-backup warnings (1a)
  for (const e of entries) {
    if (!e.isOffDayBackup || !e.employeeId) continue;
    const emp = employeeById.get(e.employeeId);
    pushConflict({
      id: makeConflictId(e.date, 'PREFERENCE_VIOLATION', e.employeeId, 'offday-backup'),
      date: e.date,
      severity: 'SOFT_WARNING',
      category: 'PREFERENCE_VIOLATION',
      employeeId: e.employeeId,
      podId: emp?.podId,
      message: `${emp?.name ?? e.employeeId} was pulled in on their weekly off (${e.date}); a comp-off is due.`,
      details: {
        summary: 'Auto-backup used a weekly-off day because nobody else was eligible.',
      },
    });
  }

  // 6. Explicit alert for processes with no assigned owner (1b)
  for (const p of dataset.processes) {
    if ((assignmentsByProcess.get(p.id)?.length ?? 0) > 0) continue;
    pushConflict({
      id: makeConflictId(`${month}-01`, 'UNCOVERED_PROCESS', p.id, 'no-owner'),
      date: `${month}-01`,
      severity: 'HARD_CONFLICT',
      category: 'UNCOVERED_PROCESS',
      brandId: p.brandId,
      processId: p.id,
      message: `${p.name} has no assigned employee. Assign an owner in Assignments.`,
      details: {
        summary: 'Process has no assignees; backup cover is not used for unowned processes.',
      },
    });
  }

  const severityOrder: Record<ConflictItem['severity'], number> = {
    HARD_CONFLICT: 0,
    COVERAGE_GAP: 1,
    SOFT_WARNING: 2,
  };

  return conflicts.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    const sevCmp = severityOrder[a.severity] - severityOrder[b.severity];
    if (sevCmp !== 0) return sevCmp;
    return a.id.localeCompare(b.id);
  });
}