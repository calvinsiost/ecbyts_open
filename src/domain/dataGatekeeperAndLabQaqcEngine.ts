// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-167).
// Pure Web-standard domain engine: Data Gatekeeper ("3 Baldes"), 14 Deterministic
// Physical & Statistical Anomaly Detectors, and Lab QA/QC Stage 2A Validation.
// Zero node:* imports, zero Three.js imports, zero regional hardcoding.

import type {
  AnalyticalObservation,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import type { EddAnalyticalRecord } from './limsEddUniversalParser.ts';

// ---------------------------------------------------------------------------
// 1. Canonical constants & public types
// ---------------------------------------------------------------------------

export const FOURTEEN_ANOMALY_CODES = [
  'IMPOSSIBLE_PHYSICAL_RANGE',
  'NEGATIVE_CONCENTRATION',
  'UNIT_FACTOR_1000X_JUMP',
  'MIXED_UNITS_IN_SERIES',
  'EMPTY_CELL_AS_ZERO_RISK',
  'FUTURE_OR_INVALID_TIMESTAMP',
  'DUPLICATE_TIMESTAMP_CONFLICT',
  'TEMPORAL_GAP_GT_3X_MEDIAN',
  'TUKEY_OUTLIER_3X_IQR',
  'MODIFIED_ZSCORE_OUTLIER',
  'INSUFFICIENT_SAMPLE_SIZE_N_LT_5',
  'CENSORED_VALUE_INCONSISTENT',
  'STUCK_SENSOR_ZERO_VARIANCE',
  'MISSING_STATION_OR_PARAMETER',
] as const;

export type DataAnomalyCode = (typeof FOURTEEN_ANOMALY_CODES)[number];

export type AnomalySeverity = 'critical' | 'warning';

export type GatekeeperBucket = 'admit' | 'admitWithCaveat' | 'quarantine';

export type GatekeeperBucketLabelPtBr =
  | 'Entra'
  | 'Entra com ressalva'
  | 'Fica de fora';

export const GATEKEEPER_BUCKET_LABELS_PT_BR: Readonly<
  Record<GatekeeperBucket, GatekeeperBucketLabelPtBr>
> = Object.freeze({
  admit: 'Entra',
  admitWithCaveat: 'Entra com ressalva',
  quarantine: 'Fica de fora',
});

export interface PhysicalRangeSpec {
  readonly min: number | null;
  readonly max: number | null;
  readonly labelPtBr: string;
  readonly unitHint?: string;
}

export interface GatekeeperMeasurementInput {
  readonly id: string;
  readonly stationId: string;
  readonly parameterKey: string;
  readonly rawValue: string | number | null | undefined;
  readonly numericValue: number | null;
  readonly unit: string;
  readonly censored?: boolean;
  readonly detectionLimit?: number | null;
  readonly matrix?: string;
  readonly sampledAtIso?: string;
  readonly sourceRef?: string;
}

export interface AnomalyDetectionOptions {
  readonly nowIso?: string;
  readonly futureToleranceHours?: number;
  readonly unitJumpRatioThreshold?: number;
  readonly temporalGapMultiplier?: number;
  readonly tukeyIqrMultiplier?: number;
  readonly modifiedZScoreThreshold?: number;
  readonly minStatisticalSampleSize?: number;
  readonly stuckSensorRunLength?: number;
  readonly customPhysicalBounds?: Readonly<Record<string, PhysicalRangeSpec>>;
}

export interface DataAnomalyFinding {
  readonly code: DataAnomalyCode;
  readonly severity: AnomalySeverity;
  readonly bucket: Exclude<GatekeeperBucket, 'admit'>;
  readonly recordId: string;
  readonly stationId: string;
  readonly parameterKey: string;
  readonly matrix: string;
  readonly messagePtBr: string;
  readonly metrics: Readonly<Record<string, number | string | boolean | null>>;
}

export interface SeriesStatisticalScreeningStatus {
  readonly parameterKey: string;
  readonly matrix: string;
  readonly validNumericCount: number;
  readonly minRequiredSampleSize: number;
  readonly status: 'screened' | 'unscreened_n_lt_5';
  readonly notePtBr: string;
}

export interface TimestampConflictCandidate {
  readonly recordId: string;
  readonly rawValue: string | number | null | undefined;
  readonly numericValue: number | null;
  readonly unit: string;
  readonly censored: boolean;
  readonly detectionLimit: number | null;
  readonly sourceRef: string | null;
}

export interface TimestampConflictSideBySide {
  readonly conflictKey: string;
  readonly stationId: string;
  readonly parameterKey: string;
  readonly matrix: string;
  readonly sampledAtIso: string;
  readonly candidates: readonly TimestampConflictCandidate[];
  readonly resolutionRequired: true;
  readonly notePtBr: string;
}

export interface FourteenAnomaliesReport {
  readonly analyzedRecordCount: number;
  readonly findings: readonly DataAnomalyFinding[];
  readonly countsByCode: Readonly<Record<DataAnomalyCode, number>>;
  readonly conflictsSideBySide: readonly TimestampConflictSideBySide[];
  readonly seriesStatisticalStatus: readonly SeriesStatisticalScreeningStatus[];
  readonly nowIsoUsed: string;
}

export interface GatekeeperClassifiedRecord {
  readonly record: GatekeeperMeasurementInput;
  readonly bucket: GatekeeperBucket;
  readonly bucketLabelPtBr: GatekeeperBucketLabelPtBr;
  readonly findings: readonly DataAnomalyFinding[];
}

export interface GatekeeperRootCauseGroup {
  readonly groupKey: string;
  readonly anomalyCode: DataAnomalyCode;
  readonly parameterKey: string;
  readonly severity: AnomalySeverity;
  readonly bucket: Exclude<GatekeeperBucket, 'admit'>;
  readonly bucketLabelPtBr: GatekeeperBucketLabelPtBr;
  readonly occurrenceCount: number;
  readonly affectedRecordIds: readonly string[];
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly recommendedActionPtBr: string;
}

export interface ThreeBucketGatekeeperSummary {
  readonly totalRecords: number;
  readonly admitCount: number;
  readonly caveatCount: number;
  readonly quarantineCount: number;
  readonly canCommitCleanly: boolean;
  readonly canCommitWithCaveats: boolean;
  readonly conflictCount: number;
  readonly groupedRootCauseCount: number;
}

export interface ThreeBucketGatekeeperReport {
  readonly admit: readonly GatekeeperClassifiedRecord[];
  readonly admitWithCaveat: readonly GatekeeperClassifiedRecord[];
  readonly quarantine: readonly GatekeeperClassifiedRecord[];
  readonly groupedRootCauses: readonly GatekeeperRootCauseGroup[];
  readonly conflictsSideBySide: readonly TimestampConflictSideBySide[];
  readonly findings: readonly DataAnomalyFinding[];
  readonly seriesStatisticalStatus: readonly SeriesStatisticalScreeningStatus[];
  readonly summary: ThreeBucketGatekeeperSummary;
  readonly totalRecords: number;
  readonly admitCount: number;
  readonly caveatCount: number;
  readonly quarantineCount: number;
  readonly canCommitCleanly: boolean;
}

// ---------------------------------------------------------------------------
// 2. Lab QA/QC Stage 2A types & constants
// ---------------------------------------------------------------------------

export type LabSampleType =
  | 'field'
  | 'method_blank'
  | 'field_blank'
  | 'trip_blank'
  | 'duplicate'
  | 'matrix_spike'
  | 'surrogate';

export type DerivedQaqcQualifier = 'PASS' | 'U' | 'J' | 'UJ' | 'R';

export type ComplianceVerdict =
  | 'COMPLIANT'
  | 'EXCEEDANCE'
  | 'INCONCLUSIVE'
  | 'REJECTED_UNUSABLE'
  | 'NOT_APPLICABLE_QC'
  | 'NOT_EVALUATED';

export type LabQaqcRuleCode =
  | 'BLANK_CONTAMINATION_5X_10X_U'
  | 'BLANK_CONTAMINATION_TRACE_J'
  | 'MISSING_TIMEZONE_IN_TIMESTAMP'
  | 'INVALID_ANALYSIS_TIMESTAMP'
  | 'ANALYZED_BEFORE_SAMPLED'
  | 'HOLDING_TIME_EXCEEDED_1X_TO_2X'
  | 'HOLDING_TIME_EXCEEDED_GT_2X'
  | 'LQ_EXCEEDS_REGULATORY_LIMIT_INCONCLUSIVE'
  | 'MISSING_LQ_FOR_NON_DETECT_INCONCLUSIVE'
  | 'RPD_OUT_OF_RANGE'
  | 'SEVERE_RECOVERY_FAILURE_LT_10PCT'
  | 'RECOVERY_BELOW_ACCEPTANCE_RANGE'
  | 'RECOVERY_ABOVE_ACCEPTANCE_RANGE'
  | 'LAB_VALIDATOR_REJECTED_R';

export interface LabQaqcSampleInput {
  readonly sampleId: string;
  readonly batchId: string;
  readonly sampleType: LabSampleType;
  readonly stationId: string;
  readonly parameterKey: string;
  readonly value: number | null;
  readonly unit: string;
  readonly censored: boolean;
  readonly quantitationLimit?: number | null;
  readonly regulatoryLimit?: number | null;
  readonly sampledAtIso: string;
  readonly analyzedAtIso?: string;
  readonly maxHoldingTimeHours?: number;
  readonly rpdPct?: number | null;
  readonly recoveryPct?: number | null;
  readonly recoveryMinPct?: number;
  readonly recoveryMaxPct?: number;
  readonly labQualifier?: string;
  readonly matrix?: string;
  readonly parentSampleId?: string;
}

export interface LabQaqcOptions {
  readonly commonLabSolventKeys?: readonly string[];
  readonly commonBlankMultiplier?: number;
  readonly standardBlankMultiplier?: number;
  readonly defaultAqueousRpdMaxPct?: number;
  readonly defaultSolidRpdMaxPct?: number;
  readonly defaultRecoveryMinPct?: number;
  readonly defaultRecoveryMaxPct?: number;
  readonly severeRecoveryRejectionFloorPct?: number;
  readonly defaultHoldingTimeHoursByParameter?: Readonly<Record<string, number>>;
}

export interface LabQaqcFlagDetail {
  readonly ruleCode: LabQaqcRuleCode;
  readonly appliedQualifier: DerivedQaqcQualifier;
  readonly notePtBr: string;
  readonly metrics: Readonly<Record<string, number | string | boolean | null>>;
}

export interface LabQaqcSampleResult {
  readonly sampleId: string;
  readonly batchId: string;
  readonly sampleType: LabSampleType;
  readonly stationId: string;
  readonly parameterKey: string;
  readonly originalLabQualifier: string | null;
  readonly derivedQualifier: DerivedQaqcQualifier;
  readonly complianceVerdict: ComplianceVerdict;
  readonly usableForCompliance: boolean;
  readonly lqExceedsRegulatoryLimit: boolean;
  readonly timezoneValid: boolean;
  readonly elapsedHoldingTimeHours: number | null;
  readonly maxHoldingTimeHours: number | null;
  readonly blankRuleMultiplier: 5 | 10 | number;
  readonly blankMaxHitInBatch: number | null;
  readonly flags: readonly LabQaqcFlagDetail[];
  readonly auditNotesPtBr: readonly string[];
}

export interface LabQaqcBatchReport {
  readonly totalSamples: number;
  readonly fieldSampleCount: number;
  readonly qcSampleCount: number;
  readonly usableForComplianceCount: number;
  readonly compliantCount: number;
  readonly exceedanceCount: number;
  readonly inconclusiveCount: number;
  readonly rejectedCount: number;
  readonly blankAffectedCount: number;
  readonly holdingTimeViolationCount: number;
  readonly missingTimezoneCount: number;
  readonly results: readonly LabQaqcSampleResult[];
  readonly auditNotesPtBr: readonly string[];
}

// ---------------------------------------------------------------------------
// 3. Universal physical bounds & analytical chemistry defaults
// ---------------------------------------------------------------------------

export const DEFAULT_COMMON_LAB_SOLVENT_KEYS: readonly string[] = Object.freeze([
  'acetone',
  'acetona',
  '67_64_1',
  'methylene_chloride',
  'dichloromethane',
  'diclorometano',
  'cloreto_de_metileno',
  '75_09_2',
  'toluene',
  'tolueno',
  '108_88_3',
  '2_butanone',
  'butanone',
  'mek',
  'methyl_ethyl_ketone',
  'metil_etil_cetona',
  '78_93_3',
  'phthalate',
  'phthalates',
  'ftalato',
  'ftalatos',
  'dehp',
  'bis_2_ethylhexyl_phthalate',
  'di_n_butyl_phthalate',
  'dibutyl_phthalate',
  'diethyl_phthalate',
  'dimethyl_phthalate',
  'butyl_benzyl_phthalate',
  'di_n_octyl_phthalate',
  '117_81_7',
  '84_74_2',
]);

export const DEFAULT_HOLDING_TIME_HOURS_BY_PARAMETER: Readonly<Record<string, number>> =
  Object.freeze({
    ph: 0.25,
    dissolved_oxygen: 0.25,
    dissolved_oxygen_mg_l: 0.25,
    hexavalent_chromium: 24,
    cr_vi: 24,
    coliform: 24,
    e_coli: 24,
    nitrate: 48,
    nitrite: 48,
    orthophosphate: 48,
    bod: 48,
    bod5: 48,
    turbidity: 48,
    turbidity_ntu: 48,
    svoc: 168,
    pah: 168,
    phthalate: 168,
    voc: 336,
    benzene: 336,
    toluene: 336,
    ethylbenzene: 336,
    xylene: 336,
    xylenes: 336,
    tce: 336,
    pce: 336,
    vinyl_chloride: 336,
    acetone: 336,
    methylene_chloride: 336,
    dichloromethane: 336,
    cyanide: 336,
    mercury: 672,
    lead: 4320,
    arsenic: 4320,
    cadmium: 4320,
    chromium: 4320,
    copper: 4320,
    nickel: 4320,
    zinc: 4320,
    metals: 4320,
  });

const BLANK_SENTINEL_TOKENS: ReadonlySet<string> = new Set([
  '',
  '-',
  '--',
  '—',
  '–',
  'ND',
  'N/D',
  'N.D.',
  'N/A',
  'NA',
  'N.A.',
  'NULL',
  'NONE',
  'NAN',
  'BLANK',
  'MISSING',
  'BRANCO',
  'AUSENTE',
  'S/I',
  'S/D',
  'NI',
  '<',
]);

const SIGNED_QUANTITY_PREFIXES_OR_KEYS: ReadonlySet<string> = new Set([
  'temperature',
  'temperature_c',
  'temperature_f',
  'temp',
  'temp_c',
  'temp_f',
  'water_temperature',
  'water_temperature_c',
  'air_temperature',
  'air_temperature_c',
  'temperatura',
  'temperatura_c',
  'orp',
  'orp_mv',
  'eh',
  'eh_mv',
  'redox',
  'redox_mv',
  'elevation',
  'elevation_m',
  'altitude',
  'altitude_m',
  'cota',
  'cota_m',
  'hydraulic_head',
  'head_m',
  'piezometric_head',
  'water_level',
  'water_level_m',
  'latitude',
  'longitude',
  'easting',
  'northing',
  'coord_x',
  'coord_y',
  'coord_z',
  'x',
  'y',
  'z',
  'charge_balance',
  'charge_balance_pct',
  'ionic_balance',
  'slope',
  'gradient',
  'dbfs',
  'ph',
  'percent',
]);

const POSITIVE_ONLY_UNITS: ReadonlySet<string> = new Set([
  'ng/L',
  'ug/L',
  'mg/L',
  'g/L',
  'kg/L',
  'ng/kg',
  'ug/kg',
  'mg/kg',
  'g/kg',
  'ng/m3',
  'ug/m3',
  'mg/m3',
  'g/m3',
  'ppm',
  'ppb',
  'ppt',
  'kg',
  'g',
  'mg',
  'ug',
  't',
  'ton',
  'dB',
  'dB(A)',
  'dB(C)',
  'NTU',
  'FNU',
  'uS/cm',
  'mS/cm',
  'CFU/100mL',
  'MPN/100mL',
  'Bq/L',
  'Bq/m3',
]);

const MASS_CONCENTRATION_TO_UG_PER_L: Readonly<Record<string, number>> = {
  'ng/L': 1e-3,
  'ug/L': 1,
  'mg/L': 1e3,
  'g/L': 1e6,
};

const MASS_FRACTION_TO_UG_PER_KG: Readonly<Record<string, number>> = {
  'ng/kg': 1e-3,
  'ug/kg': 1,
  'mg/kg': 1e3,
  'g/kg': 1e6,
};

const AIR_CONCENTRATION_TO_UG_PER_M3: Readonly<Record<string, number>> = {
  'ng/m3': 1e-3,
  'ug/m3': 1,
  'mg/m3': 1e3,
  'g/m3': 1e6,
};

const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_FLEX_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/;
const ISO_DATETIME_EXPLICIT_TZ_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

const ANOMALY_METADATA_PT_BR: Readonly<
  Record<
    DataAnomalyCode,
    {
      readonly severity: AnomalySeverity;
      readonly bucket: Exclude<GatekeeperBucket, 'admit'>;
      readonly titlePtBr: string;
      readonly recommendedActionPtBr: string;
    }
  >
> = Object.freeze({
  IMPOSSIBLE_PHYSICAL_RANGE: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Valor fora dos limites físicos universais',
    recommendedActionPtBr:
      'Conferir o laudo original ou o sensor de campo antes de liberar a medição.',
  },
  NEGATIVE_CONCENTRATION: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Concentração ou grandeza positiva com valor negativo',
    recommendedActionPtBr:
      'Corrigir sinal indevido ou erro de digitação; concentrações e massas não admitem valor negativo.',
  },
  UNIT_FACTOR_1000X_JUMP: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Salto de ordem de grandeza (>= 500x) compatível com erro de unidade',
    recommendedActionPtBr:
      'Confirmar se o dado foi digitado em mg/L em vez de ug/L (ou mg/kg vs ug/kg) antes de incorporar.',
  },
  MIXED_UNITS_IN_SERIES: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Unidades misturadas na mesma série de parâmetro e matriz',
    recommendedActionPtBr:
      'Padronizar a unidade de medida da série antes de consolidar gráficos, médias ou conformidade.',
  },
  EMPTY_CELL_AS_ZERO_RISK: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Célula vazia ou marcador de ausência convertido em zero',
    recommendedActionPtBr:
      'Separar dado ausente de valor zero real ou informar o limite de quantificação (<LQ) explicitamente.',
  },
  FUTURE_OR_INVALID_TIMESTAMP: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Data/hora inválida ou no futuro além da tolerância',
    recommendedActionPtBr:
      'Revisar o formato ISO-8601, o calendário e o fuso horário da data de coleta.',
  },
  DUPLICATE_TIMESTAMP_CONFLICT: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Conflito de valores diferentes no mesmo ponto, parâmetro e data/hora',
    recommendedActionPtBr:
      'Inspecionar os registros lado a lado e selecionar explicitamente qual versão prevalece.',
  },
  TEMPORAL_GAP_GT_3X_MEDIAN: {
    severity: 'warning',
    bucket: 'admitWithCaveat',
    titlePtBr: 'Lacuna temporal superior a 3x o intervalo mediano da série',
    recommendedActionPtBr:
      'Registrar a interrupção de monitoramento como ressalva antes de interpretar tendências.',
  },
  TUKEY_OUTLIER_3X_IQR: {
    severity: 'warning',
    bucket: 'admitWithCaveat',
    titlePtBr: 'Valor extremo estatístico fora de 3x o intervalo interquartil (Tukey)',
    recommendedActionPtBr:
      'Verificar se representa pico real de pluma/evento ou erro de transcrição; manter com ressalva.',
  },
  MODIFIED_ZSCORE_OUTLIER: {
    severity: 'warning',
    bucket: 'admitWithCaveat',
    titlePtBr: 'Valor extremo pelo escore Z modificado (Iglewicz-Hoaglin > 3,5)',
    recommendedActionPtBr:
      'Revisar tecnicamente o ponto extremo em relação ao histórico do parâmetro.',
  },
  INSUFFICIENT_SAMPLE_SIZE_N_LT_5: {
    severity: 'warning',
    bucket: 'admitWithCaveat',
    titlePtBr: 'Amostra insuficiente (n < 5) para triagem estatística robusta',
    recommendedActionPtBr:
      'Admitir o dado com ressalva explícita: não há massa amostral suficiente para atestar ausência de extremos.',
  },
  CENSORED_VALUE_INCONSISTENT: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Dado censurado (<LQ) inconsistente com o limite informado',
    recommendedActionPtBr:
      'Informar limite de detecção/quantificação positivo e evitar substituição silenciosa de <LQ.',
  },
  STUCK_SENSOR_ZERO_VARIANCE: {
    severity: 'warning',
    bucket: 'admitWithCaveat',
    titlePtBr: 'Possível sensor travado (sequência com variância zero)',
    recommendedActionPtBr:
      'Checar calibração, telemetria e bateria do sensor; manter leituras com ressalva.',
  },
  MISSING_STATION_OR_PARAMETER: {
    severity: 'critical',
    bucket: 'quarantine',
    titlePtBr: 'Identificação obrigatória ausente (estação, parâmetro ou unidade)',
    recommendedActionPtBr:
      'Preencher estação, parâmetro e unidade antes de gravar o registro no projeto.',
  },
});

