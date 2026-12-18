/**
 * Day of week using JavaScript Date.getDay() convention:
 * 0 = Sunday, 1 = Monday, ..., 6 = Saturday
 */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type EmployeeRole = 'POD_LEAD' | 'ASSOCIATE';

export type OperatingRule =
  | '365_DAYS'
  | 'DAILY_EXCEPT_HOLIDAYS'
  | 'SUN_AND_HOLIDAYS_OFF'
  | 'CUSTOM';

export interface CustomOperatingConfig {
  /** Days of week (0-6) when the brand/process does not operate */
  closedDaysOfWeek?: DayOfWeek[];
  /** Whether the brand's holiday calendar closes this brand/process */
  observeHolidays?: boolean;
  /** Additional ISO dates (YYYY-MM-DD) closed even if normally open */
  extraClosedDates?: string[];
  /** Additional ISO dates (YYYY-MM-DD) open even if normally closed */
  extraOpenDates?: string[];
}

export interface Pod {
  id: string;
  name: string;
  podLeadId: string;
}

export interface Employee {
  id: string;
  name: string;
  role: EmployeeRole;
  podId: string;
  defaultWeeklyOffDay: DayOfWeek;
  preferredOffDays: DayOfWeek[];
  /** Maximum distinct brands an employee should cover on a single day */
  maxConcurrentBrands: number;
  /** Maximum working days (shifts) per calendar week (Sun-Sat) */
  maxWeeklyShifts: number;
}

export interface Brand {
  id: string;
  name: string;
  operatingRule: OperatingRule;
  customOperatingConfig?: CustomOperatingConfig;
  /** ISO YYYY-MM-DD dates treated as public/brand holidays */
  holidays: string[];
  notes?: string;
}

export type DayType = 'WEEKDAY' | 'SATURDAY' | 'SUNDAY' | 'HOLIDAY';

export interface MinStaffingByDayType {
  weekday?: number;
  weekend?: number;
  saturday?: number;
  sunday?: number;
  holiday?: number;
}

export interface Process {
  id: string;
  brandId: string;
  name: string;
  operatingRuleOverride?: OperatingRule;
  customOperatingConfigOverride?: CustomOperatingConfig;
  minStaffingDefault: number;
  minStaffingByDayType?: MinStaffingByDayType;
}

export interface Assignment {
  id: string;
  employeeId: string;
  brandId: string;
  processId: string;
  isPrimary: boolean;
}

export type AvailabilityOverrideType =
  | 'PLANNED_LEAVE'
  | 'COMP_OFF'
  | 'UNAVAILABLE'
  | 'FORCE_AVAILABLE';

export interface AvailabilityOverride {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  type: AvailabilityOverrideType;
  reason?: string;
}

export type RosterStatus =
  | 'WORKING'
  | 'WEEKLY_OFF'
  | 'HOLIDAY'
  | 'PLANNED_LEAVE'
  | 'COMP_OFF'
  | 'UNAVAILABLE'
  | 'UNCOVERED';

export interface RosterEntry {
  id: string;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  employeeId: string | null;
  brandId: string | null;
  processId: string | null;
  status: RosterStatus;
  notes?: string;
  /** True when assigned by the Pass 2 auto-backup solver */
  isAutoBackup?: boolean;
  /** True when Pass 2 had to pull an employee on their weekly off */
  isOffDayBackup?: boolean;
}

export type ConflictSeverity = 'HARD_CONFLICT' | 'COVERAGE_GAP' | 'SOFT_WARNING';

export type ConflictCategory =
  | 'UNCOVERED_BRAND'
  | 'UNCOVERED_PROCESS'
  | 'INSUFFICIENT_STAFFING'
  | 'LEAVE_COVERAGE_COLLISION'
  | 'OVERLAPPING_LOAD'
  | 'PREFERENCE_VIOLATION'
  | 'RULE_VIOLATION';

export interface ConflictDetails {
  summary: string;
  requiredStaffing?: number;
  actualStaffing?: number;
  assignedEmployeeIds?: string[];
  unavailableReasons?: Record<string, string>;
  weeklyShifts?: number;
  maxWeeklyShifts?: number;
  concurrentBrands?: number;
  maxConcurrentBrands?: number;
  preferredOffDays?: DayOfWeek[];
  actualDayOfWeek?: DayOfWeek;
  operatingRule?: OperatingRule;
}

export interface ConflictItem {
  id: string;
  date: string; // YYYY-MM-DD
  severity: ConflictSeverity;
  category: ConflictCategory;
  brandId?: string;
  processId?: string;
  employeeId?: string;
  podId?: string;
  message: string;
  details: ConflictDetails;
}

export type ClosedReason = 'SUNDAY_OFF' | 'HOLIDAY' | 'CUSTOM_DAY_OFF' | 'EXTRA_CLOSED_DATE';

export interface OperatingCalendarDay {
  date: string; // YYYY-MM-DD
  brandId: string;
  processId: string;
  effectiveRule: OperatingRule;
  dayType: DayType;
  isOpen: boolean;
  closedReason?: ClosedReason;
  requiredStaffing: number;
}

export interface RosterDataset {
  pods: Pod[];
  employees: Employee[];
  brands: Brand[];
  processes: Process[];
  assignments: Assignment[];
  availabilityOverrides: AvailabilityOverride[];
  /** Manual date-specific backup assignments that survive regeneration */
  lockedAssignments?: LockedAssignment[];
}

export interface RosterGenerationSummary {
  month: string;
  totalDays: number;
  totalOperatingProcessDays: number;
  coveredOperatingProcessDays: number;
  uncoveredOperatingProcessDays: number;
  totalRosterEntries: number;
  workingEntries: number;
  hardConflicts: number;
  coverageGaps: number;
  softWarnings: number;
}

export interface RosterGenerationResult {
  month: string;
  generatedAt: string;
  operatingCalendar: OperatingCalendarDay[];
  entries: RosterEntry[];
  conflicts: ConflictItem[];
  summary: RosterGenerationSummary;
}


export interface LockedAssignment {
  id: string;
  date: string; // YYYY-MM-DD
  employeeId: string;
  brandId: string;
  processId: string;
  notes?: string;
}