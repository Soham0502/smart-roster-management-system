import type { RosterDataset, RosterGenerationResult } from '../domain/types';

export function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvLines(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const headerLine = headers.map(escapeCsvField).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvField).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function buildRosterCsv(
  roster: RosterGenerationResult,
  dataset: RosterDataset,
): string {
  const empMap = new Map(dataset.employees.map((e) => [e.id, e]));
  const podMap = new Map(dataset.pods.map((p) => [p.id, p]));
  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const procMap = new Map(dataset.processes.map((p) => [p.id, p]));

  const sortedEntries = [...roster.entries].sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    const empA = a.employeeId ? empMap.get(a.employeeId)?.name ?? a.employeeId : 'ZZZ_UNCOVERED';
    const empB = b.employeeId ? empMap.get(b.employeeId)?.name ?? b.employeeId : 'ZZZ_UNCOVERED';
    const empCmp = empA.localeCompare(empB);
    if (empCmp !== 0) return empCmp;
    const brandA = a.brandId ? brandMap.get(a.brandId)?.name ?? a.brandId : '';
    const brandB = b.brandId ? brandMap.get(b.brandId)?.name ?? b.brandId : '';
    return brandA.localeCompare(brandB);
  });

  const headers = [
    'Month',
    'Date',
    'Employee',
    'Role',
    'Pod',
    'Brand',
    'Process',
    'Status',
    'Notes',
  ];

  const rows = sortedEntries.map((entry) => {
    const emp = entry.employeeId ? empMap.get(entry.employeeId) : undefined;
    const pod = emp ? podMap.get(emp.podId) : undefined;
    const brand = entry.brandId ? brandMap.get(entry.brandId) : undefined;
    const proc = entry.processId ? procMap.get(entry.processId) : undefined;

    return [
      entry.month,
      entry.date,
      emp ? emp.name : 'UNCOVERED SLOT',
      emp ? emp.role : '',
      pod ? pod.name : '',
      brand ? brand.name : '',
      proc ? proc.name : '',
      entry.status,
      entry.notes ?? '',
    ];
  });

  return toCsvLines(headers, rows);
}

export function buildConflictsCsv(
  roster: RosterGenerationResult,
  dataset: RosterDataset,
): string {
  const empMap = new Map(dataset.employees.map((e) => [e.id, e]));
  const podMap = new Map(dataset.pods.map((p) => [p.id, p]));
  const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
  const procMap = new Map(dataset.processes.map((p) => [p.id, p]));

  const headers = [
    'Date',
    'Severity',
    'Constraint Type',
    'Category',
    'Pod',
    'Brand',
    'Process',
    'Employee',
    'Message',
    'Details',
  ];

  const rows = roster.conflicts.map((c) => [
    c.date,
    c.severity,
    c.severity === 'SOFT_WARNING' ? 'Soft Preference / Load' : 'Mandatory Constraint',
    c.category,
    c.podId ? podMap.get(c.podId)?.name ?? c.podId : '',
    c.brandId ? brandMap.get(c.brandId)?.name ?? c.brandId : '',
    c.processId ? procMap.get(c.processId)?.name ?? c.processId : '',
    c.employeeId ? empMap.get(c.employeeId)?.name ?? c.employeeId : '',
    c.message,
    c.details.summary,
  ]);

  return toCsvLines(headers, rows);
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
