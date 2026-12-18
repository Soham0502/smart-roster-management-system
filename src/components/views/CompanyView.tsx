import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type {
  ConflictItem,
  Employee,
  RosterDataset,
  RosterEntry,
  RosterGenerationResult,
} from '../../domain/types';
import { getMonthDates } from '../../engine/calendarRules';
import {
  formatDayLabel,
  STATUS_CELL_STYLE,
  STATUS_SHORT_LABEL,
  summarizeEmployeeDay,
} from '../rosterUiHelpers';

interface CompanyViewProps {
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  highlightedDate: string | null;
  highlightedEmployeeId: string | null;
  onEditEmployeeDay: (employeeId: string, date: string) => void;
  onSelectEmployee: (employeeId: string) => void;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function CompanyView({
  dataset,
  roster,
  highlightedDate,
  highlightedEmployeeId,
  onEditEmployeeDay,
  onSelectEmployee,
}: CompanyViewProps) {
  const [podFilter, setPodFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const dates = useMemo(() => getMonthDates(roster.month), [roster.month]);

  const entriesByEmpDate = useMemo(() => {
    const map = new Map<string, RosterEntry[]>();
    for (const e of roster.entries) {
      if (!e.employeeId) continue;
      const key = `${e.employeeId}|${e.date}`;
      const list = map.get(key) ?? [];
      list.push(e);
      map.set(key, list);
    }
    return map;
  }, [roster.entries]);

  const conflictsByEmpDate = useMemo(() => {
    const map = new Map<string, ConflictItem[]>();
    for (const c of roster.conflicts) {
      if (!c.employeeId) continue;
      const key = `${c.employeeId}|${c.date}`;
      const list = map.get(key) ?? [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [roster.conflicts]);

  const dailyGapCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of roster.conflicts) {
      if (c.severity === 'HARD_CONFLICT' || c.severity === 'COVERAGE_GAP') {
        map.set(c.date, (map.get(c.date) ?? 0) + 1);
      }
    }
    return map;
  }, [roster.conflicts]);

  const brandMap = useMemo(() => new Map(dataset.brands.map((b) => [b.id, b])), [dataset.brands]);

  const groupedPods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.pods
      .filter((p) => podFilter === 'ALL' || p.id === podFilter)
      .map((pod) => {
        const members = dataset.employees
          .filter((e) => e.podId === pod.id)
          .filter((e) => {
            if (!q) return true;
            return e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
          })
          .sort((a, b) => {
            if (a.role !== b.role) return a.role === 'POD_LEAD' ? -1 : 1;
            return a.name.localeCompare(b.name);
          });
        return { pod, members };
      })
      .filter((g) => g.members.length > 0);
  }, [dataset.pods, dataset.employees, podFilter, search]);

