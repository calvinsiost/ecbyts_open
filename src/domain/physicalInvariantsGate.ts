// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-005 / PLN-66A).

import type {
  CartridgeAttachment,
  EntityDataOrigin,
  SnapshotEpistemicClass,
} from '../contracts/types.ts';
import { resolveActiveCartridgeStack } from './universalDimensionalAndCartridgeCore.ts';

export const L1_INVARIANT_IDS = [
  'INV-DIM-001',
  'INV-CRS-002',
  'INV-ND-003',
  'INV-HYD-004',
  'INV-MASS-005',
  'INV-KRIG-006',
] as const;

export type L1InvariantId = (typeof L1_INVARIANT_IDS)[number] | 'INV-ORIG-008' | 'INV-CART-009';

export type L1Verdict =
  | 'passed'
  | 'violated'
  | 'logical_shadow_masked'
  | 'not_applicable';

export type EnvironmentalMatrix =
  | 'groundwater'
  | 'surface_water'
  | 'soil_residential'
  | 'soil_industrial'
  | 'soil_agricultural'
  | 'sediment'
  | 'air';

export type AllowedSiUnit =
  | 'ng/L'
  | 'ug/L'
  | 'mg/L'
  | 'g/L'
  | 'ng/kg'
  | 'ug/kg'
  | 'mg/kg'
  | 'g/kg'
  | 'ng/m3'
  | 'ug/m3'
  | 'mg/m3'
  | 'g/m3';

export const ALLOWED_UNITS_BY_MATRIX: Readonly<
  Record<EnvironmentalMatrix, readonly AllowedSiUnit[]>
> = {
  groundwater: ['ng/L', 'ug/L', 'mg/L', 'g/L'],
  surface_water: ['ng/L', 'ug/L', 'mg/L', 'g/L'],
  soil_residential: ['ng/kg', 'ug/kg', 'mg/kg', 'g/kg'],
  soil_industrial: ['ng/kg', 'ug/kg', 'mg/kg', 'g/kg'],
  soil_agricultural: ['ng/kg', 'ug/kg', 'mg/kg', 'g/kg'],
  sediment: ['ng/kg', 'ug/kg', 'mg/kg', 'g/kg'],
  air: ['ng/m3', 'ug/m3', 'mg/m3', 'g/m3'],
};

export const EPSG_MIN_CODE = 1024;
export const EPSG_MAX_CODE = 99999;

export const DEFAULT_PHYSICAL_GATE_OPTIONS = {
  maxArtesianHeadAboveGroundM: 20,
  maxHydraulicGradient: 0.5,
  minGradientPairDistanceM: 2,
  massBalanceRelativeTolerance: 0.001,
  maxSupportRadiusM: 30,
} as const;

const GEOMETRY_EPSILON_M = 1e-9;
const RATIO_EPSILON = 1e-12;

export type L1ViolationCode =
  | 'DIM_UNSUPPORTED_MATRIX'
  | 'DIM_MATRIX_UNIT_MISMATCH'
  | 'DIM_NON_FINITE_CONCENTRATION'
  | 'DIM_NEGATIVE_CONCENTRATION'
  | 'CRS_INVALID_EPSG'
  | 'CRS_NON_FINITE_COORDINATE'
  | 'CRS_INVALID_WELL_DEPTH'
  | 'CRS_INCOMPLETE_SCREEN_INTERVAL'
  | 'CRS_SCREEN_ORDER_INVERTED'
  | 'CRS_SCREEN_BELOW_WELL_BASE'
  | 'CRS_SCREEN_ABOVE_GROUND'
  | 'CRS_WELL_BASE_MISMATCH'
  | 'ND_MISSING_OR_INVALID_DETECTION_LIMIT'
  | 'ND_SILENT_ZERO_MASKING'
  | 'ND_INVALID_CENSORED_CONCENTRATION'
  | 'ND_CONCENTRATION_EXCEEDS_DETECTION_LIMIT'
  | 'ND_INVALID_DETECTION_LIMIT'
  | 'HYD_INVALID_OPTION'
  | 'HYD_NON_FINITE_HEAD'
  | 'HYD_INVALID_WELL_REFERENCE_DATUM'
  | 'HYD_HEAD_BELOW_WELL_BASE'
  | 'HYD_HEAD_EXCEEDS_ARTESIAN_CEILING'
  | 'HYD_ANOMALOUS_HYDRAULIC_GRADIENT'
  | 'MASS_NON_FINITE_TERM'
  | 'MASS_INVALID_TOLERANCE'
  | 'MASS_INVALID_TIME_WINDOW'
  | 'MASS_NEGATIVE_INITIAL_STOCK'
  | 'MASS_NEGATIVE_FINAL_STOCK'
  | 'MASS_BALANCE_RESIDUAL_EXCEEDED'
  | 'KRIG_INVALID_SUPPORT_RADIUS'
  | 'SYNTHETIC_DEMO_CONTAMINATION'
  | 'CARTRIDGE_CONFLICT_ABSTAIN';

export interface L1ViolationDetail {
  readonly invariantId: L1InvariantId;
  readonly code: L1ViolationCode;
  readonly entityId: string;
  readonly field: string;
  readonly observed: string;
  readonly expected: string;
  readonly message: string;
  readonly remediation: string;
}

export interface L1InvariantResult {
  readonly invariantId: L1InvariantId;
  readonly title: string;
  readonly verdict: L1Verdict;
  readonly blocking: boolean;
  readonly checkedCount: number;
  readonly violationCount: number;
  readonly summary: string;
  readonly violations: readonly L1ViolationDetail[];
}

export interface AnalyticalObservationInput {
  readonly id: string;
  readonly elementId?: string;
  readonly substanceKey: string;
  readonly matrix: EnvironmentalMatrix;
  readonly concentration: number;
  readonly unit: string;
  readonly belowDetectionLimit?: boolean;
  readonly detectionLimit?: number;
  readonly dataOrigin?: EntityDataOrigin;
}

export interface WellGeometryInput {
  readonly id: string;
  readonly partitionId?: string;
  readonly aquiferUnit?: string;
  readonly x: number;
  readonly y: number;
  readonly groundElevM: number;
  readonly depthM: number;
  readonly wellBaseElevM?: number;
  readonly screenTopElevM?: number;
  readonly screenBottomElevM?: number;
  readonly headElevM?: number;
}

export interface MassBalanceWindow4D {
  readonly id?: string;
  readonly partitionId: string;
  readonly substanceKey: string;
  readonly windowStartIso: string;
  readonly windowEndIso: string;
  readonly initialKg: number;
  readonly inflowKg: number;
  readonly outflowKg: number;
  readonly decayKg: number;
  readonly finalKg: number;
  readonly relativeTolerance?: number;
}

