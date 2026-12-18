import { useMemo, useState } from 'react';
import { CalendarPlus, Link2, Plus, Trash2 } from 'lucide-react';
import type { AvailabilityOverrideType, RosterDataset } from '../../domain/types';

interface AssignmentsManagerViewProps {
  dataset: RosterDataset;
  selectedMonth: string;
  onAddAssignment: (input: {
    employeeId: string;
    brandId: string;
    processId: string;
    isPrimary: boolean;
  }) => void;
  onTogglePrimary: (assignmentId: string, nextPrimary: boolean) => void;
  onRemoveAssignment: (assignmentId: string) => void;
  onApplyOverride: (
    employeeId: string,
    date: string,
    overrideType: AvailabilityOverrideType | null,
    reason?: string,
  ) => void;
}

export function AssignmentsManagerView({
  dataset,
  selectedMonth,
  onAddAssignment,
  onTogglePrimary,
  onRemoveAssignment,
  onApplyOverride,
}: AssignmentsManagerViewProps) {
  const [empId, setEmpId] = useState(dataset.employees[0]?.id ?? '');
  const [brandId, setBrandId] = useState(dataset.brands[0]?.id ?? '');
  const [processId, setProcessId] = useState('');
  const [isPrimary, setIsPrimary] = useState(true);
  const [asgFilter, setAsgFilter] = useState('');

  // Override quick form
  const [ovrEmpId, setOvrEmpId] = useState(dataset.employees[0]?.id ?? '');
  const [ovrDate, setOvrDate] = useState(`${selectedMonth}-15`);
  const [ovrType, setOvrType] = useState<AvailabilityOverrideType>('PLANNED_LEAVE');
  const [ovrReason, setOvrReason] = useState('');

  const empMap = useMemo(() => new Map(dataset.employees.map((e) => [e.id, e])), [dataset.employees]);
  const brandMap = useMemo(() => new Map(dataset.brands.map((b) => [b.id, b])), [dataset.brands]);
  const procMap = useMemo(() => new Map(dataset.processes.map((p) => [p.id, p])), [dataset.processes]);

  const brandProcesses = useMemo(
    () => dataset.processes.filter((p) => p.brandId === brandId),
    [dataset.processes, brandId],
  );
  const resolvedProcId = brandProcesses.some((p) => p.id === processId)
    ? processId
    : brandProcesses[0]?.id ?? '';

  const filteredAssignments = useMemo(() => {
    const q = asgFilter.trim().toLowerCase();
    return dataset.assignments.filter((a) => {
      if (!q) return true;
      const emp = empMap.get(a.employeeId)?.name.toLowerCase() ?? '';
      const brand = brandMap.get(a.brandId)?.name.toLowerCase() ?? '';
      const proc = procMap.get(a.processId)?.name.toLowerCase() ?? '';
      return emp.includes(q) || brand.includes(q) || proc.includes(q);
    });
  }, [dataset.assignments, asgFilter, empMap, brandMap, procMap]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Assignments Manager */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Employee–Brand–Process Assignments ({dataset.assignments.length})
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Adding, updating, or removing assignments immediately updates the roster and re-validates constraints.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <select
            value={empId}
            onChange={(e) => setEmpId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            {dataset.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.role})
              </option>
            ))}
          </select>

          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            {dataset.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={resolvedProcId}
            onChange={(e) => setProcessId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            {brandProcesses.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isPrimary}
                onChange={(e) => setIsPrimary(e.target.checked)}
                className="rounded border-slate-300"
              />
              Primary
            </label>
            <button
              type="button"
              disabled={!resolvedProcId}
              onClick={() =>
                onAddAssignment({
                  employeeId: empId,
                  brandId,
                  processId: resolvedProcId,
                  isPrimary,
                })
              }
              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Assignment
            </button>
          </div>
        </div>

        <input
          type="text"
          value={asgFilter}
          onChange={(e) => setAsgFilter(e.target.value)}
          placeholder="Filter assignments..."
          className="mt-3 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
        />

        <div className="mt-2.5 max-h-[420px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="px-2.5 py-2 font-semibold">Employee</th>
                <th className="px-2.5 py-2 font-semibold">Brand</th>
                <th className="px-2.5 py-2 font-semibold">Process</th>
                <th className="px-2.5 py-2 font-semibold">Primary</th>
                <th className="px-2.5 py-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssignments.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-2.5 py-2 font-medium text-slate-900">
                    {empMap.get(a.employeeId)?.name ?? a.employeeId}
                  </td>
                  <td className="px-2.5 py-2 text-slate-700">
                    {brandMap.get(a.brandId)?.name ?? a.brandId}
                  </td>
                  <td className="px-2.5 py-2 font-mono text-[11px] text-slate-600">
                    {procMap.get(a.processId)?.name ?? a.processId}
                  </td>
                  <td className="px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => onTogglePrimary(a.id, !a.isPrimary)}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        a.isPrimary
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {a.isPrimary ? 'Primary' : 'Secondary'}
                    </button>
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveAssignment(a.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete assignment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Availability Overrides Manager */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <CalendarPlus className="h-4 w-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Availability Overrides ({dataset.availabilityOverrides.length})
          </h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Add or remove planned leaves, comp-offs, unavailabilities, or force-available overrides with instant re-validation.
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <select
            value={ovrEmpId}
            onChange={(e) => setOvrEmpId(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            {dataset.employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={ovrDate}
            onChange={(e) => setOvrDate(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          />

          <select
            value={ovrType}
            onChange={(e) => setOvrType(e.target.value as AvailabilityOverrideType)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="PLANNED_LEAVE">PLANNED_LEAVE</option>
            <option value="COMP_OFF">COMP_OFF</option>
            <option value="UNAVAILABLE">UNAVAILABLE</option>
            <option value="FORCE_AVAILABLE">FORCE_AVAILABLE</option>
          </select>

          <div className="flex gap-2">
            <input
              type="text"
              value={ovrReason}
              onChange={(e) => setOvrReason(e.target.value)}
              placeholder="Reason..."
              className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!ovrDate) return;
                onApplyOverride(ovrEmpId, ovrDate, ovrType, ovrReason);
                setOvrReason('');
              }}
              className="shrink-0 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="mt-3 max-h-[465px] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="px-2.5 py-2 font-semibold">Date</th>
                <th className="px-2.5 py-2 font-semibold">Employee</th>
                <th className="px-2.5 py-2 font-semibold">Type</th>
                <th className="px-2.5 py-2 font-semibold">Reason</th>
                <th className="px-2.5 py-2 text-right font-semibold">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...dataset.availabilityOverrides]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((ovr) => (
                  <tr key={ovr.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-2.5 py-2 font-mono text-slate-700">{ovr.date}</td>
                    <td className="px-2.5 py-2 font-medium text-slate-900">
                      {empMap.get(ovr.employeeId)?.name ?? ovr.employeeId}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2 font-mono text-[10px] font-semibold text-indigo-700">
                      {ovr.type}
                    </td>
                    <td className="px-2.5 py-2 text-slate-500">{ovr.reason ?? '—'}</td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onApplyOverride(ovr.employeeId, ovr.date, null)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Clear override"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
