// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-012).

export const MS_PER_DAY = 86_400_000;
export const DAYS_PER_JULIAN_YEAR = 365.25;

export const TIMELINE_INTERPOLATION_MODES = ['linear', 'step_hold'] as const;
export type TimelineInterpolationMode = (typeof TIMELINE_INTERPOLATION_MODES)[number];

export const REMEDIATION_MILESTONE_CATEGORIES = [
  'regulatory_order',
  'remediation_start',
  'remediation_stop',
  'engineering_control',
  'institutional_control',
  'monitoring_shift',
] as const;

export type RemediationMilestoneCategory =
  (typeof REMEDIATION_MILESTONE_CATEGORIES)[number];

export type Timeline4DErrorCode =
  | 'TIMELINE_EMPTY_EPOCHS'
  | 'TIMELINE_INVALID_CAMPAIGN_ID'
  | 'TIMELINE_DUPLICATE_CAMPAIGN_ID'
  | 'TIMELINE_INVALID_TIMESTAMP'
  | 'TIMELINE_DUPLICATE_TIMESTAMP'
  | 'TIMELINE_INVALID_MEASUREMENT'
  | 'TIMELINE_DUPLICATE_MEASUREMENT'
  | 'TIMELINE_INVALID_DETECTION_LIMIT'
  | 'TIMELINE_INVALID_CENSORED_VALUE'
  | 'TIMELINE_UNIT_MISMATCH'
  | 'TIMELINE_INVALID_WATER_LEVEL'
  | 'TIMELINE_DUPLICATE_WATER_LEVEL'
  | 'TIMELINE_INVALID_PLUME'
  | 'TIMELINE_DUPLICATE_PLUME'
  | 'TIMELINE_INVALID_MILESTONE'
  | 'TIMELINE_DUPLICATE_MILESTONE_ID'
  | 'TIMELINE_INVALID_INTERPOLATION_MODE'
  | 'TIMELINE_INVALID_PLAYBACK_PARAM';

export class Timeline4DError extends Error {
  readonly code: Timeline4DErrorCode;
  readonly entityId?: string;
  readonly details?: Readonly<Record<string, string | number>>;

  constructor(
    code: Timeline4DErrorCode,
    message: string,
    options?: {
      readonly entityId?: string;
      readonly details?: Readonly<Record<string, string | number>>;
    },
  ) {
    super(message);
    this.name = 'Timeline4DError';
    this.code = code;
    if (options?.entityId !== undefined) {
      this.entityId = options.entityId;
    }
    if (options?.details !== undefined) {
      this.details = options.details;
    }
  }
}

export interface PlumeCentroid3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface EpochMeasurementSample {
  readonly stationId: string;
  readonly substanceKey: string;
  readonly value: number;
  readonly unit: string;
  readonly belowDetectionLimit?: boolean;
  readonly detectionLimit?: number;
  readonly interventionThreshold?: number;
  readonly matrix?: string;
}

export interface EpochWaterLevelReading {
  readonly stationId: string;
  readonly waterLevelElevM: number;
  readonly depthToWaterM?: number;
  readonly freePhaseThicknessM?: number;
}

export interface EpochPlumeSnapshot {
  readonly plumeId: string;
  readonly substanceKey: string;
  readonly areaM2: number;
  readonly volumeM3?: number;
  readonly estimatedMassKg?: number;
  readonly maxConcentration: number;
  readonly unit: string;
  readonly centroid?: PlumeCentroid3D;
}

export interface TimelineCampaignEpoch {
  readonly campaignId: string;
  readonly campaignCode?: string;
  readonly label: string;
  readonly timestampIso: string;
  readonly measurements: readonly EpochMeasurementSample[];
  readonly waterLevels?: readonly EpochWaterLevelReading[];
  readonly plumes?: readonly EpochPlumeSnapshot[];
  readonly notes?: string;
}

export interface NormalizedCampaignEpoch {
  readonly epochIndex: number;
  readonly campaignId: string;
  readonly campaignCode: string;
  readonly label: string;
  readonly timestampIso: string;
  readonly epochMs: number;
  readonly daysSinceStart: number;
  readonly measurements: readonly EpochMeasurementSample[];
  readonly waterLevels: readonly EpochWaterLevelReading[];
  readonly plumes: readonly EpochPlumeSnapshot[];
  readonly notes?: string;
}

export interface EpochMeasurementPoint {
  readonly epochIndex: number;
  readonly campaignId: string;
  readonly campaignCode: string;
  readonly timestampIso: string;
  readonly epochMs: number;
  readonly value: number;
  readonly reportedValue: number;
  readonly unit: string;
  readonly belowDetectionLimit: boolean;
  readonly detectionLimit?: number;
  readonly interventionThreshold?: number;
  readonly matrix?: string;
}

export interface EpochMeasurementSeries {
  readonly seriesKey: string;
  readonly stationId: string;
  readonly substanceKey: string;
  readonly unit: string;
  readonly matrix?: string;
  readonly interventionThreshold?: number;
  readonly points: readonly EpochMeasurementPoint[];
}

export interface EpochWaterLevelPoint {
  readonly epochIndex: number;
  readonly campaignId: string;
  readonly timestampIso: string;
  readonly epochMs: number;
  readonly waterLevelElevM: number;
  readonly depthToWaterM?: number;
  readonly freePhaseThicknessM?: number;
}

export interface EpochWaterLevelSeries {
  readonly stationId: string;
  readonly points: readonly EpochWaterLevelPoint[];
}

export interface EpochPlumePoint {
  readonly epochIndex: number;
  readonly campaignId: string;
  readonly timestampIso: string;
  readonly epochMs: number;
  readonly plumeId: string;
  readonly substanceKey: string;
  readonly areaM2: number;
  readonly volumeM3?: number;
  readonly estimatedMassKg?: number;
  readonly maxConcentration: number;
  readonly unit: string;
  readonly centroid?: PlumeCentroid3D;
}

export interface EpochPlumeSeries {
  readonly plumeId: string;
  readonly substanceKey: string;
  readonly unit: string;
  readonly points: readonly EpochPlumePoint[];
}

export interface RemediationMilestoneEvent {
  readonly milestoneId: string;
  readonly timestampIso: string;
  readonly title: string;
  readonly category: RemediationMilestoneCategory;
  readonly regulatoryRef?: string;
  readonly affectedStationIds?: readonly string[];
  readonly affectedSubstances?: readonly string[];
  readonly description?: string;
}

export interface NormalizedMilestoneEvent extends RemediationMilestoneEvent {
  readonly epochMs: number;
  readonly daysSinceStart: number;
}

export interface CampaignTimeline {
  readonly schemaVersion: 'ecbt.timeline4d/1.0.0';
  readonly startIso: string;
  readonly endIso: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly spanMs: number;
  readonly spanDays: number;
  readonly epochCount: number;
  readonly epochs: readonly NormalizedCampaignEpoch[];
  readonly series: readonly EpochMeasurementSeries[];
  readonly waterLevelSeries: readonly EpochWaterLevelSeries[];
  readonly plumeSeries: readonly EpochPlumeSeries[];
  readonly milestones: readonly NormalizedMilestoneEvent[];
}

export interface EvaluateTimelineOptions {
  readonly interpolationMode?: TimelineInterpolationMode;
}

export type ExtrapolationSide = 'before_start' | 'within_bounds' | 'after_end';

export type InterpolationBasis =
  | 'exact_epoch'
  | 'linear'
  | 'linear_censored_bound'
  | 'step_hold'
  | 'censored_hold'
  | 'clamped_boundary';

export interface FrameMeasurementValue {
  readonly seriesKey: string;
  readonly stationId: string;
  readonly substanceKey: string;
  readonly value: number;
  readonly unit: string;
  readonly displayValue: string;
  readonly belowDetectionLimit: boolean;
  readonly censoredBoundaryInvolved: boolean;
  readonly detectionLimit?: number;
  readonly interventionThreshold?: number;
  readonly exceedsIntervention: boolean;
  readonly extrapolated: boolean;
  readonly extrapolationSide: ExtrapolationSide;
  readonly interpolationBasis: InterpolationBasis;
  readonly previousValue: number | null;
  readonly deltaFromPreviousAbs: number | null;
  readonly deltaFromPreviousPct: number | null;
  readonly deltaUsesCensoredBound: boolean;
  readonly sourceLeftCampaignId: string;
  readonly sourceRightCampaignId: string;
}

export interface FrameWaterLevelValue {
  readonly stationId: string;
  readonly waterLevelElevM: number;
  readonly depthToWaterM?: number;
  readonly freePhaseThicknessM?: number;
  readonly extrapolated: boolean;
  readonly extrapolationSide: ExtrapolationSide;
  readonly deltaFromPreviousM: number | null;
}

