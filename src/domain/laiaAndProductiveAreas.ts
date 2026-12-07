// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-030).

import type { TwinElement, TwinElementFamily } from '../contracts/types.ts';

export const LAIA_ENGINE_ID = 'ECBYTS-LAIA-030' as const;
export const LAIA_MATRIX_SCHEMA_VERSION = 'ecbt.laia-matrix/1.0.0' as const;
export const BOUNDARY_AUDIT_SCHEMA_VERSION = 'ecbt.site-boundary-audit/1.0.0' as const;
export const DEFAULT_LAIA_SIGNIFICANCE_THRESHOLD = 60;
export const GEOMETRY_EPSILON = 1e-9;

export const LAIA_CRITERIA_WEIGHTS = {
  severity: 3,
  frequencyOrProbability: 2,
  spatialScope: 2,
} as const;

const LAIA_TOTAL_CRITERIA_WEIGHT =
  LAIA_CRITERIA_WEIGHTS.severity +
  LAIA_CRITERIA_WEIGHTS.frequencyOrProbability +
  LAIA_CRITERIA_WEIGHTS.spatialScope;

export const LAIA_SITUATION_MULTIPLIERS: Readonly<Record<LaiaOperationalSituation, number>> = {
  normal: 1.0,
  abnormal: 1.15,
  emergency: 1.3,
};

export type LaiaRatingScale = 1 | 2 | 3 | 4 | 5;
export type LaiaOperationalSituation = 'normal' | 'abnormal' | 'emergency';
export type LaiaTemporalPerspective = 'past' | 'present' | 'future';
export type LaiaImpactNature = 'adverse' | 'beneficial';
export type LaiaEnvironmentalMedium =
  | 'soil'
  | 'groundwater'
  | 'surface_water'
  | 'air'
  | 'biodiversity'
  | 'noise_vibration'
  | 'waste'
  | 'natural_resources'
  | 'community';

export type LaiaSignificanceClass = 'significant' | 'moderate' | 'non_significant';

export type LaiaSignificanceReason =
  | 'SCORE_AND_LEGAL_REQUIREMENT'
  | 'LEGAL_REQUIREMENT_OVERRIDE'
  | 'WEIGHTED_SCORE_THRESHOLD'
  | 'MODERATE_SCORE_BAND'
  | 'BELOW_MODERATE_THRESHOLD';

export type LaiaControlGapCode =
  | 'MISSING_OPERATIONAL_CONTROL'
  | 'MISSING_EMERGENCY_RESPONSE_PLAN'
  | 'MISSING_LEGAL_COMPLIANCE_CONTROL'
  | 'MISSING_MONITORING_ROUTINE'
  | 'MISSING_RESPONSIBLE_OWNER';

export type LaiaControlGapSeverity = 'critical' | 'high' | 'medium';

export interface LaiaControlGap {
  readonly code: LaiaControlGapCode;
  readonly severity: LaiaControlGapSeverity;
  readonly messagePtBr: string;
  readonly agentMessage: string;
}

export interface LaiaAspectInput {
  readonly id: string;
  readonly productiveAreaId: string;
  readonly productiveAreaName?: string;
  readonly activity: string;
  readonly aspect: string;
  readonly impact: string;
  readonly environmentalMedium?: LaiaEnvironmentalMedium;
  readonly temporalPerspective?: LaiaTemporalPerspective;
  readonly impactNature?: LaiaImpactNature;
  readonly operationalSituation: LaiaOperationalSituation;
  readonly severity: LaiaRatingScale;
  readonly frequencyOrProbability: LaiaRatingScale;
  readonly spatialScope: LaiaRatingScale;
  readonly legalRequirementTriggered: boolean;
  readonly legalRequirementRefs?: readonly string[];
  readonly existingControls?: readonly string[];
  readonly hasEmergencyPlan?: boolean;
  readonly hasMonitoringRoutine?: boolean;
  readonly responsibleRole?: string;
  readonly interestedPartyConcern?: boolean;
}

export interface EvaluatedLaiaAspect {
  readonly priorityRank: number;
  readonly id: string;
  readonly productiveAreaId: string;
  readonly productiveAreaName: string;
  readonly activity: string;
  readonly aspect: string;
  readonly impact: string;
  readonly environmentalMedium?: LaiaEnvironmentalMedium;
  readonly temporalPerspective: LaiaTemporalPerspective;
  readonly impactNature: LaiaImpactNature;
  readonly operationalSituation: LaiaOperationalSituation;
  readonly severity: LaiaRatingScale;
  readonly frequencyOrProbability: LaiaRatingScale;
  readonly spatialScope: LaiaRatingScale;
  readonly rawWeightedSum: number;
  readonly baseScore100: number;
  readonly situationMultiplier: number;
  readonly weightedScore: number;
  readonly legalRequirementTriggered: boolean;
  readonly forcedSignificantByLegalRequirement: boolean;
  readonly significanceClass: LaiaSignificanceClass;
  readonly significanceReason: LaiaSignificanceReason;
  readonly legalRequirementRefs: readonly string[];
  readonly existingControls: readonly string[];
  readonly missingOperationalControls: readonly LaiaControlGap[];
  readonly missingControlCodes: readonly LaiaControlGapCode[];
  readonly hasOperationalControlGaps: boolean;
  readonly interestedPartyConcern: boolean;
}

export interface LaiaControlGapSummaryItem {
  readonly code: LaiaControlGapCode;
  readonly count: number;
  readonly highestSeverity: LaiaControlGapSeverity;
  readonly aspectIds: readonly string[];
}

export type LaiaHeatBand = 'critical' | 'high' | 'moderate' | 'low';

export interface ProductiveAreaLaiaHeatmapCell {
  readonly productiveAreaId: string;
  readonly productiveAreaName: string;
  readonly totalAspects: number;
  readonly significantCount: number;
  readonly moderateCount: number;
  readonly nonSignificantCount: number;
  readonly legalOverrideCount: number;
  readonly emergencyAspectCount: number;
  readonly missingControlGapCount: number;
  readonly uncontrolledSignificantCount: number;
  readonly averageWeightedScore: number;
  readonly maxWeightedScore: number;
  readonly heatIntensity0to100: number;
  readonly heatBand: LaiaHeatBand;
  readonly heatColorHex: '#dc2626' | '#ea580c' | '#d97706' | '#16a34a';
  readonly aspectIds: readonly string[];
}

export interface LaiaMatrixReport {
  readonly engineId: typeof LAIA_ENGINE_ID;
  readonly schemaVersion: typeof LAIA_MATRIX_SCHEMA_VERSION;
  readonly significanceThreshold: number;
  readonly moderateThreshold: number;
  readonly totalAspects: number;
  readonly significantCount: number;
  readonly moderateCount: number;
  readonly nonSignificantCount: number;
  readonly forcedByLegalCount: number;
  readonly aspectsWithControlGapsCount: number;
  readonly totalControlGapsCount: number;
  readonly evaluatedAspects: readonly EvaluatedLaiaAspect[];
  readonly prioritizedAspectIds: readonly string[];
  readonly missingControlsSummary: readonly LaiaControlGapSummaryItem[];
  readonly productiveAreaHeatmap: readonly ProductiveAreaLaiaHeatmapCell[];
  readonly hotspotAreaId: string | null;
  readonly complianceReady: boolean;
  readonly agentSummary: string;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export type PolygonInput = readonly Point2D[] | { readonly vertices: readonly Point2D[] };

export interface SiteBoundaryPolygon {
  readonly id: string;
  readonly name: string;
  readonly crsEpsg?: number;
  readonly vertices: readonly Point2D[];
  readonly legalParcelCode?: string;
}

export type ProductiveAreaCategory =
  | 'industrial_process'
  | 'chemical_storage'
  | 'waste_management'
  | 'effluent_treatment'
  | 'utilities_energy'
  | 'logistics_loading'
  | 'administrative_support'
  | 'environmental_buffer'
  | 'other';

export interface ProductiveAreaZone {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly category: ProductiveAreaCategory;
  readonly vertices: readonly Point2D[];
  readonly priorityOrder?: number;
  readonly hazardLevel?: 'low' | 'medium' | 'high' | 'critical';
}

export type PointInPolygonRelation = 'inside' | 'on_vertex' | 'on_edge' | 'outside';

export interface PointInPolygonOptions {
  readonly includeBoundary?: boolean;
  readonly epsilon?: number;
}

export interface PointInPolygonClassification {
  readonly inside: boolean;
  readonly relation: PointInPolygonRelation;
  readonly onBoundary: boolean;
  readonly vertexIndex: number | null;
  readonly edgeIndex: number | null;
  readonly nearestEdgeDistanceM: number;
  readonly signedDistanceM: number;
}

export type PolygonWindingOrder = 'ccw' | 'cw' | 'degenerate';

export interface PolygonBoundingBox2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly widthM: number;
  readonly heightM: number;
}

