import { useMemo, useState } from 'react';
import { CalendarDays, Edit3, Plus, Trash2, User } from 'lucide-react';
import type { RosterDataset, RosterEntry, RosterGenerationResult, RosterStatus } from '../../domain/types';
import { getDayOfWeek, getMonthDates } from '../../engine/calendarRules';
import {
  DAY_FULL,
  DAY_SHORT,
  SEVERITY_PILL_STYLE,
  STATUS_CELL_STYLE,
  STATUS_PILL_STYLE,
  summarizeEmployeeDay,
} from '../rosterUiHelpers';

interface EmployeeViewProps {
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  selectedEmployeeId: string;
  onSelectEmployeeId: (employeeId: string) => void;
  highlightedDate: string | null;
  onEditEmployeeDay: (employeeId: string, date: string) => void;
  onAddAssignment: (input: {
    employeeId: string;
    brandId: string;
    processId: string;
    isPrimary: boolean;
  }) => void;
  onRemoveAssignment: (assignmentId: string) => void;
}

export function EmployeeView({
  dataset,
  roster,
  selectedEmployeeId,
  onSelectEmployeeId,
  highlightedDate,
  onEditEmployeeDay,
  onAddAssignment,
  onRemoveAssignment,
}: EmployeeViewProps) {
  const [search, setSearch] = useState('');
  const [newBrandId, setNewBrandId] = useState(dataset.brands[0]?.id ?? '');
  const [newProcessId, setNewProcessId] = useState('');

  const dates = useMemo(() => getMonthDates(roster.month), [roster.month]);
  const podMap = useMemo(() => new Map(dataset.pods.map((p) => [p.id, p])), [dataset.pods]);
  const brandMap = useMemo(() => new Map(dataset.brands.map((b) => [b.id, b])), [dataset.brands]);
  const procMap = useMemo(() => new Map(dataset.processes.map((p) => [p.id, p])), [dataset.processes]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.employees
      .filter((e) => {
        if (!q) return true;
        const podName = podMap.get(e.podId)?.name.toLowerCase() ?? '';
        return e.name.toLowerCase().includes(q) || podName.includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [dataset.employees, podMap, search]);

  const emp =
    dataset.employees.find((e) => e.id === selectedEmployeeId) ??
    filteredEmployees[0] ??
    dataset.employees[0];

  const empEntriesByDate = useMemo(() => {
    const map = new Map<string, RosterEntry[]>();
    for (const e of roster.entries) {
      if (e.employeeId === emp.id) {
        const list = map.get(e.date) ?? [];
        list.push(e);
        map.set(e.date, list);
      }
    }
    return map;
  }, [roster.entries, emp.id]);

  const statusCounts = useMemo(() => {
    const counts: Record<RosterStatus, number> = {
      WORKING: 0,
      WEEKLY_OFF: 0,
      HOLIDAY: 0,
      PLANNED_LEAVE: 0,
      COMP_OFF: 0,
      UNAVAILABLE: 0,
      UNCOVERED: 0,
    };
    for (const date of dates) {
      const summary = summarizeEmployeeDay(empEntriesByDate.get(date) ?? []);
      counts[summary.status] += 1;
    }
    return counts;
  }, [dates, empEntriesByDate]);

  const empAssignments = useMemo(
    () => dataset.assignments.filter((a) => a.employeeId === emp.id),
    [dataset.assignments, emp.id],
  );

  const empConflicts = useMemo(
    () => roster.conflicts.filter((c) => c.employeeId === emp.id),
    [roster.conflicts, emp.id],
  );

  const brandProcessesForAdd = useMemo(
    () => dataset.processes.filter((p) => p.brandId === newBrandId),
    [dataset.processes, newBrandId],
  );
  const resolvedNewProcessId = brandProcessesForAdd.some((p) => p.id === newProcessId)
    ? newProcessId
    : brandProcessesForAdd[0]?.id ?? '';

  // Pad calendar grid to start on Sunday
  const leadingEmptyDays = dates.length > 0 ? getDayOfWeek(dates[0]) : 0;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
      {/* Employee Directory */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <User className="h-4 w-4 text-indigo-600" />
          <span>Employees ({dataset.employees.length})</span>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or pod..."
          className="mt-2.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
        />

        <div className="mt-2.5 max-h-[640px] space-y-1 overflow-y-auto pr-1">
          {filteredEmployees.map((item) => {
            const active = item.id === emp.id;
            const alertCount = roster.conflicts.filter((c) => c.employeeId === item.id).length;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEmployeeId(item.id)}
                className={`w-full rounded-lg border p-2 text-left text-xs transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-semibold text-slate-900">{item.name}</span>
                  {alertCount > 0 && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {alertCount}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{podMap.get(item.podId)?.name.split('—')[0].trim()}</span>
                  <span>{item.role === 'POD_LEAD' ? 'Pod Lead' : 'Associate'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Employee Detail */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">{emp.name}</h3>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                  {emp.role}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {podMap.get(emp.podId)?.name} · Default Off:{' '}
                <strong>{DAY_FULL[emp.defaultWeeklyOffDay]}</strong> · Preferred Off:{' '}
                <strong>
                  {emp.preferredOffDays.map((d) => DAY_FULL[d]).join(', ') || 'None'}
                </strong>{' '}
                · Max Concurrent Brands: <strong>{emp.maxConcurrentBrands}</strong> · Max Weekly Shifts:{' '}
                <strong>{emp.maxWeeklyShifts}</strong>
              </p>
            </div>
          </div>

          {/* Monthly Breakdown Counters */}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {(
              [
                ['WORKING', 'Working'],
                ['WEEKLY_OFF', 'Weekly Off'],
                ['HOLIDAY', 'Holiday'],
                ['PLANNED_LEAVE', 'Planned Leave'],
                ['COMP_OFF', 'Comp-Off'],
                ['UNAVAILABLE', 'Unavailable'],
              ] as const
            ).map(([status, label]) => (
              <div key={status} className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center">
                <div className="text-[10px] font-medium text-slate-500">{label}</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">{statusCounts[status]}</div>
              </div>
            ))}
          </div>

          {/* Assignments + Quick Add */}
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold text-slate-800">
              Brand &amp; Process Assignments ({empAssignments.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {empAssignments.map((asg) => (
                <span
                  key={asg.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                >
                  <span className="font-semibold text-slate-900">{brandMap.get(asg.brandId)?.name}</span>
                  <span className="font-mono text-[11px] text-slate-600">
                    {procMap.get(asg.processId)?.name}
                  </span>
                  {asg.isPrimary && (
                    <span className="rounded bg-indigo-100 px-1 text-[9px] font-bold text-indigo-700">
                      PRIMARY
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveAssignment(asg.id)}
                    title="Remove assignment"
                    className="ml-0.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              {empAssignments.length === 0 && (
                <span className="text-xs text-slate-500">
                  No brand-specific assignments (Pod Leadership schedule).
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select
                value={newBrandId}
                onChange={(e) => setNewBrandId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                {dataset.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={resolvedNewProcessId}
                onChange={(e) => setNewProcessId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                {brandProcessesForAdd.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!resolvedNewProcessId}
                onClick={() =>
                  onAddAssignment({
                    employeeId: emp.id,
                    brandId: newBrandId,
                    processId: resolvedNewProcessId,
                    isPrimary: empAssignments.length === 0,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Assign Process
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Monthly Calendar */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-indigo-600" />
              <h4 className="text-sm font-semibold text-slate-900">
                Monthly Schedule ({roster.month})
              </h4>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Edit3 className="h-3 w-3" /> Click any day to edit leave / comp-off / availability
            </span>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1.5 text-xs">
            {DAY_SHORT.map((d) => (
              <div key={d} className="py-1 text-center text-[11px] font-semibold text-slate-500">
                {d}
              </div>
            ))}

            {Array.from({ length: leadingEmptyDays }).map((_, idx) => (
              <div key={`pad-${idx}`} className="h-20 rounded-lg bg-slate-50/40" />
            ))}

            {dates.map((date) => {
              const summary = summarizeEmployeeDay(empEntriesByDate.get(date) ?? []);
              const isHighlighted = highlightedDate === date;
              const brandLabel = summary.brandIds
                .map((bid) => brandMap.get(bid)?.name ?? bid)
                .join(', ');
              const procLabel = summary.processIds
                .map((pid) => procMap.get(pid)?.name ?? pid)
                .join(', ');

              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => onEditEmployeeDay(emp.id, date)}
                  className={`flex h-20 flex-col justify-between rounded-lg border p-1.5 text-left transition ${
                    STATUS_CELL_STYLE[summary.status]
                  } ${isHighlighted ? 'ring-2 ring-indigo-600' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold">{date.slice(8)}</span>
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
                        STATUS_PILL_STYLE[summary.status]
                      }`}
                    >
                      {summary.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="truncate text-[10px] font-medium">
                    {brandLabel || (summary.status === 'WORKING' ? 'Pod Oversight' : summary.notes || '—')}
                  </div>
                  {procLabel && <div className="truncate text-[9px] opacity-80">{procLabel}</div>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Employee Personal Conflicts & Warnings */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">
            Personal Conflicts &amp; Warnings ({empConflicts.length})
          </h4>
          <div className="mt-2.5 space-y-2">
            {empConflicts.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEVERITY_PILL_STYLE[c.severity]}`}>
                      {c.severity}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">{c.date}</span>
                    <span className="font-mono text-[10px] text-slate-500">{c.category}</span>
                  </div>
                  <div className="mt-1 font-medium text-slate-900">{c.message}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onEditEmployeeDay(emp.id, c.date)}
                  className="shrink-0 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Edit Date
                </button>
              </div>
            ))}
            {empConflicts.length === 0 && (
              <p className="text-xs text-slate-500">No personal conflicts or warnings for {emp.name}.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
