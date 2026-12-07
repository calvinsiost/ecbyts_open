// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-042).

import type { SpatialPoint3D } from '../contracts/types.ts';

// ---------------------------------------------------------------------------
// 1. Error Codes, Sensor Kinds & Normative Operational Profiles
// ---------------------------------------------------------------------------

export type IotTelemetryErrorCode =
  | 'IOT_INVALID_REFERENCE_TIMESTAMP'
  | 'IOT_INVALID_SENSOR_DEFINITION'
  | 'IOT_DUPLICATE_SENSOR_ID'
  | 'IOT_INVALID_INGEST_OPTIONS'
  | 'IOT_INVALID_ROBOTIC_OPTIONS';

export class IotTelemetryValidationError extends Error {
  public readonly code: IotTelemetryErrorCode;

  constructor(code: IotTelemetryErrorCode, message: string) {
    super(message);
    this.name = 'IotTelemetryValidationError';
    this.code = code;
  }
}

export type IotSensorKind =
  | 'piezometer'
  | 'voc_pid'
  | 'pm25_air'
  | 'ph_orp_water'
  | 'inclinometer_dam'
  | 'esp32_cam_4d';

export type SensorThresholdDirection = 'upper' | 'lower' | 'band';

export type OccupationalHazardLevel = 'low' | 'moderate' | 'high' | 'extreme';

export type RoboticAssetModality =
  | 'esp32_cam_4d_remote'
  | 'uav_drone'
  | 'ugv_rover'
  | 'usv_surface_boat';

export type HumanExclusionStatus =
  | 'human_entry_prohibited_remote_only'
  | 'remote_verification_recommended'
  | 'standard_ppe_monitoring';

export interface SensorKindProfile {
  readonly kind: IotSensorKind;
  readonly isAnalog: boolean;
  readonly domainCategory:
    | 'geotechnical'
    | 'toxic_gas'
    | 'air_quality'
    | 'water_quality'
    | 'visual_4d_photogrammetry';
  readonly defaultOccupationalHazard: OccupationalHazardLevel;
  readonly preferredRoboticModality: RoboticAssetModality;
  readonly typicalUnit: string;
  readonly defaultPhysicalBounds: {
    readonly min: number;
    readonly max: number;
  };
}

export const SENSOR_KIND_PROFILES: Readonly<Record<IotSensorKind, SensorKindProfile>> = {
  piezometer: {
    kind: 'piezometer',
    isAnalog: true,
    domainCategory: 'geotechnical',
    defaultOccupationalHazard: 'high',
    preferredRoboticModality: 'ugv_rover',
    typicalUnit: 'kPa',
    defaultPhysicalBounds: { min: -100, max: 5000 },
  },
  voc_pid: {
    kind: 'voc_pid',
    isAnalog: true,
    domainCategory: 'toxic_gas',
    defaultOccupationalHazard: 'extreme',
    preferredRoboticModality: 'uav_drone',
    typicalUnit: 'ppm',
    defaultPhysicalBounds: { min: 0, max: 10000 },
  },
  pm25_air: {
    kind: 'pm25_air',
    isAnalog: true,
    domainCategory: 'air_quality',
    defaultOccupationalHazard: 'high',
    preferredRoboticModality: 'uav_drone',
    typicalUnit: 'ug/m3',
    defaultPhysicalBounds: { min: 0, max: 2000 },
  },
  ph_orp_water: {
    kind: 'ph_orp_water',
    isAnalog: true,
    domainCategory: 'water_quality',
    defaultOccupationalHazard: 'moderate',
    preferredRoboticModality: 'usv_surface_boat',
    typicalUnit: 'pH',
    defaultPhysicalBounds: { min: 0, max: 14 },
  },
  inclinometer_dam: {
    kind: 'inclinometer_dam',
    isAnalog: true,
    domainCategory: 'geotechnical',
    defaultOccupationalHazard: 'extreme',
    preferredRoboticModality: 'uav_drone',
    typicalUnit: 'mm/m',
    defaultPhysicalBounds: { min: -500, max: 500 },
  },
  esp32_cam_4d: {
    kind: 'esp32_cam_4d',
    isAnalog: false,
    domainCategory: 'visual_4d_photogrammetry',
    defaultOccupationalHazard: 'low',
    preferredRoboticModality: 'esp32_cam_4d_remote',
    typicalUnit: 'frames/cycle',
    defaultPhysicalBounds: { min: 0, max: 3600 },
  },
};

export type TelemetryAlertKind =
  | 'critical_exceedance'
  | 'warning_exceedance'
  | 'sensor_offline'
  | 'calibration_expired'
  | 'flatline_fault';

export type TelemetryAlertSeverity = 'critical' | 'high' | 'medium' | 'low';

export const TELEMETRY_ALERT_PRIORITY: Readonly<Record<TelemetryAlertKind, number>> = {
  critical_exceedance: 100,
  warning_exceedance: 80,
  sensor_offline: 75,
  flatline_fault: 55,
  calibration_expired: 35,
};

const ALERT_SEVERITY_BY_KIND: Readonly<Record<TelemetryAlertKind, TelemetryAlertSeverity>> = {
  critical_exceedance: 'critical',
  warning_exceedance: 'high',
  sensor_offline: 'high',
  flatline_fault: 'medium',
  calibration_expired: 'low',
};

const ROBOTIC_ALERT_WEIGHT_BY_KIND: Readonly<Record<TelemetryAlertKind, number>> = {
  critical_exceedance: 100,
  sensor_offline: 75,
  warning_exceedance: 65,
  flatline_fault: 55,
  calibration_expired: 25,
};

export const OCCUPATIONAL_HAZARD_WEIGHTS: Readonly<
  Record<OccupationalHazardLevel, number>
> = {
  low: 1.0,
  moderate: 1.5,
  high: 2.25,
  extreme: 3.25,
};

const HAZARD_RANK: Readonly<Record<OccupationalHazardLevel, number>> = {
  low: 1,
  moderate: 2,
  high: 3,
  extreme: 4,
};

const DEFAULT_FLATLINE_MIN_RUN = 5;
const DEFAULT_OFFLINE_CADENCE_MULTIPLIER = 3;
const DEFAULT_OPTICAL_FOCUS_MIN = 0.5;
const MILLIS_PER_DAY = 86_400_000;

// ---------------------------------------------------------------------------
// 2. Sensor Registration & Validation Contracts
// ---------------------------------------------------------------------------

export interface IotSensorDefinition {
  readonly sensorId: string;
  readonly elementId: string;
  readonly sensorKind: IotSensorKind;
  readonly unit: string;
  readonly expectedCadenceSec: number;
  readonly warningThreshold: number;
  readonly criticalThreshold: number;
  readonly physicalMin: number;
  readonly physicalMax: number;
  readonly calibrationDueIso: string;
  readonly zoneId?: string;
  readonly label?: string;
  readonly thresholdDirection?: SensorThresholdDirection;
  readonly warningLowerThreshold?: number;
  readonly criticalLowerThreshold?: number;
  readonly isAnalog?: boolean;
  readonly flatlineWindowCount?: number;
  readonly occupationalHazardLevel?: OccupationalHazardLevel;
  readonly location?: SpatialPoint3D;
}

export interface IotSensorRegistry {
  readonly sensors: readonly IotSensorDefinition[];
  readonly byId: ReadonlyMap<string, IotSensorDefinition>;
  readonly byElementId: ReadonlyMap<string, readonly IotSensorDefinition[]>;
  readonly byZoneId: ReadonlyMap<string, readonly IotSensorDefinition[]>;
}

// ---------------------------------------------------------------------------
// 3. Telemetry Ingestion, Qualification & Alert Contracts
// ---------------------------------------------------------------------------

export interface Esp32CamFrameMetadata {
  readonly captureId: string;
  readonly capturedAtIso: string;
  readonly resolutionPx?: {
    readonly width: number;
    readonly height: number;
  };
  readonly focusQualityScore?: number; // 0..1
  readonly exposureMs?: number;
  readonly payloadSha256?: string;
  readonly photogrammetryBatchId?: string;
}

export interface IotTelemetryReading {
  readonly readingId: string;
  readonly sensorId: string;
  readonly recordedAtIso: string;
  readonly value: number;
  readonly unit?: string;
  readonly batteryPct?: number;
  readonly rssiDbm?: number;
  readonly frame4d?: Esp32CamFrameMetadata;
}

export type TelemetryQualityCode =
  | 'OK'
  | 'OUT_OF_SENSOR_RANGE'
  | 'FLATLINE_FAULT'
  | 'CALIBRATION_EXPIRED'
  | 'SENSOR_OFFLINE'
  | 'UNKNOWN_SENSOR'
  | 'INVALID_TIMESTAMP'
  | 'NON_FINITE_VALUE'
  | 'UNIT_MISMATCH'
  | 'LOW_OPTICAL_FOCUS';