export interface FramePlumeValue {
  readonly plumeId: string;
  readonly substanceKey: string;
  readonly areaM2: number;
  readonly volumeM3?: number;
  readonly estimatedMassKg?: number;
  readonly maxConcentration: number;
  readonly unit: string;
  readonly centroid?: PlumeCentroid3D;
  readonly extrapolated: boolean;
  readonly extrapolationSide: ExtrapolationSide;
  readonly deltaAreaFromPreviousPct: number | null;
}

export interface SubstancePeakSummary {
  readonly substanceKey: string;
  readonly maxValue: number;
  readonly unit: string;
  readonly peakStationId: string;
  readonly belowDetectionLimit: boolean;
}

export interface FramePlumeSummary {
  readonly totalSeriesEvaluated: number;
  readonly quantifiedCount: number;
  readonly censoredCount: number;
  readonly exceedanceCount: number;
  readonly peakBySubstance: Readonly<Record<string, SubstancePeakSummary>>;
  readonly totalPlumeAreaM2: number | null;
  readonly totalPlumeMassKg: number | null;
}

export interface TimelineFrameState {
  readonly targetIso: string;
  readonly targetMs: number;
  readonly interpolationMode: TimelineInterpolationMode;
  readonly extrapolated: boolean;
  readonly extrapolationSide: ExtrapolationSide;
  readonly daysSinceStart: number;
  readonly progressRatio: number;
  readonly fractionalCampaignIndex: number;
  readonly previousEpochIndex: number;
  readonly nextEpochIndex: number;
  readonly segmentFraction: number;
  readonly activeCampaignId: string;
  readonly nextCampaignId: string | null;
  readonly measurements: readonly FrameMeasurementValue[];
  readonly deltaFromPreviousPct: Readonly<Record<string, number | null>>;
  readonly waterLevels: readonly FrameWaterLevelValue[];
  readonly plumes: readonly FramePlumeValue[];
  readonly plumeSummary: FramePlumeSummary;
  readonly activeMilestones: readonly NormalizedMilestoneEvent[];
  readonly upcomingMilestones: readonly NormalizedMilestoneEvent[];
  readonly latestMilestone: NormalizedMilestoneEvent | null;
}

export type TimelinePlaybackStatus = 'idle' | 'playing' | 'paused' | 'completed';

export interface TimelinePlaybackState {
  readonly status: TimelinePlaybackStatus;
  readonly currentIso: string;
  readonly currentMs: number;
  readonly progressRatio: number;
  readonly fractionalCampaignIndex: number;
  readonly interpolationMode: TimelineInterpolationMode;
  readonly speedDaysPerSecond: number;
  readonly loop: boolean;
  readonly activeCampaignId: string;
  readonly activeMilestoneCount: number;
}

export interface PlaybackInitOptions {
  readonly interpolationMode?: TimelineInterpolationMode;
  readonly speedDaysPerSecond?: number;
  readonly loop?: boolean;
  readonly startIso?: string;
  readonly status?: TimelinePlaybackStatus;
}

export type ProgressionDirection =
  | 'attenuating'
  | 'growing'
  | 'stable'
  | 'insufficient_data';

export type ProgressionBoundQualifier =
  | 'exact'
  | 'at_least_attenuation'
  | 'at_least_growth'
  | 'both_censored'
  | 'uncertain_due_to_ld_shift'
  | 'insufficient_data';

export interface StationSubstanceProgression {
  readonly seriesKey: string;
  readonly stationId: string;
  readonly substanceKey: string;
  readonly unit: string;
  readonly sampleCount: number;
  readonly firstCampaignId: string;
  readonly lastCampaignId: string;
  readonly firstTimestampIso: string;
  readonly lastTimestampIso: string;
  readonly spanDays: number;
  readonly initialValue: number;
  readonly finalValue: number;
  readonly initialBelowDetectionLimit: boolean;
  readonly finalBelowDetectionLimit: boolean;
  readonly involvesCensoredEndpoint: boolean;
  readonly boundQualifier: ProgressionBoundQualifier;
  readonly absoluteChange: number | null;
  readonly totalChangePct: number | null;
  readonly attenuationPct: number | null;
  readonly linearRatePerDay: number | null;
  readonly linearRatePerYear: number | null;
  readonly annualizedChangePct: number | null;
  readonly firstOrderDecayRatePerYear: number | null;
  readonly halfLifeDays: number | null;
  readonly direction: ProgressionDirection;
}

export interface CampaignProgressionMetrics {
  readonly timelineStartIso: string;
  readonly timelineEndIso: string;
  readonly spanDays: number;
  readonly campaignCount: number;
  readonly seriesCount: number;
  readonly attenuatingCount: number;
  readonly growingCount: number;
  readonly stableCount: number;
  readonly insufficientDataCount: number;
  readonly meanAttenuationPct: number | null;
  readonly maxAttenuationSeriesKey: string | null;
  readonly maxGrowthSeriesKey: string | null;
  readonly bySeries: readonly StationSubstanceProgression[];
  readonly bySeriesMap: Readonly<Record<string, StationSubstanceProgression>>;
}

const VALUE_EPSILON = 1e-12;
const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_TZ_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/;

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInCalendarMonth(year: number, month: number): number {
  switch (month) {
    case 1:
    case 3:
    case 5:
    case 7:
    case 8:
    case 10:
    case 12:
      return 31;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    case 2:
      return isLeapYear(year) ? 29 : 28;
    default:
      return 0;
  }
}

export function buildSeriesKey(stationId: string, substanceKey: string): string {
  return `${stationId}::${substanceKey}`;
}

/**
 * Parses a strict ISO-8601 UTC or explicit-offset timestamp into UTC epoch milliseconds.
 * Rejects timezone-naive datetimes (e.g. "2025-01-01T12:00:00") and impossible calendar dates.
 */
export function parseStrictUtcTimestampMs(timestampIso: string, entityId?: string): number {
  const trimmed = timestampIso.trim();
  if (trimmed.length === 0) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_TIMESTAMP',
      'Timestamp ISO-8601 vazio não é permitido na linha do tempo 4D.',
      entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
    );
  }

  const dateOnlyMatch = ISO_DATE_ONLY_RE.exec(trimmed);
  if (dateOnlyMatch !== null) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const maxDay = daysInCalendarMonth(year, month);
    if (month < 1 || month > 12 || day < 1 || day > maxDay) {
      throw new Timeline4DError(
        'TIMELINE_INVALID_TIMESTAMP',
        `Data ISO-8601 inválida "${timestampIso}" (dia/mês inexistente no calendário).`,
        entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
      );
    }
    return Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  }

  const dtMatch = ISO_DATETIME_TZ_RE.exec(trimmed);
  if (dtMatch === null) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_TIMESTAMP',
      `Timestamp "${timestampIso}" inválido; informe ISO-8601 UTC com sufixo "Z" ou deslocamento "±HH:MM" (ou data "YYYY-MM-DD").`,
      entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
    );
  }

  const year = Number(dtMatch[1]);
  const month = Number(dtMatch[2]);
  const day = Number(dtMatch[3]);
  const hour = Number(dtMatch[4]);
  const minute = Number(dtMatch[5]);
  const second = Number(dtMatch[6]);
  const fracRaw = dtMatch[7];
  const tzToken = dtMatch[8];
  const offsetSignChar = dtMatch[9];
  const offsetHoursRaw = dtMatch[10];
  const offsetMinutesRaw = dtMatch[11];

  const maxDay = daysInCalendarMonth(year, month);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > maxDay ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_TIMESTAMP',
      `Componentes de data/hora fora da faixa válida em "${timestampIso}".`,
      entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
    );
  }

  const millis = fracRaw !== undefined ? Number(fracRaw.slice(0, 3).padEnd(3, '0')) : 0;

  let offsetMs = 0;
  if (tzToken !== 'Z') {
    const offsetHours = Number(offsetHoursRaw);
    const offsetMinutes = Number(offsetMinutesRaw);
    if (offsetHours < 0 || offsetHours > 23 || offsetMinutes < 0 || offsetMinutes > 59) {
      throw new Timeline4DError(
        'TIMELINE_INVALID_TIMESTAMP',
        `Deslocamento de fuso horário inválido em "${timestampIso}".`,
        entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
      );
    }
    const sign = offsetSignChar === '-' ? -1 : 1;
    offsetMs = sign * (offsetHours * 60 + offsetMinutes) * 60_000;
  }

  const epochMs = Date.UTC(year, month - 1, day, hour, minute, second, millis) - offsetMs;
  if (!Number.isFinite(epochMs)) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_TIMESTAMP',
      `Timestamp "${timestampIso}" produziu milissegundos UTC não finitos.`,
      entityId !== undefined ? { entityId, details: { timestampIso } } : { details: { timestampIso } },
    );
  }

  return epochMs;
}

function isValidMilestoneCategory(category: string): category is RemediationMilestoneCategory {
  return REMEDIATION_MILESTONE_CATEGORIES.some((allowed) => allowed === category);
}

