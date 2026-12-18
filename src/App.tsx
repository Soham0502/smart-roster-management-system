import { useEffect, useState } from 'react';
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3X3,
  Layers,
  Link2,
  MoreVertical,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  User,
  UsersRound,
} from 'lucide-react';
import { ConflictInspector } from './components/ConflictInspector';
import { DayCellEditorModal, type EditorModalState } from './components/DayCellEditorModal';
import { KpiBar } from './components/KpiBar';
import { LandingPage } from './components/LandingPage';
import { ScenarioBar } from './components/ScenarioBar';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { Toast } from './components/ui/Toast';
import { AssignmentsManagerView } from './components/views/AssignmentsManagerView';
import { BrandView } from './components/views/BrandView';
import { CompanyView } from './components/views/CompanyView';
import { EmployeeView } from './components/views/EmployeeView';
import { PodView } from './components/views/PodView';
import { ProcessView } from './components/views/ProcessView';
import { SetupView } from './components/views/SetupView';
import { createSeedDataset } from './data/seedData';
import type {
  AvailabilityOverrideType,
  ConflictItem,
  ConflictSeverity,
  RosterDataset,
  RosterGenerationResult,
} from './domain/types';
import { buildConflictsCsv, buildRosterCsv, downloadCsvFile } from './engine/csvExport';
import { generateMonthlyRoster } from './engine/rosterGenerator';
import {
  addOrUpdateAssignment,
  applyPostGenAvailabilityChange,
  assignBackupForDate,
  deleteAssignment,
  type ScenarioDescriptor,
} from './engine/rosterOperations';

type ViewId = 'company' | 'pod' | 'brand' | 'process' | 'employee' | 'assignments' | 'setup';

const STORAGE_KEY = 'smart-roster-dataset-v1';

function loadDatasetFromStorage(): RosterDataset {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedDataset();
    const parsed = JSON.parse(raw) as RosterDataset;
    if (
      Array.isArray(parsed.pods) &&
      Array.isArray(parsed.employees) &&
      Array.isArray(parsed.brands) &&
      Array.isArray(parsed.processes) &&
      Array.isArray(parsed.assignments) &&
      Array.isArray(parsed.availabilityOverrides)
    ) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage and fall back to seed dataset
  }
  return createSeedDataset();
}

