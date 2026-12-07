// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-038).
// On-Demand OCR Adapter for Scanned Analytical Lab Reports with Per-Cell Confidence
// Audit Trail, Low-Confidence & Ambiguity Quarantine, and TUPLAx Consensus Bridge.

import type {
  TuplaxCandidateSet,
  TuplaxRecord,
  TuplaxValue,
} from './tuplaxConsensusExtractor.ts';

export const OCR_AUDIT_REPORT_SCHEMA_VERSION = 'ecbt.ocr.audit-report/1.0.0' as const;
export const OCR_TUPLAX_BRIDGE_SCHEMA_VERSION = 'ecbt.ocr.tuplax-bridge/1.0.0' as const;

export const DEFAULT_OCR_MIN_AUTO_ACCEPT_CONFIDENCE = 0.85;
export const DEFAULT_OCR_MIN_NUMERIC_CELL_CONFIDENCE = 0.92;
export const DEFAULT_OCR_REJECT_ROTATED_WITHOUT_DESKEW = true;
export const DEFAULT_OCR_MAX_ALLOWED_SKEW_DEGREES = 1.0;
export const DEFAULT_OCR_TIMEOUT_MS = 30_000;

export type OcrBoundingCoordinateSpace = 'normalized_0_1' | 'pixel';

export interface OcrBoundingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly coordinateSpace?: OcrBoundingCoordinateSpace;
}

export type OcrCellKindHint = 'numeric' | 'text' | 'header' | 'auto';

export interface OcrCellToken {
  readonly rowIndex: number;
  readonly colIndex: number;
  readonly rawText: string;
  readonly confidence: number; // 0..1
  readonly bbox: OcrBoundingBox;
  readonly pageNumber: number;
  readonly tableId?: string;
  readonly kindHint?: OcrCellKindHint;
  readonly rowSpan?: number;
  readonly colSpan?: number;
}

export interface OcrPageExtraction {
  readonly pageNumber: number;
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly dpi?: number;
  readonly rotationDegrees?: number;
  readonly deskewApplied?: boolean;
  readonly cells: readonly OcrCellToken[];
  readonly warnings?: readonly string[];
}

export type OcrProviderKind = 'surya' | 'tesseract' | 'vision_api' | 'custom';

export interface OcrDocumentInput {
  readonly documentId: string;
  readonly filename?: string;
  readonly mimeType: string;
  readonly content: Uint8Array | ArrayBuffer | string;
  readonly expectedSha256?: string;
  readonly pageNumbers?: readonly number[];
  readonly localeHint?: string;
}

export interface OcrProviderExtractRequest {
  readonly documentId: string;
  readonly filename?: string;
  readonly mimeType: string;
  readonly documentBytes: Uint8Array;
  readonly documentSha256: string;
  readonly pageNumbers?: readonly number[];
  readonly localeHint?: string;
  readonly signal?: AbortSignal;
}

export interface OcrProviderExtractResponse {
  readonly pages: readonly OcrPageExtraction[];
  readonly engineMetadata?: Readonly<Record<string, string | number | boolean>>;
  readonly providerLatencyMs?: number;
}

export interface OcrProviderAdapter {
  readonly providerId: string;
  readonly displayName: string;
  readonly providerKind: OcrProviderKind;
  readonly version: string;
  readonly supportedMimeTypes?: readonly string[];
  extractPages(request: OcrProviderExtractRequest): Promise<OcrProviderExtractResponse>;
}

export type OcrDecimalConvention = 'dot' | 'comma' | 'auto';

export interface OcrQualityPolicy {
  readonly minAutoAcceptConfidence?: number;
  readonly minNumericCellConfidence?: number;
  readonly rejectRotatedPagesWithoutDeskew?: boolean;
  readonly maxAllowedSkewDegrees?: number;
  readonly timeoutMs?: number;
  readonly decimalConvention?: OcrDecimalConvention;
  readonly numericColumnIndices?: readonly number[];
  readonly headerRowIndices?: readonly number[];
}

export interface ResolvedOcrQualityPolicy {
  readonly minAutoAcceptConfidence: number;
  readonly minNumericCellConfidence: number;
  readonly rejectRotatedPagesWithoutDeskew: boolean;
  readonly maxAllowedSkewDegrees: number;
  readonly timeoutMs: number;
  readonly decimalConvention: OcrDecimalConvention;
  readonly numericColumnIndices: readonly number[];
  readonly headerRowIndices: readonly number[];
}

export const DEFAULT_OCR_QUALITY_POLICY: ResolvedOcrQualityPolicy = {
  minAutoAcceptConfidence: DEFAULT_OCR_MIN_AUTO_ACCEPT_CONFIDENCE,
  minNumericCellConfidence: DEFAULT_OCR_MIN_NUMERIC_CELL_CONFIDENCE,
  rejectRotatedPagesWithoutDeskew: DEFAULT_OCR_REJECT_ROTATED_WITHOUT_DESKEW,
  maxAllowedSkewDegrees: DEFAULT_OCR_MAX_ALLOWED_SKEW_DEGREES,
  timeoutMs: DEFAULT_OCR_TIMEOUT_MS,
  decimalConvention: 'auto',
  numericColumnIndices: [],
  headerRowIndices: [0],
};

export type OcrCellClassification =
  | 'numeric'
  | 'numeric_censored'
  | 'text'
  | 'header'
  | 'empty';

export type OcrAmbiguityCode =
  | 'OCR_AMBIGUOUS_ZERO_OH'
  | 'OCR_AMBIGUOUS_ONE_EL'
  | 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR'
  | 'OCR_TRUNCATED_CENSOR_SIGN'
  | 'OCR_TRUNCATED_NUMERIC_TOKEN'
  | 'OCR_MIXED_COLUMN_DECIMAL_CONVENTION'
  | 'OCR_CENSOR_LIMIT_MISSING';

export type OcrQuarantineReason =
  | 'LOW_NUMERIC_CONFIDENCE'
  | 'LOW_TEXT_CONFIDENCE'
  | 'INVALID_CONFIDENCE_SCORE'
  | 'INVALID_BOUNDING_BOX'
  | 'PAGE_ROTATED_WITHOUT_DESKEW'
  | 'PAGE_NUMBER_MISMATCH'
  | 'AMBIGUOUS_SCIENTIFIC_TOKEN';

export type OcrCellAuditStatus = 'accepted' | 'quarantined';

export interface ScientificCellInspectionResult {
  readonly classification: OcrCellClassification;
  readonly normalizedText: string;
  readonly parsedNumericValue: number | null;
  readonly censored: boolean;
  readonly detectionLimit: number | null;
  readonly suggestedNumericValue: number | null;
  readonly suggestedNormalizedText: string | null;
  readonly embeddedUnit: string | null;
  readonly decimalStyle: 'dot' | 'comma' | 'none';
  readonly ambiguityFlags: readonly OcrAmbiguityCode[];
  readonly normalizationNotes: readonly string[];
}

export interface OcrAuditedCell {
  readonly cellId: string;
  readonly pageNumber: number;
  readonly tableId: string;
  readonly rowIndex: number;
  readonly colIndex: number;
  readonly rawText: string;
  readonly normalizedText: string;
  readonly classification: OcrCellClassification;
  readonly confidence: number;
  readonly appliedConfidenceThreshold: number;
  readonly bbox: OcrBoundingBox;
  readonly status: OcrCellAuditStatus;
  readonly quarantined: boolean;
  readonly requiresHumanVerification: boolean;
  readonly parsedNumericValue: number | null;
  readonly censored: boolean;
  readonly detectionLimit: number | null;
  readonly suggestedNumericValue: number | null;
  readonly suggestedNormalizedText: string | null;
  readonly embeddedUnit: string | null;
  readonly ambiguityFlags: readonly OcrAmbiguityCode[];
  readonly quarantineReasons: readonly OcrQuarantineReason[];
  readonly normalizationNotes: readonly string[];
}

export type OcrAuditedPageStatus = 'audited' | 'rejected_rotated_without_deskew';

export interface OcrAuditedPage {
  readonly pageNumber: number;
  readonly status: OcrAuditedPageStatus;
  readonly rotationDegrees: number;
  readonly deskewApplied: boolean;
  readonly widthPx?: number;
  readonly heightPx?: number;
  readonly dpi?: number;
  readonly totalCells: number;
  readonly acceptedCells: number;
  readonly quarantinedCells: number;
  readonly cells: readonly OcrAuditedCell[];
  readonly warnings: readonly string[];
}

export type OcrReportStatus =
  | 'completed_clean'
  | 'completed_with_quarantine'
  | 'rejected_quality_policy'
  | 'provider_timeout'
  | 'provider_error'
  | 'input_validation_error';

export type OcrAuditErrorCode =
  | 'OCR_INVALID_DOCUMENT_ID'
  | 'OCR_EMPTY_DOCUMENT'
  | 'OCR_DOCUMENT_HASH_MISMATCH'
  | 'OCR_UNSUPPORTED_MIME_TYPE'
  | 'OCR_PROVIDER_TIMEOUT'
  | 'OCR_PROVIDER_ERROR'
  | 'OCR_MALFORMED_PROVIDER_RESPONSE'
  | 'OCR_ALL_PAGES_REJECTED_ROTATION'
  | 'OCR_EMPTY_EXTRACTION';

export interface OcrAuditError {
  readonly code: OcrAuditErrorCode;
  readonly message: string;
  readonly providerId: string;
  readonly causeName?: string;
}