// ---------------------------------------------------------------------------
// 4. Pure internal normalization & mathematical utilities
// ---------------------------------------------------------------------------

function normalizeKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function canonicalizeUnit(rawUnit: string): string {
  const trimmed = rawUnit.trim().replace(/\s+/g, '');
  if (trimmed.length === 0) return '';
  const microClean = trimmed.replace(/[\u00B5\u03BC]/g, 'u').replace(/³/g, '3');
  const lower = microClean.toLowerCase();

  if (lower === '%' || lower === 'pct' || lower === 'percent') return '%';
  if (lower === 'ph' || lower === 'uph' || lower === 'u.ph' || lower === 'su') return 'pH';
  if (lower === 'c' || lower === '°c' || lower === 'ºc' || lower === 'degc' || lower === 'celsius') {
    return 'degC';
  }
  if (lower === 'k' || lower === 'kelvin') return 'K';
  if (lower === 'ntu') return 'NTU';
  if (lower === 'fnu') return 'FNU';
  if (lower === 'db') return 'dB';
  if (lower === 'dba' || lower === 'db(a)') return 'dB(A)';
  if (lower === 'dbc' || lower === 'db(c)') return 'dB(C)';
  if (lower === 'us/cm') return 'uS/cm';
  if (lower === 'ms/cm') return 'mS/cm';
  if (lower === 'cfu/100ml') return 'CFU/100mL';
  if (lower === 'mpn/100ml') return 'MPN/100mL';
  if (lower === 'bq/l') return 'Bq/L';
  if (lower === 'bq/m3') return 'Bq/m3';
  if (lower === 'ppm' || lower === 'ppb' || lower === 'ppt') return lower;

  // Preserve SI prefix case (ng/ug/mg/g/kg) while normalizing denominator /L, /kg, /m3
  const slashMatch = /^([nmuMkg]+)([/])([A-Za-z0-9]+)$/.exec(microClean);
  if (slashMatch !== null) {
    const num = slashMatch[1] ?? '';
    const denomRaw = slashMatch[3] ?? '';
    const denomLower = denomRaw.toLowerCase();
    const denomNorm =
      denomLower === 'l'
        ? 'L'
        : denomLower === 'kg'
          ? 'kg'
          : denomLower === 'm3'
            ? 'm3'
            : denomRaw;
    return `${num}/${denomNorm}`;
  }

  return microClean;
}

function convertUnitValue(value: number, fromUnit: string, toUnit: string): number | null {
  const fromCanon = canonicalizeUnit(fromUnit);
  const toCanon = canonicalizeUnit(toUnit);
  if (fromCanon === toCanon) return value;

  const fromWater = MASS_CONCENTRATION_TO_UG_PER_L[fromCanon];
  const toWater = MASS_CONCENTRATION_TO_UG_PER_L[toCanon];
  if (fromWater !== undefined && toWater !== undefined) {
    return (value * fromWater) / toWater;
  }

  const fromSolid = MASS_FRACTION_TO_UG_PER_KG[fromCanon];
  const toSolid = MASS_FRACTION_TO_UG_PER_KG[toCanon];
  if (fromSolid !== undefined && toSolid !== undefined) {
    return (value * fromSolid) / toSolid;
  }

  const fromAir = AIR_CONCENTRATION_TO_UG_PER_M3[fromCanon];
  const toAir = AIR_CONCENTRATION_TO_UG_PER_M3[toCanon];
  if (fromAir !== undefined && toAir !== undefined) {
    return (value * fromAir) / toAir;
  }

  return null;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2200) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

interface ParsedTimestampResult {
  readonly valid: boolean;
  readonly hasExplicitTimezone: boolean;
  readonly epochMs: number | null;
}

function parseIsoTimestampStrict(raw: string): ParsedTimestampResult {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: false, hasExplicitTimezone: false, epochMs: null };
  }

  const dateOnly = ISO_DATE_ONLY_RE.exec(trimmed);
  if (dateOnly !== null) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return { valid: false, hasExplicitTimezone: false, epochMs: null };
    }
    return {
      valid: true,
      hasExplicitTimezone: false,
      epochMs: Date.UTC(year, month - 1, day, 0, 0, 0, 0),
    };
  }

  const dtMatch = ISO_DATETIME_FLEX_RE.exec(trimmed);
  if (dtMatch === null) {
    return { valid: false, hasExplicitTimezone: false, epochMs: null };
  }

  const year = Number(dtMatch[1]);
  const month = Number(dtMatch[2]);
  const day = Number(dtMatch[3]);
  const hour = Number(dtMatch[4]);
  const minute = Number(dtMatch[5]);
  const second = dtMatch[6] !== undefined ? Number(dtMatch[6]) : 0;
  const fracStr = dtMatch[7] ?? '';
  const tzStr = dtMatch[8];

  if (!isValidCalendarDate(year, month, day)) {
    return { valid: false, hasExplicitTimezone: false, epochMs: null };
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return { valid: false, hasExplicitTimezone: false, epochMs: null };
  }

  const ms =
    fracStr.length > 0 ? Number(fracStr.slice(0, 3).padEnd(3, '0')) : 0;

  let offsetMinutes = 0;
  const hasExplicitTimezone = tzStr !== undefined && tzStr.length > 0;
  if (hasExplicitTimezone && tzStr !== 'Z') {
    const sign = tzStr.startsWith('-') ? -1 : 1;
    const tzHours = Number(tzStr.slice(1, 3));
    const tzMins = Number(tzStr.slice(4, 6));
    offsetMinutes = sign * (tzHours * 60 + tzMins);
  }

  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, second, ms) -
    offsetMinutes * 60_000;

  return {
    valid: Number.isFinite(utcMs),
    hasExplicitTimezone: ISO_DATETIME_EXPLICIT_TZ_RE.test(trimmed),
    epochMs: utcMs,
  };
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? Number.NaN;
  }
  const lo = sorted[mid - 1] ?? Number.NaN;
  const hi = sorted[mid] ?? Number.NaN;
  return (lo + hi) / 2;
}

