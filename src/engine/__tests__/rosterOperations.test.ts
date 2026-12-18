import { describe, expect, it } from 'vitest';
import { createSeedDataset } from '../../data/seedData';
import { buildConflictsCsv, buildRosterCsv, escapeCsvField } from '../csvExport';
import { generateMonthlyRoster } from '../rosterGenerator';
import {
  POST_GEN_SCENARIOS,
  addOrUpdateAssignment,
  applyPostGenAvailabilityChange,
  assignBackupForDate,
  deleteAssignment,
  findFallbackCandidates,
  revalidateRosterResult,
} from '../rosterOperations';

describe('Post-Generation Live Editing & Scenarios (rosterOperations)', () => {
  it('flags single-resource brand unavailability, ranks pod/process backup candidates, and resolves gap on backup assignment', () => {
    const dataset = createSeedDataset();
    const initial = generateMonthlyRoster('2026-12', dataset);
    const sc = POST_GEN_SCENARIOS.find((s) => s.id === 'single-brand-leave')!;

    // Verify Glowveda Skin (brand-06) was healthy on Dec 14 before leave
    expect(
      initial.conflicts.some((c) => c.date === sc.date && c.brandId === sc.brandId),
    ).toBe(false);

    // Apply post-gen leave for emp-12 on 2026-12-14
    const afterLeave = applyPostGenAvailabilityChange(
      dataset,
      initial,
      sc.employeeId,
      sc.date,
      sc.overrideType,
      sc.reason,
    );

    expect(
      afterLeave.roster.conflicts.some(
        (c) =>
          c.date === sc.date &&
          c.brandId === sc.brandId &&
          c.category === 'UNCOVERED_BRAND' &&
          c.severity === 'HARD_CONFLICT',
      ),
    ).toBe(true);
    expect(
      afterLeave.roster.conflicts.some(
        (c) =>
          c.date === sc.date &&
          c.brandId === sc.brandId &&
          c.category === 'LEAVE_COVERAGE_COLLISION',
      ),
    ).toBe(true);

    // Find fallback candidates: Beta Pod Lead (emp-08 Rohan Kulkarni) should rank highly with no warnings
    const candidates = findFallbackCandidates(
      sc.date,
      sc.brandId,
      sc.processId,
      afterLeave.dataset,
      afterLeave.roster.entries,
    );
    expect(candidates.length).toBeGreaterThan(0);
    const rohan = candidates.find((c) => c.employee.id === 'emp-08');
    expect(rohan).toBeDefined();
    expect(rohan!.samePod).toBe(true);
    expect(rohan!.hasBrandCapacity).toBe(true);

    // Assign Rohan to cover CS and Retention on Dec 14
    const afterCsBackup = assignBackupForDate(
      afterLeave.dataset,
      afterLeave.roster,
      'emp-08',
      sc.date,
      sc.brandId,
      'proc-06-cs',
    );
    const afterBothBackup = assignBackupForDate(
      afterCsBackup.dataset,
      afterCsBackup.roster,
      'emp-08',
      sc.date,
      sc.brandId,
      'proc-06-ret',
    );

    expect(
      afterBothBackup.roster.conflicts.some(
        (c) => c.date === sc.date && c.brandId === sc.brandId && c.severity !== 'SOFT_WARNING',
      ),
    ).toBe(false);
  });

  it('evaluates multi-employee brand unavailability: absorbed when 2 peers cover vs gap when teammate is off', () => {
    const dataset = createSeedDataset();
    const initial = generateMonthlyRoster('2026-12', dataset);

    // Sub-case A: Dec 11 (Fri) — all 3 NutriPulse CS agents normally work; removing emp-16 leaves 2/2 covered
    const absorbed = POST_GEN_SCENARIOS.find((s) => s.id === 'multi-brand-absorbed')!;
    const afterAbsorbed = applyPostGenAvailabilityChange(
      dataset,
      initial,
      absorbed.employeeId,
      absorbed.date,
      absorbed.overrideType,
      absorbed.reason,
    );
    expect(
      afterAbsorbed.roster.conflicts.some(
        (c) => c.date === absorbed.date && c.brandId === absorbed.brandId && c.severity !== 'SOFT_WARNING',
      ),
    ).toBe(false);

    // Sub-case B: Dec 08 (Tue) — emp-17 has Tuesday weekly off; removing emp-16 drops CS from 2/2 to 1/2
    const gapCase = POST_GEN_SCENARIOS.find((s) => s.id === 'multi-brand-gap')!;
    const afterGap = applyPostGenAvailabilityChange(
      dataset,
      initial,
      gapCase.employeeId,
      gapCase.date,
      gapCase.overrideType,
      gapCase.reason,
    );
    expect(
      afterGap.roster.conflicts.some(
        (c) =>
          c.date === gapCase.date &&
          c.processId === gapCase.processId &&
          c.category === 'INSUFFICIENT_STAFFING' &&
          c.severity === 'COVERAGE_GAP',
      ),
    ).toBe(true);
  });

  it('supports adding and deleting assignments and recomputing roster coverage cleanly', () => {
    const dataset = createSeedDataset();
    // Give Beta Pod Lead (emp-08) backup assignment on brand-02 CS, then remove it
    const withAsg = addOrUpdateAssignment(dataset, {
      employeeId: 'emp-08',
      brandId: 'brand-02',
      processId: 'proc-02-cs',
      isPrimary: false,
    });
    expect(withAsg.assignments.length).toBe(dataset.assignments.length + 1);

    const rosterWithBackup = generateMonthlyRoster('2026-12', withAsg);
    // Dec 10 SoleCraft CS is now covered by emp-08 (so brand-02 is no longer UNCOVERED_BRAND on Dec 10)
    expect(
      rosterWithBackup.conflicts.some(
        (c) => c.date === '2026-12-10' && c.brandId === 'brand-02' && c.category === 'UNCOVERED_BRAND',
      ),
    ).toBe(false);

    const added = withAsg.assignments[withAsg.assignments.length - 1];
    const removed = deleteAssignment(withAsg, added.id);
    expect(removed.assignments.length).toBe(dataset.assignments.length);
  });

  it('clears an availability override cleanly and restores coverage via revalidateRosterResult', () => {
    const dataset = createSeedDataset();
    const initial = generateMonthlyRoster('2026-12', dataset);
    const sc = POST_GEN_SCENARIOS.find((s) => s.id === 'single-brand-leave')!;

    const withLeave = applyPostGenAvailabilityChange(
      dataset,
      initial,
      sc.employeeId,
      sc.date,
      'PLANNED_LEAVE',
      'Leave',
    );
    expect(
      withLeave.roster.conflicts.some(
        (c) => c.date === sc.date && c.brandId === sc.brandId && c.category === 'UNCOVERED_BRAND',
      ),
    ).toBe(true);

    const cleared = applyPostGenAvailabilityChange(
      withLeave.dataset,
      withLeave.roster,
      sc.employeeId,
      sc.date,
      null,
    );
    expect(
      cleared.roster.conflicts.some(
        (c) => c.date === sc.date && c.brandId === sc.brandId,
      ),
    ).toBe(false);

    const revalidated = revalidateRosterResult(cleared.dataset, cleared.roster);
    expect(revalidated.summary).toEqual(cleared.roster.summary);
  });

  it('excludes blocked employees from fallback candidates and ranks same-pod/skilled peers ahead of off-day peers', () => {
    const dataset = createSeedDataset();
    const initial = generateMonthlyRoster('2026-12', dataset);
    // Dec 10: emp-06 is on PLANNED_LEAVE for SoleCraft Co. (brand-02)
    // Filter out Pass 2 AUTO_BACKUP entries for proc-02-cs so we test ranking from the unbacked state
    const entriesWithoutAutoBackup = initial.entries.filter(
      (e) => !(e.date === '2026-12-10' && e.processId === 'proc-02-cs' && e.isAutoBackup),
    );
    const candidates = findFallbackCandidates(
      '2026-12-10',
      'brand-02',
      'proc-02-cs',
      dataset,
      entriesWithoutAutoBackup,
    );

    // emp-06 (blocking PLANNED_LEAVE) must not appear
    expect(candidates.some((c) => c.employee.id === 'emp-06')).toBe(false);
    // Remaining candidates should be sorted by descending score
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates[0]!.score).toBeGreaterThan(candidates[candidates.length - 1]!.score);
  });
});

describe('CSV Export Serialization (csvExport)', () => {
  it('escapes RFC 4180 fields and builds roster and conflict CSV outputs cleanly', () => {
    expect(escapeCsvField('plain')).toBe('plain');
    expect(escapeCsvField('Alpha Pod, "Apparel"')).toBe('"Alpha Pod, ""Apparel"""');
    expect(escapeCsvField(null)).toBe('');

    const dataset = createSeedDataset();
    const roster = generateMonthlyRoster('2026-12', dataset);

    const rosterCsv = buildRosterCsv(roster, dataset);
    const rosterLines = rosterCsv.split('\r\n');
    expect(rosterLines[0]).toBe('Month,Date,Employee,Role,Pod,Brand,Process,Status,Notes');
    expect(rosterLines.length).toBe(roster.entries.length + 1);

    const conflictsCsv = buildConflictsCsv(roster, dataset);
    const conflictLines = conflictsCsv.split('\r\n');
    expect(conflictLines[0]).toBe(
      'Date,Severity,Constraint Type,Category,Pod,Brand,Process,Employee,Message,Details',
    );
    expect(conflictLines.length).toBe(roster.conflicts.length + 1);
  });
});