import {
  ArrowRight,
  CalendarCheck2,
  GitBranch,
  Layers,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import type { RosterDataset, RosterGenerationSummary } from '../domain/types';

interface LandingPageProps {
  dataset: RosterDataset;
  summary: RosterGenerationSummary;
  onEnter: () => void;
  onEnterWithWhatIf?: () => void;
}

export function LandingPage({
  dataset,
  summary,
  onEnter,
  onEnterWithWhatIf,
}: LandingPageProps) {
  const coveragePct =
    summary.totalOperatingProcessDays > 0
      ? Math.round((summary.coveredOperatingProcessDays / summary.totalOperatingProcessDays) * 1000) / 10
      : 100;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">
                Smart Roster Management
              </p>
              <p className="text-[11px] text-slate-500">DataStraw Operations Demo</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onEnter}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Open Roster
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-5xl px-6 py-16">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Pre-loaded with live seed data · No login required
          </span>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Multi-brand monthly rostering with real-time conflict detection.
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Plan, validate, and adjust schedules across pods, D2C brands, and operational
            processes. Built to separate brand operating calendars from individual employee
            schedules—and flag coverage gaps before anything is published.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnter}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Launch Live Roster
              <ArrowRight className="h-4 w-4" />
            </button>

            {onEnterWithWhatIf && (
              <button
                type="button"
                onClick={onEnterWithWhatIf}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <GitBranch className="h-4 w-4 text-indigo-600" />
                Try a What-If Scenario
              </button>
            )}
          </div>
        </div>

        {/* Live Snapshot Strip */}
        <section className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Employees</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{dataset.employees.length}</p>
            <p className="text-[11px] text-slate-500">Across {dataset.pods.length} pods</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">D2C Brands</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{dataset.brands.length}</p>
            <p className="text-[11px] text-slate-500">{dataset.processes.length} processes</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-emerald-800">Current Coverage</p>
            <p className="mt-1 text-2xl font-bold text-emerald-950">{coveragePct}%</p>
            <p className="text-[11px] text-emerald-700">Seed month status</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
            <p className="text-xs font-medium text-amber-800">Active Alerts</p>
            <p className="mt-1 text-2xl font-bold text-amber-950">
              {summary.hardConflicts + summary.coverageGaps}
            </p>
            <p className="text-[11px] text-amber-700">
              {summary.hardConflicts} hard · {summary.coverageGaps} gaps
            </p>
          </div>
        </section>

        {/* 3 Feature Cards */}
        <section className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Users className="h-5 w-5 text-indigo-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">5 Stakeholder Views</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Switch between Company-wide, Pod, Brand, Process, and Employee schedules with
              click-to-edit cells.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <ShieldAlert className="h-5 w-5 text-amber-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Plain-Language Alerts</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Hard conflicts, coverage gaps, and soft preference notes are grouped by date with
              one-click backup suggestions.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <Layers className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Dynamic Setup</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Add or remove pods, employees, brands, and processes at runtime—changes persist in
              localStorage and re-validate immediately.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}