function isValidInterpolationMode(mode: string): mode is TimelineInterpolationMode {
  return TIMELINE_INTERPOLATION_MODES.some((allowed) => allowed === mode);
}

function formatDisplayConcentration(
  value: number,
  unit: string,
  belowDetectionLimit: boolean,
): string {
  const clean = roundTo(value, 6);
  const formatted = String(clean);
  return belowDetectionLimit ? `<${formatted} ${unit}` : `${formatted} ${unit}`;
}

function computeDeltaPct(currentValue: number, previousValue: number | null): number | null {
  if (previousValue === null) {
    return null;
  }
  if (Math.abs(previousValue) <= VALUE_EPSILON) {
    return Math.abs(currentValue) <= VALUE_EPSILON ? 0 : null;
  }
  return roundTo(((currentValue - previousValue) / previousValue) * 100, 4);
}

interface ParsedEpochDraft {
  readonly epoch: TimelineCampaignEpoch;
  readonly campaignCode: string;
  readonly epochMs: number;
  readonly canonicalIso: string;
}

/**
 * Compiles and validates a deterministic 4D environmental campaign timeline.
 * Sorts campaigns chronologically by UTC epochMs, strictly rejects invalid or duplicate
 * timestamps/entities without silent discarding, and builds indexed temporal series.
 */
