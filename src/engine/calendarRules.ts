import type {
  Brand,
  CustomOperatingConfig,
  DayOfWeek,
  DayType,
  OperatingCalendarDay,
  OperatingRule,
  Process,
} from '../domain/types';

export function parseMonth(month: string): { year: number; monthNumber: number; daysInMonth: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());
  if (!match) {
    throw new Error(`Invalid month format "${month}". Expected YYYY-MM.`);
  }
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) {
    throw new Error(`Invalid month number "${monthNumber}" in "${month}".`);
  }
  // Day 0 of next month (using 1-indexed monthNumber as 0-indexed next month) gives days in current month
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { year, monthNumber, daysInMonth };
}

export function formatIsoDate(year: number, monthNumber: number, day: number): string {
  const m = String(monthNumber).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getMonthDates(month: string): string[] {
  const { year, monthNumber, daysInMonth } = parseMonth(month);
  const dates: string[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    dates.push(formatIsoDate(year, monthNumber, day));
  }
  return dates;
}

export function parseIsoDate(isoDate: string): { year: number; monthNumber: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date "${isoDate}". Expected YYYY-MM-DD.`);
  }
  return {
    year: Number(match[1]),
    monthNumber: Number(match[2]),
    day: Number(match[3]),
  };
}

export function getDayOfWeek(isoDate: string): DayOfWeek {
  const { year, monthNumber, day } = parseIsoDate(isoDate);
  return new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay() as DayOfWeek;
}

/**
 * Returns the ISO date (YYYY-MM-DD) of the Sunday starting the calendar week containing `isoDate`.
 */
export function getWeekKey(isoDate: string): string {
  const { year, monthNumber, day } = parseIsoDate(isoDate);
  const utc = new Date(Date.UTC(year, monthNumber - 1, day));
  const dow = utc.getUTCDay();
  utc.setUTCDate(utc.getUTCDate() - dow);
  return formatIsoDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
}

export function resolveEffectiveRule(
  brand: Brand,
  process?: Process,
): { rule: OperatingRule; customConfig?: CustomOperatingConfig } {
  if (process?.operatingRuleOverride) {
    return {
      rule: process.operatingRuleOverride,
      customConfig:
        process.operatingRuleOverride === 'CUSTOM'
          ? (process.customOperatingConfigOverride ?? brand.customOperatingConfig)
          : undefined,
    };
  }
  return {
    rule: brand.operatingRule,
    customConfig: brand.operatingRule === 'CUSTOM' ? brand.customOperatingConfig : undefined,
  };
}

export function resolveRequiredStaffing(process: Process, dayType: DayType): number {
  const overrides = process.minStaffingByDayType;
  if (!overrides) {
    return Math.max(0, process.minStaffingDefault);
  }
  if (dayType === 'HOLIDAY' && overrides.holiday !== undefined) {
    return Math.max(0, overrides.holiday);
  }
  if (dayType === 'SUNDAY' && overrides.sunday !== undefined) {
    return Math.max(0, overrides.sunday);
  }
  if (dayType === 'SATURDAY' && overrides.saturday !== undefined) {
    return Math.max(0, overrides.saturday);
  }
  if ((dayType === 'SATURDAY' || dayType === 'SUNDAY') && overrides.weekend !== undefined) {
    return Math.max(0, overrides.weekend);
  }
  if (dayType === 'WEEKDAY' && overrides.weekday !== undefined) {
    return Math.max(0, overrides.weekday);
  }
  return Math.max(0, process.minStaffingDefault);
}

export function evaluateProcessCalendarDay(
  date: string,
  brand: Brand,
  process: Process,
): OperatingCalendarDay {
  const dayOfWeek = getDayOfWeek(date);
  const isHoliday = brand.holidays.includes(date);
  const { rule, customConfig } = resolveEffectiveRule(brand, process);

  let dayType: DayType;
  if (isHoliday) {
    dayType = 'HOLIDAY';
  } else if (dayOfWeek === 0) {
    dayType = 'SUNDAY';
  } else if (dayOfWeek === 6) {
    dayType = 'SATURDAY';
  } else {
    dayType = 'WEEKDAY';
  }

  let isOpen = true;
  let closedReason: OperatingCalendarDay['closedReason'];

  switch (rule) {
    case '365_DAYS':
      isOpen = true;
      break;
    case 'DAILY_EXCEPT_HOLIDAYS':
      if (isHoliday) {
        isOpen = false;
        closedReason = 'HOLIDAY';
      }
      break;
    case 'SUN_AND_HOLIDAYS_OFF':
      if (dayOfWeek === 0) {
        isOpen = false;
        closedReason = 'SUNDAY_OFF';
      } else if (isHoliday) {
        isOpen = false;
        closedReason = 'HOLIDAY';
      }
      break;
    case 'CUSTOM': {
      const extraOpen = customConfig?.extraOpenDates?.includes(date) ?? false;
      if (extraOpen) {
        isOpen = true;
        break;
      }
      const extraClosed = customConfig?.extraClosedDates?.includes(date) ?? false;
      if (extraClosed) {
        isOpen = false;
        closedReason = 'EXTRA_CLOSED_DATE';
        break;
      }
      const closedDow = customConfig?.closedDaysOfWeek?.includes(dayOfWeek) ?? false;
      if (closedDow) {
        isOpen = false;
        closedReason = dayOfWeek === 0 ? 'SUNDAY_OFF' : 'CUSTOM_DAY_OFF';
        break;
      }
      const observeHolidays = customConfig?.observeHolidays ?? true;
      if (observeHolidays && isHoliday) {
        isOpen = false;
        closedReason = 'HOLIDAY';
      }
      break;
    }
  }

  return {
    date,
    brandId: brand.id,
    processId: process.id,
    effectiveRule: rule,
    dayType,
    isOpen,
    closedReason,
    requiredStaffing: isOpen ? resolveRequiredStaffing(process, dayType) : 0,
  };
}

export function buildMonthOperatingCalendar(
  month: string,
  brands: Brand[],
  processes: Process[],
): OperatingCalendarDay[] {
  const dates = getMonthDates(month);
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const calendar: OperatingCalendarDay[] = [];

  const sortedProcesses = [...processes].sort((a, b) => a.id.localeCompare(b.id));

  for (const date of dates) {
    for (const process of sortedProcesses) {
      const brand = brandById.get(process.brandId);
      if (!brand) continue;
      calendar.push(evaluateProcessCalendarDay(date, brand, process));
    }
  }

  return calendar;
}
