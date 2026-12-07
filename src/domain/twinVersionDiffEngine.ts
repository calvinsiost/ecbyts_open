// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-045).

import type {
  AnalyticalObservation,
  LicenseConditionItem,
  LicensePhase,
  RegulatoryMatrix,
  SpatialPoint3D,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';

const FLOAT_EPSILON = 1e-9;
const MS_PER_DAY = 86_400_000;

export type DiffChangeKind = 'added' | 'removed' | 'modified' | 'unchanged';

export type TwinDiffHighlightTone =
  | 'added_green'
  | 'modified_amber'
  | 'removed_red'
  | 'regression_critical';

export type DiffVerdict = 'identical' | 'improved' | 'mixed' | 'regressed';

export type CensoringTransition =
  | 'none'
  | 'nd_to_detected'
  | 'detected_to_nd'
  | 'remained_nd'
  | 'remained_detected';

export type ConditionProgressDirection =
  | 'added'
  | 'removed'
  | 'advanced'
  | 'regressed'
  | 'unchanged';

export type ConditionEvidenceStatus =
  | 'unchanged'
  | 'attached'
  | 'updated'
  | 'removed';

export type TwinDiffAlertCode =
  | 'DIFF-CRS-001'
  | 'DIFF-OBS-EMERGENCE'
  | 'DIFF-OBS-WORSENED'
  | 'DIFF-OBS-UNIT-MISMATCH'
  | 'DIFF-COND-REGRESSED'
  | 'DIFF-PLUME-EXPANDED';

export interface TwinDiffAlert {
  readonly code: TwinDiffAlertCode;
  readonly severity: 'critical' | 'warning';
  readonly entityType: 'project' | 'element' | 'observation' | 'condition';
  readonly entityId: string;
  readonly highlightTone: TwinDiffHighlightTone;
  readonly message: string;
}

export interface SpatialDelta3D {
  readonly dx: number;
  readonly dy: number;
  readonly dz: number;
}

export interface DimensionsDelta3D {
  readonly dWidth: number;
  readonly dDepth: number;
  readonly dHeight: number;
}

export interface ElementSpatialDiff {
  readonly elementId: string;
  readonly family: TwinElementFamily;
  readonly label: string;
  readonly changeKind: DiffChangeKind;
  readonly highlightTone: TwinDiffHighlightTone | null;
  readonly basePosition: SpatialPoint3D | null;
  readonly targetPosition: SpatialPoint3D | null;
  readonly deltaPosition: SpatialDelta3D | null;
  readonly displacementM: number;
  readonly displaced: boolean;
  readonly baseDimensions: TwinElement['dimensions'] | null;
  readonly targetDimensions: TwinElement['dimensions'] | null;
  readonly deltaDimensions: DimensionsDelta3D | null;
  readonly resized: boolean;
  readonly volumeDeltaM3: number;
  readonly attributesChanged: readonly string[];
  readonly metadataChanged: boolean;
  readonly hasAnalyticalRegression: boolean;
}

export interface ObservationValueDiff {
  readonly key: string;
  readonly elementId: string;
  readonly substanceKey: string;
  readonly matrix: RegulatoryMatrix;
  readonly changeKind: DiffChangeKind;
  readonly highlightTone: TwinDiffHighlightTone | null;
  readonly baseObservationId: string | null;
  readonly targetObservationId: string | null;
  readonly baseUnit: AnalyticalObservation['unit'] | null;
  readonly targetUnit: AnalyticalObservation['unit'] | null;
  readonly unitMismatch: boolean;
  readonly baseConcentration: number | null;
  readonly targetConcentration: number | null;
  readonly baseBelowDetectionLimit: boolean | null;
  readonly targetBelowDetectionLimit: boolean | null;
  readonly deltaConc: number | null;
  readonly deltaPct: number | null;
  readonly censoringTransition: CensoringTransition;
  readonly emergenceAlert: boolean;
  readonly worsened: boolean;
  readonly improved: boolean;
}

export interface ConditionStatusDiff {
  readonly code: string;
  readonly phase: LicensePhase;
  readonly description: string;
  readonly changeKind: DiffChangeKind;
  readonly highlightTone: TwinDiffHighlightTone | null;
  readonly baseCompletedRatio: number | null;
  readonly targetCompletedRatio: number | null;
  readonly completedRatioDelta: number | null;
  readonly progressDirection: ConditionProgressDirection;
  readonly baseDueAtIso: string | null;
  readonly targetDueAtIso: string | null;
  readonly dueDateChanged: boolean;
  readonly dueDateDeltaDays: number | null;
  readonly baseEvidenceHash: string | null;
  readonly targetEvidenceHash: string | null;
  readonly evidenceStatus: ConditionEvidenceStatus;
  readonly evidenceChanged: boolean;
  readonly baseGutScore: number | null;
  readonly targetGutScore: number | null;
  readonly gutScoreDelta: number | null;
  readonly phaseChanged: boolean;
  readonly descriptionChanged: boolean;
  readonly worsened: boolean;
  readonly improved: boolean;
}

export interface TwinAgentDiffSummary {
  readonly verdict: DiffVerdict;
  readonly totalChanges: number;
  readonly additions: number;
  readonly removals: number;
  readonly modifications: number;
  readonly worsenings: number;
  readonly improvements: number;
  readonly emergenceAlerts: number;
  readonly criticalAlerts: number;
  readonly crsChanged: boolean;
  readonly elementsAdded: number;
  readonly elementsRemoved: number;
  readonly elementsModified: number;
  readonly elementsDisplaced: number;
  readonly elementsResized: number;
  readonly maxDisplacementM: number;
  readonly observationsAdded: number;
  readonly observationsRemoved: number;
  readonly observationsModified: number;
  readonly observationsWorsened: number;
  readonly observationsImproved: number;
  readonly conditionsAdded: number;
  readonly conditionsRemoved: number;
  readonly conditionsModified: number;
  readonly conditionsAdvanced: number;
  readonly conditionsRegressed: number;
  readonly headline: string;
}

export interface TwinRevisionDiffReport {
  readonly baseProjectId: string;
  readonly targetProjectId: string;
  readonly baseUpdatedAtIso: string;
  readonly targetUpdatedAtIso: string;
  readonly baseCrsEpsg: number;
  readonly targetCrsEpsg: number;
  readonly crsChanged: boolean;
  readonly crsAlert: TwinDiffAlert | null;
  readonly alerts: readonly TwinDiffAlert[];
  readonly elementDiffs: readonly ElementSpatialDiff[];
  readonly observationDiffs: readonly ObservationValueDiff[];
  readonly conditionDiffs: readonly ConditionStatusDiff[];
  readonly agentDiffSummary: TwinAgentDiffSummary;
}

function compareStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function roundToPrecision(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return normalizeZero(Math.round(value * factor) / factor);
}

export function computeDisplacement3D(
  base: SpatialPoint3D,
  target: SpatialPoint3D,
): number {
  const dx = target.x - base.x;
  const dy = target.y - base.y;
  const dz = target.z - base.z;
  return normalizeZero(Math.hypot(dx, dy, dz));
}

function computeVolumeM3(dimensions: TwinElement['dimensions']): number {
  const width = Math.max(0, dimensions.width);
  const depth = Math.max(0, dimensions.depth);
  const height = Math.max(0, dimensions.height);
  return normalizeZero(width * depth * height);
}

function normalizeEvidenceHash(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function computeGutScore(item: LicenseConditionItem): number {
  return item.gravity * item.urgency * item.tendency;
}

function buildObservationCompositeKey(obs: AnalyticalObservation): string {
  return `${obs.elementId}\u0000${obs.substanceKey}\u0000${obs.matrix}`;
}

function buildObservationDisplayKey(
  elementId: string,
  substanceKey: string,
  matrix: RegulatoryMatrix,
): string {
  return `${elementId}:${substanceKey}:${matrix}`;
}

function isNewerObservation(
  candidate: AnalyticalObservation,
  current: AnalyticalObservation,
): boolean {
  const candMs = Date.parse(candidate.sampledAtIso);
  const currMs = Date.parse(current.sampledAtIso);
  if (Number.isFinite(candMs) && Number.isFinite(currMs) && candMs !== currMs) {
    return candMs > currMs;
  }
  if (candidate.sampledAtIso !== current.sampledAtIso) {
    return candidate.sampledAtIso > current.sampledAtIso;
  }
  return candidate.id > current.id;
}

function indexLatestObservations(
  observations: readonly AnalyticalObservation[],
): Map<string, AnalyticalObservation> {
  const indexed = new Map<string, AnalyticalObservation>();
  for (const obs of observations) {
    const key = buildObservationCompositeKey(obs);
    const existing = indexed.get(key);
    if (existing === undefined || isNewerObservation(obs, existing)) {
      indexed.set(key, obs);
    }
  }
  return indexed;
}

function diffElementAttributes(
  baseAttrs: Readonly<Record<string, string | number | boolean>>,
  targetAttrs: Readonly<Record<string, string | number | boolean>>,
): readonly string[] {
  const keys = new Set<string>();
  for (const key of Object.keys(baseAttrs)) {
    keys.add(key);
  }
  for (const key of Object.keys(targetAttrs)) {
    keys.add(key);
  }

  const changed: string[] = [];
  const sortedKeys = Array.from(keys).sort(compareStrings);
  for (const key of sortedKeys) {
    const inBase = Object.prototype.hasOwnProperty.call(baseAttrs, key);
    const inTarget = Object.prototype.hasOwnProperty.call(targetAttrs, key);
    if (inBase !== inTarget || baseAttrs[key] !== targetAttrs[key]) {
      changed.push(key);
    }
  }
  return changed;
}

function diffObservations(
  baseObservations: readonly AnalyticalObservation[],
  targetObservations: readonly AnalyticalObservation[],
): {
  readonly diffs: readonly ObservationValueDiff[];
  readonly alerts: readonly TwinDiffAlert[];
  readonly worsenedElementIds: ReadonlySet<string>;
} {
  const baseMap = indexLatestObservations(baseObservations);
  const targetMap = indexLatestObservations(targetObservations);

  const keySet = new Set<string>();
  for (const key of baseMap.keys()) {
    keySet.add(key);
  }
  for (const key of targetMap.keys()) {
    keySet.add(key);
  }

  const sortedKeys = Array.from(keySet).sort((keyA, keyB) => {
    const obsA = targetMap.get(keyA) ?? baseMap.get(keyA);
    const obsB = targetMap.get(keyB) ?? baseMap.get(keyB);
    if (obsA === undefined || obsB === undefined) {
      return compareStrings(keyA, keyB);
    }
    const byElement = compareStrings(obsA.elementId, obsB.elementId);
    if (byElement !== 0) {
      return byElement;
    }
    const bySubstance = compareStrings(obsA.substanceKey, obsB.substanceKey);
    if (bySubstance !== 0) {
      return bySubstance;
    }
    return compareStrings(obsA.matrix, obsB.matrix);
  });

  const diffs: ObservationValueDiff[] = [];
  const alerts: TwinDiffAlert[] = [];
  const worsenedElementIds = new Set<string>();

  for (const compositeKey of sortedKeys) {
    const base = baseMap.get(compositeKey);
    const target = targetMap.get(compositeKey);

    if (base === undefined && target !== undefined) {
      const displayKey = buildObservationDisplayKey(
        target.elementId,
        target.substanceKey,
        target.matrix,
      );
      diffs.push({
        key: displayKey,
        elementId: target.elementId,
        substanceKey: target.substanceKey,
        matrix: target.matrix,
        changeKind: 'added',
        highlightTone: 'added_green',
        baseObservationId: null,
        targetObservationId: target.id,
        baseUnit: null,
        targetUnit: target.unit,
        unitMismatch: false,
        baseConcentration: null,
        targetConcentration: target.concentration,
        baseBelowDetectionLimit: null,
        targetBelowDetectionLimit: target.belowDetectionLimit === true,
        deltaConc: null,
        deltaPct: null,
        censoringTransition: 'none',
        emergenceAlert: false,
        worsened: false,
        improved: false,
      });
      continue;
    }

    if (base !== undefined && target === undefined) {
      const displayKey = buildObservationDisplayKey(
        base.elementId,
        base.substanceKey,
        base.matrix,
      );
      diffs.push({
        key: displayKey,
        elementId: base.elementId,
        substanceKey: base.substanceKey,
        matrix: base.matrix,
        changeKind: 'removed',
        highlightTone: 'removed_red',
        baseObservationId: base.id,
        targetObservationId: null,
        baseUnit: base.unit,
        targetUnit: null,
        unitMismatch: false,
        baseConcentration: base.concentration,
        targetConcentration: null,
        baseBelowDetectionLimit: base.belowDetectionLimit === true,
        targetBelowDetectionLimit: null,
        deltaConc: null,
        deltaPct: null,
        censoringTransition: 'none',
        emergenceAlert: false,
        worsened: false,
        improved: false,
      });
      continue;
    }

    if (base === undefined || target === undefined) {
      continue;
    }

    const displayKey = buildObservationDisplayKey(
      target.elementId,
      target.substanceKey,
      target.matrix,
    );
    const baseNd = base.belowDetectionLimit === true;
    const targetNd = target.belowDetectionLimit === true;
    const unitMismatch = base.unit !== target.unit;

    const deltaConc = unitMismatch
      ? null
      : normalizeZero(target.concentration - base.concentration);

    let deltaPct: number | null = null;
    if (!unitMismatch && deltaConc !== null) {
      if (Math.abs(base.concentration) > FLOAT_EPSILON) {
        deltaPct = normalizeZero((deltaConc / base.concentration) * 100);
      } else if (Math.abs(target.concentration) <= FLOAT_EPSILON) {
        deltaPct = 0;
      }
    }

    let censoringTransition: CensoringTransition;
    if (baseNd && !targetNd) {
      censoringTransition = 'nd_to_detected';
    } else if (!baseNd && targetNd) {
      censoringTransition = 'detected_to_nd';
    } else if (baseNd && targetNd) {
      censoringTransition = 'remained_nd';
    } else {
      censoringTransition = 'remained_detected';
    }

    const emergenceAlert = censoringTransition === 'nd_to_detected';
    const worsened =
      emergenceAlert ||
      (censoringTransition === 'remained_detected' &&
        deltaConc !== null &&
        deltaConc > FLOAT_EPSILON);
    const improved =
      censoringTransition === 'detected_to_nd' ||
      (censoringTransition === 'remained_detected' &&
        deltaConc !== null &&
        deltaConc < -FLOAT_EPSILON);

    const isModified =
      unitMismatch ||
      baseNd !== targetNd ||
      (deltaConc !== null && Math.abs(deltaConc) > FLOAT_EPSILON);
    const changeKind: DiffChangeKind = isModified ? 'modified' : 'unchanged';

    let highlightTone: TwinDiffHighlightTone | null = null;
    if (worsened || unitMismatch) {
      highlightTone = 'regression_critical';
    } else if (changeKind === 'modified') {
      highlightTone = 'modified_amber';
    }

    if (worsened) {
      worsenedElementIds.add(target.elementId);
    }

    if (unitMismatch) {
      alerts.push({
        code: 'DIFF-OBS-UNIT-MISMATCH',
        severity: 'critical',
        entityType: 'observation',
        entityId: displayKey,
        highlightTone: 'regression_critical',
        message: `Analytical unit changed for ${displayKey}: ${base.unit} -> ${target.unit}.`,
      });
    } else if (emergenceAlert) {
      alerts.push({
        code: 'DIFF-OBS-EMERGENCE',
        severity: 'critical',
        entityType: 'observation',
        entityId: displayKey,
        highlightTone: 'regression_critical',
        message: `Contaminant emergence (<LD -> detected) on ${displayKey}: <${base.concentration} ${base.unit} -> ${target.concentration} ${target.unit}.`,
      });
    } else if (worsened && deltaConc !== null) {
      alerts.push({
        code: 'DIFF-OBS-WORSENED',
        severity: 'warning',
        entityType: 'observation',
        entityId: displayKey,
        highlightTone: 'regression_critical',
        message: `Concentration increased on ${displayKey}: ${base.concentration} -> ${target.concentration} ${target.unit} (+${deltaConc}).`,
      });
    }

    diffs.push({
      key: displayKey,
      elementId: target.elementId,
      substanceKey: target.substanceKey,
      matrix: target.matrix,
      changeKind,
      highlightTone,
      baseObservationId: base.id,
      targetObservationId: target.id,
      baseUnit: base.unit,
      targetUnit: target.unit,
      unitMismatch,
      baseConcentration: base.concentration,
      targetConcentration: target.concentration,
      baseBelowDetectionLimit: baseNd,
      targetBelowDetectionLimit: targetNd,
      deltaConc,
      deltaPct,
      censoringTransition,
      emergenceAlert,
      worsened,
      improved,
    });
  }

  return { diffs, alerts, worsenedElementIds };
}

function diffElements(
  baseElements: readonly TwinElement[],
  targetElements: readonly TwinElement[],
  worsenedElementIds: ReadonlySet<string>,
  crsChanged: boolean,
): {
  readonly diffs: readonly ElementSpatialDiff[];
  readonly alerts: readonly TwinDiffAlert[];
  readonly plumesExpanded: number;
  readonly plumesReduced: number;
} {
  const baseMap = new Map<string, TwinElement>();
  for (const el of baseElements) {
    baseMap.set(el.id, el);
  }

  const targetMap = new Map<string, TwinElement>();
  for (const el of targetElements) {
    targetMap.set(el.id, el);
  }

  const idSet = new Set<string>();
  for (const id of baseMap.keys()) {
    idSet.add(id);
  }
  for (const id of targetMap.keys()) {
    idSet.add(id);
  }

  const sortedIds = Array.from(idSet).sort(compareStrings);
  const diffs: ElementSpatialDiff[] = [];
  const alerts: TwinDiffAlert[] = [];
  let plumesExpanded = 0;
  let plumesReduced = 0;

  for (const elementId of sortedIds) {
    const base = baseMap.get(elementId);
    const target = targetMap.get(elementId);
    const hasAnalyticalRegression = worsenedElementIds.has(elementId);

    if (base === undefined && target !== undefined) {
      const targetVol = computeVolumeM3(target.dimensions);
      const isNewPlume =
        target.family === 'contaminant_plume' && targetVol > FLOAT_EPSILON;
      if (isNewPlume) {
        plumesExpanded += 1;
        alerts.push({
          code: 'DIFF-PLUME-EXPANDED',
          severity: 'warning',
          entityType: 'element',
          entityId: elementId,
          highlightTone: 'regression_critical',
          message: `New contaminant plume added (${target.label}, volume ${targetVol} m3).`,
        });
      }

      const highlightTone: TwinDiffHighlightTone =
        hasAnalyticalRegression || isNewPlume || crsChanged
          ? 'regression_critical'
          : 'added_green';

      diffs.push({
        elementId,
        family: target.family,
        label: target.label,
        changeKind: 'added',
        highlightTone,
        basePosition: null,
        targetPosition: target.position,
        deltaPosition: null,
        displacementM: 0,
        displaced: false,
        baseDimensions: null,
        targetDimensions: target.dimensions,
        deltaDimensions: null,
        resized: false,
        volumeDeltaM3: targetVol,
        attributesChanged: [],
        metadataChanged: false,
        hasAnalyticalRegression,
      });
      continue;
    }

    if (base !== undefined && target === undefined) {
      const baseVol = computeVolumeM3(base.dimensions);
      if (base.family === 'contaminant_plume' && baseVol > FLOAT_EPSILON) {
        plumesReduced += 1;
      }

      const highlightTone: TwinDiffHighlightTone =
        hasAnalyticalRegression || crsChanged
          ? 'regression_critical'
          : 'removed_red';

      diffs.push({
        elementId,
        family: base.family,
        label: base.label,
        changeKind: 'removed',
        highlightTone,
        basePosition: base.position,
        targetPosition: null,
        deltaPosition: null,
        displacementM: 0,
        displaced: false,
        baseDimensions: base.dimensions,
        targetDimensions: null,
        deltaDimensions: null,
        resized: false,
        volumeDeltaM3: normalizeZero(-baseVol),
        attributesChanged: [],
        metadataChanged: false,
        hasAnalyticalRegression,
      });
      continue;
    }

    if (base === undefined || target === undefined) {
      continue;
    }

    const dx = normalizeZero(target.position.x - base.position.x);
    const dy = normalizeZero(target.position.y - base.position.y);
    const dz = normalizeZero(target.position.z - base.position.z);
    const displacementM = computeDisplacement3D(base.position, target.position);
    const displaced = displacementM > FLOAT_EPSILON;

    const dWidth = normalizeZero(target.dimensions.width - base.dimensions.width);
    const dDepth = normalizeZero(target.dimensions.depth - base.dimensions.depth);
    const dHeight = normalizeZero(target.dimensions.height - base.dimensions.height);
    const resized =
      Math.abs(dWidth) > FLOAT_EPSILON ||
      Math.abs(dDepth) > FLOAT_EPSILON ||
      Math.abs(dHeight) > FLOAT_EPSILON;

    const volumeDeltaM3 = normalizeZero(
      computeVolumeM3(target.dimensions) - computeVolumeM3(base.dimensions),
    );
    const attributesChanged = diffElementAttributes(base.attributes, target.attributes);
    const metadataChanged =
      base.label !== target.label ||
      base.family !== target.family ||
      base.partitionId !== target.partitionId;

    const changeKind: DiffChangeKind =
      displaced || resized || attributesChanged.length > 0 || metadataChanged
        ? 'modified'
        : 'unchanged';

    const plumeExpanded =
      target.family === 'contaminant_plume' && volumeDeltaM3 > FLOAT_EPSILON;
    if (plumeExpanded) {
      plumesExpanded += 1;
      alerts.push({
        code: 'DIFF-PLUME-EXPANDED',
        severity: 'warning',
        entityType: 'element',
        entityId: elementId,
        highlightTone: 'regression_critical',
        message: `Contaminant plume ${target.label} expanded by +${roundToPrecision(volumeDeltaM3, 4)} m3.`,
      });
    } else if (
      target.family === 'contaminant_plume' &&
      volumeDeltaM3 < -FLOAT_EPSILON
    ) {
      plumesReduced += 1;
    }

    let highlightTone: TwinDiffHighlightTone | null = null;
    if (hasAnalyticalRegression || plumeExpanded || crsChanged) {
      highlightTone = 'regression_critical';
    } else if (changeKind === 'modified') {
      highlightTone = 'modified_amber';
    }

    diffs.push({
      elementId,
      family: target.family,
      label: target.label,
      changeKind,
      highlightTone,
      basePosition: base.position,
      targetPosition: target.position,
      deltaPosition: { dx, dy, dz },
      displacementM,
      displaced,
      baseDimensions: base.dimensions,
      targetDimensions: target.dimensions,
      deltaDimensions: { dWidth, dDepth, dHeight },
      resized,
      volumeDeltaM3,
      attributesChanged,
      metadataChanged,
      hasAnalyticalRegression,
    });
  }

  return { diffs, alerts, plumesExpanded, plumesReduced };
}

function diffConditions(
  baseConditions: readonly LicenseConditionItem[],
  targetConditions: readonly LicenseConditionItem[],
): {
  readonly diffs: readonly ConditionStatusDiff[];
  readonly alerts: readonly TwinDiffAlert[];
} {
  const baseMap = new Map<string, LicenseConditionItem>();
  for (const item of baseConditions) {
    baseMap.set(item.code, item);
  }

  const targetMap = new Map<string, LicenseConditionItem>();
  for (const item of targetConditions) {
    targetMap.set(item.code, item);
  }

  const codeSet = new Set<string>();
  for (const code of baseMap.keys()) {
    codeSet.add(code);
  }
  for (const code of targetMap.keys()) {
    codeSet.add(code);
  }

  const sortedCodes = Array.from(codeSet).sort(compareStrings);
  const diffs: ConditionStatusDiff[] = [];
  const alerts: TwinDiffAlert[] = [];

  for (const code of sortedCodes) {
    const base = baseMap.get(code);
    const target = targetMap.get(code);

    if (base === undefined && target !== undefined) {
      const targetEvidence = normalizeEvidenceHash(target.evidenceHash);
      const evidenceStatus: ConditionEvidenceStatus =
        targetEvidence !== null ? 'attached' : 'unchanged';
      diffs.push({
        code,
        phase: target.phase,
        description: target.description,
        changeKind: 'added',
        highlightTone: 'added_green',
        baseCompletedRatio: null,
        targetCompletedRatio: target.completedRatio,
        completedRatioDelta: null,
        progressDirection: 'added',
        baseDueAtIso: null,
        targetDueAtIso: target.dueAtIso,
        dueDateChanged: false,
        dueDateDeltaDays: null,
        baseEvidenceHash: null,
        targetEvidenceHash: targetEvidence,
        evidenceStatus,
        evidenceChanged: evidenceStatus !== 'unchanged',
        baseGutScore: null,
        targetGutScore: computeGutScore(target),
        gutScoreDelta: null,
        phaseChanged: false,
        descriptionChanged: false,
        worsened: false,
        improved: false,
      });
      continue;
    }

    if (base !== undefined && target === undefined) {
      const baseEvidence = normalizeEvidenceHash(base.evidenceHash);
      const evidenceStatus: ConditionEvidenceStatus =
        baseEvidence !== null ? 'removed' : 'unchanged';
      diffs.push({
        code,
        phase: base.phase,
        description: base.description,
        changeKind: 'removed',
        highlightTone: 'removed_red',
        baseCompletedRatio: base.completedRatio,
        targetCompletedRatio: null,
        completedRatioDelta: null,
        progressDirection: 'removed',
        baseDueAtIso: base.dueAtIso,
        targetDueAtIso: null,
        dueDateChanged: false,
        dueDateDeltaDays: null,
        baseEvidenceHash: baseEvidence,
        targetEvidenceHash: null,
        evidenceStatus,
        evidenceChanged: evidenceStatus !== 'unchanged',
        baseGutScore: computeGutScore(base),
        targetGutScore: null,
        gutScoreDelta: null,
        phaseChanged: false,
        descriptionChanged: false,
        worsened: false,
        improved: false,
      });
      continue;
    }

    if (base === undefined || target === undefined) {
      continue;
    }

    const completedRatioDelta = roundToPrecision(
      target.completedRatio - base.completedRatio,
      9,
    );
    let progressDirection: ConditionProgressDirection = 'unchanged';
    if (completedRatioDelta > FLOAT_EPSILON) {
      progressDirection = 'advanced';
    } else if (completedRatioDelta < -FLOAT_EPSILON) {
      progressDirection = 'regressed';
    }

    const dueDateChanged = base.dueAtIso !== target.dueAtIso;
    const baseDueMs = Date.parse(base.dueAtIso);
    const targetDueMs = Date.parse(target.dueAtIso);
    const dueDateDeltaDays =
      Number.isFinite(baseDueMs) && Number.isFinite(targetDueMs)
        ? roundToPrecision((targetDueMs - baseDueMs) / MS_PER_DAY, 6)
        : null;

    const baseEvidence = normalizeEvidenceHash(base.evidenceHash);
    const targetEvidence = normalizeEvidenceHash(target.evidenceHash);
    let evidenceStatus: ConditionEvidenceStatus = 'unchanged';
    if (baseEvidence === null && targetEvidence !== null) {
      evidenceStatus = 'attached';
    } else if (baseEvidence !== null && targetEvidence === null) {
      evidenceStatus = 'removed';
    } else if (
      baseEvidence !== null &&
      targetEvidence !== null &&
      baseEvidence !== targetEvidence
    ) {
      evidenceStatus = 'updated';
    }
    const evidenceChanged = evidenceStatus !== 'unchanged';

    const baseGut = computeGutScore(base);
    const targetGut = computeGutScore(target);
    const gutScoreDelta = targetGut - baseGut;
    const phaseChanged = base.phase !== target.phase;
    const descriptionChanged = base.description !== target.description;

    const worsened =
      completedRatioDelta < -FLOAT_EPSILON || evidenceStatus === 'removed';
    const improved =
      !worsened &&
      (completedRatioDelta > FLOAT_EPSILON || evidenceStatus === 'attached');

    const isModified =
      Math.abs(completedRatioDelta) > FLOAT_EPSILON ||
      dueDateChanged ||
      evidenceChanged ||
      gutScoreDelta !== 0 ||
      phaseChanged ||
      descriptionChanged;
    const changeKind: DiffChangeKind = isModified ? 'modified' : 'unchanged';

    let highlightTone: TwinDiffHighlightTone | null = null;
    if (worsened) {
      highlightTone = 'regression_critical';
      alerts.push({
        code: 'DIFF-COND-REGRESSED',
        severity: 'warning',
        entityType: 'condition',
        entityId: code,
        highlightTone: 'regression_critical',
        message: `License condition ${code} (${target.phase}) regressed: ratio ${base.completedRatio} -> ${target.completedRatio}, evidence=${evidenceStatus}.`,
      });
    } else if (changeKind === 'modified') {
      highlightTone = 'modified_amber';
    }

    diffs.push({
      code,
      phase: target.phase,
      description: target.description,
      changeKind,
      highlightTone,
      baseCompletedRatio: base.completedRatio,
      targetCompletedRatio: target.completedRatio,
      completedRatioDelta,
      progressDirection,
      baseDueAtIso: base.dueAtIso,
      targetDueAtIso: target.dueAtIso,
      dueDateChanged,
      dueDateDeltaDays,
      baseEvidenceHash: baseEvidence,
      targetEvidenceHash: targetEvidence,
      evidenceStatus,
      evidenceChanged,
      baseGutScore: baseGut,
      targetGutScore: targetGut,
      gutScoreDelta,
      phaseChanged,
      descriptionChanged,
      worsened,
      improved,
    });
  }

  return { diffs, alerts };
}

function buildSummaryHeadline(
  verdict: DiffVerdict,
  totalChanges: number,
  additions: number,
  removals: number,
  worsenings: number,
  improvements: number,
  crsChanged: boolean,
): string {
  if (verdict === 'identical') {
    return 'No spatial, analytical, regulatory, or CRS differences detected between revisions.';
  }
  const crsSuffix = crsChanged ? ' [CRITICAL: CRS changed]' : '';
  return `Revision diff verdict=${verdict}: ${totalChanges} change(s) (+${additions} added, -${removals} removed, ${worsenings} worsened, ${improvements} improved).${crsSuffix}`;
}

export function computeTwinRevisionDiff(
  baseSnapshot: TwinProjectSnapshot,
  targetSnapshot: TwinProjectSnapshot,
): TwinRevisionDiffReport {
  const crsChanged = baseSnapshot.crsEpsg !== targetSnapshot.crsEpsg;
  const crsAlert: TwinDiffAlert | null = crsChanged
    ? {
        code: 'DIFF-CRS-001',
        severity: 'critical',
        entityType: 'project',
        entityId: targetSnapshot.projectId,
        highlightTone: 'regression_critical',
        message: `Coordinate Reference System changed from EPSG:${baseSnapshot.crsEpsg} to EPSG:${targetSnapshot.crsEpsg}; direct 3D spatial coordinates require reprojection.`,
      }
    : null;

  const obsResult = diffObservations(
    baseSnapshot.observations,
    targetSnapshot.observations,
  );
  const elemResult = diffElements(
    baseSnapshot.elements,
    targetSnapshot.elements,
    obsResult.worsenedElementIds,
    crsChanged,
  );
  const condResult = diffConditions(
    baseSnapshot.conditions,
    targetSnapshot.conditions,
  );

  const alerts: TwinDiffAlert[] = [];
  if (crsAlert !== null) {
    alerts.push(crsAlert);
  }
  for (const alert of obsResult.alerts) {
    alerts.push(alert);
  }
  for (const alert of elemResult.alerts) {
    alerts.push(alert);
  }
  for (const alert of condResult.alerts) {
    alerts.push(alert);
  }

  let elementsAdded = 0;
  let elementsRemoved = 0;
  let elementsModified = 0;
  let elementsDisplaced = 0;
  let elementsResized = 0;
  let maxDisplacementM = 0;

  for (const diff of elemResult.diffs) {
    if (diff.changeKind === 'added') {
      elementsAdded += 1;
    } else if (diff.changeKind === 'removed') {
      elementsRemoved += 1;
    } else if (diff.changeKind === 'modified') {
      elementsModified += 1;
    }
    if (diff.displaced) {
      elementsDisplaced += 1;
      if (diff.displacementM > maxDisplacementM) {
        maxDisplacementM = diff.displacementM;
      }
    }
    if (diff.resized) {
      elementsResized += 1;
    }
  }

  let observationsAdded = 0;
  let observationsRemoved = 0;
  let observationsModified = 0;
  let observationsWorsened = 0;
  let observationsImproved = 0;
  let emergenceAlerts = 0;
  let unitMismatchCount = 0;

  for (const diff of obsResult.diffs) {
    if (diff.changeKind === 'added') {
      observationsAdded += 1;
    } else if (diff.changeKind === 'removed') {
      observationsRemoved += 1;
    } else if (diff.changeKind === 'modified') {
      observationsModified += 1;
    }
    if (diff.worsened) {
      observationsWorsened += 1;
    }
    if (diff.improved) {
      observationsImproved += 1;
    }
    if (diff.emergenceAlert) {
      emergenceAlerts += 1;
    }
    if (diff.unitMismatch && !diff.worsened) {
      unitMismatchCount += 1;
    }
  }

  let conditionsAdded = 0;
  let conditionsRemoved = 0;
  let conditionsModified = 0;
  let conditionsAdvanced = 0;
  let conditionsRegressed = 0;
  let conditionsImproved = 0;

  for (const diff of condResult.diffs) {
    if (diff.changeKind === 'added') {
      conditionsAdded += 1;
    } else if (diff.changeKind === 'removed') {
      conditionsRemoved += 1;
    } else if (diff.changeKind === 'modified') {
      conditionsModified += 1;
    }
    if (diff.progressDirection === 'advanced') {
      conditionsAdvanced += 1;
    }
    if (diff.worsened) {
      conditionsRegressed += 1;
    }
    if (diff.improved) {
      conditionsImproved += 1;
    }
  }

  const additions = elementsAdded + observationsAdded + conditionsAdded;
  const removals = elementsRemoved + observationsRemoved + conditionsRemoved;
  const modifications =
    elementsModified + observationsModified + conditionsModified;
  const totalChanges =
    additions + removals + modifications + (crsChanged ? 1 : 0);

  const worsenings =
    observationsWorsened +
    conditionsRegressed +
    elemResult.plumesExpanded +
    unitMismatchCount +
    (crsChanged ? 1 : 0);

  const improvements =
    observationsImproved + conditionsImproved + elemResult.plumesReduced;

  let criticalAlerts = 0;
  for (const alert of alerts) {
    if (alert.severity === 'critical') {
      criticalAlerts += 1;
    }
  }

  let verdict: DiffVerdict;
  if (totalChanges === 0) {
    verdict = 'identical';
  } else if (worsenings > 0 && improvements > 0) {
    verdict = 'mixed';
  } else if (worsenings > 0) {
    verdict = 'regressed';
  } else if (improvements > 0) {
    verdict = 'improved';
  } else {
    verdict = 'mixed';
  }

  const agentDiffSummary: TwinAgentDiffSummary = {
    verdict,
    totalChanges,
    additions,
    removals,
    modifications,
    worsenings,
    improvements,
    emergenceAlerts,
    criticalAlerts,
    crsChanged,
    elementsAdded,
    elementsRemoved,
    elementsModified,
    elementsDisplaced,
    elementsResized,
    maxDisplacementM,
    observationsAdded,
    observationsRemoved,
    observationsModified,
    observationsWorsened,
    observationsImproved,
    conditionsAdded,
    conditionsRemoved,
    conditionsModified,
    conditionsAdvanced,
    conditionsRegressed,
    headline: buildSummaryHeadline(
      verdict,
      totalChanges,
      additions,
      removals,
      worsenings,
      improvements,
      crsChanged,
    ),
  };

  return {
    baseProjectId: baseSnapshot.projectId,
    targetProjectId: targetSnapshot.projectId,
    baseUpdatedAtIso: baseSnapshot.updatedAtIso,
    targetUpdatedAtIso: targetSnapshot.updatedAtIso,
    baseCrsEpsg: baseSnapshot.crsEpsg,
    targetCrsEpsg: targetSnapshot.crsEpsg,
    crsChanged,
    crsAlert,
    alerts,
    elementDiffs: elemResult.diffs,
    observationDiffs: obsResult.diffs,
    conditionDiffs: condResult.diffs,
    agentDiffSummary,
  };
}