export function buildCampaignTimeline(
  epochs: readonly TimelineCampaignEpoch[],
  milestones: readonly RemediationMilestoneEvent[] = [],
): CampaignTimeline {
  if (epochs.length === 0) {
    throw new Timeline4DError(
      'TIMELINE_EMPTY_EPOCHS',
      'A linha do tempo 4D exige ao menos uma campanha ambiental registrada.',
    );
  }

  const seenCampaignIds = new Set<string>();
  const seenEpochMs = new Map<number, string>();
  const drafts: ParsedEpochDraft[] = [];

  for (const epoch of epochs) {
    const campaignId = epoch.campaignId.trim();
    if (campaignId.length === 0) {
      throw new Timeline4DError(
        'TIMELINE_INVALID_CAMPAIGN_ID',
        'Cada campanha da linha do tempo deve possuir um campaignId não vazio.',
      );
    }
    if (seenCampaignIds.has(campaignId)) {
      throw new Timeline4DError(
        'TIMELINE_DUPLICATE_CAMPAIGN_ID',
        `Identificador de campanha duplicado "${campaignId}".`,
        { entityId: campaignId },
      );
    }
    seenCampaignIds.add(campaignId);

    const epochMs = parseStrictUtcTimestampMs(epoch.timestampIso, campaignId);
    const conflictingId = seenEpochMs.get(epochMs);
    if (conflictingId !== undefined) {
      throw new Timeline4DError(
        'TIMELINE_DUPLICATE_TIMESTAMP',
        `Timestamp UTC duplicado entre as campanhas "${conflictingId}" e "${campaignId}" (${new Date(epochMs).toISOString()}).`,
        {
          entityId: campaignId,
          details: {
            epochMs,
            conflictingCampaignId: conflictingId,
            timestampIso: new Date(epochMs).toISOString(),
          },
        },
      );
    }
    seenEpochMs.set(epochMs, campaignId);

    const campaignCode =
      epoch.campaignCode !== undefined && epoch.campaignCode.trim().length > 0
        ? epoch.campaignCode.trim()
        : campaignId;

    drafts.push({
      epoch,
      campaignCode,
      epochMs,
      canonicalIso: new Date(epochMs).toISOString(),
    });
  }

  drafts.sort((a, b) => a.epochMs - b.epochMs);

  const firstDraft = drafts[0];
  const lastDraft = drafts[drafts.length - 1];
  if (firstDraft === undefined || lastDraft === undefined) {
    throw new Timeline4DError(
      'TIMELINE_EMPTY_EPOCHS',
      'Falha interna ao ordenar campanhas da linha do tempo.',
    );
  }

  const startMs = firstDraft.epochMs;
  const endMs = lastDraft.epochMs;
  const spanMs = endMs - startMs;
  const spanDays = roundTo(spanMs / MS_PER_DAY, 6);

  const normalizedEpochs: NormalizedCampaignEpoch[] = [];
  const seriesBuilder = new Map<
    string,
    {
      readonly stationId: string;
      readonly substanceKey: string;
      readonly unit: string;
      matrix?: string;
      interventionThreshold?: number;
      readonly points: EpochMeasurementPoint[];
    }
  >();
  const waterBuilder = new Map<string, EpochWaterLevelPoint[]>();
  const plumeBuilder = new Map<
    string,
    {
      readonly plumeId: string;
      readonly substanceKey: string;
      readonly unit: string;
      readonly points: EpochPlumePoint[];
    }
  >();

  for (let epochIndex = 0; epochIndex < drafts.length; epochIndex += 1) {
    const draft = drafts[epochIndex];
    if (draft === undefined) {
      continue;
    }

    const { epoch, campaignCode, epochMs, canonicalIso } = draft;
    const campaignId = epoch.campaignId.trim();
    const daysSinceStart = roundTo((epochMs - startMs) / MS_PER_DAY, 6);

    const seenSeriesInEpoch = new Set<string>();
    const normalizedMeasurements: EpochMeasurementSample[] = [];

    for (const rawSample of epoch.measurements) {
      const stationId = rawSample.stationId.trim();
      const substanceKey = rawSample.substanceKey.trim();
      const unit = rawSample.unit.trim();

      if (stationId.length === 0 || substanceKey.length === 0 || unit.length === 0) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_MEASUREMENT',
          `Medição com stationId, substanceKey ou unit vazio na campanha "${campaignId}".`,
          { entityId: campaignId },
        );
      }

      const seriesKey = buildSeriesKey(stationId, substanceKey);
      if (seenSeriesInEpoch.has(seriesKey)) {
        throw new Timeline4DError(
          'TIMELINE_DUPLICATE_MEASUREMENT',
          `Medição duplicada para "${seriesKey}" na campanha "${campaignId}".`,
          { entityId: `${campaignId}:${seriesKey}` },
        );
      }
      seenSeriesInEpoch.add(seriesKey);

      if (!Number.isFinite(rawSample.value) || rawSample.value < 0) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_MEASUREMENT',
          `Valor de concentração inválido (${String(rawSample.value)}) para "${seriesKey}" na campanha "${campaignId}".`,
          { entityId: `${campaignId}:${seriesKey}` },
        );
      }

      if (
        rawSample.interventionThreshold !== undefined &&
        (!Number.isFinite(rawSample.interventionThreshold) || rawSample.interventionThreshold <= 0)
      ) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_MEASUREMENT',
          `Valor de intervenção (VI) inválido (${String(rawSample.interventionThreshold)}) para "${seriesKey}" na campanha "${campaignId}".`,
          { entityId: `${campaignId}:${seriesKey}` },
        );
      }

      const isCensored = rawSample.belowDetectionLimit === true;
      let resolvedDetectionLimit: number | undefined;
      let effectiveValue = rawSample.value;

      if (isCensored) {
        if (rawSample.detectionLimit !== undefined) {
          if (!Number.isFinite(rawSample.detectionLimit) || rawSample.detectionLimit <= 0) {
            throw new Timeline4DError(
              'TIMELINE_INVALID_DETECTION_LIMIT',
              `Limite de detecção (<LD) inválido (${String(rawSample.detectionLimit)}) para "${seriesKey}" na campanha "${campaignId}".`,
              { entityId: `${campaignId}:${seriesKey}` },
            );
          }
          if (rawSample.value > rawSample.detectionLimit + VALUE_EPSILON) {
            throw new Timeline4DError(
              'TIMELINE_INVALID_CENSORED_VALUE',
              `Leitura marcada como <LD para "${seriesKey}" na campanha "${campaignId}" tem valor (${rawSample.value}) superior ao detectionLimit (${rawSample.detectionLimit}).`,
              { entityId: `${campaignId}:${seriesKey}` },
            );
          }
          resolvedDetectionLimit = rawSample.detectionLimit;
        } else if (rawSample.value > 0) {
          resolvedDetectionLimit = rawSample.value;
        } else {
          throw new Timeline4DError(
            'TIMELINE_INVALID_DETECTION_LIMIT',
            `Leitura censurada (<LD) para "${seriesKey}" na campanha "${campaignId}" não pode ser mascarada como zero sem detectionLimit positivo.`,
            { entityId: `${campaignId}:${seriesKey}` },
          );
        }

        // Preserve analytical honesty: anchor censored points at the positive LD ceiling, never 0.
        effectiveValue = resolvedDetectionLimit;
      } else if (rawSample.detectionLimit !== undefined) {
        if (!Number.isFinite(rawSample.detectionLimit) || rawSample.detectionLimit <= 0) {
          throw new Timeline4DError(
            'TIMELINE_INVALID_DETECTION_LIMIT',
            `Limite de detecção inválido (${String(rawSample.detectionLimit)}) para "${seriesKey}" na campanha "${campaignId}".`,
            { entityId: `${campaignId}:${seriesKey}` },
          );
        }
        resolvedDetectionLimit = rawSample.detectionLimit;
      }

      const normalizedSample: EpochMeasurementSample = {
        stationId,
        substanceKey,
        value: rawSample.value,
        unit,
        ...(isCensored ? { belowDetectionLimit: true } : {}),
        ...(resolvedDetectionLimit !== undefined ? { detectionLimit: resolvedDetectionLimit } : {}),
        ...(rawSample.interventionThreshold !== undefined
          ? { interventionThreshold: rawSample.interventionThreshold }
          : {}),
        ...(rawSample.matrix !== undefined ? { matrix: rawSample.matrix } : {}),
      };
      normalizedMeasurements.push(normalizedSample);

      const point: EpochMeasurementPoint = {
        epochIndex,
        campaignId,
        campaignCode,
        timestampIso: canonicalIso,
        epochMs,
        value: effectiveValue,
        reportedValue: rawSample.value,
        unit,
        belowDetectionLimit: isCensored,
        ...(resolvedDetectionLimit !== undefined ? { detectionLimit: resolvedDetectionLimit } : {}),
        ...(rawSample.interventionThreshold !== undefined
          ? { interventionThreshold: rawSample.interventionThreshold }
          : {}),
        ...(rawSample.matrix !== undefined ? { matrix: rawSample.matrix } : {}),
      };

      const existingSeries = seriesBuilder.get(seriesKey);
      if (existingSeries === undefined) {
        seriesBuilder.set(seriesKey, {
          stationId,
          substanceKey,
          unit,
          ...(rawSample.matrix !== undefined ? { matrix: rawSample.matrix } : {}),
          ...(rawSample.interventionThreshold !== undefined
            ? { interventionThreshold: rawSample.interventionThreshold }
            : {}),
          points: [point],
        });
      } else {
        if (existingSeries.unit !== unit) {
          throw new Timeline4DError(
            'TIMELINE_UNIT_MISMATCH',
            `Unidade incompatível para "${seriesKey}" na campanha "${campaignId}": esperado "${existingSeries.unit}", recebido "${unit}".`,
            { entityId: `${campaignId}:${seriesKey}` },
          );
        }
        if (existingSeries.matrix === undefined && rawSample.matrix !== undefined) {
          existingSeries.matrix = rawSample.matrix;
        }
        if (rawSample.interventionThreshold !== undefined) {
          existingSeries.interventionThreshold = rawSample.interventionThreshold;
        }
        existingSeries.points.push(point);
      }
    }

    const seenWaterStations = new Set<string>();
    const normalizedWaterLevels: EpochWaterLevelReading[] = [];
    for (const wl of epoch.waterLevels ?? []) {
      const stationId = wl.stationId.trim();
      if (stationId.length === 0) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_WATER_LEVEL',
          `Leitura de nível d'água sem stationId na campanha "${campaignId}".`,
          { entityId: campaignId },
        );
      }
      if (seenWaterStations.has(stationId)) {
        throw new Timeline4DError(
          'TIMELINE_DUPLICATE_WATER_LEVEL',
          `Leitura piezométrica duplicada para estação "${stationId}" na campanha "${campaignId}".`,
          { entityId: `${campaignId}:${stationId}` },
        );
      }
      seenWaterStations.add(stationId);

      if (!Number.isFinite(wl.waterLevelElevM)) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_WATER_LEVEL',
          `Cota piezométrica não finita na estação "${stationId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${stationId}` },
        );
      }
      if (wl.depthToWaterM !== undefined && (!Number.isFinite(wl.depthToWaterM) || wl.depthToWaterM < 0)) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_WATER_LEVEL',
          `Profundidade do nível d'água (depthToWaterM) inválida na estação "${stationId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${stationId}` },
        );
      }
      if (
        wl.freePhaseThicknessM !== undefined &&
        (!Number.isFinite(wl.freePhaseThicknessM) || wl.freePhaseThicknessM < 0)
      ) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_WATER_LEVEL',
          `Espessura de fase livre (freePhaseThicknessM) inválida na estação "${stationId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${stationId}` },
        );
      }

      const normalizedWl: EpochWaterLevelReading = {
        stationId,
        waterLevelElevM: wl.waterLevelElevM,
        ...(wl.depthToWaterM !== undefined ? { depthToWaterM: wl.depthToWaterM } : {}),
        ...(wl.freePhaseThicknessM !== undefined
          ? { freePhaseThicknessM: wl.freePhaseThicknessM }
          : {}),
      };
      normalizedWaterLevels.push(normalizedWl);

      const wlPoint: EpochWaterLevelPoint = {
        epochIndex,
        campaignId,
        timestampIso: canonicalIso,
        epochMs,
        waterLevelElevM: wl.waterLevelElevM,
        ...(wl.depthToWaterM !== undefined ? { depthToWaterM: wl.depthToWaterM } : {}),
        ...(wl.freePhaseThicknessM !== undefined
          ? { freePhaseThicknessM: wl.freePhaseThicknessM }
          : {}),
      };

      const existingWl = waterBuilder.get(stationId);
      if (existingWl === undefined) {
        waterBuilder.set(stationId, [wlPoint]);
      } else {
        existingWl.push(wlPoint);
      }
    }

    const seenPlumesInEpoch = new Set<string>();
    const normalizedPlumes: EpochPlumeSnapshot[] = [];
    for (const plume of epoch.plumes ?? []) {
      const plumeId = plume.plumeId.trim();
      const substanceKey = plume.substanceKey.trim();
      const unit = plume.unit.trim();
      if (plumeId.length === 0 || substanceKey.length === 0 || unit.length === 0) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_PLUME',
          `Snapshot de pluma com plumeId, substanceKey ou unit vazio na campanha "${campaignId}".`,
          { entityId: campaignId },
        );
      }
      if (seenPlumesInEpoch.has(plumeId)) {
        throw new Timeline4DError(
          'TIMELINE_DUPLICATE_PLUME',
          `Pluma duplicada "${plumeId}" na campanha "${campaignId}".`,
          { entityId: `${campaignId}:${plumeId}` },
        );
      }
      seenPlumesInEpoch.add(plumeId);

      if (
        !Number.isFinite(plume.areaM2) ||
        plume.areaM2 < 0 ||
        !Number.isFinite(plume.maxConcentration) ||
        plume.maxConcentration < 0
      ) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_PLUME',
          `Área ou concentração máxima inválida na pluma "${plumeId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${plumeId}` },
        );
      }
      if (plume.volumeM3 !== undefined && (!Number.isFinite(plume.volumeM3) || plume.volumeM3 < 0)) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_PLUME',
          `Volume inválido na pluma "${plumeId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${plumeId}` },
        );
      }
      if (
        plume.estimatedMassKg !== undefined &&
        (!Number.isFinite(plume.estimatedMassKg) || plume.estimatedMassKg < 0)
      ) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_PLUME',
          `Massa estimada inválida na pluma "${plumeId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${plumeId}` },
        );
      }
      if (
        plume.centroid !== undefined &&
        (!Number.isFinite(plume.centroid.x) ||
          !Number.isFinite(plume.centroid.y) ||
          !Number.isFinite(plume.centroid.z))
      ) {
        throw new Timeline4DError(
          'TIMELINE_INVALID_PLUME',
          `Centroide 3D não finito na pluma "${plumeId}" da campanha "${campaignId}".`,
          { entityId: `${campaignId}:${plumeId}` },
        );
      }

      const normalizedPlume: EpochPlumeSnapshot = {
        plumeId,
        substanceKey,
        areaM2: plume.areaM2,
        maxConcentration: plume.maxConcentration,
        unit,
        ...(plume.volumeM3 !== undefined ? { volumeM3: plume.volumeM3 } : {}),
        ...(plume.estimatedMassKg !== undefined ? { estimatedMassKg: plume.estimatedMassKg } : {}),
        ...(plume.centroid !== undefined ? { centroid: { ...plume.centroid } } : {}),
      };
      normalizedPlumes.push(normalizedPlume);

      const plumePoint: EpochPlumePoint = {
        epochIndex,
        campaignId,
        timestampIso: canonicalIso,
        epochMs,
        plumeId,
        substanceKey,
        areaM2: plume.areaM2,
        maxConcentration: plume.maxConcentration,
        unit,
        ...(plume.volumeM3 !== undefined ? { volumeM3: plume.volumeM3 } : {}),
        ...(plume.estimatedMassKg !== undefined ? { estimatedMassKg: plume.estimatedMassKg } : {}),
        ...(plume.centroid !== undefined ? { centroid: { ...plume.centroid } } : {}),
      };

      const existingPlume = plumeBuilder.get(plumeId);
      if (existingPlume === undefined) {
        plumeBuilder.set(plumeId, {
          plumeId,
          substanceKey,
          unit,
          points: [plumePoint],
        });
      } else {
        if (existingPlume.unit !== unit) {
          throw new Timeline4DError(
            'TIMELINE_UNIT_MISMATCH',
            `Unidade incompatível na pluma "${plumeId}" da campanha "${campaignId}": esperado "${existingPlume.unit}", recebido "${unit}".`,
            { entityId: `${campaignId}:${plumeId}` },
          );
        }
        existingPlume.points.push(plumePoint);
      }
    }

    normalizedEpochs.push({
      epochIndex,
      campaignId,
      campaignCode,
      label: epoch.label,
      timestampIso: canonicalIso,
      epochMs,
      daysSinceStart,
      measurements: normalizedMeasurements,
      waterLevels: normalizedWaterLevels,
      plumes: normalizedPlumes,
      ...(epoch.notes !== undefined ? { notes: epoch.notes } : {}),
    });
  }

  const seenMilestoneIds = new Set<string>();
  const normalizedMilestones: NormalizedMilestoneEvent[] = [];
  for (const milestone of milestones) {
    const milestoneId = milestone.milestoneId.trim();
    if (milestoneId.length === 0 || milestone.title.trim().length === 0) {
      throw new Timeline4DError(
        'TIMELINE_INVALID_MILESTONE',
        'Marco regulatório ou evento de remediação exige milestoneId e title não vazios.',
      );
    }
    if (seenMilestoneIds.has(milestoneId)) {
      throw new Timeline4DError(
        'TIMELINE_DUPLICATE_MILESTONE_ID',
        `Identificador de marco regulatório/remediação duplicado "${milestoneId}".`,
        { entityId: milestoneId },
      );
    }
    seenMilestoneIds.add(milestoneId);

    const rawCategory: string = milestone.category;
    if (!isValidMilestoneCategory(rawCategory)) {
      throw new Timeline4DError(
        'TIMELINE_INVALID_MILESTONE',
        `Categoria de marco inválida "${rawCategory}" em "${milestoneId}".`,
        { entityId: milestoneId },
      );
    }

    const epochMs = parseStrictUtcTimestampMs(milestone.timestampIso, milestoneId);
    normalizedMilestones.push({
      milestoneId,
      timestampIso: new Date(epochMs).toISOString(),
      title: milestone.title,
      category: rawCategory,
      epochMs,
      daysSinceStart: roundTo((epochMs - startMs) / MS_PER_DAY, 6),
      ...(milestone.regulatoryRef !== undefined ? { regulatoryRef: milestone.regulatoryRef } : {}),
      ...(milestone.affectedStationIds !== undefined
        ? { affectedStationIds: [...milestone.affectedStationIds] }
        : {}),
      ...(milestone.affectedSubstances !== undefined
        ? { affectedSubstances: [...milestone.affectedSubstances] }
        : {}),
      ...(milestone.description !== undefined ? { description: milestone.description } : {}),
    });
  }

  normalizedMilestones.sort((a, b) => {
    if (a.epochMs !== b.epochMs) {
      return a.epochMs - b.epochMs;
    }
    return compareCodeUnits(a.milestoneId, b.milestoneId);
  });

  const series: EpochMeasurementSeries[] = [...seriesBuilder.entries()]
    .sort(([keyA], [keyB]) => compareCodeUnits(keyA, keyB))
    .map(([seriesKey, entry]) => ({
      seriesKey,
      stationId: entry.stationId,
      substanceKey: entry.substanceKey,
      unit: entry.unit,
      ...(entry.matrix !== undefined ? { matrix: entry.matrix } : {}),
      ...(entry.interventionThreshold !== undefined
        ? { interventionThreshold: entry.interventionThreshold }
        : {}),
      points: entry.points,
    }));

  const waterLevelSeries: EpochWaterLevelSeries[] = [...waterBuilder.entries()]
    .sort(([stationA], [stationB]) => compareCodeUnits(stationA, stationB))
    .map(([stationId, points]) => ({
      stationId,
      points,
    }));

  const plumeSeries: EpochPlumeSeries[] = [...plumeBuilder.entries()]
    .sort(([plumeA], [plumeB]) => compareCodeUnits(plumeA, plumeB))
    .map(([, entry]) => ({
      plumeId: entry.plumeId,
      substanceKey: entry.substanceKey,
      unit: entry.unit,
      points: entry.points,
    }));

  return {
    schemaVersion: 'ecbt.timeline4d/1.0.0',
    startIso: firstDraft.canonicalIso,
    endIso: lastDraft.canonicalIso,
    startMs,
    endMs,
    spanMs,
    spanDays,
    epochCount: normalizedEpochs.length,
    epochs: normalizedEpochs,
    series,
    waterLevelSeries,
    plumeSeries,
    milestones: normalizedMilestones,
  };
}

