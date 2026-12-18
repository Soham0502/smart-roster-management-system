import { FlaskConical, Sparkles, UserCheck, UserX, X } from 'lucide-react';
import { POST_GEN_SCENARIOS, type ScenarioDescriptor } from '../engine/rosterOperations';

interface ScenarioBarProps {
  activeScenario: ScenarioDescriptor | null;
  scenarioOutcomeMessage: string | null;
  onRunScenario: (scenario: ScenarioDescriptor) => void;
  onInspectScenarioBackup?: (scenario: ScenarioDescriptor) => void;
  onClearScenario: () => void;
}

export function ScenarioBar({
  activeScenario,
  scenarioOutcomeMessage,
  onRunScenario,
  onInspectScenarioBackup,
  onClearScenario,
}: ScenarioBarProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 shrink-0 text-indigo-600" />
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Post-Generation Change Scenarios (Req F)
            </span>
            <p className="text-[11px] text-slate-500">
              Simulate sudden unavailability after roster generation to verify live re-validation and backup candidates.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {POST_GEN_SCENARIOS.map((sc) => {
            const isActive = activeScenario?.id === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onRunScenario(sc)}
                title={sc.subtitle}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60'
                }`}
              >
                {sc.id === 'multi-brand-absorbed' ? (
                  <UserCheck className="h-3.5 w-3.5" />
                ) : (
                  <UserX className="h-3.5 w-3.5" />
                )}
                {sc.title}
              </button>
            );
          })}
        </div>
      </div>

      {activeScenario && scenarioOutcomeMessage && (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2.5 text-xs text-indigo-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <div>
              <div className="font-semibold">{activeScenario.title}</div>
              <div className="text-indigo-900">{scenarioOutcomeMessage}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {activeScenario.id !== 'multi-brand-absorbed' && onInspectScenarioBackup && (
              <button
                type="button"
                onClick={() => onInspectScenarioBackup(activeScenario)}
                className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                Suggest Backup Candidates
              </button>
            )}
            <button
              type="button"
              onClick={onClearScenario}
              className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
            >
              <X className="h-3 w-3" />
              Reset Seed
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