export interface SpatialSupportNode {
  readonly nodeId: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

export interface SampledSupportPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

export interface PhysicalGateOptions {
  readonly maxArtesianHeadAboveGroundM?: number;
  readonly maxHydraulicGradient?: number;
  readonly minGradientPairDistanceM?: number;
  readonly massBalanceRelativeTolerance?: number;
  readonly maxSupportRadiusM?: number;
}

export interface PhysicalGateInput {
  readonly projectId?: string;
  readonly crsEpsg: number;
  readonly epistemicClass?: SnapshotEpistemicClass;
  readonly syntheticDemoContaminated?: boolean;
  readonly activeCartridges?: readonly CartridgeAttachment[];
  readonly asOfUtc?: string;
  readonly observations?: readonly AnalyticalObservationInput[];
  readonly wells?: readonly WellGeometryInput[];
  readonly massBalances?: readonly MassBalanceWindow4D[];
  readonly gridNodes?: readonly SpatialSupportNode[];
  readonly sampledPoints?: readonly SampledSupportPoint[];
  readonly options?: PhysicalGateOptions;
}

export interface LogicalShadowMaskEvaluation {
  readonly result: L1InvariantResult;
  readonly shadowedNodeIds: readonly string[];
  readonly shadowRatioPct: number;
  readonly evaluatedGridNodes: number;
}

export interface PhysicalSealingGateReport {
  readonly schemaVersion: 'ecbt.l1-gate/1.0.0';
  readonly projectId?: string;
  readonly crsEpsg: number;
  readonly sealingAllowed: boolean;
  readonly blockingCodes: readonly L1InvariantId[];
  readonly violationCodes: readonly L1ViolationCode[];
  readonly totalViolations: number;
  readonly results: readonly L1InvariantResult[];
  readonly shadowedNodeIds: readonly string[];
  readonly shadowRatioPct: number;
  readonly evaluatedGridNodes: number;
  readonly agentGuidance: string;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return String(value);
  }
  return Object.is(value, -0) ? '0' : String(value);
}

function hasOwnMatrix(matrix: string): matrix is EnvironmentalMatrix {
  return Object.prototype.hasOwnProperty.call(ALLOWED_UNITS_BY_MATRIX, matrix);
}

/**
 * INV-DIM-001: Dimensional coherence between environmental matrix, allowed SI unit,
 * and finite non-negative concentration.
 */
export function evaluateDimensionalCoherence(
  observations: readonly AnalyticalObservationInput[],
): L1InvariantResult {
  const title = 'Coerência Dimensional Matriz × Unidade SI';
  if (observations.length === 0) {
    return {
      invariantId: 'INV-DIM-001',
      title,
      verdict: 'not_applicable',
      blocking: false,
      checkedCount: 0,
      violationCount: 0,
      summary: 'Nenhuma observação analítica informada para verificação dimensional.',
      violations: [],
    };
  }

  const violations: L1ViolationDetail[] = [];

  for (const obs of observations) {
    const rawMatrix: string = obs.matrix;
    if (!hasOwnMatrix(rawMatrix)) {
      violations.push({
        invariantId: 'INV-DIM-001',
        code: 'DIM_UNSUPPORTED_MATRIX',
        entityId: obs.id,
        field: 'matrix',
        observed: rawMatrix,
        expected: Object.keys(ALLOWED_UNITS_BY_MATRIX).join(', '),
        message: `Matriz ambiental "${rawMatrix}" não reconhecida no catálogo SI.`,
        remediation:
          'Corrija o campo "matrix" para uma das matrizes suportadas (groundwater, surface_water, soil_residential, soil_industrial, soil_agricultural, sediment, air).',
      });
    } else {
      const allowedUnits = ALLOWED_UNITS_BY_MATRIX[rawMatrix];
      const unitAllowed = allowedUnits.some((allowed) => allowed === obs.unit);
      if (!unitAllowed) {
        violations.push({
          invariantId: 'INV-DIM-001',
          code: 'DIM_MATRIX_UNIT_MISMATCH',
          entityId: obs.id,
          field: 'unit',
          observed: `${obs.unit} (matriz=${obs.matrix})`,
          expected: allowedUnits.join(', '),
          message: `Unidade "${obs.unit}" incompatível com a matriz "${obs.matrix}" na observação "${obs.id}".`,
          remediation: `Converta a concentração de "${obs.substanceKey}" para uma unidade SI permitida para "${obs.matrix}": ${allowedUnits.join(', ')}.`,
        });
      }
    }

    if (!Number.isFinite(obs.concentration)) {
      violations.push({
        invariantId: 'INV-DIM-001',
        code: 'DIM_NON_FINITE_CONCENTRATION',
        entityId: obs.id,
        field: 'concentration',
        observed: formatNumber(obs.concentration),
        expected: 'número finito >= 0',
        message: `Concentração não finita (${formatNumber(obs.concentration)}) na observação "${obs.id}".`,
        remediation: 'Substitua o valor não finito (NaN/Infinity) por medição analítica finita >= 0.',
      });
    } else if (obs.concentration < 0) {
      violations.push({
        invariantId: 'INV-DIM-001',
        code: 'DIM_NEGATIVE_CONCENTRATION',
        entityId: obs.id,
        field: 'concentration',
        observed: formatNumber(obs.concentration),
        expected: '>= 0',
        message: `Concentração negativa (${formatNumber(obs.concentration)}) fisicamente impossível na observação "${obs.id}".`,
        remediation: 'Corrija o valor de concentração para um número finito >= 0 conforme o laudo analítico.',
      });
    }
  }

  const verdict: L1Verdict = violations.length === 0 ? 'passed' : 'violated';
  return {
    invariantId: 'INV-DIM-001',
    title,
    verdict,
    blocking: verdict === 'violated',
    checkedCount: observations.length,
    violationCount: violations.length,
    summary:
      violations.length === 0
        ? `${observations.length} observação(ões) com coerência dimensional Matriz × SI e concentrações válidas.`
        : `${violations.length} violação(ões) dimensional(is) detectada(s) em ${observations.length} observação(ões).`,
    violations,
  };
}

/**
 * INV-CRS-002: Valid integer EPSG code in [1024, 99999], finite coordinates across
 * spatial objects, positive borehole depth, and consistent well screen geometry.
 */