interface TemporalBracket<T extends { readonly epochMs: number }> {
  readonly kind: 'before_first' | 'exact' | 'between' | 'after_last';
  readonly leftIndex: number;
  readonly rightIndex: number;
  readonly left: T;
  readonly right: T;
  readonly alpha: number;
}

function locateTemporalBracket<T extends { readonly epochMs: number }>(
  points: readonly T[],
  targetMs: number,
): TemporalBracket<T> {
  const first = points[0];
  const last = points[points.length - 1];
  if (first === undefined || last === undefined) {
    throw new Timeline4DError(
      'TIMELINE_EMPTY_EPOCHS',
      'Série temporal sem pontos para avaliação.',
    );
  }

  if (targetMs < first.epochMs) {
    return {
      kind: 'before_first',
      leftIndex: 0,
      rightIndex: 0,
      left: first,
      right: first,
      alpha: 0,
    };
  }

  if (targetMs > last.epochMs) {
    const lastIdx = points.length - 1;
    return {
      kind: 'after_last',
      leftIndex: lastIdx,
      rightIndex: lastIdx,
      left: last,
      right: last,
      alpha: 0,
    };
  }

  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    if (current === undefined) {
      continue;
    }
    if (targetMs === current.epochMs) {
      return {
        kind: 'exact',
        leftIndex: i,
        rightIndex: i,
        left: current,
        right: current,
        alpha: 0,
      };
    }
    const next = points[i + 1];
    if (next !== undefined && targetMs > current.epochMs && targetMs < next.epochMs) {
      const span = next.epochMs - current.epochMs;
      const alpha = span > 0 ? (targetMs - current.epochMs) / span : 0;
      return {
        kind: 'between',
        leftIndex: i,
        rightIndex: i + 1,
        left: current,
        right: next,
        alpha,
      };
    }
  }

  const lastIdx = points.length - 1;
  return {
    kind: 'exact',
    leftIndex: lastIdx,
    rightIndex: lastIdx,
    left: last,
    right: last,
    alpha: 0,
  };
}

