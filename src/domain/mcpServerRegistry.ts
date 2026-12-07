// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-077).

import type {
  AnalyticalObservation,
  EntityDataOrigin,
  GhgActivityInput,
  LcaStageInput,
  LicenseConditionItem,
  LicensePhase,
  RegulatoryMatrix,
  SnapshotEpistemicClass,
  SpatialPoint3D,
  TwinElement,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import { buildMultiDigestEnvelopeV2, evaluatePhysicalInvariantsL1 } from './custodyV2.ts';
import { classifyAndPlanDroppedFiles } from './dropToTwinIntentEngine.ts';
import type { DroppedFileInput } from './dropToTwinIntentEngine.ts';
import { DEFAULT_VAULT_MAX_BYTES, inspectFileMagicAndSafety } from './edmsDocumentVault.ts';
import {
  computeGhgInventory,
  computeLcaScreening,
  computeTwinScores,
  convertConcentrationUnitSafe,
  interpolateIdw3D,
} from './environmentalCalc.ts';
import type { TwinScoreOptions } from './environmentalCalc.ts';
import {
  GeostatisticsError,
  fitVariogramParameters,
  solveOrdinaryKriging3D,
} from './geostatisticsKriging3D.ts';
import type { GeostatisticalSample3D } from './geostatisticsKriging3D.ts';
import {
  GUIDED_TOURS_MANIFEST,
  filterToursByAudienceOrVertical,
  summarizeGuidedTourCatalog,
} from './guidedToursCatalog.ts';
import type {
  GuidedTourAudience,
  GuidedTourFilterCriteria,
  GuidedTourVertical,
} from './guidedToursCatalog.ts';
import { buildIso14021PartitionDeclaration } from './iso14021DeclarationEngine.ts';
import type {
  DeclarationDeclarant,
  Iso14021PartitionDeclaration,
  SdgEvidenceLink,
} from './iso14021DeclarationEngine.ts';
import { Lean4NormativeSpecError, buildLean4ProofBundle } from './lean4NormativeSpec.ts';
import type {
  ConamaMonotonicityCaseInput,
  EcbtDoubleMaterialityCaseInput,
  EcbtPartitionCentsInput,
  EisNonCompensatoryVetoCaseInput,
  Lean4BundleRequest,
  ShadowComplianceCaseInput,
} from './lean4NormativeSpec.ts';
import { evaluateLicenseHealth } from './licenseHealth.ts';
import { getOfficialTrackById, listOfficialTracks } from './lmsCourseAuthoring.ts';
import {
  DEFAULT_SHADOW_MASK_CRITERION,
  auditLogicalShadowZone,
  guardComplianceClaimAgainstShadow,
} from './logicalShadowZoneAuditor.ts';
import type {
  ShadowMaskCriterion,
  SpatialEvaluationPoint,
} from './logicalShadowZoneAuditor.ts';
import {
  NORMATIVE_CATALOG_EDITION,
  NORMATIVE_CRITERIA,
  canonicalizeSubstanceKey,
  evaluateNormativeGroupSums,
  evaluateObservations,
  getNormativeCriterion,
  resolveNormativeSubstanceKey,
} from './normativeCatalog.ts';
import type { NormativeJurisdictionId } from './normativeCatalog.ts';
import { optimizeSamplingMeshExact } from './optimalSamplingMesh.ts';
import type {
  CandidateBoreholeSite,
  SamplingMeshOptimizationRequest,
  SpatialGridCell,
  SpatialWellPoint,
} from './optimalSamplingMesh.ts';
import {
  DEFAULT_PUBLIC_ORIGIN,
  generateLlmsTxt,
  serializeWellKnownAgentCardJson,
} from './publicSurfacesSeoRouter.ts';
import { VERTICAL_PRESETS } from './sampleProjects.ts';
import {
  McaOrchestrationError,
  evaluateScenariosTopsis,
  runWeightSensitivityAnalysis,
} from './scenariosMcaOrchestrator.ts';
import type {
  McaCriterionDirection,
  McaCriterionSpec,
  ScenarioAlternativeInput,
} from './scenariosMcaOrchestrator.ts';
import {
  SmtFormalError,
  emitHydraulicNetworkSmtScript,
  emitMassBalanceSmtScript,
  emitNormativeBoundarySmtScript,
  verifyFormalArtifactL2,
} from './smtLibZ3Generator.ts';
import type {
  HydraulicEdgeSpec,
  HydraulicNetworkSmtSpec,
  HydraulicNodeSpec,
  MassBalanceFlow,
  MassBalanceSmtSpec,
  NormativeBoundarySmtSpec,
  NormativeSubstanceReading,
  RationalInput,
  SmtScriptArtifact,
} from './smtLibZ3Generator.ts';
import {
  HydrogeologyInputError,
  solveDarcyFlow,
  solveDomenico3D,
} from './solversHydrogeology.ts';
import type { DarcyFlowInput, Domenico3DInput } from './solversHydrogeology.ts';
import {
  VoxelPlumeError,
  buildVoxelGridCells,
  computeGacCubageAndMass,
  computePlumeSpatialMoments,
} from './voxelPlumeCubage.ts';
import type { VoxelMediumParams } from './voxelPlumeCubage.ts';

// ---------------------------------------------------------------------------
// 1. Protocol Constants, Privilege Scopes & Error Codes
// ---------------------------------------------------------------------------

export const MCP_PROTOCOL_VERSION = '2025-03-26' as const;
export const MCP_SUPPORTED_PROTOCOL_VERSIONS = Object.freeze([
  '2025-06-18',
  '2025-03-26',
] as const);
export type McpSupportedProtocolVersion = (typeof MCP_SUPPORTED_PROTOCOL_VERSIONS)[number];
export const MCP_SERVER_NAME = 'ecbyts-zero-mcp' as const;
export const MCP_SERVER_VERSION = '1.0.0' as const;

export const MCP_PRIVILEGE_SCOPES = [
  'read_only',
  'simulate_pure',
  'mutate_twin',
  'custody_sign',
] as const;

export type McpPrivilegeScope = (typeof MCP_PRIVILEGE_SCOPES)[number];

export const DEFAULT_MCP_CALLER_SCOPES: readonly McpPrivilegeScope[] = Object.freeze([
  'read_only',
]);

export const MCP_JSONRPC_ERROR_CODES = Object.freeze({
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  INSUFFICIENT_SCOPE: -32003,
} as const);

export const MCP_RESOURCE_URIS = Object.freeze({
  LLMS_TXT: 'ecbyts://llms.txt',
  AGENT_CARD: 'ecbyts://agent-card.json',
  VERTICAL_PRESETS: 'ecbyts://vertical-presets',
} as const);

const PRIVILEGE_SCOPE_SET: ReadonlySet<string> = new Set(MCP_PRIVILEGE_SCOPES);

const VALID_VERTICAL_IDS: readonly VerticalDomainId[] = [
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
];

const VALID_VERTICAL_SET: ReadonlySet<string> = new Set(VALID_VERTICAL_IDS);

const VALID_REGULATORY_MATRICES: readonly RegulatoryMatrix[] = [
  'soil_residential',
  'soil_industrial',
  'soil_agricultural',
  'groundwater',
];

const VALID_MATRIX_SET: ReadonlySet<string> = new Set(VALID_REGULATORY_MATRICES);

const VALID_OBSERVATION_DATA_ORIGINS: readonly EntityDataOrigin[] = [
  'field_measured',
  'lab_edd_merkle',
  'synthetic_demo',
  'unverified_legacy',
];
const VALID_OBSERVATION_DATA_ORIGIN_SET: ReadonlySet<string> = new Set(
  VALID_OBSERVATION_DATA_ORIGINS,
);

const VALID_ENTITY_DATA_ORIGINS: readonly EntityDataOrigin[] = [
  'synthetic_demo',
  'blueprint_scaffold',
  'field_measured',
  'lab_edd_merkle',
  'unverified_legacy',
];
const VALID_ENTITY_DATA_ORIGIN_SET: ReadonlySet<string> = new Set(VALID_ENTITY_DATA_ORIGINS);

const VALID_SNAPSHOT_EPISTEMIC_CLASSES: readonly SnapshotEpistemicClass[] = [
  'SANDBOX_DEMO',
  'REAL_PROJECT_DRAFT',
  'CUSTODY_CANDIDATE',
];
const VALID_SNAPSHOT_EPISTEMIC_CLASS_SET: ReadonlySet<string> = new Set(
  VALID_SNAPSHOT_EPISTEMIC_CLASSES,
);

const VALID_LICENSE_PHASES: readonly LicensePhase[] = ['LP', 'LI', 'LO'];
const VALID_LICENSE_PHASE_SET: ReadonlySet<string> = new Set(VALID_LICENSE_PHASES);

const VALID_TOUR_AUDIENCES: ReadonlySet<string> = new Set([
  'engineer',
  'executive',
  'environmental_agency',
  'auditor',
  'ai_agent',
]);

const VALID_TOUR_VERTICALS: ReadonlySet<string> = new Set([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'forestry_biomass',
  'corporate_ai',
  'cross_vertical',
]);

// ---------------------------------------------------------------------------
// 2. Public Contracts & JSON-RPC 2.0 Types
// ---------------------------------------------------------------------------

export interface McpJsonSchemaProperty {
  readonly type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
  readonly description?: string;
  readonly enum?: readonly (string | number)[];
  readonly items?: McpJsonSchemaProperty;
  readonly properties?: Readonly<Record<string, McpJsonSchemaProperty>>;
  readonly required?: readonly string[];
  readonly minimum?: number;
  readonly maximum?: number;
  readonly additionalProperties?: boolean;
}

export interface McpToolInputSchema {
  readonly type: 'object';
  readonly properties: Readonly<Record<string, McpJsonSchemaProperty>>;
  readonly required?: readonly string[];
  readonly additionalProperties?: boolean;
}

export interface McpToolAnnotations {
  readonly title: string;
  readonly readOnlyHint: boolean;
  readonly idempotentHint: boolean;
  readonly destructiveHint: boolean;
  readonly openWorldHint: boolean;
}

export interface McpCallerContext {
  readonly agentId?: string;
  readonly clientName?: string;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly nowIso?: string;
}

export interface McpToolExecutionContext {
  readonly caller: McpCallerContext;
  readonly nowIso: string;
  readonly baseOrigin: string;
  resolveSnapshot(vertical?: string, projectId?: string): TwinProjectSnapshot;
  listSnapshots(): readonly TwinProjectSnapshot[];
  updateSnapshot(updated: TwinProjectSnapshot): void;
  recordIssuedDeclaration(declaration: Iso14021PartitionDeclaration): void;
  getIssuedDeclarations(): readonly Iso14021PartitionDeclaration[];
}

export type EcbytsMcpToolHandler = (
  args: Readonly<Record<string, unknown>>,
  context: McpToolExecutionContext,
) => Promise<unknown> | unknown;

export interface EcbytsMcpToolDefinition {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly privilegeScope: McpPrivilegeScope;
  readonly idempotent: boolean;
  readonly inputSchema: McpToolInputSchema;
  readonly annotations: McpToolAnnotations;
  readonly handler: EcbytsMcpToolHandler;
}

export interface McpListedToolDescriptor {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly privilegeScope: McpPrivilegeScope;
  readonly inputSchema: McpToolInputSchema;
  readonly annotations: McpToolAnnotations;
}

export interface McpResourceDescriptor {
  readonly uri: string;
  readonly name: string;
  readonly description: string;
  readonly mimeType: string;
}

export interface McpResourceContentItem {
  readonly uri: string;
  readonly mimeType: string;
  readonly text: string;
}

export type McpJsonRpcId = string | number | null;

export interface McpJsonRpcRequest {
  readonly jsonrpc: '2.0';
  readonly id?: McpJsonRpcId;
  readonly method: string;
  readonly params?: Readonly<Record<string, unknown>>;
}

export interface McpJsonRpcErrorObject {
  readonly code: number;
  readonly message: string;
  readonly data?: Readonly<Record<string, unknown>>;
}

export interface McpJsonRpcSuccessResponse {
  readonly jsonrpc: '2.0';
  readonly id: McpJsonRpcId;
  readonly result: unknown;
}

export interface McpJsonRpcErrorResponse {
  readonly jsonrpc: '2.0';
  readonly id: McpJsonRpcId;
  readonly error: McpJsonRpcErrorObject;
}

export type McpJsonRpcResponse = McpJsonRpcSuccessResponse | McpJsonRpcErrorResponse;

export interface McpToolCallTextContent {
  readonly type: 'text';
  readonly text: string;
}

export interface McpToolCallResultPayload {
  readonly content: readonly McpToolCallTextContent[];
  readonly structuredContent: unknown;
  readonly isError: false;
}

export interface McpInvocationAuditEntry {
  readonly timestampIso: string;
  readonly agentId: string;
  readonly method: string;
  readonly toolName?: string;
  readonly requiredScope?: McpPrivilegeScope;
  readonly allowed: boolean;
  readonly errorCode?: string;
}

export interface EcbytsMcpServerOptions {
  readonly baseOrigin?: string;
  readonly initialSnapshots?: Readonly<Record<string, TwinProjectSnapshot>>;
  readonly defaultGrantedScopes?: readonly McpPrivilegeScope[];
  readonly clock?: () => string;
}

export interface EcbytsMcpServerInstance {
  readonly protocolVersion: typeof MCP_PROTOCOL_VERSION;
  readonly supportedProtocolVersions: typeof MCP_SUPPORTED_PROTOCOL_VERSIONS;
  readonly serverInfo: {
    readonly name: typeof MCP_SERVER_NAME;
    readonly version: typeof MCP_SERVER_VERSION;
  };
  readonly tools: readonly EcbytsMcpToolDefinition[];
  readonly resources: readonly McpResourceDescriptor[];
  handleRequest(
    request: unknown,
    callerContext?: McpCallerContext,
  ): Promise<McpJsonRpcResponse>;
  getTwinSnapshot(projectOrVerticalId: string): TwinProjectSnapshot | undefined;
  listTwinProjectIds(): readonly string[];
  getIssuedDeclarations(): readonly Iso14021PartitionDeclaration[];
  getAuditLog(): readonly McpInvocationAuditEntry[];
}

export class McpToolParamsError extends Error {
  readonly code: string;
  readonly parameter?: string;

  constructor(message: string, parameter?: string, code = 'INVALID_MCP_PARAMS') {
    super(message);
    this.name = 'McpToolParamsError';
    this.code = code;
    if (parameter !== undefined) {
      this.parameter = parameter;
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Pure Helpers (Validation, Cloning, Base64, BigInt-Safe Serialization)
// ---------------------------------------------------------------------------

function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readOptionalString(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): string | undefined {
  const val = obj[field];
  if (val === undefined || val === null) {
    return undefined;
  }
  if (typeof val !== 'string') {
    throw new McpToolParamsError(`Field "${field}" must be a string.`, field);
  }
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readRequiredString(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): string {
  const val = obj[field];
  if (typeof val !== 'string' || val.trim().length === 0) {
    throw new McpToolParamsError(`Field "${field}" must be a non-empty string.`, field);
  }
  return val.trim();
}

function readRequiredFiniteNumber(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): number {
  const val = obj[field];
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new McpToolParamsError(`Field "${field}" must be a finite number.`, field);
  }
  return val;
}

function readOptionalFiniteNumber(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): number | undefined {
  const val = obj[field];
  if (val === undefined || val === null) {
    return undefined;
  }
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new McpToolParamsError(`Field "${field}" must be a finite number.`, field);
  }
  return val;
}

function readOptionalBoolean(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): boolean | undefined {
  const val = obj[field];
  if (val === undefined || val === null) {
    return undefined;
  }
  if (typeof val !== 'boolean') {
    throw new McpToolParamsError(`Field "${field}" must be a boolean.`, field);
  }
  return val;
}

function readRequiredArray(
  obj: Readonly<Record<string, unknown>>,
  field: string,
): readonly unknown[] {
  const val = obj[field];
  if (!Array.isArray(val)) {
    throw new McpToolParamsError(`Field "${field}" must be an array.`, field);
  }
  return val;
}

function readBigIntValue(value: unknown, field: string): bigint {
  if (typeof value === 'bigint') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new McpToolParamsError(`Field "${field}" must be a safe integer or integer string.`, field);
    }
    return BigInt(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) {
      throw new McpToolParamsError(`Field "${field}" must be a base-10 integer string.`, field);
    }
    return BigInt(trimmed);
  }
  throw new McpToolParamsError(`Field "${field}" must be a bigint, safe integer, or integer string.`, field);
}

function readRationalInput(value: unknown, field: string): RationalInput {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new McpToolParamsError(`Field "${field}" must be a finite rational number.`, field);
    }
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  if (isPlainRecord(value) && value['num'] !== undefined && value['den'] !== undefined) {
    return {
      num: readBigIntValue(value['num'], `${field}.num`),
      den: readBigIntValue(value['den'], `${field}.den`),
    };
  }
  throw new McpToolParamsError(
    `Field "${field}" must be a finite number, rational string, or { num, den } object.`,
    field,
  );
}

function toJsonSafeValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'bigint') {
    return value.toString(10);
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : null;
  }
  if (typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Uint8Array) {
    return Array.from(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => toJsonSafeValue(item));
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      const entry = record[key];
      if (entry !== undefined) {
        out[key] = toJsonSafeValue(entry);
      }
    }
    return out;
  }
  return String(value);
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
  BASE64_LOOKUP[BASE64_ALPHABET.charCodeAt(i)] = i;
}

function decodeBase64ToBytes(encoded: string, field: string): Uint8Array {
  const cleaned = encoded.replace(/\s+/g, '');
  if (cleaned.length === 0) {
    return new Uint8Array(0);
  }
  if (cleaned.length % 4 !== 0) {
    throw new McpToolParamsError(`Field "${field}" is not valid base64 length.`, field);
  }
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  const outLength = (cleaned.length / 4) * 3 - padding;
  const output = new Uint8Array(outLength);
  let outIdx = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = cleaned.charCodeAt(i);
    const c1 = cleaned.charCodeAt(i + 1);
    const c2 = cleaned.charCodeAt(i + 2);
    const c3 = cleaned.charCodeAt(i + 3);

    const v0 = c0 < 128 ? (BASE64_LOOKUP[c0] ?? -1) : -1;
    const v1 = c1 < 128 ? (BASE64_LOOKUP[c1] ?? -1) : -1;
    const isPad2 = c2 === 61;
    const isPad3 = c3 === 61;
    const v2 = isPad2 ? 0 : c2 < 128 ? (BASE64_LOOKUP[c2] ?? -1) : -1;
    const v3 = isPad3 ? 0 : c3 < 128 ? (BASE64_LOOKUP[c3] ?? -1) : -1;

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0 || (isPad2 && !isPad3)) {
      throw new McpToolParamsError(`Field "${field}" contains invalid base64 characters.`, field);
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (outIdx < outLength) {
      output[outIdx] = (triple >> 16) & 0xff;
      outIdx += 1;
    }
    if (!isPad2 && outIdx < outLength) {
      output[outIdx] = (triple >> 8) & 0xff;
      outIdx += 1;
    }
    if (!isPad3 && outIdx < outLength) {
      output[outIdx] = triple & 0xff;
      outIdx += 1;
    }
  }

  return output;
}

function parseByteArrayInput(raw: unknown, field: string): Uint8Array {
  if (raw instanceof Uint8Array) {
    return new Uint8Array(raw);
  }
  if (!Array.isArray(raw)) {
    throw new McpToolParamsError(`Field "${field}" must be an array of byte integers (0..255).`, field);
  }
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    const val = raw[i];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0 || val > 255) {
      throw new McpToolParamsError(
        `Byte at ${field}[${i}] must be an integer between 0 and 255.`,
        field,
      );
    }
    bytes[i] = val;
  }
  return bytes;
}

function cloneSnapshot(snapshot: TwinProjectSnapshot): TwinProjectSnapshot {
  const elements: TwinElement[] = snapshot.elements.map((el) => ({
    ...el,
    position: { x: el.position.x, y: el.position.y, z: el.position.z },
    dimensions: {
      width: el.dimensions.width,
      depth: el.dimensions.depth,
      height: el.dimensions.height,
    },
    attributes: { ...el.attributes },
  }));

  const observations: AnalyticalObservation[] = snapshot.observations.map((obs) => ({
    ...obs,
  }));

  const conditions: LicenseConditionItem[] = snapshot.conditions.map((cond) => ({
    ...cond,
  }));

  const ghgInputs: GhgActivityInput[] = snapshot.ghgInputs.map((item) => ({
    ...item,
  }));

  const lcaInputs: LcaStageInput[] = snapshot.lcaInputs.map((stage) => ({
    ...stage,
  }));

  return {
    ...snapshot,
    elements,
    observations,
    conditions,
    ghgInputs,
    lcaInputs,
    ...(snapshot.activeCartridges !== undefined
      ? { activeCartridges: snapshot.activeCartridges.map((c) => ({ ...c })) }
      : {}),
    ...(snapshot.geodeticOrigin !== undefined
      ? { geodeticOrigin: { ...snapshot.geodeticOrigin } }
      : {}),
  };
}

function parseRegulatoryMatrix(raw: unknown, field: string): RegulatoryMatrix {
  if (typeof raw !== 'string' || !VALID_MATRIX_SET.has(raw)) {
    throw new McpToolParamsError(
      `Field "${field}" must be one of: ${VALID_REGULATORY_MATRICES.join(', ')}.`,
      field,
    );
  }
  return raw as RegulatoryMatrix;
}

function parseObservationUnit(raw: unknown, field: string): 'ug/L' | 'mg/kg' {
  if (raw !== 'ug/L' && raw !== 'mg/kg') {
    throw new McpToolParamsError(`Field "${field}" must be "ug/L" or "mg/kg".`, field);
  }
  return raw;
}