  return (
    <div className="space-y-4">
      {/* Toolbar & Legend */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter employees..."
              className="w-48 rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            />
          </div>
          <select
            value={podFilter}
            onChange={(e) => setPodFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="ALL">All Pods ({dataset.pods.length})</option>
            {dataset.pods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-medium text-slate-500">Click any cell to edit:</span>
          {(
            [
              ['W', 'Working', 'bg-emerald-50 text-emerald-800 border-emerald-200'],
              ['O', 'Weekly Off', 'bg-slate-100 text-slate-600 border-slate-200'],
              ['H', 'Holiday/Closed', 'bg-indigo-50 text-indigo-700 border-indigo-200'],
              ['L', 'Planned Leave', 'bg-purple-100 text-purple-800 border-purple-300'],
              ['C', 'Comp-Off', 'bg-teal-100 text-teal-800 border-teal-300'],
              ['U', 'Unavailable', 'bg-orange-100 text-orange-800 border-orange-300'],
            ] as const
          ).map(([code, label, cls]) => (
            <span key={code} className="inline-flex items-center gap-1 text-slate-600">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] font-bold ${cls}`}
              >
                {code}
              </span>
              {label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
            Auto backup
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Off-day backup
          </span>
        </div>
      </div>

      {/* Matrix */}
      <div className="overflow-auto rounded-xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <th className="sticky left-0 z-20 min-w-[200px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                Employee / Pod
              </th>
              {dates.map((date) => {
                const { dayNum, dow, dowShort } = formatDayLabel(date);
                const isWeekend = dow === 0 || dow === 6;
                const isToday = date === TODAY_ISO;
                const isHighlighted = highlightedDate === date;
                return (
                  <th
                    key={date}
                    className={`min-w-[36px] px-1 py-1.5 text-center font-medium ${
                      isToday ? 'border-l-2 border-l-indigo-500' : ''
                    } ${
                      isHighlighted
                        ? 'bg-indigo-100 text-indigo-900'
                        : isWeekend
                          ? 'bg-slate-100/90 text-slate-700'
                          : ''
                    }`}
                  >
                    <div className="text-[10px] uppercase">{dowShort[0]}</div>
                    <div className="font-mono text-[11px] font-bold">{dayNum}</div>
                  </th>
                );
              })}
            </tr>
            {/* Daily Issue Summary Row */}
            <tr className="border-b border-slate-200 bg-slate-50/70">
              <th className="sticky left-0 z-20 border-r border-slate-200 bg-slate-50 px-3 py-1 text-left text-[10px] font-semibold uppercase tracking-wide text-slate-500 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                Daily Hard/Gap Alerts
              </th>
              {dates.map((date) => {
                const { dow } = formatDayLabel(date);
                const isWeekend = dow === 0 || dow === 6;
                const isToday = date === TODAY_ISO;
                const gaps = dailyGapCount.get(date) ?? 0;
                return (
                  <th
                    key={date}
                    className={`px-0.5 py-1 text-center font-mono text-[10px] ${
                      isToday ? 'border-l-2 border-l-indigo-500' : ''
                    } ${isWeekend ? 'bg-slate-100/70' : ''}`}
                  >
                    {gaps > 0 ? (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-100 px-1 font-bold text-rose-700">
                        {gaps}
                      </span>
                    ) : (
                      <span className="text-emerald-600">✓</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {groupedPods.map(({ pod, members }) => (
              <PodGroupRows
                key={pod.id}
                podName={pod.name}
                members={members}
                dates={dates}
                entriesByEmpDate={entriesByEmpDate}
                conflictsByEmpDate={conflictsByEmpDate}
                brandMap={brandMap}
                highlightedDate={highlightedDate}
                highlightedEmployeeId={highlightedEmployeeId}
                onEditEmployeeDay={onEditEmployeeDay}
                onSelectEmployee={onSelectEmployee}
              />
            ))}
            {groupedPods.length === 0 && (
              <tr>
                <td colSpan={dates.length + 1} className="px-4 py-10 text-center text-xs text-slate-500">
                  No employees match your filter.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setPodFilter('ALL');
                      setSearch('');
                    }}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Clear filters
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PodGroupRows({
  podName,
  members,
  dates,
  entriesByEmpDate,
  conflictsByEmpDate,
  brandMap,
  highlightedDate,
  highlightedEmployeeId,
  onEditEmployeeDay,
  onSelectEmployee,
}: {
  podName: string;
  members: Employee[];
  dates: string[];
  entriesByEmpDate: Map<string, RosterEntry[]>;
  conflictsByEmpDate: Map<string, ConflictItem[]>;
  brandMap: Map<string, { name: string }>;
  highlightedDate: string | null;
  highlightedEmployeeId: string | null;
  onEditEmployeeDay: (employeeId: string, date: string) => void;
  onSelectEmployee: (employeeId: string) => void;
}) {
  return (
    <>
      <tr className="border-y border-slate-200 bg-slate-100/80">
        <td
          colSpan={dates.length + 1}
          className="sticky left-0 z-10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-700"
        >
          {podName} ({members.length})
        </td>
      </tr>
      {members.map((emp) => {
        const isEmpHighlighted = highlightedEmployeeId === emp.id;
        return (
          <tr
            key={emp.id}
            className={`border-b border-slate-100 ${isEmpHighlighted ? 'bg-indigo-50/40' : 'hover:bg-slate-50/60'}`}
          >
            <td
              className={`sticky left-0 z-10 border-r border-slate-200 px-3 py-1.5 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)] ${
                isEmpHighlighted ? 'bg-indigo-50' : 'bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectEmployee(emp.id)}
                className="flex w-full items-center justify-between gap-2 text-left transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span className="truncate font-medium text-slate-900">{emp.name}</span>
                {emp.role === 'POD_LEAD' && (
                  <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                    LEAD
                  </span>
                )}
              </button>
            </td>

            {dates.map((date) => {
              const { dow } = formatDayLabel(date);
              const isWeekend = dow === 0 || dow === 6;
              const isToday = date === TODAY_ISO;
              const dayEntries = entriesByEmpDate.get(`${emp.id}|${date}`) ?? [];
              const summary = summarizeEmployeeDay(dayEntries);
              const dayConflicts = conflictsByEmpDate.get(`${emp.id}|${date}`) ?? [];
              const hasHard = dayConflicts.some((c) => c.severity === 'HARD_CONFLICT');
              const isAutoBackup = dayEntries.some((e) => e.isAutoBackup);
              const isOffDayBackup = dayEntries.some((e) => e.isOffDayBackup);
              const isHighlighted = highlightedDate === date && isEmpHighlighted;
              const brandLabel = summary.brandIds
                .map((bid) => brandMap.get(bid)?.name ?? bid)
                .join(', ');

              const tooltipParts = [
                emp.name,
                date,
                summary.status,
                brandLabel || undefined,
                isOffDayBackup ? 'off-day backup' : isAutoBackup ? 'auto backup' : undefined,
                dayConflicts.length ? `${dayConflicts.length} alert(s)` : undefined,
              ].filter(Boolean);

              return (
                <td
                  key={date}
                  className={`p-0.5 text-center ${
                    isToday ? 'border-l-2 border-l-indigo-500' : ''
                  } ${isWeekend ? 'bg-slate-50/90' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onEditEmployeeDay(emp.id, date)}
                    title={tooltipParts.join(' · ')}
                    className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded border text-[10px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      STATUS_CELL_STYLE[summary.status]
                    } ${
                      isHighlighted
                        ? 'ring-2 ring-indigo-600 ring-offset-1'
                        : isOffDayBackup
                          ? 'ring-1 ring-amber-400'
                          : isAutoBackup
                            ? 'ring-1 ring-violet-400'
                            : ''
                    }`}
                  >
                    {STATUS_SHORT_LABEL[summary.status]}
                    {(dayConflicts.length > 0 || isOffDayBackup || isAutoBackup) && (
                      <span
                        className={`absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ${
                          hasHard
                            ? 'bg-rose-600'
                            : dayConflicts.length > 0
                              ? 'bg-sky-500'
                              : isOffDayBackup
                                ? 'bg-amber-500'
                                : 'bg-violet-500'
                        }`}
                      />
                    )}
                  </button>
                </td>
              );
            })}
          </tr>
        );
      })}
    </>
  );
}