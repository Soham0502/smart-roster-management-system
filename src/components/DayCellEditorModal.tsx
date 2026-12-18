import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldAlert, UserCheck, X } from 'lucide-react';
import type {
  AvailabilityOverrideType,
  ConflictItem,
  RosterDataset,
  RosterGenerationResult,
} from '../domain/types';
import { findFallbackCandidates } from '../engine/rosterOperations';
import { DAY_FULL, SEVERITY_PILL_STYLE, STATUS_PILL_STYLE, summarizeEmployeeDay } from './rosterUiHelpers';
import { getDayOfWeek } from '../engine/calendarRules';

export type EditorModalState =
  | {
      mode: 'employee-day';
      employeeId: string;
      date: string;
    }
  | {
      mode: 'backup-picker';
      date: string;
      brandId: string;
      processId: string;
    }
  | null;

interface DayCellEditorModalProps {
  modalState: EditorModalState;
  dataset: RosterDataset;
  roster: RosterGenerationResult;
  onClose: () => void;
  onApplyOverride: (
    employeeId: string,
    date: string,
    overrideType: AvailabilityOverrideType | null,
    reason?: string,
  ) => void;
  onAssignBackup: (employeeId: string, date: string, brandId: string, processId: string) => void;
}

export function DayCellEditorModal({
  modalState,
  dataset,
  roster,
  onClose,
  onApplyOverride,
  onAssignBackup,
}: DayCellEditorModalProps) {
  const existingOverride = useMemo(() => {
    if (!modalState || modalState.mode !== 'employee-day') return undefined;
    return dataset.availabilityOverrides.find(
      (o) => o.employeeId === modalState.employeeId && o.date === modalState.date,
    );
  }, [modalState, dataset.availabilityOverrides]);

  const [selectedOverride, setSelectedOverride] = useState<AvailabilityOverrideType | 'NONE'>(
    () => existingOverride?.type ?? 'NONE',
  );
  const [reason, setReason] = useState<string>(() => existingOverride?.reason ?? '');

  if (!modalState) return null;

  if (modalState.mode === 'employee-day') {
    const emp = dataset.employees.find((e) => e.id === modalState.employeeId);
    if (!emp) return null;
    const pod = dataset.pods.find((p) => p.id === emp.podId);
    const dow = getDayOfWeek(modalState.date);
    const dayEntries = roster.entries.filter(
      (e) => e.date === modalState.date && e.employeeId === emp.id,
    );
    const daySummary = summarizeEmployeeDay(dayEntries);
    const brandMap = new Map(dataset.brands.map((b) => [b.id, b]));
    const procMap = new Map(dataset.processes.map((p) => [p.id, p]));
    const dayConflicts: ConflictItem[] = roster.conflicts.filter(
      (c) =>
        c.date === modalState.date &&
        (c.employeeId === emp.id || (c.brandId && daySummary.brandIds.includes(c.brandId))),
    );

    const handleSave = () => {
      onApplyOverride(
        emp.id,
        modalState.date,
        selectedOverride === 'NONE' ? null : selectedOverride,
        reason,
      );
      onClose();
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                Live Day Editor &amp; Re-Validation
              </div>
              <h3 className="mt-0.5 text-lg font-bold text-slate-900">{emp.name}</h3>
              <p className="text-xs text-slate-500">
                {modalState.date} ({DAY_FULL[dow]}) · {pod?.name} · Default Off:{' '}
                {DAY_FULL[emp.defaultWeeklyOffDay]}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 px-5 py-4 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Current Roster Status</span>
                <span
                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    STATUS_PILL_STYLE[daySummary.status]
                  }`}
                >
                  {daySummary.status}
                </span>
              </div>
              {daySummary.brandIds.length > 0 && (
                <div className="mt-2 text-slate-600">
                  Scheduled:{' '}
                  {daySummary.processIds
                    .map((pid) => {
                      const p = procMap.get(pid);
                      const b = p ? brandMap.get(p.brandId) : undefined;
                      return b && p ? `${b.name} (${p.name})` : pid;
                    })
                    .join(', ')}
                </div>
              )}
              {daySummary.notes && <div className="mt-1 text-slate-500">Note: {daySummary.notes}</div>}
            </div>

            <div>
              <label className="block font-semibold text-slate-800">
                Availability Override for {modalState.date}
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(
                  [
                    { value: 'NONE', label: 'Default Schedule' },
                    { value: 'PLANNED_LEAVE', label: 'Planned Leave' },
                    { value: 'COMP_OFF', label: 'Comp-Off' },
                    { value: 'UNAVAILABLE', label: 'Unavailable' },
                    { value: 'FORCE_AVAILABLE', label: 'Force Available' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectedOverride(opt.value)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition ${
                      selectedOverride === opt.value
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-500'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="override-reason" className="block font-semibold text-slate-800">
                Reason / Notes (optional)
              </label>
              <input
                id="override-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Sick leave, family event, peak launch coverage..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {dayConflicts.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">Active Alerts on {modalState.date}</div>
                {dayConflicts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                  >
                    <span
                      className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                        SEVERITY_PILL_STYLE[c.severity]
                      }`}
                    >
                      {c.severity}
                    </span>
                    <span className="text-slate-700">{c.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Apply &amp; Re-Validate
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Backup picker mode
  const brand = dataset.brands.find((b) => b.id === modalState.brandId);
  const proc = dataset.processes.find((p) => p.id === modalState.processId);
  const candidates = findFallbackCandidates(
    modalState.date,
    modalState.brandId,
    modalState.processId,
    dataset,
    roster.entries,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-600">
              Fallback &amp; Reassignment Candidates
            </div>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900">
              {brand?.name} — {proc?.name}
            </h3>
            <p className="text-xs text-slate-500">
              Coverage date: <span className="font-mono font-semibold">{modalState.date}</span> · Ranked by
              pod alignment, process experience, and capacity
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[460px] space-y-2.5 overflow-y-auto px-5 py-4 text-xs">
          {candidates.slice(0, 12).map((cand, idx) => (
            <div
              key={cand.employee.id}
              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    #{idx + 1} · {cand.score}pts
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{cand.employee.name}</span>
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {cand.employee.role}
                  </span>
                  <span className="text-[11px] text-slate-500">{cand.podName}</span>
                  {cand.samePod && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Same Pod
                    </span>
                  )}
                  {cand.hasMatchingProcessExperience && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                      {proc?.name} Skilled
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-500">
                  <span>
                    Brands today: {cand.currentBrandsToday.length}/{cand.employee.maxConcurrentBrands}
                  </span>
                  <span>
                    Weekly shifts: {cand.weeklyShiftsUsed}/{cand.employee.maxWeeklyShifts}
                  </span>
                  <span>{cand.isOnWeeklyOff ? 'Weekly Off today' : 'Scheduled working day'}</span>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                  {cand.reasons.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1">
                      <UserCheck className="h-3 w-3 text-emerald-600" /> {r}
                    </span>
                  ))}
                </div>

                {cand.warnings.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-amber-700">
                    {cand.warnings.map((w) => (
                      <span key={w} className="inline-flex items-center gap-1">
                        <ShieldAlert className="h-3 w-3" /> {w}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onAssignBackup(
                    cand.employee.id,
                    modalState.date,
                    modalState.brandId,
                    modalState.processId,
                  );
                  onClose();
                }}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  cand.warnings.length === 0
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                {cand.warnings.length === 0 ? 'Assign Backup' : 'Assign (Caution)'}
              </button>
            </div>
          ))}

          {candidates.length === 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-rose-800">
              <AlertCircle className="h-4 w-4" />
              No eligible backup employees found without blocking leave on {modalState.date}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