export type ReadingQualityGrade =
  | 'valid'
  | 'suspect_uncalibrated'
  | 'suspect_flatline'
  | 'suspect_optical_blur'
  | 'rejected';

export type ThresholdExceedanceLevel = 'normal' | 'warning' | 'critical';

export interface QualifiedTelemetryReading {
  readonly readingId: string;
  readonly sensorId: string;
  readonly elementId: string | null;
  readonly zoneId: string | null;
  readonly recordedAtIso: string;
  readonly value: number;
  readonly unit: string | null;
  readonly accepted: boolean;
  readonly qualityGrade: ReadingQualityGrade;
  readonly rejectionCode: TelemetryQualityCode | null;
  readonly qualityCodes: readonly TelemetryQualityCode[];
  readonly thresholdLevel: ThresholdExceedanceLevel | null;
  readonly frame4dCaptureId: string | null;
}

export interface RejectedTelemetryReading {
  readonly readingId: string;
  readonly sensorId: string;
  readonly recordedAtIso: string;
  readonly value: number;
  readonly rejectionCode: TelemetryQualityCode;
  readonly detail: string;
}

export interface TelemetryAlert {
  readonly alertId: string;
  readonly kind: TelemetryAlertKind;
  readonly severity: TelemetryAlertSeverity;
  readonly priorityScore: number;
  readonly sensorId: string;
  readonly elementId: string;
  readonly zoneId: string;
  readonly sensorKind: IotSensorKind;
  readonly detectedAtIso: string;
  readonly measuredValue: number | null;
  readonly thresholdValue: number | null;
  readonly unit: string;
  readonly silenceDurationSec: number | null;
  readonly flatlineRunLength: number | null;
  readonly calibrationOverdueDays: number | null;
  readonly triggerReadingId: string | null;
  readonly message: string;
}

export type SensorHealthState =
  | 'healthy'
  | 'warning'
  | 'fault'
  | 'offline'
  | 'critical';

export interface SensorOperationalStatus {
  readonly sensorId: string;
  readonly elementId: string;
  readonly zoneId: string;
  readonly sensorKind: IotSensorKind;
  readonly isAnalog: boolean;
  readonly unit: string;
  readonly expectedCadenceSec: number;
  readonly occupationalHazardLevel: OccupationalHazardLevel;
  readonly healthState: SensorHealthState;
  readonly totalReadingsReceived: number;
  readonly acceptedReadingsCount: number;
  readonly rejectedReadingsCount: number;
  readonly outOfRangeCount: number;
  readonly warningExceedanceCount: number;
  readonly criticalExceedanceCount: number;
  readonly lastHeartbeatIso: string | null;
  readonly lastAcceptedReadingIso: string | null;
  readonly latestAcceptedValue: number | null;
  readonly silenceDurationSec: number | null;
  readonly validMeasurementGapSec: number | null;
  readonly isOffline: boolean;
  readonly calibrationDueIso: string;
  readonly isCalibrationExpired: boolean;
  readonly calibrationOverdueDays: number;
  readonly flatlineDetected: boolean;
  readonly flatlineActiveAtTail: boolean;
  readonly longestFlatlineRun: number;
  readonly diagnosticCodes: readonly TelemetryQualityCode[];
  readonly location: SpatialPoint3D | null;
}

export interface Esp32CamNodeStatus {
  readonly sensorId: string;
  readonly elementId: string;
  readonly zoneId: string;
  readonly online: boolean;
  readonly capturesAccepted: number;
  readonly latestCaptureIso: string | null;
  readonly latestCaptureId: string | null;
  readonly latestPayloadSha256: string | null;
  readonly meanFocusQualityScore: number | null;
  readonly lowFocusCount: number;
  readonly readyFor4dPhotogrammetry: boolean;
}

export interface TelemetryIngestOptions {
  readonly flatlineMinRunLength?: number;
  readonly offlineCadenceMultiplier?: number;
  readonly flatlineEpsilon?: number;
  readonly minOpticalFocusQuality?: number;
}

export interface TelemetryBatchSummary {
  readonly totalSensors: number;
  readonly healthySensors: number;
  readonly warningSensors: number;
  readonly faultSensors: number;
  readonly offlineSensors: number;
  readonly criticalSensors: number;
  readonly totalReadingsProcessed: number;
  readonly acceptedReadings: number;
  readonly rejectedReadings: number;
  readonly outOfRangeReadings: number;
  readonly totalAlerts: number;
  readonly alertsByKind: Readonly<Record<TelemetryAlertKind, number>>;
}

export interface TelemetryBatchReport {
  readonly referenceIso: string;
  readonly summary: TelemetryBatchSummary;
  readonly alerts: readonly TelemetryAlert[];
  readonly sensorStatuses: readonly SensorOperationalStatus[];
  readonly qualifiedReadings: readonly QualifiedTelemetryReading[];
  readonly rejectedReadings: readonly RejectedTelemetryReading[];
  readonly esp32CamNodes: readonly Esp32CamNodeStatus[];
}

// ---------------------------------------------------------------------------
// 4. Robotic Inspection Dispatch Contracts (ecbyts_2_good Human-Safety Bridge)
// ---------------------------------------------------------------------------

export interface RoboticZoneContext {
  readonly zoneId: string;
  readonly zoneName?: string;
  readonly occupationalHazardLevel?: OccupationalHazardLevel;
  readonly availableAssets?: readonly RoboticAssetModality[];
  readonly location?: SpatialPoint3D;
}

export interface RoboticQueueOptions {
  readonly maxQueueSize?: number;
  readonly includeNominalZones?: boolean;
}

export interface RoboticInspectionTarget {
  readonly rank: number;
  readonly zoneId: string;
  readonly zoneName: string;
  readonly elementIds: readonly string[];
  readonly sensorIds: readonly string[];
  readonly dominantSensorKind: IotSensorKind;
  readonly occupationalHazardLevel: OccupationalHazardLevel;
  readonly occupationalHazardMultiplier: number;
  readonly alertSeverityScore: number;
  readonly timeWithoutMeasurementSec: number;
  readonly maxCadenceGapRatio: number;
  readonly timeEscalationMultiplier: number;
  readonly priorityScore: number;
  readonly humanEntryProhibited: boolean;
  readonly humanExclusionStatus: HumanExclusionStatus;
  readonly recommendedAsset: RoboticAssetModality;
  readonly secondaryAsset: RoboticAssetModality | null;
  readonly onlineEsp32CamSensorIds: readonly string[];
  readonly photogrammetry4dRequested: boolean;
  readonly activeAlertKinds: readonly TelemetryAlertKind[];
  readonly activeAlertIds: readonly string[];
  readonly outOfRangeFaultCount: number;
  readonly location: SpatialPoint3D | null;
  readonly rationale: string;
}

export interface RoboticInspectionQueueReport {
  readonly referenceIso: string;
  readonly totalZonesEvaluated: number;
  readonly dispatchedZonesCount: number;
  readonly nominalZonesCount: number;
  readonly humanExclusionZonesCount: number;
  readonly queue: readonly RoboticInspectionTarget[];
}