function parseOptionalDataOrigin(
  raw: unknown,
  field: string,
  allowedSet: ReadonlySet<string> = VALID_ENTITY_DATA_ORIGIN_SET,
  allowedList: readonly EntityDataOrigin[] = VALID_ENTITY_DATA_ORIGINS,
): EntityDataOrigin | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== 'string' || !allowedSet.has(raw)) {
    throw new McpToolParamsError(
      `Field "${field}" must be one of: ${allowedList.join(', ')}.`,
      field,
    );
  }
  return raw as EntityDataOrigin;
}

function parseOptionalEpistemicClass(
  raw: unknown,
  field: string,
): SnapshotEpistemicClass | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== 'string' || !VALID_SNAPSHOT_EPISTEMIC_CLASS_SET.has(raw)) {
    throw new McpToolParamsError(
      `Field "${field}" must be one of: ${VALID_SNAPSHOT_EPISTEMIC_CLASSES.join(', ')}.`,
      field,
    );
  }
  return raw as SnapshotEpistemicClass;
}

function parseObservationsArray(
  rawList: readonly unknown[],
  field: string,
  defaultTimestampIso: string,
): readonly AnalyticalObservation[] {
  return rawList.map((entry, idx): AnalyticalObservation => {
    if (!isPlainRecord(entry)) {
      throw new McpToolParamsError(`${field}[${idx}] must be an object.`, field);
    }
    const matrix = parseRegulatoryMatrix(entry['matrix'], `${field}[${idx}].matrix`);
    const unitRaw = entry['unit'];
    const unit: 'ug/L' | 'mg/kg' =
      unitRaw === undefined
        ? matrix === 'groundwater'
          ? 'ug/L'
          : 'mg/kg'
        : parseObservationUnit(unitRaw, `${field}[${idx}].unit`);
    const concentration = readRequiredFiniteNumber(entry, 'concentration');
    if (concentration < 0) {
      throw new McpToolParamsError(
        `Field "${field}[${idx}].concentration" must be >= 0 (received ${concentration}).`,
        `${field}[${idx}].concentration`,
        'INVALID_CONCENTRATION',
      );
    }
    const belowDetectionLimit = readOptionalBoolean(entry, 'belowDetectionLimit');
    if (belowDetectionLimit === true && concentration <= 0) {
      throw new McpToolParamsError(
        `Field "${field}[${idx}].concentration" must be > 0 for censored (<LD/<LQ) observations.`,
        `${field}[${idx}].concentration`,
        'INVALID_CONCENTRATION',
      );
    }
    const dataOrigin = parseOptionalDataOrigin(entry['dataOrigin'], `${field}[${idx}].dataOrigin`);

    return {
      id: readOptionalString(entry, 'id') ?? `obs-input-${idx + 1}`,
      elementId: readOptionalString(entry, 'elementId') ?? `el-input-${idx + 1}`,
      campaignCode: readOptionalString(entry, 'campaignCode') ?? 'MCP-SIM',
      sampledAtIso: readOptionalString(entry, 'sampledAtIso') ?? defaultTimestampIso,
      substanceKey: readRequiredString(entry, 'substanceKey'),
      matrix,
      concentration,
      unit,
      ...(belowDetectionLimit !== undefined ? { belowDetectionLimit } : {}),
      ...(dataOrigin !== undefined ? { dataOrigin } : {}),
    };
  });
}

function parseGutRating(raw: unknown, field: string): 1 | 2 | 3 | 4 | 5 {
  if (
    typeof raw !== 'number' ||
    !Number.isInteger(raw) ||
    raw < 1 ||
    raw > 5
  ) {
    throw new McpToolParamsError(`Field "${field}" must be an integer between 1 and 5.`, field);
  }
  return raw as 1 | 2 | 3 | 4 | 5;
}

function parseConditionsArray(
  rawList: readonly unknown[],
  field: string,
): readonly LicenseConditionItem[] {
  return rawList.map((entry, idx): LicenseConditionItem => {
    if (!isPlainRecord(entry)) {
      throw new McpToolParamsError(`${field}[${idx}] must be an object.`, field);
    }
    const phaseRaw = readRequiredString(entry, 'phase');
    if (!VALID_LICENSE_PHASE_SET.has(phaseRaw)) {
      throw new McpToolParamsError(
        `${field}[${idx}].phase must be one of: ${VALID_LICENSE_PHASES.join(', ')}.`,
        field,
      );
    }
    const evidenceHash = readOptionalString(entry, 'evidenceHash');
    const dataOrigin = parseOptionalDataOrigin(entry['dataOrigin'], `${field}[${idx}].dataOrigin`);
    return {
      id: readRequiredString(entry, 'id'),
      code: readRequiredString(entry, 'code'),
      phase: phaseRaw as LicensePhase,
      description: readRequiredString(entry, 'description'),
      dueAtIso: readRequiredString(entry, 'dueAtIso'),
      completedRatio: readRequiredFiniteNumber(entry, 'completedRatio'),
      ...(evidenceHash !== undefined ? { evidenceHash } : {}),
      gravity: parseGutRating(entry['gravity'], `${field}[${idx}].gravity`),
      urgency: parseGutRating(entry['urgency'], `${field}[${idx}].urgency`),
      tendency: parseGutRating(entry['tendency'], `${field}[${idx}].tendency`),
      ...(dataOrigin !== undefined ? { dataOrigin } : {}),
    };
  });
}

function parseGhgInputsArray(
  rawList: readonly unknown[],
  field: string,
): readonly GhgActivityInput[] {
  return rawList.map((entry, idx): GhgActivityInput => {
    if (!isPlainRecord(entry)) {
      throw new McpToolParamsError(`${field}[${idx}] must be an object.`, field);
    }
    const scopeRaw = entry['scope'];
    if (scopeRaw !== 1 && scopeRaw !== 2 && scopeRaw !== 3) {
      throw new McpToolParamsError(`${field}[${idx}].scope must be 1, 2, or 3.`, field);
    }
    const scope2MethodRaw = entry['scope2Method'];
    let scope2Method: 'location_based' | 'market_based' | undefined;
    if (scope2MethodRaw !== undefined) {
      if (scope2MethodRaw !== 'location_based' && scope2MethodRaw !== 'market_based') {
        throw new McpToolParamsError(
          `${field}[${idx}].scope2Method must be "location_based" or "market_based".`,
          field,
        );
      }
      scope2Method = scope2MethodRaw;
    }
    const biogenicRaw = entry['biogenicKgCo2PerUnit'];
    let biogenicKgCo2PerUnit: number | undefined;
    if (biogenicRaw !== undefined) {
      if (typeof biogenicRaw !== 'number' || !Number.isFinite(biogenicRaw) || biogenicRaw < 0) {
        throw new McpToolParamsError(
          `${field}[${idx}].biogenicKgCo2PerUnit must be a finite number >= 0.`,
          field,
        );
      }
      biogenicKgCo2PerUnit = biogenicRaw;
    }
    const dataOrigin = parseOptionalDataOrigin(entry['dataOrigin'], `${field}[${idx}].dataOrigin`);
    return {
      id: readOptionalString(entry, 'id') ?? `ghg-input-${idx + 1}`,
      scope: scopeRaw,
      category: readRequiredString(entry, 'category'),
      quantity: readRequiredFiniteNumber(entry, 'quantity'),
      unit: readRequiredString(entry, 'unit'),
      emissionFactorKgCo2ePerUnit: readRequiredFiniteNumber(entry, 'emissionFactorKgCo2ePerUnit'),
      ...(scope2Method !== undefined ? { scope2Method } : {}),
      ...(biogenicKgCo2PerUnit !== undefined ? { biogenicKgCo2PerUnit } : {}),
      ...(dataOrigin !== undefined ? { dataOrigin } : {}),
    };
  });
}

function parseLcaStagesArray(
  rawList: readonly unknown[],
  field: string,
): readonly LcaStageInput[] {
  return rawList.map((entry, idx): LcaStageInput => {
    if (!isPlainRecord(entry)) {
      throw new McpToolParamsError(`${field}[${idx}] must be an object.`, field);
    }
    const dataOrigin = parseOptionalDataOrigin(entry['dataOrigin'], `${field}[${idx}].dataOrigin`);
    return {
      stageName: readRequiredString(entry, 'stageName'),
      massKg: readRequiredFiniteNumber(entry, 'massKg'),
      gwpKgCo2ePerKg: readRequiredFiniteNumber(entry, 'gwpKgCo2ePerKg'),
      waterLitersPerKg: readRequiredFiniteNumber(entry, 'waterLitersPerKg'),
      energyMjPerKg: readRequiredFiniteNumber(entry, 'energyMjPerKg'),
      ...(dataOrigin !== undefined ? { dataOrigin } : {}),
    };
  });
}

function resolveSnapshotFromArgs(
  args: Readonly<Record<string, unknown>>,
  context: McpToolExecutionContext,
): TwinProjectSnapshot {
  const rawSnapshot = args['snapshot'];
  if (rawSnapshot !== undefined) {
    if (!isPlainRecord(rawSnapshot)) {
      throw new McpToolParamsError('Field "snapshot" must be a TwinProjectSnapshot object.', 'snapshot');
    }
    const verticalRaw = readRequiredString(rawSnapshot, 'vertical');
    if (!VALID_VERTICAL_SET.has(verticalRaw)) {
      throw new McpToolParamsError(
        `Unknown snapshot.vertical "${verticalRaw}".`,
        'snapshot.vertical',
      );
    }
    const rawElements = readRequiredArray(rawSnapshot, 'elements');
    const elements: TwinElement[] = rawElements.map((el, idx): TwinElement => {
      if (!isPlainRecord(el)) {
        throw new McpToolParamsError(`snapshot.elements[${idx}] must be an object.`, 'snapshot');
      }
      const posRaw = el['position'];
      const dimRaw = el['dimensions'];
      if (!isPlainRecord(posRaw) || !isPlainRecord(dimRaw)) {
        throw new McpToolParamsError(
          `snapshot.elements[${idx}] requires position and dimensions objects.`,
          'snapshot',
        );
      }
      const attrsRaw = el['attributes'];
      const attrs: Record<string, string | number | boolean> = {};
      if (isPlainRecord(attrsRaw)) {
        for (const k of Object.keys(attrsRaw)) {
          const v = attrsRaw[k];
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            attrs[k] = v;
          }
        }
      }
      const dataOrigin = parseOptionalDataOrigin(
        el['dataOrigin'],
        `snapshot.elements[${idx}].dataOrigin`,
      );
      return {
        id: readRequiredString(el, 'id'),
        partitionId: readRequiredString(el, 'partitionId'),
        family: readRequiredString(el, 'family') as TwinElement['family'],
        label: readRequiredString(el, 'label'),
        position: {
          x: readRequiredFiniteNumber(posRaw, 'x'),
          y: readRequiredFiniteNumber(posRaw, 'y'),
          z: readRequiredFiniteNumber(posRaw, 'z'),
        },
        dimensions: {
          width: readRequiredFiniteNumber(dimRaw, 'width'),
          depth: readRequiredFiniteNumber(dimRaw, 'depth'),
          height: readRequiredFiniteNumber(dimRaw, 'height'),
        },
        attributes: attrs,
        ...(dataOrigin !== undefined ? { dataOrigin } : {}),
      };
    });

    const observations = parseObservationsArray(
      readRequiredArray(rawSnapshot, 'observations'),
      'snapshot.observations',
      context.nowIso,
    );
    const conditions = Array.isArray(rawSnapshot['conditions'])
      ? parseConditionsArray(rawSnapshot['conditions'], 'snapshot.conditions')
      : [];
    const ghgInputs = Array.isArray(rawSnapshot['ghgInputs'])
      ? parseGhgInputsArray(rawSnapshot['ghgInputs'], 'snapshot.ghgInputs')
      : [];
    const lcaInputs = Array.isArray(rawSnapshot['lcaInputs'])
      ? parseLcaStagesArray(rawSnapshot['lcaInputs'], 'snapshot.lcaInputs')
      : [];
    const epistemicClass = parseOptionalEpistemicClass(
      rawSnapshot['epistemicClass'],
      'snapshot.epistemicClass',
    );

    return {
      projectId: readRequiredString(rawSnapshot, 'projectId'),
      title: readRequiredString(rawSnapshot, 'title'),
      vertical: verticalRaw as VerticalDomainId,
      crsEpsg: readRequiredFiniteNumber(rawSnapshot, 'crsEpsg'),
      updatedAtIso: readOptionalString(rawSnapshot, 'updatedAtIso') ?? context.nowIso,
      ...(epistemicClass !== undefined ? { epistemicClass } : {}),
      elements,
      observations,
      conditions,
      ghgInputs,
      lcaInputs,
    };
  }

  const vertical = readOptionalString(args, 'vertical');
  const projectId = readOptionalString(args, 'projectId');
  return context.resolveSnapshot(vertical, projectId);
}

function makeAnnotations(
  title: string,
  privilegeScope: McpPrivilegeScope,
  idempotent: boolean,
): McpToolAnnotations {
  return Object.freeze({
    title,
    readOnlyHint: privilegeScope === 'read_only' || privilegeScope === 'simulate_pure',
    idempotentHint: idempotent,
    destructiveHint: false,
    openWorldHint: false,
  });
}

function summarizeSnapshotPreset(snapshot: TwinProjectSnapshot): Readonly<Record<string, unknown>> {
  return {
    vertical: snapshot.vertical,
    projectId: snapshot.projectId,
    title: snapshot.title,
    crsEpsg: snapshot.crsEpsg,
    updatedAtIso: snapshot.updatedAtIso,
    elementCount: snapshot.elements.length,
    observationCount: snapshot.observations.length,
    conditionCount: snapshot.conditions.length,
    ghgInputCount: snapshot.ghgInputs.length,
    lcaInputCount: snapshot.lcaInputs.length,
  };
}

function readBoundedInteger(
  obj: Readonly<Record<string, unknown>>,
  field: string,
  min: number,
  max: number,
  defaultValue: number,
): number {
  const raw = obj[field];
  if (raw === undefined || raw === null) {
    return defaultValue;
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < min || raw > max) {
    throw new McpToolParamsError(
      `Field "${field}" must be an integer between ${min} and ${max}.`,
      field,
    );
  }
  return raw;
}

function extractUniqueCampaignCodes(snapshot: TwinProjectSnapshot): readonly string[] {
  const codes = new Set<string>();
  for (const obs of snapshot.observations) {
    const code = obs.campaignCode.trim();
    if (code.length > 0) {
      codes.add(code);
    }
  }
  return Array.from(codes).sort();
}

function resolveModelSnapshotById(
  args: Readonly<Record<string, unknown>>,
  context: McpToolExecutionContext,
): TwinProjectSnapshot {
  const modelId = readOptionalString(args, 'modelId') ?? readOptionalString(args, 'projectId');
  if (modelId === undefined) {
    throw new McpToolParamsError(
      'Provide a non-empty "modelId" (or alias "projectId") to identify an accessible digital twin model.',
      'modelId',
      'MISSING_REQUIRED_ARGUMENT',
    );
  }
  const match = context.listSnapshots().find((snap) => snap.projectId === modelId);
  if (match === undefined) {
    throw new McpToolParamsError(
      `UNKNOWN_PROJECT_ID: Digital twin model "${modelId}" is not accessible in the caller tenant workspace.`,
      'modelId',
      'UNKNOWN_PROJECT_ID',
    );
  }
  return match;
}

function matchesSubstanceQuery(observationKey: string, query: string): boolean {
  const obsTrim = observationKey.trim().toLowerCase();
  const queryTrim = query.trim().toLowerCase();
  if (obsTrim === queryTrim) {
    return true;
  }
  const resolvedObs = resolveNormativeSubstanceKey(observationKey);
  const resolvedQuery = resolveNormativeSubstanceKey(query);
  if (resolvedObs !== null && resolvedQuery !== null && resolvedObs === resolvedQuery) {
    return true;
  }
  return canonicalizeSubstanceKey(observationKey) === canonicalizeSubstanceKey(query);
}

interface LocatedCohortSample {
  readonly observationId: string;
  readonly elementId: string;
  readonly label: string;
  readonly point: SpatialPoint3D;
  readonly value: number;
  readonly rawConcentration: number;
  readonly rawUnit: string;
  readonly belowDetectionLimit: boolean;
  readonly sampledAtIso: string;
}

interface HomogeneousLocatedCohort {
  readonly canonicalSubstanceKey: string;
  readonly resolvedMatrix: RegulatoryMatrix | null;
  readonly resolvedCampaignCode: string | null;
  readonly canonicalUnit: 'ug/L' | 'mg/kg' | null;
  readonly samples: readonly LocatedCohortSample[];
  readonly censoredSampleCount: number;
  readonly skippedUnitErrorCount: number;
}

function collectHomogeneousLocatedCohort(
  snapshot: TwinProjectSnapshot,
  rawSubstanceKey: string,
  requestedMatrix?: RegulatoryMatrix,
  requestedCampaignCode?: string,
): HomogeneousLocatedCohort {
  const canonicalSubstanceKey =
    resolveNormativeSubstanceKey(rawSubstanceKey) ?? canonicalizeSubstanceKey(rawSubstanceKey);
  const elementById = new Map<string, TwinElement>();
  for (const el of snapshot.elements) {
    elementById.set(el.id, el);
  }

  const locatedMatches: Array<{ readonly obs: AnalyticalObservation; readonly el: TwinElement }> = [];
  for (const obs of snapshot.observations) {
    if (!matchesSubstanceQuery(obs.substanceKey, rawSubstanceKey)) {
      continue;
    }
    if (!Number.isFinite(obs.concentration) || obs.concentration < 0) {
      continue;
    }
    if (requestedMatrix !== undefined && obs.matrix !== requestedMatrix) {
      continue;
    }
    if (requestedCampaignCode !== undefined && obs.campaignCode !== requestedCampaignCode) {
      continue;
    }
    const el = elementById.get(obs.elementId);
    if (
      el === undefined ||
      !Number.isFinite(el.position.x) ||
      !Number.isFinite(el.position.y) ||
      !Number.isFinite(el.position.z)
    ) {
      continue;
    }
    locatedMatches.push({ obs, el });
  }

  if (locatedMatches.length === 0) {
    return {
      canonicalSubstanceKey,
      resolvedMatrix: requestedMatrix ?? null,
      resolvedCampaignCode: requestedCampaignCode ?? null,
      canonicalUnit:
        requestedMatrix === undefined
          ? null
          : requestedMatrix === 'groundwater'
            ? 'ug/L'
            : 'mg/kg',
      samples: [],
      censoredSampleCount: 0,
      skippedUnitErrorCount: 0,
    };
  }

  // Enforce strict matrix homogeneity (never mix groundwater ug/L with soil mg/kg)
  let resolvedMatrix: RegulatoryMatrix;
  if (requestedMatrix !== undefined) {
    resolvedMatrix = requestedMatrix;
  } else {
    const matrixCounts = new Map<RegulatoryMatrix, number>();
    for (const item of locatedMatches) {
      matrixCounts.set(item.obs.matrix, (matrixCounts.get(item.obs.matrix) ?? 0) + 1);
    }
    const sortedMatrices = Array.from(matrixCounts.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      if (a[0] === 'groundwater') return -1;
      if (b[0] === 'groundwater') return 1;
      return a[0].localeCompare(b[0]);
    });
    resolvedMatrix = sortedMatrices[0]![0];
  }

  const matrixScoped = locatedMatches.filter((item) => item.obs.matrix === resolvedMatrix);

  // Enforce strict temporal campaign homogeneity (never mix different monitoring campaigns)
  let resolvedCampaignCode: string;
  if (requestedCampaignCode !== undefined) {
    resolvedCampaignCode = requestedCampaignCode;
  } else {
    const campaignLatestTs = new Map<string, string>();
    for (const item of matrixScoped) {
      const code = item.obs.campaignCode;
      const prev = campaignLatestTs.get(code);
      if (prev === undefined || item.obs.sampledAtIso > prev) {
        campaignLatestTs.set(code, item.obs.sampledAtIso);
      }
    }
    const sortedCampaigns = Array.from(campaignLatestTs.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1].localeCompare(a[1]);
      return b[0].localeCompare(a[0]);
    });
    resolvedCampaignCode = sortedCampaigns[0]![0];
  }

  const campaignScoped = matrixScoped.filter(
    (item) => item.obs.campaignCode === resolvedCampaignCode,
  );
  const canonicalUnit: 'ug/L' | 'mg/kg' = resolvedMatrix === 'groundwater' ? 'ug/L' : 'mg/kg';

  const samples: LocatedCohortSample[] = [];
  let censoredSampleCount = 0;
  let skippedUnitErrorCount = 0;

  for (const { obs, el } of campaignScoped) {
    const conv = convertConcentrationUnitSafe(obs.concentration, obs.unit, canonicalUnit);
    if (!conv.ok) {
      skippedUnitErrorCount += 1;
      continue;
    }
    const isBdl = obs.belowDetectionLimit === true;
    if (isBdl) {
      censoredSampleCount += 1;
    }
    samples.push({
      observationId: obs.id,
      elementId: el.id,
      label: el.label,
      point: { x: el.position.x, y: el.position.y, z: el.position.z },
      value: conv.value,
      rawConcentration: obs.concentration,
      rawUnit: obs.unit,
      belowDetectionLimit: isBdl,
      sampledAtIso: obs.sampledAtIso,
    });
  }

  return {
    canonicalSubstanceKey,
    resolvedMatrix,
    resolvedCampaignCode,
    canonicalUnit,
    samples,
    censoredSampleCount,
    skippedUnitErrorCount,
  };
}