export interface PolygonAreaMetrics {
  readonly areaM2: number;
  readonly areaHectares: number;
  readonly signedAreaM2: number;
  readonly perimeterM: number;
  readonly windingOrder: PolygonWindingOrder;
  readonly vertexCount: number;
  readonly centroid: Point2D;
  readonly boundingBox: PolygonBoundingBox2D;
}

export interface BoundaryAuditElementInput extends TwinElement {
  readonly footprintVertices?: readonly Point2D[];
  readonly plumeRadiusM?: number;
}

export type ElementBoundaryStatus = 'inside_site' | 'on_site_boundary' | 'off_site_extravasation';

export type OffSiteBreachMode =
  | 'none'
  | 'center_outside'
  | 'footprint_crosses_boundary'
  | 'plume_radius_crosses_boundary'
  | 'center_and_footprint_outside';

export type OffSiteAlertCode =
  | 'OFF_SITE_PLUME_EXTRAVASATION'
  | 'OFF_SITE_EMISSION_EXCEEDANCE'
  | 'OFF_SITE_ELEMENT_BOUNDARY_BREACH';

export interface OffSiteBoundaryAlert {
  readonly alertCode: OffSiteAlertCode;
  readonly severity: 'critical';
  readonly immediateActionRequired: true;
  readonly elementId: string;
  readonly elementLabel: string;
  readonly elementFamily: TwinElementFamily;
  readonly breachMode: Exclude<OffSiteBreachMode, 'none'>;
  readonly maxOffSiteExcursionM: number;
  readonly productiveAreaId: string | null;
  readonly messagePtBr: string;
  readonly agentMessage: string;
}

export interface AuditedBoundaryElement {
  readonly elementId: string;
  readonly label: string;
  readonly family: TwinElementFamily;
  readonly partitionId: string;
  readonly position: Point2D;
  readonly centerRelation: PointInPolygonRelation;
  readonly boundaryStatus: ElementBoundaryStatus;
  readonly isOffSite: boolean;
  readonly breachMode: OffSiteBreachMode;
  readonly distanceToBoundaryM: number;
  readonly maxOffSiteExcursionM: number;
  readonly productiveAreaId: string | null;
  readonly productiveAreaCode: string | null;
  readonly productiveAreaName: string | null;
  readonly productiveAreaCategory: ProductiveAreaCategory | null;
  readonly matchedZoneIds: readonly string[];
  readonly overlappingZoneIds: readonly string[];
  readonly unassignedInsideSite: boolean;
}

export interface ProductiveZoneInventorySummary {
  readonly zoneId: string;
  readonly code: string;
  readonly name: string;
  readonly category: ProductiveAreaCategory;
  readonly areaM2: number;
  readonly areaHectares: number;
  readonly siteAreaSharePct: number;
  readonly exceedsSiteBoundary: boolean;
  readonly elementCount: number;
  readonly plumeCount: number;
  readonly offSiteElementCount: number;
  readonly elementIds: readonly string[];
}

export interface BoundaryAuditReport {
  readonly auditorId: typeof LAIA_ENGINE_ID;
  readonly schemaVersion: typeof BOUNDARY_AUDIT_SCHEMA_VERSION;
  readonly boundaryId: string;
  readonly boundaryName: string;
  readonly boundaryMetrics: PolygonAreaMetrics;
  readonly totalElements: number;
  readonly insideSiteCount: number;
  readonly onBoundaryCount: number;
  readonly offSiteCount: number;
  readonly offSitePlumeCount: number;
  readonly hasOffSiteExtravasation: boolean;
  readonly criticalAlerts: readonly OffSiteBoundaryAlert[];
  readonly auditedElements: readonly AuditedBoundaryElement[];
  readonly zoneSummaries: readonly ProductiveZoneInventorySummary[];
  readonly unassignedInsideElementIds: readonly string[];
  readonly offSiteElementIds: readonly string[];
  readonly agentSummary: string;
}

const HEAT_BAND_COLORS: Readonly<
  Record<LaiaHeatBand, '#dc2626' | '#ea580c' | '#d97706' | '#16a34a'>
> = {
  critical: '#dc2626',
  high: '#ea580c',
  moderate: '#d97706',
  low: '#16a34a',
};

const GAP_SEVERITY_RANK: Readonly<Record<LaiaControlGapSeverity, number>> = {
  critical: 3,
  high: 2,
  medium: 1,
};

const SIGNIFICANCE_CLASS_RANK: Readonly<Record<LaiaSignificanceClass, number>> = {
  significant: 3,
  moderate: 2,
  non_significant: 1,
};

const ALERT_CODE_PRIORITY: Readonly<Record<OffSiteAlertCode, number>> = {
  OFF_SITE_PLUME_EXTRAVASATION: 3,
  OFF_SITE_EMISSION_EXCEEDANCE: 2,
  OFF_SITE_ELEMENT_BOUNDARY_BREACH: 1,
};

function roundTo(value: number, decimals: number): number {
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeStringList(items: readonly string[] | undefined): readonly string[] {
  if (items === undefined || items.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      normalized.push(trimmed);
    }
  }
  return normalized;
}

function assertRatingScale(fieldName: string, value: number, aspectId: string): void {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_RATING_SCALE] Aspect "${aspectId}" field "${fieldName}" must be an integer in 1..5, received ${String(value)}.`,
    );
  }
}

function assertOperationalSituation(
  value: string,
  aspectId: string,
): asserts value is LaiaOperationalSituation {
  if (value !== 'normal' && value !== 'abnormal' && value !== 'emergency') {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_OPERATIONAL_SITUATION] Aspect "${aspectId}" operationalSituation must be 'normal' | 'abnormal' | 'emergency', received "${value}".`,
    );
  }
}