function computeQuantileLinear(sortedAsc: readonly number[], p: number): number {
  if (sortedAsc.length === 0) return Number.NaN;
  if (sortedAsc.length === 1) return sortedAsc[0] ?? Number.NaN;
  const idx = p * (sortedAsc.length - 1);
  const loIdx = Math.floor(idx);
  const hiIdx = Math.ceil(idx);
  const lo = sortedAsc[loIdx] ?? Number.NaN;
  const hi = sortedAsc[hiIdx] ?? Number.NaN;
  const frac = idx - loIdx;
  return lo + frac * (hi - lo);
}

function isBlankOrSentinelRawValue(rawValue: string | number | null | undefined): boolean {
  if (rawValue === null || rawValue === undefined) return true;
  if (typeof rawValue === 'number') return !Number.isFinite(rawValue);
  const token = rawValue.trim().toUpperCase();
  return BLANK_SENTINEL_TOKENS.has(token);
}

function parseLessThanRawLimit(rawValue: string | number | null | undefined): number | null {
  if (typeof rawValue !== 'string') return null;
  const trimmed = rawValue.trim();
  if (!trimmed.startsWith('<')) return null;
  const rest = trimmed.slice(1).trim().replace(',', '.');
  if (rest.length === 0) return null;
  const parsed = Number(rest);
  return Number.isFinite(parsed) ? parsed : null;
}

function resolvePhysicalRange(
  paramNorm: string,
  unitCanon: string,
  customBounds?: Readonly<Record<string, PhysicalRangeSpec>>,
): PhysicalRangeSpec | null {
  if (customBounds !== undefined) {
    const direct = customBounds[paramNorm];
    if (direct !== undefined) return direct;
  }

  if (paramNorm === 'ph' || paramNorm.endsWith('_ph') || unitCanon === 'pH') {
    return { min: 0, max: 14, labelPtBr: 'pH (0 a 14)', unitHint: 'pH' };
  }

  if (
    paramNorm === 'dissolved_oxygen' ||
    paramNorm === 'dissolved_oxygen_mg_l' ||
    paramNorm === 'do_mg_l' ||
    paramNorm === 'oxigenio_dissolvido' ||
    paramNorm === 'od_mg_l'
  ) {
    if (unitCanon === '' || unitCanon === 'mg/L' || unitCanon === 'ppm') {
      return {
        min: 0,
        max: 30,
        labelPtBr: 'oxigênio dissolvido (0 a 30 mg/L)',
        unitHint: 'mg/L',
      };
    }
  }

  if (
    paramNorm === 'turbidity' ||
    paramNorm === 'turbidity_ntu' ||
    paramNorm === 'turbidez' ||
    paramNorm === 'turbidez_ntu' ||
    unitCanon === 'NTU' ||
    unitCanon === 'FNU'
  ) {
    return { min: 0, max: null, labelPtBr: 'turbidez (>= 0 NTU)', unitHint: 'NTU' };
  }

  if (
    paramNorm === 'temperature_k' ||
    paramNorm === 'temp_k' ||
    (unitCanon === 'K' && (paramNorm.includes('temp') || paramNorm.includes('temperatura')))
  ) {
    return { min: 0, max: null, labelPtBr: 'temperatura absoluta (>= 0 K)', unitHint: 'K' };
  }

  if (
    paramNorm === 'temperature_c' ||
    paramNorm === 'temp_c' ||
    paramNorm === 'water_temperature_c' ||
    paramNorm === 'air_temperature_c' ||
    paramNorm === 'temperatura_c' ||
    (unitCanon === 'degC' && (paramNorm.includes('temp') || paramNorm.includes('temperatura')))
  ) {
    return {
      min: -273.15,
      max: null,
      labelPtBr: 'temperatura em Celsius (>= -273,15 °C)',
      unitHint: 'degC',
    };
  }

  const isQaPercentMetric =
    paramNorm.includes('recovery') ||
    paramNorm.includes('recuperacao') ||
    paramNorm.includes('rpd') ||
    paramNorm.includes('dpr') ||
    paramNorm.includes('charge_balance') ||
    paramNorm.includes('change_pct') ||
    paramNorm.includes('variation');

  if (
    !isQaPercentMetric &&
    (paramNorm === 'percent' ||
      paramNorm.endsWith('_pct') ||
      paramNorm.endsWith('_percent') ||
      paramNorm.includes('humidity') ||
      paramNorm.includes('umidade') ||
      paramNorm.includes('saturation') ||
      paramNorm.includes('saturacao') ||
      paramNorm.includes('porosity') ||
      paramNorm.includes('porosidade') ||
      unitCanon === '%')
  ) {
    return { min: 0, max: 100, labelPtBr: 'percentual físico (0% a 100%)', unitHint: '%' };
  }

  if (
    paramNorm === 'electrical_conductivity' ||
    paramNorm === 'conductivity' ||
    paramNorm === 'condutividade' ||
    unitCanon === 'uS/cm' ||
    unitCanon === 'mS/cm'
  ) {
    return { min: 0, max: null, labelPtBr: 'condutividade elétrica (>= 0)', unitHint: 'uS/cm' };
  }

  return null;
}

function isSignedAllowedQuantity(paramNorm: string, unitCanon: string): boolean {
  if (POSITIVE_ONLY_UNITS.has(unitCanon)) {
    return false;
  }
  if (SIGNED_QUANTITY_PREFIXES_OR_KEYS.has(paramNorm)) {
    return true;
  }
  if (
    paramNorm.startsWith('delta_') ||
    paramNorm.startsWith('diff_') ||
    paramNorm.startsWith('coord_') ||
    paramNorm.includes('temperature') ||
    paramNorm.includes('temperatura') ||
    paramNorm.includes('elevation') ||
    paramNorm.includes('altitude') ||
    paramNorm.includes('redox') ||
    paramNorm.includes('orp') ||
    paramNorm.includes('head') ||
    paramNorm.includes('piezometric') ||
    paramNorm.includes('charge_balance') ||
    unitCanon === 'degC' ||
    unitCanon === 'mV'
  ) {
    return true;
  }
  return false;
}

function makeFinding(
  code: DataAnomalyCode,
  record: GatekeeperMeasurementInput,
  messagePtBr: string,
  metrics: Readonly<Record<string, number | string | boolean | null>>,
): DataAnomalyFinding {
  const meta = ANOMALY_METADATA_PT_BR[code];
  return Object.freeze({
    code,
    severity: meta.severity,
    bucket: meta.bucket,
    recordId: record.id,
    stationId: record.stationId,
    parameterKey: record.parameterKey,
    matrix: record.matrix ?? '',
    messagePtBr,
    metrics: Object.freeze({ ...metrics }),
  });
}

function formatNumPt(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) >= 1000 || (Math.abs(value) > 0 && Math.abs(value) < 0.001)) {
    return value.toPrecision(4);
  }
  return Number(value.toFixed(4)).toString();
}

// ---------------------------------------------------------------------------
// 5. Deliverable 1A — 14 Deterministic Physical & Statistical Anomaly Detectors
// ---------------------------------------------------------------------------