const VALID_HYBRID_ROUTING_CATEGORIES = [
  'hydrogeology',
  'hydrology',
  'geotech_air_noise_thermal',
  'geostatistics_cubage',
  'risk_ohs_reactive',
  'inventory_lca',
  'regulatory_compliance',
  'custody_formal_verification',
] as const;

type HybridRoutingDomainCategory = (typeof VALID_HYBRID_ROUTING_CATEGORIES)[number];

interface HybridSolverRouteRule {
  readonly domainCategory: HybridRoutingDomainCategory;
  readonly keywords: readonly string[];
  readonly mcpTools: readonly string[];
  readonly solverModules: readonly string[];
  readonly primaryExportNames: readonly string[];
}

const HYBRID_SOLVER_ROUTING_TABLE: readonly HybridSolverRouteRule[] = Object.freeze([
  Object.freeze({
    domainCategory: 'hydrogeology',
    keywords: [
      'darcy',
      'domenico',
      'theis',
      'thiem',
      'ogata',
      'aquifer',
      'aquifero',
      'hidrogeolog',
      'groundwater flow',
      'fluxo subterr',
      'napl',
      'lnapl',
      'dnapl',
      'vapor intrusion',
      'intrusao de vapor',
      'johnson',
      'ettinger',
    ],
    mcpTools: [
      'ecbyts_run_darcy_flow_solver',
      'ecbyts_run_domenico_plume_solver',
      'ecbyts_query_spatial_point',
    ],
    solverModules: ['src/domain/solversHydrogeology.ts'],
    primaryExportNames: [
      'solveDarcyFlow',
      'solveTheisDrawdown',
      'solveThiemSteadyState',
      'solveOgataBanks1D',
      'solveDomenico3D',
      'solveJohnsonEttingerVapor',
    ],
  }),
  Object.freeze({
    domainCategory: 'geostatistics_cubage',
    keywords: [
      'krig',
      'variogram',
      'voxel',
      'cubag',
      'plume volume',
      'volume de pluma',
      'massa dissolvida',
      'idw',
      'interpol',
      'sombra logica',
      'logical shadow',
      'malha amostral',
      'sampling mesh',
      'borehole',
      'poco de monitoramento',
    ],
    mcpTools: [
      'ecbyts_compute_plume_volume',
      'ecbyts_query_spatial_point',
      'ecbyts_audit_logical_shadow_zone',
      'ecbyts_optimize_sampling_mesh',
    ],
    solverModules: [
      'src/domain/geostatisticsKriging3D.ts',
      'src/domain/voxelPlumeCubage.ts',
      'src/domain/logicalShadowZoneAuditor.ts',
      'src/domain/optimalSamplingMesh.ts',
    ],
    primaryExportNames: [
      'solveOrdinaryKriging3D',
      'computeGacCubageAndMass',
      'auditLogicalShadowZone',
      'optimizeSamplingMeshExact',
    ],
  }),
  Object.freeze({
    domainCategory: 'hydrology',
    keywords: [
      'scs',
      'curve number',
      'green-ampt',
      'green ampt',
      'manning',
      'streeter',
      'phelps',
      'usle',
      'erosao',
      'bacia',
      'watershed',
      'wetland',
      'aterro',
      'lixiviado',
      'biogas',
      'escoamento superficial',
      'hidrolog',
    ],
    mcpTools: ['ecbyts_compute_ecbt_and_eis_scores', 'ecbyts_evaluate_physical_invariants_l1'],
    solverModules: ['src/domain/solversHydrologyWatershed.ts'],
    primaryExportNames: [
      'solveScsCurveNumber',
      'solveGreenAmptInfiltration',
      'solveManningChannel',
      'solveStreeterPhelpsDoSag',
      'solveUsleSoilLoss',
      'delineateD8Watershed',
    ],
  }),
  Object.freeze({
    domainCategory: 'geotech_air_noise_thermal',
    keywords: [
      'talude',
      'slope',
      'bishop',
      'barrag',
      'geotec',
      'gauss',
      'dispersao atmosfer',
      'emissao atmosfer',
      'ruido',
      'noise',
      'acustic',
      'iso 9613',
      'ppv',
      'desmonte',
      'vibracao',
      'pluma termica',
      'thermal plume',
    ],
    mcpTools: ['ecbyts_compute_ecbt_and_eis_scores', 'ecbyts_evaluate_physical_invariants_l1'],
    solverModules: ['src/domain/solversGeotechAirNoiseThermal.ts'],
    primaryExportNames: [
      'solveInfiniteSlopeStability',
      'solveBishopSimplifiedSlices',
      'solveGaussianPlumeDispersion',
      'solvePointSourceNoisePropagation',
      'solveBlastVibrationPpv',
      'solveThermalPlumeBalance',
    ],
  }),
  Object.freeze({
    domainCategory: 'risk_ohs_reactive',
    keywords: [
      'rbca',
      'tier 2',
      'risco a saude',
      'human health risk',
      'ilcr',
      'hazard index',
      'cma',
      'sstl',
      'bateman',
      'decaimento',
      'decay chain',
      'nr-15',
      'nr15',
      'ibutg',
      'wbgt',
      'dosimetr',
      'ocupacional',
      'ohs',
      'sso',
    ],
    mcpTools: [
      'check_exceedances',
      'ecbyts_evaluate_conama_cetesb',
      'ecbyts_rank_remediation_scenarios_topsis',
    ],
    solverModules: [
      'src/domain/humanHealthRiskTier2.ts',
      'src/domain/occupationalSafetyOhs.ts',
      'src/domain/reactionChainAndWorkerProtocol.ts',
    ],
    primaryExportNames: [
      'evaluateSiteHumanHealthRisk',
      'evaluateNoiseDosimetry',
      'evaluateHeatStressIbutg',
      'solveSequentialFirstOrderDecayChain',
    ],
  }),
  Object.freeze({
    domainCategory: 'inventory_lca',
    keywords: [
      'gee',
      'ghg',
      '14064',
      'co2',
      'carbono',
      'carbon',
      'escopo',
      'scope 1',
      'scope 2',
      'scope 3',
      'acv',
      'lca',
      '14040',
      '14044',
      'ciclo de vida',
      'life cycle',
      'hotspot',
    ],
    mcpTools: [
      'ecbyts_compute_ghg_inventory',
      'ecbyts_compute_lca_screening',
      'ecbyts_compute_ecbt_and_eis_scores',
    ],
    solverModules: [
      'src/domain/environmentalCalc.ts',
      'src/domain/ghgInventoryIso14064.ts',
      'src/domain/lcaIso14040Engine.ts',
    ],
    primaryExportNames: ['computeGhgInventory', 'computeLcaScreening'],
  }),
  Object.freeze({
    domainCategory: 'custody_formal_verification',
    keywords: [
      'custod',
      'selo',
      'seal',
      '14021',
      'ecbt v2',
      'sha-256',
      'sha256',
      'sha3',
      'jcs',
      'merkle',
      'lean 4',
      'lean4',
      'z3',
      'smt',
      'prova formal',
      'formal proof',
      'invariante',
      'manifest',
    ],
    mcpTools: [
      'ecbyts_verify_seal_custody',
      'ecbyts_build_reproducible_manifest',
      'ecbyts_build_custody_envelope_v2',
      'ecbyts_evaluate_physical_invariants_l1',
      'ecbyts_verify_smt_rational_l2',
      'ecbyts_emit_lean4_normative_bundle',
    ],
    solverModules: [
      'src/domain/custodyV2.ts',
      'src/domain/smtLibZ3Generator.ts',
      'src/domain/lean4NormativeSpec.ts',
      'src/domain/iso14021DeclarationEngine.ts',
    ],
    primaryExportNames: [
      'evaluatePhysicalInvariantsL1',
      'buildMultiDigestEnvelopeV2',
      'verifyFormalArtifactL2',
      'buildLean4ProofBundle',
    ],
  }),
  Object.freeze({
    domainCategory: 'regulatory_compliance',
    keywords: [
      'conama',
      'cetesb',
      'dd 125',
      '420',
      'ultrapassag',
      'exceedance',
      'somatoria',
      'group sum',
      'licenc',
      'gut',
      'condicionante',
      'topsis',
      'remediac',
      'cenario',
      'ecbt score',
      'eis',
      'campanha',
      'amostra',
      'benzeno',
      'benzene',
      'tce',
      'pce',
    ],
    mcpTools: [
      'check_exceedances',
      'ecbyts_evaluate_conama_cetesb',
      'ecbyts_compute_ecbt_and_eis_scores',
      'ecbyts_evaluate_license_gut',
      'ecbyts_rank_remediation_scenarios_topsis',
    ],
    solverModules: [
      'src/domain/normativeCatalog.ts',
      'src/domain/environmentalCalc.ts',
      'src/domain/licenseHealth.ts',
      'src/domain/scenariosMcaOrchestrator.ts',
    ],
    primaryExportNames: [
      'evaluateObservations',
      'evaluateNormativeGroupSums',
      'computeTwinScores',
      'evaluateLicenseHealth',
      'evaluateScenariosTopsis',
    ],
  }),
]);