function assertValidLaiaAspectInput(aspect: LaiaAspectInput): void {
  const id = aspect.id.trim();
  if (id.length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ASPECT_INPUT] Aspect id must be a non-empty string.`,
    );
  }
  if (aspect.productiveAreaId.trim().length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ASPECT_INPUT] Aspect "${id}" productiveAreaId must be a non-empty string.`,
    );
  }
  if (aspect.activity.trim().length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ASPECT_INPUT] Aspect "${id}" activity must be a non-empty string.`,
    );
  }
  if (aspect.aspect.trim().length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ASPECT_INPUT] Aspect "${id}" aspect description must be a non-empty string.`,
    );
  }
  if (aspect.impact.trim().length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ASPECT_INPUT] Aspect "${id}" impact description must be a non-empty string.`,
    );
  }
  assertOperationalSituation(aspect.operationalSituation, id);
  assertRatingScale('severity', aspect.severity, id);
  assertRatingScale('frequencyOrProbability', aspect.frequencyOrProbability, id);
  assertRatingScale('spatialScope', aspect.spatialScope, id);
}

function detectMissingOperationalControls(
  aspect: LaiaAspectInput,
  significanceClass: LaiaSignificanceClass,
  existingControls: readonly string[],
  legalRequirementRefs: readonly string[],
): readonly LaiaControlGap[] {
  const gaps: LaiaControlGap[] = [];
  const hasAnyControl = existingControls.length > 0;
  const isEmergencyOrAbnormal =
    aspect.operationalSituation === 'emergency' || aspect.operationalSituation === 'abnormal';

  if (significanceClass === 'significant') {
    if (!hasAnyControl) {
      gaps.push({
        code: 'MISSING_OPERATIONAL_CONTROL',
        severity: 'critical',
        messagePtBr: `Aspecto significativo "${aspect.id}" sem controle operacional documentado (ISO 14001 item 8.1).`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_OPERATIONAL_CONTROL] Significant aspect "${aspect.id}" has zero documented operational controls (ISO 14001 clause 8.1).`,
      });
    }

    if (isEmergencyOrAbnormal && aspect.hasEmergencyPlan !== true) {
      gaps.push({
        code: 'MISSING_EMERGENCY_RESPONSE_PLAN',
        severity: 'critical',
        messagePtBr: `Aspecto significativo em situação "${aspect.operationalSituation}" ("${aspect.id}") sem plano de preparação e resposta a emergências (ISO 14001 item 8.2).`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_EMERGENCY_RESPONSE_PLAN] Significant ${aspect.operationalSituation} aspect "${aspect.id}" lacks an emergency preparedness and response plan (ISO 14001 clause 8.2).`,
      });
    }

    if (aspect.legalRequirementTriggered && (!hasAnyControl || legalRequirementRefs.length === 0)) {
      gaps.push({
        code: 'MISSING_LEGAL_COMPLIANCE_CONTROL',
        severity: 'high',
        messagePtBr: `Aspecto com requisito legal aplicável ("${aspect.id}") requer referência normativa explícita e controle operacional de atendimento (ISO 14001 itens 6.1.3 e 9.1.2).`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_LEGAL_COMPLIANCE_CONTROL] Legally triggered aspect "${aspect.id}" requires explicit compliance obligation references and operational control (ISO 14001 clauses 6.1.3 & 9.1.2).`,
      });
    }

    if (
      aspect.hasMonitoringRoutine === false ||
      (aspect.hasMonitoringRoutine === undefined && !hasAnyControl)
    ) {
      gaps.push({
        code: 'MISSING_MONITORING_ROUTINE',
        severity: 'high',
        messagePtBr: `Aspecto significativo "${aspect.id}" sem rotina de monitoramento e medição definida (ISO 14001 item 9.1.1).`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_MONITORING_ROUTINE] Significant aspect "${aspect.id}" has no defined monitoring and measurement routine (ISO 14001 clause 9.1.1).`,
      });
    }

    if (aspect.responsibleRole === undefined || aspect.responsibleRole.trim().length === 0) {
      gaps.push({
        code: 'MISSING_RESPONSIBLE_OWNER',
        severity: 'medium',
        messagePtBr: `Aspecto significativo "${aspect.id}" sem responsável operacional atribuído (ISO 14001 item 5.3).`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_RESPONSIBLE_OWNER] Significant aspect "${aspect.id}" has no assigned operational owner (ISO 14001 clause 5.3).`,
      });
    }
  } else if (significanceClass === 'moderate') {
    if (!hasAnyControl) {
      gaps.push({
        code: 'MISSING_OPERATIONAL_CONTROL',
        severity: 'medium',
        messagePtBr: `Aspecto moderado "${aspect.id}" sem controle preventivo básico registrado.`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_OPERATIONAL_CONTROL] Moderate aspect "${aspect.id}" has no basic preventive control registered.`,
      });
    }
    if (aspect.operationalSituation === 'emergency' && aspect.hasEmergencyPlan !== true) {
      gaps.push({
        code: 'MISSING_EMERGENCY_RESPONSE_PLAN',
        severity: 'high',
        messagePtBr: `Aspecto de emergência "${aspect.id}" (faixa moderada) sem procedimento de resposta a emergência.`,
        agentMessage: `[${LAIA_ENGINE_ID}][MISSING_EMERGENCY_RESPONSE_PLAN] Emergency aspect "${aspect.id}" (moderate band) lacks an emergency response procedure.`,
      });
    }
  } else if (aspect.operationalSituation === 'emergency' && aspect.hasEmergencyPlan === false) {
    gaps.push({
      code: 'MISSING_EMERGENCY_RESPONSE_PLAN',
      severity: 'medium',
      messagePtBr: `Cenário de emergência "${aspect.id}" marcado explicitamente sem plano de emergência.`,
      agentMessage: `[${LAIA_ENGINE_ID}][MISSING_EMERGENCY_RESPONSE_PLAN] Emergency scenario "${aspect.id}" is explicitly flagged without an emergency plan.`,
    });
  }

  return gaps;
}

function resolveHeatBand(
  heatIntensity0to100: number,
  significantCount: number,
  moderateCount: number,
  uncontrolledSignificantCount: number,
): LaiaHeatBand {
  if (heatIntensity0to100 >= 75 || uncontrolledSignificantCount > 0) {
    return 'critical';
  }
  if (heatIntensity0to100 >= 60 || significantCount > 0) {
    return 'high';
  }
  if (heatIntensity0to100 >= 36 || moderateCount > 0) {
    return 'moderate';
  }
  return 'low';
}

/**
 * ISO 14001 LAIA (Levantamento de Aspectos e Impactos Ambientais) significance engine.
 * Evaluates weighted severity, frequency/probability, spatial scope, operational situation,
 * and enforces mandatory automatic significance whenever `legalRequirementTriggered` is true.
 */
export function evaluateLaiaMatrix(
  aspects: readonly LaiaAspectInput[],
  significanceThreshold: number = DEFAULT_LAIA_SIGNIFICANCE_THRESHOLD,
): LaiaMatrixReport {
  if (
    !Number.isFinite(significanceThreshold) ||
    significanceThreshold <= 0 ||
    significanceThreshold > 100
  ) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_SIGNIFICANCE_THRESHOLD] significanceThreshold must be a finite number in (0, 100], received ${String(significanceThreshold)}.`,
    );
  }

  const normalizedThreshold = roundTo(significanceThreshold, 2);
  const moderateThreshold = roundTo(normalizedThreshold * 0.6, 2);

  if (aspects.length === 0) {
    return {
      engineId: LAIA_ENGINE_ID,
      schemaVersion: LAIA_MATRIX_SCHEMA_VERSION,
      significanceThreshold: normalizedThreshold,
      moderateThreshold,
      totalAspects: 0,
      significantCount: 0,
      moderateCount: 0,
      nonSignificantCount: 0,
      forcedByLegalCount: 0,
      aspectsWithControlGapsCount: 0,
      totalControlGapsCount: 0,
      evaluatedAspects: [],
      prioritizedAspectIds: [],
      missingControlsSummary: [],
      productiveAreaHeatmap: [],
      hotspotAreaId: null,
      complianceReady: true,
      agentSummary: `[${LAIA_ENGINE_ID}][EMPTY_MATRIX] 0 environmental aspects evaluated (threshold=${normalizedThreshold}).`,
    };
  }

  const seenAspectIds = new Set<string>();
  const provisionalEvaluated: Omit<EvaluatedLaiaAspect, 'priorityRank'>[] = [];

  for (const aspect of aspects) {
    assertValidLaiaAspectInput(aspect);
    const trimmedId = aspect.id.trim();
    if (seenAspectIds.has(trimmedId)) {
      throw new RangeError(
        `[${LAIA_ENGINE_ID}][DUPLICATE_ASPECT_ID] Duplicate LAIA aspect id "${trimmedId}".`,
      );
    }
    seenAspectIds.add(trimmedId);

    const areaId = aspect.productiveAreaId.trim();
    const areaName =
      aspect.productiveAreaName !== undefined && aspect.productiveAreaName.trim().length > 0
        ? aspect.productiveAreaName.trim()
        : areaId;

    const rawWeightedSum =
      aspect.severity * LAIA_CRITERIA_WEIGHTS.severity +
      aspect.frequencyOrProbability * LAIA_CRITERIA_WEIGHTS.frequencyOrProbability +
      aspect.spatialScope * LAIA_CRITERIA_WEIGHTS.spatialScope;

    const maxWeightedSum = 5 * LAIA_TOTAL_CRITERIA_WEIGHT;
    const rawBaseScore100 = (rawWeightedSum / maxWeightedSum) * 100;
    const baseScore100 = roundTo(rawBaseScore100, 2);
    const situationMultiplier = LAIA_SITUATION_MULTIPLIERS[aspect.operationalSituation];
    const weightedScore = roundTo(Math.min(100, rawBaseScore100 * situationMultiplier), 2);

    const scoreMeetsThreshold = weightedScore >= normalizedThreshold;
    const forcedSignificantByLegalRequirement =
      aspect.legalRequirementTriggered && !scoreMeetsThreshold;

    let significanceClass: LaiaSignificanceClass;
    let significanceReason: LaiaSignificanceReason;

    if (aspect.legalRequirementTriggered && scoreMeetsThreshold) {
      significanceClass = 'significant';
      significanceReason = 'SCORE_AND_LEGAL_REQUIREMENT';
    } else if (aspect.legalRequirementTriggered) {
      significanceClass = 'significant';
      significanceReason = 'LEGAL_REQUIREMENT_OVERRIDE';
    } else if (scoreMeetsThreshold) {
      significanceClass = 'significant';
      significanceReason = 'WEIGHTED_SCORE_THRESHOLD';
    } else if (weightedScore >= moderateThreshold) {
      significanceClass = 'moderate';
      significanceReason = 'MODERATE_SCORE_BAND';
    } else {
      significanceClass = 'non_significant';
      significanceReason = 'BELOW_MODERATE_THRESHOLD';
    }

    const existingControls = normalizeStringList(aspect.existingControls);
    const legalRequirementRefs = normalizeStringList(aspect.legalRequirementRefs);
    const missingOperationalControls = detectMissingOperationalControls(
      aspect,
      significanceClass,
      existingControls,
      legalRequirementRefs,
    );
    const missingControlCodes = missingOperationalControls.map((gap) => gap.code);

    provisionalEvaluated.push({
      id: trimmedId,
      productiveAreaId: areaId,
      productiveAreaName: areaName,
      activity: aspect.activity.trim(),
      aspect: aspect.aspect.trim(),
      impact: aspect.impact.trim(),
      ...(aspect.environmentalMedium !== undefined
        ? { environmentalMedium: aspect.environmentalMedium }
        : {}),
      temporalPerspective: aspect.temporalPerspective ?? 'present',
      impactNature: aspect.impactNature ?? 'adverse',
      operationalSituation: aspect.operationalSituation,
      severity: aspect.severity,
      frequencyOrProbability: aspect.frequencyOrProbability,
      spatialScope: aspect.spatialScope,
      rawWeightedSum,
      baseScore100,
      situationMultiplier,
      weightedScore,
      legalRequirementTriggered: aspect.legalRequirementTriggered,
      forcedSignificantByLegalRequirement,
      significanceClass,
      significanceReason,
      legalRequirementRefs,
      existingControls,
      missingOperationalControls,
      missingControlCodes,
      hasOperationalControlGaps: missingOperationalControls.length > 0,
      interestedPartyConcern: aspect.interestedPartyConcern ?? false,
    });
  }

  provisionalEvaluated.sort((a, b) => {
    const classDiff =
      SIGNIFICANCE_CLASS_RANK[b.significanceClass] - SIGNIFICANCE_CLASS_RANK[a.significanceClass];
    if (classDiff !== 0) {
      return classDiff;
    }
    const aHasCritical = a.missingOperationalControls.some((g) => g.severity === 'critical');
    const bHasCritical = b.missingOperationalControls.some((g) => g.severity === 'critical');
    if (aHasCritical !== bHasCritical) {
      return aHasCritical ? -1 : 1;
    }
    if (b.weightedScore !== a.weightedScore) {
      return b.weightedScore - a.weightedScore;
    }
    if (a.legalRequirementTriggered !== b.legalRequirementTriggered) {
      return a.legalRequirementTriggered ? -1 : 1;
    }
    if (b.severity !== a.severity) {
      return b.severity - a.severity;
    }
    return a.id.localeCompare(b.id);
  });

  const evaluatedAspects: EvaluatedLaiaAspect[] = provisionalEvaluated.map((item, index) => ({
    priorityRank: index + 1,
    ...item,
  }));

  let significantCount = 0;
  let moderateCount = 0;
  let nonSignificantCount = 0;
  let forcedByLegalCount = 0;
  let aspectsWithControlGapsCount = 0;
  let totalControlGapsCount = 0;
  let hasBlockingComplianceGap = false;

  const gapSummaryMap = new Map<
    LaiaControlGapCode,
    { highestSeverity: LaiaControlGapSeverity; aspectIds: string[] }
  >();
  const areaBuckets = new Map<
    string,
    { name: string; aspects: EvaluatedLaiaAspect[] }
  >();

  for (const evaluated of evaluatedAspects) {
    if (evaluated.significanceClass === 'significant') {
      significantCount += 1;
      if (
        evaluated.missingOperationalControls.some(
          (g) => g.severity === 'critical' || g.severity === 'high',
        )
      ) {
        hasBlockingComplianceGap = true;
      }
    } else if (evaluated.significanceClass === 'moderate') {
      moderateCount += 1;
    } else {
      nonSignificantCount += 1;
    }

    if (evaluated.forcedSignificantByLegalRequirement) {
      forcedByLegalCount += 1;
    }

    if (evaluated.hasOperationalControlGaps) {
      aspectsWithControlGapsCount += 1;
      totalControlGapsCount += evaluated.missingOperationalControls.length;
      for (const gap of evaluated.missingOperationalControls) {
        const existing = gapSummaryMap.get(gap.code);
        if (existing === undefined) {
          gapSummaryMap.set(gap.code, {
            highestSeverity: gap.severity,
            aspectIds: [evaluated.id],
          });
        } else {
          if (GAP_SEVERITY_RANK[gap.severity] > GAP_SEVERITY_RANK[existing.highestSeverity]) {
            existing.highestSeverity = gap.severity;
          }
          existing.aspectIds.push(evaluated.id);
        }
      }
    }

    const bucket = areaBuckets.get(evaluated.productiveAreaId);
    if (bucket === undefined) {
      areaBuckets.set(evaluated.productiveAreaId, {
        name: evaluated.productiveAreaName,
        aspects: [evaluated],
      });
    } else {
      if (
        bucket.name === evaluated.productiveAreaId &&
        evaluated.productiveAreaName !== evaluated.productiveAreaId
      ) {
        bucket.name = evaluated.productiveAreaName;
      }
      bucket.aspects.push(evaluated);
    }
  }

  const missingControlsSummary: LaiaControlGapSummaryItem[] = Array.from(
    gapSummaryMap.entries(),
  )
    .map(([code, entry]) => ({
      code,
      count: entry.aspectIds.length,
      highestSeverity: entry.highestSeverity,
      aspectIds: entry.aspectIds,
    }))
    .sort((a, b) => {
      const sevDiff =
        GAP_SEVERITY_RANK[b.highestSeverity] - GAP_SEVERITY_RANK[a.highestSeverity];
      if (sevDiff !== 0) {
        return sevDiff;
      }
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.code.localeCompare(b.code);
    });

  const productiveAreaHeatmap: ProductiveAreaLaiaHeatmapCell[] = Array.from(
    areaBuckets.entries(),
  )
    .map(([productiveAreaId, bucket]) => {
      let areaSignificant = 0;
      let areaModerate = 0;
      let areaNonSignificant = 0;
      let areaLegalOverride = 0;
      let areaEmergency = 0;
      let areaGapCount = 0;
      let areaUncontrolledSignificant = 0;
      let scoreSum = 0;
      let maxScore = 0;

      for (const item of bucket.aspects) {
        scoreSum += item.weightedScore;
        if (item.weightedScore > maxScore) {
          maxScore = item.weightedScore;
        }
        if (item.significanceClass === 'significant') {
          areaSignificant += 1;
          if (
            item.missingOperationalControls.some(
              (g) => g.severity === 'critical' || g.severity === 'high',
            )
          ) {
            areaUncontrolledSignificant += 1;
          }
        } else if (item.significanceClass === 'moderate') {
          areaModerate += 1;
        } else {
          areaNonSignificant += 1;
        }
        if (item.forcedSignificantByLegalRequirement) {
          areaLegalOverride += 1;
        }
        if (item.operationalSituation === 'emergency') {
          areaEmergency += 1;
        }
        areaGapCount += item.missingOperationalControls.length;
      }

      const total = bucket.aspects.length;
      const averageWeightedScore = roundTo(scoreSum / total, 2);
      const maxWeightedScore = roundTo(maxScore, 2);
      const significantRatioPct = (areaSignificant / total) * 100;
      const uncontrolledPenalty = Math.min(20, areaUncontrolledSignificant * 10);
      const rawHeat =
        0.5 * maxWeightedScore +
        0.3 * averageWeightedScore +
        0.2 * significantRatioPct +
        uncontrolledPenalty;
      const heatIntensity0to100 = roundTo(Math.min(100, rawHeat), 2);
      const heatBand = resolveHeatBand(
        heatIntensity0to100,
        areaSignificant,
        areaModerate,
        areaUncontrolledSignificant,
      );

      return {
        productiveAreaId,
        productiveAreaName: bucket.name,
        totalAspects: total,
        significantCount: areaSignificant,
        moderateCount: areaModerate,
        nonSignificantCount: areaNonSignificant,
        legalOverrideCount: areaLegalOverride,
        emergencyAspectCount: areaEmergency,
        missingControlGapCount: areaGapCount,
        uncontrolledSignificantCount: areaUncontrolledSignificant,
        averageWeightedScore,
        maxWeightedScore,
        heatIntensity0to100,
        heatBand,
        heatColorHex: HEAT_BAND_COLORS[heatBand],
        aspectIds: bucket.aspects.map((a) => a.id),
      };
    })
    .sort((a, b) => {
      if (b.heatIntensity0to100 !== a.heatIntensity0to100) {
        return b.heatIntensity0to100 - a.heatIntensity0to100;
      }
      if (b.significantCount !== a.significantCount) {
        return b.significantCount - a.significantCount;
      }
      if (b.uncontrolledSignificantCount !== a.uncontrolledSignificantCount) {
        return b.uncontrolledSignificantCount - a.uncontrolledSignificantCount;
      }
      return a.productiveAreaId.localeCompare(b.productiveAreaId);
    });

  const topCell = productiveAreaHeatmap[0];
  const hotspotAreaId = topCell !== undefined ? topCell.productiveAreaId : null;
  const complianceReady = !hasBlockingComplianceGap;

  const agentSummary =
    `[${LAIA_ENGINE_ID}][${complianceReady ? 'COMPLIANCE_READY' : 'CONTROL_GAPS_DETECTED'}] ` +
    `Evaluated ${evaluatedAspects.length} aspects (threshold=${normalizedThreshold}): ` +
    `significant=${significantCount} (legalOverride=${forcedByLegalCount}), ` +
    `moderate=${moderateCount}, non_significant=${nonSignificantCount}, ` +
    `controlGaps=${totalControlGapsCount}, hotspotArea=${hotspotAreaId ?? 'none'}.`;

  return {
    engineId: LAIA_ENGINE_ID,
    schemaVersion: LAIA_MATRIX_SCHEMA_VERSION,
    significanceThreshold: normalizedThreshold,
    moderateThreshold,
    totalAspects: evaluatedAspects.length,
    significantCount,
    moderateCount,
    nonSignificantCount,
    forcedByLegalCount,
    aspectsWithControlGapsCount,
    totalControlGapsCount,
    evaluatedAspects,
    prioritizedAspectIds: evaluatedAspects.map((item) => item.id),
    missingControlsSummary,
    productiveAreaHeatmap,
    hotspotAreaId,
    complianceReady,
    agentSummary,
  };
}

