import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Download,
  Filter,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type {
  ConflictCategory,
  ConflictItem,
  ConflictSeverity,
  RosterDataset,
} from '../domain/types';

interface ConflictInspectorProps {
  conflicts: ConflictItem[];
  dataset: RosterDataset;
  severityFilter: 'ALL' | ConflictSeverity;
  onSeverityFilterChange: (severity: 'ALL' | ConflictSeverity) => void;
  highlightedConflictId?: string | null;
  onJumpToConflict: (conflict: ConflictItem) => void;
  onSuggestBackup: (date: string, brandId: string, processId?: string) => void;
  onExportConflictsCsv: () => void;
}

const CATEGORY_LABEL: Record<ConflictCategory, { title: string; hint: string }> = {
  UNCOVERED_BRAND: { title: 'No one covering', hint: 'Pick a backup for this day.' },
  UNCOVERED_PROCESS: { title: 'Process not covered', hint: 'Assign someone to this process.' },
  INSUFFICIENT_STAFFING: { title: 'Too few people', hint: 'Add one more person.' },
  LEAVE_COVERAGE_COLLISION: {
    title: 'Leave clashes with coverage',
    hint: 'Move the leave or arrange cover.',
  },
  OVERLAPPING_LOAD: { title: 'Too many brands for one person', hint: 'Reassign one brand.' },
  PREFERENCE_VIOLATION: { title: 'Preference not met', hint: 'Optional to fix.' },
  RULE_VIOLATION: { title: 'Rule broken', hint: 'Review the schedule rule.' },
};

const SEVERITY_ORDER: Record<ConflictSeverity, number> = {
  HARD_CONFLICT: 0,
  COVERAGE_GAP: 1,
  SOFT_WARNING: 2,
};

const SEVERITY_BORDER: Record<ConflictSeverity, string> = {
  HARD_CONFLICT: 'border-l-rose-500',
  COVERAGE_GAP: 'border-l-amber-500',
  SOFT_WARNING: 'border-l-sky-500',
};

const SEVERITY_LABEL: Record<ConflictSeverity, string> = {
  HARD_CONFLICT: 'Hard',
  COVERAGE_GAP: 'Gap',
  SOFT_WARNING: 'Note',
};