export function detectFourteenDataAnomalies(
  records: readonly GatekeeperMeasurementInput[],
  options: AnomalyDetectionOptions = {},
): FourteenAnomaliesReport {
  const nowIsoUsed = options.nowIso ?? new Date().toISOString();
  const parsedNow = parseIsoTimestampStrict(nowIsoUsed);
  const nowMs =
    parsedNow.valid && parsedNow.epochMs !== null ? parsedNow.epochMs : Date.now();
  const futureToleranceMs = (options.futureToleranceHours ?? 24) * 3_600_000;
  const unitJumpRatioThreshold = options.unitJumpRatioThreshold ?? 500;
  const temporalGapMultiplier = options.temporalGapMultiplier ?? 3;
  const tukeyIqrMultiplier = options.tukeyIqrMultiplier ?? 3;
  const modifiedZScoreThreshold = options.modifiedZScoreThreshold ?? 3.5;
  const minStatisticalSampleSize = options.minStatisticalSampleSize ?? 5;
  const stuckSensorRunLength = options.stuckSensorRunLength ?? 5;

  const findings: DataAnomalyFinding[] = [];
  const poisonedForStatsIds = new Set<string>();

  interface AnnotatedRecord {
    readonly index: number;
    readonly record: GatekeeperMeasurementInput;
    readonly stationNorm: string;
    readonly paramNorm: string;
    readonly matrixNorm: string;
    readonly unitCanon: string;
    readonly parsedTs: ParsedTimestampResult | null;
  }

  const annotated: AnnotatedRecord[] = [];

  // Pass 1: Row-level deterministic checks (1, 2, 5, 6, 12, 14)
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (rec === undefined) continue;

    const stationTrim = rec.stationId.trim();
    const paramTrim = rec.parameterKey.trim();
    const unitTrim = rec.unit.trim();
    const stationNorm = normalizeKey(stationTrim);
    const paramNorm = normalizeKey(paramTrim);
    const matrixNorm = normalizeKey(rec.matrix ?? '');
    const unitCanon = canonicalizeUnit(unitTrim);

    // 14. MISSING_STATION_OR_PARAMETER
    if (stationTrim.length === 0 || paramTrim.length === 0 || unitTrim.length === 0) {
      const missingFields: string[] = [];
      if (stationTrim.length === 0) missingFields.push('stationId');
      if (paramTrim.length === 0) missingFields.push('parameterKey');
      if (unitTrim.length === 0) missingFields.push('unit');
      findings.push(
        makeFinding(
          'MISSING_STATION_OR_PARAMETER',
          rec,
          `Campos obrigatórios ausentes (${missingFields.join(', ')}) no registro ${rec.id}.`,
          {
            missingStation: stationTrim.length === 0,
            missingParameter: paramTrim.length === 0,
            missingUnit: unitTrim.length === 0,
          },
        ),
      );
      poisonedForStatsIds.add(rec.id);
    }

    // 5. EMPTY_CELL_AS_ZERO_RISK
    const rawIsBlankOrSentinel = isBlankOrSentinelRawValue(rec.rawValue);
    const isProperlyCensoredNonZero =
      rec.censored === true &&
      rec.numericValue === null &&
      rec.detectionLimit !== undefined &&
      rec.detectionLimit !== null &&
      Number.isFinite(rec.detectionLimit) &&
      rec.detectionLimit > 0;

    if (
      rawIsBlankOrSentinel &&
      (rec.numericValue === 0 || (rec.numericValue === null && !isProperlyCensoredNonZero))
    ) {
      findings.push(
        makeFinding(
          'EMPTY_CELL_AS_ZERO_RISK',
          rec,
          `Célula vazia ou marcador "${String(rec.rawValue ?? '')}" não pode virar zero silenciosamente no registro ${rec.id}.`,
          {
            rawValue: rec.rawValue === undefined || rec.rawValue === null ? '' : String(rec.rawValue),
            numericValue: rec.numericValue,
          },
        ),
      );
      poisonedForStatsIds.add(rec.id);
    }

    // 12. CENSORED_VALUE_INCONSISTENT
    const rawLtLimit = parseLessThanRawLimit(rec.rawValue);
    let censoredInconsistentReason: string | null = null;
    if (rec.censored === true) {
      if (
        rec.detectionLimit === undefined ||
        rec.detectionLimit === null ||
        !Number.isFinite(rec.detectionLimit) ||
        rec.detectionLimit <= 0
      ) {
        censoredInconsistentReason =
          'Dado marcado como censurado (<LQ) sem limite de detecção/quantificação positivo.';
      } else if (rec.numericValue !== null) {
        const tol = 1e-9 * Math.max(1, Math.abs(rec.detectionLimit));
        if (!Number.isFinite(rec.numericValue) || rec.numericValue <= 0) {
          censoredInconsistentReason = `Dado censurado (<${formatNumPt(rec.detectionLimit)}) recebeu valor numérico inválido (${String(rec.numericValue)}).`;
        } else if (Math.abs(rec.numericValue - rec.detectionLimit) > tol) {
          censoredInconsistentReason = `Dado censurado (<${formatNumPt(rec.detectionLimit)}) apresenta valor numérico (${formatNumPt(rec.numericValue)}) inconsistente com o limite informado.`;
        }
      }
      if (
        censoredInconsistentReason === null &&
        rawLtLimit !== null &&
        rec.detectionLimit !== undefined &&
        rec.detectionLimit !== null
      ) {
        const tol = 1e-9 * Math.max(1, Math.abs(rec.detectionLimit));
        if (Math.abs(rawLtLimit - rec.detectionLimit) > tol) {
          censoredInconsistentReason = `Texto bruto "${String(rec.rawValue)}" diverge do limite de detecção informado (${formatNumPt(rec.detectionLimit)}).`;
        }
      }
    } else if (rawLtLimit !== null) {
      censoredInconsistentReason = `Texto bruto "${String(rec.rawValue)}" indica valor abaixo do limite (<LQ), mas o registro não foi marcado como censurado.`;
    }

    if (censoredInconsistentReason !== null) {
      findings.push(
        makeFinding('CENSORED_VALUE_INCONSISTENT', rec, censoredInconsistentReason, {
          censored: rec.censored === true,
          detectionLimit: rec.detectionLimit ?? null,
          numericValue: rec.numericValue,
          rawValue: rec.rawValue === undefined || rec.rawValue === null ? '' : String(rec.rawValue),
        }),
      );
      poisonedForStatsIds.add(rec.id);
    }

    // 1. IMPOSSIBLE_PHYSICAL_RANGE & 2. NEGATIVE_CONCENTRATION
    let physicalRangeViolated = false;
    if (rec.numericValue !== null) {
      if (!Number.isFinite(rec.numericValue)) {
        physicalRangeViolated = true;
        findings.push(
          makeFinding(
            'IMPOSSIBLE_PHYSICAL_RANGE',
            rec,
            `Valor numérico não finito (${String(rec.numericValue)}) no registro ${rec.id}.`,
            { numericValue: String(rec.numericValue) },
          ),
        );
        poisonedForStatsIds.add(rec.id);
      } else {
        const bounds = resolvePhysicalRange(paramNorm, unitCanon, options.customPhysicalBounds);
        if (bounds !== null) {
          const belowMin = bounds.min !== null && rec.numericValue < bounds.min;
          const aboveMax = bounds.max !== null && rec.numericValue > bounds.max;
          if (belowMin || aboveMax) {
            physicalRangeViolated = true;
            findings.push(
              makeFinding(
                'IMPOSSIBLE_PHYSICAL_RANGE',
                rec,
                `Valor ${formatNumPt(rec.numericValue)} ${rec.unit} fora do intervalo físico universal de ${bounds.labelPtBr}.`,
                {
                  numericValue: rec.numericValue,
                  minBound: bounds.min,
                  maxBound: bounds.max,
                },
              ),
            );
            poisonedForStatsIds.add(rec.id);
          }
        }

        if (
          !physicalRangeViolated &&
          rec.numericValue < 0 &&
          !isSignedAllowedQuantity(paramNorm, unitCanon)
        ) {
          findings.push(
            makeFinding(
              'NEGATIVE_CONCENTRATION',
              rec,
              `Valor negativo (${formatNumPt(rec.numericValue)} ${rec.unit}) em grandeza estritamente positiva (${rec.parameterKey}).`,
              {
                numericValue: rec.numericValue,
                unit: unitCanon,
              },
            ),
          );
          poisonedForStatsIds.add(rec.id);
        }
      }
    }

    // 6. FUTURE_OR_INVALID_TIMESTAMP
    let parsedTs: ParsedTimestampResult | null = null;
    if (rec.sampledAtIso !== undefined) {
      parsedTs = parseIsoTimestampStrict(rec.sampledAtIso);
      if (!parsedTs.valid || parsedTs.epochMs === null) {
        findings.push(
          makeFinding(
            'FUTURE_OR_INVALID_TIMESTAMP',
            rec,
            `Data/hora de coleta inválida ("${rec.sampledAtIso}") no registro ${rec.id}.`,
            {
              sampledAtIso: rec.sampledAtIso,
              reason: 'invalid_iso_calendar',
            },
          ),
        );
      } else if (parsedTs.epochMs > nowMs + futureToleranceMs) {
        const hoursAhead = (parsedTs.epochMs - nowMs) / 3_600_000;
        findings.push(
          makeFinding(
            'FUTURE_OR_INVALID_TIMESTAMP',
            rec,
            `Data/hora "${rec.sampledAtIso}" está no futuro (+${formatNumPt(hoursAhead)} h além da referência).`,
            {
              sampledAtIso: rec.sampledAtIso,
              nowIso: nowIsoUsed,
              hoursAhead: Number(hoursAhead.toFixed(2)),
              reason: 'future_timestamp',
            },
          ),
        );
      }
    }

    annotated.push({
      index: i,
      record: rec,
      stationNorm,
      paramNorm,
      matrixNorm,
      unitCanon,
      parsedTs,
    });
  }

  // Pass 2: Group by (parameterKey, matrix) for 3 (1000x jump), 4 (mixed units), 9 (Tukey), 10 (ModZ), 11 (n < 5)
  const byParamMatrix = new Map<string, AnnotatedRecord[]>();
  for (const item of annotated) {
    if (item.paramNorm.length === 0) continue;
    const key = `${item.paramNorm}::${item.matrixNorm}`;
    const list = byParamMatrix.get(key);
    if (list === undefined) {
      byParamMatrix.set(key, [item]);
    } else {
      list.push(item);
    }
  }

  const seriesStatisticalStatus: SeriesStatisticalScreeningStatus[] = [];

  for (const [, group] of [...byParamMatrix.entries()].sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0,
  )) {
    const firstItem = group[0];
    if (firstItem === undefined) continue;
    const canonicalParamLabel = firstItem.record.parameterKey;
    const canonicalMatrixLabel = firstItem.record.matrix ?? '';

    // 4. MIXED_UNITS_IN_SERIES
    const unitCounts = new Map<string, number>();
    for (const item of group) {
      if (item.unitCanon.length === 0) continue;
      unitCounts.set(item.unitCanon, (unitCounts.get(item.unitCanon) ?? 0) + 1);
    }
    if (unitCounts.size >= 2) {
      const sortedUnits = [...unitCounts.entries()].sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
      });
      const topUnitEntry = sortedUnits[0];
      const secondUnitEntry = sortedUnits[1];
      const hasStrictMajority =
        topUnitEntry !== undefined &&
        secondUnitEntry !== undefined &&
        topUnitEntry[1] > secondUnitEntry[1];
      const majorityUnit = hasStrictMajority ? topUnitEntry[0] : null;
      const distinctUnitsLabel = sortedUnits.map(([u]) => u).join(', ');

      for (const item of group) {
        if (item.unitCanon.length === 0) continue;
        if (majorityUnit === null || item.unitCanon !== majorityUnit) {
          findings.push(
            makeFinding(
              'MIXED_UNITS_IN_SERIES',
              item.record,
              `Unidade "${item.record.unit}" conflita com outras unidades na série ${canonicalParamLabel} (${distinctUnitsLabel}).`,
              {
                observedUnit: item.unitCanon,
                expectedMajorityUnit: majorityUnit,
                distinctUnits: distinctUnitsLabel,
              },
            ),
          );
        }
      }
    }

    // 3. UNIT_FACTOR_1000X_JUMP
    const positiveForJump = group.filter(
      (item) =>
        !poisonedForStatsIds.has(item.record.id) &&
        item.record.censored !== true &&
        item.record.numericValue !== null &&
        Number.isFinite(item.record.numericValue) &&
        item.record.numericValue > 0,
    );

    if (positiveForJump.length === 2) {
      const a = positiveForJump[0];
      const b = positiveForJump[1];
      if (
        a !== undefined &&
        b !== undefined &&
        a.record.numericValue !== null &&
        b.record.numericValue !== null
      ) {
        const hi = Math.max(a.record.numericValue, b.record.numericValue);
        const lo = Math.min(a.record.numericValue, b.record.numericValue);
        const ratio = hi / lo;
        if (ratio >= unitJumpRatioThreshold) {
          for (const item of [a, b]) {
            findings.push(
              makeFinding(
                'UNIT_FACTOR_1000X_JUMP',
                item.record,
                `Razão de ${formatNumPt(ratio)}x entre medições de ${canonicalParamLabel} indica provável erro de fator 1000x (ex.: mg/L vs ug/L).`,
                {
                  numericValue: item.record.numericValue,
                  peerRatio: Number(ratio.toFixed(2)),
                  thresholdRatio: unitJumpRatioThreshold,
                },
              ),
            );
          }
        }
      }
    } else if (positiveForJump.length >= 3) {
      const posVals = positiveForJump
        .map((item) => item.record.numericValue)
        .filter((v): v is number => v !== null);
      const seriesMedian = computeMedian(posVals);
      if (Number.isFinite(seriesMedian) && seriesMedian > 0) {
        for (const item of positiveForJump) {
          const val = item.record.numericValue;
          if (val === null) continue;
          const ratio = val >= seriesMedian ? val / seriesMedian : seriesMedian / val;
          if (ratio >= unitJumpRatioThreshold) {
            findings.push(
              makeFinding(
                'UNIT_FACTOR_1000X_JUMP',
                item.record,
                `Valor ${formatNumPt(val)} ${item.record.unit} diverge ${formatNumPt(ratio)}x da mediana da série (${formatNumPt(seriesMedian)}), compatível com erro de unidade 1000x.`,
                {
                  numericValue: val,
                  seriesMedian: Number(seriesMedian.toFixed(6)),
                  ratioVsMedian: Number(ratio.toFixed(2)),
                  thresholdRatio: unitJumpRatioThreshold,
                },
              ),
            );
          }
        }
      }
    }

    // Statistical outlier screening (9, 10, 11): per consistent unit when mixed units exist, or whole param+matrix
    const statSubgroups = new Map<string, AnnotatedRecord[]>();
    for (const item of group) {
      if (
        poisonedForStatsIds.has(item.record.id) ||
        item.record.censored === true ||
        item.record.numericValue === null ||
        !Number.isFinite(item.record.numericValue)
      ) {
        continue;
      }
      const subKey = item.unitCanon;
      const sub = statSubgroups.get(subKey);
      if (sub === undefined) {
        statSubgroups.set(subKey, [item]);
      } else {
        sub.push(item);
      }
    }

    const totalValidForParam = [...statSubgroups.values()].reduce(
      (acc, items) => acc + items.length,
      0,
    );

    if (totalValidForParam < minStatisticalSampleSize) {
      // 11. INSUFFICIENT_SAMPLE_SIZE_N_LT_5 — honest refusal to certify statistical screening
      const notePtBr = `Série ${canonicalParamLabel}${canonicalMatrixLabel ? ` (${canonicalMatrixLabel})` : ''} possui n = ${totalValidForParam} (< ${minStatisticalSampleSize}): recusa honesta de atestar normalidade ou ausência de valores extremos.`;
      seriesStatisticalStatus.push(
        Object.freeze({
          parameterKey: canonicalParamLabel,
          matrix: canonicalMatrixLabel,
          validNumericCount: totalValidForParam,
          minRequiredSampleSize: minStatisticalSampleSize,
          status: 'unscreened_n_lt_5',
          notePtBr,
        }),
      );

      // Attach caveat finding to non-poisoned records in this series
      const targetRecords = group.filter((item) => !poisonedForStatsIds.has(item.record.id));
      for (const item of targetRecords) {
        findings.push(
          makeFinding('INSUFFICIENT_SAMPLE_SIZE_N_LT_5', item.record, notePtBr, {
            sampleSizeN: totalValidForParam,
            minRequiredSampleSize: minStatisticalSampleSize,
          }),
        );
      }
    } else {
      seriesStatisticalStatus.push(
        Object.freeze({
          parameterKey: canonicalParamLabel,
          matrix: canonicalMatrixLabel,
          validNumericCount: totalValidForParam,
          minRequiredSampleSize: minStatisticalSampleSize,
          status: 'screened',
          notePtBr: `Série ${canonicalParamLabel} triada estatisticamente (n = ${totalValidForParam} >= ${minStatisticalSampleSize}).`,
        }),
      );

      for (const [, subItems] of statSubgroups.entries()) {
        if (subItems.length < minStatisticalSampleSize) continue;

        const values = subItems
          .map((item) => item.record.numericValue)
          .filter((v): v is number => v !== null);
        const sortedAsc = [...values].sort((a, b) => a - b);

        // 9. TUKEY_OUTLIER_3X_IQR
        const q1 = computeQuantileLinear(sortedAsc, 0.25);
        const q3 = computeQuantileLinear(sortedAsc, 0.75);
        const iqr = q3 - q1;
        const lowerFence = q1 - tukeyIqrMultiplier * iqr;
        const upperFence = q3 + tukeyIqrMultiplier * iqr;

        for (const item of subItems) {
          const val = item.record.numericValue;
          if (val === null) continue;
          if (val < lowerFence || val > upperFence) {
            findings.push(
              makeFinding(
                'TUKEY_OUTLIER_3X_IQR',
                item.record,
                `Valor ${formatNumPt(val)} ${item.record.unit} está fora dos limites extremos de Tukey 3xIQR ([${formatNumPt(lowerFence)}, ${formatNumPt(upperFence)}]).`,
                {
                  numericValue: val,
                  q1: Number(q1.toFixed(6)),
                  q3: Number(q3.toFixed(6)),
                  iqr: Number(iqr.toFixed(6)),
                  lowerFence: Number(lowerFence.toFixed(6)),
                  upperFence: Number(upperFence.toFixed(6)),
                  sampleSizeN: subItems.length,
                },
              ),
            );
          }
        }

        // 10. MODIFIED_ZSCORE_OUTLIER (Iglewicz-Hoaglin: |0.6745 * (x - median) / MAD| > 3.5)
        const medianVal = computeMedian(values);
        const absDevs = values.map((v) => Math.abs(v - medianVal));
        const mad = computeMedian(absDevs);
        if (Number.isFinite(mad) && mad > 0) {
          for (const item of subItems) {
            const val = item.record.numericValue;
            if (val === null) continue;
            const modZ = (0.6745 * (val - medianVal)) / mad;
            if (Math.abs(modZ) > modifiedZScoreThreshold) {
              findings.push(
                makeFinding(
                  'MODIFIED_ZSCORE_OUTLIER',
                  item.record,
                  `Valor ${formatNumPt(val)} ${item.record.unit} excede o escore Z modificado de Iglewicz-Hoaglin (|M| = ${formatNumPt(Math.abs(modZ))} > ${modifiedZScoreThreshold}).`,
                  {
                    numericValue: val,
                    median: Number(medianVal.toFixed(6)),
                    mad: Number(mad.toFixed(6)),
                    modifiedZScore: Number(modZ.toFixed(4)),
                    threshold: modifiedZScoreThreshold,
                    sampleSizeN: subItems.length,
                  },
                ),
              );
            }
          }
        }
      }
    }
  }

  // Pass 3: Group by (stationId, parameterKey, matrix) for 7 (duplicate conflict), 8 (temporal gap), 13 (stuck sensor)
  const byStationParamMatrix = new Map<string, AnnotatedRecord[]>();
  for (const item of annotated) {
    if (item.stationNorm.length === 0 || item.paramNorm.length === 0) continue;
    const key = `${item.stationNorm}::${item.paramNorm}::${item.matrixNorm}`;
    const list = byStationParamMatrix.get(key);
    if (list === undefined) {
      byStationParamMatrix.set(key, [item]);
    } else {
      list.push(item);
    }
  }

  const conflictsSideBySide: TimestampConflictSideBySide[] = [];

  for (const [spmKey, group] of [...byStationParamMatrix.entries()].sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0,
  )) {
    // 7. DUPLICATE_TIMESTAMP_CONFLICT
    const byTimestamp = new Map<string, AnnotatedRecord[]>();
    for (const item of group) {
      if (item.record.sampledAtIso === undefined) continue;
      const trimmedTs = item.record.sampledAtIso.trim();
      if (trimmedTs.length === 0) continue;
      const tsKey =
        item.parsedTs !== null && item.parsedTs.valid && item.parsedTs.epochMs !== null
          ? `ms:${item.parsedTs.epochMs}`
          : `raw:${trimmedTs}`;
      const bucket = byTimestamp.get(tsKey);
      if (bucket === undefined) {
        byTimestamp.set(tsKey, [item]);
      } else {
        bucket.push(item);
      }
    }

    for (const [tsKey, dupItems] of byTimestamp.entries()) {
      if (dupItems.length < 2) continue;
      const signatures = new Set(
        dupItems.map(
          (it) =>
            `${it.record.numericValue ?? 'null'}|${it.unitCanon}|${it.record.censored === true ? 'C' : 'D'}|${it.record.detectionLimit ?? 'null'}`,
        ),
      );
      if (signatures.size < 2) continue;

      const anchor = dupItems[0];
      if (anchor === undefined) continue;
      const conflictKey = `${spmKey}::${tsKey}`;
      const candidates: TimestampConflictCandidate[] = dupItems.map((it) =>
        Object.freeze({
          recordId: it.record.id,
          rawValue: it.record.rawValue,
          numericValue: it.record.numericValue,
          unit: it.record.unit,
          censored: it.record.censored === true,
          detectionLimit: it.record.detectionLimit ?? null,
          sourceRef: it.record.sourceRef ?? null,
        }),
      );
      const notePtBr = `Foram encontrados ${dupItems.length} valores conflitantes em ${anchor.record.stationId} / ${anchor.record.parameterKey} na data ${anchor.record.sampledAtIso ?? ''}. Nenhuma sobrescrita silenciosa foi aplicada.`;

      conflictsSideBySide.push(
        Object.freeze({
          conflictKey,
          stationId: anchor.record.stationId,
          parameterKey: anchor.record.parameterKey,
          matrix: anchor.record.matrix ?? '',
          sampledAtIso: anchor.record.sampledAtIso ?? '',
          candidates: Object.freeze(candidates),
          resolutionRequired: true as const,
          notePtBr,
        }),
      );

      for (const it of dupItems) {
        findings.push(
          makeFinding('DUPLICATE_TIMESTAMP_CONFLICT', it.record, notePtBr, {
            conflictKey,
            conflictingCandidateCount: dupItems.length,
            sampledAtIso: anchor.record.sampledAtIso ?? '',
          }),
        );
      }
    }

    // 8. TEMPORAL_GAP_GT_3X_MEDIAN (series with >= 4 distinct valid dated points)
    const validDated = group
      .filter(
        (item) =>
          item.parsedTs !== null &&
          item.parsedTs.valid &&
          item.parsedTs.epochMs !== null &&
          item.parsedTs.epochMs <= nowMs + futureToleranceMs,
      )
      .sort((a, b) => {
        const aMs = a.parsedTs?.epochMs ?? 0;
        const bMs = b.parsedTs?.epochMs ?? 0;
        if (aMs !== bMs) return aMs - bMs;
        return a.index - b.index;
      });

    // Collapse exact duplicate timestamps for interval calculation
    const uniqueDated: AnnotatedRecord[] = [];
    for (const item of validDated) {
      const prev = uniqueDated[uniqueDated.length - 1];
      if (prev === undefined || prev.parsedTs?.epochMs !== item.parsedTs?.epochMs) {
        uniqueDated.push(item);
      }
    }

    if (uniqueDated.length >= 4) {
      const intervals: { readonly deltaMs: number; readonly afterItem: AnnotatedRecord }[] = [];
      for (let i = 1; i < uniqueDated.length; i += 1) {
        const prev = uniqueDated[i - 1];
        const curr = uniqueDated[i];
        if (
          prev === undefined ||
          curr === undefined ||
          prev.parsedTs?.epochMs === null ||
          prev.parsedTs?.epochMs === undefined ||
          curr.parsedTs?.epochMs === null ||
          curr.parsedTs?.epochMs === undefined
        ) {
          continue;
        }
        const deltaMs = curr.parsedTs.epochMs - prev.parsedTs.epochMs;
        if (deltaMs > 0) {
          intervals.push({ deltaMs, afterItem: curr });
        }
      }

      if (intervals.length >= 3) {
        const medianIntervalMs = computeMedian(intervals.map((iv) => iv.deltaMs));
        if (Number.isFinite(medianIntervalMs) && medianIntervalMs > 0) {
          for (const iv of intervals) {
            const ratio = iv.deltaMs / medianIntervalMs;
            if (ratio > temporalGapMultiplier) {
              const gapHours = iv.deltaMs / 3_600_000;
              const medianHours = medianIntervalMs / 3_600_000;
              findings.push(
                makeFinding(
                  'TEMPORAL_GAP_GT_3X_MEDIAN',
                  iv.afterItem.record,
                  `Lacuna temporal de ${formatNumPt(gapHours)} h (${formatNumPt(ratio)}x o intervalo mediano de ${formatNumPt(medianHours)} h) em ${iv.afterItem.record.stationId} / ${iv.afterItem.record.parameterKey}.`,
                  {
                    gapHours: Number(gapHours.toFixed(2)),
                    medianIntervalHours: Number(medianHours.toFixed(2)),
                    gapRatio: Number(ratio.toFixed(2)),
                    multiplierThreshold: temporalGapMultiplier,
                  },
                ),
              );
            }
          }
        }
      }
    }

    // 13. STUCK_SENSOR_ZERO_VARIANCE (n >= 5 consecutive identical non-censored numeric readings)
    const orderedForStuck = [...group].sort((a, b) => {
      const aValid = a.parsedTs !== null && a.parsedTs.valid && a.parsedTs.epochMs !== null;
      const bValid = b.parsedTs !== null && b.parsedTs.valid && b.parsedTs.epochMs !== null;
      if (aValid && bValid) {
        const diff = (a.parsedTs?.epochMs ?? 0) - (b.parsedTs?.epochMs ?? 0);
        if (diff !== 0) return diff;
      }
      return a.index - b.index;
    });

    let run: AnnotatedRecord[] = [];
    const flushStuckRun = (): void => {
      if (run.length >= stuckSensorRunLength) {
        const sampleVal = run[0]?.record.numericValue ?? 0;
        for (const item of run) {
          findings.push(
            makeFinding(
              'STUCK_SENSOR_ZERO_VARIANCE',
              item.record,
              `Sequência de ${run.length} leituras consecutivas idênticas (${formatNumPt(sampleVal)} ${item.record.unit}, variância zero) em ${item.record.stationId} / ${item.record.parameterKey}.`,
              {
                runLength: run.length,
                repeatedValue: sampleVal,
                variance: 0,
              },
            ),
          );
        }
      }
      run = [];
    };

    for (const item of orderedForStuck) {
      const eligible =
        !poisonedForStatsIds.has(item.record.id) &&
        item.record.censored !== true &&
        item.record.numericValue !== null &&
        Number.isFinite(item.record.numericValue);

      if (!eligible) {
        flushStuckRun();
        continue;
      }

      const prev = run[run.length - 1];
      if (
        prev === undefined ||
        (prev.record.numericValue === item.record.numericValue && prev.unitCanon === item.unitCanon)
      ) {
        run.push(item);
      } else {
        flushStuckRun();
        run.push(item);
      }
    }
    flushStuckRun();
  }

  const countsMutable: Record<DataAnomalyCode, number> = {
    IMPOSSIBLE_PHYSICAL_RANGE: 0,
    NEGATIVE_CONCENTRATION: 0,
    UNIT_FACTOR_1000X_JUMP: 0,
    MIXED_UNITS_IN_SERIES: 0,
    EMPTY_CELL_AS_ZERO_RISK: 0,
    FUTURE_OR_INVALID_TIMESTAMP: 0,
    DUPLICATE_TIMESTAMP_CONFLICT: 0,
    TEMPORAL_GAP_GT_3X_MEDIAN: 0,
    TUKEY_OUTLIER_3X_IQR: 0,
    MODIFIED_ZSCORE_OUTLIER: 0,
    INSUFFICIENT_SAMPLE_SIZE_N_LT_5: 0,
    CENSORED_VALUE_INCONSISTENT: 0,
    STUCK_SENSOR_ZERO_VARIANCE: 0,
    MISSING_STATION_OR_PARAMETER: 0,
  };
  for (const f of findings) {
    countsMutable[f.code] += 1;
  }

  return Object.freeze({
    analyzedRecordCount: records.length,
    findings: Object.freeze(findings),
    countsByCode: Object.freeze(countsMutable),
    conflictsSideBySide: Object.freeze(conflictsSideBySide),
    seriesStatisticalStatus: Object.freeze(seriesStatisticalStatus),
    nowIsoUsed,
  });
}