export function evaluateCrsAndWellGeometry(params: {
  readonly crsEpsg: number;
  readonly wells: readonly WellGeometryInput[];
  readonly gridNodes: readonly SpatialSupportNode[];
  readonly sampledPoints: readonly SampledSupportPoint[];
}): L1InvariantResult {
  const title = 'Integridade de CRS EPSG, Coordenadas 3D e Geometria de Filtros';
  const violations: L1ViolationDetail[] = [];

  if (
    !Number.isInteger(params.crsEpsg) ||
    params.crsEpsg < EPSG_MIN_CODE ||
    params.crsEpsg > EPSG_MAX_CODE
  ) {
    violations.push({
      invariantId: 'INV-CRS-002',
      code: 'CRS_INVALID_EPSG',
      entityId: 'project:crs',
      field: 'crsEpsg',
      observed: formatNumber(params.crsEpsg),
      expected: `inteiro em [${EPSG_MIN_CODE}, ${EPSG_MAX_CODE}]`,
      message: `Código EPSG inválido (${formatNumber(params.crsEpsg)}); esperado inteiro entre ${EPSG_MIN_CODE} e ${EPSG_MAX_CODE}.`,
      remediation:
        'Configure um código EPSG oficial inteiro no intervalo [1024, 99999] (ex.: 31983 para SIRGAS 2000 / UTM 23S).',
    });
  }

  for (const well of params.wells) {
    const xFinite = Number.isFinite(well.x);
    const yFinite = Number.isFinite(well.y);
    const groundFinite = Number.isFinite(well.groundElevM);

    if (!xFinite) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_NON_FINITE_COORDINATE',
        entityId: well.id,
        field: 'x',
        observed: formatNumber(well.x),
        expected: 'número finito',
        message: `Coordenada X não finita no poço "${well.id}".`,
        remediation: 'Informe uma coordenada X finita em metros no CRS declarado.',
      });
    }
    if (!yFinite) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_NON_FINITE_COORDINATE',
        entityId: well.id,
        field: 'y',
        observed: formatNumber(well.y),
        expected: 'número finito',
        message: `Coordenada Y não finita no poço "${well.id}".`,
        remediation: 'Informe uma coordenada Y finita em metros no CRS declarado.',
      });
    }
    if (!groundFinite) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_NON_FINITE_COORDINATE',
        entityId: well.id,
        field: 'groundElevM',
        observed: formatNumber(well.groundElevM),
        expected: 'número finito',
        message: `Cota do terreno (groundElevM) não finita no poço "${well.id}".`,
        remediation: 'Informe a cota topográfica finita (groundElevM) do poço.',
      });
    }

    const depthValid = Number.isFinite(well.depthM) && well.depthM > 0;
    if (!depthValid) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_INVALID_WELL_DEPTH',
        entityId: well.id,
        field: 'depthM',
        observed: formatNumber(well.depthM),
        expected: '> 0 (finito)',
        message: `Profundidade inválida (${formatNumber(well.depthM)} m) no poço "${well.id}".`,
        remediation: 'Defina depthM > 0 (profundidade construtiva total do poço em metros).',
      });
    }

    const computedWellBaseElevM =
      groundFinite && depthValid ? well.groundElevM - well.depthM : undefined;

    if (well.wellBaseElevM !== undefined) {
      if (!Number.isFinite(well.wellBaseElevM)) {
        violations.push({
          invariantId: 'INV-CRS-002',
          code: 'CRS_NON_FINITE_COORDINATE',
          entityId: well.id,
          field: 'wellBaseElevM',
          observed: formatNumber(well.wellBaseElevM),
          expected: 'número finito',
          message: `Cota da base (wellBaseElevM) não finita no poço "${well.id}".`,
          remediation: 'Remova ou corrija wellBaseElevM para um número finito igual a groundElevM - depthM.',
        });
      } else if (
        computedWellBaseElevM !== undefined &&
        Math.abs(well.wellBaseElevM - computedWellBaseElevM) > GEOMETRY_EPSILON_M
      ) {
        violations.push({
          invariantId: 'INV-CRS-002',
          code: 'CRS_WELL_BASE_MISMATCH',
          entityId: well.id,
          field: 'wellBaseElevM',
          observed: formatNumber(well.wellBaseElevM),
          expected: `${formatNumber(computedWellBaseElevM)} (groundElevM - depthM)`,
          message: `Cota da base (${formatNumber(well.wellBaseElevM)} m) diverge de groundElevM - depthM (${formatNumber(computedWellBaseElevM)} m) no poço "${well.id}".`,
          remediation: 'Alinhe wellBaseElevM com groundElevM - depthM segundo o perfil construtivo do poço.',
        });
      }
    }

    const hasScreenTop = well.screenTopElevM !== undefined;
    const hasScreenBottom = well.screenBottomElevM !== undefined;

    if (hasScreenTop !== hasScreenBottom) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_INCOMPLETE_SCREEN_INTERVAL',
        entityId: well.id,
        field: hasScreenTop ? 'screenBottomElevM' : 'screenTopElevM',
        observed: hasScreenTop ? 'apenas screenTopElevM informado' : 'apenas screenBottomElevM informado',
        expected: 'ambos screenTopElevM e screenBottomElevM definidos',
        message: `Intervalo filtrante incompleto no poço "${well.id}".`,
        remediation: 'Informe simultaneamente screenTopElevM e screenBottomElevM para o trecho filtrante.',
      });
    } else if (well.screenTopElevM !== undefined && well.screenBottomElevM !== undefined) {
      const top = well.screenTopElevM;
      const bottom = well.screenBottomElevM;
      const topFinite = Number.isFinite(top);
      const bottomFinite = Number.isFinite(bottom);

      if (!topFinite) {
        violations.push({
          invariantId: 'INV-CRS-002',
          code: 'CRS_NON_FINITE_COORDINATE',
          entityId: well.id,
          field: 'screenTopElevM',
          observed: formatNumber(top),
          expected: 'número finito',
          message: `Cota superior do filtro (screenTopElevM) não finita no poço "${well.id}".`,
          remediation: 'Informe uma cota finita para screenTopElevM.',
        });
      }
      if (!bottomFinite) {
        violations.push({
          invariantId: 'INV-CRS-002',
          code: 'CRS_NON_FINITE_COORDINATE',
          entityId: well.id,
          field: 'screenBottomElevM',
          observed: formatNumber(bottom),
          expected: 'número finito',
          message: `Cota inferior do filtro (screenBottomElevM) não finita no poço "${well.id}".`,
          remediation: 'Informe uma cota finita para screenBottomElevM.',
        });
      }

      if (topFinite && bottomFinite) {
        if (top <= bottom) {
          violations.push({
            invariantId: 'INV-CRS-002',
            code: 'CRS_SCREEN_ORDER_INVERTED',
            entityId: well.id,
            field: 'screenTopElevM,screenBottomElevM',
            observed: `screenTopElevM=${formatNumber(top)}, screenBottomElevM=${formatNumber(bottom)}`,
            expected: 'screenTopElevM > screenBottomElevM',
            message: `Ordem geométrica invertida ou nula do filtro no poço "${well.id}" (${formatNumber(top)} <= ${formatNumber(bottom)}).`,
            remediation: 'Garanta que a cota superior do filtro seja estritamente maior que a cota inferior (screenTopElevM > screenBottomElevM).',
          });
        }

        if (computedWellBaseElevM !== undefined && bottom + GEOMETRY_EPSILON_M < computedWellBaseElevM) {
          violations.push({
            invariantId: 'INV-CRS-002',
            code: 'CRS_SCREEN_BELOW_WELL_BASE',
            entityId: well.id,
            field: 'screenBottomElevM',
            observed: formatNumber(bottom),
            expected: `>= ${formatNumber(computedWellBaseElevM)} (groundElevM - depthM)`,
            message: `Base do filtro (${formatNumber(bottom)} m) está abaixo do fundo do poço (${formatNumber(computedWellBaseElevM)} m) em "${well.id}".`,
            remediation: 'Ajuste screenBottomElevM ou depthM para satisfazer screenBottomElevM >= groundElevM - depthM.',
          });
        }

        if (groundFinite && top - GEOMETRY_EPSILON_M > well.groundElevM) {
          violations.push({
            invariantId: 'INV-CRS-002',
            code: 'CRS_SCREEN_ABOVE_GROUND',
            entityId: well.id,
            field: 'screenTopElevM',
            observed: formatNumber(top),
            expected: `<= ${formatNumber(well.groundElevM)} (groundElevM)`,
            message: `Topo do filtro (${formatNumber(top)} m) excede a cota do terreno (${formatNumber(well.groundElevM)} m) no poço "${well.id}".`,
            remediation: 'Ajuste screenTopElevM para cota igual ou inferior à superfície do terreno (groundElevM).',
          });
        }
      }
    }
  }

  for (const node of params.gridNodes) {
    if (
      !Number.isFinite(node.x) ||
      !Number.isFinite(node.y) ||
      (node.z !== undefined && !Number.isFinite(node.z))
    ) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_NON_FINITE_COORDINATE',
        entityId: node.nodeId,
        field: 'x,y,z',
        observed: `(${formatNumber(node.x)}, ${formatNumber(node.y)}${node.z !== undefined ? `, ${formatNumber(node.z)}` : ''})`,
        expected: 'coordenadas finitas',
        message: `Nó de malha "${node.nodeId}" possui coordenada não finita.`,
        remediation: 'Corrija as coordenadas (x, y, z) do nó de malha para números finitos.',
      });
    }
  }

  for (const pt of params.sampledPoints) {
    if (
      !Number.isFinite(pt.x) ||
      !Number.isFinite(pt.y) ||
      (pt.z !== undefined && !Number.isFinite(pt.z))
    ) {
      violations.push({
        invariantId: 'INV-CRS-002',
        code: 'CRS_NON_FINITE_COORDINATE',
        entityId: pt.id,
        field: 'x,y,z',
        observed: `(${formatNumber(pt.x)}, ${formatNumber(pt.y)}${pt.z !== undefined ? `, ${formatNumber(pt.z)}` : ''})`,
        expected: 'coordenadas finitas',
        message: `Ponto amostral "${pt.id}" possui coordenada não finita.`,
        remediation: 'Corrija as coordenadas (x, y, z) do ponto amostral para números finitos.',
      });
    }
  }

  const checkedCount =
    1 + params.wells.length + params.gridNodes.length + params.sampledPoints.length;
  const verdict: L1Verdict = violations.length === 0 ? 'passed' : 'violated';

  return {
    invariantId: 'INV-CRS-002',
    title,
    verdict,
    blocking: verdict === 'violated',
    checkedCount,
    violationCount: violations.length,
    summary:
      violations.length === 0
        ? `EPSG:${params.crsEpsg} válido e ${checkedCount - 1} entidade(s) espacial(is) com geometria íntegra.`
        : `${violations.length} violação(ões) de CRS/geometria detectada(s) em ${checkedCount} verificação(ões).`,
    violations,
  };
}