// ============================================================================
// PART 2: 2D Site Boundary Polygon Geometry & Productive Area Spatial Audit
// ============================================================================

function extractPolygonVertices(polygon: PolygonInput): readonly Point2D[] {
  if ('vertices' in polygon) {
    return polygon.vertices;
  }
  return polygon;
}

function assertFinitePoint2D(point: Point2D, label: string): void {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_POINT_2D] ${label} coordinates must be finite numbers, received (${String(point.x)}, ${String(point.y)}).`,
    );
  }
}

function pointsCoincide(a: Point2D, b: Point2D, epsilon: number): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy <= epsilon * epsilon;
}

function normalizePolygonRing(
  polygon: PolygonInput,
  epsilon: number = GEOMETRY_EPSILON,
): readonly Point2D[] {
  const rawVertices = extractPolygonVertices(polygon);
  if (rawVertices.length < 3) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][DEGENERATE_POLYGON] Polygon requires at least 3 vertices, received ${rawVertices.length}.`,
    );
  }

  const cleaned: Point2D[] = [];
  for (let i = 0; i < rawVertices.length; i += 1) {
    const vertex = rawVertices[i];
    if (vertex === undefined) {
      continue;
    }
    assertFinitePoint2D(vertex, `Polygon vertex[${i}]`);
    const previous = cleaned[cleaned.length - 1];
    if (previous === undefined || !pointsCoincide(previous, vertex, epsilon)) {
      cleaned.push({ x: vertex.x, y: vertex.y });
    }
  }

  const first = cleaned[0];
  const last = cleaned[cleaned.length - 1];
  if (
    cleaned.length >= 2 &&
    first !== undefined &&
    last !== undefined &&
    pointsCoincide(first, last, epsilon)
  ) {
    cleaned.pop();
  }

  if (cleaned.length < 3) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][DEGENERATE_POLYGON] Polygon requires at least 3 distinct vertices after ring normalization, received ${cleaned.length}.`,
    );
  }

  return cleaned;
}

function pointToSegmentDistance2D(point: Point2D, a: Point2D, b: Point2D): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y);
  }
  const t = clamp(((point.x - a.x) * abx + (point.y - a.y) * aby) / lenSq, 0, 1);
  const projX = a.x + t * abx;
  const projY = a.y + t * aby;
  return Math.hypot(point.x - projX, point.y - projY);
}

function classifyPointAgainstRing(
  point: Point2D,
  ring: readonly Point2D[],
  epsilon: number,
): PointInPolygonClassification {
  const epsSq = epsilon * epsilon;

  for (let i = 0; i < ring.length; i += 1) {
    const vertex = ring[i];
    if (vertex === undefined) {
      continue;
    }
    const dx = point.x - vertex.x;
    const dy = point.y - vertex.y;
    if (dx * dx + dy * dy <= epsSq) {
      return {
        inside: true,
        relation: 'on_vertex',
        onBoundary: true,
        vertexIndex: i,
        edgeIndex: null,
        nearestEdgeDistanceM: 0,
        signedDistanceM: 0,
      };
    }
  }

  let minEdgeDistance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < ring.length; i += 1) {
    const vi = ring[i];
    const vj = ring[(i + 1) % ring.length];
    if (vi === undefined || vj === undefined) {
      continue;
    }
    const dist = pointToSegmentDistance2D(point, vi, vj);
    if (dist <= epsilon) {
      return {
        inside: true,
        relation: 'on_edge',
        onBoundary: true,
        vertexIndex: null,
        edgeIndex: i,
        nearestEdgeDistanceM: 0,
        signedDistanceM: 0,
      };
    }
    if (dist < minEdgeDistance) {
      minEdgeDistance = dist;
    }
  }

  // Deterministic horizontal ray-casting (+x) with half-open y-interval to avoid vertex double-counting.
  let inside = false;
  for (let i = 0; i < ring.length; i += 1) {
    const vi = ring[i];
    const vj = ring[(i + 1) % ring.length];
    if (vi === undefined || vj === undefined) {
      continue;
    }
    const yiAbove = vi.y > point.y;
    const yjAbove = vj.y > point.y;
    if (yiAbove !== yjAbove) {
      const deltaIntersectX = ((point.y - vi.y) * (vj.x - vi.x)) / (vj.y - vi.y);
      if (point.x - vi.x < deltaIntersectX) {
        inside = !inside;
      }
    }
  }

  const roundedDistance = roundTo(minEdgeDistance, 6);
  return {
    inside,
    relation: inside ? 'inside' : 'outside',
    onBoundary: false,
    vertexIndex: null,
    edgeIndex: null,
    nearestEdgeDistanceM: roundedDistance,
    signedDistanceM: inside ? roundedDistance : -roundedDistance,
  };
}

/**
 * Classifies a 2D point against a simple polygon using exact vertex/edge Euclidean checks
 * followed by deterministic Jordan ray-casting.
 */
export function classifyPointAgainstPolygon2D(
  point: Point2D,
  polygon: PolygonInput,
  epsilon: number = GEOMETRY_EPSILON,
): PointInPolygonClassification {
  assertFinitePoint2D(point, 'Query point');
  if (!Number.isFinite(epsilon) || epsilon < 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_EPSILON] epsilon must be a finite number >= 0, received ${String(epsilon)}.`,
    );
  }
  const ring = normalizePolygonRing(polygon, epsilon);
  return classifyPointAgainstRing(point, ring, epsilon);
}