function evaluateMeasurementSeriesAtMs(
  series: EpochMeasurementSeries,
  targetMs: number,
  mode: TimelineInterpolationMode,
): FrameMeasurementValue {
  const bracket = locateTemporalBracket(series.points, targetMs);
  const { left, right, leftIndex, alpha, kind } = bracket;

  const priorToLeft = leftIndex > 0 ? series.points[leftIndex - 1] : undefined;

  let value: number;
  let belowDetectionLimit: boolean;
  let censoredBoundaryInvolved: boolean;
  let detectionLimit: number | undefined;
  let extrapolationSide: ExtrapolationSide = 'within_bounds';
  let interpolationBasis: InterpolationBasis;
  let previousPoint: EpochMeasurementPoint | undefined;

  if (kind === 'before_first' || kind === 'after_last') {
    extrapolationSide = kind === 'before_first' ? 'before_start' : 'after_end';
    interpolationBasis = 'clamped_boundary';
    value = left.value;
    belowDetectionLimit = left.belowDetectionLimit;
    censoredBoundaryInvolved = left.belowDetectionLimit;
    detectionLimit = left.detectionLimit;
    previousPoint = kind === 'after_last' ? priorToLeft : undefined;
  } else if (kind === 'exact') {
    interpolationBasis = 'exact_epoch';
    value = left.value;
    belowDetectionLimit = left.belowDetectionLimit;
    censoredBoundaryInvolved = left.belowDetectionLimit;
    detectionLimit = left.detectionLimit;
    previousPoint = priorToLeft;
  } else if (mode === 'step_hold') {
    interpolationBasis = left.belowDetectionLimit ? 'censored_hold' : 'step_hold';
    value = left.value;
    belowDetectionLimit = left.belowDetectionLimit;
    censoredBoundaryInvolved = left.belowDetectionLimit;
    detectionLimit = left.detectionLimit;
    previousPoint = priorToLeft;
  } else {
    // Linear interpolation between left and right while strictly preserving <LD honesty.
    previousPoint = left;
    const leftCensored = left.belowDetectionLimit;
    const rightCensored = right.belowDetectionLimit;

    if (leftCensored && rightCensored) {
      const leftLd = left.detectionLimit ?? left.value;
      const rightLd = right.detectionLimit ?? right.value;
      const conservativeLd = Math.max(leftLd, rightLd);
      value = conservativeLd;
      belowDetectionLimit = true;
      censoredBoundaryInvolved = true;
      detectionLimit = conservativeLd;
      interpolationBasis = 'censored_hold';
    } else if (leftCensored || rightCensored) {
      const activeLd = leftCensored
        ? (left.detectionLimit ?? left.value)
        : (right.detectionLimit ?? right.value);
      const rawInterpolated = left.value + alpha * (right.value - left.value);
      // Never interpolate a <LD transition below the active detection limit or toward zero.
      const clampedValue = Math.max(activeLd, rawInterpolated);
      value = roundTo(clampedValue, 6);
      belowDetectionLimit = value <= activeLd + VALUE_EPSILON;
      censoredBoundaryInvolved = true;
      detectionLimit = activeLd;
      interpolationBasis = 'linear_censored_bound';
    } else {
      value = roundTo(left.value + alpha * (right.value - left.value), 6);
      belowDetectionLimit = false;
      censoredBoundaryInvolved = false;
      detectionLimit = left.detectionLimit ?? right.detectionLimit;
      interpolationBasis = 'linear';
    }
  }

  const normalizedValue = roundTo(value, 6);
  const previousValue = previousPoint !== undefined ? roundTo(previousPoint.value, 6) : null;
  const deltaFromPreviousAbs =
    previousValue !== null ? roundTo(normalizedValue - previousValue, 6) : null;
  const deltaFromPreviousPct = computeDeltaPct(normalizedValue, previousValue);
  const deltaUsesCensoredBound =
    previousPoint !== undefined &&
    (censoredBoundaryInvolved || previousPoint.belowDetectionLimit);

  const interventionThreshold =
    right.interventionThreshold ?? left.interventionThreshold ?? series.interventionThreshold;
  const exceedsIntervention =
    interventionThreshold !== undefined &&
    !belowDetectionLimit &&
    normalizedValue > interventionThreshold + VALUE_EPSILON;

  return {
    seriesKey: series.seriesKey,
    stationId: series.stationId,
    substanceKey: series.substanceKey,
    value: normalizedValue,
    unit: series.unit,
    displayValue: formatDisplayConcentration(normalizedValue, series.unit, belowDetectionLimit),
    belowDetectionLimit,
    censoredBoundaryInvolved,
    ...(detectionLimit !== undefined ? { detectionLimit: roundTo(detectionLimit, 6) } : {}),
    ...(interventionThreshold !== undefined ? { interventionThreshold } : {}),
    exceedsIntervention,
    extrapolated: extrapolationSide !== 'within_bounds',
    extrapolationSide,
    interpolationBasis,
    previousValue,
    deltaFromPreviousAbs,
    deltaFromPreviousPct,
    deltaUsesCensoredBound,
    sourceLeftCampaignId: left.campaignId,
    sourceRightCampaignId: right.campaignId,
  };
}

function interpolateOptionalNumber(
  leftVal: number | undefined,
  rightVal: number | undefined,
  alpha: number,
  mode: TimelineInterpolationMode,
): number | undefined {
  if (leftVal === undefined) {
    return undefined;
  }
  if (mode === 'step_hold' || rightVal === undefined) {
    return roundTo(leftVal, 6);
  }
  return roundTo(leftVal + alpha * (rightVal - leftVal), 6);
}

function evaluateWaterLevelSeriesAtMs(
  series: EpochWaterLevelSeries,
  targetMs: number,
  mode: TimelineInterpolationMode,
): FrameWaterLevelValue {
  const bracket = locateTemporalBracket(series.points, targetMs);
  const { left, right, leftIndex, alpha, kind } = bracket;
  const priorToLeft = leftIndex > 0 ? series.points[leftIndex - 1] : undefined;

  let waterLevelElevM: number;
  let depthToWaterM: number | undefined;
  let freePhaseThicknessM: number | undefined;
  let extrapolationSide: ExtrapolationSide = 'within_bounds';
  let previousElev: number | null = null;

  if (kind === 'before_first' || kind === 'after_last') {
    extrapolationSide = kind === 'before_first' ? 'before_start' : 'after_end';
    waterLevelElevM = roundTo(left.waterLevelElevM, 6);
    depthToWaterM = left.depthToWaterM !== undefined ? roundTo(left.depthToWaterM, 6) : undefined;
    freePhaseThicknessM =
      left.freePhaseThicknessM !== undefined ? roundTo(left.freePhaseThicknessM, 6) : undefined;
    previousElev = kind === 'after_last' && priorToLeft !== undefined ? priorToLeft.waterLevelElevM : null;
  } else if (kind === 'exact' || mode === 'step_hold') {
    waterLevelElevM = roundTo(left.waterLevelElevM, 6);
    depthToWaterM = left.depthToWaterM !== undefined ? roundTo(left.depthToWaterM, 6) : undefined;
    freePhaseThicknessM =
      left.freePhaseThicknessM !== undefined ? roundTo(left.freePhaseThicknessM, 6) : undefined;
    previousElev = priorToLeft !== undefined ? priorToLeft.waterLevelElevM : null;
  } else {
    waterLevelElevM = roundTo(left.waterLevelElevM + alpha * (right.waterLevelElevM - left.waterLevelElevM), 6);
    depthToWaterM = interpolateOptionalNumber(left.depthToWaterM, right.depthToWaterM, alpha, mode);
    freePhaseThicknessM = interpolateOptionalNumber(
      left.freePhaseThicknessM,
      right.freePhaseThicknessM,
      alpha,
      mode,
    );
    previousElev = left.waterLevelElevM;
  }

  return {
    stationId: series.stationId,
    waterLevelElevM,
    ...(depthToWaterM !== undefined ? { depthToWaterM } : {}),
    ...(freePhaseThicknessM !== undefined ? { freePhaseThicknessM } : {}),
    extrapolated: extrapolationSide !== 'within_bounds',
    extrapolationSide,
    deltaFromPreviousM: previousElev !== null ? roundTo(waterLevelElevM - previousElev, 6) : null,
  };
}

function evaluatePlumeSeriesAtMs(
  series: EpochPlumeSeries,
  targetMs: number,
  mode: TimelineInterpolationMode,
): FramePlumeValue {
  const bracket = locateTemporalBracket(series.points, targetMs);
  const { left, right, leftIndex, alpha, kind } = bracket;
  const priorToLeft = leftIndex > 0 ? series.points[leftIndex - 1] : undefined;

  let areaM2: number;
  let volumeM3: number | undefined;
  let estimatedMassKg: number | undefined;
  let maxConcentration: number;
  let centroid: PlumeCentroid3D | undefined;
  let extrapolationSide: ExtrapolationSide = 'within_bounds';
  let previousArea: number | null = null;

  if (kind === 'before_first' || kind === 'after_last') {
    extrapolationSide = kind === 'before_first' ? 'before_start' : 'after_end';
    areaM2 = roundTo(left.areaM2, 6);
    volumeM3 = left.volumeM3 !== undefined ? roundTo(left.volumeM3, 6) : undefined;
    estimatedMassKg = left.estimatedMassKg !== undefined ? roundTo(left.estimatedMassKg, 6) : undefined;
    maxConcentration = roundTo(left.maxConcentration, 6);
    centroid = left.centroid !== undefined ? { ...left.centroid } : undefined;
    previousArea = kind === 'after_last' && priorToLeft !== undefined ? priorToLeft.areaM2 : null;
  } else if (kind === 'exact' || mode === 'step_hold') {
    areaM2 = roundTo(left.areaM2, 6);
    volumeM3 = left.volumeM3 !== undefined ? roundTo(left.volumeM3, 6) : undefined;
    estimatedMassKg = left.estimatedMassKg !== undefined ? roundTo(left.estimatedMassKg, 6) : undefined;
    maxConcentration = roundTo(left.maxConcentration, 6);
    centroid = left.centroid !== undefined ? { ...left.centroid } : undefined;
    previousArea = priorToLeft !== undefined ? priorToLeft.areaM2 : null;
  } else {
    areaM2 = roundTo(left.areaM2 + alpha * (right.areaM2 - left.areaM2), 6);
    volumeM3 = interpolateOptionalNumber(left.volumeM3, right.volumeM3, alpha, mode);
    estimatedMassKg = interpolateOptionalNumber(left.estimatedMassKg, right.estimatedMassKg, alpha, mode);
    maxConcentration = roundTo(
      left.maxConcentration + alpha * (right.maxConcentration - left.maxConcentration),
      6,
    );
    if (left.centroid !== undefined && right.centroid !== undefined) {
      centroid = {
        x: roundTo(left.centroid.x + alpha * (right.centroid.x - left.centroid.x), 6),
        y: roundTo(left.centroid.y + alpha * (right.centroid.y - left.centroid.y), 6),
        z: roundTo(left.centroid.z + alpha * (right.centroid.z - left.centroid.z), 6),
      };
    } else if (left.centroid !== undefined) {
      centroid = { ...left.centroid };
    }
    previousArea = left.areaM2;
  }

  return {
    plumeId: series.plumeId,
    substanceKey: series.substanceKey,
    areaM2,
    ...(volumeM3 !== undefined ? { volumeM3 } : {}),
    ...(estimatedMassKg !== undefined ? { estimatedMassKg } : {}),
    maxConcentration,
    unit: series.unit,
    ...(centroid !== undefined ? { centroid } : {}),
    extrapolated: extrapolationSide !== 'within_bounds',
    extrapolationSide,
    deltaAreaFromPreviousPct: computeDeltaPct(areaM2, previousArea),
  };
}

