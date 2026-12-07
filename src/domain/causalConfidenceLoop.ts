// AGPL-3.0-only — Clean-room Live Causal Confidence Loop (AT-102): Logical Shadow -> Optimal Sampling -> EIS -> ECBT -> ISO 14021.

import type {
  AnalyticalObservation,
  TwinElement,
  TwinProjectSnapshot,
  TwinScoreReport,
} from '../contracts/types.ts';

export type TwinScores = TwinScoreReport;

export const CAUSAL_GRID_COORDS: readonly number[] = Object.freeze([-30, -15, 0, 15, 30]);
export const CAUSAL_TOTAL_GRID_CELLS = 25;
export const CAUSAL_SHADOW_RADIUS_M = 28;
export const CAUSAL_WELL_DRILLING_COST_BRL = 9_000;
export const CAUSAL_SEAL_MAX_SHADOW_RATIO = 0.12;

const DEFAULT_MAX_NEW_WELLS = 2;
const DEFAULT_WELL_DEPTH_M = 9;
const EIS_GAIN_PER_SHADOW_FRACTION = 0.12;
const UNCERTAINTY_REDUCTION_SLOPE = 1.8;
const MAX_UNCERTAINTY_REDUCTION_RATIO = 0.75;

export interface RecommendedWellAction {
  readonly wellCode: string;
  readonly x: number;
  readonly y: number;
  readonly depthM: number;
  readonly estimatedCostBrl: number;
  readonly coveredShadowCells: number;
  readonly rationalePtBr: string;
}

export interface CausalConfidenceLoopParams {
  readonly snapshot: TwinProjectSnapshot;
  readonly scores: TwinScores;
  readonly logicalShadowCells: number;
  readonly maxNewWells?: number;
}

export interface CausalConfidenceLoopReport {
  readonly projectId: string;
  readonly currentShadowCells: number;
  readonly totalGridCells: number;
  readonly projectedShadowCellsAfterAction: number;
  readonly eisBefore: number;
  readonly eisAfter: number;
  readonly eisGain: number;
  readonly uncertaintyBandBrlBefore: number;
  readonly uncertaintyBandBrlAfter: number;
  readonly uncertaintyReductionBrl: number;
  readonly estimatedDrillingCostBrl: number;
  readonly netInformationRoiRatio: number;
  readonly sealReadyBefore: boolean;
  readonly sealReadyAfter: boolean;
  readonly recommendedWells: readonly RecommendedWellAction[];
  readonly headlinePtBr: string;
}