// ---------------------------------------------------------------------------
// 5. Internal Pure Helpers
// ---------------------------------------------------------------------------

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const shifted = value + Math.sign(value) * Number.EPSILON;
  const rounded = Math.round(shifted * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function parseIsoTimestampMs(iso: string): number | null {
  if (typeof iso !== 'string' || iso.trim().length === 0) {
    return null;
  }
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function resolveZoneId(sensor: IotSensorDefinition): string {
  const trimmed = sensor.zoneId?.trim();
  return trimmed !== undefined && trimmed.length > 0 ? trimmed : sensor.elementId;
}

function resolveThresholdDirection(sensor: IotSensorDefinition): SensorThresholdDirection {
  if (sensor.thresholdDirection !== undefined) {
    return sensor.thresholdDirection;
  }
  return sensor.criticalThreshold < sensor.warningThreshold ? 'lower' : 'upper';
}

function maxHazardLevel(
  a: OccupationalHazardLevel,
  b: OccupationalHazardLevel,
): OccupationalHazardLevel {
  return HAZARD_RANK[a] >= HAZARD_RANK[b] ? a : b;
}

// ---------------------------------------------------------------------------
// 6. Exported Sensor Catalog & Threshold Functions
// ---------------------------------------------------------------------------

export function isAnalogSensorKind(kind: IotSensorKind): boolean {
  return SENSOR_KIND_PROFILES[kind].isAnalog;
}

export function validateSensorDefinition(sensor: IotSensorDefinition): void {
  if (sensor.sensorId.trim().length === 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      'sensorId must be a non-empty string.',
    );
  }
  if (sensor.elementId.trim().length === 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" must declare a non-empty elementId.`,
    );
  }
  if (sensor.unit.trim().length === 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" must declare a non-empty engineering unit.`,
    );
  }
  if (!Object.prototype.hasOwnProperty.call(SENSOR_KIND_PROFILES, sensor.sensorKind)) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" has unsupported sensorKind "${String(sensor.sensorKind)}".`,
    );
  }
  if (!Number.isFinite(sensor.expectedCadenceSec) || sensor.expectedCadenceSec <= 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" expectedCadenceSec must be a positive finite number.`,
    );
  }
  if (
    !Number.isFinite(sensor.physicalMin) ||
    !Number.isFinite(sensor.physicalMax) ||
    sensor.physicalMin >= sensor.physicalMax
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" physicalMin must be strictly less than physicalMax.`,
    );
  }
  if (
    !Number.isFinite(sensor.warningThreshold) ||
    !Number.isFinite(sensor.criticalThreshold)
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" thresholds must be finite numbers.`,
    );
  }
  if (
    sensor.warningThreshold < sensor.physicalMin ||
    sensor.warningThreshold > sensor.physicalMax ||
    sensor.criticalThreshold < sensor.physicalMin ||
    sensor.criticalThreshold > sensor.physicalMax
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" warning/critical thresholds must lie within [physicalMin, physicalMax].`,
    );
  }

  const direction = resolveThresholdDirection(sensor);
  if (direction === 'upper' && sensor.warningThreshold > sensor.criticalThreshold) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" in upper mode requires warningThreshold <= criticalThreshold.`,
    );
  }
  if (direction === 'lower' && sensor.criticalThreshold > sensor.warningThreshold) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" in lower mode requires criticalThreshold <= warningThreshold.`,
    );
  }
  if (direction === 'band') {
    if (sensor.warningThreshold > sensor.criticalThreshold) {
      throw new IotTelemetryValidationError(
        'IOT_INVALID_SENSOR_DEFINITION',
        `Sensor "${sensor.sensorId}" in band mode requires upper warningThreshold <= criticalThreshold.`,
      );
    }
    if (sensor.warningLowerThreshold !== undefined) {
      if (
        !Number.isFinite(sensor.warningLowerThreshold) ||
        sensor.warningLowerThreshold < sensor.physicalMin ||
        sensor.warningLowerThreshold > sensor.warningThreshold
      ) {
        throw new IotTelemetryValidationError(
          'IOT_INVALID_SENSOR_DEFINITION',
          `Sensor "${sensor.sensorId}" warningLowerThreshold must lie within [physicalMin, warningThreshold].`,
        );
      }
    }
    if (sensor.criticalLowerThreshold !== undefined) {
      const upperBoundForCriticalLower =
        sensor.warningLowerThreshold ?? sensor.warningThreshold;
      if (
        !Number.isFinite(sensor.criticalLowerThreshold) ||
        sensor.criticalLowerThreshold < sensor.physicalMin ||
        sensor.criticalLowerThreshold > upperBoundForCriticalLower
      ) {
        throw new IotTelemetryValidationError(
          'IOT_INVALID_SENSOR_DEFINITION',
          `Sensor "${sensor.sensorId}" criticalLowerThreshold must lie within [physicalMin, warningLowerThreshold].`,
        );
      }
    }
  }

  if (parseIsoTimestampMs(sensor.calibrationDueIso) === null) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" has an invalid calibrationDueIso timestamp.`,
    );
  }
  if (
    sensor.flatlineWindowCount !== undefined &&
    (!Number.isInteger(sensor.flatlineWindowCount) || sensor.flatlineWindowCount < 2)
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_SENSOR_DEFINITION',
      `Sensor "${sensor.sensorId}" flatlineWindowCount must be an integer >= 2.`,
    );
  }
}

export function createSensorRegistry(
  sensors: readonly IotSensorDefinition[],
): IotSensorRegistry {
  const byId = new Map<string, IotSensorDefinition>();
  const byElementMutable = new Map<string, IotSensorDefinition[]>();
  const byZoneMutable = new Map<string, IotSensorDefinition[]>();

  for (const sensor of sensors) {
    validateSensorDefinition(sensor);
    if (byId.has(sensor.sensorId)) {
      throw new IotTelemetryValidationError(
        'IOT_DUPLICATE_SENSOR_ID',
        `Duplicate sensorId "${sensor.sensorId}" in sensor registry.`,
      );
    }
    byId.set(sensor.sensorId, sensor);

    const elementBucket = byElementMutable.get(sensor.elementId);
    if (elementBucket === undefined) {
      byElementMutable.set(sensor.elementId, [sensor]);
    } else {
      elementBucket.push(sensor);
    }

    const zoneId = resolveZoneId(sensor);
    const zoneBucket = byZoneMutable.get(zoneId);
    if (zoneBucket === undefined) {
      byZoneMutable.set(zoneId, [sensor]);
    } else {
      zoneBucket.push(sensor);
    }
  }

  const byElementId = new Map<string, readonly IotSensorDefinition[]>();
  for (const [key, list] of byElementMutable.entries()) {
    byElementId.set(key, Object.freeze([...list]));
  }

  const byZoneId = new Map<string, readonly IotSensorDefinition[]>();
  for (const [key, list] of byZoneMutable.entries()) {
    byZoneId.set(key, Object.freeze([...list]));
  }

  return {
    sensors: Object.freeze([...sensors]),
    byId,
    byElementId,
    byZoneId,
  };
}

export function evaluateThresholdExceedance(
  sensor: IotSensorDefinition,
  value: number,
): {
  readonly level: ThresholdExceedanceLevel;
  readonly violatedThreshold: number | null;
  readonly severityMargin: number;
} {
  const direction = resolveThresholdDirection(sensor);

  if (direction === 'upper') {
    if (value >= sensor.criticalThreshold) {
      return {
        level: 'critical',
        violatedThreshold: sensor.criticalThreshold,
        severityMargin: value - sensor.criticalThreshold,
      };
    }
    if (value >= sensor.warningThreshold) {
      return {
        level: 'warning',
        violatedThreshold: sensor.warningThreshold,
        severityMargin: value - sensor.warningThreshold,
      };
    }
    return { level: 'normal', violatedThreshold: null, severityMargin: 0 };
  }

  if (direction === 'lower') {
    if (value <= sensor.criticalThreshold) {
      return {
        level: 'critical',
        violatedThreshold: sensor.criticalThreshold,
        severityMargin: sensor.criticalThreshold - value,
      };
    }
    if (value <= sensor.warningThreshold) {
      return {
        level: 'warning',
        violatedThreshold: sensor.warningThreshold,
        severityMargin: sensor.warningThreshold - value,
      };
    }
    return { level: 'normal', violatedThreshold: null, severityMargin: 0 };
  }

  // Band mode: checks both upper and optional lower thresholds.
  if (value >= sensor.criticalThreshold) {
    return {
      level: 'critical',
      violatedThreshold: sensor.criticalThreshold,
      severityMargin: value - sensor.criticalThreshold,
    };
  }
  if (
    sensor.criticalLowerThreshold !== undefined &&
    value <= sensor.criticalLowerThreshold
  ) {
    return {
      level: 'critical',
      violatedThreshold: sensor.criticalLowerThreshold,
      severityMargin: sensor.criticalLowerThreshold - value,
    };
  }
  if (value >= sensor.warningThreshold) {
    return {
      level: 'warning',
      violatedThreshold: sensor.warningThreshold,
      severityMargin: value - sensor.warningThreshold,
    };
  }
  if (
    sensor.warningLowerThreshold !== undefined &&
    value <= sensor.warningLowerThreshold
  ) {
    return {
      level: 'warning',
      violatedThreshold: sensor.warningLowerThreshold,
      severityMargin: sensor.warningLowerThreshold - value,
    };
  }
  return { level: 'normal', violatedThreshold: null, severityMargin: 0 };
}

// ---------------------------------------------------------------------------
// 7. Continuous Telemetry Batch Ingestion & Anomaly Qualification
// ---------------------------------------------------------------------------

interface IndexedAcceptedReading {
  readonly batchIndex: number;
  readonly reading: IotTelemetryReading;
  readonly recordedAtMs: number;
  readonly thresholdLevel: ThresholdExceedanceLevel;
  readonly violatedThreshold: number | null;
  readonly severityMargin: number;
  readonly isUncalibratedAtReading: boolean;
  readonly isLowOpticalFocus: boolean;
}

interface FlatlineDetectionResult {
  readonly detected: boolean;
  readonly activeAtTail: boolean;
  readonly longestRun: number;
  readonly reportedRunLength: number;
  readonly frozenValue: number | null;
  readonly triggerReadingId: string | null;
  readonly detectedAtIso: string | null;
  readonly flatlineBatchIndices: ReadonlySet<number>;
}