function buildPlumeSummary(
  measurements: readonly FrameMeasurementValue[],
  plumes: readonly FramePlumeValue[],
): FramePlumeSummary {
  let quantifiedCount = 0;
  let censoredCount = 0;
  let exceedanceCount = 0;
  const peakBySubstance: Record<string, SubstancePeakSummary> = {};

  for (const m of measurements) {
    if (m.belowDetectionLimit) {
      censoredCount += 1;
    } else {
      quantifiedCount += 1;
    }
    if (m.exceedsIntervention) {
      exceedanceCount += 1;
    }

    const currentPeak = peakBySubstance[m.substanceKey];
    const shouldReplace =
      currentPeak === undefined ||
      (currentPeak.belowDetectionLimit && !m.belowDetectionLimit) ||
      (currentPeak.belowDetectionLimit === m.belowDetectionLimit && m.value > currentPeak.maxValue);

    if (shouldReplace) {
      peakBySubstance[m.substanceKey] = {
        substanceKey: m.substanceKey,
        maxValue: m.value,
        unit: m.unit,
        peakStationId: m.stationId,
        belowDetectionLimit: m.belowDetectionLimit,
      };
    }
  }

  let totalPlumeAreaM2: number | null = null;
  let totalPlumeMassKg: number | null = null;

  if (plumes.length > 0) {
    let areaAcc = 0;
    let massAcc = 0;
    let hasAllMass = true;
    for (const p of plumes) {
      areaAcc += p.areaM2;
      if (p.estimatedMassKg !== undefined) {
        massAcc += p.estimatedMassKg;
      } else {
        hasAllMass = false;
      }
    }
    totalPlumeAreaM2 = roundTo(areaAcc, 6);
    totalPlumeMassKg = hasAllMass ? roundTo(massAcc, 6) : null;
  }

  return {
    totalSeriesEvaluated: measurements.length,
    quantifiedCount,
    censoredCount,
    exceedanceCount,
    peakBySubstance,
    totalPlumeAreaM2,
    totalPlumeMassKg,
  };
}

/**
 * Evaluates the 4D timeline state at an arbitrary UTC ISO timestamp.
 * Preserves censored <LD honesty, flags out-of-range extrapolation explicitly,
 * activates milestones up to targetIso, and computes per-series deltas.
 */
export function evaluateTimelineAtTimestamp(
  timeline: CampaignTimeline,
  targetIso: string,
  opts?: EvaluateTimelineOptions,
): TimelineFrameState {
  if (timeline.epochs.length === 0) {
    throw new Timeline4DError(
      'TIMELINE_EMPTY_EPOCHS',
      'Não é possível avaliar uma linha do tempo sem campanhas.',
    );
  }

  const modeRaw: string = opts?.interpolationMode ?? 'linear';
  if (!isValidInterpolationMode(modeRaw)) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_INTERPOLATION_MODE',
      `Modo de interpolação inválido "${modeRaw}"; esperado "linear" ou "step_hold".`,
    );
  }
  const interpolationMode: TimelineInterpolationMode = modeRaw;

  const targetMs = parseStrictUtcTimestampMs(targetIso, 'targetIso');
  const canonicalTargetIso = new Date(targetMs).toISOString();

  const epochBracket = locateTemporalBracket(timeline.epochs, targetMs);
  const extrapolationSide: ExtrapolationSide =
    epochBracket.kind === 'before_first'
      ? 'before_start'
      : epochBracket.kind === 'after_last'
        ? 'after_end'
        : 'within_bounds';
  const extrapolated = extrapolationSide !== 'within_bounds';

  const daysSinceStart = roundTo((targetMs - timeline.startMs) / MS_PER_DAY, 6);
  let progressRatio: number;
  if (timeline.spanMs <= 0) {
    progressRatio = targetMs > timeline.endMs ? 1 : 0;
  } else if (targetMs <= timeline.startMs) {
    progressRatio = 0;
  } else if (targetMs >= timeline.endMs) {
    progressRatio = 1;
  } else {
    progressRatio = roundTo((targetMs - timeline.startMs) / timeline.spanMs, 6);
  }

  const segmentFraction = roundTo(epochBracket.alpha, 6);
  const fractionalCampaignIndex = roundTo(epochBracket.leftIndex + epochBracket.alpha, 6);
  const activeCampaignId = epochBracket.left.campaignId;
  const nextCampaignId =
    epochBracket.kind === 'between' ? epochBracket.right.campaignId : null;

  const measurements: FrameMeasurementValue[] = [];
  const deltaFromPreviousPct: Record<string, number | null> = {};

  for (const s of timeline.series) {
    const evaluated = evaluateMeasurementSeriesAtMs(s, targetMs, interpolationMode);
    measurements.push(evaluated);
    deltaFromPreviousPct[evaluated.seriesKey] = evaluated.deltaFromPreviousPct;
  }

  const waterLevels = timeline.waterLevelSeries.map((wl) =>
    evaluateWaterLevelSeriesAtMs(wl, targetMs, interpolationMode),
  );

  const plumes = timeline.plumeSeries.map((pl) =>
    evaluatePlumeSeriesAtMs(pl, targetMs, interpolationMode),
  );

  const activeMilestones: NormalizedMilestoneEvent[] = [];
  const upcomingMilestones: NormalizedMilestoneEvent[] = [];
  for (const m of timeline.milestones) {
    if (m.epochMs <= targetMs) {
      activeMilestones.push(m);
    } else {
      upcomingMilestones.push(m);
    }
  }
  const latestMilestone =
    activeMilestones.length > 0
      ? (activeMilestones[activeMilestones.length - 1] ?? null)
      : null;

  return {
    targetIso: canonicalTargetIso,
    targetMs,
    interpolationMode,
    extrapolated,
    extrapolationSide,
    daysSinceStart,
    progressRatio,
    fractionalCampaignIndex,
    previousEpochIndex: epochBracket.leftIndex,
    nextEpochIndex: epochBracket.rightIndex,
    segmentFraction,
    activeCampaignId,
    nextCampaignId,
    measurements,
    deltaFromPreviousPct,
    waterLevels,
    plumes,
    plumeSummary: buildPlumeSummary(measurements, plumes),
    activeMilestones,
    upcomingMilestones,
    latestMilestone,
  };
}

/**
 * Computes attenuation and growth progression metrics for each (stationId, substanceKey)
 * between its earliest and latest measured campaign in the timeline.
 */