// ---------------------------------------------------------------------------
// 6. Deliverable 1B — 3-Bucket Pre-Commit Gatekeeper ("3 Baldes")
// ---------------------------------------------------------------------------

export function evaluateThreeBucketGatekeeper(
  records: readonly GatekeeperMeasurementInput[],
  options: AnomalyDetectionOptions = {},
): ThreeBucketGatekeeperReport {
  const anomalyReport = detectFourteenDataAnomalies(records, options);

  const findingsByRecordId = new Map<string, DataAnomalyFinding[]>();
  for (const f of anomalyReport.findings) {
    const existing = findingsByRecordId.get(f.recordId);
    if (existing === undefined) {
      findingsByRecordId.set(f.recordId, [f]);
    } else {
      existing.push(f);
    }
  }

  const admit: GatekeeperClassifiedRecord[] = [];
  const admitWithCaveat: GatekeeperClassifiedRecord[] = [];
  const quarantine: GatekeeperClassifiedRecord[] = [];

  for (const rec of records) {
    const recFindings = findingsByRecordId.get(rec.id) ?? [];
    const hasCritical = recFindings.some((f) => f.bucket === 'quarantine');
    const hasWarning = recFindings.some((f) => f.bucket === 'admitWithCaveat');

    const bucket: GatekeeperBucket = hasCritical
      ? 'quarantine'
      : hasWarning
        ? 'admitWithCaveat'
        : 'admit';

    const classified: GatekeeperClassifiedRecord = Object.freeze({
      record: rec,
      bucket,
      bucketLabelPtBr: GATEKEEPER_BUCKET_LABELS_PT_BR[bucket],
      findings: Object.freeze([...recFindings]),
    });

    if (bucket === 'quarantine') {
      quarantine.push(classified);
    } else if (bucket === 'admitWithCaveat') {
      admitWithCaveat.push(classified);
    } else {
      admit.push(classified);
    }
  }

  // Group findings by (anomalyCode, parameterKey) so repeated issues become 1 decision card
  const groupMap = new Map<
    string,
    {
      readonly anomalyCode: DataAnomalyCode;
      readonly parameterKey: string;
      readonly recordIds: Set<string>;
      occurrenceCount: number;
    }
  >();

  for (const f of anomalyReport.findings) {
    const paramDisplay = f.parameterKey.trim().length > 0 ? f.parameterKey.trim() : '(sem parâmetro)';
    const paramKeyNorm = normalizeKey(paramDisplay) || '__missing__';
    const groupKey = `${f.code}::${paramKeyNorm}`;
    const existing = groupMap.get(groupKey);
    if (existing === undefined) {
      groupMap.set(groupKey, {
        anomalyCode: f.code,
        parameterKey: paramDisplay,
        recordIds: new Set([f.recordId]),
        occurrenceCount: 1,
      });
    } else {
      existing.recordIds.add(f.recordId);
      existing.occurrenceCount += 1;
    }
  }

  const groupedRootCauses: GatekeeperRootCauseGroup[] = [...groupMap.entries()]
    .map(([groupKey, entry]) => {
      const meta = ANOMALY_METADATA_PT_BR[entry.anomalyCode];
      const affectedIds = [...entry.recordIds];
      const plural = entry.occurrenceCount === 1 ? 'ocorrência' : 'ocorrências';
      return Object.freeze({
        groupKey,
        anomalyCode: entry.anomalyCode,
        parameterKey: entry.parameterKey,
        severity: meta.severity,
        bucket: meta.bucket,
        bucketLabelPtBr: GATEKEEPER_BUCKET_LABELS_PT_BR[meta.bucket],
        occurrenceCount: entry.occurrenceCount,
        affectedRecordIds: Object.freeze(affectedIds),
        titlePtBr: `${meta.titlePtBr} — ${entry.parameterKey}`,
        summaryPtBr: `${entry.occurrenceCount} ${plural} agrupadas para "${entry.parameterKey}" (${GATEKEEPER_BUCKET_LABELS_PT_BR[meta.bucket]}).`,
        recommendedActionPtBr: meta.recommendedActionPtBr,
      });
    })
    .sort((a, b) => {
      if (a.bucket !== b.bucket) {
        return a.bucket === 'quarantine' ? -1 : 1;
      }
      if (b.occurrenceCount !== a.occurrenceCount) {
        return b.occurrenceCount - a.occurrenceCount;
      }
      return a.groupKey < b.groupKey ? -1 : a.groupKey > b.groupKey ? 1 : 0;
    });

  const totalRecords = records.length;
  const admitCount = admit.length;
  const caveatCount = admitWithCaveat.length;
  const quarantineCount = quarantine.length;
  const conflictCount = anomalyReport.conflictsSideBySide.length;
  const canCommitCleanly = quarantineCount === 0 && caveatCount === 0 && conflictCount === 0;
  const canCommitWithCaveats = quarantineCount === 0 && conflictCount === 0;

  const summary: ThreeBucketGatekeeperSummary = Object.freeze({
    totalRecords,
    admitCount,
    caveatCount,
    quarantineCount,
    canCommitCleanly,
    canCommitWithCaveats,
    conflictCount,
    groupedRootCauseCount: groupedRootCauses.length,
  });

  return Object.freeze({
    admit: Object.freeze(admit),
    admitWithCaveat: Object.freeze(admitWithCaveat),
    quarantine: Object.freeze(quarantine),
    groupedRootCauses: Object.freeze(groupedRootCauses),
    conflictsSideBySide: anomalyReport.conflictsSideBySide,
    findings: anomalyReport.findings,
    seriesStatisticalStatus: anomalyReport.seriesStatisticalStatus,
    summary,
    totalRecords,
    admitCount,
    caveatCount,
    quarantineCount,
    canCommitCleanly,
  });
}

