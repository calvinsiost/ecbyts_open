// AGPL-3.0-only — Environmental license condition health & GUT prioritization engine.

import type { LicenseConditionItem, LicenseHealthSummary } from '../contracts/types.ts';

function computeGutWeight(item: LicenseConditionItem): number {
  return item.gravity * item.urgency * item.tendency;
}

function isConditionExpired(item: LicenseConditionItem, nowIso: string): boolean {
  if (item.completedRatio >= 1) {
    return false;
  }
  const dueMs = Date.parse(item.dueAtIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isNaN(dueMs) && !Number.isNaN(nowMs)) {
    return dueMs < nowMs;
  }
  return item.dueAtIso < nowIso;
}

export function evaluateLicenseHealth(
  conditions: readonly LicenseConditionItem[],
  nowIso: string = new Date().toISOString(),
): LicenseHealthSummary {
  if (conditions.length === 0) {
    return {
      totalConditions: 0,
      expiredCount: 0,
      licenseThreatened: false,
      gutWeightedCompletionPct: 100,
      prioritizedIds: [],
    };
  }

  let expiredCount = 0;
  let weightedPctAccumulator = 0;
  let totalGutWeight = 0;

  const annotated = conditions.map((item) => {
    const expired = isConditionExpired(item, nowIso);
    if (expired) {
      expiredCount += 1;
    }
    const gut = computeGutWeight(item);
    const boundedRatio = Math.min(1, Math.max(0, item.completedRatio));
    weightedPctAccumulator += boundedRatio * 100 * gut;
    totalGutWeight += gut;

    const dueMs = Date.parse(item.dueAtIso);
    return {
      item,
      expired,
      gut,
      dueMs: Number.isNaN(dueMs) ? Number.POSITIVE_INFINITY : dueMs,
    };
  });

  annotated.sort((a, b) => {
    if (a.expired !== b.expired) {
      return a.expired ? -1 : 1;
    }
    if (b.gut !== a.gut) {
      return b.gut - a.gut;
    }
    if (a.item.completedRatio !== b.item.completedRatio) {
      return a.item.completedRatio - b.item.completedRatio;
    }
    if (a.dueMs !== b.dueMs) {
      return a.dueMs - b.dueMs;
    }
    return a.item.id.localeCompare(b.item.id);
  });

  const gutWeightedCompletionPct =
    totalGutWeight > 0
      ? Math.round((weightedPctAccumulator / totalGutWeight) * 100) / 100
      : 100;

  return {
    totalConditions: conditions.length,
    expiredCount,
    licenseThreatened: expiredCount > 0,
    gutWeightedCompletionPct,
    prioritizedIds: annotated.map((entry) => entry.item.id),
  };
}