/**
 * INV-ND-003: Censored (<LD / <LQ) readings must declare a positive finite detectionLimit
 * and must never be silently masked as zero.
 */
export function evaluateCensoredReadings(
  observations: readonly AnalyticalObservationInput[],
): L1InvariantResult {
  const title = 'Censura Analítica (<LD / <LQ sem Mascaramento por Zero)';
  if (observations.length === 0) {
    return {
      invariantId: 'INV-ND-003',
      title,
      verdict: 'not_applicable',
      blocking: false,
      checkedCount: 0,
      violationCount: 0,
      summary: 'Nenhuma observação analítica informada para verificação de censura <LD.',
      violations: [],
    };
  }

  const violations: L1ViolationDetail[] = [];

  for (const obs of observations) {
    if (obs.belowDetectionLimit === true) {
      const hasValidLd =
        obs.detectionLimit !== undefined &&
        Number.isFinite(obs.detectionLimit) &&
        obs.detectionLimit > 0;

      if (!hasValidLd) {
        violations.push({
          invariantId: 'INV-ND-003',
          code: 'ND_MISSING_OR_INVALID_DETECTION_LIMIT',
          entityId: obs.id,
          field: 'detectionLimit',
          observed:
            obs.detectionLimit === undefined ? 'undefined' : formatNumber(obs.detectionLimit),
          expected: '> 0 (finito)',
          message: `Leitura censurada (<LD) "${obs.id}" sem detectionLimit finito e positivo.`,
          remediation:
            'Informe o limite de detecção/quantificação do método analítico (detectionLimit > 0) na leitura censurada.',
        });
      }

      if (obs.concentration === 0) {
        violations.push({
          invariantId: 'INV-ND-003',
          code: 'ND_SILENT_ZERO_MASKING',
          entityId: obs.id,
          field: 'concentration',
          observed: '0',
          expected: '> 0 e <= detectionLimit (sem mascaramento silencioso como 0)',
          message: `Leitura censurada (<LD) "${obs.id}" mascarada silenciosamente como zero.`,
          remediation:
            'Nunca substitua leituras <LD por 0. Registre o valor positivo de referência censurada (ex.: detectionLimit ou 0.5 * detectionLimit) mantendo belowDetectionLimit=true.',
        });
      } else if (!Number.isFinite(obs.concentration) || obs.concentration < 0) {
        violations.push({
          invariantId: 'INV-ND-003',
          code: 'ND_INVALID_CENSORED_CONCENTRATION',
          entityId: obs.id,
          field: 'concentration',
          observed: formatNumber(obs.concentration),
          expected: '> 0 e <= detectionLimit (finito)',
          message: `Leitura censurada (<LD) "${obs.id}" com concentração inválida (${formatNumber(obs.concentration)}).`,
          remediation:
            'Informe uma concentração finita estritamente positiva e <= detectionLimit para a leitura censurada.',
        });
      } else if (
        obs.detectionLimit !== undefined &&
        hasValidLd &&
        obs.concentration > obs.detectionLimit + GEOMETRY_EPSILON_M
      ) {
        violations.push({
          invariantId: 'INV-ND-003',
          code: 'ND_CONCENTRATION_EXCEEDS_DETECTION_LIMIT',
          entityId: obs.id,
          field: 'concentration',
          observed: formatNumber(obs.concentration),
          expected: `<= ${formatNumber(obs.detectionLimit)} (detectionLimit)`,
          message: `Leitura marcada como <LD ("${obs.id}") possui concentração (${formatNumber(obs.concentration)}) maior que detectionLimit (${formatNumber(obs.detectionLimit)}).`,
          remediation:
            'Se a substância foi quantificada acima do LD, defina belowDetectionLimit=false; caso contrário, mantenha concentration <= detectionLimit.',
        });
      }
    } else if (
      obs.detectionLimit !== undefined &&
      (!Number.isFinite(obs.detectionLimit) || obs.detectionLimit <= 0)
    ) {
      violations.push({
        invariantId: 'INV-ND-003',
        code: 'ND_INVALID_DETECTION_LIMIT',
        entityId: obs.id,
        field: 'detectionLimit',
        observed: formatNumber(obs.detectionLimit),
        expected: '> 0 (finito)',
        message: `Limite de detecção inválido (${formatNumber(obs.detectionLimit)}) na observação "${obs.id}".`,
        remediation: 'Informe detectionLimit finito e estritamente positivo ou omita o campo se indisponível.',
      });
    }
  }

  const verdict: L1Verdict = violations.length === 0 ? 'passed' : 'violated';
  return {
    invariantId: 'INV-ND-003',
    title,
    verdict,
    blocking: verdict === 'violated',
    checkedCount: observations.length,
    violationCount: violations.length,
    summary:
      violations.length === 0
        ? `${observations.length} observação(ões) verificada(s) sem mascaramento silencioso de leituras <LD.`
        : `${violations.length} violação(ões) de censura analítica (<LD) detectada(s).`,
    violations,
  };
}

interface ValidGradientCandidate {
  readonly id: string;
  readonly aquiferUnit?: string;
  readonly x: number;
  readonly y: number;
  readonly headElevM: number;
}

/**
 * INV-HYD-004: Hydraulic head within physical borehole bounds
 * (wellBaseElevM <= headElevM <= groundElevM + maxArtesianHeadAboveGroundM)
 * and pairwise horizontal hydraulic gradient anomaly detection (> maxHydraulicGradient
 * between wells separated by >= minGradientPairDistanceM).
 */