/**
 * Deterministic 2D point-in-polygon predicate combining exact vertex/edge boundary detection
 * with horizontal ray-casting. By default (`includeBoundary = true`), points lying on a
 * vertex or edge are considered inside the closed site/zone boundary.
 */
export function isPointInsidePolygon2D(
  point: Point2D,
  polygon: PolygonInput,
  options?: PointInPolygonOptions,
): boolean {
  const includeBoundary = options?.includeBoundary ?? true;
  const epsilon = options?.epsilon ?? GEOMETRY_EPSILON;
  const classification = classifyPointAgainstPolygon2D(point, polygon, epsilon);
  if (classification.onBoundary) {
    return includeBoundary;
  }
  return classification.inside;
}

function computeRingAreaMetrics(ring: readonly Point2D[]): PolygonAreaMetrics {
  const origin = ring[0];
  if (origin === undefined) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][DEGENERATE_POLYGON] Cannot compute area for an empty ring.`,
    );
  }

  // Shift coordinates relative to ring[0] so the Shoelace formula avoids catastrophic cancellation in UTM coordinates.
  let doubleSignedArea = 0;
  let centroidShiftX = 0;
  let centroidShiftY = 0;
  let perimeter = 0;
  let minX = origin.x;
  let maxX = origin.x;
  let minY = origin.y;
  let maxY = origin.y;
  let sumX = 0;
  let sumY = 0;

  for (let i = 0; i < ring.length; i += 1) {
    const vi = ring[i];
    const vj = ring[(i + 1) % ring.length];
    if (vi === undefined || vj === undefined) {
      continue;
    }

    if (vi.x < minX) minX = vi.x;
    if (vi.x > maxX) maxX = vi.x;
    if (vi.y < minY) minY = vi.y;
    if (vi.y > maxY) maxY = vi.y;
    sumX += vi.x;
    sumY += vi.y;

    const dx1 = vi.x - origin.x;
    const dy1 = vi.y - origin.y;
    const dx2 = vj.x - origin.x;
    const dy2 = vj.y - origin.y;

    const cross = dx1 * dy2 - dx2 * dy1;
    doubleSignedArea += cross;
    centroidShiftX += (dx1 + dx2) * cross;
    centroidShiftY += (dy1 + dy2) * cross;
    perimeter += Math.hypot(vj.x - vi.x, vj.y - vi.y);
  }

  const signedAreaRaw = doubleSignedArea / 2;
  const absAreaRaw = Math.abs(signedAreaRaw);

  let windingOrder: PolygonWindingOrder;
  let centroidX: number;
  let centroidY: number;

  if (absAreaRaw <= GEOMETRY_EPSILON) {
    windingOrder = 'degenerate';
    centroidX = sumX / ring.length;
    centroidY = sumY / ring.length;
  } else {
    windingOrder = signedAreaRaw > 0 ? 'ccw' : 'cw';
    centroidX = origin.x + centroidShiftX / (6 * signedAreaRaw);
    centroidY = origin.y + centroidShiftY / (6 * signedAreaRaw);
  }

  const areaM2 = roundTo(absAreaRaw, 6);
  const areaHectares = roundTo(absAreaRaw / 10_000, 8);

  return {
    areaM2,
    areaHectares,
    signedAreaM2: roundTo(signedAreaRaw, 6),
    perimeterM: roundTo(perimeter, 6),
    windingOrder,
    vertexCount: ring.length,
    centroid: {
      x: roundTo(centroidX, 6),
      y: roundTo(centroidY, 6),
    },
    boundingBox: {
      minX: roundTo(minX, 6),
      maxX: roundTo(maxX, 6),
      minY: roundTo(minY, 6),
      maxY: roundTo(maxY, 6),
      widthM: roundTo(maxX - minX, 6),
      heightM: roundTo(maxY - minY, 6),
    },
  };
}

/**
 * Computes exact polygon area in square meters (m²) and hectares (ha), plus signed area,
 * perimeter, winding order, centroid, and bounding box via the coordinate-shifted Shoelace formula.
 */
export function computePolygonAreaM2(polygon: PolygonInput): PolygonAreaMetrics {
  const ring = normalizePolygonRing(polygon, GEOMETRY_EPSILON);
  return computeRingAreaMetrics(ring);
}

function computeSegmentIntersectionParamsOnAB(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D,
  epsilon: number,
): readonly number[] {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const denom = rx * sy - ry * sx;
  const scale = Math.max(Math.hypot(rx, ry), Math.hypot(sx, sy), 1);

  if (Math.abs(denom) > epsilon * scale) {
    const qpx = c.x - a.x;
    const qpy = c.y - a.y;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * ry - qpy * rx) / denom;
    if (t >= -epsilon && t <= 1 + epsilon && u >= -epsilon && u <= 1 + epsilon) {
      return [clamp(t, 0, 1)];
    }
    return [];
  }

  // Parallel or collinear segments: collect projection parameters of C and D if they touch AB.
  const lenSqAB = rx * rx + ry * ry;
  if (lenSqAB === 0) {
    return [];
  }

  const params: number[] = [];
  if (pointToSegmentDistance2D(c, a, b) <= epsilon) {
    params.push(clamp(((c.x - a.x) * rx + (c.y - a.y) * ry) / lenSqAB, 0, 1));
  }
  if (pointToSegmentDistance2D(d, a, b) <= epsilon) {
    params.push(clamp(((d.x - a.x) * rx + (d.y - a.y) * ry) / lenSqAB, 0, 1));
  }
  return params;
}

function checkSegmentExcursionAgainstRing(
  a: Point2D,
  b: Point2D,
  boundaryRing: readonly Point2D[],
  epsilon: number,
): { exceeds: boolean; maxExcursionM: number } {
  const splitParams: number[] = [0, 1];

  for (let i = 0; i < boundaryRing.length; i += 1) {
    const vi = boundaryRing[i];
    const vj = boundaryRing[(i + 1) % boundaryRing.length];
    if (vi === undefined || vj === undefined) {
      continue;
    }
    const hits = computeSegmentIntersectionParamsOnAB(a, b, vi, vj, epsilon);
    for (const t of hits) {
      splitParams.push(t);
    }
  }

  splitParams.sort((p, q) => p - q);

  let exceeds = false;
  let maxExcursionM = 0;

  for (let i = 0; i < splitParams.length - 1; i += 1) {
    const t0 = splitParams[i];
    const t1 = splitParams[i + 1];
    if (t0 === undefined || t1 === undefined || t1 - t0 <= epsilon) {
      continue;
    }
    const tm = (t0 + t1) / 2;
    const mid: Point2D = {
      x: a.x + tm * (b.x - a.x),
      y: a.y + tm * (b.y - a.y),
    };
    const cls = classifyPointAgainstRing(mid, boundaryRing, epsilon);
    if (!cls.inside) {
      exceeds = true;
      if (cls.nearestEdgeDistanceM > maxExcursionM) {
        maxExcursionM = cls.nearestEdgeDistanceM;
      }
    }
  }

  return { exceeds, maxExcursionM };
}

function checkRingExceedsBoundary(
  subjectRing: readonly Point2D[],
  boundaryRing: readonly Point2D[],
  epsilon: number,
): { exceeds: boolean; maxExcursionM: number } {
  let exceeds = false;
  let maxExcursionM = 0;

  for (const vertex of subjectRing) {
    const cls = classifyPointAgainstRing(vertex, boundaryRing, epsilon);
    if (!cls.inside) {
      exceeds = true;
      if (cls.nearestEdgeDistanceM > maxExcursionM) {
        maxExcursionM = cls.nearestEdgeDistanceM;
      }
    }
  }

  for (let i = 0; i < subjectRing.length; i += 1) {
    const a = subjectRing[i];
    const b = subjectRing[(i + 1) % subjectRing.length];
    if (a === undefined || b === undefined) {
      continue;
    }
    const edgeCheck = checkSegmentExcursionAgainstRing(a, b, boundaryRing, epsilon);
    if (edgeCheck.exceeds) {
      exceeds = true;
      if (edgeCheck.maxExcursionM > maxExcursionM) {
        maxExcursionM = edgeCheck.maxExcursionM;
      }
    }
  }

  return { exceeds, maxExcursionM };
}

function doSegmentsIntersect(
  a: Point2D,
  b: Point2D,
  c: Point2D,
  d: Point2D,
  epsilon: number,
): boolean {
  if (computeSegmentIntersectionParamsOnAB(a, b, c, d, epsilon).length > 0) {
    return true;
  }
  return (
    pointToSegmentDistance2D(a, c, d) <= epsilon ||
    pointToSegmentDistance2D(b, c, d) <= epsilon
  );
}

function doRingsOverlap(
  ringA: readonly Point2D[],
  ringB: readonly Point2D[],
  epsilon: number,
): boolean {
  for (const v of ringA) {
    if (classifyPointAgainstRing(v, ringB, epsilon).inside) {
      return true;
    }
  }
  for (const v of ringB) {
    if (classifyPointAgainstRing(v, ringA, epsilon).inside) {
      return true;
    }
  }
  for (let i = 0; i < ringA.length; i += 1) {
    const a = ringA[i];
    const b = ringA[(i + 1) % ringA.length];
    if (a === undefined || b === undefined) {
      continue;
    }
    for (let j = 0; j < ringB.length; j += 1) {
      const c = ringB[j];
      const d = ringB[(j + 1) % ringB.length];
      if (c === undefined || d === undefined) {
        continue;
      }
      if (doSegmentsIntersect(a, b, c, d, epsilon)) {
        return true;
      }
    }
  }
  return false;
}

function buildRotatedRectangleRing(
  center: Point2D,
  width: number,
  depth: number,
  rotationDeg: number,
): readonly Point2D[] {
  const halfW = width / 2;
  const halfD = depth / 2;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const offsets: readonly Point2D[] = [
    { x: -halfW, y: -halfD },
    { x: halfW, y: -halfD },
    { x: halfW, y: halfD },
    { x: -halfW, y: halfD },
  ];

  return offsets.map((offset) => ({
    x: center.x + offset.x * cos - offset.y * sin,
    y: center.y + offset.x * sin + offset.y * cos,
  }));
}

type ResolvedElementFootprint =
  | { readonly kind: 'point' }
  | { readonly kind: 'circle'; readonly radiusM: number }
  | { readonly kind: 'segment'; readonly a: Point2D; readonly b: Point2D }
  | { readonly kind: 'polygon'; readonly ring: readonly Point2D[] };

function resolveElementFootprint(element: BoundaryAuditElementInput): ResolvedElementFootprint {
  if (element.footprintVertices !== undefined && element.footprintVertices.length > 0) {
    return {
      kind: 'polygon',
      ring: normalizePolygonRing(element.footprintVertices, GEOMETRY_EPSILON),
    };
  }

  const attrPlumeRadius = element.attributes['plumeRadiusM'];
  const attrRadius = element.attributes['radiusM'];
  const candidateRadius =
    element.plumeRadiusM !== undefined
      ? element.plumeRadiusM
      : typeof attrPlumeRadius === 'number'
        ? attrPlumeRadius
        : typeof attrRadius === 'number'
          ? attrRadius
          : undefined;

  if (candidateRadius !== undefined) {
    if (!Number.isFinite(candidateRadius) || candidateRadius < 0) {
      throw new RangeError(
        `[${LAIA_ENGINE_ID}][INVALID_ELEMENT_RADIUS] Element "${element.id}" plumeRadiusM must be a finite number >= 0, received ${String(candidateRadius)}.`,
      );
    }
    if (candidateRadius > 0) {
      return { kind: 'circle', radiusM: candidateRadius };
    }
  }

  const width = element.dimensions.width;
  const depth = element.dimensions.depth;
  if (!Number.isFinite(width) || width < 0 || !Number.isFinite(depth) || depth < 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_ELEMENT_DIMENSIONS] Element "${element.id}" width and depth must be finite numbers >= 0.`,
    );
  }

  if (width === 0 && depth === 0) {
    return { kind: 'point' };
  }

  const rawRot = element.attributes['rotationDeg'];
  const rotationDeg = typeof rawRot === 'number' && Number.isFinite(rawRot) ? rawRot : 0;
  const center: Point2D = { x: element.position.x, y: element.position.y };

  if (width > 0 && depth > 0) {
    return {
      kind: 'polygon',
      ring: buildRotatedRectangleRing(center, width, depth, rotationDeg),
    };
  }

  const halfSpan = Math.max(width, depth) / 2;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = width > 0 ? halfSpan * cos : -halfSpan * sin;
  const dy = width > 0 ? halfSpan * sin : halfSpan * cos;
  return {
    kind: 'segment',
    a: { x: center.x - dx, y: center.y - dy },
    b: { x: center.x + dx, y: center.y + dy },
  };
}