function foldForRouting(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// ---------------------------------------------------------------------------
// 4. The 33 Least-Privilege Declarative MCP Tools Catalog
// ---------------------------------------------------------------------------

const RAW_MCP_TOOLS: readonly EcbytsMcpToolDefinition[] = [
  // 1. ecbyts_get_server_capabilities
  {
    name: 'ecbyts_get_server_capabilities',
    title: 'Get MCP Server Capabilities',
    description:
      'Returns protocol version, server metadata, least-privilege scope summary, resource URIs, and normative engine capabilities for ecbyts-zero.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        includeToolNames: {
          type: 'boolean',
          description: 'When true, includes tool names grouped by privilegeScope.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Get MCP Server Capabilities', 'read_only', true),
    handler: (args) => {
      const includeToolNames = readOptionalBoolean(args, 'includeToolNames') ?? true;
      const countsByScope: Record<McpPrivilegeScope, number> = {
        read_only: 0,
        simulate_pure: 0,
        mutate_twin: 0,
        custody_sign: 0,
      };
      const namesByScope: Record<McpPrivilegeScope, string[]> = {
        read_only: [],
        simulate_pure: [],
        mutate_twin: [],
        custody_sign: [],
      };
      for (const tool of ECBYTS_MCP_TOOLS_CATALOG) {
        countsByScope[tool.privilegeScope] += 1;
        namesByScope[tool.privilegeScope].push(tool.name);
      }

      return {
        serverName: MCP_SERVER_NAME,
        serverVersion: MCP_SERVER_VERSION,
        protocolVersion: MCP_PROTOCOL_VERSION,
        supportedProtocolVersions: [...MCP_SUPPORTED_PROTOCOL_VERSIONS],
        totalTools: ECBYTS_MCP_TOOLS_CATALOG.length,
        privilegeScopes: [...MCP_PRIVILEGE_SCOPES],
        toolCountsByScope: countsByScope,
        resourceUris: [
          MCP_RESOURCE_URIS.LLMS_TXT,
          MCP_RESOURCE_URIS.AGENT_CARD,
          MCP_RESOURCE_URIS.VERTICAL_PRESETS,
        ],
        normativeStandards: [
          'CONAMA 420/2009',
          'CETESB DD 125/2021',
          'ABNT NBR ISO 14064-1',
          'ISO 14040/14044',
          'ISO-14021-Self-Declared',
          'RFC 8785 JCS',
          'SMT-LIB 2.6 QF_LRA',
          'Lean 4 Normative Spec',
        ],
        ...(includeToolNames ? { toolsByScope: namesByScope } : {}),
      };
    },
  },

  // 2. ecbyts_list_vertical_presets
  {
    name: 'ecbyts_list_vertical_presets',
    title: 'List 6-Vertical Digital Twin Presets',
    description:
      'Lists starter digital twin presets across all 6 environmental and occupational verticals (GAC contaminated sites, geotech dams, agro carbon MRV, mining, occupational OHS, atmospheric emissions).',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: {
          type: 'string',
          enum: VALID_VERTICAL_IDS,
          description: 'Optional vertical filter.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('List 6-Vertical Digital Twin Presets', 'read_only', true),
    handler: (args, context) => {
      const verticalFilter = readOptionalString(args, 'vertical');
      if (verticalFilter !== undefined && !VALID_VERTICAL_SET.has(verticalFilter)) {
        throw new McpToolParamsError(
          `Unknown vertical "${verticalFilter}". Valid verticals: ${VALID_VERTICAL_IDS.join(', ')}.`,
          'vertical',
        );
      }
      const snapshots = context
        .listSnapshots()
        .filter((snap) => verticalFilter === undefined || snap.vertical === verticalFilter);
      return {
        totalPresets: snapshots.length,
        presets: snapshots.map(summarizeSnapshotPreset),
      };
    },
  },

  // 3. ecbyts_get_twin_snapshot
  {
    name: 'ecbyts_get_twin_snapshot',
    title: 'Get Digital Twin Snapshot',
    description:
      'Reads the immutable snapshot of an active digital twin by vertical ID or projectId, including 3D elements, observations, license conditions, emissions inputs, and LCA stages.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: {
          type: 'string',
          enum: VALID_VERTICAL_IDS,
          description: 'Vertical domain identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Project identifier (e.g., proj-gac-001).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Get Digital Twin Snapshot', 'read_only', true),
    handler: (args, context) => {
      const vertical = readOptionalString(args, 'vertical');
      const projectId = readOptionalString(args, 'projectId');
      if (vertical === undefined && projectId === undefined) {
        throw new McpToolParamsError(
          'Provide either "vertical" or "projectId" to retrieve a twin snapshot.',
          'vertical',
        );
      }
      const snapshot = context.resolveSnapshot(vertical, projectId);
      return {
        summary: summarizeSnapshotPreset(snapshot),
        snapshot,
      };
    },
  },

  // 4. ecbyts_compute_ecbt_and_eis_scores
  {
    name: 'ecbyts_compute_ecbt_and_eis_scores',
    title: 'Compute ECBT Score and EIS 3CTA+T',
    description:
      'Computes the headline financial ECBT Score (net monetary asset minus remediation liability in BRL with uncertainty band) and non-compensatory geometric EIS 3CTA+T support indicator.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        observations: {
          type: 'array',
          description: 'Optional override array of analytical observations.',
          items: { type: 'object' },
        },
        conditions: {
          type: 'array',
          description: 'Optional override array of license conditions.',
          items: { type: 'object' },
        },
        nowIso: { type: 'string', description: 'Reference ISO-8601 timestamp for license deadlines.' },
        assetValuationBrl: { type: 'number', description: 'Optional gross asset valuation in BRL.' },
        transparencyOverride: { type: 'number', minimum: 1, maximum: 5 },
        auditabilityOverride: { type: 'number', minimum: 1, maximum: 5 },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Compute ECBT Score and EIS 3CTA+T', 'simulate_pure', true),
    handler: (args, context) => {
      const vertical = readOptionalString(args, 'vertical');
      const projectId = readOptionalString(args, 'projectId');
      const rawObs = args['observations'];
      const rawConds = args['conditions'];

      let baseSnapshot: TwinProjectSnapshot | undefined;
      if (vertical !== undefined || projectId !== undefined) {
        baseSnapshot = context.resolveSnapshot(vertical, projectId);
      } else if (rawObs === undefined) {
        throw new McpToolParamsError(
          'Provide "vertical", "projectId", or an explicit "observations" array.',
          'vertical',
        );
      }

      const observations =
        rawObs !== undefined
          ? parseObservationsArray(
              readRequiredArray(args, 'observations'),
              'observations',
              context.nowIso,
            )
          : (baseSnapshot?.observations ?? []);

      const conditions =
        rawConds !== undefined
          ? parseConditionsArray(readRequiredArray(args, 'conditions'), 'conditions')
          : (baseSnapshot?.conditions ?? []);

      const nowIso = readOptionalString(args, 'nowIso') ?? context.nowIso;
      const assetValuationBrl = readOptionalFiniteNumber(args, 'assetValuationBrl');
      const transparencyOverride = readOptionalFiniteNumber(args, 'transparencyOverride');
      const auditabilityOverride = readOptionalFiniteNumber(args, 'auditabilityOverride');

      const options: TwinScoreOptions = {
        ...(assetValuationBrl !== undefined ? { assetValuationBrl } : {}),
        ...(transparencyOverride !== undefined ? { transparencyOverride } : {}),
        ...(auditabilityOverride !== undefined ? { auditabilityOverride } : {}),
      };

      const verdicts = evaluateObservations(observations);
      const licenseHealth = evaluateLicenseHealth(conditions, nowIso);
      const scoreReport = computeTwinScores(verdicts, licenseHealth, options);

      return {
        projectId: baseSnapshot?.projectId ?? 'adhoc-simulation',
        vertical: baseSnapshot?.vertical ?? null,
        evaluatedAtIso: nowIso,
        scoreReport,
        licenseHealth,
        verdictCount: verdicts.length,
        verdicts,
      };
    },
  },

  // 5. ecbyts_evaluate_conama_cetesb
  {
    name: 'ecbyts_evaluate_conama_cetesb',
    title: 'Evaluate CONAMA 420 / CETESB DD 125 Thresholds',
    description:
      'Evaluates analytical groundwater and soil observations against CONAMA 420/2009 and CETESB DD 125/2021 guiding values (VR, VP, VI) for GAC compliance.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        observations: {
          type: 'array',
          description: 'Analytical observations to classify against CONAMA/CETESB criteria.',
          items: { type: 'object' },
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Evaluate CONAMA 420 / CETESB DD 125 Thresholds',
      'simulate_pure',
      true,
    ),
    handler: (args, context) => {
      let observations: readonly AnalyticalObservation[];
      if (args['observations'] !== undefined) {
        observations = parseObservationsArray(
          readRequiredArray(args, 'observations'),
          'observations',
          context.nowIso,
        );
      } else {
        const snapshot = resolveSnapshotFromArgs(args, context);
        observations = snapshot.observations;
      }

      const verdicts = evaluateObservations(observations, NORMATIVE_CRITERIA);
      let compliant = 0;
      let alertVp = 0;
      let exceededVi = 0;
      for (const verdict of verdicts) {
        if (verdict.status === 'exceeded_vi') {
          exceededVi += 1;
        } else if (verdict.status === 'alert_vp') {
          alertVp += 1;
        } else {
          compliant += 1;
        }
      }

      return {
        normativeBasis: `${NORMATIVE_CATALOG_EDITION.conamaEdition} & ${NORMATIVE_CATALOG_EDITION.cetesbEdition} (GAC)`,
        normativeCatalogEdition: NORMATIVE_CATALOG_EDITION,
        criteriaCatalogCount: NORMATIVE_CRITERIA.length,
        evaluatedCount: verdicts.length,
        summary: {
          compliant,
          alert_vp: alertVp,
          exceeded_vi: exceededVi,
        },
        verdicts,
      };
    },
  },

  // 6. ecbyts_evaluate_license_gut
  {
    name: 'ecbyts_evaluate_license_gut',
    title: 'Evaluate License Condition Health and GUT Prioritization',
    description:
      'Evaluates LP/LI/LO environmental license conditions using Gravity x Urgency x Tendency (GUT) prioritization and expired-condition threat detection.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        conditions: {
          type: 'array',
          description: 'License condition items with deadlines and GUT ratings (1..5).',
          items: { type: 'object' },
        },
        nowIso: { type: 'string', description: 'Reference ISO-8601 timestamp.' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Evaluate License Condition Health and GUT Prioritization',
      'simulate_pure',
      true,
    ),
    handler: (args, context) => {
      let conditions: readonly LicenseConditionItem[];
      if (args['conditions'] !== undefined) {
        conditions = parseConditionsArray(readRequiredArray(args, 'conditions'), 'conditions');
      } else {
        const snapshot = resolveSnapshotFromArgs(args, context);
        conditions = snapshot.conditions;
      }
      const nowIso = readOptionalString(args, 'nowIso') ?? context.nowIso;
      const licenseHealth = evaluateLicenseHealth(conditions, nowIso);
      return {
        evaluatedAtIso: nowIso,
        licenseHealth,
      };
    },
  },

  // 7. ecbyts_compute_ghg_inventory
  {
    name: 'ecbyts_compute_ghg_inventory',
    title: 'Compute ISO 14064-1 Scopes 1-2-3 Emissions Inventory',
    description:
      'Computes deterministic Scopes 1, 2, and 3 greenhouse gas emissions totals in tCO2e aligned with ABNT NBR ISO 14064-1.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        inputs: {
          type: 'array',
          description:
            'Activity data records with scope (1|2|3), quantity, unit, emissionFactorKgCo2ePerUnit, optional scope2Method ("location_based"|"market_based" — never double-counted), and optional biogenicKgCo2PerUnit (memo).',
          items: { type: 'object' },
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Compute ISO 14064-1 Scopes 1-2-3 Emissions Inventory',
      'simulate_pure',
      true,
    ),
    handler: (args, context) => {
      let inputs: readonly GhgActivityInput[];
      if (args['inputs'] !== undefined) {
        inputs = parseGhgInputsArray(readRequiredArray(args, 'inputs'), 'inputs');
      } else {
        const snapshot = resolveSnapshotFromArgs(args, context);
        inputs = snapshot.ghgInputs;
      }
      const breakdown = computeGhgInventory(inputs);
      return {
        standard: 'ABNT NBR ISO 14064-1',
        activityCount: inputs.length,
        breakdown,
      };
    },
  },

  // 8. ecbyts_compute_lca_screening
  {
    name: 'ecbyts_compute_lca_screening',
    title: 'Compute ISO 14040/14044 LCA Screening',
    description:
      'Computes deterministic ISO 14040/14044 life cycle screening impacts (climate change kgCO2e, water footprint liters, primary energy MJ, and hotspot stage).',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        stages: {
          type: 'array',
          description: 'LCA stage inputs with massKg, gwpKgCo2ePerKg, waterLitersPerKg, and energyMjPerKg.',
          items: { type: 'object' },
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Compute ISO 14040/14044 LCA Screening', 'simulate_pure', true),
    handler: (args, context) => {
      let stages: readonly LcaStageInput[];
      if (args['stages'] !== undefined) {
        stages = parseLcaStagesArray(readRequiredArray(args, 'stages'), 'stages');
      } else {
        const snapshot = resolveSnapshotFromArgs(args, context);
        stages = snapshot.lcaInputs;
      }
      const summary = computeLcaScreening(stages);
      return {
        standard: 'ISO 14040/14044',
        stageCount: stages.length,
        summary,
      };
    },
  },

  // 9. ecbyts_evaluate_physical_invariants_l1
  {
    name: 'ecbyts_evaluate_physical_invariants_l1',
    title: 'Evaluate Level-1 Physical Invariants',
    description:
      'Audits Level-1 physical invariants (INV-DIM-001, INV-CRS-002, INV-ND-003, INV-HYD-004, INV-KRIG-006 Logical Shadow Zone mask) over a twin snapshot.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        snapshot: {
          type: 'object',
          description: 'Optional full TwinProjectSnapshot payload.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Evaluate Level-1 Physical Invariants', 'simulate_pure', true),
    handler: (args, context) => {
      const snapshot = resolveSnapshotFromArgs(args, context);
      const evaluation = evaluatePhysicalInvariantsL1(snapshot);
      const violatedCodes = evaluation.checks
        .filter((check) => check.verdict === 'violated')
        .map((check) => check.code);
      return {
        projectId: snapshot.projectId,
        crsEpsg: snapshot.crsEpsg,
        allPassed: violatedCodes.length === 0,
        violatedCodes,
        logicalShadowCells: evaluation.logicalShadowCells,
        checks: evaluation.checks,
      };
    },
  },

  // 10. ecbyts_build_custody_envelope_v2
  {
    name: 'ecbyts_build_custody_envelope_v2',
    title: 'Build .ecbt v2 Multi-Digest Custody Envelope',
    description:
      'Canonicalizes a digital twin snapshot via RFC 8785 JCS and computes dual cryptographic digests (WebCrypto SHA-256 and FIPS 202 SHA3-256) with embedded L1 physical invariants.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        snapshot: {
          type: 'object',
          description: 'Optional full TwinProjectSnapshot payload.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Build .ecbt v2 Multi-Digest Custody Envelope',
      'simulate_pure',
      true,
    ),
    handler: async (args, context) => {
      const snapshot = resolveSnapshotFromArgs(args, context);
      const envelope = await buildMultiDigestEnvelopeV2(snapshot);
      return {
        projectId: snapshot.projectId,
        vertical: snapshot.vertical,
        envelope,
      };
    },
  },

  // 11. ecbyts_run_darcy_flow_solver
  {
    name: 'ecbyts_run_darcy_flow_solver',
    title: 'Run Darcy 1D Groundwater Flow Solver',
    description:
      'Executes the deterministic Darcy (1856) saturated porous-media flow solver computing specific discharge q, seepage velocity v, and volumetric discharge Q.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: [
        'hydraulicConductivityMS',
        'hydraulicGradient',
        'effectivePorosity',
        'crossSectionAreaM2',
      ],
      properties: {
        hydraulicConductivityMS: { type: 'number', description: 'Hydraulic conductivity K (m/s), > 0.' },
        hydraulicGradient: { type: 'number', description: 'Hydraulic gradient i (dimensionless), >= 0.' },
        effectivePorosity: { type: 'number', description: 'Effective porosity n_e in (0, 1].' },
        crossSectionAreaM2: { type: 'number', description: 'Cross-sectional flow area A (m^2), > 0.' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Run Darcy 1D Groundwater Flow Solver', 'simulate_pure', true),
    handler: (args) => {
      const input: DarcyFlowInput = {
        hydraulicConductivityMS: readRequiredFiniteNumber(args, 'hydraulicConductivityMS'),
        hydraulicGradient: readRequiredFiniteNumber(args, 'hydraulicGradient'),
        effectivePorosity: readRequiredFiniteNumber(args, 'effectivePorosity'),
        crossSectionAreaM2: readRequiredFiniteNumber(args, 'crossSectionAreaM2'),
      };
      return solveDarcyFlow(input);
    },
  },

  // 12. ecbyts_run_domenico_plume_solver
  {
    name: 'ecbyts_run_domenico_plume_solver',
    title: 'Run Domenico 3D Contaminant Plume Solver',
    description:
      'Executes the deterministic Domenico (1987) 3D analytical continuous-source groundwater plume transport solver with advection, 3D dispersion, retardation, and first-order decay.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: [
        'sourceConcMgL',
        'sourceWidthY_M',
        'sourceDepthZ_M',
        'velocityMPerDay',
        'alphaX_M',
        'alphaY_M',
        'alphaZ_M',
        'xM',
        'yM',
        'zM',
        'timeDays',
      ],
      properties: {
        sourceConcMgL: { type: 'number', description: 'Source concentration C0 (mg/L), >= 0.' },
        sourceWidthY_M: { type: 'number', description: 'Transverse source width Y (m), > 0.' },
        sourceDepthZ_M: { type: 'number', description: 'Vertical source depth Z (m), > 0.' },
        velocityMPerDay: { type: 'number', description: 'Groundwater seepage velocity (m/d), > 0.' },
        alphaX_M: { type: 'number', description: 'Longitudinal dispersivity alpha_x (m), > 0.' },
        alphaY_M: { type: 'number', description: 'Transverse dispersivity alpha_y (m), > 0.' },
        alphaZ_M: { type: 'number', description: 'Vertical dispersivity alpha_z (m), > 0.' },
        xM: { type: 'number', description: 'Downgradient distance x (m), >= 0.' },
        yM: { type: 'number', description: 'Lateral offset y (m).' },
        zM: { type: 'number', description: 'Vertical offset z (m).' },
        timeDays: { type: 'number', description: 'Elapsed transport time (days), >= 0.' },
        decayRatePerDay: { type: 'number', description: 'Optional first-order decay rate lambda (1/d), >= 0.' },
        retardationFactor: { type: 'number', description: 'Optional retardation factor R >= 1.' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Run Domenico 3D Contaminant Plume Solver',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const decayRatePerDay = readOptionalFiniteNumber(args, 'decayRatePerDay');
      const retardationFactor = readOptionalFiniteNumber(args, 'retardationFactor');
      const input: Domenico3DInput = {
        sourceConcMgL: readRequiredFiniteNumber(args, 'sourceConcMgL'),
        sourceWidthY_M: readRequiredFiniteNumber(args, 'sourceWidthY_M'),
        sourceDepthZ_M: readRequiredFiniteNumber(args, 'sourceDepthZ_M'),
        velocityMPerDay: readRequiredFiniteNumber(args, 'velocityMPerDay'),
        alphaX_M: readRequiredFiniteNumber(args, 'alphaX_M'),
        alphaY_M: readRequiredFiniteNumber(args, 'alphaY_M'),
        alphaZ_M: readRequiredFiniteNumber(args, 'alphaZ_M'),
        xM: readRequiredFiniteNumber(args, 'xM'),
        yM: readRequiredFiniteNumber(args, 'yM'),
        zM: readRequiredFiniteNumber(args, 'zM'),
        timeDays: readRequiredFiniteNumber(args, 'timeDays'),
        ...(decayRatePerDay !== undefined ? { decayRatePerDay } : {}),
        ...(retardationFactor !== undefined ? { retardationFactor } : {}),
      };
      return solveDomenico3D(input);
    },
  },

  // 13. ecbyts_audit_logical_shadow_zone
  {
    name: 'ecbyts_audit_logical_shadow_zone',
    title: 'Audit Logical Shadow Zone (LEAN-AUDITOR-001)',
    description:
      'Audits spatial evaluation points for sampling support coverage (distance, neighbor count, kriging variance) and enforces anti-magic-jump compliance claim gating.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['points'],
      properties: {
        points: {
          type: 'array',
          description: 'Spatial evaluation points with nearestSampleDistanceM, neighborsWithinRadius, and interpolatedStatus.',
          items: { type: 'object' },
        },
        criteria: {
          type: 'object',
          description: 'Optional ShadowMaskCriterion overrides.',
        },
        maxAllowedShadowPct: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Maximum allowed shadow coverage percentage for compliance claim guard (default 0).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Audit Logical Shadow Zone (LEAN-AUDITOR-001)',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const rawPoints = readRequiredArray(args, 'points');
      const points: SpatialEvaluationPoint[] = rawPoints.map((entry, idx): SpatialEvaluationPoint => {
        if (!isPlainRecord(entry)) {
          throw new McpToolParamsError(`points[${idx}] must be an object.`, 'points');
        }
        const statusRaw = readRequiredString(entry, 'interpolatedStatus');
        if (
          statusRaw !== 'compliant' &&
          statusRaw !== 'alert_vp' &&
          statusRaw !== 'exceeded_vi'
        ) {
          throw new McpToolParamsError(
            `points[${idx}].interpolatedStatus must be compliant, alert_vp, or exceeded_vi.`,
            'points',
          );
        }
        const z = readOptionalFiniteNumber(entry, 'z');
        const partitionId = readOptionalString(entry, 'partitionId');
        const normalizedKrigingVariance = readOptionalFiniteNumber(
          entry,
          'normalizedKrigingVariance',
        );
        const estimatedConcentration = readOptionalFiniteNumber(entry, 'estimatedConcentration');

        return {
          pointId: readRequiredString(entry, 'pointId'),
          x: readRequiredFiniteNumber(entry, 'x'),
          y: readRequiredFiniteNumber(entry, 'y'),
          ...(z !== undefined ? { z } : {}),
          ...(partitionId !== undefined ? { partitionId } : {}),
          nearestSampleDistanceM: readRequiredFiniteNumber(entry, 'nearestSampleDistanceM'),
          neighborsWithinRadius: readRequiredFiniteNumber(entry, 'neighborsWithinRadius'),
          ...(normalizedKrigingVariance !== undefined ? { normalizedKrigingVariance } : {}),
          interpolatedStatus: statusRaw,
          ...(estimatedConcentration !== undefined ? { estimatedConcentration } : {}),
        };
      });

      const rawCriteria = args['criteria'];
      let criteria: ShadowMaskCriterion = DEFAULT_SHADOW_MASK_CRITERION;
      if (rawCriteria !== undefined) {
        if (!isPlainRecord(rawCriteria)) {
          throw new McpToolParamsError('Field "criteria" must be an object.', 'criteria');
        }
        criteria = {
          maxSupportDistanceM:
            readOptionalFiniteNumber(rawCriteria, 'maxSupportDistanceM') ??
            DEFAULT_SHADOW_MASK_CRITERION.maxSupportDistanceM,
          minNeighborsWithinRadius:
            readOptionalFiniteNumber(rawCriteria, 'minNeighborsWithinRadius') ??
            DEFAULT_SHADOW_MASK_CRITERION.minNeighborsWithinRadius,
          maxNormalizedKrigingVariance:
            readOptionalFiniteNumber(rawCriteria, 'maxNormalizedKrigingVariance') ??
            DEFAULT_SHADOW_MASK_CRITERION.maxNormalizedKrigingVariance,
        };
      }

      const maxAllowedShadowPct = readOptionalFiniteNumber(args, 'maxAllowedShadowPct') ?? 0;
      const auditReport = auditLogicalShadowZone(points, criteria);
      const complianceGuard = guardComplianceClaimAgainstShadow(auditReport, maxAllowedShadowPct);

      return {
        auditReport,
        complianceGuard,
      };
    },
  },

  // 14. ecbyts_verify_smt_rational_l2
  {
    name: 'ecbyts_verify_smt_rational_l2',
    title: 'Verify L2 Formal SMT-LIB 2.6 Rational Spec',
    description:
      'Emits an exact-rational SMT-LIB 2.6 (QF_LRA) refutation script and executes the built-in zero-drift exact rational L2 formal verifier across mass_balance, hydraulic_network, or normative_boundary domains.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['domain', 'spec'],
      properties: {
        domain: {
          type: 'string',
          enum: ['mass_balance', 'hydraulic_network', 'normative_boundary'],
          description: 'Target L2 QF_LRA formal verification domain.',
        },
        spec: {
          type: 'object',
          description: 'Domain-specific SMT specification payload.',
        },
        issuedAtIso: {
          type: 'string',
          description: 'Optional deterministic ISO-8601 attestation timestamp.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Verify L2 Formal SMT-LIB 2.6 Rational Spec',
      'simulate_pure',
      true,
    ),
    handler: async (args, context) => {
      const domain = readRequiredString(args, 'domain');
      const rawSpec = args['spec'];
      if (!isPlainRecord(rawSpec)) {
        throw new McpToolParamsError('Field "spec" must be an object.', 'spec');
      }
      const issuedAtIso = readOptionalString(args, 'issuedAtIso') ?? context.nowIso;

      let artifact: SmtScriptArtifact;
      if (domain === 'mass_balance') {
        const parseFlows = (arr: readonly unknown[], label: string): readonly MassBalanceFlow[] =>
          arr.map((entry, idx): MassBalanceFlow => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`${label}[${idx}] must be an object.`, label);
            }
            const flowLabel = readOptionalString(entry, 'label');
            const unit = readOptionalString(entry, 'unit');
            return {
              id: readRequiredString(entry, 'id'),
              ...(flowLabel !== undefined ? { label: flowLabel } : {}),
              amount: readRationalInput(entry['amount'], `${label}[${idx}].amount`),
              ...(unit !== undefined ? { unit } : {}),
            };
          });

        const title = readOptionalString(rawSpec, 'title');
        const unit = readOptionalString(rawSpec, 'unit');
        const massSpec: MassBalanceSmtSpec = {
          artifactId: readRequiredString(rawSpec, 'artifactId'),
          ...(title !== undefined ? { title } : {}),
          ...(unit !== undefined ? { unit } : {}),
          inputs: parseFlows(readRequiredArray(rawSpec, 'inputs'), 'spec.inputs'),
          outputs: parseFlows(readRequiredArray(rawSpec, 'outputs'), 'spec.outputs'),
          deltaStorage: readRationalInput(rawSpec['deltaStorage'], 'spec.deltaStorage'),
          maxImbalance: readRationalInput(rawSpec['maxImbalance'], 'spec.maxImbalance'),
        };
        artifact = await emitMassBalanceSmtScript(massSpec);
      } else if (domain === 'hydraulic_network') {
        const nodes: HydraulicNodeSpec[] = readRequiredArray(rawSpec, 'nodes').map(
          (entry, idx): HydraulicNodeSpec => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`spec.nodes[${idx}] must be an object.`, 'spec.nodes');
            }
            const tol =
              entry['balanceTolerance'] !== undefined
                ? readRationalInput(
                    entry['balanceTolerance'],
                    `spec.nodes[${idx}].balanceTolerance`,
                  )
                : undefined;
            return {
              id: readRequiredString(entry, 'id'),
              head: readRationalInput(entry['head'], `spec.nodes[${idx}].head`),
              minHead: readRationalInput(entry['minHead'], `spec.nodes[${idx}].minHead`),
              maxHead: readRationalInput(entry['maxHead'], `spec.nodes[${idx}].maxHead`),
              externalDemand: readRationalInput(
                entry['externalDemand'],
                `spec.nodes[${idx}].externalDemand`,
              ),
              ...(tol !== undefined ? { balanceTolerance: tol } : {}),
            };
          },
        );
        const edges: HydraulicEdgeSpec[] = readRequiredArray(rawSpec, 'edges').map(
          (entry, idx): HydraulicEdgeSpec => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`spec.edges[${idx}] must be an object.`, 'spec.edges');
            }
            const minFlow =
              entry['minFlow'] !== undefined
                ? readRationalInput(entry['minFlow'], `spec.edges[${idx}].minFlow`)
                : undefined;
            const maxFlow =
              entry['maxFlow'] !== undefined
                ? readRationalInput(entry['maxFlow'], `spec.edges[${idx}].maxFlow`)
                : undefined;
            return {
              id: readRequiredString(entry, 'id'),
              fromNodeId: readRequiredString(entry, 'fromNodeId'),
              toNodeId: readRequiredString(entry, 'toNodeId'),
              flow: readRationalInput(entry['flow'], `spec.edges[${idx}].flow`),
              ...(minFlow !== undefined ? { minFlow } : {}),
              ...(maxFlow !== undefined ? { maxFlow } : {}),
            };
          },
        );

        const title = readOptionalString(rawSpec, 'title');
        const flowUnit = readOptionalString(rawSpec, 'flowUnit');
        const headUnit = readOptionalString(rawSpec, 'headUnit');
        const defaultBalanceTolerance =
          rawSpec['defaultBalanceTolerance'] !== undefined
            ? readRationalInput(
                rawSpec['defaultBalanceTolerance'],
                'spec.defaultBalanceTolerance',
              )
            : undefined;

        const hydSpec: HydraulicNetworkSmtSpec = {
          artifactId: readRequiredString(rawSpec, 'artifactId'),
          ...(title !== undefined ? { title } : {}),
          ...(flowUnit !== undefined ? { flowUnit } : {}),
          ...(headUnit !== undefined ? { headUnit } : {}),
          nodes,
          edges,
          ...(defaultBalanceTolerance !== undefined ? { defaultBalanceTolerance } : {}),
        };
        artifact = await emitHydraulicNetworkSmtScript(hydSpec);
      } else if (domain === 'normative_boundary') {
        const readings: NormativeSubstanceReading[] = readRequiredArray(rawSpec, 'readings').map(
          (entry, idx): NormativeSubstanceReading => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(
                `spec.readings[${idx}] must be an object.`,
                'spec.readings',
              );
            }
            const unit = readOptionalString(entry, 'unit');
            const includeInAdditiveMixture = readOptionalBoolean(
              entry,
              'includeInAdditiveMixture',
            );
            return {
              id: readRequiredString(entry, 'id'),
              substanceName: readRequiredString(entry, 'substanceName'),
              measuredConcentration: readRationalInput(
                entry['measuredConcentration'],
                `spec.readings[${idx}].measuredConcentration`,
              ),
              normativeLimit: readRationalInput(
                entry['normativeLimit'],
                `spec.readings[${idx}].normativeLimit`,
              ),
              ...(unit !== undefined ? { unit } : {}),
              ...(includeInAdditiveMixture !== undefined ? { includeInAdditiveMixture } : {}),
            };
          },
        );
        const matrixOrMedia = readOptionalString(rawSpec, 'matrixOrMedia');
        const title = readOptionalString(rawSpec, 'title');
        const evaluateAdditiveMixture = readOptionalBoolean(rawSpec, 'evaluateAdditiveMixture');
        const maxMixtureIndex =
          rawSpec['maxMixtureIndex'] !== undefined
            ? readRationalInput(rawSpec['maxMixtureIndex'], 'spec.maxMixtureIndex')
            : undefined;

        const normSpec: NormativeBoundarySmtSpec = {
          artifactId: readRequiredString(rawSpec, 'artifactId'),
          framework: readRequiredString(rawSpec, 'framework'),
          ...(matrixOrMedia !== undefined ? { matrixOrMedia } : {}),
          ...(title !== undefined ? { title } : {}),
          readings,
          ...(evaluateAdditiveMixture !== undefined ? { evaluateAdditiveMixture } : {}),
          ...(maxMixtureIndex !== undefined ? { maxMixtureIndex } : {}),
        };
        artifact = await emitNormativeBoundarySmtScript(normSpec);
      } else {
        throw new McpToolParamsError(
          `Unsupported SMT domain "${domain}". Expected mass_balance, hydraulic_network, or normative_boundary.`,
          'domain',
        );
      }

      const attestation = await verifyFormalArtifactL2(artifact, undefined, issuedAtIso);
      return {
        artifact: {
          artifactId: artifact.artifactId,
          domain: artifact.domain,
          logic: artifact.logic,
          smtLibVersion: artifact.smtLibVersion,
          encodingMode: artifact.encodingMode,
          scriptSha256: artifact.scriptSha256,
          fileNameHint: artifact.fileNameHint,
          reproducibleCliCommand: artifact.reproducibleCliCommand,
          smtScript: artifact.smtScript,
        },
        attestation,
      };
    },
  },

  // 15. ecbyts_emit_lean4_normative_bundle
  {
    name: 'ecbyts_emit_lean4_normative_bundle',
    title: 'Emit Lean 4 Normative Proof Bundle',
    description:
      'Emits a zero-sorry Lean 4 formal normative specification bundle (CONAMA/CETESB monotonicity, ECBT double materiality additivity, EIS 3CTA+T veto, and ISO 14021 Logical Shadow seal) with integrity audit and SHA-256 digests.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['projectId', 'partitionId'],
      properties: {
        projectId: { type: 'string', description: 'Project identifier.' },
        partitionId: { type: 'string', description: 'Partition identifier.' },
        namespaceName: { type: 'string', description: 'Optional valid Lean 4 module namespace.' },
        toolchainVersion: { type: 'string', description: 'Optional Lean 4 toolchain tag.' },
        conamaCases: { type: 'array', items: { type: 'object' } },
        ecbtCases: { type: 'array', items: { type: 'object' } },
        eisCases: { type: 'array', items: { type: 'object' } },
        shadowCases: { type: 'array', items: { type: 'object' } },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Emit Lean 4 Normative Proof Bundle', 'simulate_pure', true),
    handler: async (args) => {
      const projectId = readRequiredString(args, 'projectId');
      const partitionId = readRequiredString(args, 'partitionId');
      const namespaceName = readOptionalString(args, 'namespaceName');
      const toolchainVersion = readOptionalString(args, 'toolchainVersion');

      let conamaCases: readonly ConamaMonotonicityCaseInput[] | undefined;
      if (args['conamaCases'] !== undefined) {
        conamaCases = readRequiredArray(args, 'conamaCases').map(
          (entry, idx): ConamaMonotonicityCaseInput => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`conamaCases[${idx}] must be an object.`, 'conamaCases');
            }
            const parseRatPair = (raw: unknown, label: string) => {
              if (!isPlainRecord(raw)) {
                throw new McpToolParamsError(`${label} must be { num, den }.`, label);
              }
              return {
                num: readBigIntValue(raw['num'], `${label}.num`),
                den: readBigIntValue(raw['den'], `${label}.den`),
              };
            };
            const thresholdsRaw = entry['thresholds'];
            if (!isPlainRecord(thresholdsRaw)) {
              throw new McpToolParamsError(
                `conamaCases[${idx}].thresholds must be an object.`,
                'conamaCases',
              );
            }
            const substanceKey = readOptionalString(entry, 'substanceKey');
            return {
              caseId: readRequiredString(entry, 'caseId'),
              ...(substanceKey !== undefined ? { substanceKey } : {}),
              thresholds: {
                vp: parseRatPair(thresholdsRaw['vp'], `conamaCases[${idx}].thresholds.vp`),
                vi: parseRatPair(thresholdsRaw['vi'], `conamaCases[${idx}].thresholds.vi`),
                cma: parseRatPair(thresholdsRaw['cma'], `conamaCases[${idx}].thresholds.cma`),
              },
              concentrationLow: parseRatPair(
                entry['concentrationLow'],
                `conamaCases[${idx}].concentrationLow`,
              ),
              concentrationHigh: parseRatPair(
                entry['concentrationHigh'],
                `conamaCases[${idx}].concentrationHigh`,
              ),
            };
          },
        );
      }

      let ecbtCases: readonly EcbtDoubleMaterialityCaseInput[] | undefined;
      if (args['ecbtCases'] !== undefined) {
        ecbtCases = readRequiredArray(args, 'ecbtCases').map(
          (entry, idx): EcbtDoubleMaterialityCaseInput => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`ecbtCases[${idx}] must be an object.`, 'ecbtCases');
            }
            const parts: EcbtPartitionCentsInput[] = readRequiredArray(entry, 'partitions').map(
              (p, pIdx): EcbtPartitionCentsInput => {
                if (!isPlainRecord(p)) {
                  throw new McpToolParamsError(
                    `ecbtCases[${idx}].partitions[${pIdx}] must be an object.`,
                    'ecbtCases',
                  );
                }
                return {
                  partitionId: readRequiredString(p, 'partitionId'),
                  assetsCents: readBigIntValue(
                    p['assetsCents'],
                    `ecbtCases[${idx}].partitions[${pIdx}].assetsCents`,
                  ),
                  liabilitiesCents: readBigIntValue(
                    p['liabilitiesCents'],
                    `ecbtCases[${idx}].partitions[${pIdx}].liabilitiesCents`,
                  ),
                  finesCents: readBigIntValue(
                    p['finesCents'],
                    `ecbtCases[${idx}].partitions[${pIdx}].finesCents`,
                  ),
                  shadowContingencyCents: readBigIntValue(
                    p['shadowContingencyCents'],
                    `ecbtCases[${idx}].partitions[${pIdx}].shadowContingencyCents`,
                  ),
                };
              },
            );
            return {
              caseId: readRequiredString(entry, 'caseId'),
              partitions: parts,
            };
          },
        );
      }

      let eisCases: readonly EisNonCompensatoryVetoCaseInput[] | undefined;
      if (args['eisCases'] !== undefined) {
        eisCases = readRequiredArray(args, 'eisCases').map(
          (entry, idx): EisNonCompensatoryVetoCaseInput => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`eisCases[${idx}] must be an object.`, 'eisCases');
            }
            const rawOther = entry['otherAxes'];
            let otherAxes: readonly number[] | undefined;
            if (rawOther !== undefined) {
              otherAxes = readRequiredArray(entry, 'otherAxes').map((val, oIdx) => {
                if (typeof val !== 'number' || !Number.isFinite(val)) {
                  throw new McpToolParamsError(
                    `eisCases[${idx}].otherAxes[${oIdx}] must be a finite number.`,
                    'eisCases',
                  );
                }
                return val;
              });
            }
            return {
              caseId: readRequiredString(entry, 'caseId'),
              tAxis: readRequiredFiniteNumber(entry, 'tAxis'),
              aAxis: readRequiredFiniteNumber(entry, 'aAxis'),
              rawGeometricScaled: readRequiredFiniteNumber(entry, 'rawGeometricScaled'),
              ...(otherAxes !== undefined ? { otherAxes } : {}),
            };
          },
        );
      }

      let shadowCases: readonly ShadowComplianceCaseInput[] | undefined;
      if (args['shadowCases'] !== undefined) {
        shadowCases = readRequiredArray(args, 'shadowCases').map(
          (entry, idx): ShadowComplianceCaseInput => {
            if (!isPlainRecord(entry)) {
              throw new McpToolParamsError(`shadowCases[${idx}] must be an object.`, 'shadowCases');
            }
            return {
              caseId: readRequiredString(entry, 'caseId'),
              partitionId: readRequiredString(entry, 'partitionId'),
              shadowTiles: readRequiredFiniteNumber(entry, 'shadowTiles'),
            };
          },
        );
      }

      const request: Lean4BundleRequest = {
        projectId,
        partitionId,
        ...(namespaceName !== undefined ? { namespaceName } : {}),
        ...(toolchainVersion !== undefined ? { toolchainVersion } : {}),
        ...(conamaCases !== undefined ? { conamaCases } : {}),
        ...(ecbtCases !== undefined ? { ecbtCases } : {}),
        ...(eisCases !== undefined ? { eisCases } : {}),
        ...(shadowCases !== undefined ? { shadowCases } : {}),
      };

      return buildLean4ProofBundle(request);
    },
  },

  // 16. ecbyts_optimize_sampling_mesh
  {
    name: 'ecbyts_optimize_sampling_mesh',
    title: 'Optimize GAC Sampling Mesh (Exact Branch-and-Bound)',
    description:
      'Executes exact combinatorial branch-and-bound optimization for GAC borehole placement to maximize spatial variance reduction and Logical Shadow Zone elimination within budget and spacing constraints.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: [
        'existingWells',
        'candidateSites',
        'gridCells',
        'correlationRangeM',
        'shadowCoverageRadiusM',
        'maxBoreholes',
      ],
      properties: {
        existingWells: { type: 'array', items: { type: 'object' } },
        candidateSites: { type: 'array', items: { type: 'object' } },
        gridCells: { type: 'array', items: { type: 'object' } },
        correlationRangeM: { type: 'number' },
        shadowCoverageRadiusM: { type: 'number' },
        maxBoreholes: { type: 'integer', minimum: 1 },
        maxBudgetBrl: { type: 'number', minimum: 0 },
        minShadowReductionFraction: { type: 'number', minimum: 0, maximum: 1 },
        minSpacingBetweenNewWellsM: { type: 'number', minimum: 0 },
        maxBranchAndBoundNodes: { type: 'integer', minimum: 1 },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Optimize GAC Sampling Mesh (Exact Branch-and-Bound)',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const existingWells: SpatialWellPoint[] = readRequiredArray(args, 'existingWells').map(
        (entry, idx): SpatialWellPoint => {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(`existingWells[${idx}] must be an object.`, 'existingWells');
          }
          const depthM = readOptionalFiniteNumber(entry, 'depthM');
          return {
            id: readRequiredString(entry, 'id'),
            x: readRequiredFiniteNumber(entry, 'x'),
            y: readRequiredFiniteNumber(entry, 'y'),
            ...(depthM !== undefined ? { depthM } : {}),
          };
        },
      );

      const candidateSites: CandidateBoreholeSite[] = readRequiredArray(args, 'candidateSites').map(
        (entry, idx): CandidateBoreholeSite => {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(
              `candidateSites[${idx}] must be an object.`,
              'candidateSites',
            );
          }
          const accessible = readOptionalBoolean(entry, 'accessible');
          if (accessible === undefined) {
            throw new McpToolParamsError(
              `candidateSites[${idx}].accessible must be a boolean.`,
              'candidateSites',
            );
          }
          const zoneId = readOptionalString(entry, 'zoneId');
          return {
            id: readRequiredString(entry, 'id'),
            x: readRequiredFiniteNumber(entry, 'x'),
            y: readRequiredFiniteNumber(entry, 'y'),
            drillingCostBrl: readRequiredFiniteNumber(entry, 'drillingCostBrl'),
            accessible,
            ...(zoneId !== undefined ? { zoneId } : {}),
          };
        },
      );

      const gridCells: SpatialGridCell[] = readRequiredArray(args, 'gridCells').map(
        (entry, idx): SpatialGridCell => {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(`gridCells[${idx}] must be an object.`, 'gridCells');
          }
          const isShadowCell = readOptionalBoolean(entry, 'isShadowCell');
          if (isShadowCell === undefined) {
            throw new McpToolParamsError(
              `gridCells[${idx}].isShadowCell must be a boolean.`,
              'gridCells',
            );
          }
          const regulatoryPriorityWeight = readOptionalFiniteNumber(
            entry,
            'regulatoryPriorityWeight',
          );
          return {
            id: readRequiredString(entry, 'id'),
            x: readRequiredFiniteNumber(entry, 'x'),
            y: readRequiredFiniteNumber(entry, 'y'),
            priorVariance: readRequiredFiniteNumber(entry, 'priorVariance'),
            isShadowCell,
            ...(regulatoryPriorityWeight !== undefined ? { regulatoryPriorityWeight } : {}),
          };
        },
      );

      const maxBudgetBrl = readOptionalFiniteNumber(args, 'maxBudgetBrl');
      const minShadowReductionFraction = readOptionalFiniteNumber(
        args,
        'minShadowReductionFraction',
      );
      const minSpacingBetweenNewWellsM = readOptionalFiniteNumber(
        args,
        'minSpacingBetweenNewWellsM',
      );
      const maxBranchAndBoundNodes = readOptionalFiniteNumber(args, 'maxBranchAndBoundNodes');

      const request: SamplingMeshOptimizationRequest = {
        existingWells,
        candidateSites,
        gridCells,
        correlationRangeM: readRequiredFiniteNumber(args, 'correlationRangeM'),
        shadowCoverageRadiusM: readRequiredFiniteNumber(args, 'shadowCoverageRadiusM'),
        maxBoreholes: readRequiredFiniteNumber(args, 'maxBoreholes'),
        ...(maxBudgetBrl !== undefined ? { maxBudgetBrl } : {}),
        ...(minShadowReductionFraction !== undefined ? { minShadowReductionFraction } : {}),
        ...(minSpacingBetweenNewWellsM !== undefined ? { minSpacingBetweenNewWellsM } : {}),
        ...(maxBranchAndBoundNodes !== undefined ? { maxBranchAndBoundNodes } : {}),
      };

      return optimizeSamplingMeshExact(request);
    },
  },

  // 17. ecbyts_rank_remediation_scenarios_topsis
  {
    name: 'ecbyts_rank_remediation_scenarios_topsis',
    title: 'Rank Remediation Scenarios (TOPSIS + Pareto MCA)',
    description:
      'Ranks environmental remediation and operational alternatives using TOPSIS with mandatory hard-constraint screening, Pareto frontier detection, and optional weight sensitivity analysis.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['alternatives', 'criteria'],
      properties: {
        alternatives: { type: 'array', items: { type: 'object' } },
        criteria: { type: 'array', items: { type: 'object' } },
        runSensitivity: { type: 'boolean' },
        sensitivityPerturbationPct: { type: 'number', minimum: 0.01, maximum: 99.99 },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Rank Remediation Scenarios (TOPSIS + Pareto MCA)',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const alternatives: ScenarioAlternativeInput[] = readRequiredArray(args, 'alternatives').map(
        (entry, idx): ScenarioAlternativeInput => {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(
              `alternatives[${idx}] must be an object.`,
              'alternatives',
            );
          }
          const rawMetrics = entry['metrics'];
          if (!isPlainRecord(rawMetrics)) {
            throw new McpToolParamsError(
              `alternatives[${idx}].metrics must be a numeric key-value object.`,
              'alternatives',
            );
          }
          const metrics: Record<string, number> = {};
          for (const key of Object.keys(rawMetrics)) {
            const val = rawMetrics[key];
            if (typeof val !== 'number' || !Number.isFinite(val)) {
              throw new McpToolParamsError(
                `alternatives[${idx}].metrics["${key}"] must be a finite number.`,
                'alternatives',
              );
            }
            metrics[key] = val;
          }
          const rawMetadata = entry['metadata'];
          return {
            scenarioId: readRequiredString(entry, 'scenarioId'),
            label: readRequiredString(entry, 'label'),
            metrics,
            ...(isPlainRecord(rawMetadata) ? { metadata: rawMetadata } : {}),
          };
        },
      );

      const criteria: McaCriterionSpec[] = readRequiredArray(args, 'criteria').map(
        (entry, idx): McaCriterionSpec => {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(`criteria[${idx}] must be an object.`, 'criteria');
          }
          const dirRaw = readRequiredString(entry, 'direction');
          if (dirRaw !== 'benefit_higher_better' && dirRaw !== 'cost_lower_better') {
            throw new McpToolParamsError(
              `criteria[${idx}].direction must be "benefit_higher_better" or "cost_lower_better".`,
              'criteria',
            );
          }
          const hardFloor = readOptionalFiniteNumber(entry, 'hardFloor');
          const hardCeiling = readOptionalFiniteNumber(entry, 'hardCeiling');
          const unit = readOptionalString(entry, 'unit');
          const description = readOptionalString(entry, 'description');

          return {
            id: readRequiredString(entry, 'id'),
            label: readRequiredString(entry, 'label'),
            weight: readRequiredFiniteNumber(entry, 'weight'),
            direction: dirRaw as McaCriterionDirection,
            ...(hardFloor !== undefined ? { hardFloor } : {}),
            ...(hardCeiling !== undefined ? { hardCeiling } : {}),
            ...(unit !== undefined ? { unit } : {}),
            ...(description !== undefined ? { description } : {}),
          };
        },
      );

      const runSensitivity = readOptionalBoolean(args, 'runSensitivity') ?? false;
      const perturbationPct = readOptionalFiniteNumber(args, 'sensitivityPerturbationPct') ?? 20;

      const mcaReport = evaluateScenariosTopsis(alternatives, criteria);
      const sensitivityReport = runSensitivity
        ? runWeightSensitivityAnalysis(alternatives, criteria, perturbationPct)
        : null;

      return {
        mcaReport,
        sensitivityReport,
      };
    },
  },

  // 18. ecbyts_classify_drop_to_twin_files
  {
    name: 'ecbyts_classify_drop_to_twin_files',
    title: 'Classify Dropped Files and Propose Auto-Twin Build Plan',
    description:
      'Detects dropped environmental/geospatial/CAD/BIM/LIMS file intents by magic bytes and structural signatures and generates a staged deterministic Auto-Twin build plan.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['files'],
      properties: {
        files: {
          type: 'array',
          description: 'Array of dropped file descriptors with fileName and optional mimeType, sampleText, headerBytesBase64, or headerBytes.',
          items: { type: 'object' },
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Classify Dropped Files and Propose Auto-Twin Build Plan',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const rawFiles = readRequiredArray(args, 'files');
      const inputs: DroppedFileInput[] = rawFiles.map((entry, idx): DroppedFileInput => {
        if (!isPlainRecord(entry)) {
          throw new McpToolParamsError(`files[${idx}] must be an object.`, 'files');
        }
        const mimeType = readOptionalString(entry, 'mimeType');
        const sampleText =
          typeof entry['sampleText'] === 'string' ? entry['sampleText'] : undefined;
        let headerBytes: Uint8Array | undefined;
        if (entry['headerBytesBase64'] !== undefined) {
          headerBytes = decodeBase64ToBytes(
            readRequiredString(entry, 'headerBytesBase64'),
            `files[${idx}].headerBytesBase64`,
          );
        } else if (entry['headerBytes'] !== undefined) {
          headerBytes = parseByteArrayInput(entry['headerBytes'], `files[${idx}].headerBytes`);
        }

        return {
          fileName: readRequiredString(entry, 'fileName'),
          ...(mimeType !== undefined ? { mimeType } : {}),
          ...(sampleText !== undefined ? { sampleText } : {}),
          ...(headerBytes !== undefined ? { headerBytes } : {}),
        };
      });

      return classifyAndPlanDroppedFiles(inputs);
    },
  },

  // 19. ecbyts_inspect_edms_file_safety
  {
    name: 'ecbyts_inspect_edms_file_safety',
    title: 'Inspect EDMS Vault File Magic Bytes and Safety',
    description:
      'Inspects file magic bytes, declared MIME consistency, active script injection vectors, embedded Office macros, and executable masquerading for the EDMS document vault.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['filename', 'declaredMime'],
      properties: {
        filename: { type: 'string', description: 'Declared file name including extension.' },
        declaredMime: { type: 'string', description: 'Declared MIME type.' },
        contentUtf8: { type: 'string', description: 'UTF-8 text payload to inspect.' },
        contentBase64: { type: 'string', description: 'Base64-encoded binary payload to inspect.' },
        bytes: {
          type: 'array',
          description: 'Raw byte array (0..255) to inspect.',
          items: { type: 'integer', minimum: 0, maximum: 255 },
        },
        maxBytes: { type: 'integer', minimum: 1, description: 'Optional max payload byte threshold.' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Inspect EDMS Vault File Magic Bytes and Safety',
      'simulate_pure',
      true,
    ),
    handler: (args) => {
      const filename = readRequiredString(args, 'filename');
      const declaredMime = readRequiredString(args, 'declaredMime');
      const maxBytes = readOptionalFiniteNumber(args, 'maxBytes') ?? DEFAULT_VAULT_MAX_BYTES;

      let payloadBytes: Uint8Array;
      if (typeof args['contentUtf8'] === 'string') {
        payloadBytes = new TextEncoder().encode(args['contentUtf8']);
      } else if (typeof args['contentBase64'] === 'string') {
        payloadBytes = decodeBase64ToBytes(args['contentBase64'], 'contentBase64');
      } else if (args['bytes'] !== undefined) {
        payloadBytes = parseByteArrayInput(args['bytes'], 'bytes');
      } else {
        throw new McpToolParamsError(
          'Provide one of "contentUtf8", "contentBase64", or "bytes" to inspect file safety.',
          'contentUtf8',
        );
      }

      return inspectFileMagicAndSafety(filename, declaredMime, payloadBytes, maxBytes);
    },
  },

  // 20. ecbyts_list_guided_tours_and_courses
  {
    name: 'ecbyts_list_guided_tours_and_courses',
    title: 'List Interactive Guided Tours and LMS Courses',
    description:
      'Queries the 22 interactive guided tours catalog (filtered by audience, vertical, duration, or search text) and the 5 official LMS training tracks including the 12-module Corporate AI course.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        audience: {
          type: 'string',
          enum: ['engineer', 'executive', 'environmental_agency', 'auditor', 'ai_agent'],
        },
        vertical: {
          type: 'string',
          enum: [
            'contaminated_sites',
            'geotech_dams',
            'agro_carbon_mrv',
            'mining_aggregates',
            'occupational_ohs',
            'atmospheric_emissions',
            'forestry_biomass',
            'corporate_ai',
            'cross_vertical',
          ],
        },
        includeSecondaryVerticals: { type: 'boolean' },
        requires3dViewport: { type: 'boolean' },
        maxEstimatedMinutes: { type: 'number', minimum: 1 },
        searchQuery: { type: 'string' },
        courseId: { type: 'string', description: 'Optional official LMS track courseId filter.' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'List Interactive Guided Tours and LMS Courses',
      'read_only',
      true,
    ),
    handler: (args) => {
      const audienceRaw = readOptionalString(args, 'audience');
      if (audienceRaw !== undefined && !VALID_TOUR_AUDIENCES.has(audienceRaw)) {
        throw new McpToolParamsError(`Invalid tour audience "${audienceRaw}".`, 'audience');
      }
      const verticalRaw = readOptionalString(args, 'vertical');
      if (verticalRaw !== undefined && !VALID_TOUR_VERTICALS.has(verticalRaw)) {
        throw new McpToolParamsError(`Invalid tour vertical "${verticalRaw}".`, 'vertical');
      }

      const includeSecondaryVerticals = readOptionalBoolean(args, 'includeSecondaryVerticals');
      const requires3dViewport = readOptionalBoolean(args, 'requires3dViewport');
      const maxEstimatedMinutes = readOptionalFiniteNumber(args, 'maxEstimatedMinutes');
      const searchQuery = readOptionalString(args, 'searchQuery');

      const criteria: GuidedTourFilterCriteria = {
        ...(audienceRaw !== undefined ? { audience: audienceRaw as GuidedTourAudience } : {}),
        ...(verticalRaw !== undefined ? { vertical: verticalRaw as GuidedTourVertical } : {}),
        ...(includeSecondaryVerticals !== undefined ? { includeSecondaryVerticals } : {}),
        ...(requires3dViewport !== undefined ? { requires3dViewport } : {}),
        ...(maxEstimatedMinutes !== undefined ? { maxEstimatedMinutes } : {}),
        ...(searchQuery !== undefined ? { searchQuery } : {}),
      };

      const filteredTours = filterToursByAudienceOrVertical(criteria, GUIDED_TOURS_MANIFEST);
      const toursSummary = summarizeGuidedTourCatalog(filteredTours);

      const courseId = readOptionalString(args, 'courseId');
      const allTracks = listOfficialTracks();
      const matchedTracks =
        courseId !== undefined
          ? (() => {
              const found = getOfficialTrackById(courseId);
              return found !== undefined ? [found] : [];
            })()
          : allTracks;

      return {
        totalCatalogTours: GUIDED_TOURS_MANIFEST.length,
        matchedTourCount: filteredTours.length,
        toursSummary,
        tours: filteredTours.map((tour) => ({
          tourId: tour.tourId,
          audience: tour.audience,
          vertical: tour.vertical,
          estimatedMinutes: tour.estimatedMinutes,
          title: tour.defaultLocaleFallbackTitle,
          stepCount: tour.steps.length,
          requires3dViewport: tour.requires3dViewport,
          normativeRefs: tour.normativeRefs,
        })),
        totalOfficialCourses: allTracks.length,
        matchedCourseCount: matchedTracks.length,
        courses: matchedTracks.map((course) => ({
          courseId: course.courseId,
          version: course.version,
          title: course.title,
          subtitle: course.subtitle,
          language: course.language,
          difficulty: course.difficulty,
          workloadHours: course.workloadHours,
          moduleCount: course.modules.length,
          totalLessons: course.totalLessons,
          minPassingScorePct: course.minPassingScorePct,
        })),
      };
    },
  },

  // 21. ecbyts_add_twin_observation (PRIVILEGED: mutate_twin)
  {
    name: 'ecbyts_add_twin_observation',
    title: 'Add Analytical Observation to Digital Twin',
    description:
      'Appends a validated analytical observation to an active digital twin snapshot, evaluates CONAMA/CETESB thresholds, and recomputes ECBT/EIS scores. Requires explicit mutate_twin scope.',
    privilegeScope: 'mutate_twin',
    idempotent: false,
    inputSchema: {
      type: 'object',
      required: [
        'elementId',
        'campaignCode',
        'substanceKey',
        'matrix',
        'concentration',
        'unit',
      ],
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        id: { type: 'string', description: 'Optional explicit observation ID.' },
        elementId: { type: 'string', description: 'Existing 3D element ID in the target twin.' },
        campaignCode: { type: 'string', description: 'Sampling campaign identifier.' },
        sampledAtIso: { type: 'string', description: 'Optional ISO-8601 sampling timestamp.' },
        substanceKey: { type: 'string', description: 'Normative substance key (e.g., benzene).' },
        matrix: { type: 'string', enum: VALID_REGULATORY_MATRICES },
        concentration: { type: 'number', minimum: 0 },
        unit: { type: 'string', enum: ['ug/L', 'mg/kg'] },
        belowDetectionLimit: { type: 'boolean' },
        dataOrigin: {
          type: 'string',
          enum: VALID_OBSERVATION_DATA_ORIGINS,
          description:
            'Optional epistemic provenance of the observation (omit if unverified so INV-ORIG-008 stays fail-closed).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Add Analytical Observation to Digital Twin',
      'mutate_twin',
      false,
    ),
    handler: (args, context) => {
      const vertical = readOptionalString(args, 'vertical');
      const projectId = readOptionalString(args, 'projectId');
      if (vertical === undefined && projectId === undefined) {
        throw new McpToolParamsError(
          'Provide either "vertical" or "projectId" to identify the target twin.',
          'vertical',
        );
      }

      const snapshot = context.resolveSnapshot(vertical, projectId);
      const elementId = readRequiredString(args, 'elementId');
      const elementExists = snapshot.elements.some((el) => el.id === elementId);
      if (!elementExists) {
        throw new McpToolParamsError(
          `Element "${elementId}" does not exist in twin "${snapshot.projectId}".`,
          'elementId',
        );
      }

      const matrix = parseRegulatoryMatrix(args['matrix'], 'matrix');
      const unit = parseObservationUnit(args['unit'], 'unit');
      const concentration = readRequiredFiniteNumber(args, 'concentration');
      if (concentration < 0) {
        throw new McpToolParamsError(
          `Field "concentration" must be >= 0 (received ${concentration}).`,
          'concentration',
          'INVALID_CONCENTRATION',
        );
      }
      const belowDetectionLimit = readOptionalBoolean(args, 'belowDetectionLimit');
      if (belowDetectionLimit === true && concentration <= 0) {
        throw new McpToolParamsError(
          'Censored (<LD) observation must declare positive detection threshold (INV-ND-003).',
          'concentration',
        );
      }

      const expectedUnit = matrix === 'groundwater' ? 'ug/L' : 'mg/kg';
      if (unit !== expectedUnit) {
        throw new McpToolParamsError(
          `Dimensional mismatch (INV-DIM-001): matrix "${matrix}" requires unit "${expectedUnit}", received "${unit}".`,
          'unit',
        );
      }

      const obsId =
        readOptionalString(args, 'id') ??
        `obs-mcp-${snapshot.projectId}-${snapshot.observations.length + 1}`;
      if (snapshot.observations.some((existing) => existing.id === obsId)) {
        throw new McpToolParamsError(
          `Observation ID "${obsId}" already exists in twin "${snapshot.projectId}".`,
          'id',
        );
      }

      const dataOrigin = parseOptionalDataOrigin(
        args['dataOrigin'],
        'dataOrigin',
        VALID_OBSERVATION_DATA_ORIGIN_SET,
        VALID_OBSERVATION_DATA_ORIGINS,
      );

      const newObservation: AnalyticalObservation = {
        id: obsId,
        elementId,
        campaignCode: readRequiredString(args, 'campaignCode'),
        sampledAtIso: readOptionalString(args, 'sampledAtIso') ?? context.nowIso,
        substanceKey: readRequiredString(args, 'substanceKey'),
        matrix,
        concentration,
        unit,
        ...(belowDetectionLimit !== undefined ? { belowDetectionLimit } : {}),
        ...(dataOrigin !== undefined ? { dataOrigin } : {}),
      };

      const updatedSnapshot: TwinProjectSnapshot = {
        ...snapshot,
        updatedAtIso: context.nowIso,
        observations: [...snapshot.observations, newObservation],
      };
      context.updateSnapshot(updatedSnapshot);

      const allVerdicts = evaluateObservations(updatedSnapshot.observations);
      const observationVerdict = allVerdicts[allVerdicts.length - 1] ?? null;
      const licenseHealth = evaluateLicenseHealth(updatedSnapshot.conditions, context.nowIso);
      const updatedScoreReport = computeTwinScores(allVerdicts, licenseHealth);
      const l1Audit = evaluatePhysicalInvariantsL1(updatedSnapshot);

      return {
        mutated: true,
        projectId: updatedSnapshot.projectId,
        vertical: updatedSnapshot.vertical,
        observation: newObservation,
        verdict: observationVerdict,
        totalObservations: updatedSnapshot.observations.length,
        updatedAtIso: updatedSnapshot.updatedAtIso,
        updatedScoreReport,
        l1ViolatedCodes: l1Audit.checks
          .filter((c) => c.verdict === 'violated')
          .map((c) => c.code),
      };
    },
  },

  // 22. ecbyts_issue_iso14021_declaration (PRIVILEGED: custody_sign)
  {
    name: 'ecbyts_issue_iso14021_declaration',
    title: 'Issue First-Party ISO 14021 Environmental Self-Declaration',
    description:
      'Issues a first-party ISO 14021 environmental self-declaration (Autodeclaração ISO 14021) sealed with RFC 8785 JCS, SHA-256 and SHA3-256 digests, anti-greenwash verification, and L1 physical sealing gate. Requires explicit custody_sign scope.',
    privilegeScope: 'custody_sign',
    idempotent: false,
    inputSchema: {
      type: 'object',
      required: ['partitionId', 'claimText', 'declarant'],
      properties: {
        vertical: { type: 'string', enum: VALID_VERTICAL_IDS },
        projectId: { type: 'string' },
        partitionId: { type: 'string', description: 'Target partition identifier.' },
        claimText: {
          type: 'string',
          description: 'First-party ISO 14021 environmental self-declaration claim text.',
        },
        declarant: {
          type: 'object',
          required: ['name', 'council', 'registrationCode'],
          properties: {
            name: { type: 'string' },
            council: { type: 'string' },
            registrationCode: { type: 'string' },
            documentRef: { type: 'string' },
          },
          additionalProperties: false,
        },
        physicalSealingAllowed: {
          type: 'boolean',
          description: 'Optional override (cannot force true if L1 physical invariants fail).',
        },
        physicalSealingBlockReason: { type: 'string' },
        scopeBoundaryNote: { type: 'string' },
        sdgEvidences: { type: 'array', items: { type: 'object' } },
        evidenceDigests: { type: 'array', items: { type: 'string' } },
        customWhatItProves: { type: 'array', items: { type: 'string' } },
        issuedAtIso: { type: 'string' },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Issue First-Party ISO 14021 Environmental Self-Declaration',
      'custody_sign',
      false,
    ),
    handler: async (args, context) => {
      const vertical = readOptionalString(args, 'vertical');
      const projectId = readOptionalString(args, 'projectId');
      if (vertical === undefined && projectId === undefined) {
        throw new McpToolParamsError(
          'Provide either "vertical" or "projectId" to issue an ISO 14021 self-declaration.',
          'vertical',
        );
      }

      const snapshot = context.resolveSnapshot(vertical, projectId);
      const partitionId = readRequiredString(args, 'partitionId');
      const claimText = readRequiredString(args, 'claimText');

      const rawDeclarant = args['declarant'];
      if (!isPlainRecord(rawDeclarant)) {
        throw new McpToolParamsError(
          'Field "declarant" must be an object with name, council, and registrationCode.',
          'declarant',
        );
      }
      const documentRef = readOptionalString(rawDeclarant, 'documentRef');
      const declarant: DeclarationDeclarant = {
        name: readRequiredString(rawDeclarant, 'name'),
        council: readRequiredString(rawDeclarant, 'council'),
        registrationCode: readRequiredString(rawDeclarant, 'registrationCode'),
        ...(documentRef !== undefined ? { documentRef } : {}),
      };

      const verdicts = evaluateObservations(snapshot.observations);
      const licenseHealth = evaluateLicenseHealth(snapshot.conditions, context.nowIso);
      const scoreReport = computeTwinScores(verdicts, licenseHealth);
      const custodyEnvelopeV2 = await buildMultiDigestEnvelopeV2(snapshot);

      const violatedL1 = custodyEnvelopeV2.invariantsL1
        .filter((check) => check.verdict === 'violated')
        .map((check) => check.code);
      const l1AllowsSealing = violatedL1.length === 0;
      const requestedSealing = readOptionalBoolean(args, 'physicalSealingAllowed');
      const effectivePhysicalSealingAllowed =
        l1AllowsSealing && requestedSealing !== false;

      const explicitBlockReason = readOptionalString(args, 'physicalSealingBlockReason');
      const physicalSealingBlockReason =
        explicitBlockReason ??
        (!l1AllowsSealing
          ? `L1 physical invariant violation(s): ${violatedL1.join(', ')}`
          : undefined);

      const sdgEvidences: SdgEvidenceLink[] = [];
      if (args['sdgEvidences'] !== undefined) {
        for (const [idx, entry] of readRequiredArray(args, 'sdgEvidences').entries()) {
          if (!isPlainRecord(entry)) {
            throw new McpToolParamsError(
              `sdgEvidences[${idx}] must be an object.`,
              'sdgEvidences',
            );
          }
          const targetCode = readOptionalString(entry, 'targetCode');
          const evidenceSha256 = readOptionalString(entry, 'evidenceSha256');
          const verified = readOptionalBoolean(entry, 'verified');
          sdgEvidences.push({
            sdgNumber: readRequiredFiniteNumber(entry, 'sdgNumber'),
            ...(targetCode !== undefined ? { targetCode } : {}),
            evidenceRef: readRequiredString(entry, 'evidenceRef'),
            ...(evidenceSha256 !== undefined ? { evidenceSha256 } : {}),
            ...(verified !== undefined ? { verified } : {}),
          });
        }
      }

      const extraDigests: string[] = [];
      if (args['evidenceDigests'] !== undefined) {
        for (const [idx, item] of readRequiredArray(args, 'evidenceDigests').entries()) {
          if (typeof item !== 'string' || item.trim().length === 0) {
            throw new McpToolParamsError(
              `evidenceDigests[${idx}] must be a non-empty string.`,
              'evidenceDigests',
            );
          }
          extraDigests.push(item.trim());
        }
      }

      const customWhatItProves: string[] = [];
      if (args['customWhatItProves'] !== undefined) {
        for (const [idx, item] of readRequiredArray(args, 'customWhatItProves').entries()) {
          if (typeof item !== 'string' || item.trim().length === 0) {
            throw new McpToolParamsError(
              `customWhatItProves[${idx}] must be a non-empty string.`,
              'customWhatItProves',
            );
          }
          customWhatItProves.push(item.trim());
        }
      }

      const scopeBoundaryNote = readOptionalString(args, 'scopeBoundaryNote');
      const issuedAtIso = readOptionalString(args, 'issuedAtIso') ?? context.nowIso;

      const declarationResult = await buildIso14021PartitionDeclaration({
        partitionId,
        projectId: snapshot.projectId,
        projectTitle: snapshot.title,
        claimText,
        snapshot,
        physicalSealingAllowed: effectivePhysicalSealingAllowed,
        ...(physicalSealingBlockReason !== undefined ? { physicalSealingBlockReason } : {}),
        declarant,
        ringsInput: {
          eisScore5: scoreReport.eisScore5,
          vetoTriggered: scoreReport.eisAxes.vetoTriggered,
          totalGridCells: 25,
          logicalShadowCells: custodyEnvelopeV2.logicalShadowCells,
          sdgEvidences,
        },
        evidenceDigests: [custodyEnvelopeV2.digests['sha-256'], ...extraDigests],
        ...(customWhatItProves.length > 0 ? { customWhatItProves } : {}),
        ...(scopeBoundaryNote !== undefined ? { scopeBoundaryNote } : {}),
        issuedAtIso,
      });

      if (declarationResult.ok) {
        context.recordIssuedDeclaration(declarationResult.declaration);
        return {
          issued: true,
          claimStandard: 'ISO-14021-Self-Declared',
          declaration: declarationResult.declaration,
          antiGreenwash: declarationResult.antiGreenwash,
          custodyEnvelopeV2,
        };
      }

      return {
        issued: false,
        claimStandard: 'ISO-14021-Self-Declared',
        refusal: declarationResult,
        custodyEnvelopeV2,
      };
    },
  },

  // 23. list_models (Legacy Hosted Read Compatibility)
  {
    name: 'list_models',
    title: 'List Accessible Digital Twin Models',
    description:
      'Lists all digital twin models currently loaded in the caller tenant MCP workspace with element, observation, and campaign summaries.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'Maximum number of models to return (1..50, default 25).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('List Accessible Digital Twin Models', 'read_only', true),
    handler: (args, context) => {
      const limit = readBoundedInteger(args, 'limit', 1, 50, 25);
      const snapshots = context.listSnapshots();
      return {
        total: snapshots.length,
        limit,
        models: snapshots.slice(0, limit).map((snap) => {
          const campaigns = extractUniqueCampaignCodes(snap);
          return {
            id: snap.projectId,
            name: snap.title,
            vertical: snap.vertical,
            updatedAtIso: snap.updatedAtIso,
            elementCount: snap.elements.length,
            observationCount: snap.observations.length,
            campaignCount: campaigns.length,
            campaigns,
          };
        }),
      };
    },
  },

  // 24. get_model_summary (Legacy Hosted Read Compatibility)
  {
    name: 'get_model_summary',
    title: 'Get Digital Twin Model Summary',
    description:
      'Returns spatial element counts by family, analytical observation totals, monitoring campaigns, CRS EPSG, and license condition count for a single accessible digital twin model.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Get Digital Twin Model Summary', 'read_only', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const elementsByFamily: Record<string, number> = {};
      for (const el of snapshot.elements) {
        elementsByFamily[el.family] = (elementsByFamily[el.family] ?? 0) + 1;
      }
      const campaigns = extractUniqueCampaignCodes(snapshot);
      return {
        modelId: snapshot.projectId,
        name: snapshot.title,
        vertical: snapshot.vertical,
        crsEpsg: snapshot.crsEpsg,
        updatedAtIso: snapshot.updatedAtIso,
        elementCount: snapshot.elements.length,
        elementsByFamily,
        observationCount: snapshot.observations.length,
        campaignCount: campaigns.length,
        campaigns,
        licenseConditionCount: snapshot.conditions.length,
      };
    },
  },

  // 25. get_elements (Legacy Hosted Read Compatibility)
  {
    name: 'get_elements',
    title: 'List Digital Twin Spatial Elements',
    description:
      'Lists 3D spatial elements (monitoring wells, soil strata, receptors, structures, sensors) of an accessible digital twin model with optional family filter and bounded limit.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        family: {
          type: 'string',
          description: 'Optional element family filter (e.g., monitoring_well, soil_stratum).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 200,
          description: 'Maximum elements to return (1..200, default 100).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('List Digital Twin Spatial Elements', 'read_only', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const familyFilter = readOptionalString(args, 'family')?.toLowerCase();
      const limit = readBoundedInteger(args, 'limit', 1, 200, 100);

      const obsCountByElementId = new Map<string, number>();
      for (const obs of snapshot.observations) {
        obsCountByElementId.set(obs.elementId, (obsCountByElementId.get(obs.elementId) ?? 0) + 1);
      }

      const filtered = snapshot.elements.filter(
        (el) => familyFilter === undefined || el.family.toLowerCase() === familyFilter,
      );

      return {
        modelId: snapshot.projectId,
        total: filtered.length,
        elements: filtered.slice(0, limit).map((el) => ({
          id: el.id,
          label: el.label,
          family: el.family,
          partitionId: el.partitionId,
          x: el.position.x,
          y: el.position.y,
          z: el.position.z,
          observationCount: obsCountByElementId.get(el.id) ?? 0,
        })),
      };
    },
  },

  // 26. get_observations (Legacy Hosted Read Compatibility)
  {
    name: 'get_observations',
    title: 'List Analytical Observations',
    description:
      'Lists analytical laboratory and field observations for an accessible digital twin model, supporting filters by elementId, parameter or substanceKey (including CAS/alias resolution), campaignCode, and bounded limit.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        elementId: {
          type: 'string',
          description: 'Optional spatial element / monitoring well identifier.',
        },
        parameter: {
          type: 'string',
          description: 'Optional substance name, alias, or CAS number.',
        },
        substanceKey: {
          type: 'string',
          description: 'Optional canonical substance key, name, or CAS number.',
        },
        campaignCode: {
          type: 'string',
          description: 'Optional monitoring campaign code.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 500,
          description: 'Maximum observations to return (1..500, default 200).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('List Analytical Observations', 'read_only', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const elementIdFilter = readOptionalString(args, 'elementId');
      const substanceFilter =
        readOptionalString(args, 'substanceKey') ?? readOptionalString(args, 'parameter');
      const campaignFilter = readOptionalString(args, 'campaignCode');
      const limit = readBoundedInteger(args, 'limit', 1, 500, 200);

      const filtered = snapshot.observations.filter((obs) => {
        if (elementIdFilter !== undefined && obs.elementId !== elementIdFilter) {
          return false;
        }
        if (campaignFilter !== undefined && obs.campaignCode !== campaignFilter) {
          return false;
        }
        if (substanceFilter !== undefined && !matchesSubstanceQuery(obs.substanceKey, substanceFilter)) {
          return false;
        }
        return true;
      });

      return {
        modelId: snapshot.projectId,
        total: filtered.length,
        observations: filtered.slice(0, limit).map((obs) => ({
          id: obs.id,
          elementId: obs.elementId,
          campaignCode: obs.campaignCode,
          sampledAtIso: obs.sampledAtIso,
          substanceKey: obs.substanceKey,
          canonicalSubstanceKey: resolveNormativeSubstanceKey(obs.substanceKey) ?? obs.substanceKey,
          matrix: obs.matrix,
          concentration: obs.concentration,
          unit: obs.unit,
          belowDetectionLimit: obs.belowDetectionLimit === true,
        })),
      };
    },
  },

  // 27. list_campaigns (SPEC_MCP_CONNECTOR_001 RF-3)
  {
    name: 'list_campaigns',
    title: 'List Monitoring Campaigns',
    description:
      'Groups analytical observations of an accessible digital twin model by campaignCode in chronological order, reporting observation counts, distinct stations, substances, and sampling date bounds.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('List Monitoring Campaigns', 'read_only', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const byCampaign = new Map<
        string,
        {
          readonly campaignCode: string;
          observationCount: number;
          readonly distinctElements: Set<string>;
          readonly substances: Set<string>;
          firstSampledAtIso: string;
          lastSampledAtIso: string;
        }
      >();

      for (const obs of snapshot.observations) {
        const code = obs.campaignCode.trim() || 'UNSPECIFIED';
        const existing = byCampaign.get(code);
        if (existing === undefined) {
          byCampaign.set(code, {
            campaignCode: code,
            observationCount: 1,
            distinctElements: new Set([obs.elementId]),
            substances: new Set([resolveNormativeSubstanceKey(obs.substanceKey) ?? obs.substanceKey]),
            firstSampledAtIso: obs.sampledAtIso,
            lastSampledAtIso: obs.sampledAtIso,
          });
        } else {
          existing.observationCount += 1;
          existing.distinctElements.add(obs.elementId);
          existing.substances.add(resolveNormativeSubstanceKey(obs.substanceKey) ?? obs.substanceKey);
          if (obs.sampledAtIso < existing.firstSampledAtIso) {
            existing.firstSampledAtIso = obs.sampledAtIso;
          }
          if (obs.sampledAtIso > existing.lastSampledAtIso) {
            existing.lastSampledAtIso = obs.sampledAtIso;
          }
        }
      }

      const ordered = Array.from(byCampaign.values())
        .sort((a, b) => {
          if (a.firstSampledAtIso !== b.firstSampledAtIso) {
            return a.firstSampledAtIso.localeCompare(b.firstSampledAtIso);
          }
          return a.campaignCode.localeCompare(b.campaignCode);
        })
        .map((entry) => ({
          campaignCode: entry.campaignCode,
          observationCount: entry.observationCount,
          distinctElementCount: entry.distinctElements.size,
          substances: Array.from(entry.substances).sort(),
          firstSampledAtIso: entry.firstSampledAtIso,
          lastSampledAtIso: entry.lastSampledAtIso,
        }));

      return {
        modelId: snapshot.projectId,
        totalCampaigns: ordered.length,
        campaigns: ordered,
      };
    },
  },

  // 28. check_exceedances (SPEC_MCP_CONNECTOR_001 RF-3)
  {
    name: 'check_exceedances',
    title: 'Check Normative Exceedances & Group Sums',
    description:
      'Evaluates digital twin observations against the full 90-substance CONAMA 420 / CETESB DD 125 normative catalog and all 4 statutory groundwater isomer/metabolite group sums.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        jurisdiction: {
          type: 'string',
          enum: ['cetesb_dd125', 'conama_420', 'strictest'],
          description: 'Regulatory jurisdiction table (default "strictest").',
        },
        campaignCode: {
          type: 'string',
          description: 'Optional campaignCode filter.',
        },
        includeCompliant: {
          type: 'boolean',
          description: 'When true, includes compliant verdicts in exceedances array (default false).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Check Normative Exceedances & Group Sums', 'simulate_pure', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const rawJurisdiction = readOptionalString(args, 'jurisdiction') ?? 'strictest';
      if (
        rawJurisdiction !== 'cetesb_dd125' &&
        rawJurisdiction !== 'conama_420' &&
        rawJurisdiction !== 'strictest'
      ) {
        throw new McpToolParamsError(
          `Field "jurisdiction" must be "cetesb_dd125", "conama_420", or "strictest".`,
          'jurisdiction',
        );
      }
      const jurisdiction: NormativeJurisdictionId = rawJurisdiction;
      const campaignCode = readOptionalString(args, 'campaignCode');
      const includeCompliant = readOptionalBoolean(args, 'includeCompliant') ?? false;

      const scopedObservations =
        campaignCode !== undefined
          ? snapshot.observations.filter((obs) => obs.campaignCode === campaignCode)
          : snapshot.observations;

      const verdicts = evaluateObservations(scopedObservations, NORMATIVE_CRITERIA, { jurisdiction });
      const groupSumEvaluations = evaluateNormativeGroupSums(scopedObservations, { jurisdiction });

      let exceedanceCount = 0;
      let alertCount = 0;
      for (const verdict of verdicts) {
        if (verdict.status === 'exceeded_vi') {
          exceedanceCount += 1;
        } else if (verdict.status === 'alert_vp') {
          alertCount += 1;
        }
      }

      const groupSumExceedanceCount = groupSumEvaluations.filter(
        (gs) => gs.status === 'exceeded_vi',
      ).length;

      const exceedances = includeCompliant
        ? [...verdicts]
        : verdicts.filter((verdict) => verdict.status !== 'compliant');

      return {
        modelId: snapshot.projectId,
        jurisdiction,
        campaignCode: campaignCode ?? null,
        catalogVersion: NORMATIVE_CATALOG_EDITION.catalogVersion,
        totalEvaluated: verdicts.length,
        exceedanceCount,
        alertCount,
        groupSumExceedanceCount,
        exceedances,
        groupSumEvaluations,
      };
    },
  },

  // 29. ecbyts_query_spatial_point (Spatial IDW 3D Compatibility)
  {
    name: 'ecbyts_query_spatial_point',
    title: 'Query Spatial Concentration at 3D Point',
    description:
      'Interpolates concentration at a 3D target point using deterministic 3D Inverse Distance Weighting (IDW) strictly from located homogeneous observations of the same substance, matrix, and campaign; fails honestly when fewer than 3 located samples exist.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['substanceKey', 'x', 'y'],
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        substanceKey: {
          type: 'string',
          description: 'Substance key, name, or CAS number.',
        },
        matrix: {
          type: 'string',
          enum: VALID_REGULATORY_MATRICES,
          description: 'Optional regulatory matrix filter.',
        },
        campaignCode: {
          type: 'string',
          description: 'Optional campaignCode filter.',
        },
        x: { type: 'number', description: 'Target X coordinate (meters).' },
        y: { type: 'number', description: 'Target Y coordinate (meters).' },
        z: { type: 'number', description: 'Optional target Z elevation/depth (meters).' },
        power: {
          type: 'number',
          minimum: 0.5,
          maximum: 6,
          description: 'IDW distance exponent (default 2).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Query Spatial Concentration at 3D Point', 'simulate_pure', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const substanceKey = readRequiredString(args, 'substanceKey');
      const rawMatrix = args['matrix'];
      const requestedMatrix =
        rawMatrix !== undefined && rawMatrix !== null
          ? parseRegulatoryMatrix(rawMatrix, 'matrix')
          : undefined;
      const requestedCampaign = readOptionalString(args, 'campaignCode');
      const x = readRequiredFiniteNumber(args, 'x');
      const y = readRequiredFiniteNumber(args, 'y');
      const zOpt = readOptionalFiniteNumber(args, 'z');
      const power = readOptionalFiniteNumber(args, 'power') ?? 2;
      if (power < 0.5 || power > 6) {
        throw new McpToolParamsError('Field "power" must be between 0.5 and 6.', 'power');
      }

      const cohort = collectHomogeneousLocatedCohort(
        snapshot,
        substanceKey,
        requestedMatrix,
        requestedCampaign,
      );

      if (cohort.samples.length < 3 || cohort.resolvedMatrix === null || cohort.canonicalUnit === null) {
        return {
          available: false,
          reason: 'INSUFFICIENT_COMPATIBLE_SAMPLES',
          modelId: snapshot.projectId,
          substanceKey: cohort.canonicalSubstanceKey,
          matrix: cohort.resolvedMatrix,
          campaignCode: cohort.resolvedCampaignCode,
          sampleCount: cohort.samples.length,
          minimumRequired: 3,
        };
      }

      const meanZ =
        cohort.samples.reduce((acc, sample) => acc + sample.point.z, 0) / cohort.samples.length;
      const targetPoint: SpatialPoint3D = {
        x,
        y,
        z: zOpt ?? Number(meanZ.toFixed(4)),
      };

      const estimatedRaw = interpolateIdw3D(
        cohort.samples.map((sample) => ({ point: sample.point, value: sample.value })),
        targetPoint,
        power,
      );

      let nearest = cohort.samples[0]!;
      let nearestDist3D = Number.POSITIVE_INFINITY;
      let nearestDist2D = Number.POSITIVE_INFINITY;
      for (const sample of cohort.samples) {
        const d3 = Math.hypot(
          sample.point.x - targetPoint.x,
          sample.point.y - targetPoint.y,
          sample.point.z - targetPoint.z,
        );
        if (d3 < nearestDist3D) {
          nearestDist3D = d3;
          nearestDist2D = Math.hypot(sample.point.x - targetPoint.x, sample.point.y - targetPoint.y);
          nearest = sample;
        }
      }

      return {
        available: true,
        modelId: snapshot.projectId,
        substanceKey: cohort.canonicalSubstanceKey,
        matrix: cohort.resolvedMatrix,
        campaignCode: cohort.resolvedCampaignCode,
        unit: cohort.canonicalUnit,
        method: 'idw_3d',
        power,
        targetPoint,
        estimatedConcentration: Number(estimatedRaw.toPrecision(10)),
        sampleCount: cohort.samples.length,
        censoredSampleCount: cohort.censoredSampleCount,
        nearestWell: {
          elementId: nearest.elementId,
          label: nearest.label,
          distance3DM: Number(nearestDist3D.toFixed(4)),
          horizontalDistanceM: Number(nearestDist2D.toFixed(4)),
          observedConcentration: nearest.value,
        },
        provenance: {
          tier: 'CHECKED',
          engine: 'src/domain/environmentalCalc.ts::interpolateIdw3D',
          sourceObservationIds: cohort.samples.map((sample) => sample.observationId),
          sourceElementIds: cohort.samples.map((sample) => sample.elementId),
        },
      };
    },
  },

  // 30. ecbyts_compute_plume_volume (3D Kriging + Voxel Plume Cubage Compatibility)
  {
    name: 'ecbyts_compute_plume_volume',
    title: 'Compute 3D Plume Voxel Cubage & Mass',
    description:
      'Computes adaptive 3D Ordinary Kriging plume cubage, Logical Shadow Zone volume (INV-KRIG-006), and dissolved/adsorbed contaminant mass from real located homogeneous samples; fails honestly when fewer than 3 located samples exist.',
    privilegeScope: 'simulate_pure',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['substanceKey'],
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        substanceKey: {
          type: 'string',
          description: 'Substance key, name, or CAS number.',
        },
        matrix: {
          type: 'string',
          enum: VALID_REGULATORY_MATRICES,
          description: 'Optional regulatory matrix filter.',
        },
        campaignCode: {
          type: 'string',
          description: 'Optional campaignCode filter.',
        },
        thresholdConcentration: {
          type: 'number',
          minimum: 0.000001,
          description: 'Optional custom VI threshold concentration (> 0); defaults to normative VI.',
        },
        effectivePorosity: {
          type: 'number',
          minimum: 0.01,
          maximum: 1,
          description: 'Effective porosity for groundwater mass cubage (0.01..1, default 0.25).',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Compute 3D Plume Voxel Cubage & Mass', 'simulate_pure', true),
    handler: (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const substanceKey = readRequiredString(args, 'substanceKey');
      const rawMatrix = args['matrix'];
      const requestedMatrix =
        rawMatrix !== undefined && rawMatrix !== null
          ? parseRegulatoryMatrix(rawMatrix, 'matrix')
          : undefined;
      const requestedCampaign = readOptionalString(args, 'campaignCode');
      const thresholdOverride = readOptionalFiniteNumber(args, 'thresholdConcentration');
      if (thresholdOverride !== undefined && thresholdOverride <= 0) {
        throw new McpToolParamsError(
          'Field "thresholdConcentration" must be > 0.',
          'thresholdConcentration',
        );
      }
      const effectivePorosity = readOptionalFiniteNumber(args, 'effectivePorosity');
      if (effectivePorosity !== undefined && (effectivePorosity <= 0 || effectivePorosity > 1)) {
        throw new McpToolParamsError(
          'Field "effectivePorosity" must be in (0, 1].',
          'effectivePorosity',
        );
      }

      const cohort = collectHomogeneousLocatedCohort(
        snapshot,
        substanceKey,
        requestedMatrix,
        requestedCampaign,
      );

      if (cohort.samples.length < 3 || cohort.resolvedMatrix === null || cohort.canonicalUnit === null) {
        return {
          available: false,
          reason: 'INSUFFICIENT_COMPATIBLE_SAMPLES',
          modelId: snapshot.projectId,
          substanceKey: cohort.canonicalSubstanceKey,
          matrix: cohort.resolvedMatrix,
          campaignCode: cohort.resolvedCampaignCode,
          sampleCount: cohort.samples.length,
          minimumRequired: 3,
        };
      }

      const criterion = getNormativeCriterion(
        cohort.canonicalSubstanceKey,
        cohort.resolvedMatrix,
        'strictest',
      );
      const vi = thresholdOverride ?? criterion?.vi ?? null;
      if (vi === null || !Number.isFinite(vi) || vi <= 0) {
        throw new McpToolParamsError(
          `No normative VI threshold available for "${cohort.canonicalSubstanceKey}" in "${cohort.resolvedMatrix}". Provide a positive "thresholdConcentration".`,
          'thresholdConcentration',
        );
      }
      const vp =
        thresholdOverride !== undefined
          ? null
          : criterion?.vp !== undefined && criterion.vp !== null && criterion.vp <= vi
            ? criterion.vp
            : null;

      const geoSamples: GeostatisticalSample3D[] = cohort.samples.map((sample) => ({
        id: sample.observationId,
        point: sample.point,
        value: sample.value,
      }));
      const fittedVariogram = fitVariogramParameters(geoSamples, 'spherical');

      let minX = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      let minZ = Number.POSITIVE_INFINITY;
      let maxZ = Number.NEGATIVE_INFINITY;
      for (const sample of cohort.samples) {
        if (sample.point.x < minX) minX = sample.point.x;
        if (sample.point.x > maxX) maxX = sample.point.x;
        if (sample.point.y < minY) minY = sample.point.y;
        if (sample.point.y > maxY) maxY = sample.point.y;
        if (sample.point.z < minZ) minZ = sample.point.z;
        if (sample.point.z > maxZ) maxZ = sample.point.z;
      }

      const rawSpanX = maxX - minX;
      const rawSpanY = maxY - minY;
      const rawSpanZ = maxZ - minZ;
      const spanX = Math.max(rawSpanX, 20);
      const spanY = Math.max(rawSpanY, 20);
      const spanZ = Math.max(rawSpanZ, 4);
      const centerX = (minX + maxX) * 0.5;
      const centerY = (minY + maxY) * 0.5;
      const centerZ = (minZ + maxZ) * 0.5;
      const paddedSpanX = spanX * 1.2;
      const paddedSpanY = spanY * 1.2;
      const paddedSpanZ = spanZ * 1.2;

      const nx = 6;
      const ny = 6;
      const nz = 3;
      const gridSpec = {
        originX: centerX - paddedSpanX * 0.5,
        originY: centerY - paddedSpanY * 0.5,
        originZ: centerZ - paddedSpanZ * 0.5,
        dxM: paddedSpanX / nx,
        dyM: paddedSpanY / ny,
        dzM: paddedSpanZ / nz,
        nx,
        ny,
        nz,
      };

      const supportRadiusM = Math.max(
        28,
        fittedVariogram.rangeM,
        0.5 * Math.hypot(spanX, spanY),
      );

      const voxelGrid = buildVoxelGridCells(
        gridSpec,
        (cx, cy, cz) => {
          const kriging = solveOrdinaryKriging3D(
            geoSamples,
            { x: cx, y: cy, z: cz },
            fittedVariogram,
          );
          return {
            concentration: Math.max(0, kriging.estimate),
            shadowed: kriging.nearestSampleDistanceM > supportRadiusM,
          };
        },
        { vp, vi },
      );

      const mediumParams: VoxelMediumParams =
        cohort.resolvedMatrix === 'groundwater'
          ? {
              medium: 'groundwater',
              ...(effectivePorosity !== undefined ? { effectivePorosity } : {}),
            }
          : { medium: 'soil' };

      const cubage = computeGacCubageAndMass(voxelGrid.cells, voxelGrid.cellVolumeM3, mediumParams);
      const spatialMoments = computePlumeSpatialMoments(
        voxelGrid.cells,
        voxelGrid.cellVolumeM3,
        mediumParams,
      );

      return {
        available: true,
        modelId: snapshot.projectId,
        substanceKey: cohort.canonicalSubstanceKey,
        matrix: cohort.resolvedMatrix,
        campaignCode: cohort.resolvedCampaignCode,
        unit: cohort.canonicalUnit,
        sampleCount: cohort.samples.length,
        censoredSampleCount: cohort.censoredSampleCount,
        thresholds: {
          vp,
          vi,
          source:
            thresholdOverride !== undefined
              ? 'caller_override'
              : (criterion?.normativeSource ?? 'normative_catalog'),
        },
        variogram: {
          model: fittedVariogram.model,
          nugget: fittedVariogram.nugget,
          sill: fittedVariogram.sill,
          rangeM: fittedVariogram.rangeM,
          rmse: fittedVariogram.rmse,
        },
        gridSpec: voxelGrid.spec,
        cubage,
        spatialMoments,
        provenance: {
          tier: 'CHECKED',
          engines: [
            'src/domain/geostatisticsKriging3D.ts::fitVariogramParameters',
            'src/domain/geostatisticsKriging3D.ts::solveOrdinaryKriging3D',
            'src/domain/voxelPlumeCubage.ts::buildVoxelGridCells',
            'src/domain/voxelPlumeCubage.ts::computeGacCubageAndMass',
            'src/domain/voxelPlumeCubage.ts::computePlumeSpatialMoments',
          ],
        },
      };
    },
  },

  // 31. ecbyts_verify_seal_custody (Custody & L1 Physical Invariants Compatibility)
  {
    name: 'ecbyts_verify_seal_custody',
    title: 'Verify .ecbt v2 Custody & L1 Physical Invariants',
    description:
      'Recomputes the canonical RFC 8785 JCS SHA-256 and SHA3-256 digests and verifies Level-1 physical invariants for an accessible digital twin model or supplied snapshot.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
        snapshot: {
          type: 'object',
          description: 'Optional inline TwinProjectSnapshot payload to verify.',
        },
        expectedSha256: {
          type: 'string',
          description: 'Optional expected 64-char hex SHA-256 digest to compare against.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Verify .ecbt v2 Custody & L1 Physical Invariants',
      'read_only',
      true,
    ),
    handler: async (args, context) => {
      const snapshot =
        args['snapshot'] !== undefined
          ? resolveSnapshotFromArgs(args, context)
          : resolveModelSnapshotById(args, context);
      const expectedSha256 = readOptionalString(args, 'expectedSha256')?.toLowerCase();

      const l1 = evaluatePhysicalInvariantsL1(snapshot);
      const envelope = await buildMultiDigestEnvelopeV2(snapshot);
      const failedInvariantCodes = l1.checks
        .filter((check) => check.verdict === 'violated')
        .map((check) => check.code);
      const l1Passed = failedInvariantCodes.length === 0;
      const digestMatched =
        expectedSha256 !== undefined ? envelope.digests['sha-256'] === expectedSha256 : undefined;
      const verified = l1Passed && (digestMatched ?? true);

      return {
        modelId: snapshot.projectId,
        verified,
        canonicalSha256: envelope.digests['sha-256'],
        canonicalSha3_256: envelope.digests['sha3-256'],
        ...(digestMatched !== undefined ? { expectedSha256Matched: digestMatched } : {}),
        containerSchema: envelope.containerSchema,
        canonicalization: envelope.canonicalization,
        l1Passed,
        physicalSealingAllowed: l1.physicalSealingAllowed,
        failedInvariantCodes,
        logicalShadowCells: l1.logicalShadowCells,
        checks: l1.checks,
        normativeEdition: NORMATIVE_CATALOG_EDITION,
      };
    },
  },

  // 32. ecbyts_build_reproducible_manifest (Deterministic Reproducible Manifest Compatibility)
  {
    name: 'ecbyts_build_reproducible_manifest',
    title: 'Build Reproducible Engineering Manifest',
    description:
      'Builds a deterministic RFC 8785 JCS SHA-256 engineering manifest summarizing model identity, CRS EPSG, element and observation counts, monitoring campaigns, and normative catalog edition.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      properties: {
        modelId: {
          type: 'string',
          description: 'Accessible digital twin model identifier.',
        },
        projectId: {
          type: 'string',
          description: 'Optional alias for modelId.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations('Build Reproducible Engineering Manifest', 'read_only', true),
    handler: async (args, context) => {
      const snapshot = resolveModelSnapshotById(args, context);
      const envelope = await buildMultiDigestEnvelopeV2(snapshot);
      const campaigns = extractUniqueCampaignCodes(snapshot);

      return {
        manifestSchema: 'ecbt.reproducible-manifest/1.0.0',
        modelId: snapshot.projectId,
        title: snapshot.title,
        vertical: snapshot.vertical,
        crsEpsg: snapshot.crsEpsg,
        updatedAtIso: snapshot.updatedAtIso,
        elementCount: snapshot.elements.length,
        observationCount: snapshot.observations.length,
        conditionCount: snapshot.conditions.length,
        campaigns,
        normativeCatalogEdition: NORMATIVE_CATALOG_EDITION,
        canonicalization: envelope.canonicalization,
        canonicalSha256: envelope.digests['sha-256'],
        canonicalSha3_256: envelope.digests['sha3-256'],
      };
    },
  },

  // 33. ecbyts_route_hybrid_inference (Deterministic Solver Routing Compatibility)
  {
    name: 'ecbyts_route_hybrid_inference',
    title: 'Route Engineering Task to Verified Deterministic Solvers',
    description:
      'Deterministically routes an environmental or occupational engineering task description to verified deterministic MCP tools, physical solver modules, and Lean 4.36.0 / Z3 formal verifiers while enforcing llmForFinalNumbers = false.',
    privilegeScope: 'read_only',
    idempotent: true,
    inputSchema: {
      type: 'object',
      required: ['taskDescription'],
      properties: {
        taskDescription: {
          type: 'string',
          description: 'Plain-language engineering task description to route.',
        },
        domainCategory: {
          type: 'string',
          enum: VALID_HYBRID_ROUTING_CATEGORIES,
          description: 'Optional explicit domain category override.',
        },
      },
      additionalProperties: false,
    },
    annotations: makeAnnotations(
      'Route Engineering Task to Verified Deterministic Solvers',
      'read_only',
      true,
    ),
    handler: (args) => {
      const taskDescription = readRequiredString(args, 'taskDescription');
      const explicitCategory = readOptionalString(args, 'domainCategory');

      let selectedRule: HybridSolverRouteRule | undefined;
      let matchedKeywords: string[] = [];
      let routingBasis: 'explicit_domain_category' | 'deterministic_keyword_match' | 'default_normative_triage' =
        'default_normative_triage';

      if (explicitCategory !== undefined) {
        selectedRule = HYBRID_SOLVER_ROUTING_TABLE.find(
          (rule) => rule.domainCategory === explicitCategory,
        );
        if (selectedRule === undefined) {
          throw new McpToolParamsError(
            `Unknown domainCategory "${explicitCategory}". Valid categories: ${VALID_HYBRID_ROUTING_CATEGORIES.join(', ')}.`,
            'domainCategory',
          );
        }
        routingBasis = 'explicit_domain_category';
      } else {
        const foldedTask = foldForRouting(taskDescription);
        let bestScore = 0;
        for (const rule of HYBRID_SOLVER_ROUTING_TABLE) {
          const hits = rule.keywords.filter((kw) => foldedTask.includes(kw));
          if (hits.length > bestScore) {
            bestScore = hits.length;
            selectedRule = rule;
            matchedKeywords = hits;
          }
        }
        if (selectedRule !== undefined && bestScore > 0) {
          routingBasis = 'deterministic_keyword_match';
        } else {
          selectedRule = HYBRID_SOLVER_ROUTING_TABLE[HYBRID_SOLVER_ROUTING_TABLE.length - 1]!;
          routingBasis = 'default_normative_triage';
        }
      }

      return {
        llmForFinalNumbers: false as const,
        provenancePolicy:
          'LLM orchestrates tool calls and plain-language explanations; every quantitative engineering figure MUST come from verified deterministic solvers and formal verifiers.',
        matchedDomainCategory: selectedRule.domainCategory,
        routingBasis,
        matchedKeywords,
        recommendedMcpTools: [...selectedRule.mcpTools],
        recommendedSolverModules: [...selectedRule.solverModules],
        primarySolverExports: [...selectedRule.primaryExportNames],
        formalVerifiers: {
          l1PhysicalInvariantsTool: 'ecbyts_evaluate_physical_invariants_l1',
          l2SmtZ3Tool: 'ecbyts_verify_smt_rational_l2',
          l2Lean4Tool: 'ecbyts_emit_lean4_normative_bundle',
          leanToolchain: 'Lean 4.36.0',
          smtLogic: 'QF_LRA',
        },
        normativeCatalogEdition: NORMATIVE_CATALOG_EDITION.catalogVersion,
      };
    },
  },
];

export const ECBYTS_MCP_TOOLS_CATALOG: readonly EcbytsMcpToolDefinition[] = Object.freeze(
  RAW_MCP_TOOLS.map((tool) => Object.freeze(tool)),
);

export const MCP_TOOL_COUNT: number = ECBYTS_MCP_TOOLS_CATALOG.length;

const TOOLS_BY_NAME: ReadonlyMap<string, EcbytsMcpToolDefinition> = new Map(
  ECBYTS_MCP_TOOLS_CATALOG.map((tool) => [tool.name, tool]),
);

export function getMcpToolByName(name: string): EcbytsMcpToolDefinition | undefined {
  return TOOLS_BY_NAME.get(name.trim());
}

export function listMcpToolsByScope(
  scope: McpPrivilegeScope,
): readonly EcbytsMcpToolDefinition[] {
  return Object.freeze(ECBYTS_MCP_TOOLS_CATALOG.filter((tool) => tool.privilegeScope === scope));
}

// ---------------------------------------------------------------------------
// 5. MCP Resources Catalog
// ---------------------------------------------------------------------------

const MCP_RESOURCES_CATALOG: readonly McpResourceDescriptor[] = Object.freeze([
  Object.freeze({
    uri: MCP_RESOURCE_URIS.LLMS_TXT,
    name: 'llms.txt',
    description:
      'Machine-readable platform summary covering ECBT Score, EIS 3CTA+T, 29 physical solvers, .ecbt v2 custody, Z3/Lean 4 formal proofs, and public surfaces.',
    mimeType: 'text/markdown',
  }),
  Object.freeze({
    uri: MCP_RESOURCE_URIS.AGENT_CARD,
    name: 'agent-card.json',
    description:
      'A2A Agent Card capabilities manifest describing ecbyts-zero protocols, auth schemes, DOM contracts, and public discovery endpoints.',
    mimeType: 'application/json',
  }),
  Object.freeze({
    uri: MCP_RESOURCE_URIS.VERTICAL_PRESETS,
    name: 'vertical-presets',
    description:
      'Starter 6-vertical digital twin presets catalog (GAC contaminated sites, geotech dams, agro carbon MRV, mining, occupational OHS, atmospheric emissions).',
    mimeType: 'application/json',
  }),
]);

// ---------------------------------------------------------------------------
// 6. JSON-RPC 2.0 Envelope Builders & Least-Privilege Server Factory
// ---------------------------------------------------------------------------

function buildJsonRpcSuccess(id: McpJsonRpcId, result: unknown): McpJsonRpcSuccessResponse {
  return {
    jsonrpc: '2.0',
    id,
    result: toJsonSafeValue(result),
  };
}

function buildJsonRpcError(
  id: McpJsonRpcId,
  code: number,
  message: string,
  data?: Readonly<Record<string, unknown>>,
): McpJsonRpcErrorResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message,
      ...(data !== undefined ? { data: toJsonSafeValue(data) as Readonly<Record<string, unknown>> } : {}),
    },
  };
}