export function evaluateHydrogeologicalConsistency(
  wells: readonly WellGeometryInput[],
  options?: PhysicalGateOptions,
): L1InvariantResult {
  const title = 'Consistência Hidrogeológica de Carga Hidráulica e Gradiente';
  const maxArtesian =
    options?.maxArtesianHeadAboveGroundM ??
    DEFAULT_PHYSICAL_GATE_OPTIONS.maxArtesianHeadAboveGroundM;
  const maxGradient =
    options?.maxHydraulicGradient ?? DEFAULT_PHYSICAL_GATE_OPTIONS.maxHydraulicGradient;
  const minPairDist =
    options?.minGradientPairDistanceM ?? DEFAULT_PHYSICAL_GATE_OPTIONS.minGradientPairDistanceM;

  const violations: L1ViolationDetail[] = [];

  if (!Number.isFinite(maxArtesian) || maxArtesian < 0) {
    violations.push({
      invariantId: 'INV-HYD-004',
      code: 'HYD_INVALID_OPTION',
      entityId: 'options:hydrogeology',
      field: 'maxArtesianHeadAboveGroundM',
      observed: formatNumber(maxArtesian),
      expected: '>= 0 (finito)',
      message: `Parâmetro maxArtesianHeadAboveGroundM inválido (${formatNumber(maxArtesian)}).`,
      remediation: 'Configure maxArtesianHeadAboveGroundM como número finito >= 0 (padrão 20 m).',
    });
  }
  if (!Number.isFinite(maxGradient) || maxGradient <= 0) {
    violations.push({
      invariantId: 'INV-HYD-004',
      code: 'HYD_INVALID_OPTION',
      entityId: 'options:hydrogeology',
      field: 'maxHydraulicGradient',
      observed: formatNumber(maxGradient),
      expected: '> 0 (finito)',
      message: `Parâmetro maxHydraulicGradient inválido (${formatNumber(maxGradient)}).`,
      remediation: 'Configure maxHydraulicGradient como número finito > 0 (padrão 0.5 m/m).',
    });
  }
  if (!Number.isFinite(minPairDist) || minPairDist <= 0) {
    violations.push({
      invariantId: 'INV-HYD-004',
      code: 'HYD_INVALID_OPTION',
      entityId: 'options:hydrogeology',
      field: 'minGradientPairDistanceM',
      observed: formatNumber(minPairDist),
      expected: '> 0 (finito)',
      message: `Parâmetro minGradientPairDistanceM inválido (${formatNumber(minPairDist)}).`,
      remediation: 'Configure minGradientPairDistanceM como número finito > 0 (padrão 2 m).',
    });
  }

  const wellsWithHead = wells.filter((w) => w.headElevM !== undefined);

  if (wellsWithHead.length === 0 && violations.length === 0) {
    return {
      invariantId: 'INV-HYD-004',
      title,
      verdict: 'not_applicable',
      blocking: false,
      checkedCount: 0,
      violationCount: 0,
      summary: 'Nenhum poço piezométrico com carga hidráulica (headElevM) informada.',
      violations: [],
    };
  }

  const gradientCandidates: ValidGradientCandidate[] = [];

  for (const well of wellsWithHead) {
    const head = well.headElevM;
    if (head === undefined) {
      continue;
    }

    if (!Number.isFinite(head)) {
      violations.push({
        invariantId: 'INV-HYD-004',
        code: 'HYD_NON_FINITE_HEAD',
        entityId: well.id,
        field: 'headElevM',
        observed: formatNumber(head),
        expected: 'número finito',
        message: `Carga hidráulica (headElevM) não finita no poço "${well.id}".`,
        remediation: 'Informe a cota piezométrica (headElevM) finita em metros.',
      });
      continue;
    }

    const baseElevM =
      well.wellBaseElevM !== undefined ? well.wellBaseElevM : well.groundElevM - well.depthM;
    const validDatum =
      Number.isFinite(well.groundElevM) &&
      Number.isFinite(baseElevM) &&
      Number.isFinite(well.depthM) &&
      well.depthM > 0;

    if (!validDatum) {
      violations.push({
        invariantId: 'INV-HYD-004',
        code: 'HYD_INVALID_WELL_REFERENCE_DATUM',
        entityId: well.id,
        field: 'groundElevM,depthM',
        observed: `groundElevM=${formatNumber(well.groundElevM)}, depthM=${formatNumber(well.depthM)}, wellBaseElevM=${formatNumber(baseElevM)}`,
        expected: 'referencial finito com depthM > 0',
        message: `Referencial altimétrico inválido no poço "${well.id}" impede validação do domínio hidráulico.`,
        remediation: 'Corrija groundElevM, depthM (> 0) e wellBaseElevM do poço.',
      });
    } else if (Number.isFinite(maxArtesian) && maxArtesian >= 0) {
      if (head + GEOMETRY_EPSILON_M < baseElevM) {
        violations.push({
          invariantId: 'INV-HYD-004',
          code: 'HYD_HEAD_BELOW_WELL_BASE',
          entityId: well.id,
          field: 'headElevM',
          observed: formatNumber(head),
          expected: `>= ${formatNumber(baseElevM)} (wellBaseElevM)`,
          message: `Carga hidráulica (${formatNumber(head)} m) abaixo da base do poço (${formatNumber(baseElevM)} m) em "${well.id}".`,
          remediation:
            'Verifique erro de sinal, datum topográfico ou poço seco; headElevM deve satisfazer headElevM >= wellBaseElevM.',
        });
      }
      const ceilingElevM = well.groundElevM + maxArtesian;
      if (head - GEOMETRY_EPSILON_M > ceilingElevM) {
        violations.push({
          invariantId: 'INV-HYD-004',
          code: 'HYD_HEAD_EXCEEDS_ARTESIAN_CEILING',
          entityId: well.id,
          field: 'headElevM',
          observed: formatNumber(head),
          expected: `<= ${formatNumber(ceilingElevM)} (groundElevM + ${formatNumber(maxArtesian)})`,
          message: `Carga hidráulica (${formatNumber(head)} m) excede o teto físico artesiano (${formatNumber(ceilingElevM)} m) no poço "${well.id}".`,
          remediation: `Revise a referência altimétrica da medição de nível d'água em "${well.id}" (limite físico: groundElevM + ${formatNumber(maxArtesian)} m).`,
        });
      }
    }

    if (Number.isFinite(well.x) && Number.isFinite(well.y)) {
      gradientCandidates.push({
        id: well.id,
        ...(well.aquiferUnit !== undefined ? { aquiferUnit: well.aquiferUnit } : {}),
        x: well.x,
        y: well.y,
        headElevM: head,
      });
    }
  }

  let pairChecks = 0;
  if (
    Number.isFinite(maxGradient) &&
    maxGradient > 0 &&
    Number.isFinite(minPairDist) &&
    minPairDist > 0
  ) {
    for (let i = 0; i < gradientCandidates.length; i += 1) {
      const wellA = gradientCandidates[i];
      if (wellA === undefined) {
        continue;
      }
      for (let j = i + 1; j < gradientCandidates.length; j += 1) {
        const wellB = gradientCandidates[j];
        if (wellB === undefined) {
          continue;
        }
        if (
          wellA.aquiferUnit !== undefined &&
          wellB.aquiferUnit !== undefined &&
          wellA.aquiferUnit !== wellB.aquiferUnit
        ) {
          continue;
        }
        const distM = Math.hypot(wellA.x - wellB.x, wellA.y - wellB.y);
        if (distM + GEOMETRY_EPSILON_M < minPairDist) {
          continue;
        }
        pairChecks += 1;
        const deltaHeadM = Math.abs(wellA.headElevM - wellB.headElevM);
        const gradient = deltaHeadM / distM;
        if (gradient > maxGradient + RATIO_EPSILON) {
          violations.push({
            invariantId: 'INV-HYD-004',
            code: 'HYD_ANOMALOUS_HYDRAULIC_GRADIENT',
            entityId: `${wellA.id}<->${wellB.id}`,
            field: 'headElevM',
            observed: `${gradient.toFixed(4)} m/m (|Δh|=${deltaHeadM.toFixed(3)} m, d=${distM.toFixed(3)} m)`,
            expected: `<= ${formatNumber(maxGradient)} m/m`,
            message: `Gradiente hidráulico anômalo (${gradient.toFixed(4)} m/m > ${formatNumber(maxGradient)} m/m) entre "${wellA.id}" e "${wellB.id}" (distância ${distM.toFixed(2)} m).`,
            remediation:
              'Investigue erro de nivelamento topográfico, inversão de unidades, bombeamento não estacionário ou desconexão de unidades aquíferas (informe aquiferUnit se forem aquíferos isolados).',
          });
        }
      }
    }
  }

  const checkedCount = wellsWithHead.length + pairChecks;
  const verdict: L1Verdict = violations.length === 0 ? 'passed' : 'violated';

  return {
    invariantId: 'INV-HYD-004',
    title,
    verdict,
    blocking: verdict === 'violated',
    checkedCount,
    violationCount: violations.length,
    summary:
      violations.length === 0
        ? `${wellsWithHead.length} poço(s) e ${pairChecks} par(es) piezométrico(s) dentro do domínio hidrogeológico físico.`
        : `${violations.length} inconsistência(s) hidrogeológica(s) detectada(s) em ${wellsWithHead.length} poço(s).`,
    violations,
  };
}

