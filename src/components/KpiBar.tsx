import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Users,
} from 'lucide-react';
import type { ConflictSeverity, RosterDataset, RosterGenerationSummary } from '../domain/types';

interface KpiBarProps {
  dataset: RosterDataset;
  summary: RosterGenerationSummary;
  onSelectSeverity: (severity: 'ALL' | ConflictSeverity) => void;
}

export function KpiBar({ dataset, summary, onSelectSeverity }: KpiBarProps) {
  const coveragePct =
    summary.totalOperatingProcessDays > 0
      ? Math.round((summary.coveredOperatingProcessDays / summary.totalOperatingProcessDays) * 1000) / 10
      : 100;

  const needsAttention = summary.hardConflicts + summary.coverageGaps;

  const empsByBrand = new Map<string, Set<string>>();
  for (const b of dataset.brands) empsByBrand.set(b.id, new Set());
  for (const a of dataset.assignments) empsByBrand.get(a.brandId)?.add(a.employeeId);
  const singleEmpBrands = [...empsByBrand.values()].filter((s) => s.size <= 1).length;
  const multiEmpBrands = dataset.brands.length - singleEmpBrands;

  return (
    <section className="space-y-3">
      {/* Status Banner */}
      {needsAttention === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>All required shifts are covered.</span>
          </div>
          {summary.softWarnings > 0 && (
            <button
              type="button"
              onClick={() => onSelectSeverity('SOFT_WARNING')}
              className="text-xs font-semibold text-emerald-800 underline decoration-emerald-400 underline-offset-2 transition hover:text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              {summary.softWarnings} {summary.softWarnings === 1 ? 'note' : 'notes'} to review
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{needsAttention}</strong>{' '}
              {needsAttention === 1 ? 'issue needs' : 'issues need'} a decision before publishing.
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => onSelectSeverity('HARD_CONFLICT')}
              className="font-semibold text-rose-700 hover:underline"
            >
              {summary.hardConflicts} hard
            </button>
            <button
              type="button"
              onClick={() => onSelectSeverity('COVERAGE_GAP')}
              className="font-semibold text-amber-800 hover:underline"
            >
              {summary.coverageGaps} gaps
            </button>
            {summary.softWarnings > 0 && (
              <button
                type="button"
                onClick={() => onSelectSeverity('SOFT_WARNING')}
                className="font-medium text-sky-700 hover:underline"
              >
                {summary.softWarnings} {summary.softWarnings === 1 ? 'note' : 'notes'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3 Focused KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Coverage</span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{coveragePct}%</span>
            <span className="text-xs text-slate-500">
              {summary.coveredOperatingProcessDays}/{summary.totalOperatingProcessDays} shifts
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                coveragePct >= 100
                  ? 'bg-emerald-500'
                  : coveragePct >= 90
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, coveragePct))}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectSeverity(summary.hardConflicts > 0 ? 'HARD_CONFLICT' : 'COVERAGE_GAP')}
          className={`rounded-xl border p-4 text-left shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            needsAttention === 0
              ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
              : 'border-rose-200 bg-rose-50/40 hover:bg-rose-50'
          }`}
        >
          <div
            className={`flex items-center justify-between text-xs font-medium ${
              needsAttention === 0 ? 'text-emerald-800' : 'text-rose-800'
            }`}
          >
            <span>Needs attention</span>
            <AlertOctagon
              className={`h-4 w-4 ${needsAttention === 0 ? 'text-emerald-600' : 'text-rose-600'}`}
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span
              className={`text-2xl font-bold ${
                needsAttention === 0 ? 'text-emerald-950' : 'text-rose-950'
              }`}
            >
              {needsAttention}
            </span>
            <span className="text-xs text-slate-600">
              {summary.hardConflicts} hard · {summary.coverageGaps} gaps
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {needsAttention === 0 ? 'No blocking issues left' : 'Click to inspect and fix'}
          </div>
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Team &amp; brands</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900">{dataset.employees.length}</span>
            <span className="text-xs text-slate-500">
              {dataset.pods.length} pods · {dataset.brands.length} brands
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {singleEmpBrands} single-owner · {multiEmpBrands} multi-owner · {dataset.processes.length} processes
          </div>
        </div>
      </div>
    </section>
  );
}