function normalizeGrantedScopes(
  scopes: readonly McpPrivilegeScope[] | undefined,
  fallback: readonly McpPrivilegeScope[],
): readonly McpPrivilegeScope[] {
  const source = scopes ?? fallback;
  const deduped: McpPrivilegeScope[] = [];
  for (const scope of source) {
    if (PRIVILEGE_SCOPE_SET.has(scope) && !deduped.includes(scope)) {
      deduped.push(scope);
    }
  }
  return Object.freeze(deduped);
}

function isDomainParamValidationError(err: unknown): boolean {
  return (
    err instanceof McpToolParamsError ||
    err instanceof HydrogeologyInputError ||
    err instanceof GeostatisticsError ||
    err instanceof VoxelPlumeError ||
    err instanceof SmtFormalError ||
    err instanceof Lean4NormativeSpecError ||
    err instanceof McaOrchestrationError ||
    err instanceof RangeError
  );
}

function validateRequiredToolArguments(
  tool: EcbytsMcpToolDefinition,
  args: Readonly<Record<string, unknown>>,
): readonly string[] {
  const missing: string[] = [];
  const requiredFields = tool.inputSchema.required ?? [];
  for (const field of requiredFields) {
    const val = args[field];
    if (val === undefined || val === null) {
      missing.push(field);
    }
  }
  return missing;
}