/**
 * INV-MASS-005: 4D mass balance conservation per partition & substance:
 * |initialKg + inflowKg - outflowKg - decayKg - finalKg| / max(1, |initialKg| + |inflowKg|) <= relativeTolerance
 * and finalKg >= 0.
 */
export function evaluateMassBalance4D(
  massBalances: readonly MassBalanceWindow4D[],
  options?: PhysicalGateOptions,
): L1InvariantResult {
  const title = 'Conservação de Balanço de Massa 4D por Partição';
  if (massBalances.length === 0) {
    return {
      invariantId: 'INV-MASS-005',
      title,
      verdict: 'not_applicable',
      blocking: false,
      checkedCount: 0,
      violationCount: 0,
      summary: 'Nenhuma janela de balanço de massa 4D informada para verificação.',
      violations: [],
    };
  }

  const defaultTolerance =
    options?.massBalanceRelativeTolerance ??
    DEFAULT_PHYSICAL_GATE_OPTIONS.massBalanceRelativeTolerance;
  const violations: L1ViolationDetail[] = [];

  for (let idx = 0; idx < massBalances.length; idx += 1) {
    const window4d = massBalances[idx];
    if (window4d === undefined) {
      continue;
    }
    const entityId =
      window4d.id ?? `${window4d.partitionId}:${window4d.substanceKey}#${idx + 1}`;

    const startMs = Date.parse(window4d.windowStartIso);
    const endMs = Date.parse(window4d.windowEndIso);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
      violations.push({
        invariantId: 'INV-MASS-005',
        code: 'MASS_INVALID_TIME_WINDOW',
        entityId,
        field: 'windowStartIso,windowEndIso',
        observed: `${window4d.windowStartIso} -> ${window4d.windowEndIso}`,
        expected: 'ISO-8601 válido com windowEndIso >= windowStartIso',
        message: `Janela temporal 4D inválida em "${entityId}".`,
        remediation:
          'Informe timestamps ISO-8601 válidos garantindo windowEndIso >= windowStartIso.',
      });
    }

    const tolerance = window4d.relativeTolerance ?? defaultTolerance;
    const toleranceValid = Number.isFinite(tolerance) && tolerance >= 0;
    if (!toleranceValid) {
      violations.push({
        invariantId: 'INV-MASS-005',
        code: 'MASS_INVALID_TOLERANCE',
        entityId,
        field: 'relativeTolerance',
        observed: formatNumber(tolerance),
        expected: '>= 0 (finito, padrão 0.001)',
        message: `Tolerância relativa de balanço de massa inválida (${formatNumber(tolerance)}) em "${entityId}".`,
        remediation: 'Defina relativeTolerance como número finito >= 0 (ex.: 0.001).',
      });
    }

    const terms: readonly (readonly [string, number])[] = [
      ['initialKg', window4d.initialKg],
      ['inflowKg', window4d.inflowKg],
      ['outflowKg', window4d.outflowKg],
      ['decayKg', window4d.decayKg],
      ['finalKg', window4d.finalKg],
    ];
    let allTermsFinite = true;
    for (const [field, val] of terms) {
      if (!Number.isFinite(val)) {
        allTermsFinite = false;
        violations.push({
          invariantId: 'INV-MASS-005',
          code: 'MASS_NON_FINITE_TERM',
          entityId,
          field,
          observed: formatNumber(val),
          expected: 'número finito (kg)',
          message: `Termo de massa "${field}" não finito em "${entityId}".`,
          remediation: `Corrija "${field}" para um valor finito em kg na partição "${window4d.partitionId}".`,
        });
      }
    }

    if (!allTermsFinite) {
      continue;
    }

    if (window4d.initialKg < 0) {
      violations.push({
        invariantId: 'INV-MASS-005',
        code: 'MASS_NEGATIVE_INITIAL_STOCK',
        entityId,
        field: 'initialKg',
        observed: `${formatNumber(window4d.initialKg)} kg`,
        expected: '>= 0 kg',
        message: `Estoque inicial negativo (${formatNumber(window4d.initialKg)} kg) na partição "${window4d.partitionId}".`,
        remediation: 'Corrija initialKg para um valor >= 0 kg.',
      });
    }

    if (window4d.finalKg < 0) {
      violations.push({
        invariantId: 'INV-MASS-005',
        code: 'MASS_NEGATIVE_FINAL_STOCK',
        entityId,
        field: 'finalKg',
        observed: `${formatNumber(window4d.finalKg)} kg`,
        expected: '>= 0 kg',
        message: `Estoque final negativo (${formatNumber(window4d.finalKg)} kg) fisicamente impossível na partição "${window4d.partitionId}".`,
        remediation:
          'Revise fluxos de saída/decaimento ou inventário da partição; finalKg deve ser >= 0 kg.',
      });
    }

    if (toleranceValid) {
      const residualKg =
        window4d.initialKg +
        window4d.inflowKg -
        window4d.outflowKg -
        window4d.decayKg -
        window4d.finalKg;
      const normalizerKg = Math.max(
        1,
        Math.abs(window4d.initialKg) + Math.abs(window4d.inflowKg),
      );
      const relativeError = Math.abs(residualKg) / normalizerKg;

      if (relativeError > tolerance + RATIO_EPSILON) {
        violations.push({
          invariantId: 'INV-MASS-005',
          code: 'MASS_BALANCE_RESIDUAL_EXCEEDED',
          entityId,
          field: 'initialKg,inflowKg,outflowKg,decayKg,finalKg',
          observed: `erroRelativo=${relativeError.toFixed(6)} (resíduo=${residualKg.toFixed(4)} kg, base=${normalizerKg.toFixed(4)} kg)`,
          expected: `<= ${formatNumber(tolerance)}`,
          message: `Violação de conservação de massa 4D em "${entityId}": erro relativo ${relativeError.toFixed(6)} excede tolerância ${formatNumber(tolerance)} (resíduo ${residualKg.toFixed(4)} kg).`,
          remediation:
            'Reconcilie entradas (inflowKg), saídas (outflowKg), atenuação/reação (decayKg) e estoque final (finalKg) na partição para fechar o balanço dentro da tolerância.',
        });
      }
    }
  }

  const verdict: L1Verdict = violations.length === 0 ? 'passed' : 'violated';
  return {
    invariantId: 'INV-MASS-005',
    title,
    verdict,
    blocking: verdict === 'violated',
    checkedCount: massBalances.length,
    violationCount: violations.length,
    summary:
      violations.length === 0
        ? `${massBalances.length} janela(s) de balanço de massa 4D fechada(s) dentro da tolerância física.`
        : `${violations.length} violação(ões) de conservação de massa 4D em ${massBalances.length} janela(s).`,
    violations,
  };
}