// ---------------------------------------------------------------------------
// 7. Deliverable 1C — Lab QA/QC Stage 2A Validation Engine
// ---------------------------------------------------------------------------

function isBlankSampleType(sampleType: LabSampleType): boolean {
  return (
    sampleType === 'method_blank' ||
    sampleType === 'field_blank' ||
    sampleType === 'trip_blank'
  );
}

function isCommonLabSolvent(
  parameterKey: string,
  extraKeys?: readonly string[],
): boolean {
  const norm = normalizeKey(parameterKey);
  if (norm.includes('phthalate') || norm.includes('ftalato')) return true;
  if (DEFAULT_COMMON_LAB_SOLVENT_KEYS.includes(norm)) return true;
  if (extraKeys !== undefined) {
    for (const key of extraKeys) {
      if (normalizeKey(key) === norm) return true;
    }
  }
  return false;
}

function isSolidMatrix(matrix: string | undefined, unitCanon: string): boolean {
  const norm = normalizeKey(matrix ?? '');
  if (
    norm.includes('soil') ||
    norm.includes('solo') ||
    norm.includes('sediment') ||
    norm.includes('solid') ||
    norm.includes('sludge') ||
    norm.includes('lodo') ||
    norm.includes('waste') ||
    norm.includes('residuo') ||
    norm.includes('rock')
  ) {
    return true;
  }
  if (
    norm.includes('water') ||
    norm.includes('agua') ||
    norm.includes('aqueous') ||
    norm.includes('effluent') ||
    norm.includes('leachate')
  ) {
    return false;
  }
  return unitCanon.endsWith('/kg');
}

function hasLabRejectedQualifier(labQualifier: string | undefined): boolean {
  if (labQualifier === undefined) return false;
  const tokens = labQualifier
    .toUpperCase()
    .split(/[^A-Z0-9+-]+/)
    .filter((t) => t.length > 0);
  return tokens.includes('R');
}

function resolveDefaultHoldingTimeHours(
  paramNorm: string,
  overrides?: Readonly<Record<string, number>>,
): number | null {
  if (overrides !== undefined) {
    const direct = overrides[paramNorm];
    if (direct !== undefined && Number.isFinite(direct) && direct > 0) return direct;
  }
  const builtIn = DEFAULT_HOLDING_TIME_HOURS_BY_PARAMETER[paramNorm];
  if (builtIn !== undefined) return builtIn;
  if (paramNorm.includes('phthalate') || paramNorm.includes('ftalato')) return 168;
  return null;
}

function combineDerivedQualifiers(
  flags: readonly LabQaqcFlagDetail[],
  originallyCensored: boolean,
): DerivedQaqcQualifier {
  let hasR = false;
  let hasUJ = false;
  let hasU = false;
  let hasJ = false;

  for (const flag of flags) {
    if (flag.appliedQualifier === 'R') hasR = true;
    else if (flag.appliedQualifier === 'UJ') hasUJ = true;
    else if (flag.appliedQualifier === 'U') hasU = true;
    else if (flag.appliedQualifier === 'J') hasJ = true;
  }

  if (hasR) return 'R';
  if (hasUJ) return 'UJ';
  if (hasU && hasJ) return 'UJ';
  if (hasU) return 'U';
  if (hasJ) return originallyCensored ? 'UJ' : 'J';
  return 'PASS';
}