function detectFlatlineOnSortedSeries(
  sortedReadings: readonly IndexedAcceptedReading[],
  minRunLength: number,
  epsilon: number,
): FlatlineDetectionResult {
  const flatlineBatchIndices = new Set<number>();
  if (sortedReadings.length === 0) {
    return {
      detected: false,
      activeAtTail: false,
      longestRun: 0,
      reportedRunLength: 0,
      frozenValue: null,
      triggerReadingId: null,
      detectedAtIso: null,
      flatlineBatchIndices,
    };
  }

  let longestRun = 1;
  let bestRunLength = 0;
  let bestFrozenValue: number | null = null;
  let bestTriggerReadingId: string | null = null;
  let bestDetectedAtIso: string | null = null;
  let activeAtTail = false;

  let runStart = 0;
  for (let i = 1; i <= sortedReadings.length; i += 1) {
    const anchor = sortedReadings[runStart];
    const curr = i < sortedReadings.length ? sortedReadings[i] : undefined;
    const sameValue =
      anchor !== undefined &&
      curr !== undefined &&
      Math.abs(curr.reading.value - anchor.reading.value) <= epsilon;

    if (!sameValue) {
      const runLength = i - runStart;
      if (runLength > longestRun) {
        longestRun = runLength;
      }
      if (runLength >= minRunLength) {
        for (let k = runStart; k < i; k += 1) {
          const item = sortedReadings[k];
          if (item !== undefined) {
            flatlineBatchIndices.add(item.batchIndex);
          }
        }
        const runTail = sortedReadings[i - 1];
        if (i === sortedReadings.length) {
          activeAtTail = true;
        }
        if (
          runTail !== undefined &&
          (runLength > bestRunLength || i === sortedReadings.length)
        ) {
          bestRunLength = runLength;
          bestFrozenValue = runTail.reading.value;
          bestTriggerReadingId = runTail.reading.readingId;
          bestDetectedAtIso = runTail.reading.recordedAtIso;
        }
      }
      runStart = i;
    }
  }

  return {
    detected: bestRunLength >= minRunLength,
    activeAtTail,
    longestRun,
    reportedRunLength: bestRunLength,
    frozenValue: bestFrozenValue,
    triggerReadingId: bestTriggerReadingId,
    detectedAtIso: bestDetectedAtIso,
    flatlineBatchIndices,
  };
}

function validateIngestOptions(options?: TelemetryIngestOptions): {
  readonly flatlineMinRunLength: number;
  readonly offlineCadenceMultiplier: number;
  readonly flatlineEpsilon: number;
  readonly minOpticalFocusQuality: number;
} {
  const flatlineMinRunLength = options?.flatlineMinRunLength ?? DEFAULT_FLATLINE_MIN_RUN;
  const offlineCadenceMultiplier =
    options?.offlineCadenceMultiplier ?? DEFAULT_OFFLINE_CADENCE_MULTIPLIER;
  const flatlineEpsilon = options?.flatlineEpsilon ?? 0;
  const minOpticalFocusQuality =
    options?.minOpticalFocusQuality ?? DEFAULT_OPTICAL_FOCUS_MIN;

  if (!Number.isInteger(flatlineMinRunLength) || flatlineMinRunLength < 2) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_INGEST_OPTIONS',
      'flatlineMinRunLength must be an integer >= 2.',
    );
  }
  if (!Number.isFinite(offlineCadenceMultiplier) || offlineCadenceMultiplier <= 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_INGEST_OPTIONS',
      'offlineCadenceMultiplier must be a positive finite number.',
    );
  }
  if (!Number.isFinite(flatlineEpsilon) || flatlineEpsilon < 0) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_INGEST_OPTIONS',
      'flatlineEpsilon must be a finite number >= 0.',
    );
  }
  if (
    !Number.isFinite(minOpticalFocusQuality) ||
    minOpticalFocusQuality < 0 ||
    minOpticalFocusQuality > 1
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_INGEST_OPTIONS',
      'minOpticalFocusQuality must be between 0 and 1.',
    );
  }

  return {
    flatlineMinRunLength,
    offlineCadenceMultiplier,
    flatlineEpsilon,
    minOpticalFocusQuality,
  };
}