export interface OcrAuditSummary {
  readonly totalPages: number;
  readonly auditedPages: number;
  readonly rejectedPages: number;
  readonly totalCells: number;
  readonly acceptedCells: number;
  readonly quarantinedCells: number;
  readonly numericCells: number;
  readonly quarantinedNumericCells: number;
  readonly textCells: number;
  readonly quarantinedTextCells: number;
  readonly ambiguousCells: number;
  readonly meanConfidence: number;
  readonly minConfidence: number | null;
  readonly autoAcceptRatePct: number;
}

export interface OcrAuditReport {
  readonly schemaVersion: typeof OCR_AUDIT_REPORT_SCHEMA_VERSION;
  readonly ok: boolean;
  readonly status: OcrReportStatus;
  readonly documentId: string;
  readonly filename?: string;
  readonly mimeType: string;
  readonly documentByteLength: number;
  readonly documentSha256: string;
  readonly expectedSha256Verified: boolean | null;
  readonly provider: {
    readonly providerId: string;
    readonly displayName: string;
    readonly providerKind: OcrProviderKind;
    readonly version: string;
  };
  readonly policyUsed: ResolvedOcrQualityPolicy;
  readonly elapsedMs: number;
  readonly requiresHumanVerification: boolean;
  readonly pages: readonly OcrAuditedPage[];
  readonly cells: readonly OcrAuditedCell[];
  readonly quarantinedCells: readonly OcrAuditedCell[];
  readonly summary: OcrAuditSummary;
  readonly error?: OcrAuditError;
  readonly engineMetadata?: Readonly<Record<string, string | number | boolean>>;
  readonly reportSha256: string;
}

export interface OcrExtractionRunner {
  readonly providerId: string;
  readonly policy: ResolvedOcrQualityPolicy;
  extract(input: OcrDocumentInput): Promise<OcrAuditReport>;
}

export type OcrColumnSelector = number | string | readonly (number | string)[];

export interface OcrTuplaxColumnMap {
  readonly entityColumn?: OcrColumnSelector;
  readonly parameterColumn?: OcrColumnSelector;
  readonly valueColumn: OcrColumnSelector;
  readonly unitColumn?: OcrColumnSelector;
  readonly detectionLimitColumn?: OcrColumnSelector;
  readonly defaultEntityKey?: string;
  readonly defaultParameterKey?: string;
  readonly defaultUnit?: string;
  readonly headerRowIndex?: number;
  readonly extractorId?: string;
  readonly extractorWeight?: number;
  readonly includeQuarantinedInCandidateSet?: boolean;
  readonly criticalParameters?: readonly string[];
  readonly tableIdFilter?: string;
}

export type OcrTuplaxRowSkipReason =
  | 'REPORT_NOT_OK'
  | 'PAGE_REJECTED'
  | 'MISSING_ENTITY_KEY'
  | 'MISSING_PARAMETER_KEY'
  | 'MISSING_VALUE_CELL'
  | 'MISSING_UNIT'
  | 'VALUE_CELL_QUARANTINED'
  | 'METADATA_CELL_QUARANTINED'
  | 'UNRESOLVABLE_VALUE_COLUMN';

export interface OcrTuplaxCandidate extends TuplaxRecord {
  readonly rowIndex: number;
  readonly valueColIndex: number;
  readonly bbox: OcrBoundingBox;
  readonly rowBboxes: {
    readonly entity?: OcrBoundingBox;
    readonly parameter?: OcrBoundingBox;
    readonly value: OcrBoundingBox;
    readonly unit?: OcrBoundingBox;
    readonly detectionLimit?: OcrBoundingBox;
  };
  readonly rowMinConfidence: number;
  readonly requiresHumanVerification: boolean;
  readonly quarantined: boolean;
  readonly auditCellId: string;
  readonly ambiguityFlags: readonly OcrAmbiguityCode[];
  readonly quarantineReasons: readonly OcrQuarantineReason[];
}

export interface OcrQuarantinedTuplaxCandidate {
  readonly tupleId: string;
  readonly documentSha256: string;
  readonly pageNumber: number;
  readonly tableId: string;
  readonly rowIndex: number;
  readonly sourceTableRef: string;
  readonly entityKey: string | null;
  readonly parameterKey: string | null;
  readonly rawValueText: string | null;
  readonly suggestedNumericValue: number | null;
  readonly unit: string | null;
  readonly censored: boolean;
  readonly confidence: number;
  readonly rowMinConfidence: number;
  readonly bbox: OcrBoundingBox | null;
  readonly requiresHumanVerification: true;
  readonly skipReasons: readonly OcrTuplaxRowSkipReason[];
  readonly ambiguityFlags: readonly OcrAmbiguityCode[];
  readonly quarantineReasons: readonly OcrQuarantineReason[];
  readonly auditedCellIds: readonly string[];
}

export interface OcrTuplaxConversionResult {
  readonly schemaVersion: typeof OCR_TUPLAX_BRIDGE_SCHEMA_VERSION;
  readonly documentId: string;
  readonly documentSha256: string;
  readonly extractorId: string;
  readonly candidates: readonly OcrTuplaxCandidate[];
  readonly quarantinedCandidates: readonly OcrQuarantinedTuplaxCandidate[];
  readonly tuplaxCandidateSet: TuplaxCandidateSet;
  readonly stats: {
    readonly totalDataRowsEvaluated: number;
    readonly readyCandidateCount: number;
    readonly quarantinedCandidateCount: number;
    readonly skippedIncompleteRowCount: number;
    readonly pagesCovered: readonly number[];
  };
  readonly warnings: readonly string[];
}

const HEX_256_RE = /^[0-9a-f]{64}$/;
const EMBEDDED_UNIT_RE =
  /^(.+?)\s+(ug\/L|µg\/L|μg\/L|mg\/L|mg\/kg|ug\/kg|µg\/kg|μg\/kg|ng\/L|ng\/kg|ppm|ppb|ug\/m3|µg\/m3|μg\/m3|mg\/m3|uS\/cm|µS\/cm|mS\/cm|NTU|%)$/i;