/**
 * INV-KRIG-006: Logical Shadow Zone mask (Anti-Magic-Jump).
 * Flags every spatial grid node whose minimum Euclidean distance to sampled support
 * points exceeds maxSupportRadiusM (default 30 m). Masking does not block sealing
 * because explicitly disclosing unsupported zones is the compliant scientific state.
 */
export function evaluateLogicalShadowMask(params: {
  readonly gridNodes: readonly SpatialSupportNode[];
  readonly sampledPoints: readonly SampledSupportPoint[];
  readonly options?: PhysicalGateOptions;
}): LogicalShadowMaskEvaluation {
  const title = 'Máscara de Zona de Sombra Lógica (Suporte Amostral Espacial)';
  const maxSupportRadiusM =
    params.options?.maxSupportRadiusM ?? DEFAULT_PHYSICAL_GATE_OPTIONS.maxSupportRadiusM;

  if (!Number.isFinite(maxSupportRadiusM) || maxSupportRadiusM <= 0) {
    const violation: L1ViolationDetail = {
      invariantId: 'INV-KRIG-006',
      code: 'KRIG_INVALID_SUPPORT_RADIUS',
      entityId: 'options:kriging',
      field: 'maxSupportRadiusM',
      observed: formatNumber(maxSupportRadiusM),
      expected: '> 0 (finito, padrão 30 m)',
      message: `Raio máximo de suporte amostral inválido (${formatNumber(maxSupportRadiusM)} m).`,
      remediation: 'Defina maxSupportRadiusM como número finito > 0 em metros (padrão 30 m).',
    };
    return {
      result: {
        invariantId: 'INV-KRIG-006',
        title,
        verdict: 'violated',
        blocking: true,
        checkedCount: 1,
        violationCount: 1,
        summary: 'Configuração inválida de maxSupportRadiusM bloqueia a máscara de Zona de Sombra Lógica.',
        violations: [violation],
      },
      shadowedNodeIds: [],
      shadowRatioPct: 0,
      evaluatedGridNodes: 0,
    };
  }

  if (params.gridNodes.length === 0) {
    return {
      result: {
        invariantId: 'INV-KRIG-006',
        title,
        verdict: 'not_applicable',
        blocking: false,
        checkedCount: 0,
        violationCount: 0,
        summary: 'Nenhum nó de malha espacial informado para cálculo de Zona de Sombra Lógica.',
        violations: [],
      },
      shadowedNodeIds: [],
      shadowRatioPct: 0,
      evaluatedGridNodes: 0,
    };
  }

  const validSampledPoints = params.sampledPoints.filter(
    (pt) =>
      Number.isFinite(pt.x) &&
      Number.isFinite(pt.y) &&
      (pt.z === undefined || Number.isFinite(pt.z)),
  );

  const shadowedNodeIds: string[] = [];

  for (const node of params.gridNodes) {
    const nodeFinite =
      Number.isFinite(node.x) &&
      Number.isFinite(node.y) &&
      (node.z === undefined || Number.isFinite(node.z));

    if (!nodeFinite) {
      shadowedNodeIds.push(node.nodeId);
      continue;
    }

    let minDist = Number.POSITIVE_INFINITY;
    for (const pt of validSampledPoints) {
      const dist =
        node.z !== undefined && pt.z !== undefined
          ? Math.hypot(node.x - pt.x, node.y - pt.y, node.z - pt.z)
          : Math.hypot(node.x - pt.x, node.y - pt.y);
      if (dist < minDist) {
        minDist = dist;
      }
    }

    if (minDist > maxSupportRadiusM + GEOMETRY_EPSILON_M) {
      shadowedNodeIds.push(node.nodeId);
    }
  }

  const shadowRatioPct = Number(
    ((shadowedNodeIds.length / params.gridNodes.length) * 100).toFixed(2),
  );
  const verdict: L1Verdict =
    shadowedNodeIds.length > 0 ? 'logical_shadow_masked' : 'passed';

  return {
    result: {
      invariantId: 'INV-KRIG-006',
      title,
      verdict,
      blocking: false,
      checkedCount: params.gridNodes.length,
      violationCount: 0,
      summary:
        shadowedNodeIds.length > 0
          ? `${shadowedNodeIds.length}/${params.gridNodes.length} nó(s) (${shadowRatioPct}%) acima do raio de suporte de ${formatNumber(maxSupportRadiusM)} m mascarado(s) como Zona de Sombra Lógica.`
          : `Todos os ${params.gridNodes.length} nós da malha possuem suporte amostral dentro de ${formatNumber(maxSupportRadiusM)} m.`,
      violations: [],
    },
    shadowedNodeIds,
    shadowRatioPct,
    evaluatedGridNodes: params.gridNodes.length,
  };
}

function resolveEffectiveSampledPoints(
  input: PhysicalGateInput,
): readonly SampledSupportPoint[] {
  if (input.sampledPoints !== undefined) {
    return input.sampledPoints;
  }
  const wells = input.wells ?? [];
  const observations = input.observations ?? [];
  if (wells.length === 0 || observations.length === 0) {
    return [];
  }
  const sampledElementIds = new Set<string>();
  for (const obs of observations) {
    if (obs.elementId !== undefined) {
      sampledElementIds.add(obs.elementId);
    }
  }
  if (sampledElementIds.size === 0) {
    return [];
  }
  const derived: SampledSupportPoint[] = [];
  for (const well of wells) {
    if (sampledElementIds.has(well.id)) {
      derived.push({
        id: well.id,
        x: well.x,
        y: well.y,
      });
    }
  }
  return derived;
}

export function formatPhysicalGateAgentGuidance(params: {
  readonly sealingAllowed: boolean;
  readonly blockingCodes: readonly L1InvariantId[];
  readonly results: readonly L1InvariantResult[];
  readonly shadowedNodeIds: readonly string[];
  readonly shadowRatioPct: number;
  readonly evaluatedGridNodes: number;
}): string {
  const lines: string[] = [];

  if (params.sealingAllowed) {
    if (params.shadowedNodeIds.length > 0) {
      lines.push('GATE_STATUS: SEALING_ALLOWED_WITH_LOGICAL_SHADOW_MASK');
      lines.push('BLOCKING_INVARIANTS: NONE');
      lines.push(
        `SHADOW_ZONE: ${params.shadowedNodeIds.length}/${params.evaluatedGridNodes} nós (${params.shadowRatioPct}%) mascarados por INV-KRIG-006 [${params.shadowedNodeIds.join(', ')}].`,
      );
      lines.push(
        'GUIDANCE: Selagem de Autodeclaração ISO 14021 liberada com máscara ativa de Zona de Sombra Lógica. Não extrapole estimativas nos nós mascarados; adicione amostragem em campo para ampliar o suporte espacial.',
      );
    } else {
      lines.push('GATE_STATUS: SEALING_ALLOWED');
      lines.push('BLOCKING_INVARIANTS: NONE');
      lines.push(
        'GUIDANCE: Todos os invariantes físicos L1 aplicáveis foram aprovados sem violações bloqueantes. Pacote apto para selagem de Autodeclaração ISO 14021.',
      );
    }
    return lines.join('\n');
  }

  const allViolations: L1ViolationDetail[] = [];
  for (const res of params.results) {
    for (const v of res.violations) {
      allViolations.push(v);
    }
  }

  lines.push('GATE_STATUS: SEALING_BLOCKED');
  lines.push(`BLOCKING_INVARIANTS: ${params.blockingCodes.join(', ')}`);
  lines.push(`TOTAL_VIOLATIONS: ${allViolations.length}`);
  lines.push('REMEDIATION_STEPS:');

  for (let i = 0; i < allViolations.length; i += 1) {
    const v = allViolations[i];
    if (v === undefined) {
      continue;
    }
    lines.push(
      `${i + 1}. [${v.invariantId} / ${v.code}] entidade=${v.entityId} campo=${v.field} | observado=${v.observed} | esperado=${v.expected} | acao=${v.remediation}`,
    );
  }

  if (params.shadowedNodeIds.length > 0) {
    lines.push(
      `SHADOW_ZONE_ADVISORY: ${params.shadowedNodeIds.length}/${params.evaluatedGridNodes} nós (${params.shadowRatioPct}%) mascarados por INV-KRIG-006 [${params.shadowedNodeIds.join(', ')}].`,
    );
  }

  return lines.join('\n');
}