export function ConflictInspector({
  conflicts,
  dataset,
  severityFilter,
  onSeverityFilterChange,
  highlightedConflictId,
  onJumpToConflict,
  onSuggestBackup,
  onExportConflictsCsv,
}: ConflictInspectorProps) {
  const [search, setSearch] = useState('');
  const [podFilter, setPodFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  const lookups = useMemo(
    () => ({
      brands: new Map(dataset.brands.map((b) => [b.id, b])),
      processes: new Map(dataset.processes.map((p) => [p.id, p])),
      employees: new Map(dataset.employees.map((e) => [e.id, e])),
      pods: new Map(dataset.pods.map((p) => [p.id, p])),
    }),
    [dataset],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conflicts.filter((c) => {
      if (severityFilter !== 'ALL' && c.severity !== severityFilter) return false;
      if (podFilter !== 'ALL' && c.podId !== podFilter) return false;
      if (dateFilter && c.date !== dateFilter) return false;
      if (!q) return true;
      const brandName = c.brandId ? lookups.brands.get(c.brandId)?.name.toLowerCase() ?? '' : '';
      const empName = c.employeeId ? lookups.employees.get(c.employeeId)?.name.toLowerCase() ?? '' : '';
      const procName = c.processId ? lookups.processes.get(c.processId)?.name.toLowerCase() ?? '' : '';
      const label = CATEGORY_LABEL[c.category]?.title.toLowerCase() ?? '';
      return (
        c.message.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        label.includes(q) ||
        brandName.includes(q) ||
        empName.includes(q) ||
        procName.includes(q)
      );
    });
  }, [conflicts, severityFilter, podFilter, dateFilter, search, lookups]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ConflictItem[]>();
    for (const c of filtered) {
      const list = map.get(c.date) ?? [];
      list.push(c);
      map.set(c.date, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({
        date,
        items: [...items].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
      }));
  }, [filtered]);

  const counts = useMemo(
    () => ({
      all: conflicts.length,
      hard: conflicts.filter((c) => c.severity === 'HARD_CONFLICT').length,
      gap: conflicts.filter((c) => c.severity === 'COVERAGE_GAP').length,
      soft: conflicts.filter((c) => c.severity === 'SOFT_WARNING').length,
    }),
    [conflicts],
  );

  return (
    <aside className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">Alerts &amp; Notes</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onExportConflictsCsv}
              title="Export all alerts to CSV"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <Download className="h-3 w-3" />
              CSV
            </button>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              {filtered.length}
            </span>
          </div>
        </div>

        {/* Severity Quick Tabs */}
        <div className="mt-2.5 grid grid-cols-4 gap-1 text-xs">
          <button
            type="button"
            onClick={() => onSeverityFilterChange('ALL')}
            className={`rounded-md px-1.5 py-1 font-medium transition ${
              severityFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => onSeverityFilterChange('HARD_CONFLICT')}
            className={`rounded-md px-1.5 py-1 font-medium transition ${
              severityFilter === 'HARD_CONFLICT'
                ? 'bg-rose-600 text-white'
                : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            Hard ({counts.hard})
          </button>
          <button
            type="button"
            onClick={() => onSeverityFilterChange('COVERAGE_GAP')}
            className={`rounded-md px-1.5 py-1 font-medium transition ${
              severityFilter === 'COVERAGE_GAP'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            Gaps ({counts.gap})
          </button>
          <button
            type="button"
            onClick={() => onSeverityFilterChange('SOFT_WARNING')}
            className={`rounded-md px-1.5 py-1 font-medium transition ${
              severityFilter === 'SOFT_WARNING'
                ? 'bg-sky-600 text-white'
                : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
            }`}
          >
            Notes ({counts.soft})
          </button>
        </div>

        {/* Pod / Date / Search */}
        <div className="mt-2.5 space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={podFilter}
              onChange={(e) => setPodFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <option value="ALL">All Pods</option>
              {dataset.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.split('—')[0].trim()}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter alerts by date"
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            />
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, person, issue..."
              className="w-full rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            />
            {(dateFilter || search || podFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setSearch('');
                  setPodFilter('ALL');
                }}
                className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 transition hover:bg-slate-100"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grouped Alert List */}
      <div className="max-h-[680px] flex-1 space-y-4 overflow-y-auto p-3">
        {groupedByDate.map(({ date, items }) => (
          <div key={date} className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-xs font-semibold text-slate-600">{date}</span>
              <span className="text-xs text-slate-400">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {items.map((c) => {
              const meta = CATEGORY_LABEL[c.category] ?? {
                title: c.category,
                hint: '',
              };
              const brand = c.brandId ? lookups.brands.get(c.brandId) : undefined;
              const proc = c.processId ? lookups.processes.get(c.processId) : undefined;
              const emp = c.employeeId ? lookups.employees.get(c.employeeId) : undefined;
              const isGapBackupEligible =
                Boolean(c.brandId) &&
                (c.category === 'UNCOVERED_BRAND' ||
                  c.category === 'UNCOVERED_PROCESS' ||
                  c.category === 'INSUFFICIENT_STAFFING' ||
                  c.category === 'LEAVE_COVERAGE_COLLISION');
              const isHighlighted = highlightedConflictId === c.id;

              return (
                <div
                  key={c.id}
                  onClick={() => onJumpToConflict(c)}
                  className={`cursor-pointer rounded-lg border border-l-4 p-3 text-xs transition ${
                    SEVERITY_BORDER[c.severity]
                  } ${
                    isHighlighted
                      ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-400'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      {c.severity === 'HARD_CONFLICT' && (
                        <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      )}
                      {c.severity === 'COVERAGE_GAP' && (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      {c.severity === 'SOFT_WARNING' && (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                      )}
                      <span>{meta.title}</span>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                      {SEVERITY_LABEL[c.severity]}
                    </span>
                  </div>

                  <p className="mt-1 leading-snug text-slate-700">{c.message}</p>
                  {meta.hint && <p className="mt-0.5 text-slate-500">{meta.hint}</p>}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="truncate text-slate-500">
                      {[brand?.name, proc?.name, emp?.name].filter(Boolean).join(' · ')}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isGapBackupEligible && c.brandId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSuggestBackup(c.date, c.brandId!, c.processId);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <UserPlus className="h-3 w-3" />
                          Fix
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToConflict(c);
                        }}
                        className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        Go to day
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {groupedByDate.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
            No alerts or notes match the current filters.
          </div>
        )}
      </div>
    </aside>
  );
}