const BARE_CENSOR_RE = /^(?:<=|≤|<)\s*$/;
const LEADING_CENSOR_RE = /^(?:<=|≤|<)\s*(.+)$/;
const TRAILING_CENSOR_RE = /^(.+?)\s*(?:<=|≤|<)$/;
const SYMBOLIC_ND_RE = /^(?:LD|LQ|MDL|LOQ|ND|N\.D\.|N\/D|D\.L\.|Q\.L\.|BQL|BDL)$/i;
const CORRUPTED_BRACKET_CENSOR_RE = /^([(\[{«‹])\s*([0-9OoIl|.,+\-eE]+)$/;
const CORRUPTED_LOWER_C_CENSOR_RE = /^c\s*([0-9OoIl|]+(?:[.,][0-9OoIl|]+)?)$/;
const CORRUPTED_UPPER_C_DECIMAL_CENSOR_RE = /^C\s*([0-9OoIl|]+[.,][0-9OoIl|]+)$/;
const NUMERIC_LOOKALIKE_BODY_RE =
  /^([0-9OoIl|.,]+)(?:[eE]([+-]?[0-9OoIl|]+))?$/;
const AMBIGUOUS_THREE_DIGIT_COMMA_RE = /^[1-9]\d{0,2},\d{3}$/;
const US_GROUPED_NUMBER_RE = /^\d{1,3}(?:,\d{3})+\.\d+$/;
const EU_GROUPED_NUMBER_RE = /^\d{1,3}(?:\.\d{3})+,\d+$/;

function compareAscii(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function describeUnknownError(err: unknown): { readonly message: string; readonly name?: string } {
  if (err instanceof Error) {
    return {
      message: err.message.length > 0 ? err.message : err.name,
      name: err.name,
    };
  }
  return { message: String(err) };
}

function toBytes(content: Uint8Array | ArrayBuffer | string): Uint8Array {
  if (typeof content === 'string') {
    return new TextEncoder().encode(content);
  }
  if (content instanceof ArrayBuffer) {
    const copy = new Uint8Array(new ArrayBuffer(content.byteLength));
    copy.set(new Uint8Array(content));
    return copy;
  }
  const copy = new Uint8Array(new ArrayBuffer(content.byteLength));
  copy.set(content);
  return copy;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function canonicalizeForDigest(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeForDigest(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const rec = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(rec)
      .filter((k) => rec[k] !== undefined)
      .sort(compareAscii);
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeForDigest(rec[k])}`).join(',')}}`;
  }
  return 'null';
}

export async function computeDocumentSha256(
  content: Uint8Array | ArrayBuffer | string,
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('[OCR_WEBCRYPTO_UNAVAILABLE] WebCrypto SubtleCrypto is required for SHA-256 hashing.');
  }
  const bytes = toBytes(content);
  const digestBuffer = await subtle.digest('SHA-256', toExactArrayBuffer(bytes));
  return bytesToHex(new Uint8Array(digestBuffer));
}

function isValidBoundingBox(bbox: OcrBoundingBox | null | undefined): boolean {
  if (bbox === null || bbox === undefined || typeof bbox !== 'object') {
    return false;
  }
  if (
    !Number.isFinite(bbox.x) ||
    !Number.isFinite(bbox.y) ||
    !Number.isFinite(bbox.width) ||
    !Number.isFinite(bbox.height)
  ) {
    return false;
  }
  if (bbox.width < 0 || bbox.height < 0) {
    return false;
  }
  if (bbox.coordinateSpace === 'normalized_0_1') {
    if (
      bbox.x < 0 ||
      bbox.y < 0 ||
      bbox.x > 1 ||
      bbox.y > 1 ||
      bbox.width > 1 ||
      bbox.height > 1
    ) {
      return false;
    }
  }
  return true;
}

function validateProvider(provider: OcrProviderAdapter): void {
  if (typeof provider.providerId !== 'string' || provider.providerId.trim().length === 0) {
    throw new RangeError('[OCR_INVALID_PROVIDER] provider.providerId must be a non-empty string.');
  }
  if (typeof provider.displayName !== 'string' || provider.displayName.trim().length === 0) {
    throw new RangeError('[OCR_INVALID_PROVIDER] provider.displayName must be a non-empty string.');
  }
  if (typeof provider.version !== 'string' || provider.version.trim().length === 0) {
    throw new RangeError('[OCR_INVALID_PROVIDER] provider.version must be a non-empty string.');
  }
  if (typeof provider.extractPages !== 'function') {
    throw new RangeError('[OCR_INVALID_PROVIDER] provider.extractPages must be a function.');
  }
}

function resolvePolicy(policy?: OcrQualityPolicy): ResolvedOcrQualityPolicy {
  const minAutoAcceptConfidence =
    policy?.minAutoAcceptConfidence ?? DEFAULT_OCR_MIN_AUTO_ACCEPT_CONFIDENCE;
  const minNumericCellConfidence =
    policy?.minNumericCellConfidence ?? DEFAULT_OCR_MIN_NUMERIC_CELL_CONFIDENCE;
  const rejectRotatedPagesWithoutDeskew =
    policy?.rejectRotatedPagesWithoutDeskew ?? DEFAULT_OCR_REJECT_ROTATED_WITHOUT_DESKEW;
  const maxAllowedSkewDegrees =
    policy?.maxAllowedSkewDegrees ?? DEFAULT_OCR_MAX_ALLOWED_SKEW_DEGREES;
  const timeoutMs = policy?.timeoutMs ?? DEFAULT_OCR_TIMEOUT_MS;
  const decimalConvention = policy?.decimalConvention ?? 'auto';
  const numericColumnIndices = policy?.numericColumnIndices
    ? [...new Set(policy.numericColumnIndices)].sort((a, b) => a - b)
    : [];
  const headerRowIndices = policy?.headerRowIndices
    ? [...new Set(policy.headerRowIndices)].sort((a, b) => a - b)
    : [0];

  if (
    !Number.isFinite(minAutoAcceptConfidence) ||
    minAutoAcceptConfidence <= 0 ||
    minAutoAcceptConfidence > 1
  ) {
    throw new RangeError(
      '[OCR_INVALID_POLICY] minAutoAcceptConfidence must be a finite number in (0, 1].',
    );
  }
  if (
    !Number.isFinite(minNumericCellConfidence) ||
    minNumericCellConfidence <= 0 ||
    minNumericCellConfidence > 1
  ) {
    throw new RangeError(
      '[OCR_INVALID_POLICY] minNumericCellConfidence must be a finite number in (0, 1].',
    );
  }
  if (!Number.isFinite(maxAllowedSkewDegrees) || maxAllowedSkewDegrees < 0) {
    throw new RangeError(
      '[OCR_INVALID_POLICY] maxAllowedSkewDegrees must be a finite number >= 0.',
    );
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError('[OCR_INVALID_POLICY] timeoutMs must be a finite number > 0.');
  }
  if (
    decimalConvention !== 'dot' &&
    decimalConvention !== 'comma' &&
    decimalConvention !== 'auto'
  ) {
    throw new RangeError(
      `[OCR_INVALID_POLICY] Unsupported decimalConvention "${String(decimalConvention)}".`,
    );
  }
  for (const idx of numericColumnIndices) {
    if (!Number.isInteger(idx) || idx < 0) {
      throw new RangeError(
        '[OCR_INVALID_POLICY] numericColumnIndices must contain non-negative integers.',
      );
    }
  }
  for (const idx of headerRowIndices) {
    if (!Number.isInteger(idx) || idx < 0) {
      throw new RangeError(
        '[OCR_INVALID_POLICY] headerRowIndices must contain non-negative integers.',
      );
    }
  }

  return {
    minAutoAcceptConfidence,
    minNumericCellConfidence,
    rejectRotatedPagesWithoutDeskew,
    maxAllowedSkewDegrees,
    timeoutMs,
    decimalConvention,
    numericColumnIndices,
    headerRowIndices,
  };
}

function addUnique<T>(list: T[], item: T): void {
  if (!list.includes(item)) {
    list.push(item);
  }
}

function looksNumericPrefix(prefix: string): boolean {
  const trimmed = prefix.trim();
  if (trimmed.length === 0) return false;
  if (/^(?:<=|≤|<)/.test(trimmed)) return true;
  if (CORRUPTED_BRACKET_CENSOR_RE.test(trimmed)) return true;
  if (CORRUPTED_LOWER_C_CENSOR_RE.test(trimmed)) return true;
  if (CORRUPTED_UPPER_C_DECIMAL_CENSOR_RE.test(trimmed)) return true;
  const unsigned = trimmed.replace(/^[+-]/, '');
  if (!NUMERIC_LOOKALIKE_BODY_RE.test(unsigned)) return false;
  return /[0-9.,]/.test(unsigned);
}

/**
 * Inspects a single OCR cell token from a scientific/analytical table.
 * Detects OCR confusion hazards (`O`/`0`, `l`/`I`/`|` vs `1`, `,` vs `.`,
 * truncated `<` censor markers) without silently guessing values.
 */
export function inspectScientificCellToken(
  rawText: string,
  options?: {
    readonly decimalConvention?: OcrDecimalConvention;
    readonly forceNumericContext?: boolean;
    readonly isHeader?: boolean;
  },
): ScientificCellInspectionResult {
  const decimalConvention = options?.decimalConvention ?? 'auto';
  const forceNumericContext = options?.forceNumericContext === true;
  const isHeader = options?.isHeader === true;

  const collapsed = rawText.replace(/\s+/g, ' ').trim();
  if (collapsed.length === 0) {
    return {
      classification: 'empty',
      normalizedText: '',
      parsedNumericValue: null,
      censored: false,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit: null,
      decimalStyle: 'none',
      ambiguityFlags: [],
      normalizationNotes: [],
    };
  }

  if (isHeader && !forceNumericContext) {
    return {
      classification: 'header',
      normalizedText: collapsed,
      parsedNumericValue: null,
      censored: false,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit: null,
      decimalStyle: 'none',
      ambiguityFlags: [],
      normalizationNotes: [],
    };
  }

  let workingToken = collapsed;
  let embeddedUnit: string | null = null;
  const normalizationNotes: string[] = [];

  const unitMatch = EMBEDDED_UNIT_RE.exec(workingToken);
  if (unitMatch !== null) {
    const candidatePrefix = unitMatch[1];
    const matchedUnit = unitMatch[2];
    if (
      candidatePrefix !== undefined &&
      matchedUnit !== undefined &&
      looksNumericPrefix(candidatePrefix)
    ) {
      workingToken = candidatePrefix.trim();
      embeddedUnit = matchedUnit.trim();
      normalizationNotes.push('EMBEDDED_UNIT_EXTRACTED');
    }
  }

  const ambiguityFlags: OcrAmbiguityCode[] = [];
  let censored = false;
  let body = workingToken;

  if (BARE_CENSOR_RE.test(workingToken)) {
    return {
      classification: 'numeric_censored',
      normalizedText: collapsed,
      parsedNumericValue: null,
      censored: true,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit,
      decimalStyle: 'none',
      ambiguityFlags: ['OCR_TRUNCATED_CENSOR_SIGN'],
      normalizationNotes,
    };
  }

  const leadingCensorMatch = LEADING_CENSOR_RE.exec(workingToken);
  if (leadingCensorMatch !== null) {
    const inner = leadingCensorMatch[1];
    censored = true;
    body = inner !== undefined ? inner.trim() : '';
    if (SYMBOLIC_ND_RE.test(body)) {
      return {
        classification: 'numeric_censored',
        normalizedText: collapsed,
        parsedNumericValue: null,
        censored: true,
        detectionLimit: null,
        suggestedNumericValue: null,
        suggestedNormalizedText: null,
        embeddedUnit,
        decimalStyle: 'none',
        ambiguityFlags: ['OCR_CENSOR_LIMIT_MISSING'],
        normalizationNotes,
      };
    }
  } else {
    const trailingCensorMatch = TRAILING_CENSOR_RE.exec(workingToken);
    if (trailingCensorMatch !== null) {
      const prefix = trailingCensorMatch[1];
      if (prefix !== undefined && looksNumericPrefix(prefix)) {
        censored = true;
        body = prefix.trim();
        addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
      }
    } else {
      const bracketMatch = CORRUPTED_BRACKET_CENSOR_RE.exec(workingToken);
      const lowerCMatch = CORRUPTED_LOWER_C_CENSOR_RE.exec(workingToken);
      const upperCMatch = CORRUPTED_UPPER_C_DECIMAL_CENSOR_RE.exec(workingToken);
      if (bracketMatch !== null && bracketMatch[2] !== undefined) {
        censored = true;
        body = bracketMatch[2].trim();
        addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
      } else if (lowerCMatch !== null && lowerCMatch[1] !== undefined) {
        censored = true;
        body = lowerCMatch[1].trim();
        addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
      } else if (upperCMatch !== null && upperCMatch[1] !== undefined) {
        censored = true;
        body = upperCMatch[1].trim();
        addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
      }
    }
  }

  if (!censored && forceNumericContext && SYMBOLIC_ND_RE.test(body)) {
    return {
      classification: 'numeric_censored',
      normalizedText: collapsed,
      parsedNumericValue: null,
      censored: true,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit,
      decimalStyle: 'none',
      ambiguityFlags: ['OCR_CENSOR_LIMIT_MISSING'],
      normalizationNotes,
    };
  }

  let sign = '';
  let unsignedBody = body;
  if (unsignedBody.startsWith('+') || unsignedBody.startsWith('-')) {
    sign = unsignedBody.slice(0, 1);
    unsignedBody = unsignedBody.slice(1).trim();
  }

  const lookalikeMatch = NUMERIC_LOOKALIKE_BODY_RE.exec(unsignedBody);
  if (lookalikeMatch === null) {
    if (censored) {
      addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
      return {
        classification: 'numeric_censored',
        normalizedText: collapsed,
        parsedNumericValue: null,
        censored: true,
        detectionLimit: null,
        suggestedNumericValue: null,
        suggestedNormalizedText: null,
        embeddedUnit,
        decimalStyle: 'none',
        ambiguityFlags,
        normalizationNotes,
      };
    }
    return {
      classification: 'text',
      normalizedText: collapsed,
      parsedNumericValue: null,
      censored: false,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit: null,
      decimalStyle: 'none',
      ambiguityFlags: [],
      normalizationNotes: [],
    };
  }

  const rawMantissa = lookalikeMatch[1] ?? '';
  const rawExponent = lookalikeMatch[2];
  const hasDigitOrSeparator = /[0-9.,]/.test(unsignedBody);

  // Pure letters like "II", "Oil", or "O" in a non-numeric text column remain text.
  if (!hasDigitOrSeparator && !censored && !forceNumericContext) {
    return {
      classification: 'text',
      normalizedText: collapsed,
      parsedNumericValue: null,
      censored: false,
      detectionLimit: null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit: null,
      decimalStyle: 'none',
      ambiguityFlags: [],
      normalizationNotes: [],
    };
  }

  if (/[Oo]/.test(unsignedBody)) {
    addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_ZERO_OH');
  }
  if (/[Il|]/.test(unsignedBody)) {
    addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_ONE_EL');
  }

  const repairedMantissa = rawMantissa.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1');
  const repairedExponent =
    rawExponent !== undefined
      ? rawExponent.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1')
      : undefined;

  let dotCount = 0;
  let commaCount = 0;
  for (let i = 0; i < repairedMantissa.length; i += 1) {
    const ch = repairedMantissa[i];
    if (ch === '.') dotCount += 1;
    if (ch === ',') commaCount += 1;
  }

  let decimalStyle: 'dot' | 'comma' | 'none' = 'none';
  let suggestedMantissa: string | null = null;

  if (/^[.,]+$/.test(repairedMantissa)) {
    addUnique(ambiguityFlags, 'OCR_TRUNCATED_NUMERIC_TOKEN');
    if (censored) {
      addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
    }
    suggestedMantissa = null;
  } else if (/^[.,]\d+$/.test(repairedMantissa)) {
    addUnique(ambiguityFlags, 'OCR_TRUNCATED_NUMERIC_TOKEN');
    if (censored) {
      addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
    }
    decimalStyle = repairedMantissa.startsWith(',') ? 'comma' : 'dot';
    suggestedMantissa = `0.${repairedMantissa.slice(1)}`;
  } else if (/^\d+[.,]$/.test(repairedMantissa)) {
    addUnique(ambiguityFlags, 'OCR_TRUNCATED_NUMERIC_TOKEN');
    if (censored) {
      addUnique(ambiguityFlags, 'OCR_TRUNCATED_CENSOR_SIGN');
    }
    decimalStyle = repairedMantissa.endsWith(',') ? 'comma' : 'dot';
    suggestedMantissa = repairedMantissa.slice(0, -1);
  } else if (dotCount === 0 && commaCount === 0) {
    decimalStyle = 'none';
    suggestedMantissa = repairedMantissa;
  } else if (dotCount === 1 && commaCount === 0) {
    decimalStyle = 'dot';
    suggestedMantissa = repairedMantissa;
    if (decimalConvention === 'comma') {
      addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
    }
  } else if (dotCount === 0 && commaCount === 1) {
    decimalStyle = 'comma';
    if (decimalConvention === 'dot') {
      addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
      suggestedMantissa = repairedMantissa.replace(',', '.');
    } else if (
      decimalConvention === 'auto' &&
      AMBIGUOUS_THREE_DIGIT_COMMA_RE.test(repairedMantissa)
    ) {
      // 1,250 could be 1.250 (decimal comma) or 1250 (EN thousands) — 1000x hazard.
      addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
      suggestedMantissa = null;
    } else {
      suggestedMantissa = repairedMantissa.replace(',', '.');
      normalizationNotes.push('DECIMAL_COMMA_NORMALIZED');
    }
  } else if (dotCount > 0 && commaCount > 0) {
    if (US_GROUPED_NUMBER_RE.test(repairedMantissa)) {
      decimalStyle = 'dot';
      suggestedMantissa = repairedMantissa.replace(/,/g, '');
      if (decimalConvention === 'dot') {
        normalizationNotes.push('THOUSANDS_COMMA_STRIPPED');
      } else {
        addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
      }
    } else if (EU_GROUPED_NUMBER_RE.test(repairedMantissa)) {
      decimalStyle = 'comma';
      suggestedMantissa = repairedMantissa.replace(/\./g, '').replace(',', '.');
      if (decimalConvention === 'comma') {
        normalizationNotes.push('THOUSANDS_DOT_STRIPPED_AND_DECIMAL_COMMA_NORMALIZED');
      } else {
        addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
      }
    } else {
      addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
      suggestedMantissa = null;
    }
  } else {
    // Multiple repeated dots or commas (e.g. "1.2.3", "0..5", "0,,5")
    addUnique(ambiguityFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');
    suggestedMantissa = null;
  }

  const candidateString =
    suggestedMantissa !== null
      ? `${sign}${suggestedMantissa}${repairedExponent !== undefined ? `e${repairedExponent}` : ''}`
      : null;
  const candidateNum = candidateString !== null ? Number(candidateString) : Number.NaN;
  const candidateIsFinite = candidateString !== null && Number.isFinite(candidateNum);

  const classification: OcrCellClassification = censored ? 'numeric_censored' : 'numeric';

  if (ambiguityFlags.length === 0 && candidateIsFinite && candidateString !== null) {
    return {
      classification,
      normalizedText: censored ? `< ${candidateString}` : candidateString,
      parsedNumericValue: candidateNum,
      censored,
      detectionLimit: censored ? candidateNum : null,
      suggestedNumericValue: null,
      suggestedNormalizedText: null,
      embeddedUnit,
      decimalStyle,
      ambiguityFlags: [],
      normalizationNotes,
    };
  }

  return {
    classification,
    normalizedText: collapsed,
    parsedNumericValue: null,
    censored,
    detectionLimit: null,
    suggestedNumericValue: candidateIsFinite ? candidateNum : null,
    suggestedNormalizedText:
      candidateIsFinite && candidateString !== null
        ? censored
          ? `< ${candidateString}`
          : candidateString
        : null,
    embeddedUnit,
    decimalStyle,
    ambiguityFlags,
    normalizationNotes,
  };
}

interface InternalAuditedCellEnvelope {
  readonly cell: OcrAuditedCell;
  readonly decimalStyle: 'dot' | 'comma' | 'none';
}

function auditSingleCell(
  token: OcrCellToken,
  pageNumber: number,
  pageRejectedForRotation: boolean,
  policy: ResolvedOcrQualityPolicy,
  numericColumnSet: ReadonlySet<number>,
  headerRowSet: ReadonlySet<number>,
): InternalAuditedCellEnvelope {
  const tableId =
    token.tableId !== undefined && token.tableId.trim().length > 0
      ? token.tableId.trim()
      : `table-p${pageNumber}-1`;
  const cellId = `p${pageNumber}:${tableId}:r${token.rowIndex}:c${token.colIndex}`;

  const isHeader =
    token.kindHint === 'header' ||
    (token.kindHint !== 'numeric' && headerRowSet.has(token.rowIndex));
  const forceNumericContext =
    token.kindHint === 'numeric' ||
    (!isHeader && token.kindHint !== 'text' && numericColumnSet.has(token.colIndex));

  const inspection = inspectScientificCellToken(token.rawText, {
    decimalConvention: policy.decimalConvention,
    forceNumericContext,
    isHeader,
  });

  const isNumericCell =
    inspection.classification === 'numeric' || inspection.classification === 'numeric_censored';
  const appliedThreshold = isNumericCell
    ? policy.minNumericCellConfidence
    : policy.minAutoAcceptConfidence;

  const quarantineReasons: OcrQuarantineReason[] = [];

  if (pageRejectedForRotation) {
    addUnique(quarantineReasons, 'PAGE_ROTATED_WITHOUT_DESKEW');
  }
  if (token.pageNumber !== pageNumber) {
    addUnique(quarantineReasons, 'PAGE_NUMBER_MISMATCH');
  }
  if (!isValidBoundingBox(token.bbox)) {
    addUnique(quarantineReasons, 'INVALID_BOUNDING_BOX');
  }

  const confidenceValid =
    Number.isFinite(token.confidence) && token.confidence >= 0 && token.confidence <= 1;
  if (!confidenceValid) {
    addUnique(quarantineReasons, 'INVALID_CONFIDENCE_SCORE');
  } else if (token.confidence < appliedThreshold) {
    addUnique(
      quarantineReasons,
      isNumericCell ? 'LOW_NUMERIC_CONFIDENCE' : 'LOW_TEXT_CONFIDENCE',
    );
  }

  if (inspection.ambiguityFlags.length > 0) {
    addUnique(quarantineReasons, 'AMBIGUOUS_SCIENTIFIC_TOKEN');
  }

  const quarantined = quarantineReasons.length > 0;

  return {
    decimalStyle: inspection.decimalStyle,
    cell: {
      cellId,
      pageNumber,
      tableId,
      rowIndex: token.rowIndex,
      colIndex: token.colIndex,
      rawText: token.rawText,
      normalizedText: inspection.normalizedText,
      classification: inspection.classification,
      confidence: token.confidence,
      appliedConfidenceThreshold: appliedThreshold,
      bbox: token.bbox,
      status: quarantined ? 'quarantined' : 'accepted',
      quarantined,
      requiresHumanVerification: quarantined,
      parsedNumericValue: pageRejectedForRotation ? null : inspection.parsedNumericValue,
      censored: inspection.censored,
      detectionLimit: pageRejectedForRotation ? null : inspection.detectionLimit,
      suggestedNumericValue:
        pageRejectedForRotation && inspection.parsedNumericValue !== null
          ? inspection.parsedNumericValue
          : inspection.suggestedNumericValue,
      suggestedNormalizedText: inspection.suggestedNormalizedText,
      embeddedUnit: inspection.embeddedUnit,
      ambiguityFlags: inspection.ambiguityFlags,
      quarantineReasons,
      normalizationNotes: inspection.normalizationNotes,
    },
  };
}

function applyColumnDecimalConsistencyPass(
  envelopes: readonly InternalAuditedCellEnvelope[],
  decimalConvention: OcrDecimalConvention,
): readonly OcrAuditedCell[] {
  if (decimalConvention !== 'auto') {
    return envelopes.map((env) => env.cell);
  }

  const stylesByColumn = new Map<string, Set<'dot' | 'comma'>>();
  for (const env of envelopes) {
    if (env.decimalStyle === 'none') continue;
    const colKey = `${env.cell.pageNumber}::${env.cell.tableId}::${env.cell.colIndex}`;
    const existing = stylesByColumn.get(colKey);
    if (existing !== undefined) {
      existing.add(env.decimalStyle);
    } else {
      stylesByColumn.set(colKey, new Set([env.decimalStyle]));
    }
  }

  const mixedColumns = new Set<string>();
  for (const [colKey, styles] of stylesByColumn.entries()) {
    if (styles.has('dot') && styles.has('comma')) {
      mixedColumns.add(colKey);
    }
  }

  if (mixedColumns.size === 0) {
    return envelopes.map((env) => env.cell);
  }

  return envelopes.map((env): OcrAuditedCell => {
    const colKey = `${env.cell.pageNumber}::${env.cell.tableId}::${env.cell.colIndex}`;
    if (!mixedColumns.has(colKey) || env.decimalStyle === 'none') {
      return env.cell;
    }

    const updatedFlags: OcrAmbiguityCode[] = [...env.cell.ambiguityFlags];
    addUnique(updatedFlags, 'OCR_MIXED_COLUMN_DECIMAL_CONVENTION');
    addUnique(updatedFlags, 'OCR_AMBIGUOUS_DECIMAL_SEPARATOR');

    const updatedReasons: OcrQuarantineReason[] = [...env.cell.quarantineReasons];
    addUnique(updatedReasons, 'AMBIGUOUS_SCIENTIFIC_TOKEN');

    const preservedSuggestion =
      env.cell.suggestedNumericValue ?? env.cell.parsedNumericValue;

    return {
      ...env.cell,
      normalizedText: env.cell.rawText.replace(/\s+/g, ' ').trim(),
      status: 'quarantined',
      quarantined: true,
      requiresHumanVerification: true,
      parsedNumericValue: null,
      detectionLimit: null,
      suggestedNumericValue: preservedSuggestion,
      suggestedNormalizedText:
        env.cell.suggestedNormalizedText ??
        (preservedSuggestion !== null
          ? env.cell.censored
            ? `< ${preservedSuggestion}`
            : String(preservedSuggestion)
          : null),
      ambiguityFlags: updatedFlags,
      quarantineReasons: updatedReasons,
    };
  });
}

function summarizeAuditedPages(
  pages: readonly OcrAuditedPage[],
  allCells: readonly OcrAuditedCell[],
): OcrAuditSummary {
  let auditedPages = 0;
  let rejectedPages = 0;
  for (const page of pages) {
    if (page.status === 'audited') {
      auditedPages += 1;
    } else {
      rejectedPages += 1;
    }
  }

  let acceptedCells = 0;
  let quarantinedCells = 0;
  let numericCells = 0;
  let quarantinedNumericCells = 0;
  let textCells = 0;
  let quarantinedTextCells = 0;
  let ambiguousCells = 0;
  let validConfidenceSum = 0;
  let validConfidenceCount = 0;
  let minConfidence: number | null = null;

  for (const cell of allCells) {
    if (cell.quarantined) {
      quarantinedCells += 1;
    } else {
      acceptedCells += 1;
    }

    const isNum =
      cell.classification === 'numeric' || cell.classification === 'numeric_censored';
    if (isNum) {
      numericCells += 1;
      if (cell.quarantined) quarantinedNumericCells += 1;
    } else if (cell.classification === 'text' || cell.classification === 'header') {
      textCells += 1;
      if (cell.quarantined) quarantinedTextCells += 1;
    }

    if (cell.ambiguityFlags.length > 0) {
      ambiguousCells += 1;
    }

    if (Number.isFinite(cell.confidence) && cell.confidence >= 0 && cell.confidence <= 1) {
      validConfidenceSum += cell.confidence;
      validConfidenceCount += 1;
      if (minConfidence === null || cell.confidence < minConfidence) {
        minConfidence = cell.confidence;
      }
    }
  }

  const totalCells = allCells.length;
  const meanConfidence =
    validConfidenceCount > 0
      ? Math.round((validConfidenceSum / validConfidenceCount) * 10000) / 10000
      : 0;
  const autoAcceptRatePct =
    totalCells > 0 ? Math.round((acceptedCells / totalCells) * 10000) / 100 : 0;

  return {
    totalPages: pages.length,
    auditedPages,
    rejectedPages,
    totalCells,
    acceptedCells,
    quarantinedCells,
    numericCells,
    quarantinedNumericCells,
    textCells,
    quarantinedTextCells,
    ambiguousCells,
    meanConfidence,
    minConfidence,
    autoAcceptRatePct,
  };
}

async function finalizeAuditReport(
  draft: Omit<OcrAuditReport, 'reportSha256'>,
): Promise<OcrAuditReport> {
  const canonicalPayload = canonicalizeForDigest({
    schemaVersion: draft.schemaVersion,
    ok: draft.ok,
    status: draft.status,
    documentId: draft.documentId,
    filename: draft.filename,
    mimeType: draft.mimeType,
    documentByteLength: draft.documentByteLength,
    documentSha256: draft.documentSha256,
    expectedSha256Verified: draft.expectedSha256Verified,
    provider: draft.provider,
    policyUsed: draft.policyUsed,
    requiresHumanVerification: draft.requiresHumanVerification,
    pages: draft.pages,
    summary: draft.summary,
    error: draft.error,
  });
  const reportSha256 = await computeDocumentSha256(canonicalPayload);
  return {
    ...draft,
    reportSha256,
  };
}

async function executeProviderWithTimeout(
  provider: OcrProviderAdapter,
  request: OcrProviderExtractRequest,
  timeoutMs: number,
): Promise<
  | { readonly ok: true; readonly response: OcrProviderExtractResponse }
  | { readonly ok: false; readonly timedOut: true; readonly message: string }
  | { readonly ok: false; readonly timedOut: false; readonly error: unknown }
> {
  const controller = new AbortController();
  let timerId: ReturnType<typeof setTimeout> | undefined;
  let didTimeout = false;

  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = setTimeout(() => {
      didTimeout = true;
      const timeoutError = new Error(
        `OCR provider "${provider.providerId}" timed out after ${timeoutMs}ms.`,
      );
      controller.abort(timeoutError);
      reject(timeoutError);
    }, timeoutMs);
  });

  let workPromise: Promise<OcrProviderExtractResponse>;
  try {
    workPromise = Promise.resolve(
      provider.extractPages({
        ...request,
        signal: controller.signal,
      }),
    );
  } catch (syncErr: unknown) {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    return { ok: false, timedOut: false, error: syncErr };
  }

  workPromise.catch((_lateErr: unknown) => {
    // Absorbed only to prevent unhandledRejection when timeout wins the race.
  });

  try {
    const response = await Promise.race([workPromise, timeoutPromise]);
    return { ok: true, response };
  } catch (err: unknown) {
    if (didTimeout) {
      return {
        ok: false,
        timedOut: true,
        message: describeUnknownError(err).message,
      };
    }
    return { ok: false, timedOut: false, error: err };
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

/**
 * Creates a zero-boot-dependency on-demand OCR extraction runner bound to a
 * pluggable OCR provider adapter (e.g., Surya, Tesseract, Vision API) and strict
 * scientific-table quality and quarantine policy.
 */
export function createOcrExtractionRunner(
  provider: OcrProviderAdapter,
  policy?: OcrQualityPolicy,
): OcrExtractionRunner {
  validateProvider(provider);
  const resolvedPolicy = resolvePolicy(policy);

  const providerSummary = {
    providerId: provider.providerId.trim(),
    displayName: provider.displayName.trim(),
    providerKind: provider.providerKind,
    version: provider.version.trim(),
  };

  const numericColumnSet = new Set<number>(resolvedPolicy.numericColumnIndices);
  const headerRowSet = new Set<number>(resolvedPolicy.headerRowIndices);

  async function extract(input: OcrDocumentInput): Promise<OcrAuditReport> {
    const startedAtMs = Date.now();
    const documentId = typeof input.documentId === 'string' ? input.documentId.trim() : '';
    const mimeType = typeof input.mimeType === 'string' ? input.mimeType.trim() : '';
    const bytes = toBytes(input.content);
    const documentSha256 = await computeDocumentSha256(bytes);

    const buildFailure = async (
      status: OcrReportStatus,
      code: OcrAuditErrorCode,
      message: string,
      expectedSha256Verified: boolean | null,
      causeName?: string,
    ): Promise<OcrAuditReport> => {
      const errorObj: OcrAuditError = {
        code,
        message,
        providerId: providerSummary.providerId,
        ...(causeName !== undefined ? { causeName } : {}),
      };
      return finalizeAuditReport({
        schemaVersion: OCR_AUDIT_REPORT_SCHEMA_VERSION,
        ok: false,
        status,
        documentId,
        ...(input.filename !== undefined ? { filename: input.filename } : {}),
        mimeType,
        documentByteLength: bytes.byteLength,
        documentSha256,
        expectedSha256Verified,
        provider: providerSummary,
        policyUsed: resolvedPolicy,
        elapsedMs: Math.max(0, Date.now() - startedAtMs),
        requiresHumanVerification: true,
        pages: [],
        cells: [],
        quarantinedCells: [],
        summary: summarizeAuditedPages([], []),
        error: errorObj,
      });
    };

    if (documentId.length === 0) {
      return buildFailure(
        'input_validation_error',
        'OCR_INVALID_DOCUMENT_ID',
        'Document extraction requires a non-empty documentId.',
        null,
      );
    }

    if (bytes.byteLength === 0) {
      return buildFailure(
        'input_validation_error',
        'OCR_EMPTY_DOCUMENT',
        `Document "${documentId}" has zero bytes; refusing to invoke OCR provider.`,
        null,
      );
    }

    let expectedSha256Verified: boolean | null = null;
    if (input.expectedSha256 !== undefined) {
      const expectedNormalized = input.expectedSha256.trim().toLowerCase();
      if (
        !HEX_256_RE.test(expectedNormalized) ||
        !constantTimeHexEqual(documentSha256, expectedNormalized)
      ) {
        return buildFailure(
          'input_validation_error',
          'OCR_DOCUMENT_HASH_MISMATCH',
          `Document "${documentId}" SHA-256 integrity verification failed (expected ${expectedNormalized}, computed ${documentSha256}).`,
          false,
        );
      }
      expectedSha256Verified = true;
    }

    if (
      provider.supportedMimeTypes !== undefined &&
      provider.supportedMimeTypes.length > 0 &&
      !provider.supportedMimeTypes.includes(mimeType)
    ) {
      return buildFailure(
        'input_validation_error',
        'OCR_UNSUPPORTED_MIME_TYPE',
        `Provider "${providerSummary.providerId}" does not support MIME type "${mimeType}".`,
        expectedSha256Verified,
      );
    }

    const request: OcrProviderExtractRequest = {
      documentId,
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      mimeType,
      documentBytes: bytes,
      documentSha256,
      ...(input.pageNumbers !== undefined ? { pageNumbers: input.pageNumbers } : {}),
      ...(input.localeHint !== undefined ? { localeHint: input.localeHint } : {}),
    };

    const execResult = await executeProviderWithTimeout(
      provider,
      request,
      resolvedPolicy.timeoutMs,
    );

    if (!execResult.ok) {
      if (execResult.timedOut) {
        return buildFailure(
          'provider_timeout',
          'OCR_PROVIDER_TIMEOUT',
          execResult.message,
          expectedSha256Verified,
          'TimeoutError',
        );
      }
      const errInfo = describeUnknownError(execResult.error);
      return buildFailure(
        'provider_error',
        'OCR_PROVIDER_ERROR',
        `OCR provider "${providerSummary.providerId}" failed: ${errInfo.message}`,
        expectedSha256Verified,
        errInfo.name,
      );
    }

    const response = execResult.response;
    if (
      response === null ||
      response === undefined ||
      typeof response !== 'object' ||
      !Array.isArray(response.pages)
    ) {
      return buildFailure(
        'input_validation_error',
        'OCR_MALFORMED_PROVIDER_RESPONSE',
        `OCR provider "${providerSummary.providerId}" returned a malformed response without a pages array.`,
        expectedSha256Verified,
      );
    }

    if (response.pages.length === 0) {
      return buildFailure(
        'rejected_quality_policy',
        'OCR_EMPTY_EXTRACTION',
        `OCR provider "${providerSummary.providerId}" returned zero pages for document "${documentId}".`,
        expectedSha256Verified,
      );
    }

    const sortedPages = [...response.pages].sort((a, b) => a.pageNumber - b.pageNumber);
    const auditedPages: OcrAuditedPage[] = [];
    const allAuditedCells: OcrAuditedCell[] = [];

    for (const rawPage of sortedPages) {
      const rotationDegrees =
        rawPage.rotationDegrees !== undefined && Number.isFinite(rawPage.rotationDegrees)
          ? rawPage.rotationDegrees
          : 0;
      const deskewApplied = rawPage.deskewApplied === true;
      const isRotatedBeyondTolerance =
        Math.abs(rotationDegrees) > resolvedPolicy.maxAllowedSkewDegrees;
      const rejectedForRotation =
        resolvedPolicy.rejectRotatedPagesWithoutDeskew &&
        isRotatedBeyondTolerance &&
        !deskewApplied;

      const pageWarnings: string[] = rawPage.warnings ? [...rawPage.warnings] : [];
      if (rejectedForRotation) {
        pageWarnings.push(
          `Page ${rawPage.pageNumber} rejected: rotation ${rotationDegrees}deg exceeds tolerance (${resolvedPolicy.maxAllowedSkewDegrees}deg) without deskew.`,
        );
      }

      const sortedTokens = [...rawPage.cells].sort((a, b) => {
        const tableA = a.tableId?.trim() || `table-p${rawPage.pageNumber}-1`;
        const tableB = b.tableId?.trim() || `table-p${rawPage.pageNumber}-1`;
        const tableCmp = compareAscii(tableA, tableB);
        if (tableCmp !== 0) return tableCmp;
        if (a.rowIndex !== b.rowIndex) return a.rowIndex - b.rowIndex;
        return a.colIndex - b.colIndex;
      });

      const envelopes = sortedTokens.map((token) =>
        auditSingleCell(
          token,
          rawPage.pageNumber,
          rejectedForRotation,
          resolvedPolicy,
          numericColumnSet,
          headerRowSet,
        ),
      );

      const pageCells = applyColumnDecimalConsistencyPass(
        envelopes,
        resolvedPolicy.decimalConvention,
      );

      let pageAccepted = 0;
      let pageQuarantined = 0;
      for (const cell of pageCells) {
        if (cell.quarantined) {
          pageQuarantined += 1;
        } else {
          pageAccepted += 1;
        }
        allAuditedCells.push(cell);
      }

      auditedPages.push({
        pageNumber: rawPage.pageNumber,
        status: rejectedForRotation ? 'rejected_rotated_without_deskew' : 'audited',
        rotationDegrees,
        deskewApplied,
        ...(rawPage.widthPx !== undefined ? { widthPx: rawPage.widthPx } : {}),
        ...(rawPage.heightPx !== undefined ? { heightPx: rawPage.heightPx } : {}),
        ...(rawPage.dpi !== undefined ? { dpi: rawPage.dpi } : {}),
        totalCells: pageCells.length,
        acceptedCells: pageAccepted,
        quarantinedCells: pageQuarantined,
        cells: pageCells,
        warnings: pageWarnings,
      });
    }

    const summary = summarizeAuditedPages(auditedPages, allAuditedCells);
    const quarantinedCells = allAuditedCells.filter((cell) => cell.quarantined);
    const allPagesRejected = summary.totalPages > 0 && summary.auditedPages === 0;
    const requiresHumanVerification =
      allPagesRejected || summary.rejectedPages > 0 || quarantinedCells.length > 0;

    let reportStatus: OcrReportStatus;
    let ok: boolean;
    let policyError: OcrAuditError | undefined;

    if (allPagesRejected) {
      reportStatus = 'rejected_quality_policy';
      ok = false;
      policyError = {
        code: 'OCR_ALL_PAGES_REJECTED_ROTATION',
        message: `All ${summary.totalPages} page(s) in document "${documentId}" were rejected due to rotation without deskew.`,
        providerId: providerSummary.providerId,
      };
    } else if (requiresHumanVerification) {
      reportStatus = 'completed_with_quarantine';
      ok = true;
    } else {
      reportStatus = 'completed_clean';
      ok = true;
    }

    return finalizeAuditReport({
      schemaVersion: OCR_AUDIT_REPORT_SCHEMA_VERSION,
      ok,
      status: reportStatus,
      documentId,
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      mimeType,
      documentByteLength: bytes.byteLength,
      documentSha256,
      expectedSha256Verified,
      provider: providerSummary,
      policyUsed: resolvedPolicy,
      elapsedMs: Math.max(0, Date.now() - startedAtMs),
      requiresHumanVerification,
      pages: auditedPages,
      cells: allAuditedCells,
      quarantinedCells,
      summary,
      ...(policyError !== undefined ? { error: policyError } : {}),
      ...(response.engineMetadata !== undefined ? { engineMetadata: response.engineMetadata } : {}),
    });
  }

  return {
    providerId: providerSummary.providerId,
    policy: resolvedPolicy,
    extract,
  };
}

function normalizeHeaderLabel(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveColumnIndex(
  selector: OcrColumnSelector | undefined,
  headerRowCells: ReadonlyMap<number, OcrAuditedCell>,
): number | null {
  if (selector === undefined) return null;
  const candidates: readonly (number | string)[] = Array.isArray(selector)
    ? selector
    : [selector];

  for (const item of candidates) {
    if (typeof item === 'number') {
      if (Number.isInteger(item) && item >= 0) {
        return item;
      }
      continue;
    }
    const target = normalizeHeaderLabel(item);
    if (target.length === 0) continue;
    for (const [colIdx, cell] of headerRowCells.entries()) {
      if (normalizeHeaderLabel(cell.rawText) === target) {
        return colIdx;
      }
      if (normalizeHeaderLabel(cell.normalizedText) === target) {
        return colIdx;
      }
    }
  }
  return null;
}

/**
 * Converts audited OCR tables into standardized TUPLAx candidate records ready for
 * the AT-037 Multi-Extractor Consensus Matrix, preserving exact page number,
 * bounding boxes, and per-cell confidence scores while isolating quarantined rows.
 */
export function convertOcrTablesToTuplaxCandidates(
  report: OcrAuditReport,
  columnMap: OcrTuplaxColumnMap,
): OcrTuplaxConversionResult {
  const extractorId =
    columnMap.extractorId !== undefined && columnMap.extractorId.trim().length > 0
      ? columnMap.extractorId.trim()
      : `ocr:${report.provider.providerId}`;
  const extractorWeight = columnMap.extractorWeight ?? 1;
  if (!Number.isFinite(extractorWeight) || extractorWeight <= 0) {
    throw new RangeError(
      '[OCR_TUPLAX_INVALID_WEIGHT] columnMap.extractorWeight must be a finite number > 0.',
    );
  }

  const includeQuarantined = columnMap.includeQuarantinedInCandidateSet === true;
  const criticalParamSet = new Set<string>(
    (columnMap.criticalParameters ?? []).map((p) => p.trim().toLowerCase()),
  );

  const candidates: OcrTuplaxCandidate[] = [];
  const quarantinedCandidates: OcrQuarantinedTuplaxCandidate[] = [];
  const warnings: string[] = [];
  const pagesCoveredSet = new Set<number>();

  let totalDataRowsEvaluated = 0;
  let skippedIncompleteRowCount = 0;

  if (!report.ok && report.pages.length === 0) {
    warnings.push(
      `OCR audit report "${report.documentId}" failed (${report.status}); zero TUPLAx candidates produced.`,
    );
    return {
      schemaVersion: OCR_TUPLAX_BRIDGE_SCHEMA_VERSION,
      documentId: report.documentId,
      documentSha256: report.documentSha256,
      extractorId,
      candidates: [],
      quarantinedCandidates: [],
      tuplaxCandidateSet: {
        extractorId,
        extractorWeight,
        tuples: [],
      },
      stats: {
        totalDataRowsEvaluated: 0,
        readyCandidateCount: 0,
        quarantinedCandidateCount: 0,
        skippedIncompleteRowCount: 0,
        pagesCovered: [],
      },
      warnings,
    };
  }

  const pageHeaderSkipSet =
    columnMap.headerRowIndex !== undefined
      ? columnMap.headerRowIndex >= 0
        ? new Set<number>([columnMap.headerRowIndex])
        : new Set<number>()
      : new Set<number>(report.policyUsed.headerRowIndices);
  const headerLookupRowIndex =
    columnMap.headerRowIndex !== undefined
      ? columnMap.headerRowIndex
      : report.policyUsed.headerRowIndices[0] ?? 0;

  for (const page of report.pages) {
    // Group cells by tableId within this page
    const tablesOnPage = new Map<string, OcrAuditedCell[]>();
    for (const cell of page.cells) {
      if (
        columnMap.tableIdFilter !== undefined &&
        cell.tableId !== columnMap.tableIdFilter
      ) {
        continue;
      }
      const list = tablesOnPage.get(cell.tableId);
      if (list !== undefined) {
        list.push(cell);
      } else {
        tablesOnPage.set(cell.tableId, [cell]);
      }
    }

    const sortedTableIds = [...tablesOnPage.keys()].sort(compareAscii);

    for (const tableId of sortedTableIds) {
      const tableCells = tablesOnPage.get(tableId);
      if (tableCells === undefined || tableCells.length === 0) continue;

      const rowsMap = new Map<number, Map<number, OcrAuditedCell>>();
      for (const cell of tableCells) {
        let rowCols = rowsMap.get(cell.rowIndex);
        if (rowCols === undefined) {
          rowCols = new Map<number, OcrAuditedCell>();
          rowsMap.set(cell.rowIndex, rowCols);
        }
        rowCols.set(cell.colIndex, cell);
      }

      const headerCells =
        headerLookupRowIndex >= 0
          ? rowsMap.get(headerLookupRowIndex) ?? new Map<number, OcrAuditedCell>()
          : new Map<number, OcrAuditedCell>();

      const valueCol = resolveColumnIndex(columnMap.valueColumn, headerCells);
      const entityCol = resolveColumnIndex(columnMap.entityColumn, headerCells);
      const parameterCol = resolveColumnIndex(columnMap.parameterColumn, headerCells);
      const unitCol = resolveColumnIndex(columnMap.unitColumn, headerCells);
      const detectionLimitCol = resolveColumnIndex(
        columnMap.detectionLimitColumn,
        headerCells,
      );

      const sortedRowIndices = [...rowsMap.keys()].sort((a, b) => a - b);

      if (valueCol === null) {
        warnings.push(
          `Unable to resolve valueColumn on page ${page.pageNumber} table "${tableId}".`,
        );
        for (const rowIndex of sortedRowIndices) {
          if (pageHeaderSkipSet.has(rowIndex)) continue;
          const rowCols = rowsMap.get(rowIndex);
          if (rowCols === undefined) continue;
          const rowCellList = [...rowCols.values()];
          const firstCell = rowCellList[0];
          if (firstCell === undefined) continue;
          totalDataRowsEvaluated += 1;
          skippedIncompleteRowCount += 1;
          pagesCoveredSet.add(page.pageNumber);
          const finiteConfidences = rowCellList
            .map((c) => c.confidence)
            .filter((conf) => Number.isFinite(conf) && conf >= 0 && conf <= 1);
          const safeRowMinConfidence =
            finiteConfidences.length > 0 ? Math.min(...finiteConfidences) : 0;
          quarantinedCandidates.push({
            tupleId: `ocr:${report.documentId}:p${page.pageNumber}:${tableId}:r${rowIndex}:unresolved`,
            documentSha256: report.documentSha256,
            pageNumber: page.pageNumber,
            tableId,
            rowIndex,
            sourceTableRef: `page-${page.pageNumber}/${tableId}/row-${rowIndex}`,
            entityKey: null,
            parameterKey: null,
            rawValueText: null,
            suggestedNumericValue: null,
            unit: null,
            censored: false,
            confidence: firstCell.confidence,
            rowMinConfidence: safeRowMinConfidence,
            bbox: firstCell.bbox,
            requiresHumanVerification: true,
            skipReasons: ['UNRESOLVABLE_VALUE_COLUMN'],
            ambiguityFlags: [],
            quarantineReasons: [],
            auditedCellIds: rowCellList.map((c) => c.cellId),
          });
        }
        continue;
      }

      for (const rowIndex of sortedRowIndices) {
        if (pageHeaderSkipSet.has(rowIndex)) continue;
        const rowCols = rowsMap.get(rowIndex);
        if (rowCols === undefined) continue;

        const allRowCells = [...rowCols.values()];
        if (allRowCells.every((c) => c.classification === 'empty')) {
          continue;
        }

        totalDataRowsEvaluated += 1;
        pagesCoveredSet.add(page.pageNumber);

        const valueCell = rowCols.get(valueCol);
        const entityCell = entityCol !== null ? rowCols.get(entityCol) : undefined;
        const parameterCell = parameterCol !== null ? rowCols.get(parameterCol) : undefined;
        const unitCell = unitCol !== null ? rowCols.get(unitCol) : undefined;
        const dlCell =
          detectionLimitCol !== null ? rowCols.get(detectionLimitCol) : undefined;

        const involvedCells: OcrAuditedCell[] = [];
        if (entityCell !== undefined) involvedCells.push(entityCell);
        if (parameterCell !== undefined) involvedCells.push(parameterCell);
        if (valueCell !== undefined) involvedCells.push(valueCell);
        if (unitCell !== undefined) involvedCells.push(unitCell);
        if (dlCell !== undefined) involvedCells.push(dlCell);

        const entityKeyCandidate =
          entityCell !== undefined && entityCell.normalizedText.trim().length > 0
            ? entityCell.normalizedText.trim()
            : columnMap.defaultEntityKey !== undefined &&
                columnMap.defaultEntityKey.trim().length > 0
              ? columnMap.defaultEntityKey.trim()
              : null;

        const parameterKeyCandidate =
          parameterCell !== undefined && parameterCell.normalizedText.trim().length > 0
            ? parameterCell.normalizedText.trim()
            : columnMap.defaultParameterKey !== undefined &&
                columnMap.defaultParameterKey.trim().length > 0
              ? columnMap.defaultParameterKey.trim()
              : null;

        const unitCandidate =
          unitCell !== undefined && unitCell.normalizedText.trim().length > 0
            ? unitCell.normalizedText.trim()
            : valueCell !== undefined && valueCell.embeddedUnit !== null
              ? valueCell.embeddedUnit
              : columnMap.defaultUnit !== undefined &&
                  columnMap.defaultUnit.trim().length > 0
                ? columnMap.defaultUnit.trim()
                : null;

        const skipReasons: OcrTuplaxRowSkipReason[] = [];
        if (page.status !== 'audited') {
          addUnique(skipReasons, 'PAGE_REJECTED');
        }
        if (entityKeyCandidate === null) {
          addUnique(skipReasons, 'MISSING_ENTITY_KEY');
        }
        if (parameterKeyCandidate === null) {
          addUnique(skipReasons, 'MISSING_PARAMETER_KEY');
        }
        if (valueCell === undefined || valueCell.classification === 'empty') {
          addUnique(skipReasons, 'MISSING_VALUE_CELL');
        }
        if (unitCandidate === null) {
          addUnique(skipReasons, 'MISSING_UNIT');
        }
        if (valueCell !== undefined && valueCell.quarantined) {
          addUnique(skipReasons, 'VALUE_CELL_QUARANTINED');
        }
        if (
          (entityCell !== undefined && entityCell.quarantined) ||
          (parameterCell !== undefined && parameterCell.quarantined) ||
          (unitCell !== undefined && unitCell.quarantined) ||
          (dlCell !== undefined && dlCell.quarantined)
        ) {
          addUnique(skipReasons, 'METADATA_CELL_QUARANTINED');
        }

        const combinedAmbiguityFlags: OcrAmbiguityCode[] = [];
        const combinedQuarantineReasons: OcrQuarantineReason[] = [];
        let rowMinConfidence = 1;
        let hasFiniteConfidence = false;

        for (const cell of involvedCells) {
          for (const flag of cell.ambiguityFlags) {
            addUnique(combinedAmbiguityFlags, flag);
          }
          for (const reason of cell.quarantineReasons) {
            addUnique(combinedQuarantineReasons, reason);
          }
          if (Number.isFinite(cell.confidence) && cell.confidence >= 0 && cell.confidence <= 1) {
            if (!hasFiniteConfidence || cell.confidence < rowMinConfidence) {
              rowMinConfidence = cell.confidence;
              hasFiniteConfidence = true;
            }
          }
        }
        if (!hasFiniteConfidence) {
          rowMinConfidence = 0;
        }

        const tupleId = `ocr:${report.documentId}:p${page.pageNumber}:${tableId}:r${rowIndex}:c${valueCol}`;
        const sourceTableRef = `page-${page.pageNumber}/${tableId}/row-${rowIndex}`;

        if (skipReasons.length > 0) {
          const isMissingFields =
            skipReasons.includes('MISSING_ENTITY_KEY') ||
            skipReasons.includes('MISSING_PARAMETER_KEY') ||
            skipReasons.includes('MISSING_VALUE_CELL') ||
            skipReasons.includes('MISSING_UNIT');
          if (isMissingFields) {
            skippedIncompleteRowCount += 1;
          }

          quarantinedCandidates.push({
            tupleId,
            documentSha256: report.documentSha256,
            pageNumber: page.pageNumber,
            tableId,
            rowIndex,
            sourceTableRef,
            entityKey: entityKeyCandidate,
            parameterKey: parameterKeyCandidate,
            rawValueText: valueCell?.rawText ?? null,
            suggestedNumericValue:
              valueCell?.suggestedNumericValue ?? valueCell?.parsedNumericValue ?? null,
            unit: unitCandidate,
            censored: valueCell?.censored ?? false,
            confidence: valueCell?.confidence ?? rowMinConfidence,
            rowMinConfidence,
            bbox: valueCell?.bbox ?? involvedCells[0]?.bbox ?? null,
            requiresHumanVerification: true,
            skipReasons,
            ambiguityFlags: combinedAmbiguityFlags,
            quarantineReasons: combinedQuarantineReasons,
            auditedCellIds: involvedCells.map((c) => c.cellId),
          });

          const canIncludeFlagged =
            includeQuarantined &&
            !isMissingFields &&
            page.status === 'audited' &&
            valueCell !== undefined &&
            entityKeyCandidate !== null &&
            parameterKeyCandidate !== null &&
            unitCandidate !== null &&
            Number.isFinite(valueCell.confidence) &&
            valueCell.confidence >= 0 &&
            valueCell.confidence <= 1;

          if (!canIncludeFlagged) {
            continue;
          }

          const flaggedValue: TuplaxValue =
            valueCell.parsedNumericValue !== null
              ? valueCell.parsedNumericValue
              : valueCell.normalizedText;
          const flaggedDetectionLimit =
            dlCell !== undefined && dlCell.parsedNumericValue !== null
              ? dlCell.parsedNumericValue
              : valueCell.detectionLimit !== null
                ? valueCell.detectionLimit
                : undefined;

          candidates.push({
            tupleId,
            documentSha256: report.documentSha256,
            pageNumber: page.pageNumber,
            sourceTableRef,
            entityKey: entityKeyCandidate,
            parameterKey: parameterKeyCandidate,
            normalizedValue: flaggedValue,
            unit: unitCandidate,
            censored: valueCell.censored,
            ...(flaggedDetectionLimit !== undefined
              ? { detectionLimit: flaggedDetectionLimit }
              : {}),
            extractedBy: extractorId,
            confidence: valueCell.confidence,
            rawText: valueCell.rawText,
            ...(criticalParamSet.has(parameterKeyCandidate.toLowerCase())
              ? { criticalField: true }
              : {}),
            rowIndex,
            valueColIndex: valueCell.colIndex,
            bbox: valueCell.bbox,
            rowBboxes: {
              ...(entityCell !== undefined ? { entity: entityCell.bbox } : {}),
              ...(parameterCell !== undefined ? { parameter: parameterCell.bbox } : {}),
              value: valueCell.bbox,
              ...(unitCell !== undefined ? { unit: unitCell.bbox } : {}),
              ...(dlCell !== undefined ? { detectionLimit: dlCell.bbox } : {}),
            },
            rowMinConfidence,
            requiresHumanVerification: true,
            quarantined: true,
            auditCellId: valueCell.cellId,
            ambiguityFlags: combinedAmbiguityFlags,
            quarantineReasons: combinedQuarantineReasons,
          });
          continue;
        }

        // All required fields present and all involved cells accepted
        if (
          valueCell === undefined ||
          entityKeyCandidate === null ||
          parameterKeyCandidate === null ||
          unitCandidate === null
        ) {
          continue;
        }

        const normalizedValue: TuplaxValue =
          valueCell.parsedNumericValue !== null
            ? valueCell.parsedNumericValue
            : valueCell.normalizedText;

        const detectionLimit =
          dlCell !== undefined && dlCell.parsedNumericValue !== null
            ? dlCell.parsedNumericValue
            : valueCell.detectionLimit !== null
              ? valueCell.detectionLimit
              : undefined;

        candidates.push({
          tupleId,
          documentSha256: report.documentSha256,
          pageNumber: page.pageNumber,
          sourceTableRef,
          entityKey: entityKeyCandidate,
          parameterKey: parameterKeyCandidate,
          normalizedValue,
          unit: unitCandidate,
          censored: valueCell.censored,
          ...(detectionLimit !== undefined ? { detectionLimit } : {}),
          extractedBy: extractorId,
          confidence: valueCell.confidence,
          rawText: valueCell.rawText,
          ...(criticalParamSet.has(parameterKeyCandidate.toLowerCase())
            ? { criticalField: true }
            : {}),
          rowIndex,
          valueColIndex: valueCell.colIndex,
          bbox: valueCell.bbox,
          rowBboxes: {
            ...(entityCell !== undefined ? { entity: entityCell.bbox } : {}),
            ...(parameterCell !== undefined ? { parameter: parameterCell.bbox } : {}),
            value: valueCell.bbox,
            ...(unitCell !== undefined ? { unit: unitCell.bbox } : {}),
            ...(dlCell !== undefined ? { detectionLimit: dlCell.bbox } : {}),
          },
          rowMinConfidence,
          requiresHumanVerification: false,
          quarantined: false,
          auditCellId: valueCell.cellId,
          ambiguityFlags: [],
          quarantineReasons: [],
        });
      }
    }
  }

  const tuplaxCandidateSet: TuplaxCandidateSet = {
    extractorId,
    extractorWeight,
    tuples: candidates,
  };

  return {
    schemaVersion: OCR_TUPLAX_BRIDGE_SCHEMA_VERSION,
    documentId: report.documentId,
    documentSha256: report.documentSha256,
    extractorId,
    candidates,
    quarantinedCandidates,
    tuplaxCandidateSet,
    stats: {
      totalDataRowsEvaluated,
      readyCandidateCount: candidates.length,
      quarantinedCandidateCount: quarantinedCandidates.length,
      skippedIncompleteRowCount,
      pagesCovered: [...pagesCoveredSet].sort((a, b) => a - b),
    },
    warnings,
  };
}