export function createEcbytsMcpServer(
  options: EcbytsMcpServerOptions = {},
): EcbytsMcpServerInstance {
  const baseOrigin = options.baseOrigin?.trim() || DEFAULT_PUBLIC_ORIGIN;
  const defaultScopes = normalizeGrantedScopes(
    options.defaultGrantedScopes,
    DEFAULT_MCP_CALLER_SCOPES,
  );
  const clock = options.clock ?? (() => new Date().toISOString());

  const snapshotsByProjectId = new Map<string, TwinProjectSnapshot>();
  const projectIdByVertical = new Map<string, string>();

  const initialSource: Readonly<Record<string, TwinProjectSnapshot>> =
    options.initialSnapshots ?? VERTICAL_PRESETS;

  for (const key of Object.keys(initialSource)) {
    const snap = initialSource[key];
    if (snap === undefined) {
      continue;
    }
    const cloned = cloneSnapshot(snap);
    snapshotsByProjectId.set(cloned.projectId, cloned);
    projectIdByVertical.set(cloned.vertical, cloned.projectId);
  }

  const issuedDeclarations: Iso14021PartitionDeclaration[] = [];
  const auditLog: McpInvocationAuditEntry[] = [];

  function resolveSnapshotInternal(
    vertical?: string,
    projectId?: string,
  ): TwinProjectSnapshot {
    if (projectId !== undefined) {
      const byProject = snapshotsByProjectId.get(projectId);
      if (byProject !== undefined) {
        return cloneSnapshot(byProject);
      }
      throw new McpToolParamsError(`Unknown twin projectId "${projectId}".`, 'projectId');
    }
    if (vertical !== undefined) {
      const mappedProjectId = projectIdByVertical.get(vertical);
      if (mappedProjectId !== undefined) {
        const byVertical = snapshotsByProjectId.get(mappedProjectId);
        if (byVertical !== undefined) {
          return cloneSnapshot(byVertical);
        }
      }
      throw new McpToolParamsError(
        `Unknown twin vertical "${vertical}". Valid verticals: ${VALID_VERTICAL_IDS.join(', ')}.`,
        'vertical',
      );
    }
    throw new McpToolParamsError(
      'Provide either "vertical" or "projectId" to resolve a digital twin snapshot.',
      'vertical',
    );
  }

  function listSnapshotsInternal(): readonly TwinProjectSnapshot[] {
    return Array.from(snapshotsByProjectId.values()).map(cloneSnapshot);
  }

  function updateSnapshotInternal(updated: TwinProjectSnapshot): void {
    const cloned = cloneSnapshot(updated);
    snapshotsByProjectId.set(cloned.projectId, cloned);
    projectIdByVertical.set(cloned.vertical, cloned.projectId);
  }

  async function handleRequestInternal(
    rawRequest: unknown,
    callerContext?: McpCallerContext,
  ): Promise<McpJsonRpcResponse> {
    if (!isPlainRecord(rawRequest)) {
      return buildJsonRpcError(
        null,
        MCP_JSONRPC_ERROR_CODES.INVALID_REQUEST,
        'Invalid Request: JSON-RPC 2.0 request payload must be a JSON object.',
        { errorCode: 'INVALID_JSONRPC_REQUEST' },
      );
    }

    const rawId = rawRequest['id'];
    let responseId: McpJsonRpcId = null;
    if (rawId !== undefined) {
      if (typeof rawId === 'string' || (typeof rawId === 'number' && Number.isFinite(rawId)) || rawId === null) {
        responseId = rawId;
      } else {
        return buildJsonRpcError(
          null,
          MCP_JSONRPC_ERROR_CODES.INVALID_REQUEST,
          'Invalid Request: "id" must be a string, finite number, or null.',
          { errorCode: 'INVALID_JSONRPC_REQUEST' },
        );
      }
    }

    if (rawRequest['jsonrpc'] !== '2.0') {
      return buildJsonRpcError(
        responseId,
        MCP_JSONRPC_ERROR_CODES.INVALID_REQUEST,
        'Invalid Request: "jsonrpc" must be strictly "2.0".',
        { errorCode: 'INVALID_JSONRPC_REQUEST', receivedVersion: rawRequest['jsonrpc'] ?? null },
      );
    }

    const method = rawRequest['method'];
    if (typeof method !== 'string' || method.trim().length === 0) {
      return buildJsonRpcError(
        responseId,
        MCP_JSONRPC_ERROR_CODES.INVALID_REQUEST,
        'Invalid Request: "method" must be a non-empty string.',
        { errorCode: 'INVALID_JSONRPC_REQUEST' },
      );
    }

    const rawParams = rawRequest['params'];
    if (rawParams !== undefined && !isPlainRecord(rawParams)) {
      return buildJsonRpcError(
        responseId,
        MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
        'Invalid params: "params" must be an object when provided.',
        { errorCode: 'INVALID_MCP_PARAMS' },
      );
    }
    const params: Readonly<Record<string, unknown>> = rawParams ?? {};

    const nowIso = callerContext?.nowIso?.trim() || clock();
    const effectiveScopes = normalizeGrantedScopes(callerContext?.grantedScopes, defaultScopes);
    const effectiveCaller: McpCallerContext = {
      agentId: callerContext?.agentId?.trim() || 'anonymous-mcp-client',
      ...(callerContext?.clientName !== undefined ? { clientName: callerContext.clientName } : {}),
      grantedScopes: effectiveScopes,
      nowIso,
    };

    if (method === 'initialize') {
      const requestedProtocolVersion =
        typeof params['protocolVersion'] === 'string'
          ? params['protocolVersion'].trim()
          : undefined;
      const negotiatedProtocolVersion =
        requestedProtocolVersion === '2025-06-18' ? '2025-06-18' : MCP_PROTOCOL_VERSION;

      return buildJsonRpcSuccess(responseId, {
        protocolVersion: negotiatedProtocolVersion,
        supportedProtocolVersions: [...MCP_SUPPORTED_PROTOCOL_VERSIONS],
        serverInfo: {
          name: MCP_SERVER_NAME,
          version: MCP_SERVER_VERSION,
        },
        capabilities: {
          tools: { listChanged: false },
          resources: { listChanged: false },
        },
        instructions:
          `ecbyts-zero native MCP server with ${ECBYTS_MCP_TOOLS_CATALOG.length} deterministic least-privilege tools (read_only, simulate_pure, mutate_twin, custody_sign), dual protocol negotiation (2025-06-18 & 2025-03-26), OAuth 2.1 (/mcp) and direct JSON-RPC (/api/mcp) compatibility, and ISO 14021 first-party self-declaration enforcement.`,
      });
    }

    if (method === 'notifications/initialized') {
      return buildJsonRpcSuccess(responseId, { acknowledged: true });
    }

    if (method === 'ping') {
      return buildJsonRpcSuccess(responseId, {});
    }

    if (method === 'tools/list') {
      const listedTools: readonly McpListedToolDescriptor[] = ECBYTS_MCP_TOOLS_CATALOG.map(
        (tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          privilegeScope: tool.privilegeScope,
          inputSchema: tool.inputSchema,
          annotations: tool.annotations,
        }),
      );
      return buildJsonRpcSuccess(responseId, { tools: listedTools });
    }

    if (method === 'tools/call') {
      const toolNameRaw = params['name'];
      if (typeof toolNameRaw !== 'string' || toolNameRaw.trim().length === 0) {
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
          'Invalid params: "name" must be a non-empty MCP tool name.',
          { errorCode: 'INVALID_MCP_PARAMS' },
        );
      }
      const toolName = toolNameRaw.trim();
      const tool = getMcpToolByName(toolName);
      if (tool === undefined) {
        auditLog.push({
          timestampIso: nowIso,
          agentId: effectiveCaller.agentId ?? 'anonymous-mcp-client',
          method,
          toolName,
          allowed: false,
          errorCode: 'UNKNOWN_MCP_TOOL',
        });
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
          `Unknown MCP tool "${toolName}".`,
          { errorCode: 'UNKNOWN_MCP_TOOL', toolName },
        );
      }

      // Strict least-privilege authorization before argument parsing or execution.
      if (!effectiveScopes.includes(tool.privilegeScope)) {
        auditLog.push({
          timestampIso: nowIso,
          agentId: effectiveCaller.agentId ?? 'anonymous-mcp-client',
          method,
          toolName: tool.name,
          requiredScope: tool.privilegeScope,
          allowed: false,
          errorCode: 'INSUFFICIENT_MCP_SCOPE',
        });
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INSUFFICIENT_SCOPE,
          `INSUFFICIENT_MCP_SCOPE: Tool "${tool.name}" requires privilege scope "${tool.privilegeScope}".`,
          {
            errorCode: 'INSUFFICIENT_MCP_SCOPE',
            toolName: tool.name,
            requiredScope: tool.privilegeScope,
            grantedScopes: effectiveScopes,
            remediationHint: `Grant explicit "${tool.privilegeScope}" privilege scope (via X-Ecbyts-Mcp-Scopes header or callerContext.grantedScopes) before invoking "${tool.name}".`,
          },
        );
      }

      const rawArgs = params['arguments'];
      if (rawArgs !== undefined && !isPlainRecord(rawArgs)) {
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
          'Invalid params: "arguments" must be a JSON object when provided.',
          { errorCode: 'INVALID_MCP_PARAMS', toolName: tool.name },
        );
      }
      const toolArgs: Readonly<Record<string, unknown>> = rawArgs ?? {};

      const missingRequired = validateRequiredToolArguments(tool, toolArgs);
      if (missingRequired.length > 0) {
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
          `Missing required argument(s) for "${tool.name}": ${missingRequired.join(', ')}.`,
          {
            errorCode: 'MISSING_REQUIRED_ARGUMENT',
            toolName: tool.name,
            missingArguments: missingRequired,
          },
        );
      }

      const execContext: McpToolExecutionContext = {
        caller: effectiveCaller,
        nowIso,
        baseOrigin,
        resolveSnapshot: resolveSnapshotInternal,
        listSnapshots: listSnapshotsInternal,
        updateSnapshot: updateSnapshotInternal,
        recordIssuedDeclaration: (declaration) => {
          issuedDeclarations.push(declaration);
        },
        getIssuedDeclarations: () => [...issuedDeclarations],
      };

      try {
        const rawResult = await tool.handler(toolArgs, execContext);
        const structuredContent = toJsonSafeValue(rawResult);
        const serializedText = JSON.stringify(structuredContent);
        const callPayload: McpToolCallResultPayload = {
          content: [{ type: 'text', text: serializedText }],
          structuredContent,
          isError: false,
        };

        auditLog.push({
          timestampIso: nowIso,
          agentId: effectiveCaller.agentId ?? 'anonymous-mcp-client',
          method,
          toolName: tool.name,
          requiredScope: tool.privilegeScope,
          allowed: true,
        });

        return {
          jsonrpc: '2.0',
          id: responseId,
          result: callPayload,
        };
      } catch (err: unknown) {
        const detail = err instanceof Error ? err.message : String(err);
        if (isDomainParamValidationError(err)) {
          const resolvedErrorCode =
            err instanceof McpToolParamsError ? err.code : 'INVALID_MCP_PARAMS';
          auditLog.push({
            timestampIso: nowIso,
            agentId: effectiveCaller.agentId ?? 'anonymous-mcp-client',
            method,
            toolName: tool.name,
            requiredScope: tool.privilegeScope,
            allowed: false,
            errorCode: resolvedErrorCode,
          });
          return buildJsonRpcError(
            responseId,
            MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
            `Invalid tool arguments for "${tool.name}": ${detail}`,
            {
              errorCode: resolvedErrorCode,
              toolName: tool.name,
              detail,
            },
          );
        }

        auditLog.push({
          timestampIso: nowIso,
          agentId: effectiveCaller.agentId ?? 'anonymous-mcp-client',
          method,
          toolName: tool.name,
          requiredScope: tool.privilegeScope,
          allowed: false,
          errorCode: 'MCP_INTERNAL_ERROR',
        });
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INTERNAL_ERROR,
          `Internal error executing "${tool.name}": ${detail}`,
          {
            errorCode: 'MCP_INTERNAL_ERROR',
            toolName: tool.name,
            detail,
          },
        );
      }
    }

    if (method === 'resources/list') {
      return buildJsonRpcSuccess(responseId, {
        resources: MCP_RESOURCES_CATALOG,
      });
    }

    if (method === 'resources/read') {
      const uriRaw = params['uri'];
      if (typeof uriRaw !== 'string' || uriRaw.trim().length === 0) {
        return buildJsonRpcError(
          responseId,
          MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
          'Invalid params: "uri" must be a non-empty MCP resource URI.',
          { errorCode: 'INVALID_MCP_PARAMS' },
        );
      }
      const uri = uriRaw.trim();

      if (uri === MCP_RESOURCE_URIS.LLMS_TXT) {
        const content: McpResourceContentItem = {
          uri,
          mimeType: 'text/markdown',
          text: generateLlmsTxt(baseOrigin),
        };
        return buildJsonRpcSuccess(responseId, { contents: [content] });
      }

      if (uri === MCP_RESOURCE_URIS.AGENT_CARD) {
        const content: McpResourceContentItem = {
          uri,
          mimeType: 'application/json',
          text: serializeWellKnownAgentCardJson(baseOrigin),
        };
        return buildJsonRpcSuccess(responseId, { contents: [content] });
      }

      if (uri === MCP_RESOURCE_URIS.VERTICAL_PRESETS) {
        const presets = listSnapshotsInternal().map(summarizeSnapshotPreset);
        const content: McpResourceContentItem = {
          uri,
          mimeType: 'application/json',
          text: `${JSON.stringify({ totalPresets: presets.length, presets }, null, 2)}\n`,
        };
        return buildJsonRpcSuccess(responseId, { contents: [content] });
      }

      return buildJsonRpcError(
        responseId,
        MCP_JSONRPC_ERROR_CODES.INVALID_PARAMS,
        `Unknown MCP resource URI "${uri}".`,
        {
          errorCode: 'UNKNOWN_MCP_RESOURCE',
          uri,
          availableUris: MCP_RESOURCES_CATALOG.map((res) => res.uri),
        },
      );
    }

    return buildJsonRpcError(
      responseId,
      MCP_JSONRPC_ERROR_CODES.METHOD_NOT_FOUND,
      `Method not found: "${method}".`,
      { errorCode: 'MCP_METHOD_NOT_FOUND', method },
    );
  }

  return {
    protocolVersion: MCP_PROTOCOL_VERSION,
    supportedProtocolVersions: MCP_SUPPORTED_PROTOCOL_VERSIONS,
    serverInfo: Object.freeze({
      name: MCP_SERVER_NAME,
      version: MCP_SERVER_VERSION,
    }),
    tools: ECBYTS_MCP_TOOLS_CATALOG,
    resources: MCP_RESOURCES_CATALOG,
    handleRequest: handleRequestInternal,
    getTwinSnapshot: (projectOrVerticalId: string) => {
      const direct = snapshotsByProjectId.get(projectOrVerticalId);
      if (direct !== undefined) {
        return cloneSnapshot(direct);
      }
      const mapped = projectIdByVertical.get(projectOrVerticalId);
      if (mapped !== undefined) {
        const byVertical = snapshotsByProjectId.get(mapped);
        if (byVertical !== undefined) {
          return cloneSnapshot(byVertical);
        }
      }
      return undefined;
    },
    listTwinProjectIds: () => Object.freeze(Array.from(snapshotsByProjectId.keys())),
    getIssuedDeclarations: () => Object.freeze([...issuedDeclarations]),
    getAuditLog: () => Object.freeze([...auditLog]),
  };
}

export async function handleMcpJsonRpcRequest(
  server: EcbytsMcpServerInstance,
  request: unknown,
  callerContext?: McpCallerContext,
): Promise<McpJsonRpcResponse> {
  return server.handleRequest(request, callerContext);
}