function doesFootprintOverlapZone(
  center: Point2D,
  footprint: ResolvedElementFootprint,
  zoneRing: readonly Point2D[],
  epsilon: number,
): boolean {
  const centerCls = classifyPointAgainstRing(center, zoneRing, epsilon);
  if (centerCls.inside) {
    return true;
  }

  switch (footprint.kind) {
    case 'point':
      return false;
    case 'circle':
      return centerCls.nearestEdgeDistanceM <= footprint.radiusM + epsilon;
    case 'segment': {
      if (
        classifyPointAgainstRing(footprint.a, zoneRing, epsilon).inside ||
        classifyPointAgainstRing(footprint.b, zoneRing, epsilon).inside
      ) {
        return true;
      }
      for (let i = 0; i < zoneRing.length; i += 1) {
        const vi = zoneRing[i];
        const vj = zoneRing[(i + 1) % zoneRing.length];
        if (vi === undefined || vj === undefined) {
          continue;
        }
        if (doSegmentsIntersect(footprint.a, footprint.b, vi, vj, epsilon)) {
          return true;
        }
      }
      return false;
    }
    case 'polygon':
      return doRingsOverlap(footprint.ring, zoneRing, epsilon);
  }
}

function resolveOffSiteAlertCode(family: TwinElementFamily): OffSiteAlertCode {
  if (family === 'contaminant_plume') {
    return 'OFF_SITE_PLUME_EXTRAVASATION';
  }
  if (family === 'emission_source') {
    return 'OFF_SITE_EMISSION_EXCEEDANCE';
  }
  return 'OFF_SITE_ELEMENT_BOUNDARY_BREACH';
}

