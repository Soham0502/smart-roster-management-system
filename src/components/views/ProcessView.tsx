import { useMemo } from 'react';
import { Layers } from 'lucide-react';
import type { OperatingCalendarDay, RosterDataset, RosterGenerationResult } from '../../domain/types';
import { getMonthDates } from '../../engine/calendarRules';
import { formatDayLabel, SEVERITY_PILL_STYLE } from '../rosterUiHelpers';

interface ProcessViewProps {
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  selectedProcessName: string;
  onSelectProcessName: (name: string) => void;
  highlightedDate: string | null;
  onSelectBrand: (brandId: string) => void;
  onSuggestBackup: (date: string, brandId: string, processId: string) => void;
}

export function ProcessView({
  dataset,
  roster,
  selectedProcessName,
  onSelectProcessName,
  highlightedDate,
  onSelectBrand,
  onSuggestBackup,
}: ProcessViewProps) {
  const dates = useMemo(() => getMonthDates(roster.month), [roster.month]);

  const processNames = useMemo(
    () => Array.from(new Set(dataset.processes.map((p) => p.name))).sort(),
    [dataset.processes],
  );

  const activeProcessName = processNames.includes(selectedProcessName)
    ? selectedProcessName
    : processNames[0] ?? 'CS';

  const brandMap = useMemo(() => new Map(dataset.brands.map((b) => [b.id, b])), [dataset.brands]);
  const empMap = useMemo(() => new Map(dataset.employees.map((e) => [e.id, e])), [dataset.employees]);

  const matchingProcesses = useMemo(
    () => dataset.processes.filter((p) => p.name === activeProcessName),
    [dataset.processes, activeProcessName],
  );

  const matchingProcessIds = useMemo(
    () => new Set(matchingProcesses.map((p) => p.id)),
    [matchingProcesses],
  );

  const calByDateProc = useMemo(() => {
    const map = new Map<string, OperatingCalendarDay>();
    for (const cal of roster.operatingCalendar) {
      if (matchingProcessIds.has(cal.processId)) {
        map.set(`${cal.date}|${cal.processId}`, cal);
      }
    }
    return map;
  }, [roster.operatingCalendar, matchingProcessIds]);

  const workingByDateProc = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of roster.entries) {
      if (e.status === 'WORKING' && e.processId && e.employeeId && matchingProcessIds.has(e.processId)) {
        const key = `${e.date}|${e.processId}`;
        const list = map.get(key) ?? [];
        if (!list.includes(e.employeeId)) list.push(e.employeeId);
        map.set(key, list);
      }
    }
    return map;
  }, [roster.entries, matchingProcessIds]);

  const processConflicts = useMemo(
    () =>
      roster.conflicts.filter(
        (c) => (c.processId && matchingProcessIds.has(c.processId)) || c.category === 'UNCOVERED_BRAND',
      ),
    [roster.conflicts, matchingProcessIds],
  );

  const relevantConflicts = useMemo(
    () =>
      processConflicts.filter((c) => {
        if (c.processId) return matchingProcessIds.has(c.processId);
        if (c.brandId) return matchingProcesses.some((p) => p.brandId === c.brandId);
        return false;
      }),
    [processConflicts, matchingProcessIds, matchingProcesses],
  );

  return (
    <div className="space-y-4">
      {/* Process Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-indigo-600" />
          <span className="text-sm font-semibold text-slate-900">Select Process Queue</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {processNames.map((name) => {
            const count = dataset.processes.filter((p) => p.name === name).length;
            const active = name === activeProcessName;
            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelectProcessName(name)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {name} ({count} brands)
              </button>
            );
          })}
        </div>
      </div>

      {/* Cross-Brand Process Staffing Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {activeProcessName} — Cross-Brand Staffing Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Inspect operating rules (including process-level overrides) and daily actual vs. required staffing across{' '}
              {matchingProcesses.length} brands.
            </p>
          </div>
          <span className="text-[11px] text-slate-500">Click any gap cell to assign backup</span>
        </div>

        <div className="mt-3 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="sticky left-0 z-10 min-w-[220px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold">
                  Brand &amp; Assigned Staff
                </th>
                {dates.map((date) => {
                  const { dayNum, dowShort } = formatDayLabel(date);
                  return (
                    <th
                      key={date}
                      className={`min-w-[34px] px-1 py-1.5 text-center ${
                        highlightedDate === date ? 'bg-indigo-100 text-indigo-900' : ''
                      }`}
                    >
                      <div className="text-[10px]">{dowShort[0]}</div>
                      <div className="font-mono text-[11px] font-bold">{dayNum}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matchingProcesses.map((proc) => {
                const brand = brandMap.get(proc.brandId);
                const assignedNames = dataset.assignments
                  .filter((a) => a.processId === proc.id)
                  .map((a) => empMap.get(a.employeeId)?.name ?? a.employeeId);
                const effectiveRule = proc.operatingRuleOverride ?? brand?.operatingRule;

                return (
                  <tr key={proc.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onSelectBrand(proc.brandId)}
                        className="text-left hover:text-indigo-700"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          {brand?.name}
                          {proc.operatingRuleOverride && (
                            <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                              OVERRIDE
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">{effectiveRule}</div>
                        <div className="truncate text-[10px] text-slate-500">
                          {assignedNames.join(', ') || 'Unassigned'}
                        </div>
                      </button>
                    </td>

                    {dates.map((date) => {
                      const cal = calByDateProc.get(`${date}|${proc.id}`);
                      if (!cal || !cal.isOpen) {
                        return (
                          <td key={date} className="p-0.5 text-center">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-slate-100 text-[9px] text-slate-400">
                              OFF
                            </span>
                          </td>
                        );
                      }

                      const actual = (workingByDateProc.get(`${date}|${proc.id}`) ?? []).length;
                      const req = cal.requiredStaffing;
                      const isZero = actual === 0;
                      const isUnder = actual > 0 && actual < req;

                      return (
                        <td key={date} className="p-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              if (actual < req) {
                                onSuggestBackup(date, proc.brandId, proc.id);
                              }
                            }}
                            className={`inline-flex h-7 w-7 items-center justify-center rounded border font-mono text-[10px] font-bold ${
                              isZero
                                ? 'cursor-pointer border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200'
                                : isUnder
                                  ? 'cursor-pointer border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            } ${highlightedDate === date ? 'ring-2 ring-indigo-600' : ''}`}
                          >
                            {actual}/{req}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Process Conflicts */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <h4 className="text-sm font-semibold text-slate-900">
          {activeProcessName} Queue Alerts ({relevantConflicts.length})
        </h4>
        <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
          {relevantConflicts.map((c) => {
            const targetProcId =
              c.processId ?? matchingProcesses.find((p) => p.brandId === c.brandId)?.id;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEVERITY_PILL_STYLE[c.severity]}`}>
                      {c.severity}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">{c.date}</span>
                  </div>
                  <div className="mt-1 font-medium text-slate-900">{c.message}</div>
                </div>
                {c.brandId && targetProcId && c.severity !== 'SOFT_WARNING' && (
                  <button
                    type="button"
                    onClick={() => onSuggestBackup(c.date, c.brandId!, targetProcId)}
                    className="shrink-0 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                  >
                    Assign Backup
                  </button>
                )}
              </div>
            );
          })}
          {relevantConflicts.length === 0 && (
            <p className="text-xs text-slate-500">All {activeProcessName} queues are fully covered.</p>
          )}
        </div>
      </div>
    </div>
  );
}