interface GridPoint2D {
  readonly x: number;
  readonly y: number;
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatBrlIntegerPtBr(value: number): string {
  const rounded = Math.round(Math.max(0, Number.isFinite(value) ? value : 0));
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${grouped}`;
}

function formatDecimalPtBr(value: number, decimals: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(decimals).replace('.', ',');
}

function describeQuadrantPtBr(x: number, y: number): string {
  if (x < 0 && y > 0) return 'Noroeste';
  if (x > 0 && y > 0) return 'Nordeste';
  if (x < 0 && y < 0) return 'Sudoeste';
  if (x > 0 && y < 0) return 'Sudeste';
  if (y > 0) return 'Norte';
  if (y < 0) return 'Sul';
  if (x > 0) return 'Leste';
  if (x < 0) return 'Oeste';
  return 'Central';
}

function extractSampledPoints(snapshot: TwinProjectSnapshot): readonly GridPoint2D[] {
  const sampleElementIds = new Set(snapshot.observations.map((obs) => obs.elementId));
  const points: GridPoint2D[] = [];
  for (const el of snapshot.elements) {
    if (sampleElementIds.has(el.id)) {
      points.push({ x: el.position.x, y: el.position.y });
    }
  }
  return points;
}

function buildFullSiteGrid(): readonly GridPoint2D[] {
  const cells: GridPoint2D[] = [];
  for (const gx of CAUSAL_GRID_COORDS) {
    for (const gy of CAUSAL_GRID_COORDS) {
      cells.push({ x: gx, y: gy });
    }
  }
  return cells;
}

function findUncoveredShadowCells(
  grid: readonly GridPoint2D[],
  sampledPoints: readonly GridPoint2D[],
): readonly GridPoint2D[] {
  const uncovered: GridPoint2D[] = [];
  for (const cell of grid) {
    let minDist = Number.POSITIVE_INFINITY;
    for (const pt of sampledPoints) {
      const dist = Math.hypot(pt.x - cell.x, pt.y - cell.y);
      if (dist < minDist) {
        minDist = dist;
      }
    }
    if (minDist > CAUSAL_SHADOW_RADIUS_M) {
      uncovered.push(cell);
    }
  }
  return uncovered;
}

function inferRepresentativeWellDepthM(snapshot: TwinProjectSnapshot): number {
  let depthSum = 0;
  let wellCount = 0;
  for (const el of snapshot.elements) {
    if (el.family === 'monitoring_well' && Number.isFinite(el.dimensions.height) && el.dimensions.height > 0) {
      depthSum += el.dimensions.height;
      wellCount += 1;
    }
  }
  if (wellCount === 0) {
    return DEFAULT_WELL_DEPTH_M;
  }
  return roundTo(clamp(depthSum / wellCount, 6, 15), 1);
}

function computeNextWellCodeIndex(snapshot: TwinProjectSnapshot): number {
  let maxIndex = 0;
  const pattern = /PM-OPT-(\d+)/i;
  for (const el of snapshot.elements) {
    const labelMatch = pattern.exec(el.label);
    if (labelMatch?.[1]) {
      const parsed = Number.parseInt(labelMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > maxIndex) {
        maxIndex = parsed;
      }
    }
    const idMatch = pattern.exec(el.id);
    if (idMatch?.[1]) {
      const parsed = Number.parseInt(idMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > maxIndex) {
        maxIndex = parsed;
      }
    }
  }
  return maxIndex + 1;
}

function pointKey(pt: GridPoint2D): string {
  return `${pt.x},${pt.y}`;
}

function selectOptimalGreedyWells(
  grid: readonly GridPoint2D[],
  initialUncovered: readonly GridPoint2D[],
  sampledPoints: readonly GridPoint2D[],
  maxNewWells: number,
  depthM: number,
  startingCodeIndex: number,
): {
  readonly recommendedWells: readonly RecommendedWellAction[];
  readonly remainingUncovered: readonly GridPoint2D[];
} {
  let remaining: GridPoint2D[] = [...initialUncovered];
  const anchorPoints: GridPoint2D[] = [...sampledPoints];
  const chosenKeys = new Set<string>();
  const recommended: RecommendedWellAction[] = [];

  for (let step = 0; step < maxNewWells && remaining.length > 0; step += 1) {
    const remainingKeys = new Set(remaining.map(pointKey));
    let bestCandidate: GridPoint2D | null = null;
    let bestCovered: GridPoint2D[] = [];
    let bestSumDist = Number.POSITIVE_INFINITY;
    let bestIsUncovered = false;
    let bestSpreadDist = -1;

    for (const candidate of grid) {
      const key = pointKey(candidate);
      if (chosenKeys.has(key)) {
        continue;
      }

      const covered: GridPoint2D[] = [];
      let sumDist = 0;
      for (const cell of remaining) {
        const dist = Math.hypot(candidate.x - cell.x, candidate.y - cell.y);
        if (dist <= CAUSAL_SHADOW_RADIUS_M) {
          covered.push(cell);
          sumDist += dist;
        }
      }

      if (covered.length === 0) {
        continue;
      }

      const isUncovered = remainingKeys.has(key);
      let minDistToAnchors = Number.POSITIVE_INFINITY;
      for (const anchor of anchorPoints) {
        const d = Math.hypot(candidate.x - anchor.x, candidate.y - anchor.y);
        if (d < minDistToAnchors) {
          minDistToAnchors = d;
        }
      }
      const spreadDist = Number.isFinite(minDistToAnchors) ? minDistToAnchors : 0;

      let isBetter = false;
      if (bestCandidate === null) {
        isBetter = true;
      } else if (covered.length !== bestCovered.length) {
        isBetter = covered.length > bestCovered.length;
      } else if (Math.abs(sumDist - bestSumDist) > 1e-9) {
        isBetter = sumDist < bestSumDist;
      } else if (isUncovered !== bestIsUncovered) {
        isBetter = isUncovered;
      } else if (Math.abs(spreadDist - bestSpreadDist) > 1e-9) {
        isBetter = spreadDist > bestSpreadDist;
      } else if (candidate.x !== bestCandidate.x) {
        isBetter = candidate.x < bestCandidate.x;
      } else {
        isBetter = candidate.y < bestCandidate.y;
      }

      if (isBetter) {
        bestCandidate = candidate;
        bestCovered = covered;
        bestSumDist = sumDist;
        bestIsUncovered = isUncovered;
        bestSpreadDist = spreadDist;
      }
    }

    if (bestCandidate === null || bestCovered.length === 0) {
      break;
    }

    const coveredKeySet = new Set(bestCovered.map(pointKey));
    remaining = remaining.filter((cell) => !coveredKeySet.has(pointKey(cell)));
    chosenKeys.add(pointKey(bestCandidate));
    anchorPoints.push(bestCandidate);

    const wellNum = startingCodeIndex + recommended.length;
    const wellCode = `PM-OPT-${String(wellNum).padStart(2, '0')}`;
    const quadrant = describeQuadrantPtBr(bestCandidate.x, bestCandidate.y);
    const zoneLabel = bestCovered.length === 1 ? 'zona' : 'zonas';

    recommended.push(
      Object.freeze({
        wellCode,
        x: bestCandidate.x,
        y: bestCandidate.y,
        depthM,
        estimatedCostBrl: CAUSAL_WELL_DRILLING_COST_BRL,
        coveredShadowCells: bestCovered.length,
        rationalePtBr: `Cobre ${bestCovered.length} ${zoneLabel} de sombra lógica no setor ${quadrant} (raio de suporte de ${CAUSAL_SHADOW_RADIUS_M} m), reduzindo a incerteza espacial da malha.`,
      }),
    );
  }

  return {
    recommendedWells: Object.freeze(recommended),
    remainingUncovered: Object.freeze(remaining),
  };
}

function buildHeadlinePtBr(params: {
  readonly currentShadowCells: number;
  readonly projectedShadowCellsAfterAction: number;
  readonly recommendedCount: number;
  readonly estimatedDrillingCostBrl: number;
  readonly uncertaintyReductionBrl: number;
  readonly eisBefore: number;
  readonly eisAfter: number;
  readonly vetoTriggered: boolean;
}): string {
  if (params.currentShadowCells === 0) {
    return 'Cobertura amostral completa — nenhuma zona de sombra lógica detectada.';
  }

  if (params.recommendedCount === 0) {
    const zoneWord = params.currentShadowCells === 1 ? 'zona' : 'zonas';
    return `Foram detectadas ${params.currentShadowCells} ${zoneWord} de sombra lógica; habilite ao menos 1 poço sugerido para simular a redução de incerteza.`;
  }

  const closedShadowCells = Math.max(
    0,
    params.currentShadowCells - params.projectedShadowCellsAfterAction,
  );
  const wellPhrase =
    params.recommendedCount === 1
      ? '1 poço ótimo'
      : `${params.recommendedCount} poços ótimos`;
  const shadowAction =
    params.projectedShadowCellsAfterAction === 0
      ? `zera ${closedShadowCells}`
      : `elimina ${closedShadowCells} de ${params.currentShadowCells}`;
  const shadowNoun =
    closedShadowCells === 1 ? 'zona de sombra lógica' : 'zonas de sombra lógica';
  const costText = formatBrlIntegerPtBr(params.estimatedDrillingCostBrl);
  const reductionText = formatBrlIntegerPtBr(params.uncertaintyReductionBrl);

  if (params.vetoTriggered) {
    return `Perfurar ${wellPhrase} (${costText}) ${shadowAction} ${shadowNoun} e reduz a incerteza em ${reductionText}; o EIS segue vetado até regularizar transparência e auditabilidade.`;
  }

  return `Perfurar ${wellPhrase} (${costText}) ${shadowAction} ${shadowNoun}, reduz a incerteza em ${reductionText} e eleva o EIS de ${formatDecimalPtBr(params.eisBefore, 2)} para ${formatDecimalPtBr(params.eisAfter, 2)}.`;
}

export function evaluateCausalConfidenceLoop(
  params: CausalConfidenceLoopParams,
): CausalConfidenceLoopReport {
  const { snapshot, scores } = params;
  const rawMaxWells =
    params.maxNewWells === undefined ? DEFAULT_MAX_NEW_WELLS : params.maxNewWells;
  const maxNewWells = Number.isFinite(rawMaxWells)
    ? clamp(Math.floor(rawMaxWells), 0, CAUSAL_TOTAL_GRID_CELLS)
    : DEFAULT_MAX_NEW_WELLS;

  const grid = buildFullSiteGrid();
  const sampledPoints = extractSampledPoints(snapshot);
  const uncoveredFromGrid = findUncoveredShadowCells(grid, sampledPoints);
  const declaredShadow = Number.isFinite(params.logicalShadowCells)
    ? clamp(Math.round(params.logicalShadowCells), 0, CAUSAL_TOTAL_GRID_CELLS)
    : uncoveredFromGrid.length;

  const effectiveUncovered = declaredShadow === 0 ? [] : uncoveredFromGrid;
  const currentShadowCells = effectiveUncovered.length;

  const depthM = inferRepresentativeWellDepthM(snapshot);
  const startingCodeIndex = computeNextWellCodeIndex(snapshot);

  const { recommendedWells, remainingUncovered } = selectOptimalGreedyWells(
    grid,
    effectiveUncovered,
    sampledPoints,
    maxNewWells,
    depthM,
    startingCodeIndex,
  );

  const projectedShadowCellsAfterAction = remainingUncovered.length;
  const closedShadowCells = Math.max(0, currentShadowCells - projectedShadowCellsAfterAction);
  const estimatedDrillingCostBrl = recommendedWells.length * CAUSAL_WELL_DRILLING_COST_BRL;

  const eisBefore = roundTo(clamp(scores.eisScore5, 0, 5), 2);
  const closedShadowFraction =
    currentShadowCells > 0 ? closedShadowCells / currentShadowCells : 0;
  const rawEisGain =
    !scores.eisAxes.vetoTriggered && closedShadowCells > 0
      ? roundTo(Math.max(0.01, EIS_GAIN_PER_SHADOW_FRACTION * closedShadowFraction), 2)
      : 0;
  const eisAfter = roundTo(clamp(eisBefore + rawEisGain, 0, 5), 2);
  const eisGain = roundTo(Math.max(0, eisAfter - eisBefore), 2);

  const uncertaintyBandBrlBefore = roundTo(Math.max(0, scores.uncertaintyBandBrl), 2);
  const shadowCoverageReduction = closedShadowCells / CAUSAL_TOTAL_GRID_CELLS;
  const reductionRatio =
    closedShadowCells > 0
      ? clamp(
          shadowCoverageReduction * UNCERTAINTY_REDUCTION_SLOPE,
          0,
          MAX_UNCERTAINTY_REDUCTION_RATIO,
        )
      : 0;
  const uncertaintyReductionBrl = roundTo(uncertaintyBandBrlBefore * reductionRatio, 2);
  const uncertaintyBandBrlAfter = roundTo(
    Math.max(0, uncertaintyBandBrlBefore - uncertaintyReductionBrl),
    2,
  );
  const netInformationRoiRatio = roundTo(
    uncertaintyReductionBrl / Math.max(1, estimatedDrillingCostBrl),
    2,
  );

  const shadowRatioBefore = currentShadowCells / CAUSAL_TOTAL_GRID_CELLS;
  const shadowRatioAfter = projectedShadowCellsAfterAction / CAUSAL_TOTAL_GRID_CELLS;
  const sealReadyBefore =
    !scores.eisAxes.vetoTriggered && shadowRatioBefore <= CAUSAL_SEAL_MAX_SHADOW_RATIO;
  const sealReadyAfter =
    !scores.eisAxes.vetoTriggered && shadowRatioAfter <= CAUSAL_SEAL_MAX_SHADOW_RATIO;

  const headlinePtBr = buildHeadlinePtBr({
    currentShadowCells,
    projectedShadowCellsAfterAction,
    recommendedCount: recommendedWells.length,
    estimatedDrillingCostBrl,
    uncertaintyReductionBrl,
    eisBefore,
    eisAfter,
    vetoTriggered: scores.eisAxes.vetoTriggered,
  });

  return Object.freeze({
    projectId: snapshot.projectId,
    currentShadowCells,
    totalGridCells: CAUSAL_TOTAL_GRID_CELLS,
    projectedShadowCellsAfterAction,
    eisBefore,
    eisAfter,
    eisGain,
    uncertaintyBandBrlBefore,
    uncertaintyBandBrlAfter,
    uncertaintyReductionBrl,
    estimatedDrillingCostBrl,
    netInformationRoiRatio,
    sealReadyBefore,
    sealReadyAfter,
    recommendedWells,
    headlinePtBr,
  });
}

function makeUniqueId(baseId: string, usedIds: Set<string>): string {
  if (!usedIds.has(baseId)) {
    usedIds.add(baseId);
    return baseId;
  }
  let suffix = 2;
  while (usedIds.has(`${baseId}-${suffix}`)) {
    suffix += 1;
  }
  const uniqueId = `${baseId}-${suffix}`;
  usedIds.add(uniqueId);
  return uniqueId;
}

export function applyRecommendedWellsToSnapshot(
  snapshot: TwinProjectSnapshot,
  wells: readonly RecommendedWellAction[],
): TwinProjectSnapshot {
  if (wells.length === 0) {
    return snapshot;
  }

  const partitionId = snapshot.elements[0]?.partitionId ?? 'part-malha-otima';
  const usedElementIds = new Set(snapshot.elements.map((el) => el.id));
  const usedObservationIds = new Set(snapshot.observations.map((obs) => obs.id));

  const addedElements: TwinElement[] = [];
  const addedObservations: AnalyticalObservation[] = [];

  for (const well of wells) {
    const safeDepthM =
      Number.isFinite(well.depthM) && well.depthM >= 4
        ? roundTo(well.depthM, 2)
        : DEFAULT_WELL_DEPTH_M;
    const screenTopM = -roundTo(Math.max(1.5, safeDepthM * 0.5), 1);
    const screenBottomM = -safeDepthM;
    const waterLevelM = -roundTo(Math.min(3.5, safeDepthM * 0.35), 1);

    const slug = well.wellCode.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const elementId = makeUniqueId(`mw-causal-${slug}`, usedElementIds);
    const observationId = makeUniqueId(`obs-causal-${slug}`, usedObservationIds);

    addedElements.push(
      Object.freeze({
        id: elementId,
        partitionId,
        family: 'monitoring_well' as const,
        label: `${well.wellCode} (Poço Ótimo AT-102)`,
        position: Object.freeze({
          x: well.x,
          y: well.y,
          z: -safeDepthM,
        }),
        dimensions: Object.freeze({
          width: 1.6,
          depth: 1.6,
          height: safeDepthM,
        }),
        attributes: Object.freeze({
          screenTopM,
          screenBottomM,
          waterLevelM,
          recommendedByCausalLoop: true,
          estimatedCostBrl: well.estimatedCostBrl,
          coveredShadowCells: well.coveredShadowCells,
        }),
        dataOrigin: 'blueprint_scaffold' as const,
      }),
    );

    addedObservations.push(
      Object.freeze({
        id: observationId,
        elementId,
        campaignCode: 'AT102-SIM',
        sampledAtIso: snapshot.updatedAtIso,
        substanceKey: 'benzene',
        matrix: 'groundwater' as const,
        concentration: 0.5,
        unit: 'ug/L' as const,
        belowDetectionLimit: true,
        dataOrigin: 'synthetic_demo' as const,
      }),
    );
  }

  return Object.freeze({
    ...snapshot,
    elements: Object.freeze([...snapshot.elements, ...addedElements]),
    observations: Object.freeze([...snapshot.observations, ...addedObservations]),
  });
}