export function ingestTelemetryBatch(
  sensors: readonly IotSensorDefinition[],
  readings: readonly IotTelemetryReading[],
  referenceIso: string,
  options?: TelemetryIngestOptions,
): TelemetryBatchReport {
  const referenceMs = parseIsoTimestampMs(referenceIso);
  if (referenceMs === null) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_REFERENCE_TIMESTAMP',
      `Invalid referenceIso timestamp "${referenceIso}".`,
    );
  }

  const resolvedOptions = validateIngestOptions(options);
  const registry = createSensorRegistry(sensors);

  // Per-sensor tracking buckets
  const acceptedBySensor = new Map<string, IndexedAcceptedReading[]>();
  const totalReceivedBySensor = new Map<string, number>();
  const rejectedCountBySensor = new Map<string, number>();
  const outOfRangeCountBySensor = new Map<string, number>();
  const lastHeartbeatMsBySensor = new Map<string, { ms: number; iso: string }>();

  for (const sensor of registry.sensors) {
    acceptedBySensor.set(sensor.sensorId, []);
    totalReceivedBySensor.set(sensor.sensorId, 0);
    rejectedCountBySensor.set(sensor.sensorId, 0);
    outOfRangeCountBySensor.set(sensor.sensorId, 0);
  }

  interface PendingQualifiedEntry {
    readonly reading: IotTelemetryReading;
    readonly sensor: IotSensorDefinition | null;
    readonly accepted: boolean;
    readonly rejectionCode: TelemetryQualityCode | null;
    readonly baseQualityCodes: TelemetryQualityCode[];
    readonly thresholdLevel: ThresholdExceedanceLevel | null;
    readonly isUncalibratedAtReading: boolean;
    readonly isLowOpticalFocus: boolean;
  }

  const pendingEntries: PendingQualifiedEntry[] = [];
  const rejectedReadings: RejectedTelemetryReading[] = [];

  for (let batchIndex = 0; batchIndex < readings.length; batchIndex += 1) {
    const reading = readings[batchIndex];
    if (reading === undefined) {
      continue;
    }
    const sensor = registry.byId.get(reading.sensorId);

    if (sensor === undefined) {
      rejectedReadings.push({
        readingId: reading.readingId,
        sensorId: reading.sensorId,
        recordedAtIso: reading.recordedAtIso,
        value: reading.value,
        rejectionCode: 'UNKNOWN_SENSOR',
        detail: `Sensor "${reading.sensorId}" is not registered in the telemetry catalog.`,
      });
      pendingEntries.push({
        reading,
        sensor: null,
        accepted: false,
        rejectionCode: 'UNKNOWN_SENSOR',
        baseQualityCodes: ['UNKNOWN_SENSOR'],
        thresholdLevel: null,
        isUncalibratedAtReading: false,
        isLowOpticalFocus: false,
      });
      continue;
    }

    totalReceivedBySensor.set(
      sensor.sensorId,
      (totalReceivedBySensor.get(sensor.sensorId) ?? 0) + 1,
    );

    const recordedAtMs = parseIsoTimestampMs(reading.recordedAtIso);
    if (recordedAtMs === null) {
      rejectedCountBySensor.set(
        sensor.sensorId,
        (rejectedCountBySensor.get(sensor.sensorId) ?? 0) + 1,
      );
      rejectedReadings.push({
        readingId: reading.readingId,
        sensorId: reading.sensorId,
        recordedAtIso: reading.recordedAtIso,
        value: reading.value,
        rejectionCode: 'INVALID_TIMESTAMP',
        detail: `Reading "${reading.readingId}" has unparseable recordedAtIso "${reading.recordedAtIso}".`,
      });
      pendingEntries.push({
        reading,
        sensor,
        accepted: false,
        rejectionCode: 'INVALID_TIMESTAMP',
        baseQualityCodes: ['INVALID_TIMESTAMP'],
        thresholdLevel: null,
        isUncalibratedAtReading: false,
        isLowOpticalFocus: false,
      });
      continue;
    }

    // Any packet with a valid timestamp confirms radio/network heartbeat from the node.
    const existingHb = lastHeartbeatMsBySensor.get(sensor.sensorId);
    if (existingHb === undefined || recordedAtMs > existingHb.ms) {
      lastHeartbeatMsBySensor.set(sensor.sensorId, {
        ms: recordedAtMs,
        iso: reading.recordedAtIso,
      });
    }

    if (!Number.isFinite(reading.value)) {
      rejectedCountBySensor.set(
        sensor.sensorId,
        (rejectedCountBySensor.get(sensor.sensorId) ?? 0) + 1,
      );
      rejectedReadings.push({
        readingId: reading.readingId,
        sensorId: reading.sensorId,
        recordedAtIso: reading.recordedAtIso,
        value: reading.value,
        rejectionCode: 'NON_FINITE_VALUE',
        detail: `Reading "${reading.readingId}" has non-finite numeric value.`,
      });
      pendingEntries.push({
        reading,
        sensor,
        accepted: false,
        rejectionCode: 'NON_FINITE_VALUE',
        baseQualityCodes: ['NON_FINITE_VALUE'],
        thresholdLevel: null,
        isUncalibratedAtReading: false,
        isLowOpticalFocus: false,
      });
      continue;
    }

    const readingUnitTrimmed = reading.unit?.trim();
    if (
      readingUnitTrimmed !== undefined &&
      readingUnitTrimmed.length > 0 &&
      readingUnitTrimmed !== sensor.unit
    ) {
      rejectedCountBySensor.set(
        sensor.sensorId,
        (rejectedCountBySensor.get(sensor.sensorId) ?? 0) + 1,
      );
      rejectedReadings.push({
        readingId: reading.readingId,
        sensorId: reading.sensorId,
        recordedAtIso: reading.recordedAtIso,
        value: reading.value,
        rejectionCode: 'UNIT_MISMATCH',
        detail: `Reading "${reading.readingId}" reported unit "${readingUnitTrimmed}" instead of sensor unit "${sensor.unit}".`,
      });
      pendingEntries.push({
        reading,
        sensor,
        accepted: false,
        rejectionCode: 'UNIT_MISMATCH',
        baseQualityCodes: ['UNIT_MISMATCH'],
        thresholdLevel: null,
        isUncalibratedAtReading: false,
        isLowOpticalFocus: false,
      });
      continue;
    }

    if (reading.value < sensor.physicalMin || reading.value > sensor.physicalMax) {
      rejectedCountBySensor.set(
        sensor.sensorId,
        (rejectedCountBySensor.get(sensor.sensorId) ?? 0) + 1,
      );
      outOfRangeCountBySensor.set(
        sensor.sensorId,
        (outOfRangeCountBySensor.get(sensor.sensorId) ?? 0) + 1,
      );
      rejectedReadings.push({
        readingId: reading.readingId,
        sensorId: reading.sensorId,
        recordedAtIso: reading.recordedAtIso,
        value: reading.value,
        rejectionCode: 'OUT_OF_SENSOR_RANGE',
        detail: `Reading "${reading.readingId}" value ${reading.value} ${sensor.unit} is outside physical transducer range [${sensor.physicalMin}, ${sensor.physicalMax}].`,
      });
      pendingEntries.push({
        reading,
        sensor,
        accepted: false,
        rejectionCode: 'OUT_OF_SENSOR_RANGE',
        baseQualityCodes: ['OUT_OF_SENSOR_RANGE'],
        thresholdLevel: null,
        isUncalibratedAtReading: false,
        isLowOpticalFocus: false,
      });
      continue;
    }

    const calibrationDueMs = parseIsoTimestampMs(sensor.calibrationDueIso);
    const isUncalibratedAtReading =
      calibrationDueMs !== null && recordedAtMs > calibrationDueMs;
    const isLowOpticalFocus =
      reading.frame4d?.focusQualityScore !== undefined &&
      Number.isFinite(reading.frame4d.focusQualityScore) &&
      reading.frame4d.focusQualityScore < resolvedOptions.minOpticalFocusQuality;

    const qualityCodes: TelemetryQualityCode[] = [];
    if (isUncalibratedAtReading) {
      qualityCodes.push('CALIBRATION_EXPIRED');
    }
    if (isLowOpticalFocus) {
      qualityCodes.push('LOW_OPTICAL_FOCUS');
    }

    const exceedance = evaluateThresholdExceedance(sensor, reading.value);
    const acceptedBucket = acceptedBySensor.get(sensor.sensorId);
    if (acceptedBucket !== undefined) {
      acceptedBucket.push({
        batchIndex,
        reading,
        recordedAtMs,
        thresholdLevel: exceedance.level,
        violatedThreshold: exceedance.violatedThreshold,
        severityMargin: exceedance.severityMargin,
        isUncalibratedAtReading,
        isLowOpticalFocus,
      });
    }

    pendingEntries.push({
      reading,
      sensor,
      accepted: true,
      rejectionCode: null,
      baseQualityCodes: qualityCodes,
      thresholdLevel: exceedance.level,
      isUncalibratedAtReading,
      isLowOpticalFocus,
    });
  }

  // Evaluate sensor-level temporal anomalies, flatlines, calibration & alerts
  const alerts: TelemetryAlert[] = [];
  const sensorStatuses: SensorOperationalStatus[] = [];
  const esp32CamNodes: Esp32CamNodeStatus[] = [];
  const globalFlatlineIndices = new Set<number>();

  for (const sensor of registry.sensors) {
    const zoneId = resolveZoneId(sensor);
    const isAnalog = sensor.isAnalog ?? isAnalogSensorKind(sensor.sensorKind);
    const hazardLevel =
      sensor.occupationalHazardLevel ??
      SENSOR_KIND_PROFILES[sensor.sensorKind].defaultOccupationalHazard;
    const rawAccepted = acceptedBySensor.get(sensor.sensorId) ?? [];
    const sortedAccepted = [...rawAccepted].sort((a, b) => {
      if (a.recordedAtMs !== b.recordedAtMs) {
        return a.recordedAtMs - b.recordedAtMs;
      }
      const idCmp = a.reading.readingId.localeCompare(b.reading.readingId);
      if (idCmp !== 0) {
        return idCmp;
      }
      return a.batchIndex - b.batchIndex;
    });

    const lastHeartbeat = lastHeartbeatMsBySensor.get(sensor.sensorId);
    const offlineThresholdMs =
      resolvedOptions.offlineCadenceMultiplier * sensor.expectedCadenceSec * 1000;
    const elapsedHeartbeatMs =
      lastHeartbeat !== undefined ? referenceMs - lastHeartbeat.ms : null;
    const isOffline =
      elapsedHeartbeatMs === null || elapsedHeartbeatMs > offlineThresholdMs;
    const silenceDurationSec =
      elapsedHeartbeatMs === null
        ? null
        : roundTo(Math.max(0, elapsedHeartbeatMs) / 1000, 3);

    const latestAccepted =
      sortedAccepted.length > 0
        ? sortedAccepted[sortedAccepted.length - 1]
        : undefined;
    const validMeasurementGapSec =
      latestAccepted === undefined
        ? null
        : roundTo(Math.max(0, referenceMs - latestAccepted.recordedAtMs) / 1000, 3);

    const calibrationDueMs = parseIsoTimestampMs(sensor.calibrationDueIso);
    const isCalibrationExpired =
      calibrationDueMs !== null && referenceMs > calibrationDueMs;
    const calibrationOverdueDays =
      calibrationDueMs !== null && referenceMs > calibrationDueMs
        ? roundTo((referenceMs - calibrationDueMs) / MILLIS_PER_DAY, 2)
        : 0;

    // Flatline detection applies strictly to analog transducers.
    const flatlineMinRun =
      sensor.flatlineWindowCount ?? resolvedOptions.flatlineMinRunLength;
    const flatlineResult: FlatlineDetectionResult = isAnalog
      ? detectFlatlineOnSortedSeries(
          sortedAccepted,
          flatlineMinRun,
          resolvedOptions.flatlineEpsilon,
        )
      : {
          detected: false,
          activeAtTail: false,
          longestRun: sortedAccepted.length > 0 ? 1 : 0,
          reportedRunLength: 0,
          frozenValue: null,
          triggerReadingId: null,
          detectedAtIso: null,
          flatlineBatchIndices: new Set<number>(),
        };

    for (const idx of flatlineResult.flatlineBatchIndices) {
      globalFlatlineIndices.add(idx);
    }

    // Track worst critical and worst warning exceedance in this batch
    let warningExceedanceCount = 0;
    let criticalExceedanceCount = 0;
    let worstCritical: IndexedAcceptedReading | null = null;
    let worstWarning: IndexedAcceptedReading | null = null;

    for (const item of sortedAccepted) {
      if (item.thresholdLevel === 'critical') {
        criticalExceedanceCount += 1;
        if (
          worstCritical === null ||
          item.severityMargin > worstCritical.severityMargin ||
          (item.severityMargin === worstCritical.severityMargin &&
            item.recordedAtMs > worstCritical.recordedAtMs)
        ) {
          worstCritical = item;
        }
      } else if (item.thresholdLevel === 'warning') {
        warningExceedanceCount += 1;
        if (
          worstWarning === null ||
          item.severityMargin > worstWarning.severityMargin ||
          (item.severityMargin === worstWarning.severityMargin &&
            item.recordedAtMs > worstWarning.recordedAtMs)
        ) {
          worstWarning = item;
        }
      }
    }

    // Emit prioritized alerts for this sensor
    if (worstCritical !== null) {
      alerts.push({
        alertId: `alert:${sensor.sensorId}:critical_exceedance:${worstCritical.reading.readingId}`,
        kind: 'critical_exceedance',
        severity: ALERT_SEVERITY_BY_KIND.critical_exceedance,
        priorityScore: TELEMETRY_ALERT_PRIORITY.critical_exceedance,
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        sensorKind: sensor.sensorKind,
        detectedAtIso: worstCritical.reading.recordedAtIso,
        measuredValue: worstCritical.reading.value,
        thresholdValue: worstCritical.violatedThreshold,
        unit: sensor.unit,
        silenceDurationSec,
        flatlineRunLength: null,
        calibrationOverdueDays: isCalibrationExpired ? calibrationOverdueDays : null,
        triggerReadingId: worstCritical.reading.readingId,
        message: `Sensor "${sensor.sensorId}" (${sensor.sensorKind}) exceeded critical threshold (${worstCritical.reading.value} ${sensor.unit} vs limit ${worstCritical.violatedThreshold} ${sensor.unit}).`,
      });
    } else if (worstWarning !== null) {
      alerts.push({
        alertId: `alert:${sensor.sensorId}:warning_exceedance:${worstWarning.reading.readingId}`,
        kind: 'warning_exceedance',
        severity: ALERT_SEVERITY_BY_KIND.warning_exceedance,
        priorityScore: TELEMETRY_ALERT_PRIORITY.warning_exceedance,
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        sensorKind: sensor.sensorKind,
        detectedAtIso: worstWarning.reading.recordedAtIso,
        measuredValue: worstWarning.reading.value,
        thresholdValue: worstWarning.violatedThreshold,
        unit: sensor.unit,
        silenceDurationSec,
        flatlineRunLength: null,
        calibrationOverdueDays: isCalibrationExpired ? calibrationOverdueDays : null,
        triggerReadingId: worstWarning.reading.readingId,
        message: `Sensor "${sensor.sensorId}" (${sensor.sensorKind}) exceeded warning threshold (${worstWarning.reading.value} ${sensor.unit} vs limit ${worstWarning.violatedThreshold} ${sensor.unit}).`,
      });
    }

    if (isOffline) {
      const silenceLabel =
        silenceDurationSec === null
          ? 'no telemetry readings received'
          : `${silenceDurationSec}s without heartbeat (limit ${roundTo(offlineThresholdMs / 1000, 1)}s)`;
      alerts.push({
        alertId: `alert:${sensor.sensorId}:sensor_offline`,
        kind: 'sensor_offline',
        severity: ALERT_SEVERITY_BY_KIND.sensor_offline,
        priorityScore: TELEMETRY_ALERT_PRIORITY.sensor_offline,
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        sensorKind: sensor.sensorKind,
        detectedAtIso: referenceIso,
        measuredValue: latestAccepted?.reading.value ?? null,
        thresholdValue: roundTo(offlineThresholdMs / 1000, 3),
        unit: 's',
        silenceDurationSec,
        flatlineRunLength: null,
        calibrationOverdueDays: isCalibrationExpired ? calibrationOverdueDays : null,
        triggerReadingId: null,
        message: `Sensor "${sensor.sensorId}" (${sensor.sensorKind}) lost telemetry heartbeat: ${silenceLabel}.`,
      });
    }

    if (flatlineResult.detected) {
      alerts.push({
        alertId: `alert:${sensor.sensorId}:flatline_fault`,
        kind: 'flatline_fault',
        severity: ALERT_SEVERITY_BY_KIND.flatline_fault,
        priorityScore: TELEMETRY_ALERT_PRIORITY.flatline_fault,
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        sensorKind: sensor.sensorKind,
        detectedAtIso: flatlineResult.detectedAtIso ?? referenceIso,
        measuredValue: flatlineResult.frozenValue,
        thresholdValue: flatlineMinRun,
        unit: sensor.unit,
        silenceDurationSec,
        flatlineRunLength: flatlineResult.reportedRunLength,
        calibrationOverdueDays: isCalibrationExpired ? calibrationOverdueDays : null,
        triggerReadingId: flatlineResult.triggerReadingId,
        message: `Analog sensor "${sensor.sensorId}" (${sensor.sensorKind}) exhibited a suspected flatline fault (${flatlineResult.reportedRunLength} consecutive identical readings at ${flatlineResult.frozenValue} ${sensor.unit}).`,
      });
    }

    if (isCalibrationExpired) {
      alerts.push({
        alertId: `alert:${sensor.sensorId}:calibration_expired`,
        kind: 'calibration_expired',
        severity: ALERT_SEVERITY_BY_KIND.calibration_expired,
        priorityScore: TELEMETRY_ALERT_PRIORITY.calibration_expired,
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        sensorKind: sensor.sensorKind,
        detectedAtIso: referenceIso,
        measuredValue: latestAccepted?.reading.value ?? null,
        thresholdValue: null,
        unit: sensor.unit,
        silenceDurationSec,
        flatlineRunLength: null,
        calibrationOverdueDays,
        triggerReadingId: null,
        message: `Sensor "${sensor.sensorId}" calibration schedule expired ${calibrationOverdueDays} day(s) ago (due ${sensor.calibrationDueIso}).`,
      });
    }

    const outOfRangeCount = outOfRangeCountBySensor.get(sensor.sensorId) ?? 0;
    const diagnosticCodes: TelemetryQualityCode[] = [];
    if (outOfRangeCount > 0) {
      diagnosticCodes.push('OUT_OF_SENSOR_RANGE');
    }
    if (isOffline) {
      diagnosticCodes.push('SENSOR_OFFLINE');
    }
    if (flatlineResult.detected) {
      diagnosticCodes.push('FLATLINE_FAULT');
    }
    if (isCalibrationExpired) {
      diagnosticCodes.push('CALIBRATION_EXPIRED');
    }
    if (diagnosticCodes.length === 0) {
      diagnosticCodes.push('OK');
    }

    let healthState: SensorHealthState = 'healthy';
    if (criticalExceedanceCount > 0) {
      healthState = 'critical';
    } else if (isOffline) {
      healthState = 'offline';
    } else if (flatlineResult.detected || outOfRangeCount > 0) {
      healthState = 'fault';
    } else if (warningExceedanceCount > 0 || isCalibrationExpired) {
      healthState = 'warning';
    }

    sensorStatuses.push({
      sensorId: sensor.sensorId,
      elementId: sensor.elementId,
      zoneId,
      sensorKind: sensor.sensorKind,
      isAnalog,
      unit: sensor.unit,
      expectedCadenceSec: sensor.expectedCadenceSec,
      occupationalHazardLevel: hazardLevel,
      healthState,
      totalReadingsReceived: totalReceivedBySensor.get(sensor.sensorId) ?? 0,
      acceptedReadingsCount: sortedAccepted.length,
      rejectedReadingsCount: rejectedCountBySensor.get(sensor.sensorId) ?? 0,
      outOfRangeCount,
      warningExceedanceCount,
      criticalExceedanceCount,
      lastHeartbeatIso: lastHeartbeat?.iso ?? null,
      lastAcceptedReadingIso: latestAccepted?.reading.recordedAtIso ?? null,
      latestAcceptedValue: latestAccepted?.reading.value ?? null,
      silenceDurationSec,
      validMeasurementGapSec,
      isOffline,
      calibrationDueIso: sensor.calibrationDueIso,
      isCalibrationExpired,
      calibrationOverdueDays,
      flatlineDetected: flatlineResult.detected,
      flatlineActiveAtTail: flatlineResult.activeAtTail,
      longestFlatlineRun: flatlineResult.longestRun,
      diagnosticCodes,
      location: sensor.location ?? null,
    });

    // Populate ESP32-CAM 4D optical photogrammetry node readiness summary
    if (sensor.sensorKind === 'esp32_cam_4d') {
      let focusSum = 0;
      let focusCount = 0;
      let lowFocusCount = 0;
      let latestCaptureIso: string | null = null;
      let latestCaptureId: string | null = null;
      let latestPayloadSha256: string | null = null;

      for (const item of sortedAccepted) {
        const frame = item.reading.frame4d;
        if (frame !== undefined) {
          latestCaptureIso = frame.capturedAtIso;
          latestCaptureId = frame.captureId;
          latestPayloadSha256 = frame.payloadSha256 ?? null;
          if (
            frame.focusQualityScore !== undefined &&
            Number.isFinite(frame.focusQualityScore)
          ) {
            focusSum += frame.focusQualityScore;
            focusCount += 1;
            if (frame.focusQualityScore < resolvedOptions.minOpticalFocusQuality) {
              lowFocusCount += 1;
            }
          }
        } else {
          latestCaptureIso = item.reading.recordedAtIso;
        }
      }

      const meanFocusQualityScore =
        focusCount > 0 ? roundTo(focusSum / focusCount, 3) : null;
      const readyFor4dPhotogrammetry =
        !isOffline &&
        !isCalibrationExpired &&
        sortedAccepted.length > 0 &&
        (meanFocusQualityScore === null ||
          meanFocusQualityScore >= resolvedOptions.minOpticalFocusQuality);

      esp32CamNodes.push({
        sensorId: sensor.sensorId,
        elementId: sensor.elementId,
        zoneId,
        online: !isOffline,
        capturesAccepted: sortedAccepted.length,
        latestCaptureIso,
        latestCaptureId,
        latestPayloadSha256,
        meanFocusQualityScore,
        lowFocusCount,
        readyFor4dPhotogrammetry,
      });
    }
  }

  // Build final qualified reading records (attaching FLATLINE_FAULT where detected)
  const qualifiedReadings: QualifiedTelemetryReading[] = pendingEntries.map(
    (entry, batchIndex) => {
      if (!entry.accepted) {
        return {
          readingId: entry.reading.readingId,
          sensorId: entry.reading.sensorId,
          elementId: entry.sensor?.elementId ?? null,
          zoneId: entry.sensor !== null ? resolveZoneId(entry.sensor) : null,
          recordedAtIso: entry.reading.recordedAtIso,
          value: entry.reading.value,
          unit: entry.sensor?.unit ?? entry.reading.unit ?? null,
          accepted: false,
          qualityGrade: 'rejected',
          rejectionCode: entry.rejectionCode,
          qualityCodes: [...entry.baseQualityCodes],
          thresholdLevel: null,
          frame4dCaptureId: entry.reading.frame4d?.captureId ?? null,
        };
      }

      const codes = [...entry.baseQualityCodes];
      const inFlatline = globalFlatlineIndices.has(batchIndex);
      if (inFlatline) {
        codes.push('FLATLINE_FAULT');
      }
      if (codes.length === 0) {
        codes.push('OK');
      }

      let qualityGrade: ReadingQualityGrade = 'valid';
      if (inFlatline) {
        qualityGrade = 'suspect_flatline';
      } else if (entry.isUncalibratedAtReading) {
        qualityGrade = 'suspect_uncalibrated';
      } else if (entry.isLowOpticalFocus) {
        qualityGrade = 'suspect_optical_blur';
      }

      return {
        readingId: entry.reading.readingId,
        sensorId: entry.reading.sensorId,
        elementId: entry.sensor?.elementId ?? null,
        zoneId: entry.sensor !== null ? resolveZoneId(entry.sensor) : null,
        recordedAtIso: entry.reading.recordedAtIso,
        value: entry.reading.value,
        unit: entry.sensor?.unit ?? entry.reading.unit ?? null,
        accepted: true,
        qualityGrade,
        rejectionCode: null,
        qualityCodes: codes,
        thresholdLevel: entry.thresholdLevel,
        frame4dCaptureId: entry.reading.frame4d?.captureId ?? null,
      };
    },
  );

  // Deterministic alert ordering: priorityScore desc, sensorId asc, alertId asc
  alerts.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    const sensorCmp = a.sensorId.localeCompare(b.sensorId);
    if (sensorCmp !== 0) {
      return sensorCmp;
    }
    return a.alertId.localeCompare(b.alertId);
  });

  const alertsByKind: Record<TelemetryAlertKind, number> = {
    critical_exceedance: 0,
    warning_exceedance: 0,
    sensor_offline: 0,
    calibration_expired: 0,
    flatline_fault: 0,
  };
  for (const alert of alerts) {
    alertsByKind[alert.kind] += 1;
  }

  let healthySensors = 0;
  let warningSensors = 0;
  let faultSensors = 0;
  let offlineSensors = 0;
  let criticalSensors = 0;
  let totalOutOfRangeReadings = 0;

  for (const st of sensorStatuses) {
    totalOutOfRangeReadings += st.outOfRangeCount;
    switch (st.healthState) {
      case 'healthy':
        healthySensors += 1;
        break;
      case 'warning':
        warningSensors += 1;
        break;
      case 'fault':
        faultSensors += 1;
        break;
      case 'offline':
        offlineSensors += 1;
        break;
      case 'critical':
        criticalSensors += 1;
        break;
    }
  }

  const acceptedCount = qualifiedReadings.filter((r) => r.accepted).length;

  return {
    referenceIso,
    summary: {
      totalSensors: sensorStatuses.length,
      healthySensors,
      warningSensors,
      faultSensors,
      offlineSensors,
      criticalSensors,
      totalReadingsProcessed: readings.length,
      acceptedReadings: acceptedCount,
      rejectedReadings: rejectedReadings.length,
      outOfRangeReadings: totalOutOfRangeReadings,
      totalAlerts: alerts.length,
      alertsByKind,
    },
    alerts,
    sensorStatuses,
    qualifiedReadings,
    rejectedReadings,
    esp32CamNodes,
  };
}