/**
 * Evaluates all 6 L1 physical invariants (INV-DIM-001 through INV-KRIG-006)
 * and produces a deterministic sealing gate verdict with human- and agent-readable guidance.
 */
export function evaluatePhysicalSealingGate(
  input: PhysicalGateInput,
): PhysicalSealingGateReport {
  const observations = input.observations ?? [];
  const wells = input.wells ?? [];
  const massBalances = input.massBalances ?? [];
  const gridNodes = input.gridNodes ?? [];
  const explicitSampledPoints = input.sampledPoints ?? [];
  const effectiveSampledPoints = resolveEffectiveSampledPoints(input);

  const dimResult = evaluateDimensionalCoherence(observations);
  const crsResult = evaluateCrsAndWellGeometry({
    crsEpsg: input.crsEpsg,
    wells,
    gridNodes,
    sampledPoints: explicitSampledPoints,
  });
  const ndResult = evaluateCensoredReadings(observations);
  const hydResult = evaluateHydrogeologicalConsistency(wells, input.options);
  const massResult = evaluateMassBalance4D(massBalances, input.options);
  const krigEval = evaluateLogicalShadowMask({
    gridNodes,
    sampledPoints: effectiveSampledPoints,
    ...(input.options !== undefined ? { options: input.options } : {}),
  });

  const mutableResults: L1InvariantResult[] = [
    dimResult,
    crsResult,
    ndResult,
    hydResult,
    massResult,
    krigEval.result,
  ];

  const syntheticObs = observations.filter((obs) => obs.dataOrigin === 'synthetic_demo');
  const hasOriginInput =
    input.epistemicClass !== undefined ||
    input.syntheticDemoContaminated === true ||
    syntheticObs.length > 0;

  if (hasOriginInput) {
    const origViolations: L1ViolationDetail[] = [];
    if (input.epistemicClass === 'SANDBOX_DEMO' || input.syntheticDemoContaminated === true) {
      origViolations.push({
        invariantId: 'INV-ORIG-008',
        code: 'SYNTHETIC_DEMO_CONTAMINATION',
        entityId: input.projectId ?? 'project:root',
        field: 'epistemicClass',
        observed: input.epistemicClass ?? 'synthetic_demo_contaminated',
        expected: 'REAL_PROJECT_DRAFT ou CUSTODY_CANDIDATE sem dados sintéticos',
        message: 'Projeto classificado como SANDBOX_DEMO ou contaminado por dados demonstrativos não pode ser selado.',
        remediation: 'Execute stripDemoToCleanBlueprint e importe medições reais antes da selagem ISO 14021.',
      });
    }
    for (const obs of syntheticObs) {
      origViolations.push({
        invariantId: 'INV-ORIG-008',
        code: 'SYNTHETIC_DEMO_CONTAMINATION',
        entityId: obs.id,
        field: 'dataOrigin',
        observed: 'synthetic_demo',
        expected: 'field_measured ou lab_edd_merkle',
        message: `Observação "${obs.id}" possui origem synthetic_demo e bloqueia selagem oficial.`,
        remediation: 'Remova observações demonstrativas e substitua por laudos reais verificados.',
      });
    }
    const origVerdict: L1Verdict = origViolations.length === 0 ? 'passed' : 'violated';
    mutableResults.push({
      invariantId: 'INV-ORIG-008',
      title: 'Barreira Epistêmica Anti-Contaminação Demo/Sintético',
      verdict: origVerdict,
      blocking: origVerdict === 'violated',
      checkedCount: 1 + observations.length,
      violationCount: origViolations.length,
      summary:
        origViolations.length === 0
          ? 'Nenhuma contaminação por dados demonstrativos/sintéticos detectada.'
          : `${origViolations.length} violação(ões) de origem epistêmica (SYNTHETIC_DEMO_CONTAMINATION).`,
      violations: origViolations,
    });
  }

  if (Array.isArray(input.activeCartridges) && input.activeCartridges.length > 0) {
    const stack = resolveActiveCartridgeStack(
      input.activeCartridges,
      input.asOfUtc ?? '2026-12-03T00:00:00Z',
    );
    const cartViolations: L1ViolationDetail[] = stack.conflicts.map((conflict) => ({
      invariantId: 'INV-CART-009',
      code: 'CARTRIDGE_CONFLICT_ABSTAIN',
      entityId: conflict.namespace,
      field: 'activeCartridges',
      observed: `${conflict.scope}:${conflict.priority}=[${conflict.conflictingCartridgeIds.join(', ')}]`,
      expected: 'vencedor único por namespace sem conflito de precedência',
      message: `Conflito não resolvido no namespace "${conflict.namespace}" entre cartuchos [${conflict.conflictingCartridgeIds.join(', ')}].`,
      remediation: 'Resolva a ambiguidade ajustando escopo, prioridade ou vigência temporal dos cartuchos.',
    }));
    const cartVerdict: L1Verdict =
      stack.failClosedAbstain || cartViolations.length > 0 ? 'violated' : 'passed';
    mutableResults.push({
      invariantId: 'INV-CART-009',
      title: 'Coerência Temporal e Precedência de Cartuchos Ativos',
      verdict: cartVerdict,
      blocking: cartVerdict === 'violated',
      checkedCount: input.activeCartridges.length,
      violationCount: cartViolations.length,
      summary:
        cartVerdict === 'passed'
          ? `${stack.effectiveCartridges.length} cartucho(s) ativo(s) resolvido(s) sem conflitos.`
          : `${cartViolations.length} conflito(s) de cartucho ativo bloqueando selagem (fail-closed abstain).`,
      violations: cartViolations,
    });
  }

  const results: readonly L1InvariantResult[] = mutableResults;

  const blockingCodes: L1InvariantId[] = [];
  const violationCodeSet = new Set<L1ViolationCode>();
  let totalViolations = 0;

  for (const res of results) {
    if (res.verdict === 'violated') {
      blockingCodes.push(res.invariantId);
    }
    totalViolations += res.violationCount;
    for (const detail of res.violations) {
      violationCodeSet.add(detail.code);
    }
  }

  const sealingAllowed = blockingCodes.length === 0;
  const agentGuidance = formatPhysicalGateAgentGuidance({
    sealingAllowed,
    blockingCodes,
    results,
    shadowedNodeIds: krigEval.shadowedNodeIds,
    shadowRatioPct: krigEval.shadowRatioPct,
    evaluatedGridNodes: krigEval.evaluatedGridNodes,
  });

  return {
    schemaVersion: 'ecbt.l1-gate/1.0.0',
    ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
    crsEpsg: input.crsEpsg,
    sealingAllowed,
    blockingCodes,
    violationCodes: [...violationCodeSet],
    totalViolations,
    results,
    shadowedNodeIds: krigEval.shadowedNodeIds,
    shadowRatioPct: krigEval.shadowRatioPct,
    evaluatedGridNodes: krigEval.evaluatedGridNodes,
    agentGuidance,
  };
}
