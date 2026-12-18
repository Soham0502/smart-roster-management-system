import type {
  ConflictSeverity,
  DayOfWeek,
  RosterEntry,
  RosterStatus,
} from '../domain/types';
import { getDayOfWeek } from '../engine/calendarRules';

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const STATUS_SHORT_LABEL: Record<RosterStatus, string> = {
  WORKING: 'W',
  WEEKLY_OFF: 'O',
  HOLIDAY: 'H',
  PLANNED_LEAVE: 'L',
  COMP_OFF: 'C',
  UNAVAILABLE: 'U',
  UNCOVERED: '!',
};

export const STATUS_CELL_STYLE: Record<RosterStatus, string> = {
  WORKING: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  WEEKLY_OFF: 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200',
  HOLIDAY: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100',
  PLANNED_LEAVE: 'bg-purple-100 text-purple-800 border-purple-300 hover:bg-purple-200',
  COMP_OFF: 'bg-teal-100 text-teal-800 border-teal-300 hover:bg-teal-200',
  UNAVAILABLE: 'bg-orange-100 text-orange-800 border-orange-300 hover:bg-orange-200',
  UNCOVERED: 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-200',
};

export const STATUS_PILL_STYLE: Record<RosterStatus, string> = {
  WORKING: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  WEEKLY_OFF: 'bg-slate-100 text-slate-700 border-slate-200',
  HOLIDAY: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  PLANNED_LEAVE: 'bg-purple-100 text-purple-800 border-purple-200',
  COMP_OFF: 'bg-teal-100 text-teal-800 border-teal-200',
  UNAVAILABLE: 'bg-orange-100 text-orange-800 border-orange-200',
  UNCOVERED: 'bg-rose-100 text-rose-800 border-rose-200 font-semibold',
};

export const SEVERITY_PILL_STYLE: Record<ConflictSeverity, string> = {
  HARD_CONFLICT: 'bg-rose-100 text-rose-800 border-rose-200',
  COVERAGE_GAP: 'bg-amber-100 text-amber-800 border-amber-200',
  SOFT_WARNING: 'bg-sky-100 text-sky-800 border-sky-200',
};

export function formatDayLabel(isoDate: string): { dayNum: string; dow: DayOfWeek; dowShort: string } {
  const dow = getDayOfWeek(isoDate);
  return {
    dayNum: isoDate.slice(8, 10),
    dow,
    dowShort: DAY_SHORT[dow],
  };
}

/**
 * Summarizes an employee's entries for a single date into a primary status + brand/process labels.
 */
export function summarizeEmployeeDay(dayEntries: RosterEntry[]): {
  status: RosterStatus;
  brandIds: string[];
  processIds: string[];
  notes?: string;
} {
  if (dayEntries.length === 0) {
    return { status: 'WEEKLY_OFF', brandIds: [], processIds: [] };
  }
  const working = dayEntries.filter((e) => e.status === 'WORKING');
  if (working.length > 0) {
    const brandIds = Array.from(
      new Set(working.map((e) => e.brandId).filter((id): id is string => Boolean(id))),
    );
    const processIds = Array.from(
      new Set(working.map((e) => e.processId).filter((id): id is string => Boolean(id))),
    );
    return {
      status: 'WORKING',
      brandIds,
      processIds,
      notes: working.find((e) => e.notes)?.notes,
    };
  }
  const first = dayEntries[0];
  return {
    status: first.status,
    brandIds: first.brandId ? [first.brandId] : [],
    processIds: first.processId ? [first.processId] : [],
    notes: first.notes,
  };
}
