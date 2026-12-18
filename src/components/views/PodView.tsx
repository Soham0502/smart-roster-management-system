import { useMemo, useState } from 'react';
import { AlertOctagon, ShieldAlert, UserCheck, Users } from 'lucide-react';
import type { RosterDataset, RosterEntry, RosterGenerationResult } from '../../domain/types';
import { getMonthDates } from '../../engine/calendarRules';
import {
  DAY_FULL,
  formatDayLabel,
  SEVERITY_PILL_STYLE,
  STATUS_CELL_STYLE,
  STATUS_SHORT_LABEL,
  summarizeEmployeeDay,
} from '../rosterUiHelpers';

interface PodViewProps {
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  selectedPodId: string;
  onSelectPodId: (podId: string) => void;
  highlightedDate: string | null;
  onEditEmployeeDay: (employeeId: string, date: string) => void;
  onSelectEmployee: (employeeId: string) => void;
  onSuggestBackup: (date: string, brandId: string, processId?: string) => void;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function PodView({
  dataset,
  roster,
  selectedPodId,
  onSelectPodId,
  highlightedDate,
  onEditEmployeeDay,
  onSelectEmployee,
  onSuggestBackup,
}: PodViewProps) {
  const [onlyPodConflictsWithGaps, setOnlyPodConflictsWithGaps] = useState(false);
  const dates = useMemo(() => getMonthDates(roster.month), [roster.month]);

  const empMap = useMemo(() => new Map(dataset.employees.map((e) => [e.id, e])), [dataset.employees]);
  const brandMap = useMemo(() => new Map(dataset.brands.map((b) => [b.id, b])), [dataset.brands]);

  const podSummaries = useMemo(() => {
    return dataset.pods.map((pod) => {
      const members = dataset.employees.filter((e) => e.podId === pod.id);
      const memberIds = new Set(members.map((m) => m.id));
      const brandIds = new Set(
        dataset.assignments.filter((a) => memberIds.has(a.employeeId)).map((a) => a.brandId),
      );
      const podConflicts = roster.conflicts.filter(
        (c) => c.podId === pod.id || (c.employeeId && memberIds.has(c.employeeId)),
      );
      const hard = podConflicts.filter((c) => c.severity === 'HARD_CONFLICT').length;
      const gaps = podConflicts.filter((c) => c.severity === 'COVERAGE_GAP').length;
      const soft = podConflicts.filter((c) => c.severity === 'SOFT_WARNING').length;
      return {
        pod,
        lead: empMap.get(pod.podLeadId),
        members,
        brandIds: [...brandIds],
        podConflicts,
        hard,
        gaps,
        soft,
      };
    });
  }, [dataset, roster.conflicts, empMap]);

  const activePod = podSummaries.find((p) => p.pod.id === selectedPodId) ?? podSummaries[0];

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

  if (!activePod) return null;

  const visiblePodConflicts = onlyPodConflictsWithGaps
    ? activePod.podConflicts.filter((c) => c.severity !== 'SOFT_WARNING')
    : activePod.podConflicts;

  return (
    <div className="space-y-5">
      {/* Pod Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {podSummaries.map(({ pod, lead, members, brandIds, hard, gaps, soft }) => {
          const isSelected = pod.id === activePod.pod.id;
          return (
            <button
              key={pod.id}
              type="button"
              onClick={() => onSelectPodId(pod.id)}
              className={`rounded-xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-500'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-bold text-slate-900">{pod.name.split('—')[0].trim()}</div>
              <div className="truncate text-[11px] text-slate-500">{pod.name.split('—')[1]?.trim()}</div>

              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-700">
                <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                <span className="truncate">{lead?.name ?? 'Unassigned'}</span>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                <span>{members.length} members</span>
                <span>{brandIds.length} brands</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold">
                {hard > 0 && <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-800">{hard} hard</span>}
                {gaps > 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">{gaps} gaps</span>}
                {soft > 0 && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-800">{soft} soft</span>}
                {hard === 0 && gaps === 0 && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">Healthy</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Pod Header & Schedule */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">{activePod.pod.name}</h3>
            <p className="text-xs text-slate-500">
              Pod Lead: <strong className="text-slate-700">{activePod.lead?.name}</strong> ·{' '}
              {activePod.members.length} employees · Brands:{' '}
              {activePod.brandIds.map((bid) => brandMap.get(bid)?.name ?? bid).join(', ')}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Users className="h-4 w-4 text-indigo-600" />
            <span>Click any day cell to edit availability</span>
          </div>
        </div>

        <div className="mt-4 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="sticky left-0 z-10 min-w-[200px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                  Team Member (Default Off)
                </th>
                {dates.map((date) => {
                  const { dayNum, dow, dowShort } = formatDayLabel(date);
                  const isWeekend = dow === 0 || dow === 6;
                  const isToday = date === TODAY_ISO;
                  return (
                    <th
                      key={date}
                      className={`min-w-[36px] px-1 py-1.5 text-center ${
                        isToday ? 'border-l-2 border-l-indigo-500' : ''
                      } ${
                        highlightedDate === date
                          ? 'bg-indigo-100 text-indigo-900'
                          : isWeekend
                            ? 'bg-slate-100/90 text-slate-700'
                            : ''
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
              {activePod.members.map((emp) => {
                const empBrands = Array.from(
                  new Set(
                    dataset.assignments
                      .filter((a) => a.employeeId === emp.id)
                      .map((a) => brandMap.get(a.brandId)?.name ?? a.brandId),
                  ),
                );
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2 shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                      <button
                        type="button"
                        onClick={() => onSelectEmployee(emp.id)}
                        className="text-left transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          {emp.name}
                          {emp.role === 'POD_LEAD' && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] text-indigo-700">
                              LEAD
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Off: {DAY_FULL[emp.defaultWeeklyOffDay]}
                          {empBrands.length > 0 ? ` · ${empBrands.join(', ')}` : ' · Pod Oversight'}
                        </div>
                      </button>
                    </td>
                    {dates.map((date) => {
                      const { dow } = formatDayLabel(date);
                      const isWeekend = dow === 0 || dow === 6;
                      const isToday = date === TODAY_ISO;
                      const dayEntries = entriesByEmpDate.get(`${emp.id}|${date}`) ?? [];
                      const summary = summarizeEmployeeDay(dayEntries);
                      const isAutoBackup = dayEntries.some((e) => e.isAutoBackup);
                      const isOffDayBackup = dayEntries.some((e) => e.isOffDayBackup);
                      const brandLabel = summary.brandIds
                        .map((bid) => brandMap.get(bid)?.name ?? bid)
                        .join(', ');

                      const tooltipParts = [
                        emp.name,
                        date,
                        summary.status,
                        brandLabel || undefined,
                        isOffDayBackup ? 'off-day backup' : isAutoBackup ? 'auto backup' : undefined,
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
                              isOffDayBackup
                                ? 'ring-1 ring-amber-400'
                                : isAutoBackup
                                  ? 'ring-1 ring-violet-400'
                                  : ''
                            }`}
                          >
                            {STATUS_SHORT_LABEL[summary.status]}
                            {(isOffDayBackup || isAutoBackup) && (
                              <span
                                className={`absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ${
                                  isOffDayBackup ? 'bg-amber-500' : 'bg-violet-500'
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
            </tbody>
          </table>
        </div>
      </div>

      {/* Pod Conflicts & Gaps */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-rose-600" />
            <h4 className="text-sm font-semibold text-slate-900">
              Pod Conflicts &amp; Coverage Gaps ({visiblePodConflicts.length})
            </h4>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={onlyPodConflictsWithGaps}
              onChange={(e) => setOnlyPodConflictsWithGaps(e.target.checked)}
              className="rounded border-slate-300"
            />
            Hide soft warnings
          </label>
        </div>

        <div className="mt-3 space-y-2">
          {visiblePodConflicts.map((c) => (
            <div
              key={c.id}
              className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEVERITY_PILL_STYLE[c.severity]}`}
                  >
                    {c.severity}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">{c.date}</span>
                  <span className="font-mono text-[10px] text-slate-500">{c.category}</span>
                </div>
                <div className="mt-1 font-medium text-slate-900">{c.message}</div>
              </div>
              {c.brandId && c.severity !== 'SOFT_WARNING' && (
                <button
                  type="button"
                  onClick={() => onSuggestBackup(c.date, c.brandId!, c.processId)}
                  className="shrink-0 rounded-md bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                >
                  Find Pod Backup
                </button>
              )}
            </div>
          ))}
          {visiblePodConflicts.length === 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
              <ShieldAlert className="h-4 w-4 text-emerald-600" />
              No conflicts matching filter in {activePod.pod.name}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}