export function validateLabQaqcBatch(
  samples: readonly LabQaqcSampleInput[],
  options: LabQaqcOptions = {},
): LabQaqcBatchReport {
  const commonBlankMultiplier = options.commonBlankMultiplier ?? 10;
  const standardBlankMultiplier = options.standardBlankMultiplier ?? 5;
  const defaultAqueousRpdMaxPct = options.defaultAqueousRpdMaxPct ?? 30;
  const defaultSolidRpdMaxPct = options.defaultSolidRpdMaxPct ?? 50;
  const defaultRecoveryMinPct = options.defaultRecoveryMinPct ?? 70;
  const defaultRecoveryMaxPct = options.defaultRecoveryMaxPct ?? 130;
  const severeRecoveryRejectionFloorPct = options.severeRecoveryRejectionFloorPct ?? 10;

  // Index blank hits by (batchId, paramNorm)
  interface BlankHitRecord {
    readonly sampleId: string;
    readonly blankType: LabSampleType;
    readonly value: number;
    readonly unit: string;
    readonly quantitationLimit: number | null;
  }

  const blankHitsByBatchParam = new Map<string, BlankHitRecord[]>();
  const duplicateRowsByBatchParam = new Map<string, LabQaqcSampleInput[]>();
  const recoveryQcRowsByBatchParam = new Map<string, LabQaqcSampleInput[]>();
  const recoveryQcRowsByParentId = new Map<string, LabQaqcSampleInput[]>();
  const fieldById = new Map<string, LabQaqcSampleInput>();

  for (const sample of samples) {
    const bpKey = `${sample.batchId.trim()}::${normalizeKey(sample.parameterKey)}`;
    if (sample.sampleType === 'field') {
      fieldById.set(sample.sampleId, sample);
    }
    if (
      isBlankSampleType(sample.sampleType) &&
      !sample.censored &&
      sample.value !== null &&
      Number.isFinite(sample.value) &&
      sample.value > 0
    ) {
      const list = blankHitsByBatchParam.get(bpKey);
      const hit: BlankHitRecord = {
        sampleId: sample.sampleId,
        blankType: sample.sampleType,
        value: sample.value,
        unit: sample.unit,
        quantitationLimit: sample.quantitationLimit ?? null,
      };
      if (list === undefined) {
        blankHitsByBatchParam.set(bpKey, [hit]);
      } else {
        list.push(hit);
      }
    } else if (sample.sampleType === 'duplicate') {
      const list = duplicateRowsByBatchParam.get(bpKey);
      if (list === undefined) {
        duplicateRowsByBatchParam.set(bpKey, [sample]);
      } else {
        list.push(sample);
      }
    } else if (sample.sampleType === 'surrogate' || sample.sampleType === 'matrix_spike') {
      const list = recoveryQcRowsByBatchParam.get(bpKey);
      if (list === undefined) {
        recoveryQcRowsByBatchParam.set(bpKey, [sample]);
      } else {
        list.push(sample);
      }
      if (sample.parentSampleId !== undefined && sample.parentSampleId.trim().length > 0) {
        const parentKey = sample.parentSampleId.trim();
        const pList = recoveryQcRowsByParentId.get(parentKey);
        if (pList === undefined) {
          recoveryQcRowsByParentId.set(parentKey, [sample]);
        } else {
          pList.push(sample);
        }
      }
    }
  }

  const results: LabQaqcSampleResult[] = [];
  let fieldSampleCount = 0;
  let qcSampleCount = 0;
  let usableForComplianceCount = 0;
  let compliantCount = 0;
  let exceedanceCount = 0;
  let inconclusiveCount = 0;
  let rejectedCount = 0;
  let blankAffectedCount = 0;
  let holdingTimeViolationCount = 0;
  let missingTimezoneCount = 0;

  for (const sample of samples) {
    const paramNorm = normalizeKey(sample.parameterKey);
    const unitCanon = canonicalizeUnit(sample.unit);
    const bpKey = `${sample.batchId.trim()}::${paramNorm}`;
    const isField = sample.sampleType === 'field';
    if (isField) fieldSampleCount += 1;
    else qcSampleCount += 1;

    const flags: LabQaqcFlagDetail[] = [];

    // Preserve incoming validator rejection R
    if (hasLabRejectedQualifier(sample.labQualifier)) {
      flags.push(
        Object.freeze({
          ruleCode: 'LAB_VALIDATOR_REJECTED_R',
          appliedQualifier: 'R',
          notePtBr: `Amostra ${sample.sampleId} já chegou com qualificador de rejeição "R" do laboratório (${sample.labQualifier ?? ''}).`,
          metrics: Object.freeze({ originalLabQualifier: sample.labQualifier ?? '' }),
        }),
      );
    }

    // Rule A: 5x / 10x Blank Contamination Rule
    const commonSolvent = isCommonLabSolvent(sample.parameterKey, options.commonLabSolventKeys);
    const blankMultiplier = commonSolvent ? commonBlankMultiplier : standardBlankMultiplier;
    const batchBlankHits = blankHitsByBatchParam.get(bpKey) ?? [];
    let maxBlankInSampleUnit: number | null = null;
    let maxBlankSourceId: string | null = null;

    for (const hit of batchBlankHits) {
      const converted = convertUnitValue(hit.value, hit.unit, sample.unit);
      const effectiveVal = converted !== null ? converted : hit.value;
      if (maxBlankInSampleUnit === null || effectiveVal > maxBlankInSampleUnit) {
        maxBlankInSampleUnit = effectiveVal;
        maxBlankSourceId = hit.sampleId;
      }
    }

    if (
      isField &&
      maxBlankInSampleUnit !== null &&
      maxBlankInSampleUnit > 0 &&
      !sample.censored &&
      sample.value !== null &&
      Number.isFinite(sample.value)
    ) {
      const blankActionLimit = blankMultiplier * maxBlankInSampleUnit;
      if (sample.value <= blankActionLimit) {
        blankAffectedCount += 1;
        const ql = sample.quantitationLimit ?? null;
        const isTraceBlankAboveQl =
          ql !== null &&
          Number.isFinite(ql) &&
          ql > 0 &&
          maxBlankInSampleUnit < ql &&
          sample.value > ql;

        if (isTraceBlankAboveQl) {
          flags.push(
            Object.freeze({
              ruleCode: 'BLANK_CONTAMINATION_TRACE_J',
              appliedQualifier: 'J',
              notePtBr: `Contaminação traço em branco de lote (${maxBlankSourceId ?? 'branco'} = ${formatNumPt(maxBlankInSampleUnit)} ${sample.unit}, regra ${blankMultiplier}x = ${formatNumPt(blankActionLimit)}): resultado ${formatNumPt(sample.value)} qualificado como estimado (J).`,
              metrics: Object.freeze({
                blankSampleId: maxBlankSourceId,
                blankValue: maxBlankInSampleUnit,
                multiplier: blankMultiplier,
                blankActionLimit,
                sampleValue: sample.value,
              }),
            }),
          );
        } else {
          flags.push(
            Object.freeze({
              ruleCode: 'BLANK_CONTAMINATION_5X_10X_U',
              appliedQualifier: 'U',
              notePtBr: `Contaminação em branco de lote (${maxBlankSourceId ?? 'branco'} = ${formatNumPt(maxBlankInSampleUnit)} ${sample.unit}, regra ${blankMultiplier}x = ${formatNumPt(blankActionLimit)}): resultado ${formatNumPt(sample.value)} reclassificado como não detectado por branco (U).`,
              metrics: Object.freeze({
                blankSampleId: maxBlankSourceId,
                blankValue: maxBlankInSampleUnit,
                multiplier: blankMultiplier,
                blankActionLimit,
                sampleValue: sample.value,
              }),
            }),
          );
        }
      }
    }

    // Rule B: Holding Time Validation with Mandatory Explicit Timezone
    const parsedSampled = parseIsoTimestampStrict(sample.sampledAtIso);
    const parsedAnalyzed =
      sample.analyzedAtIso !== undefined
        ? parseIsoTimestampStrict(sample.analyzedAtIso)
        : null;

    let timezoneValid = true;
    let elapsedHoldingTimeHours: number | null = null;
    const maxHoldingTimeHours =
      sample.maxHoldingTimeHours !== undefined &&
      Number.isFinite(sample.maxHoldingTimeHours) &&
      sample.maxHoldingTimeHours > 0
        ? sample.maxHoldingTimeHours
        : resolveDefaultHoldingTimeHours(paramNorm, options.defaultHoldingTimeHoursByParameter);

    if (!parsedSampled.valid) {
      timezoneValid = false;
      flags.push(
        Object.freeze({
          ruleCode: 'INVALID_ANALYSIS_TIMESTAMP',
          appliedQualifier: 'R',
          notePtBr: `Data/hora de coleta inválida ("${sample.sampledAtIso}") impede validação do prazo de validade analítica (holding time).`,
          metrics: Object.freeze({ sampledAtIso: sample.sampledAtIso }),
        }),
      );
    } else if (!parsedSampled.hasExplicitTimezone) {
      timezoneValid = false;
      missingTimezoneCount += 1;
      flags.push(
        Object.freeze({
          ruleCode: 'MISSING_TIMEZONE_IN_TIMESTAMP',
          appliedQualifier: sample.censored ? 'UJ' : 'J',
          notePtBr: `Data/hora de coleta ("${sample.sampledAtIso}") sem fuso horário explícito (Z ou ±HH:MM): prazo de validade analítica não garantido.`,
          metrics: Object.freeze({ field: 'sampledAtIso', value: sample.sampledAtIso }),
        }),
      );
    }

    if (parsedAnalyzed !== null) {
      if (!parsedAnalyzed.valid) {
        timezoneValid = false;
        flags.push(
          Object.freeze({
            ruleCode: 'INVALID_ANALYSIS_TIMESTAMP',
            appliedQualifier: 'R',
            notePtBr: `Data/hora de análise inválida ("${sample.analyzedAtIso ?? ''}") impede validação do prazo de validade analítica.`,
            metrics: Object.freeze({ analyzedAtIso: sample.analyzedAtIso ?? '' }),
          }),
        );
      } else if (!parsedAnalyzed.hasExplicitTimezone) {
        timezoneValid = false;
        missingTimezoneCount += 1;
        flags.push(
          Object.freeze({
            ruleCode: 'MISSING_TIMEZONE_IN_TIMESTAMP',
            appliedQualifier: sample.censored ? 'UJ' : 'J',
            notePtBr: `Data/hora de análise ("${sample.analyzedAtIso ?? ''}") sem fuso horário explícito (Z ou ±HH:MM): cálculo exato de holding time comprometido.`,
            metrics: Object.freeze({ field: 'analyzedAtIso', value: sample.analyzedAtIso ?? '' }),
          }),
        );
      }

      if (
        parsedSampled.valid &&
        parsedSampled.hasExplicitTimezone &&
        parsedSampled.epochMs !== null &&
        parsedAnalyzed.valid &&
        parsedAnalyzed.hasExplicitTimezone &&
        parsedAnalyzed.epochMs !== null
      ) {
        elapsedHoldingTimeHours = Number(
          ((parsedAnalyzed.epochMs - parsedSampled.epochMs) / 3_600_000).toFixed(4),
        );
        if (elapsedHoldingTimeHours < 0) {
          holdingTimeViolationCount += 1;
          flags.push(
            Object.freeze({
              ruleCode: 'ANALYZED_BEFORE_SAMPLED',
              appliedQualifier: 'R',
              notePtBr: `Cronologia impossível: análise registrada antes da coleta (${formatNumPt(elapsedHoldingTimeHours)} h). Resultado rejeitado (R).`,
              metrics: Object.freeze({ elapsedHoldingTimeHours }),
            }),
          );
        } else if (maxHoldingTimeHours !== null && elapsedHoldingTimeHours > maxHoldingTimeHours) {
          holdingTimeViolationCount += 1;
          const ratio = elapsedHoldingTimeHours / maxHoldingTimeHours;
          if (ratio > 2) {
            flags.push(
              Object.freeze({
                ruleCode: 'HOLDING_TIME_EXCEEDED_GT_2X',
                appliedQualifier: 'R',
                notePtBr: `Prazo de validade analítica excedido em mais de 2x (${formatNumPt(elapsedHoldingTimeHours)} h vs limite ${formatNumPt(maxHoldingTimeHours)} h, razão ${formatNumPt(ratio)}x). Resultado rejeitado (R).`,
                metrics: Object.freeze({
                  elapsedHoldingTimeHours,
                  maxHoldingTimeHours,
                  ratio: Number(ratio.toFixed(3)),
                }),
              }),
            );
          } else {
            flags.push(
              Object.freeze({
                ruleCode: 'HOLDING_TIME_EXCEEDED_1X_TO_2X',
                appliedQualifier: sample.censored ? 'UJ' : 'J',
                notePtBr: `Prazo de validade analítica excedido entre 1x e 2x (${formatNumPt(elapsedHoldingTimeHours)} h vs limite ${formatNumPt(maxHoldingTimeHours)} h). Resultado qualificado como ${sample.censored ? 'UJ' : 'J'}.`,
                metrics: Object.freeze({
                  elapsedHoldingTimeHours,
                  maxHoldingTimeHours,
                  ratio: Number(ratio.toFixed(3)),
                }),
              }),
            );
          }
        }
      }
    }

    // Rule D1: Duplicates RPD% (direct on sample OR linked duplicate QC sample)
    const rpdLimitPct = isSolidMatrix(sample.matrix, unitCanon)
      ? defaultSolidRpdMaxPct
      : defaultAqueousRpdMaxPct;

    const rpdCandidates: { readonly rpdPct: number; readonly sourceId: string }[] = [];
    if (
      sample.rpdPct !== undefined &&
      sample.rpdPct !== null &&
      Number.isFinite(sample.rpdPct)
    ) {
      rpdCandidates.push({ rpdPct: sample.rpdPct, sourceId: sample.sampleId });
    } else if (
      sample.sampleType === 'duplicate' &&
      sample.parentSampleId !== undefined &&
      !sample.censored &&
      sample.value !== null
    ) {
      const parent = fieldById.get(sample.parentSampleId);
      if (parent !== undefined && !parent.censored && parent.value !== null) {
        const mean = (parent.value + sample.value) / 2;
        if (mean > 0) {
          const computedRpd = (Math.abs(parent.value - sample.value) / mean) * 100;
          rpdCandidates.push({ rpdPct: computedRpd, sourceId: sample.sampleId });
        }
      }
    }

    if (isField) {
      const batchDuplicates = duplicateRowsByBatchParam.get(bpKey) ?? [];
      for (const dup of batchDuplicates) {
        const linked =
          dup.parentSampleId !== undefined
            ? dup.parentSampleId === sample.sampleId
            : normalizeKey(dup.stationId) === normalizeKey(sample.stationId);
        if (!linked) continue;

        if (dup.rpdPct !== undefined && dup.rpdPct !== null && Number.isFinite(dup.rpdPct)) {
          rpdCandidates.push({ rpdPct: dup.rpdPct, sourceId: dup.sampleId });
        } else if (!dup.censored && dup.value !== null && !sample.censored && sample.value !== null) {
          const mean = (sample.value + dup.value) / 2;
          if (mean > 0) {
            const computedRpd = (Math.abs(sample.value - dup.value) / mean) * 100;
            rpdCandidates.push({ rpdPct: computedRpd, sourceId: dup.sampleId });
          }
        }
      }
    }

    const worstRpd = rpdCandidates.reduce<{ readonly rpdPct: number; readonly sourceId: string } | null>(
      (acc, cur) => (acc === null || cur.rpdPct > acc.rpdPct ? cur : acc),
      null,
    );
    if (worstRpd !== null && worstRpd.rpdPct > rpdLimitPct) {
      flags.push(
        Object.freeze({
          ruleCode: 'RPD_OUT_OF_RANGE',
          appliedQualifier: sample.censored ? 'UJ' : 'J',
          notePtBr: `Diferença percentual relativa de duplicata fora da faixa (RPD = ${formatNumPt(worstRpd.rpdPct)}% > limite ${rpdLimitPct}% via ${worstRpd.sourceId}). Resultado qualificado como ${sample.censored ? 'UJ' : 'J'}.`,
          metrics: Object.freeze({
            rpdPct: Number(worstRpd.rpdPct.toFixed(2)),
            rpdLimitPct,
            sourceId: worstRpd.sourceId,
          }),
        }),
      );
    }

    // Rule D2: Surrogate / Matrix Spike Recovery% (direct on sample OR linked QC sample)
    interface RecoveryObservation {
      readonly recoveryPct: number;
      readonly minPct: number;
      readonly maxPct: number;
      readonly sourceId: string;
      readonly sourceType: LabSampleType;
    }

    const recoveryObs: RecoveryObservation[] = [];
    if (
      sample.recoveryPct !== undefined &&
      sample.recoveryPct !== null &&
      Number.isFinite(sample.recoveryPct)
    ) {
      recoveryObs.push({
        recoveryPct: sample.recoveryPct,
        minPct: sample.recoveryMinPct ?? defaultRecoveryMinPct,
        maxPct: sample.recoveryMaxPct ?? defaultRecoveryMaxPct,
        sourceId: sample.sampleId,
        sourceType: sample.sampleType,
      });
    }

    if (isField) {
      const seenQcIds = new Set<string>();
      const candidateQcRows: LabQaqcSampleInput[] = [
        ...(recoveryQcRowsByBatchParam.get(bpKey) ?? []),
        ...(recoveryQcRowsByParentId.get(sample.sampleId.trim()) ?? []),
      ];
      for (const qcRow of candidateQcRows) {
        if (seenQcIds.has(qcRow.sampleId)) continue;
        seenQcIds.add(qcRow.sampleId);
        if (
          qcRow.recoveryPct === undefined ||
          qcRow.recoveryPct === null ||
          !Number.isFinite(qcRow.recoveryPct)
        ) {
          continue;
        }
        const linked =
          qcRow.parentSampleId !== undefined
            ? qcRow.parentSampleId.trim() === sample.sampleId.trim()
            : true; // batch-level surrogate / matrix spike applies across the batch+parameter
        if (!linked) continue;
        recoveryObs.push({
          recoveryPct: qcRow.recoveryPct,
          minPct: qcRow.recoveryMinPct ?? sample.recoveryMinPct ?? defaultRecoveryMinPct,
          maxPct: qcRow.recoveryMaxPct ?? sample.recoveryMaxPct ?? defaultRecoveryMaxPct,
          sourceId: qcRow.sampleId,
          sourceType: qcRow.sampleType,
        });
      }
    }

    for (const obs of recoveryObs) {
      if (obs.recoveryPct < severeRecoveryRejectionFloorPct) {
        flags.push(
          Object.freeze({
            ruleCode: 'SEVERE_RECOVERY_FAILURE_LT_10PCT',
            appliedQualifier: 'R',
            notePtBr: `Falha severa de recuperação (${formatNumPt(obs.recoveryPct)}% < ${severeRecoveryRejectionFloorPct}% em ${obs.sourceId}): resultado rejeitado (R) e excluído da aprovação de conformidade.`,
            metrics: Object.freeze({
              recoveryPct: obs.recoveryPct,
              severeFloorPct: severeRecoveryRejectionFloorPct,
              sourceId: obs.sourceId,
              sourceType: obs.sourceType,
            }),
          }),
        );
      } else if (obs.recoveryPct < obs.minPct) {
        flags.push(
          Object.freeze({
            ruleCode: 'RECOVERY_BELOW_ACCEPTANCE_RANGE',
            appliedQualifier: sample.censored ? 'UJ' : 'J',
            notePtBr: `Recuperação abaixo da faixa aceitável (${formatNumPt(obs.recoveryPct)}% < ${obs.minPct}% em ${obs.sourceId}): resultado qualificado como ${sample.censored ? 'UJ' : 'J'}.`,
            metrics: Object.freeze({
              recoveryPct: obs.recoveryPct,
              minPct: obs.minPct,
              maxPct: obs.maxPct,
              sourceId: obs.sourceId,
            }),
          }),
        );
      } else if (obs.recoveryPct > obs.maxPct) {
        flags.push(
          Object.freeze({
            ruleCode: 'RECOVERY_ABOVE_ACCEPTANCE_RANGE',
            appliedQualifier: sample.censored ? 'UJ' : 'J',
            notePtBr: `Recuperação acima da faixa aceitável (${formatNumPt(obs.recoveryPct)}% > ${obs.maxPct}% em ${obs.sourceId}): resultado qualificado como ${sample.censored ? 'UJ' : 'J'}.`,
            metrics: Object.freeze({
              recoveryPct: obs.recoveryPct,
              minPct: obs.minPct,
              maxPct: obs.maxPct,
              sourceId: obs.sourceId,
            }),
          }),
        );
      }
    }

    const derivedQualifier = combineDerivedQualifiers(flags, sample.censored);

    // Rule C: LQ > Regulatory Limit Anti-False-Compliant Guard & Compliance Verdict
    let complianceVerdict: ComplianceVerdict;
    let usableForCompliance = false;
    let lqExceedsRegulatoryLimit = false;

    const hasRegLimit =
      sample.regulatoryLimit !== undefined &&
      sample.regulatoryLimit !== null &&
      Number.isFinite(sample.regulatoryLimit) &&
      sample.regulatoryLimit > 0;
    const regLimit = hasRegLimit ? (sample.regulatoryLimit as number) : null;
    const hasQl =
      sample.quantitationLimit !== undefined &&
      sample.quantitationLimit !== null &&
      Number.isFinite(sample.quantitationLimit) &&
      sample.quantitationLimit > 0;
    const ql = hasQl ? (sample.quantitationLimit as number) : null;

    if (derivedQualifier === 'R') {
      complianceVerdict = 'REJECTED_UNUSABLE';
      usableForCompliance = false;
      if (isField) rejectedCount += 1;
    } else if (!isField) {
      complianceVerdict = 'NOT_APPLICABLE_QC';
      usableForCompliance = false;
    } else {
      const effectiveNonDetect =
        sample.censored || derivedQualifier === 'U' || derivedQualifier === 'UJ';

      if (regLimit === null) {
        if (effectiveNonDetect && ql === null) {
          complianceVerdict = 'INCONCLUSIVE';
          usableForCompliance = false;
          inconclusiveCount += 1;
          flags.push(
            Object.freeze({
              ruleCode: 'MISSING_LQ_FOR_NON_DETECT_INCONCLUSIVE',
              appliedQualifier: derivedQualifier,
              notePtBr: `Não detectado sem limite de quantificação (LQ) informado na amostra ${sample.sampleId}: conformidade inconclusiva.`,
              metrics: Object.freeze({ quantitationLimit: null }),
            }),
          );
        } else {
          complianceVerdict = 'NOT_EVALUATED';
          usableForCompliance = true;
          usableForComplianceCount += 1;
        }
      } else if (effectiveNonDetect) {
        const effectiveReportingLimit =
          ql !== null
            ? derivedQualifier === 'U' && sample.value !== null && sample.value > ql
              ? sample.value
              : ql
            : derivedQualifier === 'U' && sample.value !== null && sample.value > 0
              ? sample.value
              : null;

        if (effectiveReportingLimit === null) {
          complianceVerdict = 'INCONCLUSIVE';
          usableForCompliance = false;
          inconclusiveCount += 1;
          flags.push(
            Object.freeze({
              ruleCode: 'MISSING_LQ_FOR_NON_DETECT_INCONCLUSIVE',
              appliedQualifier: derivedQualifier,
              notePtBr: `Amostra não detectada sem LQ positivo diante do limite normativo ${formatNumPt(regLimit)} ${sample.unit}: classificada como INCONCLUSIVA (nunca conforme).`,
              metrics: Object.freeze({ regulatoryLimit: regLimit, quantitationLimit: null }),
            }),
          );
        } else if (effectiveReportingLimit > regLimit) {
          lqExceedsRegulatoryLimit = true;
          complianceVerdict = 'INCONCLUSIVE';
          usableForCompliance = false;
          inconclusiveCount += 1;
          flags.push(
            Object.freeze({
              ruleCode: 'LQ_EXCEEDS_REGULATORY_LIMIT_INCONCLUSIVE',
              appliedQualifier: derivedQualifier,
              notePtBr: `Guarda anti-falso-conforme: limite de quantificação (${formatNumPt(effectiveReportingLimit)} ${sample.unit}) é superior ao limite normativo (${formatNumPt(regLimit)} ${sample.unit}). Veredicto obrigatório: INCONCLUSIVO (jamais CONFORME).`,
              metrics: Object.freeze({
                effectiveReportingLimit,
                regulatoryLimit: regLimit,
              }),
            }),
          );
        } else {
          complianceVerdict = 'COMPLIANT';
          usableForCompliance = true;
          usableForComplianceCount += 1;
          compliantCount += 1;
        }
      } else if (sample.value !== null && Number.isFinite(sample.value)) {
        usableForCompliance = true;
        usableForComplianceCount += 1;
        if (sample.value > regLimit) {
          complianceVerdict = 'EXCEEDANCE';
          exceedanceCount += 1;
        } else {
          complianceVerdict = 'COMPLIANT';
          compliantCount += 1;
        }
      } else {
        complianceVerdict = 'INCONCLUSIVE';
        usableForCompliance = false;
        inconclusiveCount += 1;
      }
    }

    const auditNotesPtBr = flags.map((fl) => fl.notePtBr);
    if (auditNotesPtBr.length === 0) {
      auditNotesPtBr.push(
        isField
          ? `Amostra de campo ${sample.sampleId} aprovada na validação Stage 2A (qualificador derivado: PASS).`
          : `Controle de qualidade ${sample.sampleId} (${sample.sampleType}) dentro dos critérios Stage 2A.`,
      );
    }

    results.push(
      Object.freeze({
        sampleId: sample.sampleId,
        batchId: sample.batchId,
        sampleType: sample.sampleType,
        stationId: sample.stationId,
        parameterKey: sample.parameterKey,
        originalLabQualifier: sample.labQualifier ?? null,
        derivedQualifier,
        complianceVerdict,
        usableForCompliance,
        lqExceedsRegulatoryLimit,
        timezoneValid,
        elapsedHoldingTimeHours,
        maxHoldingTimeHours,
        blankRuleMultiplier: blankMultiplier,
        blankMaxHitInBatch: maxBlankInSampleUnit,
        flags: Object.freeze(flags),
        auditNotesPtBr: Object.freeze(auditNotesPtBr),
      }),
    );
  }

  const batchAuditNotes: string[] = [
    `Validação Stage 2A concluída para ${samples.length} registros (${fieldSampleCount} de campo, ${qcSampleCount} de CQ).`,
    `Conformidade: ${usableForComplianceCount} utilizáveis (${compliantCount} conformes, ${exceedanceCount} excedências), ${inconclusiveCount} inconclusivos e ${rejectedCount} rejeitados (R).`,
  ];
  if (blankAffectedCount > 0) {
    batchAuditNotes.push(
      `Regra de brancos 5x/10x qualificou ${blankAffectedCount} amostra(s) de campo no lote.`,
    );
  }
  if (holdingTimeViolationCount > 0) {
    batchAuditNotes.push(
      `Foram detectadas ${holdingTimeViolationCount} violação(ões) de prazo de validade analítica (holding time).`,
    );
  }
  if (missingTimezoneCount > 0) {
    batchAuditNotes.push(
      `Foram detectados ${missingTimezoneCount} carimbo(s) de data/hora sem fuso horário explícito (Z ou ±HH:MM).`,
    );
  }

  return Object.freeze({
    totalSamples: samples.length,
    fieldSampleCount,
    qcSampleCount,
    usableForComplianceCount,
    compliantCount,
    exceedanceCount,
    inconclusiveCount,
    rejectedCount,
    blankAffectedCount,
    holdingTimeViolationCount,
    missingTimezoneCount,
    results: Object.freeze(results),
    auditNotesPtBr: Object.freeze(batchAuditNotes),
  });
}