interface PreparedZone {
  readonly zone: ProductiveAreaZone;
  readonly ring: readonly Point2D[];
  readonly metrics: PolygonAreaMetrics;
  readonly exceedsSiteBoundary: boolean;
  readonly elementIds: string[];
  plumeCount: number;
  offSiteElementCount: number;
}

/**
 * Audits twin elements and contaminant plumes against the property site boundary polygon
 * and maps each element to its corresponding productive area zone(s). Any off-site breach
 * (center outside boundary, footprint crossing boundary, or plume radius exceeding boundary)
 * immediately emits a critical off-site extravasation alert.
 */
export function auditElementsAgainstBoundary(
  elements: readonly BoundaryAuditElementInput[],
  boundaryPolygon: SiteBoundaryPolygon,
  productiveZones: readonly ProductiveAreaZone[] = [],
): BoundaryAuditReport {
  if (boundaryPolygon.id.trim().length === 0 || boundaryPolygon.name.trim().length === 0) {
    throw new RangeError(
      `[${LAIA_ENGINE_ID}][INVALID_SITE_BOUNDARY] SiteBoundaryPolygon id and name must be non-empty strings.`,
    );
  }

  const boundaryRing = normalizePolygonRing(boundaryPolygon, GEOMETRY_EPSILON);
  const boundaryMetrics = computeRingAreaMetrics(boundaryRing);

  const seenZoneIds = new Set<string>();
  const preparedZones: PreparedZone[] = [];

  for (const zone of productiveZones) {
    const zoneId = zone.id.trim();
    if (zoneId.length === 0 || zone.code.trim().length === 0 || zone.name.trim().length === 0) {
      throw new RangeError(
        `[${LAIA_ENGINE_ID}][INVALID_PRODUCTIVE_ZONE] ProductiveAreaZone id, code, and name must be non-empty strings.`,
      );
    }
    if (seenZoneIds.has(zoneId)) {
      throw new RangeError(
        `[${LAIA_ENGINE_ID}][DUPLICATE_PRODUCTIVE_ZONE] Duplicate ProductiveAreaZone id "${zoneId}".`,
      );
    }
    seenZoneIds.add(zoneId);

    const zoneRing = normalizePolygonRing(zone, GEOMETRY_EPSILON);
    const zoneMetrics = computeRingAreaMetrics(zoneRing);
    const zoneBoundaryCheck = checkRingExceedsBoundary(zoneRing, boundaryRing, GEOMETRY_EPSILON);

    preparedZones.push({
      zone,
      ring: zoneRing,
      metrics: zoneMetrics,
      exceedsSiteBoundary: zoneBoundaryCheck.exceeds,
      elementIds: [],
      plumeCount: 0,
      offSiteElementCount: 0,
    });
  }

  const auditedElements: AuditedBoundaryElement[] = [];
  const criticalAlerts: OffSiteBoundaryAlert[] = [];
  const unassignedInsideElementIds: string[] = [];
  const offSiteElementIds: string[] = [];

  let insideSiteCount = 0;
  let onBoundaryCount = 0;
  let offSiteCount = 0;
  let offSitePlumeCount = 0;

  for (const element of elements) {
    const elementId = element.id.trim();
    if (elementId.length === 0) {
      throw new RangeError(
        `[${LAIA_ENGINE_ID}][INVALID_ELEMENT_INPUT] Element id must be a non-empty string.`,
      );
    }

    const center: Point2D = { x: element.position.x, y: element.position.y };
    assertFinitePoint2D(center, `Element "${elementId}" position`);

    const centerCls = classifyPointAgainstRing(center, boundaryRing, GEOMETRY_EPSILON);
    const footprint = resolveElementFootprint(element);

    const centerOutside = !centerCls.inside;
    let footprintOutside = false;
    let maxExcursionRaw = centerOutside ? centerCls.nearestEdgeDistanceM : 0;

    if (footprint.kind === 'polygon') {
      const polyCheck = checkRingExceedsBoundary(footprint.ring, boundaryRing, GEOMETRY_EPSILON);
      footprintOutside = polyCheck.exceeds;
      if (polyCheck.maxExcursionM > maxExcursionRaw) {
        maxExcursionRaw = polyCheck.maxExcursionM;
      }
    } else if (footprint.kind === 'segment') {
      const clsA = classifyPointAgainstRing(footprint.a, boundaryRing, GEOMETRY_EPSILON);
      const clsB = classifyPointAgainstRing(footprint.b, boundaryRing, GEOMETRY_EPSILON);
      const segCheck = checkSegmentExcursionAgainstRing(
        footprint.a,
        footprint.b,
        boundaryRing,
        GEOMETRY_EPSILON,
      );
      footprintOutside = !clsA.inside || !clsB.inside || segCheck.exceeds;
      if (!clsA.inside && clsA.nearestEdgeDistanceM > maxExcursionRaw) {
        maxExcursionRaw = clsA.nearestEdgeDistanceM;
      }
      if (!clsB.inside && clsB.nearestEdgeDistanceM > maxExcursionRaw) {
        maxExcursionRaw = clsB.nearestEdgeDistanceM;
      }
      if (segCheck.maxExcursionM > maxExcursionRaw) {
        maxExcursionRaw = segCheck.maxExcursionM;
      }
    } else if (footprint.kind === 'circle') {
      if (centerOutside) {
        footprintOutside = true;
        maxExcursionRaw = centerCls.nearestEdgeDistanceM + footprint.radiusM;
      } else if (footprint.radiusM > centerCls.nearestEdgeDistanceM + GEOMETRY_EPSILON) {
        footprintOutside = true;
        maxExcursionRaw = footprint.radiusM - centerCls.nearestEdgeDistanceM;
      }
    }

    let breachMode: OffSiteBreachMode;
    if (footprint.kind === 'circle' && !centerOutside && footprintOutside) {
      breachMode = 'plume_radius_crosses_boundary';
    } else if (centerOutside && footprintOutside) {
      breachMode = 'center_and_footprint_outside';
    } else if (centerOutside) {
      breachMode = 'center_outside';
    } else if (footprintOutside) {
      breachMode = 'footprint_crosses_boundary';
    } else {
      breachMode = 'none';
    }

    const isOffSite = breachMode !== 'none';
    const maxOffSiteExcursionM = isOffSite ? roundTo(maxExcursionRaw, 6) : 0;

    let boundaryStatus: ElementBoundaryStatus;
    if (isOffSite) {
      boundaryStatus = 'off_site_extravasation';
      offSiteCount += 1;
      offSiteElementIds.push(elementId);
      if (element.family === 'contaminant_plume') {
        offSitePlumeCount += 1;
      }
    } else if (centerCls.onBoundary) {
      boundaryStatus = 'on_site_boundary';
      onBoundaryCount += 1;
    } else {
      boundaryStatus = 'inside_site';
      insideSiteCount += 1;
    }

    const centerMatches: { prepared: PreparedZone; strictInside: boolean }[] = [];
    const overlappingZoneIds: string[] = [];

    for (const prepared of preparedZones) {
      const zoneCenterCls = classifyPointAgainstRing(center, prepared.ring, GEOMETRY_EPSILON);
      if (zoneCenterCls.inside) {
        centerMatches.push({
          prepared,
          strictInside: !zoneCenterCls.onBoundary,
        });
        overlappingZoneIds.push(prepared.zone.id);
      } else if (
        doesFootprintOverlapZone(center, footprint, prepared.ring, GEOMETRY_EPSILON)
      ) {
        overlappingZoneIds.push(prepared.zone.id);
      }
    }

    centerMatches.sort((a, b) => {
      if (a.strictInside !== b.strictInside) {
        return a.strictInside ? -1 : 1;
      }
      const prioA = a.prepared.zone.priorityOrder ?? Number.POSITIVE_INFINITY;
      const prioB = b.prepared.zone.priorityOrder ?? Number.POSITIVE_INFINITY;
      if (prioA !== prioB) {
        return prioA - prioB;
      }
      if (a.prepared.metrics.areaM2 !== b.prepared.metrics.areaM2) {
        return a.prepared.metrics.areaM2 - b.prepared.metrics.areaM2;
      }
      return a.prepared.zone.id.localeCompare(b.prepared.zone.id);
    });

    const primaryMatch = centerMatches[0];
    const primaryZone = primaryMatch !== undefined ? primaryMatch.prepared : null;

    if (primaryZone !== null) {
      primaryZone.elementIds.push(elementId);
      if (element.family === 'contaminant_plume') {
        primaryZone.plumeCount += 1;
      }
      if (isOffSite) {
        primaryZone.offSiteElementCount += 1;
      }
    }

    const unassignedInsideSite = !isOffSite && primaryZone === null;
    if (unassignedInsideSite) {
      unassignedInsideElementIds.push(elementId);
    }

    auditedElements.push({
      elementId,
      label: element.label,
      family: element.family,
      partitionId: element.partitionId,
      position: center,
      centerRelation: centerCls.relation,
      boundaryStatus,
      isOffSite,
      breachMode,
      distanceToBoundaryM: centerCls.nearestEdgeDistanceM,
      maxOffSiteExcursionM,
      productiveAreaId: primaryZone !== null ? primaryZone.zone.id : null,
      productiveAreaCode: primaryZone !== null ? primaryZone.zone.code : null,
      productiveAreaName: primaryZone !== null ? primaryZone.zone.name : null,
      productiveAreaCategory: primaryZone !== null ? primaryZone.zone.category : null,
      matchedZoneIds: centerMatches.map((m) => m.prepared.zone.id),
      overlappingZoneIds,
      unassignedInsideSite,
    });

    if (isOffSite && breachMode !== 'none') {
      const alertCode = resolveOffSiteAlertCode(element.family);
      const excursionText = maxOffSiteExcursionM.toFixed(2);
      const areaLabel = primaryZone !== null ? primaryZone.zone.name : 'fora das zonas produtivas';

      const messagePtBr =
        element.family === 'contaminant_plume'
          ? `ALERTA CRÍTICO IMEDIATO (GAC): extravasamento off-site detectado para a pluma "${element.label}" (${elementId}) além do limite da propriedade "${boundaryPolygon.name}" (avanço máximo off-site: ${excursionText} m; origem: ${areaLabel}). Acionar contenção emergencial e notificação ao órgão ambiental.`
          : `ALERTA CRÍTICO IMEDIATO: elemento "${element.label}" (${elementId}, família ${element.family}) ultrapassa o limite da propriedade "${boundaryPolygon.name}" (excursão máxima off-site: ${excursionText} m; modo: ${breachMode}).`;

      const agentMessage =
        `[${LAIA_ENGINE_ID}][CRITICAL][${alertCode}] Off-site boundary breach detected for ` +
        `element "${elementId}" (family=${element.family}, breachMode=${breachMode}, ` +
        `maxOffSiteExcursionM=${excursionText}, boundaryId="${boundaryPolygon.id}", ` +
        `productiveAreaId="${primaryZone !== null ? primaryZone.zone.id : 'none'}"). Immediate containment and regulatory review required.`;

      criticalAlerts.push({
        alertCode,
        severity: 'critical',
        immediateActionRequired: true,
        elementId,
        elementLabel: element.label,
        elementFamily: element.family,
        breachMode,
        maxOffSiteExcursionM,
        productiveAreaId: primaryZone !== null ? primaryZone.zone.id : null,
        messagePtBr,
        agentMessage,
      });
    }
  }

  criticalAlerts.sort((a, b) => {
    const codeDiff = ALERT_CODE_PRIORITY[b.alertCode] - ALERT_CODE_PRIORITY[a.alertCode];
    if (codeDiff !== 0) {
      return codeDiff;
    }
    if (b.maxOffSiteExcursionM !== a.maxOffSiteExcursionM) {
      return b.maxOffSiteExcursionM - a.maxOffSiteExcursionM;
    }
    return a.elementId.localeCompare(b.elementId);
  });

  const zoneSummaries: ProductiveZoneInventorySummary[] = preparedZones.map((prepared) => ({
    zoneId: prepared.zone.id,
    code: prepared.zone.code,
    name: prepared.zone.name,
    category: prepared.zone.category,
    areaM2: prepared.metrics.areaM2,
    areaHectares: prepared.metrics.areaHectares,
    siteAreaSharePct:
      boundaryMetrics.areaM2 > 0
        ? roundTo((prepared.metrics.areaM2 / boundaryMetrics.areaM2) * 100, 2)
        : 0,
    exceedsSiteBoundary: prepared.exceedsSiteBoundary,
    elementCount: prepared.elementIds.length,
    plumeCount: prepared.plumeCount,
    offSiteElementCount: prepared.offSiteElementCount,
    elementIds: prepared.elementIds,
  }));

  const hasOffSiteExtravasation = offSiteCount > 0;
  const agentSummary =
    `[${LAIA_ENGINE_ID}][${hasOffSiteExtravasation ? 'CRITICAL_OFF_SITE_EXTRAVASATION' : 'BOUNDARY_CONTAINED'}] ` +
    `Boundary "${boundaryPolygon.id}" (${boundaryMetrics.areaM2} m² / ${boundaryMetrics.areaHectares} ha): ` +
    `totalElements=${elements.length}, inside=${insideSiteCount}, onBoundary=${onBoundaryCount}, ` +
    `offSite=${offSiteCount} (plumes=${offSitePlumeCount}), criticalAlerts=${criticalAlerts.length}.`;

  return {
    auditorId: LAIA_ENGINE_ID,
    schemaVersion: BOUNDARY_AUDIT_SCHEMA_VERSION,
    boundaryId: boundaryPolygon.id,
    boundaryName: boundaryPolygon.name,
    boundaryMetrics,
    totalElements: elements.length,
    insideSiteCount,
    onBoundaryCount,
    offSiteCount,
    offSitePlumeCount,
    hasOffSiteExtravasation,
    criticalAlerts,
    auditedElements,
    zoneSummaries,
    unassignedInsideElementIds,
    offSiteElementIds,
    agentSummary,
  };
}
