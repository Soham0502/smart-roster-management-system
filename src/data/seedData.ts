import type {
  Assignment,
  AvailabilityOverride,
  Brand,
  Employee,
  Pod,
  Process,
  RosterDataset,
} from '../domain/types';

export const STANDARD_HOLIDAYS: string[] = [
  '2026-12-25', // Christmas Day
  '2027-01-01', // New Year's Day
  '2027-01-26', // Republic Day
];

export const SEED_PODS: Pod[] = [
  { id: 'pod-alpha', name: 'Alpha Pod — Apparel & Lifestyle', podLeadId: 'emp-01' },
  { id: 'pod-beta', name: 'Beta Pod — Beauty & Skincare', podLeadId: 'emp-08' },
  { id: 'pod-gamma', name: 'Gamma Pod — Wellness & Nutrition', podLeadId: 'emp-15' },
  { id: 'pod-delta', name: 'Delta Pod — Electronics & Gear', podLeadId: 'emp-22' },
  { id: 'pod-epsilon', name: 'Epsilon Pod — Home & Gourmet', podLeadId: 'emp-29' },
];

export const SEED_EMPLOYEES: Employee[] = [
  // Alpha Pod (7: 1 Pod Lead + 6 Associates)
  { id: 'emp-01', name: 'Ananya Sharma', role: 'POD_LEAD', podId: 'pod-alpha', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-02', name: 'Kabir Verma', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 0, preferredOffDays: [0, 6], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-03', name: 'Sneha Patel', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 2, preferredOffDays: [2], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-04', name: 'Arjun Nair', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 3, preferredOffDays: [3], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-05', name: 'Divya Iyer', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-06', name: 'Karan Malhotra', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 1, preferredOffDays: [1], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-07', name: 'Nisha Gupta', role: 'ASSOCIATE', podId: 'pod-alpha', defaultWeeklyOffDay: 0, preferredOffDays: [6], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },

  // Beta Pod (7: 1 Pod Lead + 6 Associates)
  { id: 'emp-08', name: 'Rohan Kulkarni', role: 'POD_LEAD', podId: 'pod-beta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-09', name: 'Tanya Deshmukh', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-10', name: 'Aditya Joshi', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 4, preferredOffDays: [4], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-11', name: 'Pooja Chatterjee', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 5, preferredOffDays: [5], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-12', name: 'Siddharth Roy', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-13', name: 'Megha Sen', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 5 },
  { id: 'emp-14', name: 'Harshvardhan Singh', role: 'ASSOCIATE', podId: 'pod-beta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },

  // Gamma Pod (6: 1 Pod Lead + 5 Associates)
  { id: 'emp-15', name: 'Meera Nair', role: 'POD_LEAD', podId: 'pod-gamma', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-16', name: 'Rahul Banerjee', role: 'ASSOCIATE', podId: 'pod-gamma', defaultWeeklyOffDay: 1, preferredOffDays: [1], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-17', name: 'Ishita Bose', role: 'ASSOCIATE', podId: 'pod-gamma', defaultWeeklyOffDay: 2, preferredOffDays: [2], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-18', name: 'Pranav Kulkarni', role: 'ASSOCIATE', podId: 'pod-gamma', defaultWeeklyOffDay: 4, preferredOffDays: [4], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-19', name: 'Shreya Agarwal', role: 'ASSOCIATE', podId: 'pod-gamma', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-20', name: 'Nikhil Tiwari', role: 'ASSOCIATE', podId: 'pod-gamma', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },

  // Delta Pod (6: 1 Pod Lead + 5 Associates)
  { id: 'emp-21', name: 'Ritika Kapoor', role: 'ASSOCIATE', podId: 'pod-delta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-22', name: 'Vikramaditya Rao', role: 'POD_LEAD', podId: 'pod-delta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-23', name: 'Devika Menon', role: 'ASSOCIATE', podId: 'pod-delta', defaultWeeklyOffDay: 1, preferredOffDays: [1], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-24', name: 'Amanpreet Gill', role: 'ASSOCIATE', podId: 'pod-delta', defaultWeeklyOffDay: 3, preferredOffDays: [3], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-25', name: 'Yashwant Hegde', role: 'ASSOCIATE', podId: 'pod-delta', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-26', name: 'Sakshi Bhardwaj', role: 'ASSOCIATE', podId: 'pod-delta', defaultWeeklyOffDay: 6, preferredOffDays: [6], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },

  // Epsilon Pod (6: 1 Pod Lead + 5 Associates)
  { id: 'emp-27', name: 'Varun Krishnan', role: 'ASSOCIATE', podId: 'pod-epsilon', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-28', name: 'Kriti Saxena', role: 'ASSOCIATE', podId: 'pod-epsilon', defaultWeeklyOffDay: 2, preferredOffDays: [2], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-29', name: 'Priya Menon', role: 'POD_LEAD', podId: 'pod-epsilon', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 2, maxWeeklyShifts: 6 },
  { id: 'emp-30', name: 'Gaurav Mishra', role: 'ASSOCIATE', podId: 'pod-epsilon', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-31', name: 'Anjali Pillai', role: 'ASSOCIATE', podId: 'pod-epsilon', defaultWeeklyOffDay: 0, preferredOffDays: [0], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
  { id: 'emp-32', name: 'Tarun Khanna', role: 'ASSOCIATE', podId: 'pod-epsilon', defaultWeeklyOffDay: 4, preferredOffDays: [4], maxConcurrentBrands: 1, maxWeeklyShifts: 6 },
];

export const SEED_BRANDS: Brand[] = [
  // 16 Single-Employee Brands (80%)
  { id: 'brand-01', name: 'Loom & Linen', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Apparel D2C; Mon-Sat support' },
  { id: 'brand-02', name: 'SoleCraft Co.', operatingRule: '365_DAYS', holidays: [], notes: 'Footwear D2C; 365-day single-agent coverage (high risk on leave/off)' },
  { id: 'brand-03', name: 'ThreadTheory', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS, '2026-12-26'], notes: 'Includes Dec 26 Boxing Day holiday' },
  { id: 'brand-04', name: 'Monsoon Basics', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Rainwear & essentials' },
  { id: 'brand-05', name: 'Velvet & Clay', operatingRule: 'DAILY_EXCEPT_HOLIDAYS', holidays: [...STANDARD_HOLIDAYS], notes: 'Ceramic lifestyle; open Sundays' },
  { id: 'brand-06', name: 'Glowveda Skin', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Ayurvedic skincare' },
  { id: 'brand-07', name: 'DewDrop Organics', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Assigned associate has maxWeeklyShifts=5' },
  { id: 'brand-08', name: 'PureTress Hair', operatingRule: 'DAILY_EXCEPT_HOLIDAYS', holidays: [...STANDARD_HOLIDAYS], notes: 'Haircare D2C' },
  { id: 'brand-09', name: 'Zenith Greens', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Superfoods & matcha' },
  { id: 'brand-10', name: 'VitalSip Hydration', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Electrolyte mixes' },
  { id: 'brand-11', name: 'VoltEdge Accessories', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Shared single-agent with PixelDock (overlap edge case)' },
  { id: 'brand-12', name: 'PixelDock Gear', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Desk & USB-C gear' },
  { id: 'brand-13', name: 'HearthStone Kitchen', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Cast iron & cookware' },
  {
    id: 'brand-14',
    name: 'Roast & Ritual',
    operatingRule: 'CUSTOM',
    customOperatingConfig: {
      closedDaysOfWeek: [0],
      observeHolidays: true,
      extraClosedDates: ['2026-12-31'],
    },
    holidays: [...STANDARD_HOLIDAYS],
    notes: 'Specialty coffee; custom rule closes Dec 31 inventory day',
  },
  { id: 'brand-15', name: 'Timber & Twill', operatingRule: 'SUN_AND_HOLIDAYS_OFF', holidays: [...STANDARD_HOLIDAYS], notes: 'Home textiles' },
  { id: 'brand-16', name: 'Saffron Trail', operatingRule: 'DAILY_EXCEPT_HOLIDAYS', holidays: [...STANDARD_HOLIDAYS], notes: 'Gourmet pantry' },

  // 4 Multi-Employee Brands (20%)
  { id: 'brand-17', name: 'Verve Athleisure', operatingRule: '365_DAYS', holidays: [...STANDARD_HOLIDAYS], notes: 'Shared CS (2 on weekdays) + separate ACC/NDR; NDR closed Sun & holidays' },
  { id: 'brand-18', name: 'Kora Botanicals', operatingRule: 'DAILY_EXCEPT_HOLIDAYS', holidays: [...STANDARD_HOLIDAYS, '2026-12-26'], notes: 'Separate specialists per process' },
  { id: 'brand-19', name: 'Aether Audio', operatingRule: '365_DAYS', holidays: [...STANDARD_HOLIDAYS], notes: '3-agent rotating CS + Catalog Ops Sun/holiday off' },
  { id: 'brand-20', name: 'NutriPulse Labs', operatingRule: '365_DAYS', holidays: [], notes: 'High-volume supplements; 3-agent shared CS' },
];

export const SEED_PROCESSES: Process[] = [
  // Single-employee brands (16)
  { id: 'proc-01-cs', brandId: 'brand-01', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-01-ret', brandId: 'brand-01', name: 'Retention', minStaffingDefault: 1 },

  { id: 'proc-02-cs', brandId: 'brand-02', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-02-acc', brandId: 'brand-02', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-02-ndr', brandId: 'brand-02', name: 'NDR', minStaffingDefault: 1 },

  { id: 'proc-03-cs', brandId: 'brand-03', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-03-acc', brandId: 'brand-03', name: 'ACC', minStaffingDefault: 1 },

  { id: 'proc-04-cs', brandId: 'brand-04', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-04-ndr', brandId: 'brand-04', name: 'NDR', minStaffingDefault: 1 },

  { id: 'proc-05-cs', brandId: 'brand-05', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-05-acc', brandId: 'brand-05', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-05-ret', brandId: 'brand-05', name: 'Retention', minStaffingDefault: 1 },

  { id: 'proc-06-cs', brandId: 'brand-06', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-06-ret', brandId: 'brand-06', name: 'Retention', minStaffingDefault: 1 },

  { id: 'proc-07-cs', brandId: 'brand-07', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-07-acc', brandId: 'brand-07', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-07-ndr', brandId: 'brand-07', name: 'NDR', minStaffingDefault: 1 },

  { id: 'proc-08-cs', brandId: 'brand-08', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-08-acc', brandId: 'brand-08', name: 'ACC', minStaffingDefault: 1 },

  { id: 'proc-09-cs', brandId: 'brand-09', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-09-ret', brandId: 'brand-09', name: 'Retention', minStaffingDefault: 1 },

  { id: 'proc-10-cs', brandId: 'brand-10', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-10-acc', brandId: 'brand-10', name: 'ACC', minStaffingDefault: 1 },

  { id: 'proc-11-cs', brandId: 'brand-11', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-11-ndr', brandId: 'brand-11', name: 'NDR', minStaffingDefault: 1 },

  { id: 'proc-12-cs', brandId: 'brand-12', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-12-acc', brandId: 'brand-12', name: 'ACC', minStaffingDefault: 1 },

  { id: 'proc-13-cs', brandId: 'brand-13', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-13-ndr', brandId: 'brand-13', name: 'NDR', minStaffingDefault: 1 },

  { id: 'proc-14-cs', brandId: 'brand-14', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-14-ret', brandId: 'brand-14', name: 'Retention', minStaffingDefault: 1 },

  { id: 'proc-15-cs', brandId: 'brand-15', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-15-cat', brandId: 'brand-15', name: 'Catalog Ops', minStaffingDefault: 1 },

  { id: 'proc-16-cs', brandId: 'brand-16', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-16-ndr', brandId: 'brand-16', name: 'NDR', minStaffingDefault: 1 },

  // Multi-employee brands (4)
  // Brand 17: Verve Athleisure (emp-02, emp-03 share CS; emp-04 handles ACC & NDR)
  {
    id: 'proc-17-cs',
    brandId: 'brand-17',
    name: 'CS',
    minStaffingDefault: 2,
    minStaffingByDayType: { weekday: 2, weekend: 1, holiday: 1 },
  },
  { id: 'proc-17-acc', brandId: 'brand-17', name: 'ACC', minStaffingDefault: 1 },
  {
    id: 'proc-17-ndr',
    brandId: 'brand-17',
    name: 'NDR',
    operatingRuleOverride: 'SUN_AND_HOLIDAYS_OFF',
    minStaffingDefault: 1,
  },

  // Brand 18: Kora Botanicals (emp-09 CS; emp-10 ACC & Retention; emp-11 NDR)
  { id: 'proc-18-cs', brandId: 'brand-18', name: 'CS', minStaffingDefault: 1 },
  { id: 'proc-18-acc', brandId: 'brand-18', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-18-ret', brandId: 'brand-18', name: 'Retention', minStaffingDefault: 1 },
  { id: 'proc-18-ndr', brandId: 'brand-18', name: 'NDR', minStaffingDefault: 1 },

  // Brand 19: Aether Audio (emp-23, emp-24, emp-26 share CS; emp-24 ACC; emp-23 NDR; emp-26 Catalog Ops)
  {
    id: 'proc-19-cs',
    brandId: 'brand-19',
    name: 'CS',
    minStaffingDefault: 2,
    minStaffingByDayType: { weekday: 2, weekend: 1, holiday: 1 },
  },
  { id: 'proc-19-acc', brandId: 'brand-19', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-19-ndr', brandId: 'brand-19', name: 'NDR', minStaffingDefault: 1 },
  {
    id: 'proc-19-cat',
    brandId: 'brand-19',
    name: 'Catalog Ops',
    operatingRuleOverride: 'SUN_AND_HOLIDAYS_OFF',
    minStaffingDefault: 1,
  },

  // Brand 20: NutriPulse Labs (emp-16, emp-17, emp-18 share CS; emp-17 ACC; emp-18 Retention)
  {
    id: 'proc-20-cs',
    brandId: 'brand-20',
    name: 'CS',
    minStaffingDefault: 2,
    minStaffingByDayType: { weekday: 2, weekend: 1 },
  },
  { id: 'proc-20-acc', brandId: 'brand-20', name: 'ACC', minStaffingDefault: 1 },
  { id: 'proc-20-ret', brandId: 'brand-20', name: 'Retention', minStaffingDefault: 1 },
];

export const SEED_ASSIGNMENTS: Assignment[] = [
  // Single-employee brands (16 brands -> 15 associates; emp-25 covers both brand-11 & brand-12)
  { id: 'asg-01', employeeId: 'emp-05', brandId: 'brand-01', processId: 'proc-01-cs', isPrimary: true },
  { id: 'asg-02', employeeId: 'emp-05', brandId: 'brand-01', processId: 'proc-01-ret', isPrimary: false },

  { id: 'asg-03', employeeId: 'emp-06', brandId: 'brand-02', processId: 'proc-02-cs', isPrimary: true },
  { id: 'asg-04', employeeId: 'emp-06', brandId: 'brand-02', processId: 'proc-02-acc', isPrimary: false },
  { id: 'asg-05', employeeId: 'emp-06', brandId: 'brand-02', processId: 'proc-02-ndr', isPrimary: false },

  { id: 'asg-06', employeeId: 'emp-21', brandId: 'brand-03', processId: 'proc-03-cs', isPrimary: true },
  { id: 'asg-07', employeeId: 'emp-21', brandId: 'brand-03', processId: 'proc-03-acc', isPrimary: false },

  { id: 'asg-08', employeeId: 'emp-27', brandId: 'brand-04', processId: 'proc-04-cs', isPrimary: true },
  { id: 'asg-09', employeeId: 'emp-27', brandId: 'brand-04', processId: 'proc-04-ndr', isPrimary: false },

  { id: 'asg-10', employeeId: 'emp-07', brandId: 'brand-05', processId: 'proc-05-cs', isPrimary: true },
  { id: 'asg-11', employeeId: 'emp-07', brandId: 'brand-05', processId: 'proc-05-acc', isPrimary: false },
  { id: 'asg-12', employeeId: 'emp-07', brandId: 'brand-05', processId: 'proc-05-ret', isPrimary: false },

  { id: 'asg-13', employeeId: 'emp-12', brandId: 'brand-06', processId: 'proc-06-cs', isPrimary: true },
  { id: 'asg-14', employeeId: 'emp-12', brandId: 'brand-06', processId: 'proc-06-ret', isPrimary: false },

  { id: 'asg-15', employeeId: 'emp-13', brandId: 'brand-07', processId: 'proc-07-cs', isPrimary: true },
  { id: 'asg-16', employeeId: 'emp-13', brandId: 'brand-07', processId: 'proc-07-acc', isPrimary: false },
  { id: 'asg-17', employeeId: 'emp-13', brandId: 'brand-07', processId: 'proc-07-ndr', isPrimary: false },

  { id: 'asg-18', employeeId: 'emp-14', brandId: 'brand-08', processId: 'proc-08-cs', isPrimary: true },
  { id: 'asg-19', employeeId: 'emp-14', brandId: 'brand-08', processId: 'proc-08-acc', isPrimary: false },

  { id: 'asg-20', employeeId: 'emp-19', brandId: 'brand-09', processId: 'proc-09-cs', isPrimary: true },
  { id: 'asg-21', employeeId: 'emp-19', brandId: 'brand-09', processId: 'proc-09-ret', isPrimary: false },

  { id: 'asg-22', employeeId: 'emp-20', brandId: 'brand-10', processId: 'proc-10-cs', isPrimary: true },
  { id: 'asg-23', employeeId: 'emp-20', brandId: 'brand-10', processId: 'proc-10-acc', isPrimary: false },

  // emp-25 covers both brand-11 and brand-12 despite maxConcurrentBrands = 1 (intentional overlap conflict)
  { id: 'asg-24', employeeId: 'emp-25', brandId: 'brand-11', processId: 'proc-11-cs', isPrimary: true },
  { id: 'asg-25', employeeId: 'emp-25', brandId: 'brand-11', processId: 'proc-11-ndr', isPrimary: false },
  { id: 'asg-26', employeeId: 'emp-25', brandId: 'brand-12', processId: 'proc-12-cs', isPrimary: true },
  { id: 'asg-27', employeeId: 'emp-25', brandId: 'brand-12', processId: 'proc-12-acc', isPrimary: false },

  { id: 'asg-28', employeeId: 'emp-28', brandId: 'brand-13', processId: 'proc-13-cs', isPrimary: true },
  { id: 'asg-29', employeeId: 'emp-28', brandId: 'brand-13', processId: 'proc-13-ndr', isPrimary: false },

  { id: 'asg-30', employeeId: 'emp-30', brandId: 'brand-14', processId: 'proc-14-cs', isPrimary: true },
  { id: 'asg-31', employeeId: 'emp-30', brandId: 'brand-14', processId: 'proc-14-ret', isPrimary: false },

  { id: 'asg-32', employeeId: 'emp-31', brandId: 'brand-15', processId: 'proc-15-cs', isPrimary: true },
  { id: 'asg-33', employeeId: 'emp-31', brandId: 'brand-15', processId: 'proc-15-cat', isPrimary: false },

  { id: 'asg-34', employeeId: 'emp-32', brandId: 'brand-16', processId: 'proc-16-cs', isPrimary: true },
  { id: 'asg-35', employeeId: 'emp-32', brandId: 'brand-16', processId: 'proc-16-ndr', isPrimary: false },

  // Multi-employee brand 17: Verve Athleisure (emp-02, emp-03, emp-04)
  { id: 'asg-36', employeeId: 'emp-02', brandId: 'brand-17', processId: 'proc-17-cs', isPrimary: true },
  { id: 'asg-37', employeeId: 'emp-03', brandId: 'brand-17', processId: 'proc-17-cs', isPrimary: true },
  { id: 'asg-38', employeeId: 'emp-04', brandId: 'brand-17', processId: 'proc-17-acc', isPrimary: true },
  { id: 'asg-39', employeeId: 'emp-04', brandId: 'brand-17', processId: 'proc-17-ndr', isPrimary: false },

  // Multi-employee brand 18: Kora Botanicals (emp-09, emp-10, emp-11)
  { id: 'asg-40', employeeId: 'emp-09', brandId: 'brand-18', processId: 'proc-18-cs', isPrimary: true },
  { id: 'asg-41', employeeId: 'emp-10', brandId: 'brand-18', processId: 'proc-18-acc', isPrimary: true },
  { id: 'asg-42', employeeId: 'emp-10', brandId: 'brand-18', processId: 'proc-18-ret', isPrimary: false },
  { id: 'asg-43', employeeId: 'emp-11', brandId: 'brand-18', processId: 'proc-18-ndr', isPrimary: true },

  // Multi-employee brand 19: Aether Audio (emp-23, emp-24, emp-26)
  { id: 'asg-44', employeeId: 'emp-23', brandId: 'brand-19', processId: 'proc-19-cs', isPrimary: true },
  { id: 'asg-45', employeeId: 'emp-23', brandId: 'brand-19', processId: 'proc-19-ndr', isPrimary: false },
  { id: 'asg-46', employeeId: 'emp-24', brandId: 'brand-19', processId: 'proc-19-cs', isPrimary: true },
  { id: 'asg-47', employeeId: 'emp-24', brandId: 'brand-19', processId: 'proc-19-acc', isPrimary: false },
  { id: 'asg-48', employeeId: 'emp-26', brandId: 'brand-19', processId: 'proc-19-cs', isPrimary: true },
  { id: 'asg-49', employeeId: 'emp-26', brandId: 'brand-19', processId: 'proc-19-cat', isPrimary: false },

  // Multi-employee brand 20: NutriPulse Labs (emp-16, emp-17, emp-18)
  { id: 'asg-50', employeeId: 'emp-16', brandId: 'brand-20', processId: 'proc-20-cs', isPrimary: true },
  { id: 'asg-51', employeeId: 'emp-17', brandId: 'brand-20', processId: 'proc-20-cs', isPrimary: true },
  { id: 'asg-52', employeeId: 'emp-17', brandId: 'brand-20', processId: 'proc-20-acc', isPrimary: false },
  { id: 'asg-53', employeeId: 'emp-18', brandId: 'brand-20', processId: 'proc-20-cs', isPrimary: true },
  { id: 'asg-54', employeeId: 'emp-18', brandId: 'brand-20', processId: 'proc-20-ret', isPrimary: false },
];

export const SEED_AVAILABILITY_OVERRIDES: AvailabilityOverride[] = [
  // Single-employee 365-day brand (brand-02) planned leave -> Leave/Coverage collision
  { id: 'ovr-01', employeeId: 'emp-06', date: '2026-12-10', type: 'PLANNED_LEAVE', reason: 'Family wedding in Jaipur' },
  { id: 'ovr-02', employeeId: 'emp-06', date: '2026-12-11', type: 'PLANNED_LEAVE', reason: 'Family wedding in Jaipur' },

  // Verve Athleisure CS: emp-03 has weekly off Tuesday (Dec 15), and emp-02 takes comp-off on Dec 15 -> 0/2 CS coverage
  { id: 'ovr-03', employeeId: 'emp-02', date: '2026-12-15', type: 'COMP_OFF', reason: 'Comp-off for Cyber Monday peak shift' },

  // Kora Botanicals: emp-10 unavailable Dec 18 -> ACC & Retention uncovered
  { id: 'ovr-04', employeeId: 'emp-10', date: '2026-12-18', type: 'UNAVAILABLE', reason: 'Medical appointment' },

  // Aether Audio: emp-24 normally off Wed (Dec 16), forced available for winter sale launch
  { id: 'ovr-05', employeeId: 'emp-24', date: '2026-12-16', type: 'FORCE_AVAILABLE', reason: 'Winter Sale launch coverage' },

  // Single-employee brand-01 (Loom & Linen) planned leave on Dec 21
  { id: 'ovr-06', employeeId: 'emp-05', date: '2026-12-21', type: 'PLANNED_LEAVE', reason: 'Personal leave' },

  // January 2027 overrides so testing 2027-01 also showcases conflicts
  { id: 'ovr-07', employeeId: 'emp-09', date: '2027-01-08', type: 'PLANNED_LEAVE', reason: 'Annual winter leave' },
  { id: 'ovr-08', employeeId: 'emp-16', date: '2027-01-12', type: 'COMP_OFF', reason: 'New Year weekend coverage comp-off' },
];

export function createSeedDataset(): RosterDataset {
  return structuredClone({
    pods: SEED_PODS,
    employees: SEED_EMPLOYEES,
    brands: SEED_BRANDS,
    processes: SEED_PROCESSES,
    assignments: SEED_ASSIGNMENTS,
    availabilityOverrides: SEED_AVAILABILITY_OVERRIDES,
  });
}