// ---------------------------------------------------------------------------
// 8. Adapters for TwinProjectSnapshot, AnalyticalObservation & EddAnalyticalRecord
// ---------------------------------------------------------------------------

export function analyticalObservationsToGatekeeperInputs(
  observations: readonly AnalyticalObservation[],
  sourceRef?: string,
): readonly GatekeeperMeasurementInput[] {
  return Object.freeze(
    observations.map((obs) => {
      const censored = obs.belowDetectionLimit === true;
      return Object.freeze({
        id: obs.id,
        stationId: obs.elementId,
        parameterKey: obs.substanceKey,
        rawValue: censored ? `<${obs.concentration}` : String(obs.concentration),
        numericValue: obs.concentration,
        unit: obs.unit,
        censored,
        detectionLimit: censored ? obs.concentration : null,
        matrix: obs.matrix,
        sampledAtIso: obs.sampledAtIso,
        sourceRef: sourceRef ?? obs.campaignCode,
      });
    }),
  );
}

export function twinSnapshotToGatekeeperInputs(
  snapshot: TwinProjectSnapshot,
): readonly GatekeeperMeasurementInput[] {
  return analyticalObservationsToGatekeeperInputs(
    snapshot.observations,
    snapshot.projectId,
  );
}

export function eddRecordsToGatekeeperInputs(
  records: readonly EddAnalyticalRecord[],
  sourceRef?: string,
): readonly GatekeeperMeasurementInput[] {
  return Object.freeze(
    records.map((rec, idx) =>
      Object.freeze({
        id: rec.sampleId ?? rec.labSampleId ?? `edd-row-${rec.lineNumber}-${idx}`,
        stationId: rec.stationId ?? '',
        parameterKey: rec.analyteName ?? rec.casNumber ?? '',
        rawValue: rec.rawResult,
        numericValue: rec.numericValue,
        unit: rec.resultUnit ?? '',
        censored: rec.belowDetectionLimit,
        detectionLimit: rec.censoringLimit ?? rec.quantitationLimit ?? rec.detectionLimit,
        matrix: rec.matrix ?? undefined,
        sampledAtIso: rec.sampledTimestampIso ?? rec.sampledDateIso ?? undefined,
        sourceRef: sourceRef ?? rec.reportId ?? rec.sdgCode ?? undefined,
      }),
    ),
  );
}

function mapEddSampleTypeToLabSampleType(rawSampleType: string | null): LabSampleType {
  const norm = normalizeKey(rawSampleType ?? '');
  if (norm === 'mb' || norm === 'method_blank' || norm === 'branco_metodo' || norm === 'blk') {
    return 'method_blank';
  }
  if (norm === 'fb' || norm === 'field_blank' || norm === 'branco_campo' || norm === 'eb') {
    return 'field_blank';
  }
  if (norm === 'tb' || norm === 'trip_blank' || norm === 'branco_viagem') {
    return 'trip_blank';
  }
  if (norm === 'dup' || norm === 'fd' || norm === 'duplicate' || norm === 'duplicata') {
    return 'duplicate';
  }
  if (norm === 'ms' || norm === 'msd' || norm === 'matrix_spike' || norm === 'fortificacao') {
    return 'matrix_spike';
  }
  if (norm === 'surr' || norm === 'surrogate') {
    return 'surrogate';
  }
  return 'field';
}

export function eddRecordsToLabQaqcInputs(
  records: readonly EddAnalyticalRecord[],
  regulatoryLimitsByParam?: Readonly<Record<string, number>>,
): readonly LabQaqcSampleInput[] {
  return Object.freeze(
    records.map((rec, idx) => {
      const parameterKey = rec.analyteName ?? rec.casNumber ?? '';
      const paramNorm = normalizeKey(parameterKey);
      const regLimit =
        regulatoryLimitsByParam !== undefined
          ? (regulatoryLimitsByParam[parameterKey] ?? regulatoryLimitsByParam[paramNorm] ?? null)
          : null;

      return Object.freeze({
        sampleId: rec.sampleId ?? rec.labSampleId ?? `edd-sample-${rec.lineNumber}-${idx}`,
        batchId: rec.qcBatchId ?? rec.sdgCode ?? rec.reportId ?? 'default-batch',
        sampleType: mapEddSampleTypeToLabSampleType(rec.sampleType),
        stationId: rec.stationId ?? '',
        parameterKey,
        value: rec.numericValue,
        unit: rec.resultUnit ?? '',
        censored: rec.belowDetectionLimit,
        quantitationLimit: rec.quantitationLimit ?? rec.censoringLimit ?? rec.detectionLimit,
        regulatoryLimit: regLimit,
        sampledAtIso: rec.sampledTimestampIso ?? rec.sampledDateIso ?? '',
        analyzedAtIso: rec.analyzedDateIso ?? undefined,
        rpdPct: rec.rpdPct,
        recoveryPct: rec.surrogateRecoveryPct,
        labQualifier: rec.rawQualifier.length > 0 ? rec.rawQualifier : undefined,
        matrix: rec.matrix ?? undefined,
        parentSampleId: rec.parentSampleId ?? undefined,
      });
    }),
  );
}