// ---------------------------------------------------------------------------
// 8. Safe Robotic Inspection Dispatch (Risk × Time Prioritization)
// ---------------------------------------------------------------------------

function selectRoboticAssets(
  dominantSensorKind: IotSensorKind,
  onlineEsp32CamSensorIds: readonly string[],
  hasCriticalOrHighRisk: boolean,
  availableAssets?: readonly RoboticAssetModality[],
): {
  readonly recommendedAsset: RoboticAssetModality;
  readonly secondaryAsset: RoboticAssetModality | null;
} {
  const allowedSet =
    availableAssets !== undefined && availableAssets.length > 0
      ? new Set<RoboticAssetModality>(availableAssets)
      : null;

  const isAllowed = (asset: RoboticAssetModality): boolean =>
    allowedSet === null || allowedSet.has(asset);

  const candidates: RoboticAssetModality[] = [];

  // Prefer zero-latency fixed ESP32-CAM 4D photogrammetry when already online in structural/visual zones
  const visualOrGeotech =
    dominantSensorKind === 'esp32_cam_4d' ||
    dominantSensorKind === 'inclinometer_dam' ||
    dominantSensorKind === 'piezometer';

  if (
    onlineEsp32CamSensorIds.length > 0 &&
    visualOrGeotech &&
    isAllowed('esp32_cam_4d_remote')
  ) {
    candidates.push('esp32_cam_4d_remote');
  }

  const profilePreferred =
    SENSOR_KIND_PROFILES[dominantSensorKind].preferredRoboticModality;
  if (isAllowed(profilePreferred) && !candidates.includes(profilePreferred)) {
    candidates.push(profilePreferred);
  }

  const fallbackOrder: readonly RoboticAssetModality[] = [
    'uav_drone',
    'ugv_rover',
    'esp32_cam_4d_remote',
    'usv_surface_boat',
  ];
  for (const fallback of fallbackOrder) {
    if (isAllowed(fallback) && !candidates.includes(fallback)) {
      candidates.push(fallback);
    }
  }

  const recommendedAsset = candidates[0] ?? 'uav_drone';
  const secondCandidate = candidates[1];
  const secondaryAsset =
    hasCriticalOrHighRisk && secondCandidate !== undefined ? secondCandidate : null;

  return { recommendedAsset, secondaryAsset };
}

