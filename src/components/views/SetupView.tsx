import { useState } from 'react';
import { Building2, Layers, Plus, Trash2, User, UsersRound } from 'lucide-react';
import type {
  Brand,
  DayOfWeek,
  Employee,
  EmployeeRole,
  OperatingRule,
  Pod,
  Process,
  RosterDataset,
} from '../../domain/types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Toast } from '../ui/Toast';

type SetupTab = 'pods' | 'employees' | 'brands' | 'processes';

type PendingDelete = {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
} | null;

interface SetupViewProps {
  dataset: RosterDataset;
  onUpdateDataset: (next: RosterDataset) => void;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const OPERATING_RULES: OperatingRule[] = [
  '365_DAYS',
  'DAILY_EXCEPT_HOLIDAYS',
  'SUN_AND_HOLIDAYS_OFF',
  'CUSTOM',
];

export function SetupView({ dataset, onUpdateDataset }: SetupViewProps) {
  const [tab, setTab] = useState<SetupTab>('employees');
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  // Pod form
  const [podName, setPodName] = useState('');
  const [podLeadId, setPodLeadId] = useState(dataset.employees[0]?.id ?? '');

  // Employee form
  const [empName, setEmpName] = useState('');
  const [empPodId, setEmpPodId] = useState(dataset.pods[0]?.id ?? '');
  const [empRole, setEmpRole] = useState<EmployeeRole>('ASSOCIATE');
  const [empOffDay, setEmpOffDay] = useState<DayOfWeek>(0);
  const [empMaxShifts, setEmpMaxShifts] = useState(6);
  const [empMaxBrands, setEmpMaxBrands] = useState(2);

  // Brand form
  const [brandName, setBrandName] = useState('');
  const [brandRule, setBrandRule] = useState<OperatingRule>('DAILY_EXCEPT_HOLIDAYS');

  // Process form
  const [procBrandId, setProcBrandId] = useState(dataset.brands[0]?.id ?? '');
  const [procName, setProcName] = useState('CS');
  const [procMinStaff, setProcMinStaff] = useState(1);

  const handleAddPod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!podName.trim()) return;
    const newPod: Pod = {
      id: `pod-custom-${Date.now()}`,
      name: podName.trim(),
      podLeadId: podLeadId || (dataset.employees[0]?.id ?? ''),
    };
    onUpdateDataset({ ...dataset, pods: [...dataset.pods, newPod] });
    notify(`Added pod "${newPod.name}".`);
    setPodName('');
  };

  const handleDeletePod = (podId: string) => {
    const pod = dataset.pods.find((p) => p.id === podId);
    const hasEmps = dataset.employees.some((emp) => emp.podId === podId);
    if (hasEmps) {
      notify('Cannot delete a pod with assigned employees. Reassign or remove them first.');
      return;
    }
    setPendingDelete({
      title: `Delete pod "${pod?.name ?? podId}"?`,
      body: 'This will remove the pod from your workspace immediately.',
      confirmLabel: 'Delete pod',
      onConfirm: () => {
        onUpdateDataset({ ...dataset, pods: dataset.pods.filter((p) => p.id !== podId) });
        setPendingDelete(null);
        notify(`Deleted pod "${pod?.name ?? podId}".`);
      },
    });
  };

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empPodId) return;
    const newEmp: Employee = {
      id: `emp-custom-${Date.now()}`,
      name: empName.trim(),
      podId: empPodId,
      role: empRole,
      defaultWeeklyOffDay: empOffDay,
      preferredOffDays: [empOffDay],
      maxWeeklyShifts: empMaxShifts,
      maxConcurrentBrands: empMaxBrands,
    };
    onUpdateDataset({ ...dataset, employees: [...dataset.employees, newEmp] });
    notify(`Added employee "${newEmp.name}".`);
    setEmpName('');
  };

  const handleDeleteEmployee = (empId: string) => {
    const emp = dataset.employees.find((e) => e.id === empId);
    setPendingDelete({
      title: `Delete employee "${emp?.name ?? empId}"?`,
      body: 'All of their brand assignments, overrides, and locked shifts will also be removed.',
      confirmLabel: 'Delete employee',
      onConfirm: () => {
        onUpdateDataset({
          ...dataset,
          employees: dataset.employees.filter((e) => e.id !== empId),
          assignments: dataset.assignments.filter((a) => a.employeeId !== empId),
          availabilityOverrides: dataset.availabilityOverrides.filter((o) => o.employeeId !== empId),
          lockedAssignments: (dataset.lockedAssignments ?? []).filter((l) => l.employeeId !== empId),
        });
        setPendingDelete(null);
        notify(`Deleted employee "${emp?.name ?? empId}".`);
      },
    });
  };

  const handleAddBrand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    const newBrand: Brand = {
      id: `brand-custom-${Date.now()}`,
      name: brandName.trim(),
      operatingRule: brandRule,
      holidays: [],
    };
    onUpdateDataset({ ...dataset, brands: [...dataset.brands, newBrand] });
    notify(`Added brand "${newBrand.name}".`);
    setBrandName('');
  };

  const handleDeleteBrand = (brandId: string) => {
    const brand = dataset.brands.find((b) => b.id === brandId);
    setPendingDelete({
      title: `Delete brand "${brand?.name ?? brandId}"?`,
      body: 'All processes, assignments, and locked shifts under this brand will also be removed.',
      confirmLabel: 'Delete brand',
      onConfirm: () => {
        onUpdateDataset({
          ...dataset,
          brands: dataset.brands.filter((b) => b.id !== brandId),
          processes: dataset.processes.filter((p) => p.brandId !== brandId),
          assignments: dataset.assignments.filter((a) => a.brandId !== brandId),
          lockedAssignments: (dataset.lockedAssignments ?? []).filter((l) => l.brandId !== brandId),
        });
        setPendingDelete(null);
        notify(`Deleted brand "${brand?.name ?? brandId}".`);
      },
    });
  };

  const handleAddProcess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procName.trim() || !procBrandId) return;
    const newProc: Process = {
      id: `proc-custom-${Date.now()}`,
      brandId: procBrandId,
      name: procName.trim(),
      minStaffingDefault: Math.max(1, procMinStaff),
    };
    onUpdateDataset({ ...dataset, processes: [...dataset.processes, newProc] });
    notify(`Added process "${newProc.name}".`);
  };

  const handleDeleteProcess = (processId: string) => {
    const proc = dataset.processes.find((p) => p.id === processId);
    setPendingDelete({
      title: `Delete process "${proc?.name ?? processId}"?`,
      body: 'All assignments and locked shifts for this process will also be removed.',
      confirmLabel: 'Delete process',
      onConfirm: () => {
        onUpdateDataset({
          ...dataset,
          processes: dataset.processes.filter((p) => p.id !== processId),
          assignments: dataset.assignments.filter((a) => a.processId !== processId),
          lockedAssignments: (dataset.lockedAssignments ?? []).filter((l) => l.processId !== processId),
        });
        setPendingDelete(null);
        notify(`Deleted process "${proc?.name ?? processId}".`);
      },
    });
  };

  const subTabs: Array<{ id: SetupTab; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'pods', label: 'Pods', count: dataset.pods.length, icon: <UsersRound className="h-3.5 w-3.5" /> },
    { id: 'employees', label: 'Employees', count: dataset.employees.length, icon: <User className="h-3.5 w-3.5" /> },
    { id: 'brands', label: 'Brands', count: dataset.brands.length, icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: 'processes', label: 'Processes', count: dataset.processes.length, icon: <Layers className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Workspace Setup</h2>
          <p className="text-xs text-slate-500">
            Add or remove Pods, Employees, Brands, and Processes. Changes persist in localStorage and recalculate the roster immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.icon}
              {t.label}
              <span className="rounded-full bg-slate-200/70 px-1.5 py-0.2 text-[10px] text-slate-800">
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* PODS */}
      {tab === 'pods' && (
        <div className="space-y-3">
          <form onSubmit={handleAddPod} className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="New pod name (e.g. Zeta Pod)"
              value={podName}
              onChange={(e) => setPodName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={podLeadId}
              onChange={(e) => setPodLeadId(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              title="Pod Lead"
            >
              {dataset.employees.map((e) => (
                <option key={e.id} value={e.id}>Lead: {e.name}</option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Pod
            </button>
          </form>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {dataset.pods.map((pod) => {
              const count = dataset.employees.filter((e) => e.podId === pod.id).length;
              const leadName = dataset.employees.find((e) => e.id === pod.podLeadId)?.name ?? pod.podLeadId;
              return (
                <div key={pod.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{pod.name}</span>
                    <span className="ml-2 text-slate-500">Lead: {leadName} · ({count} employees)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePod(pod.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete pod"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* EMPLOYEES */}
      {tab === 'employees' && (
        <div className="space-y-3">
          <form onSubmit={handleAddEmployee} className="grid grid-cols-1 gap-2 sm:grid-cols-6">
            <input
              type="text"
              placeholder="Employee name"
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:col-span-2"
            />
            <select
              value={empPodId}
              onChange={(e) => setEmpPodId(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              {dataset.pods.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={empRole}
              onChange={(e) => setEmpRole(e.target.value as EmployeeRole)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="ASSOCIATE">ASSOCIATE</option>
              <option value="POD_LEAD">POD_LEAD</option>
            </select>
            <select
              value={empOffDay}
              onChange={(e) => setEmpOffDay(Number(e.target.value) as DayOfWeek)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              title="Weekly off day"
            >
              {DAYS.map((d, idx) => (
                <option key={d} value={idx}>Off: {d}</option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
            <label className="flex items-center gap-1 text-[11px] text-slate-600 sm:col-span-2">
              Max shifts/wk:
              <input
                type="number"
                min={1}
                max={7}
                value={empMaxShifts}
                onChange={(e) => setEmpMaxShifts(Number(e.target.value))}
                className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-xs"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] text-slate-600 sm:col-span-2">
              Max brands/day:
              <input
                type="number"
                min={1}
                max={5}
                value={empMaxBrands}
                onChange={(e) => setEmpMaxBrands(Number(e.target.value))}
                className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-xs"
              />
            </label>
          </form>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
            {dataset.employees.map((emp) => {
              const podName = dataset.pods.find((p) => p.id === emp.podId)?.name ?? emp.podId;
              return (
                <div key={emp.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{emp.name}</span>
                    <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                      {emp.role}
                    </span>
                    <span className="ml-2 text-slate-500">
                      {podName} · Off: {DAYS[emp.defaultWeeklyOffDay]} · {emp.maxWeeklyShifts} shifts/wk · {emp.maxConcurrentBrands} brands
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEmployee(emp.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete employee"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BRANDS */}
      {tab === 'brands' && (
        <div className="space-y-3">
          <form onSubmit={handleAddBrand} className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="New brand name"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={brandRule}
              onChange={(e) => setBrandRule(e.target.value as OperatingRule)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              {OPERATING_RULES.map((rule) => (
                <option key={rule} value={rule}>{rule}</option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Brand
            </button>
          </form>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
            {dataset.brands.map((brand) => {
              const procCount = dataset.processes.filter((p) => p.brandId === brand.id).length;
              return (
                <div key={brand.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{brand.name}</span>
                    <span className="ml-2 text-slate-500">
                      {brand.operatingRule} · ({procCount} processes)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteBrand(brand.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete brand"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PROCESSES */}
      {tab === 'processes' && (
        <div className="space-y-3">
          <form onSubmit={handleAddProcess} className="flex flex-wrap gap-2">
            <select
              value={procBrandId}
              onChange={(e) => setProcBrandId(e.target.value)}
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              {dataset.brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Process name (e.g. CS, Retention)"
              value={procName}
              onChange={(e) => setProcName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              min={1}
              max={10}
              value={procMinStaff}
              onChange={(e) => setProcMinStaff(Number(e.target.value))}
              className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              title="Default minimum staffing"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Process
            </button>
          </form>
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
            {dataset.processes.map((proc) => {
              const brandName = dataset.brands.find((b) => b.id === proc.brandId)?.name ?? proc.brandId;
              return (
                <div key={proc.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{brandName}</span>
                    <span className="mx-1.5 text-slate-300">/</span>
                    <span className="text-slate-700">{proc.name}</span>
                    <span className="ml-2 text-slate-500">(min req: {proc.minStaffingDefault})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteProcess(proc.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete process"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete?.title ?? ''}
        body={pendingDelete?.body ?? ''}
        confirmLabel={pendingDelete?.confirmLabel ?? 'Delete'}
        onConfirm={() => pendingDelete?.onConfirm()}
        onCancel={() => setPendingDelete(null)}
      />

      <Toast message={toastMessage} onDismiss={() => setToastMessage(null)} />
    </div>
  );
}