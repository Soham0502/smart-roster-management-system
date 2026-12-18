import { useMemo, useState } from 'react';
import { Building2, Calendar, UserPlus } from 'lucide-react';
import type { OperatingCalendarDay, RosterDataset, RosterGenerationResult } from '../../domain/types';
import { getMonthDates } from '../../engine/calendarRules';
import { DAY_FULL, formatDayLabel, SEVERITY_PILL_STYLE } from '../rosterUiHelpers';

interface BrandViewProps {
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  selectedBrandId: string;
  onSelectBrandId: (brandId: string) => void;
  highlightedDate: string | null;
  highlightedProcessId?: string | null;
  onSelectEmployee: (employeeId: string) => void;
  onSuggestBackup: (date: string, brandId: string, processId: string) => void;
}

export function BrandView({
  dataset,
  roster,
  selectedBrandId,
  onSelectBrandId,
  highlightedDate,
  highlightedProcessId,
  onSelectEmployee,
  onSuggestBackup,
}: BrandViewProps) {
  const [search, setSearch] = useState('');
  const [onlyBrandsWithGaps, setOnlyBrandsWithGaps] = useState(false);

  const dates = useMemo(() => getMonthDates(roster.month), [roster.month]);

  const empMap = useMemo(() => new Map(dataset.employees.map((e) => [e.id, e])), [dataset.employees]);
  const procMap = useMemo(() => new Map(dataset.processes.map((p) => [p.id, p])), [dataset.processes]);

  const workingCountByDateProc = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of roster.entries) {
      if (e.status === 'WORKING' && e.processId && e.employeeId) {
        const key = `${e.date}|${e.processId}`;
        const list = map.get(key) ?? [];
        if (!list.includes(e.employeeId)) list.push(e.employeeId);
        map.set(key, list);
      }
    }
    return map;
  }, [roster.entries]);

  const brandMeta = useMemo(() => {
    return dataset.brands.map((brand) => {
      const asgs = dataset.assignments.filter((a) => a.brandId === brand.id);
      const uniqueEmps = new Set(asgs.map((a) => a.employeeId));
      const conflicts = roster.conflicts.filter((c) => c.brandId === brand.id);
      const hardOrGap = conflicts.filter((c) => c.severity !== 'SOFT_WARNING').length;
      return {
        brand,
        employeeCount: uniqueEmps.size,
        hardOrGap,
        conflicts,
      };
    });
  }, [dataset.brands, dataset.assignments, roster.conflicts]);

  const filteredBrands = useMemo(() => {
    const q = search.trim().toLowerCase();
    return brandMeta.filter(({ brand, hardOrGap }) => {
      if (onlyBrandsWithGaps && hardOrGap === 0) return false;
      if (!q) return true;
      return brand.name.toLowerCase().includes(q) || brand.operatingRule.toLowerCase().includes(q);
    });
  }, [brandMeta, search, onlyBrandsWithGaps]);

  const selectedBrand =
    dataset.brands.find((b) => b.id === selectedBrandId) ?? filteredBrands[0]?.brand ?? dataset.brands[0];

  const brandProcesses = useMemo(
    () => dataset.processes.filter((p) => p.brandId === selectedBrand.id),
    [dataset.processes, selectedBrand.id],
  );

  const brandAssignments = useMemo(
    () => dataset.assignments.filter((a) => a.brandId === selectedBrand.id),
    [dataset.assignments, selectedBrand.id],
  );

  const calByDateProc = useMemo(() => {
    const map = new Map<string, OperatingCalendarDay>();
    for (const cal of roster.operatingCalendar) {
      if (cal.brandId === selectedBrand.id) {
        map.set(`${cal.date}|${cal.processId}`, cal);
      }
    }
    return map;
  }, [roster.operatingCalendar, selectedBrand.id]);

  const brandConflicts = useMemo(
    () => roster.conflicts.filter((c) => c.brandId === selectedBrand.id),
    [roster.conflicts, selectedBrand.id],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[270px_1fr]">
      {/* Brand Selector Sidebar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Building2 className="h-4 w-4 text-indigo-600" />
          <span>D2C Brands ({dataset.brands.length})</span>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brand or rule..."
          className="mt-2.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
        />

        <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
          <input
            type="checkbox"
            checked={onlyBrandsWithGaps}
            onChange={(e) => setOnlyBrandsWithGaps(e.target.checked)}
            className="rounded border-slate-300"
          />
          Only brands with alerts
        </label>

        <div className="mt-3 max-h-[580px] space-y-1.5 overflow-y-auto pr-1">
          {filteredBrands.map(({ brand, employeeCount, hardOrGap }) => {
            const active = brand.id === selectedBrand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => onSelectBrandId(brand.id)}
                className={`w-full rounded-lg border p-2.5 text-left text-xs transition ${
                  active
                    ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-900">{brand.name}</span>
                  {hardOrGap > 0 ? (
                    <span className="shrink-0 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                      {hardOrGap}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      OK
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                  <span className="font-mono">{brand.operatingRule}</span>
                  <span>{employeeCount === 1 ? '1 dedicated' : `${employeeCount} agents`}</span>
                </div>
              </button>
            );
          })}
          {filteredBrands.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              No brands match filter.{' '}
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setOnlyBrandsWithGaps(false);
                }}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Selected Brand Detail */}
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">{selectedBrand.name}</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                  {selectedBrand.operatingRule}
                </span>
                {(() => {
                  const empCount = new Set(brandAssignments.map((a) => a.employeeId)).size;
                  return (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        empCount <= 1
                          ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                          : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                      }`}
                    >
                      {empCount <= 1 ? 'Single-Resource (1 dedicated)' : `Multi-Employee (${empCount} agents)`}
                    </span>
                  );
                })()}
              </div>
              {selectedBrand.notes && <p className="mt-1 text-xs text-slate-600">{selectedBrand.notes}</p>}
            </div>

            <div className="text-right text-[11px] text-slate-500">
              <div className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                Holidays ({selectedBrand.holidays.length}):
              </div>
              <div className="font-mono">
                {selectedBrand.holidays.length > 0 ? selectedBrand.holidays.join(', ') : 'None (365)'}
              </div>
            </div>
          </div>

          {/* Assigned Staff */}
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-700">Assigned Employees &amp; Processes</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {brandAssignments.map((asg) => {
                const emp = empMap.get(asg.employeeId);
                const proc = procMap.get(asg.processId);
                return (
                  <button
                    key={asg.id}
                    type="button"
                    onClick={() => emp && onSelectEmployee(emp.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs hover:border-indigo-300 hover:bg-indigo-50/50"
                  >
                    <span className="font-semibold text-slate-900">{emp?.name}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 ring-1 ring-slate-200">
                      {proc?.name}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      (Off: {emp ? DAY_FULL[emp.defaultWeeklyOffDay].slice(0, 3) : '—'})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Brand Process Staffing Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              Daily Operating Calendar vs. Scheduled Staffing (Actual / Required)
            </h4>
            <span className="text-[11px] text-slate-500">
              Click any red/amber gap cell to assign backup coverage
            </span>
          </div>

          <div className="mt-3 overflow-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="sticky left-0 z-10 min-w-[160px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold">
                    Process (Rule)
                  </th>
                  {dates.map((date) => {
                    const { dayNum, dowShort } = formatDayLabel(date);
                    return (
                      <th
                        key={date}
                        className={`min-w-[36px] px-1 py-1.5 text-center ${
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
                {brandProcesses.map((proc) => {
                  const isProcHighlighted = highlightedProcessId === proc.id;
                  return (
                    <tr key={proc.id} className={isProcHighlighted ? 'bg-indigo-50/40' : ''}>
                      <td
                        className={`sticky left-0 z-10 border-r border-slate-200 px-3 py-2 ${
                          isProcHighlighted ? 'bg-indigo-50' : 'bg-white'
                        }`}
                      >
                        <div className="font-semibold text-slate-900">{proc.name}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {proc.operatingRuleOverride ?? selectedBrand.operatingRule} · min {proc.minStaffingDefault}
                        </div>
                      </td>
                      {dates.map((date) => {
                        const cal = calByDateProc.get(`${date}|${proc.id}`);
                        if (!cal || !cal.isOpen) {
                          return (
                            <td key={date} className="p-0.5 text-center">
                              <span
                                title={`${date}: Closed (${cal?.closedReason ?? 'OFF'})`}
                                className="inline-flex h-7 w-8 items-center justify-center rounded bg-slate-100 text-[10px] font-medium text-slate-400"
                              >
                                OFF
                              </span>
                            </td>
                          );
                        }

                        const workingIds = workingCountByDateProc.get(`${date}|${proc.id}`) ?? [];
                        const actual = workingIds.length;
                        const req = cal.requiredStaffing;
                        const isUncovered = actual === 0;
                        const isUnder = actual > 0 && actual < req;
                        const cellHighlighted =
                          highlightedDate === date && (!highlightedProcessId || isProcHighlighted);

                        return (
                          <td key={date} className="p-0.5 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                if (actual < req) {
                                  onSuggestBackup(date, selectedBrand.id, proc.id);
                                }
                              }}
                              title={`${proc.name} on ${date}: ${actual}/${req} working (${
                                workingIds.map((id) => empMap.get(id)?.name ?? id).join(', ') || 'None'
                              })`}
                              className={`inline-flex h-7 w-8 items-center justify-center rounded border font-mono text-[10px] font-bold transition ${
                                isUncovered
                                  ? 'cursor-pointer border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200'
                                  : isUnder
                                    ? 'cursor-pointer border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              } ${cellHighlighted ? 'ring-2 ring-indigo-600' : ''}`}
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

        {/* Brand Alerts */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h4 className="text-sm font-semibold text-slate-900">
            Brand Alerts ({brandConflicts.length})
          </h4>
          <div className="mt-2.5 space-y-2">
            {brandConflicts.map((c) => (
              <div
                key={c.id}
                className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SEVERITY_PILL_STYLE[c.severity]}`}>
                      {c.severity}
                    </span>
                    <span className="font-mono text-[11px] text-slate-600">{c.date}</span>
                    <span className="font-mono text-[10px] text-slate-500">{c.category}</span>
                  </div>
                  <div className="mt-1 font-medium text-slate-900">{c.message}</div>
                </div>
                {c.severity !== 'SOFT_WARNING' && (
                  <button
                    type="button"
                    onClick={() =>
                      onSuggestBackup(
                        c.date,
                        selectedBrand.id,
                        c.processId ?? brandProcesses[0]?.id ?? '',
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Assign Backup
                  </button>
                )}
              </div>
            ))}
            {brandConflicts.length === 0 && (
              <p className="text-xs text-slate-500">100% staffed with zero conflicts this month.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