export function prioritizeRoboticInspectionQueue(
  batchReport: TelemetryBatchReport,
  zoneContexts: readonly RoboticZoneContext[] = [],
  options?: RoboticQueueOptions,
): RoboticInspectionQueueReport {
  if (
    options?.maxQueueSize !== undefined &&
    (!Number.isInteger(options.maxQueueSize) || options.maxQueueSize < 0)
  ) {
    throw new IotTelemetryValidationError(
      'IOT_INVALID_ROBOTIC_OPTIONS',
      'maxQueueSize must be a non-negative integer.',
    );
  }

  const includeNominalZones = options?.includeNominalZones ?? false;

  const contextByZone = new Map<string, RoboticZoneContext>();
  for (const ctx of zoneContexts) {
    const zoneKey = ctx.zoneId.trim();
    if (zoneKey.length === 0) {
      throw new IotTelemetryValidationError(
        'IOT_INVALID_ROBOTIC_OPTIONS',
        'RoboticZoneContext zoneId must be a non-empty string.',
      );
    }
    contextByZone.set(zoneKey, ctx);
  }

  // Group sensor statuses, alerts, and online ESP32-CAM nodes by zoneId
  const sensorsByZone = new Map<string, SensorOperationalStatus[]>();
  for (const status of batchReport.sensorStatuses) {
    const bucket = sensorsByZone.get(status.zoneId);
    if (bucket === undefined) {
      sensorsByZone.set(status.zoneId, [status]);
    } else {
      bucket.push(status);
    }
  }

  const alertsByZone = new Map<string, TelemetryAlert[]>();
  for (const alert of batchReport.alerts) {
    const bucket = alertsByZone.get(alert.zoneId);
    if (bucket === undefined) {
      alertsByZone.set(alert.zoneId, [alert]);
    } else {
      bucket.push(alert);
    }
  }

  const onlineCamByZone = new Map<string, string[]>();
  for (const cam of batchReport.esp32CamNodes) {
    if (cam.online) {
      const bucket = onlineCamByZone.get(cam.zoneId);
      if (bucket === undefined) {
        onlineCamByZone.set(cam.zoneId, [cam.sensorId]);
      } else {
        bucket.push(cam.sensorId);
      }
    }
  }

  const allTargets: Omit<RoboticInspectionTarget, 'rank'>[] = [];
  let nominalZonesCount = 0;

  for (const [zoneId, zoneSensors] of sensorsByZone.entries()) {
    const rawZoneAlerts = alertsByZone.get(zoneId) ?? [];
    const zoneAlerts = [...rawZoneAlerts].sort(
      (a, b) =>
        ROBOTIC_ALERT_WEIGHT_BY_KIND[b.kind] - ROBOTIC_ALERT_WEIGHT_BY_KIND[a.kind] ||
        b.priorityScore - a.priorityScore ||
        a.alertId.localeCompare(b.alertId),
    );
    const zoneCtx = contextByZone.get(zoneId);
    const onlineEsp32CamSensorIds = [...(onlineCamByZone.get(zoneId) ?? [])].sort();

    // Resolve occupational hazard level (explicit zone context overrides default sensor-derived hazard)
    let derivedHazard: OccupationalHazardLevel = 'low';
    for (const st of zoneSensors) {
      derivedHazard = maxHazardLevel(derivedHazard, st.occupationalHazardLevel);
    }
    const occupationalHazardLevel =
      zoneCtx?.occupationalHazardLevel ?? derivedHazard;
    const occupationalHazardMultiplier =
      OCCUPATIONAL_HAZARD_WEIGHTS[occupationalHazardLevel];

    // Alert severity score + transducer out-of-range fault diagnostics
    let outOfRangeFaultCount = 0;
    let outOfRangeSensorCount = 0;
    for (const st of zoneSensors) {
      outOfRangeFaultCount += st.outOfRangeCount;
      if (st.outOfRangeCount > 0) {
        outOfRangeSensorCount += 1;
      }
    }

    const severityWeights: number[] = [];
    for (const alert of zoneAlerts) {
      severityWeights.push(ROBOTIC_ALERT_WEIGHT_BY_KIND[alert.kind]);
    }
    for (let i = 0; i < outOfRangeSensorCount; i += 1) {
      severityWeights.push(45);
    }

    let alertSeverityScore = 0;
    if (severityWeights.length > 0) {
      severityWeights.sort((a, b) => b - a);
      const topWeight = severityWeights[0] ?? 0;
      const concurrentBonus = Math.min(20, (severityWeights.length - 1) * 6);
      alertSeverityScore = Math.min(120, topWeight + concurrentBonus);
    }

    // Time without valid measurement across sensors in the zone
    let timeWithoutMeasurementSec = 0;
    let maxCadenceGapRatio = 0;
    let representativeLocation: SpatialPoint3D | null = zoneCtx?.location ?? null;

    for (const st of zoneSensors) {
      if (representativeLocation === null && st.location !== null) {
        representativeLocation = st.location;
      }
      const effectiveGapSec =
        st.validMeasurementGapSec !== null
          ? st.validMeasurementGapSec
          : Math.max(3600, 10 * st.expectedCadenceSec);
      if (effectiveGapSec > timeWithoutMeasurementSec) {
        timeWithoutMeasurementSec = effectiveGapSec;
      }
      const ratio = effectiveGapSec / st.expectedCadenceSec;
      if (ratio > maxCadenceGapRatio) {
        maxCadenceGapRatio = ratio;
      }
    }

    timeWithoutMeasurementSec = roundTo(timeWithoutMeasurementSec, 3);
    maxCadenceGapRatio = roundTo(maxCadenceGapRatio, 3);

    const timeEscalationMultiplier = roundTo(
      1 +
        0.2 * Math.log2(1 + maxCadenceGapRatio) +
        0.15 * Math.log2(1 + timeWithoutMeasurementSec / 300),
      4,
    );

    const priorityScore =
      alertSeverityScore === 0
        ? 0
        : roundTo(
            alertSeverityScore *
              occupationalHazardMultiplier *
              timeEscalationMultiplier,
            2,
          );

    if (priorityScore === 0) {
      nominalZonesCount += 1;
      if (!includeNominalZones) {
        continue;
      }
    }

    // Determine dominant sensor kind (from highest-priority alert, else highest-hazard sensor)
    const topAlert = zoneAlerts[0];
    let dominantSensorKind: IotSensorKind;
    if (topAlert !== undefined) {
      dominantSensorKind = topAlert.sensorKind;
    } else {
      const sortedSensorsByHazard = [...zoneSensors].sort(
        (a, b) =>
          HAZARD_RANK[b.occupationalHazardLevel] -
            HAZARD_RANK[a.occupationalHazardLevel] ||
          a.sensorId.localeCompare(b.sensorId),
      );
      dominantSensorKind = sortedSensorsByHazard[0]?.sensorKind ?? 'piezometer';
    }

    const activeAlertKindSet = new Set<TelemetryAlertKind>();
    for (const alert of zoneAlerts) {
      activeAlertKindSet.add(alert.kind);
    }
    const activeAlertKinds = [...activeAlertKindSet].sort(
      (a, b) => TELEMETRY_ALERT_PRIORITY[b] - TELEMETRY_ALERT_PRIORITY[a],
    );
    const activeAlertIds = zoneAlerts.map((a) => a.alertId);

    const hasCriticalExceedance = activeAlertKindSet.has('critical_exceedance');
    const hasBlindOrWarning =
      activeAlertKindSet.has('warning_exceedance') ||
      activeAlertKindSet.has('sensor_offline') ||
      activeAlertKindSet.has('flatline_fault') ||
      outOfRangeFaultCount > 0;

    // Human-safety exclusion rule (ecbyts_2_good): never expose workers to extreme/high active or blind hazards
    const humanEntryProhibited =
      (hasCriticalExceedance &&
        (occupationalHazardLevel === 'high' ||
          occupationalHazardLevel === 'extreme')) ||
      (occupationalHazardLevel === 'extreme' && hasBlindOrWarning);

    let humanExclusionStatus: HumanExclusionStatus = 'standard_ppe_monitoring';
    if (humanEntryProhibited) {
      humanExclusionStatus = 'human_entry_prohibited_remote_only';
    } else if (alertSeverityScore >= 55) {
      humanExclusionStatus = 'remote_verification_recommended';
    }

    const { recommendedAsset, secondaryAsset } = selectRoboticAssets(
      dominantSensorKind,
      onlineEsp32CamSensorIds,
      humanEntryProhibited || alertSeverityScore >= 75,
      zoneCtx?.availableAssets,
    );

    const photogrammetry4dRequested =
      hasCriticalExceedance ||
      dominantSensorKind === 'inclinometer_dam' ||
      dominantSensorKind === 'piezometer' ||
      dominantSensorKind === 'esp32_cam_4d' ||
      onlineEsp32CamSensorIds.length > 0;

    const elementIds = [...new Set(zoneSensors.map((s) => s.elementId))].sort();
    const sensorIds = zoneSensors.map((s) => s.sensorId).sort();
    const zoneName = zoneCtx?.zoneName?.trim() || zoneId;

    const alertSummaryText =
      activeAlertKinds.length > 0
        ? activeAlertKinds.join(', ')
        : outOfRangeFaultCount > 0
          ? 'out_of_sensor_range_fault'
          : 'nominal';

    const rationale =
      `Zone "${zoneName}" [${occupationalHazardLevel} occupational hazard] queued for ${recommendedAsset}` +
      ` (alerts: ${alertSummaryText}; measurement gap: ${timeWithoutMeasurementSec}s;` +
      ` score: ${priorityScore}).` +
      (humanEntryProhibited
        ? ' Human field entry prohibited — remote/autonomous inspection required.'
        : '');

    allTargets.push({
      zoneId,
      zoneName,
      elementIds,
      sensorIds,
      dominantSensorKind,
      occupationalHazardLevel,
      occupationalHazardMultiplier,
      alertSeverityScore,
      timeWithoutMeasurementSec,
      maxCadenceGapRatio,
      timeEscalationMultiplier,
      priorityScore,
      humanEntryProhibited,
      humanExclusionStatus,
      recommendedAsset,
      secondaryAsset,
      onlineEsp32CamSensorIds,
      photogrammetry4dRequested,
      activeAlertKinds,
      activeAlertIds,
      outOfRangeFaultCount,
      location: representativeLocation,
      rationale,
    });
  }

  allTargets.sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    if (a.humanEntryProhibited !== b.humanEntryProhibited) {
      return a.humanEntryProhibited ? -1 : 1;
    }
    if (b.alertSeverityScore !== a.alertSeverityScore) {
      return b.alertSeverityScore - a.alertSeverityScore;
    }
    if (b.timeWithoutMeasurementSec !== a.timeWithoutMeasurementSec) {
      return b.timeWithoutMeasurementSec - a.timeWithoutMeasurementSec;
    }
    return a.zoneId.localeCompare(b.zoneId);
  });

  const slicedTargets =
    options?.maxQueueSize !== undefined
      ? allTargets.slice(0, options.maxQueueSize)
      : allTargets;

  const queue: RoboticInspectionTarget[] = slicedTargets.map((target, idx) => ({
    rank: idx + 1,
    ...target,
  }));

  const humanExclusionZonesCount = queue.filter((q) => q.humanEntryProhibited).length;

  return {
    referenceIso: batchReport.referenceIso,
    totalZonesEvaluated: sensorsByZone.size,
    dispatchedZonesCount: queue.length,
    nominalZonesCount,
    humanExclusionZonesCount,
    queue,
  };
}