export function computeCampaignProgressionMetrics(
  timeline: CampaignTimeline,
): CampaignProgressionMetrics {
  const bySeries: StationSubstanceProgression[] = [];
  const bySeriesMap: Record<string, StationSubstanceProgression> = {};

  let attenuatingCount = 0;
  let growingCount = 0;
  let stableCount = 0;
  let insufficientDataCount = 0;

  let attenuationSum = 0;
  let attenuationSampleCount = 0;
  let maxAttenuationPct = Number.NEGATIVE_INFINITY;
  let maxAttenuationSeriesKey: string | null = null;
  let maxGrowthPct = Number.NEGATIVE_INFINITY;
  let maxGrowthSeriesKey: string | null = null;

  for (const series of timeline.series) {
    const first = series.points[0];
    const last = series.points[series.points.length - 1];
    if (first === undefined || last === undefined) {
      continue;
    }

    const sampleCount = series.points.length;
    const spanDays = roundTo((last.epochMs - first.epochMs) / MS_PER_DAY, 6);
    const spanYears = spanDays / DAYS_PER_JULIAN_YEAR;
    const initialValue = roundTo(first.value, 6);
    const finalValue = roundTo(last.value, 6);
    const initialCensored = first.belowDetectionLimit;
    const finalCensored = last.belowDetectionLimit;
    const involvesCensoredEndpoint = initialCensored || finalCensored;

    if (sampleCount < 2 || spanDays <= 0) {
      insufficientDataCount += 1;
      const entry: StationSubstanceProgression = {
        seriesKey: series.seriesKey,
        stationId: series.stationId,
        substanceKey: series.substanceKey,
        unit: series.unit,
        sampleCount,
        firstCampaignId: first.campaignId,
        lastCampaignId: last.campaignId,
        firstTimestampIso: first.timestampIso,
        lastTimestampIso: last.timestampIso,
        spanDays: 0,
        initialValue,
        finalValue,
        initialBelowDetectionLimit: initialCensored,
        finalBelowDetectionLimit: finalCensored,
        involvesCensoredEndpoint,
        boundQualifier: 'insufficient_data',
        absoluteChange: null,
        totalChangePct: null,
        attenuationPct: null,
        linearRatePerDay: null,
        linearRatePerYear: null,
        annualizedChangePct: null,
        firstOrderDecayRatePerYear: null,
        halfLifeDays: null,
        direction: 'insufficient_data',
      };
      bySeries.push(entry);
      bySeriesMap[entry.seriesKey] = entry;
      continue;
    }

    const absoluteChange = roundTo(finalValue - initialValue, 6);
    const totalChangePct = computeDeltaPct(finalValue, initialValue);
    const attenuationPct =
      totalChangePct !== null ? roundTo(-totalChangePct, 4) : null;
    const linearRatePerDay = roundTo(absoluteChange / spanDays, 6);
    const linearRatePerYear = roundTo(absoluteChange / spanYears, 6);

    let annualizedChangePct: number | null = null;
    let firstOrderDecayRatePerYear: number | null = null;
    let halfLifeDays: number | null = null;

    if (initialValue > VALUE_EPSILON && finalValue > VALUE_EPSILON) {
      const ratio = finalValue / initialValue;
      annualizedChangePct = roundTo((ratio ** (1 / spanYears) - 1) * 100, 4);
      const kPerDay = -Math.log(ratio) / spanDays;
      firstOrderDecayRatePerYear = roundTo(kPerDay * DAYS_PER_JULIAN_YEAR, 6);
      if (kPerDay > VALUE_EPSILON) {
        halfLifeDays = roundTo(Math.LN2 / kPerDay, 4);
      }
    }

    let boundQualifier: ProgressionBoundQualifier;
    if (!initialCensored && !finalCensored) {
      boundQualifier = 'exact';
    } else if (initialCensored && finalCensored) {
      boundQualifier = 'both_censored';
    } else if (!initialCensored && finalCensored && finalValue <= initialValue + VALUE_EPSILON) {
      boundQualifier = 'at_least_attenuation';
    } else if (initialCensored && !finalCensored && finalValue >= initialValue - VALUE_EPSILON) {
      boundQualifier = 'at_least_growth';
    } else {
      boundQualifier = 'uncertain_due_to_ld_shift';
    }

    let direction: ProgressionDirection;
    if (boundQualifier === 'both_censored') {
      direction = 'stable';
    } else if (absoluteChange < -VALUE_EPSILON) {
      direction = 'attenuating';
    } else if (absoluteChange > VALUE_EPSILON) {
      direction = 'growing';
    } else {
      direction = 'stable';
    }

    if (direction === 'attenuating') {
      attenuatingCount += 1;
    } else if (direction === 'growing') {
      growingCount += 1;
    } else {
      stableCount += 1;
    }

    if (attenuationPct !== null && boundQualifier !== 'both_censored') {
      attenuationSum += attenuationPct;
      attenuationSampleCount += 1;
      if (attenuationPct > 0 && attenuationPct > maxAttenuationPct) {
        maxAttenuationPct = attenuationPct;
        maxAttenuationSeriesKey = series.seriesKey;
      }
    }

    if (
      totalChangePct !== null &&
      boundQualifier !== 'both_censored' &&
      totalChangePct > 0 &&
      totalChangePct > maxGrowthPct
    ) {
      maxGrowthPct = totalChangePct;
      maxGrowthSeriesKey = series.seriesKey;
    }

    const entry: StationSubstanceProgression = {
      seriesKey: series.seriesKey,
      stationId: series.stationId,
      substanceKey: series.substanceKey,
      unit: series.unit,
      sampleCount,
      firstCampaignId: first.campaignId,
      lastCampaignId: last.campaignId,
      firstTimestampIso: first.timestampIso,
      lastTimestampIso: last.timestampIso,
      spanDays,
      initialValue,
      finalValue,
      initialBelowDetectionLimit: initialCensored,
      finalBelowDetectionLimit: finalCensored,
      involvesCensoredEndpoint,
      boundQualifier,
      absoluteChange,
      totalChangePct,
      attenuationPct,
      linearRatePerDay,
      linearRatePerYear,
      annualizedChangePct,
      firstOrderDecayRatePerYear,
      halfLifeDays,
      direction,
    };
    bySeries.push(entry);
    bySeriesMap[entry.seriesKey] = entry;
  }

  const meanAttenuationPct =
    attenuationSampleCount > 0 ? roundTo(attenuationSum / attenuationSampleCount, 4) : null;

  return {
    timelineStartIso: timeline.startIso,
    timelineEndIso: timeline.endIso,
    spanDays: timeline.spanDays,
    campaignCount: timeline.epochCount,
    seriesCount: bySeries.length,
    attenuatingCount,
    growingCount,
    stableCount,
    insufficientDataCount,
    meanAttenuationPct,
    maxAttenuationSeriesKey,
    maxGrowthSeriesKey,
    bySeries,
    bySeriesMap,
  };
}

/**
 * Creates a deterministic initial playback state for driving 4D timeline animation.
 */
export function createInitialPlaybackState(
  timeline: CampaignTimeline,
  opts?: PlaybackInitOptions,
): TimelinePlaybackState {
  const interpolationModeRaw: string = opts?.interpolationMode ?? 'linear';
  if (!isValidInterpolationMode(interpolationModeRaw)) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_INTERPOLATION_MODE',
      `Modo de interpolação inválido "${interpolationModeRaw}".`,
    );
  }

  const speedDaysPerSecond = opts?.speedDaysPerSecond ?? 30;
  if (!Number.isFinite(speedDaysPerSecond) || speedDaysPerSecond <= 0) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_PLAYBACK_PARAM',
      `Velocidade de reprodução (speedDaysPerSecond) deve ser finita e > 0; recebido ${String(speedDaysPerSecond)}.`,
    );
  }

  const targetIso = opts?.startIso ?? timeline.startIso;
  const frame = evaluateTimelineAtTimestamp(timeline, targetIso, {
    interpolationMode: interpolationModeRaw,
  });

  return {
    status: opts?.status ?? 'idle',
    currentIso: frame.targetIso,
    currentMs: frame.targetMs,
    progressRatio: frame.progressRatio,
    fractionalCampaignIndex: frame.fractionalCampaignIndex,
    interpolationMode: interpolationModeRaw,
    speedDaysPerSecond,
    loop: opts?.loop ?? false,
    activeCampaignId: frame.activeCampaignId,
    activeMilestoneCount: frame.activeMilestones.length,
  };
}

/**
 * Pure deterministic step function that advances TimelinePlaybackState by deltaRealSeconds.
 */
export function advancePlaybackState(
  timeline: CampaignTimeline,
  state: TimelinePlaybackState,
  deltaRealSeconds: number,
): TimelinePlaybackState {
  if (!Number.isFinite(deltaRealSeconds) || deltaRealSeconds < 0) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_PLAYBACK_PARAM',
      `deltaRealSeconds deve ser finito e >= 0; recebido ${String(deltaRealSeconds)}.`,
    );
  }
  if (!Number.isFinite(state.speedDaysPerSecond) || state.speedDaysPerSecond <= 0) {
    throw new Timeline4DError(
      'TIMELINE_INVALID_PLAYBACK_PARAM',
      `speedDaysPerSecond deve ser finito e > 0; recebido ${String(state.speedDaysPerSecond)}.`,
    );
  }

  if (state.status !== 'playing' || deltaRealSeconds === 0) {
    return state;
  }

  const deltaSimMs = deltaRealSeconds * state.speedDaysPerSecond * MS_PER_DAY;
  let nextMs = state.currentMs + deltaSimMs;
  let nextStatus: TimelinePlaybackStatus = state.status;

  if (timeline.spanMs <= 0) {
    nextMs = timeline.endMs;
    nextStatus = state.loop ? 'playing' : 'completed';
  } else if (nextMs >= timeline.endMs) {
    if (state.loop) {
      const overshoot = (nextMs - timeline.startMs) % timeline.spanMs;
      nextMs = timeline.startMs + overshoot;
      nextStatus = 'playing';
    } else {
      nextMs = timeline.endMs;
      nextStatus = 'completed';
    }
  }

  const nextIso = new Date(Math.round(nextMs)).toISOString();
  const frame = evaluateTimelineAtTimestamp(timeline, nextIso, {
    interpolationMode: state.interpolationMode,
  });

  return {
    ...state,
    status: nextStatus,
    currentIso: frame.targetIso,
    currentMs: frame.targetMs,
    progressRatio: frame.progressRatio,
    fractionalCampaignIndex: frame.fractionalCampaignIndex,
    activeCampaignId: frame.activeCampaignId,
    activeMilestoneCount: frame.activeMilestones.length,
  };
}