function shiftMonth(month: string, delta: number): string {
  const [yStr, mStr] = month.split('-');
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function App() {
  const [showLanding, setShowLanding] = useState<boolean>(true);
  const [dataset, setDataset] = useState<RosterDataset>(() => loadDatasetFromStorage());
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [roster, setRoster] = useState<RosterGenerationResult>(() =>
    generateMonthlyRoster('2026-12', loadDatasetFromStorage()),
  );

  // Modal & Scenario state
  const [modalState, setModalState] = useState<EditorModalState>(null);
  const [activeScenario, setActiveScenario] = useState<ScenarioDescriptor | null>(null);
  const [scenarioMessage, setScenarioMessage] = useState<string | null>(null);
  const [preScenario, setPreScenario] = useState<RosterDataset | null>(null);

  // UI chrome state
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [showScenarios, setShowScenarios] = useState<boolean>(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Persist dataset changes to localStorage (skip while a scenario is active)
  useEffect(() => {
    if (activeScenario) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }, [dataset, activeScenario]);

  const [activeView, setActiveView] = useState<ViewId>('company');
  const [showInspector, setShowInspector] = useState<boolean>(true);
  const [inspectorSeverity, setInspectorSeverity] = useState<'ALL' | ConflictSeverity>('ALL');

  // Contextual selection & highlighting across views
  const [selectedPodId, setSelectedPodId] = useState<string>('pod-alpha');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('brand-01');
  const [selectedProcessName, setSelectedProcessName] = useState<string>('CS');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('emp-02');
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const [highlightedEmployeeId, setHighlightedEmployeeId] = useState<string | null>(null);
  const [highlightedProcessId, setHighlightedProcessId] = useState<string | null>(null);
  const [highlightedConflictId, setHighlightedConflictId] = useState<string | null>(null);

  const handleRecalculate = () => {
    setRoster(generateMonthlyRoster(selectedMonth, dataset));
    setActiveScenario(null);
    setScenarioMessage(null);
    setPreScenario(null);
    notify(`Roster recalculated for ${selectedMonth}.`);
  };

  const performResetSeed = () => {
    const fresh = createSeedDataset();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setDataset(fresh);
    setSelectedMonth('2026-12');
    setRoster(generateMonthlyRoster('2026-12', fresh));
    setHighlightedDate(null);
    setHighlightedEmployeeId(null);
    setHighlightedProcessId(null);
    setHighlightedConflictId(null);
    setActiveScenario(null);
    setScenarioMessage(null);
    setPreScenario(null);
    setConfirmResetOpen(false);
    notify('Reset to default seed dataset.');
  };

  const handleClearScenario = () => {
    setActiveScenario(null);
    setScenarioMessage(null);
    if (preScenario) {
      setDataset(preScenario);
      setRoster(generateMonthlyRoster(selectedMonth, preScenario));
      setPreScenario(null);
    } else {
      setRoster(generateMonthlyRoster(selectedMonth, dataset));
    }
  };

  const handleMonthChange = (month: string) => {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    setSelectedMonth(month);
    const base = preScenario ?? dataset;
    if (preScenario) {
      setDataset(preScenario);
      setPreScenario(null);
    }
    setRoster(generateMonthlyRoster(month, base));
    setHighlightedDate(null);
    setHighlightedEmployeeId(null);
    setHighlightedProcessId(null);
    setHighlightedConflictId(null);
    setActiveScenario(null);
    setScenarioMessage(null);
  };

  const handleApplyOverride = (
    employeeId: string,
    date: string,
    overrideType: AvailabilityOverrideType | null,
    reason?: string,
  ) => {
    const targetMonth = date.slice(0, 7);
    const baseRoster =
      targetMonth === roster.month ? roster : generateMonthlyRoster(targetMonth, dataset);
    if (targetMonth !== selectedMonth && /^\d{4}-\d{2}$/.test(targetMonth)) {
      setSelectedMonth(targetMonth);
    }
    const updated = applyPostGenAvailabilityChange(
      dataset,
      baseRoster,
      employeeId,
      date,
      overrideType,
      reason,
    );
    setDataset(updated.dataset);
    setRoster(updated.roster);
    setHighlightedDate(date);
    setHighlightedEmployeeId(employeeId);
    notify(`Updated availability for ${date}.`);
  };

  const handleAssignBackup = (
    employeeId: string,
    date: string,
    brandId: string,
    processId: string,
  ) => {
    const updated = assignBackupForDate(dataset, roster, employeeId, date, brandId, processId);
    setDataset(updated.dataset);
    setRoster(updated.roster);
    setHighlightedDate(date);
    setHighlightedEmployeeId(employeeId);
    const empName = updated.dataset.employees.find((e) => e.id === employeeId)?.name ?? employeeId;
    notify(`Backup added: ${empName} assigned on ${date}.`);
    if (activeScenario && activeScenario.brandId === brandId && activeScenario.date === date) {
      setScenarioMessage(
        `Assigned backup ${empName} on ${date}. Coverage re-validated: ${updated.roster.summary.coveredOperatingProcessDays}/${updated.roster.summary.totalOperatingProcessDays} process-days staffed.`,
      );
    }
  };

  const handleAddAssignment = (input: {
    employeeId: string;
    brandId: string;
    processId: string;
    isPrimary: boolean;
  }) => {
    const nextDataset = addOrUpdateAssignment(dataset, input);
    setDataset(nextDataset);
    setRoster(generateMonthlyRoster(selectedMonth, nextDataset));
    notify('Assignment saved.');
  };

  const handleTogglePrimary = (assignmentId: string, nextPrimary: boolean) => {
    const target = dataset.assignments.find((a) => a.id === assignmentId);
    if (!target) return;
    const nextDataset = addOrUpdateAssignment(dataset, {
      id: target.id,
      employeeId: target.employeeId,
      brandId: target.brandId,
      processId: target.processId,
      isPrimary: nextPrimary,
    });
    setDataset(nextDataset);
    setRoster(generateMonthlyRoster(selectedMonth, nextDataset));
  };

  const handleRemoveAssignment = (assignmentId: string) => {
    const nextDataset = deleteAssignment(dataset, assignmentId);
    setDataset(nextDataset);
    setRoster(generateMonthlyRoster(selectedMonth, nextDataset));
    notify('Assignment removed.');
  };

  const handleUpdateDataset = (nextDataset: RosterDataset) => {
    setDataset(nextDataset);
    setRoster(generateMonthlyRoster(selectedMonth, nextDataset));
  };

  const handleRunScenario = (scenario: ScenarioDescriptor) => {
    // Save the user's real dataset once before loading the scenario seed
    if (!preScenario) setPreScenario(dataset);

    // Run cleanly against fresh seed for the scenario's month so outcomes are reproducible
    const fresh = createSeedDataset();
    const initialRoster = generateMonthlyRoster(scenario.month, fresh);
    const updated = applyPostGenAvailabilityChange(
      fresh,
      initialRoster,
      scenario.employeeId,
      scenario.date,
      scenario.overrideType,
      scenario.reason,
    );

    setDataset(updated.dataset);
    setSelectedMonth(scenario.month);
    setRoster(updated.roster);
    setActiveScenario(scenario);
    setSelectedBrandId(scenario.brandId);
    setHighlightedDate(scenario.date);
    setHighlightedEmployeeId(scenario.employeeId);
    setActiveView('brand');

    const dateBrandConflicts = updated.roster.conflicts.filter(
      (c) => c.date === scenario.date && c.brandId === scenario.brandId && c.severity !== 'SOFT_WARNING',
    );
    const procCal = updated.roster.operatingCalendar.find(
      (c) => c.date === scenario.date && c.processId === scenario.processId,
    );
    const actualOnProc = updated.roster.entries.filter(
      (e) =>
        e.date === scenario.date &&
        e.processId === scenario.processId &&
        e.status === 'WORKING',
    ).length;

    if (dateBrandConflicts.length === 0) {
      setScenarioMessage(
        `Simulated unavailability on ${scenario.date}: remaining peers absorbed the absence — ${actualOnProc}/${procCal?.requiredStaffing ?? 0} required staffing maintained with 0 new gaps.`,
      );
    } else {
      setScenarioMessage(
        `Simulated unavailability on ${scenario.date}: ${dateBrandConflicts.length} new alert(s) detected (${actualOnProc}/${procCal?.requiredStaffing ?? 1} on target process). Click "Suggest Backup Candidates" to resolve.`,
      );
    }
  };

  const handleJumpToConflict = (conflict: ConflictItem) => {
    setHighlightedConflictId(conflict.id);
    setHighlightedDate(conflict.date);
    setHighlightedEmployeeId(conflict.employeeId ?? null);
    setHighlightedProcessId(conflict.processId ?? null);

    if (conflict.podId) setSelectedPodId(conflict.podId);
    if (conflict.employeeId) setSelectedEmployeeId(conflict.employeeId);
    if (conflict.processId) {
      const proc = dataset.processes.find((p) => p.id === conflict.processId);
      if (proc) setSelectedProcessName(proc.name);
    }

    if (conflict.brandId) {
      setSelectedBrandId(conflict.brandId);
      setActiveView('brand');
      return;
    }
    if (conflict.employeeId) {
      setActiveView('employee');
      return;
    }
    if (conflict.podId) {
      setActiveView('pod');
      return;
    }
    if (conflict.processId) {
      setActiveView('process');
    }
  };

  const handleExportRosterCsv = () => {
    downloadCsvFile(`smart-roster-${roster.month}.csv`, buildRosterCsv(roster, dataset));
    notify(`Exported roster CSV for ${roster.month}.`);
  };

  const handleExportConflictsCsv = () => {
    downloadCsvFile(`smart-roster-conflicts-${roster.month}.csv`, buildConflictsCsv(roster, dataset));
    notify(`Exported alerts CSV for ${roster.month}.`);
  };

  const handleSuggestBackup = (date: string, brandId: string, processId?: string) => {
    const resolvedProcId =
      processId ?? dataset.processes.find((p) => p.brandId === brandId)?.id ?? '';
    if (!resolvedProcId) return;
    setModalState({
      mode: 'backup-picker',
      date,
      brandId,
      processId: resolvedProcId,
    });
  };

  if (showLanding) {
    return (
      <LandingPage
        dataset={dataset}
        summary={roster.summary}
        onEnter={() => setShowLanding(false)}
        onEnterWithWhatIf={() => {
          setShowLanding(false);
          setShowScenarios(true);
        }}
      />
    );
  }

  const navItems: Array<{ id: ViewId; label: string; icon: React.ReactNode }> = [
    { id: 'company', label: 'Roster', icon: <Grid3X3 className="h-4 w-4" /> },
    { id: 'pod', label: 'Pods', icon: <UsersRound className="h-4 w-4" /> },
    { id: 'brand', label: 'Brands', icon: <Building2 className="h-4 w-4" /> },
    { id: 'process', label: 'Processes', icon: <Layers className="h-4 w-4" /> },
    { id: 'employee', label: 'People', icon: <User className="h-4 w-4" /> },
    { id: 'assignments', label: 'Plan changes', icon: <Link2 className="h-4 w-4" /> },
    { id: 'setup', label: 'Setup', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLanding(true)}
                className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100"
                title="Back to overview"
              >
                Smart Roster Ops
              </button>
              <span className="text-xs text-slate-500">D2C Customer Experience Operations</span>
            </div>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
              Smart Roster Management System
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Month Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1">
              <button
                type="button"
                onClick={() => handleMonthChange(shiftMonth(selectedMonth, -1))}
                aria-label="Previous month"
                className="rounded p-1 text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                aria-label="Select month"
                className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleMonthChange(shiftMonth(selectedMonth, 1))}
                aria-label="Next month"
                className="rounded p-1 text-slate-600 transition hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Try a what-if toggle */}
            <button
              type="button"
              onClick={() => setShowScenarios((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                showScenarios || activeScenario
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Try a what-if
            </button>

            {/* Primary action */}
            <button
              type="button"
              onClick={handleRecalculate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Recalculate
            </button>

            {/* Inspector toggle */}
            <button
              type="button"
              onClick={() => setShowInspector((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {showInspector ? (
                <>
                  <PanelRightClose className="h-3.5 w-3.5" />
                  Hide Alerts
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  Alerts ({roster.conflicts.length})
                </>
              )}
            </button>

            {/* More dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <MoreVertical className="h-3.5 w-3.5" />
                More
              </button>
              {showMoreMenu && (
                <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      handleExportRosterCsv();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 transition hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export roster CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      handleExportConflictsCsv();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-slate-700 transition hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export alerts CSV
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setConfirmResetOpen(true);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-rose-600 transition hover:bg-rose-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset to seed data
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Switcher */}
        <div className="mx-auto flex max-w-[1600px] gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 sm:px-6">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1600px] space-y-4 px-4 py-5 sm:px-6">
        <KpiBar
          dataset={dataset}
          summary={roster.summary}
          onSelectSeverity={(sev) => {
            setInspectorSeverity(sev);
            setShowInspector(true);
          }}
        />

        {(showScenarios || activeScenario) && (
          <ScenarioBar
            activeScenario={activeScenario}
            scenarioOutcomeMessage={scenarioMessage}
            onRunScenario={handleRunScenario}
            onInspectScenarioBackup={(sc) => handleSuggestBackup(sc.date, sc.brandId, sc.processId)}
            onClearScenario={handleClearScenario}
          />
        )}

        <div
          className={`grid grid-cols-1 gap-4 ${
            showInspector ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''
          }`}
        >
          <div className="min-w-0">
            {activeView === 'company' && (
              <CompanyView
                dataset={dataset}
                roster={roster}
                highlightedDate={highlightedDate}
                highlightedEmployeeId={highlightedEmployeeId}
                onEditEmployeeDay={(employeeId, date) =>
                  setModalState({ mode: 'employee-day', employeeId, date })
                }
                onSelectEmployee={(employeeId) => {
                  setSelectedEmployeeId(employeeId);
                  setActiveView('employee');
                }}
              />
            )}

            {activeView === 'pod' && (
              <PodView
                dataset={dataset}
                roster={roster}
                selectedPodId={selectedPodId}
                onSelectPodId={setSelectedPodId}
                highlightedDate={highlightedDate}
                onEditEmployeeDay={(employeeId, date) =>
                  setModalState({ mode: 'employee-day', employeeId, date })
                }
                onSelectEmployee={(employeeId) => {
                  setSelectedEmployeeId(employeeId);
                  setActiveView('employee');
                }}
                onSuggestBackup={handleSuggestBackup}
              />
            )}

            {activeView === 'brand' && (
              <BrandView
                dataset={dataset}
                roster={roster}
                selectedBrandId={selectedBrandId}
                onSelectBrandId={setSelectedBrandId}
                highlightedDate={highlightedDate}
                highlightedProcessId={highlightedProcessId}
                onSelectEmployee={(employeeId) => {
                  setSelectedEmployeeId(employeeId);
                  setActiveView('employee');
                }}
                onSuggestBackup={handleSuggestBackup}
              />
            )}

            {activeView === 'process' && (
              <ProcessView
                dataset={dataset}
                roster={roster}
                selectedProcessName={selectedProcessName}
                onSelectProcessName={setSelectedProcessName}
                highlightedDate={highlightedDate}
                onSelectBrand={(brandId) => {
                  setSelectedBrandId(brandId);
                  setActiveView('brand');
                }}
                onSuggestBackup={handleSuggestBackup}
              />
            )}

            {activeView === 'employee' && (
              <EmployeeView
                dataset={dataset}
                roster={roster}
                selectedEmployeeId={selectedEmployeeId}
                onSelectEmployeeId={setSelectedEmployeeId}
                highlightedDate={highlightedDate}
                onEditEmployeeDay={(employeeId, date) =>
                  setModalState({ mode: 'employee-day', employeeId, date })
                }
                onAddAssignment={handleAddAssignment}
                onRemoveAssignment={handleRemoveAssignment}
              />
            )}

            {activeView === 'assignments' && (
              <AssignmentsManagerView
                key={selectedMonth}
                dataset={dataset}
                selectedMonth={selectedMonth}
                onAddAssignment={handleAddAssignment}
                onTogglePrimary={handleTogglePrimary}
                onRemoveAssignment={handleRemoveAssignment}
                onApplyOverride={handleApplyOverride}
              />
            )}

            {activeView === 'setup' && (
              <SetupView dataset={dataset} onUpdateDataset={handleUpdateDataset} />
            )}
          </div>

          {showInspector && (
            <div className="min-w-0">
              <ConflictInspector
                conflicts={roster.conflicts}
                dataset={dataset}
                severityFilter={inspectorSeverity}
                onSeverityFilterChange={setInspectorSeverity}
                highlightedConflictId={highlightedConflictId}
                onJumpToConflict={handleJumpToConflict}
                onSuggestBackup={handleSuggestBackup}
                onExportConflictsCsv={handleExportConflictsCsv}
              />
            </div>
          )}
        </div>
      </main>

      <DayCellEditorModal
        key={
          modalState
            ? modalState.mode === 'employee-day'
              ? `${modalState.employeeId}:${modalState.date}`
              : `${modalState.date}:${modalState.processId}`
            : 'closed'
        }
        modalState={modalState}
        dataset={dataset}
        roster={roster}
        onClose={() => setModalState(null)}
        onApplyOverride={handleApplyOverride}
        onAssignBackup={handleAssignBackup}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset to default seed data?"
        body="This removes all custom changes, manual backups, and overrides saved in this browser."
        confirmLabel="Reset data"
        onConfirm={performResetSeed}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
}

export default App;