// AGPL-3.0-only — Clean-room Field Mobile PWA 3G sync, sanitized in-app support & DPA/ART legal shielding (AT-122).

/**
 * Pure, deterministic domain module for:
 *  1. Installable Field Mobile PWA Web App Manifest (`generatePwaWebManifestJson`),
 *     explicit offline caching policy (`PWA_OFFLINE_CACHE_POLICY` / `resolvePwaCacheStrategy`),
 *     validated offline photo + GPS captures (`createOfflineFieldPhotoCapture`),
 *     and order-preserving 3G batch planning (`planOffline3gSyncBatches`).
 *  2. Discreet sanitized in-app support ticketing (`buildSanitizedInAppSupportTicket`)
 *     that strips LGPD personal identifiers and credentials/secrets prior to dispatch
 *     to `ecbyts_admin`, issuing a deterministic `ticketId` and WebCrypto SHA-256 receipt.
 *  3. Legal shielding clauses (`TECHNICAL_RESPONSIBILITY_BOUNDARY_PT_BR`) and
 *     Enterprise DPA generator (`generateEnterpriseDpaDocument` / `computeEnterpriseDpaSha256`)
 *     aligned with LGPD Art. 39, GDPR Art. 28, 48-hour breach notice, zero AI training,
 *     5-year (1,825-day) statutory fiscal carve-out, and ART/TRT/RRT council boundaries.
 *
 * Strictly zero Node-only imports, zero global window access, WebCrypto-only.
 */

import { inspectSensitiveDataSpans, type SensitiveEntityKind } from './aiUserChatPiiGuard.ts';
import {
  canonicalizeJsonDeterministic,
  isSha256Hex64,
  sha256HexFromText,
} from './cryptoCanonicalCore.ts';
import { STATUTORY_FISCAL_RETENTION_DAYS } from './lgpdPortabilityErasure.ts';

export const FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION =
  'ecbt.field-pwa-support-legal/1.0.0' as const;

export const DEFAULT_ECBYTS_PWA_ORIGIN = 'https://ecbyts.com' as const;
export const GPS_LOW_ACCURACY_THRESHOLD_METERS = 15 as const;
export const DEFAULT_OFFLINE_3G_MAX_BATCH_BYTES = 512_000 as const;
export const ESTIMATED_3G_UPLINK_BYTES_PER_SECOND = 32_000 as const;
export const DPA_INCIDENT_NOTIFICATION_HOURS = 48 as const;
export const DPA_SUBPROCESSOR_ADVANCE_NOTICE_DAYS = 30 as const;
export const DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS = STATUTORY_FISCAL_RETENTION_DAYS;
export const FIELD_CRS_DATUM_LABEL =
  'SIRGAS 2000 / WGS 84 (EPSG:4674 / EPSG:4326)' as const;

export const SUPPORT_TICKET_CHANNEL = 'ecbyts_admin_in_app_support' as const;
export const SUPPORT_UI_TRIGGER_LABEL_PT_BR = 'Reportar problema' as const;

export type FieldPwaLegalErrorCode =
  | 'INVALID_ORIGIN'
  | 'INVALID_IDENTIFIER'
  | 'INVALID_GPS_COORDINATE'
  | 'INVALID_GPS_ACCURACY'
  | 'INVALID_TIMESTAMP_ISO'
  | 'INVALID_PHOTO_BYTE_LENGTH'
  | 'INVALID_PHOTO_SHA256'
  | 'INVALID_BATCH_LIMIT'
  | 'DUPLICATE_CAPTURE_ID'
  | 'INVALID_SUPPORT_INPUT'
  | 'INVALID_CNPJ'
  | 'INVALID_EMAIL'
  | 'INVALID_RETENTION_DAYS'
  | 'INVALID_DPA_INPUT';

export class FieldPwaLegalError extends Error {
  readonly code: FieldPwaLegalErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: FieldPwaLegalErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'FieldPwaLegalError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

// ---------------------------------------------------------------------------
// 1. Installable Field Mobile PWA Manifest & 3G Offline Photo+GPS Sync Queue
// ---------------------------------------------------------------------------

export interface PwaManifestIcon {
  readonly src: string;
  readonly sizes: string;
  readonly type: string;
  readonly purpose: 'any' | 'maskable' | 'any maskable';
}

export interface PwaManifestShortcut {
  readonly id: 'field_collect' | 'studio_3d';
  readonly name: string;
  readonly short_name: string;
  readonly description: string;
  readonly url: string;
  readonly icons: readonly PwaManifestIcon[];
}

export interface PwaWebAppManifest {
  readonly id: string;
  readonly name: string;
  readonly short_name: 'Ecbyts';
  readonly description: string;
  readonly lang: 'pt-BR';
  readonly dir: 'ltr';
  readonly start_url: '/?source=pwa';
  readonly scope: '/';
  readonly display: 'standalone';
  readonly display_override: readonly ['standalone', 'minimal-ui'];
  readonly orientation: 'any';
  readonly theme_color: string;
  readonly background_color: string;
  readonly categories: readonly string[];
  readonly icons: readonly PwaManifestIcon[];
  readonly shortcuts: readonly PwaManifestShortcut[];
}

export type PwaCacheStrategy = 'cache_first' | 'network_first' | 'never_cache';

export interface PwaCachePolicyRule {
  readonly ruleId: string;
  readonly strategy: PwaCacheStrategy;
  readonly pathPrefixes: readonly string[];
  readonly exactPaths: readonly string[];
  readonly fileExtensions: readonly string[];
  readonly maxAgeSeconds: number;
  readonly allowOfflineFallback: boolean;
  readonly rationalePtBr: string;
}

export interface PwaOfflineCachePolicy {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly cacheNamespace: string;
  readonly defaultStrategy: 'network_first';
  readonly rules: readonly PwaCachePolicyRule[];
  readonly byStrategy: Readonly<{
    readonly cache_first: readonly string[];
    readonly network_first: readonly string[];
    readonly never_cache: readonly string[];
  }>;
}

export interface PwaCacheResolution {
  readonly normalizedPath: string;
  readonly strategy: PwaCacheStrategy;
  readonly matchedRuleId: string;
  readonly allowOfflineFallback: boolean;
}

export interface CreateOfflineFieldPhotoCaptureInput {
  readonly captureId: string;
  readonly projectId: string;
  readonly stationId: string;
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly accuracyMeters: number;
  readonly capturedAtIso: string;
  readonly photoByteLength: number;
  readonly photoContentSha256: string;
  readonly note?: string;
}

export type GpsAccuracyQualityTier = 'high' | 'acceptable' | 'low';

export interface OfflineFieldPhotoCaptureRecord {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly captureId: string;
  readonly projectId: string;
  readonly stationId: string;
  readonly coordinateDatum: typeof FIELD_CRS_DATUM_LABEL;
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly accuracyMeters: number;
  readonly lowGpsAccuracyFlag: boolean;
  readonly gpsQualityTier: GpsAccuracyQualityTier;
  readonly warnings: readonly string[];
  readonly capturedAtIso: string;
  readonly photoByteLength: number;
  readonly photoContentSha256: string;
  readonly note: string;
  readonly syncStatus: 'pending_offline';
  readonly immutable: true;
}

export interface Offline3gSyncBatch {
  readonly batchNumber: number;
  readonly batchId: string;
  readonly captureIds: readonly string[];
  readonly captures: readonly OfflineFieldPhotoCaptureRecord[];
  readonly totalBytes: number;
  readonly remainingBudgetBytes: number;
  readonly estimated3gUploadSeconds: number;
}

export interface OversizedFieldAttachmentFlag {
  readonly captureId: string;
  readonly originalIndex: number;
  readonly photoByteLength: number;
  readonly maxBatchBytes: number;
  readonly excessBytes: number;
  readonly reasonCode: 'EXCEEDS_MAX_BATCH_BYTES';
  readonly guidancePtBr: string;
  readonly capture: OfflineFieldPhotoCaptureRecord;
}

export interface Offline3gSyncPlan {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly maxBatchBytes: number;
  readonly preservesCaptureOrder: true;
  readonly totalInputCaptures: number;
  readonly totalSyncableCaptures: number;
  readonly totalOversizedCaptures: number;
  readonly totalSyncableBytes: number;
  readonly totalOversizedBytes: number;
  readonly batchCount: number;
  readonly batches: readonly Offline3gSyncBatch[];
  readonly oversizedCaptureIds: readonly string[];
  readonly oversizedCaptures: readonly OversizedFieldAttachmentFlag[];
}

// ---------------------------------------------------------------------------
// 2. Discreet Sanitized In-App Support ("Reportar problema")
// ---------------------------------------------------------------------------

export interface InAppSupportTicketInput {
  readonly summary: string;
  readonly details: string;
  readonly activeRoute: string;
  readonly activeSectorId?: string | null;
  readonly buildHash: string;
  readonly consoleErrorCount: number;
  readonly locale: string;
  readonly submittedAtIso: string;
}

export interface SanitizedSupportTicketPayload {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly channel: typeof SUPPORT_TICKET_CHANNEL;
  readonly summary: string;
  readonly details: string;
  readonly activeRoute: string;
  readonly activeSectorId: string | null;
  readonly buildHash: string;
  readonly consoleErrorCount: number;
  readonly locale: string;
  readonly submittedAtIso: string;
}

export interface SupportRedactionReport {
  readonly emailRedactions: number;
  readonly cpfRedactions: number;
  readonly cnpjRedactions: number;
  readonly phoneRedactions: number;
  readonly secretRedactions: number;
  readonly totalRedactions: number;
  readonly strippedControlCharCount: number;
  readonly zeroLeakVerified: boolean;
}

export interface SanitizedInAppSupportTicket {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly targetAdminChannel: typeof SUPPORT_TICKET_CHANNEL;
  readonly uiTriggerLabelPtBr: typeof SUPPORT_UI_TRIGGER_LABEL_PT_BR;
  readonly ticketId: string;
  readonly receiptSha256: string;
  readonly sanitizedPayload: SanitizedSupportTicketPayload;
  readonly redactionReport: SupportRedactionReport;
  readonly userConfirmationPtBr: string;
}

// ---------------------------------------------------------------------------
// 3. Legal Shielding (Enterprise DPA + ART/TRT/RRT Clauses)
// ---------------------------------------------------------------------------

export const TECHNICAL_RESPONSIBILITY_BOUNDARY_PT_BR: string =
  'CLÁUSULA DE RESPONSABILIDADE TÉCNICA PROFISSIONAL (ART / TRT / RRT): ' +
  'A plataforma Ecbyts (ecbyts-zero) é exclusivamente uma ferramenta computacional determinística ' +
  'de apoio à decisão, modelagem ambiental/ocupacional e rastreabilidade documental/criptográfica. ' +
  'O uso do software, de seus cálculos, malhas 3D/4D, relatórios ou registros de campo NÃO estabelece ' +
  'nem substitui a responsabilidade técnica legalmente registrada por profissional habilitado junto ' +
  'aos conselhos de classe competentes — incluindo ART (Anotação de Responsabilidade Técnica no CREA, ' +
  'CRQ ou CRBio), TRT (Termo de Responsabilidade Técnica no CFT) e RRT (Registro de Responsabilidade ' +
  'Técnica no CAU) — tampouco substitui ensaios de laboratórios acreditados de terceira parte ' +
  '(ABNT NBR ISO/IEC 17025) ou organismos acreditados de avaliação de conformidade e auditoria de ' +
  'terceira parte (INMETRO/CGCRE). Eventuais declarações ambientais emitidas no sistema configuram ' +
  'exclusivamente autodeclaração de 1ª parte nos termos da ABNT NBR ISO 14021, sob integral ' +
  'responsabilidade técnica e jurídica do contratante e de seu responsável técnico habilitado.';

export interface GenerateEnterpriseDpaInput {
  readonly controllerLegalName: string;
  readonly controllerCnpj: string;
  readonly dpoContactEmail: string;
  readonly effectiveDateIso: string;
  readonly retentionDays: number;
}

export interface EnterpriseDpaClause {
  readonly clauseNumber: string;
  readonly clauseId: string;
  readonly titlePtBr: string;
  readonly legalBasis: string;
  readonly summaryPtBr: string;
  readonly textPtBr: string;
}

export interface EnterpriseDpaProcessorRoleClause extends EnterpriseDpaClause {
  readonly clauseId: 'processor_role';
  readonly controllerActsAs: 'CONTROLADOR_LGPD_CONTROLLER_GDPR';
  readonly processorActsAs: 'OPERADOR_LGPD_ART39_PROCESSOR_GDPR_ART28';
  readonly documentedInstructionsOnly: true;
}

export interface EnterpriseDpaSubprocessorClause extends EnterpriseDpaClause {
  readonly clauseId: 'subprocessor_transparency';
  readonly priorWrittenAuthorizationRequired: true;
  readonly advanceNoticeDays: typeof DPA_SUBPROCESSOR_ADVANCE_NOTICE_DAYS;
  readonly flowDownObligationsMandatory: true;
}

export interface EnterpriseDpaZeroAiTrainingClause extends EnterpriseDpaClause {
  readonly clauseId: 'zero_ai_training_guarantee';
  readonly modelTrainingProhibited: true;
  readonly zeroDataRetentionRequiredForAi: true;
  readonly localPiiScrubbingBeforeAiEgress: true;
}

export interface EnterpriseDpaIncidentClause extends EnterpriseDpaClause {
  readonly clauseId: 'incident_notification';
  readonly notificationWindowHours: typeof DPA_INCIDENT_NOTIFICATION_HOURS;
}

export interface EnterpriseDpaRetentionClause extends EnterpriseDpaClause {
  readonly clauseId: 'retention_and_statutory_carve_out';
  readonly operationalRetentionDays: number;
  readonly statutoryRetentionCarveOutDays: typeof DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS;
}

export interface EnterpriseDpaTechnicalBoundaryClause extends EnterpriseDpaClause {
  readonly clauseId: 'technical_responsibility_boundary';
  readonly coveredCouncils: readonly ['CREA', 'CFT', 'CAU', 'CRQ', 'CRBio'];
  readonly coveredInstruments: readonly ['ART', 'TRT', 'RRT'];
  readonly replacesProfessionalResponsibility: false;
  readonly replacesAccreditedThirdPartyBody: false;
}

export interface EnterpriseDpaDocumentBody {
  readonly schemaVersion: typeof FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION;
  readonly agreementFramework: 'LGPD_ART39_GDPR_ART28';
  readonly titlePtBr: string;
  readonly effectiveDateIso: string;
  readonly controller: Readonly<{
    readonly legalName: string;
    readonly cnpj: string;
    readonly dpoContactEmail: string;
  }>;
  readonly processor: Readonly<{
    readonly legalName: string;
    readonly cnpj: '68.538.915/0001-99';
    readonly headquartersAddress: string;
    readonly roleCode: 'OPERADOR_LGPD_ART39_PROCESSOR_GDPR_ART28';
    readonly dpoName: 'Calvin Stefan Iost';
    readonly dpoContactEmail: 'founder@ecbyts.com';
  }>;
  readonly operationalRetentionDays: number;
  readonly incidentNotificationHours: typeof DPA_INCIDENT_NOTIFICATION_HOURS;
  readonly statutoryRetentionCarveOutDays: typeof DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS;
  readonly processorRole: EnterpriseDpaProcessorRoleClause;
  readonly subprocessorTransparency: EnterpriseDpaSubprocessorClause;
  readonly zeroAiTrainingGuarantee: EnterpriseDpaZeroAiTrainingClause;
  readonly incidentNotificationClause: EnterpriseDpaIncidentClause;
  readonly retentionAndStatutoryCarveOutClause: EnterpriseDpaRetentionClause;
  readonly technicalResponsibilityClause: EnterpriseDpaTechnicalBoundaryClause;
  readonly clauses: readonly EnterpriseDpaClause[];
  readonly canonicalSummary: string;
}

export interface EnterpriseDpaDocument extends EnterpriseDpaDocumentBody {
  readonly documentSha256: string;
}

// ---------------------------------------------------------------------------
// Internal validation & normalization utilities
// ---------------------------------------------------------------------------

const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const ISO_DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CNPJ_INPUT_PATTERN = /^(?:\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}|\d{14})$/;
const CONTROL_AND_BIDI_PATTERN =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

interface SupplementalRedactionRule {
  readonly kind: SensitiveEntityKind;
  readonly priority: number;
  readonly pattern: RegExp;
}

/**
 * Supplemental patterns closing edge cases for partial/truncated credentials pasted
 * by users into in-app bug reports (e.g., unclosed PEM header snippets, short
 * Bearer tokens, or database connection URIs with embedded credentials).
 */
const SUPPLEMENTAL_SUPPORT_REDACTION_RULES: readonly SupplementalRedactionRule[] = Object.freeze([
  {
    kind: 'secret',
    priority: 1,
    pattern:
      /-----BEGIN [A-Z0-9 ]+KEY-----(?:[\s\S]*?-----END [A-Z0-9 ]+KEY-----|[^\n]*(?:\n[A-Za-z0-9+/=]{16,})*)/g,
  },
  {
    kind: 'secret',
    priority: 1,
    pattern: /\bBearer[ \t]+[A-Za-z0-9._~+/=-]{4,}/gi,
  },
  {
    kind: 'secret',
    priority: 1,
    pattern: /\b(?:(?:sk|rk)_(?:live|test)_[A-Za-z0-9_-]{4,}|whsec_[A-Za-z0-9_-]{4,})/g,
  },
  {
    kind: 'secret',
    priority: 1,
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9_-]{4,}|github_pat_[A-Za-z0-9_-]{6,})/g,
  },
  {
    kind: 'secret',
    priority: 1,
    pattern: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@'"]+:[^\s@'"]+@[^\s'"]+/gi,
  },
]);

const REDACTION_PLACEHOLDER_BY_KIND: Readonly<Record<SensitiveEntityKind, string>> = Object.freeze({
  secret: '[SECRET_REDACTED]',
  email: '[EMAIL_REDACTED]',
  cpf: '[CPF_REDACTED]',
  cnpj: '[CNPJ_REDACTED]',
  phone: '[PHONE_REDACTED]',
});

function requireNonEmptyString(
  value: unknown,
  fieldName: string,
  code: FieldPwaLegalErrorCode = 'INVALID_IDENTIFIER',
): string {
  if (typeof value !== 'string') {
    throw new FieldPwaLegalError(code, `${fieldName} must be a string.`, { fieldName });
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new FieldPwaLegalError(code, `${fieldName} must be a non-empty string.`, { fieldName });
  }
  return trimmed;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function validateIsoTimestampStrict(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} must be a valid ISO-8601 timestamp string.`,
      { fieldName },
    );
  }
  const trimmed = value.trim();
  const match = ISO_TIMESTAMP_PATTERN.exec(trimmed);
  if (match === null) {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} must match ISO-8601 format with explicit timezone (e.g. 2026-11-24T17:30:00Z).`,
      { fieldName, received: trimmed },
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tz = match[7] ?? '';

  if (!isValidCalendarDate(year, month, day)) {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} contains an invalid calendar date.`,
      { fieldName, received: trimmed },
    );
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} contains an invalid time-of-day component.`,
      { fieldName, received: trimmed },
    );
  }
  if (tz !== 'Z') {
    const tzHours = Number(tz.slice(1, 3));
    const tzMinutes = Number(tz.slice(4, 6));
    if (tzHours > 23 || tzMinutes > 59) {
      throw new FieldPwaLegalError(
        'INVALID_TIMESTAMP_ISO',
        `${fieldName} contains an invalid UTC offset.`,
        { fieldName, received: trimmed },
      );
    }
  }
  if (Number.isNaN(Date.parse(trimmed))) {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} could not be parsed as a valid timestamp.`,
      { fieldName, received: trimmed },
    );
  }
  return trimmed;
}

function validateIsoDateOrTimestampStrict(value: unknown, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new FieldPwaLegalError(
      'INVALID_TIMESTAMP_ISO',
      `${fieldName} must be an ISO-8601 date (YYYY-MM-DD) or timestamp.`,
      { fieldName },
    );
  }
  const trimmed = value.trim();
  const dateOnlyMatch = ISO_DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnlyMatch !== null) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      throw new FieldPwaLegalError(
        'INVALID_TIMESTAMP_ISO',
        `${fieldName} contains an invalid calendar date.`,
        { fieldName, received: trimmed },
      );
    }
    return trimmed;
  }
  return validateIsoTimestampStrict(trimmed, fieldName);
}

function normalizeAndValidateOrigin(origin: string): string {
  if (typeof origin !== 'string' || origin.trim().length === 0) {
    throw new FieldPwaLegalError('INVALID_ORIGIN', 'origin must be a non-empty URL string.');
  }
  let parsed: URL;
  try {
    parsed = new URL(origin.trim());
  } catch {
    throw new FieldPwaLegalError('INVALID_ORIGIN', `origin is not a valid URL: "${origin}".`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new FieldPwaLegalError(
      'INVALID_ORIGIN',
      'origin must not contain embedded user credentials.',
    );
  }
  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (!isHttps && !isLocalHttp) {
    throw new FieldPwaLegalError(
      'INVALID_ORIGIN',
      `origin must use https: (or http://localhost for local development); received "${parsed.protocol}".`,
    );
  }
  return parsed.origin.replace(/\/+$/, '');
}

function normalizeAndValidateCnpj(rawCnpj: unknown): string {
  if (typeof rawCnpj !== 'string') {
    throw new FieldPwaLegalError('INVALID_CNPJ', 'controllerCnpj must be a string.');
  }
  const trimmed = rawCnpj.trim();
  if (!CNPJ_INPUT_PATTERN.test(trimmed)) {
    throw new FieldPwaLegalError(
      'INVALID_CNPJ',
      'controllerCnpj must contain 14 digits (XX.XXX.XXX/XXXX-XX or 14 raw digits).',
    );
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) {
    throw new FieldPwaLegalError(
      'INVALID_CNPJ',
      'controllerCnpj must not be a repeated-digit placeholder.',
    );
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

function normalizeAndValidateEmail(rawEmail: unknown, fieldName: string): string {
  if (typeof rawEmail !== 'string') {
    throw new FieldPwaLegalError('INVALID_EMAIL', `${fieldName} must be a string.`);
  }
  const trimmed = rawEmail.trim().toLowerCase();
  if (!EMAIL_ADDRESS_PATTERN.test(trimmed)) {
    throw new FieldPwaLegalError(
      'INVALID_EMAIL',
      `${fieldName} must be a valid email address.`,
      { fieldName },
    );
  }
  return trimmed;
}

// ---------------------------------------------------------------------------
// Pillar 1 Implementation: PWA Manifest, Cache Policy & 3G Offline Sync Queue
// ---------------------------------------------------------------------------

/**
 * Generates a W3C-compliant Web App Manifest (`manifest.webmanifest`) for the
 * installable Ecbyts Field Mobile PWA with Field Collect & 3D Studio shortcuts.
 */
export function generatePwaWebManifestJson(
  origin: string = DEFAULT_ECBYTS_PWA_ORIGIN,
): PwaWebAppManifest {
  const cleanOrigin = normalizeAndValidateOrigin(origin);

  const icons: readonly PwaManifestIcon[] = Object.freeze([
    Object.freeze({
      src: `${cleanOrigin}/icons/ecbyts-192.png`,
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any' as const,
    }),
    Object.freeze({
      src: `${cleanOrigin}/icons/ecbyts-512.png`,
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any' as const,
    }),
    Object.freeze({
      src: `${cleanOrigin}/icons/ecbyts-maskable-512.png`,
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable' as const,
    }),
    Object.freeze({
      src: `${cleanOrigin}/icons/ecbyts-icon.svg`,
      sizes: 'any',
      type: 'image/svg+xml',
      purpose: 'any' as const,
    }),
  ]);

  const shortcuts: readonly PwaManifestShortcut[] = Object.freeze([
    Object.freeze({
      id: 'field_collect' as const,
      name: 'Coleta de Campo Offline',
      short_name: 'Coleta Campo',
      description:
        'Registrar fotos, coordenadas GPS (SIRGAS 2000 / WGS 84) e observações de campo com fila offline 3G.',
      url: '/field-collect?source=pwa-shortcut',
      icons: Object.freeze([
        Object.freeze({
          src: `${cleanOrigin}/icons/shortcut-field-collect-192.png`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any' as const,
        }),
      ]),
    }),
    Object.freeze({
      id: 'studio_3d' as const,
      name: 'Estúdio 3D',
      short_name: '3D Studio',
      description:
        'Abrir o gêmeo digital 3D/4D, malhas ambientais e painel de indicadores ECBT/EIS.',
      url: '/app?view=3d&source=pwa-shortcut',
      icons: Object.freeze([
        Object.freeze({
          src: `${cleanOrigin}/icons/shortcut-studio-3d-192.png`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any' as const,
        }),
      ]),
    }),
  ]);

  return Object.freeze({
    id: `${cleanOrigin}/?source=pwa`,
    name: 'Ecbyts — Gêmeo Digital Ambiental & Coleta de Campo',
    short_name: 'Ecbyts' as const,
    description:
      'Plataforma aberta (AGPL-3.0-only) de gêmeo digital ambiental e ocupacional 3D/4D com coleta de campo offline, sincronização 3G e rastreabilidade criptográfica.',
    lang: 'pt-BR' as const,
    dir: 'ltr' as const,
    start_url: '/?source=pwa' as const,
    scope: '/' as const,
    display: 'standalone' as const,
    display_override: Object.freeze(['standalone', 'minimal-ui'] as const),
    orientation: 'any' as const,
    theme_color: '#0f766e',
    background_color: '#f8fafc',
    categories: Object.freeze(['utilities', 'productivity', 'business']),
    icons,
    shortcuts,
  });
}

/**
 * Serializes the W3C Web App Manifest into canonical formatted JSON suitable
 * for serving under `Content-Type: application/manifest+json; charset=utf-8`.
 */
export function serializePwaWebManifestJson(
  origin: string = DEFAULT_ECBYTS_PWA_ORIGIN,
): string {
  return JSON.stringify(generatePwaWebManifestJson(origin), null, 2);
}

/**
 * Explicit Service Worker offline caching policy for the Field Mobile PWA:
 *  - `never_cache`: `/api/auth/*`, `/api/lgpd/*`, `/api/admin/*`, `/api/billing/*` (evaluated first, fail-closed)
 *  - `network_first`: `/api/projects/*`, `/api/field/*`, and remaining `/api/*` endpoints
 *  - `cache_first`: static app shell, manifest, icons, fonts, and versioned immutable assets
 */
export const PWA_OFFLINE_CACHE_POLICY: PwaOfflineCachePolicy = Object.freeze({
  schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
  cacheNamespace: 'ecbyts-field-pwa-v1',
  defaultStrategy: 'network_first' as const,
  rules: Object.freeze([
    Object.freeze({
      ruleId: 'never_cache_auth_and_lgpd',
      strategy: 'never_cache' as const,
      pathPrefixes: Object.freeze([
        '/api/auth/',
        '/api/lgpd/',
        '/api/admin/',
        '/api/billing/',
      ]),
      exactPaths: Object.freeze(['/api/auth', '/api/lgpd', '/api/admin', '/api/billing']),
      fileExtensions: Object.freeze([]),
      maxAgeSeconds: 0,
      allowOfflineFallback: false,
      rationalePtBr:
        'Rotas de autenticação (/api/auth/*), direitos LGPD (/api/lgpd/*), administração e cobrança nunca podem ser gravadas no cache offline do navegador.',
    }),
    Object.freeze({
      ruleId: 'network_first_api_and_projects',
      strategy: 'network_first' as const,
      pathPrefixes: Object.freeze(['/api/projects/', '/api/field/', '/api/']),
      exactPaths: Object.freeze(['/api/projects', '/api/field']),
      fileExtensions: Object.freeze([]),
      maxAgeSeconds: 300,
      allowOfflineFallback: true,
      rationalePtBr:
        'Dados de projetos e campanhas de campo priorizam a rede para evitar conflitos, recorrendo ao último estado sincronizado somente quando offline.',
    }),
    Object.freeze({
      ruleId: 'cache_first_static_shell_and_icons',
      strategy: 'cache_first' as const,
      pathPrefixes: Object.freeze(['/icons/', '/assets/', '/fonts/', '/static/']),
      exactPaths: Object.freeze([
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/field-collect',
        '/app',
      ]),
      fileExtensions: Object.freeze([
        '.css',
        '.js',
        '.svg',
        '.png',
        '.webp',
        '.woff2',
        '.ico',
      ]),
      maxAgeSeconds: 2_592_000,
      allowOfflineFallback: true,
      rationalePtBr:
        'Casca estática do aplicativo, manifesto PWA e ícones são servidos primeiro do cache para abertura instantânea em campo sem sinal.',
    }),
  ]),
  byStrategy: Object.freeze({
    cache_first: Object.freeze([
      '/',
      '/index.html',
      '/manifest.webmanifest',
      '/field-collect',
      '/app',
      '/icons/*',
      '/assets/*',
      '/fonts/*',
      '/static/*',
    ]),
    network_first: Object.freeze(['/api/projects/*', '/api/field/*', '/api/*']),
    never_cache: Object.freeze([
      '/api/auth/*',
      '/api/lgpd/*',
      '/api/admin/*',
      '/api/billing/*',
    ]),
  }),
});

function normalizeRoutePathnameForCache(rawPathname: string): string {
  const withoutHashOrQuery = rawPathname.trim().split('#')[0]?.split('?')[0] ?? '';
  let decoded = withoutHashOrQuery;
  try {
    decoded = decodeURIComponent(withoutHashOrQuery);
  } catch {
    decoded = withoutHashOrQuery;
  }
  const normalizedSlashes = decoded.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  const prefixed = normalizedSlashes.startsWith('/') ? normalizedSlashes : `/${normalizedSlashes}`;
  const segments = prefixed.split('/');
  const resolved: string[] = [];
  for (const seg of segments) {
    if (seg === '' || seg === '.') {
      continue;
    }
    if (seg === '..') {
      resolved.pop();
      continue;
    }
    resolved.push(seg);
  }
  return `/${resolved.join('/')}`;
}

/**
 * Deterministically resolves which PWA cache strategy applies to a request pathname.
 * Security-sensitive routes (`/api/auth/*`, `/api/lgpd/*`) always match `never_cache` first.
 */
export function resolvePwaCacheStrategy(pathname: string): PwaCacheResolution {
  const normalizedPath = normalizeRoutePathnameForCache(pathname);
  const lowerPath = normalizedPath.toLowerCase();

  for (const rule of PWA_OFFLINE_CACHE_POLICY.rules) {
    const exactHit = rule.exactPaths.some((p) => p.toLowerCase() === lowerPath);
    const prefixHit = rule.pathPrefixes.some((prefix) => lowerPath.startsWith(prefix.toLowerCase()));
    const extHit =
      rule.fileExtensions.length > 0 &&
      !lowerPath.startsWith('/api/') &&
      lowerPath !== '/api' &&
      rule.fileExtensions.some((ext) => lowerPath.endsWith(ext.toLowerCase()));

    if (exactHit || prefixHit || extHit) {
      return Object.freeze({
        normalizedPath,
        strategy: rule.strategy,
        matchedRuleId: rule.ruleId,
        allowOfflineFallback: rule.allowOfflineFallback,
      });
    }
  }

  return Object.freeze({
    normalizedPath,
    strategy: PWA_OFFLINE_CACHE_POLICY.defaultStrategy,
    matchedRuleId: 'default_network_first',
    allowOfflineFallback: true,
  });
}

/**
 * Creates a validated, deeply immutable offline field photo + GPS capture record.
 * Enforces WGS84/SIRGAS coordinate bounds, 64-hex SHA-256 photo digest, positive
 * byte length, strict ISO-8601 timestamp, and flags low GPS accuracy (`> 15 m`).
 */
export function createOfflineFieldPhotoCapture(
  input: CreateOfflineFieldPhotoCaptureInput,
): OfflineFieldPhotoCaptureRecord {
  const captureId = requireNonEmptyString(input.captureId, 'captureId');
  const projectId = requireNonEmptyString(input.projectId, 'projectId');
  const stationId = requireNonEmptyString(input.stationId, 'stationId');

  if (
    typeof input.latitudeDeg !== 'number' ||
    !Number.isFinite(input.latitudeDeg) ||
    input.latitudeDeg < -90 ||
    input.latitudeDeg > 90
  ) {
    throw new FieldPwaLegalError(
      'INVALID_GPS_COORDINATE',
      `latitudeDeg must be a finite number within [-90, 90]; received ${String(input.latitudeDeg)}.`,
      { latitudeDeg: input.latitudeDeg },
    );
  }

  if (
    typeof input.longitudeDeg !== 'number' ||
    !Number.isFinite(input.longitudeDeg) ||
    input.longitudeDeg < -180 ||
    input.longitudeDeg > 180
  ) {
    throw new FieldPwaLegalError(
      'INVALID_GPS_COORDINATE',
      `longitudeDeg must be a finite number within [-180, 180]; received ${String(input.longitudeDeg)}.`,
      { longitudeDeg: input.longitudeDeg },
    );
  }

  if (
    typeof input.accuracyMeters !== 'number' ||
    !Number.isFinite(input.accuracyMeters) ||
    input.accuracyMeters < 0
  ) {
    throw new FieldPwaLegalError(
      'INVALID_GPS_ACCURACY',
      `accuracyMeters must be a finite number >= 0; received ${String(input.accuracyMeters)}.`,
      { accuracyMeters: input.accuracyMeters },
    );
  }

  const capturedAtIso = validateIsoTimestampStrict(input.capturedAtIso, 'capturedAtIso');

  if (
    typeof input.photoByteLength !== 'number' ||
    !Number.isSafeInteger(input.photoByteLength) ||
    input.photoByteLength <= 0
  ) {
    throw new FieldPwaLegalError(
      'INVALID_PHOTO_BYTE_LENGTH',
      `photoByteLength must be a positive safe integer; received ${String(input.photoByteLength)}.`,
      { photoByteLength: input.photoByteLength },
    );
  }

  if (typeof input.photoContentSha256 !== 'string' || !isSha256Hex64(input.photoContentSha256)) {
    throw new FieldPwaLegalError(
      'INVALID_PHOTO_SHA256',
      'photoContentSha256 must be a valid 64-character lowercase hexadecimal SHA-256 digest.',
    );
  }

  if (input.note !== undefined && typeof input.note !== 'string') {
    throw new FieldPwaLegalError('INVALID_IDENTIFIER', 'note must be a string when provided.');
  }

  const note = (input.note ?? '').trim();
  const lowGpsAccuracyFlag = input.accuracyMeters > GPS_LOW_ACCURACY_THRESHOLD_METERS;
  const gpsQualityTier: GpsAccuracyQualityTier =
    input.accuracyMeters <= 5 ? 'high' : lowGpsAccuracyFlag ? 'low' : 'acceptable';

  const warnings: string[] = [];
  if (lowGpsAccuracyFlag) {
    warnings.push(
      `Precisão GPS baixa (${input.accuracyMeters} m > ${GPS_LOW_ACCURACY_THRESHOLD_METERS} m): recomenda-se repetir a leitura em local aberto ou confirmar a coordenada do ponto em campo.`,
    );
  }

  return Object.freeze({
    schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
    captureId,
    projectId,
    stationId,
    coordinateDatum: FIELD_CRS_DATUM_LABEL,
    latitudeDeg: input.latitudeDeg,
    longitudeDeg: input.longitudeDeg,
    accuracyMeters: input.accuracyMeters,
    lowGpsAccuracyFlag,
    gpsQualityTier,
    warnings: Object.freeze(warnings),
    capturedAtIso,
    photoByteLength: input.photoByteLength,
    photoContentSha256: input.photoContentSha256,
    note,
    syncStatus: 'pending_offline' as const,
    immutable: true as const,
  });
}

function roundTo1Decimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Deterministically bin-packs offline field captures into 3G-friendly chunks
 * (`<= maxBatchBytes`, default 512,000 bytes), preserving exact capture order
 * and cleanly flagging any individual attachment exceeding `maxBatchBytes`.
 */
export function planOffline3gSyncBatches(
  captures: readonly OfflineFieldPhotoCaptureRecord[],
  maxBatchBytes: number = DEFAULT_OFFLINE_3G_MAX_BATCH_BYTES,
): Offline3gSyncPlan {
  if (!Array.isArray(captures)) {
    throw new FieldPwaLegalError('INVALID_IDENTIFIER', 'captures must be an array.');
  }
  if (
    typeof maxBatchBytes !== 'number' ||
    !Number.isSafeInteger(maxBatchBytes) ||
    maxBatchBytes <= 0
  ) {
    throw new FieldPwaLegalError(
      'INVALID_BATCH_LIMIT',
      `maxBatchBytes must be a positive safe integer; received ${String(maxBatchBytes)}.`,
      { maxBatchBytes },
    );
  }

  const seenIds = new Set<string>();
  const batches: Offline3gSyncBatch[] = [];
  const oversizedCaptures: OversizedFieldAttachmentFlag[] = [];
  const oversizedCaptureIds: string[] = [];

  let currentItems: OfflineFieldPhotoCaptureRecord[] = [];
  let currentBytes = 0;
  let totalSyncableCaptures = 0;
  let totalSyncableBytes = 0;
  let totalOversizedBytes = 0;

  const flushCurrentBatch = (): void => {
    if (currentItems.length === 0) {
      return;
    }
    const batchNumber = batches.length + 1;
    const batchId = `batch-${String(batchNumber).padStart(3, '0')}`;
    const frozenItems = Object.freeze([...currentItems]);
    const captureIds = Object.freeze(frozenItems.map((item) => item.captureId));
    batches.push(
      Object.freeze({
        batchNumber,
        batchId,
        captureIds,
        captures: frozenItems,
        totalBytes: currentBytes,
        remainingBudgetBytes: maxBatchBytes - currentBytes,
        estimated3gUploadSeconds: roundTo1Decimal(
          currentBytes / ESTIMATED_3G_UPLINK_BYTES_PER_SECOND,
        ),
      }),
    );
    currentItems = [];
    currentBytes = 0;
  };

  for (let i = 0; i < captures.length; i += 1) {
    const capture = captures[i];
    if (capture === undefined) {
      continue;
    }
    const captureId = requireNonEmptyString(capture.captureId, `captures[${i}].captureId`);
    if (seenIds.has(captureId)) {
      throw new FieldPwaLegalError(
        'DUPLICATE_CAPTURE_ID',
        `Duplicate captureId "${captureId}" detected in offline 3G sync queue.`,
        { captureId, index: i },
      );
    }
    seenIds.add(captureId);

    if (
      typeof capture.photoByteLength !== 'number' ||
      !Number.isSafeInteger(capture.photoByteLength) ||
      capture.photoByteLength <= 0
    ) {
      throw new FieldPwaLegalError(
        'INVALID_PHOTO_BYTE_LENGTH',
        `captures[${i}].photoByteLength must be a positive safe integer.`,
        { captureId, photoByteLength: capture.photoByteLength },
      );
    }

    if (capture.photoByteLength > maxBatchBytes) {
      const excessBytes = capture.photoByteLength - maxBatchBytes;
      totalOversizedBytes += capture.photoByteLength;
      oversizedCaptureIds.push(captureId);
      oversizedCaptures.push(
        Object.freeze({
          captureId,
          originalIndex: i,
          photoByteLength: capture.photoByteLength,
          maxBatchBytes,
          excessBytes,
          reasonCode: 'EXCEEDS_MAX_BATCH_BYTES' as const,
          guidancePtBr: `Anexo individual (${capture.photoByteLength} bytes) excede o limite de lote 3G (${maxBatchBytes} bytes) em ${excessBytes} bytes: recomprimir foto no dispositivo ou aguardar rede Wi-Fi.`,
          capture,
        }),
      );
      continue;
    }

    if (currentItems.length > 0 && currentBytes + capture.photoByteLength > maxBatchBytes) {
      flushCurrentBatch();
    }

    currentItems.push(capture);
    currentBytes += capture.photoByteLength;
    totalSyncableCaptures += 1;
    totalSyncableBytes += capture.photoByteLength;
  }

  flushCurrentBatch();

  return Object.freeze({
    schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
    maxBatchBytes,
    preservesCaptureOrder: true as const,
    totalInputCaptures: captures.length,
    totalSyncableCaptures,
    totalOversizedCaptures: oversizedCaptures.length,
    totalSyncableBytes,
    totalOversizedBytes,
    batchCount: batches.length,
    batches: Object.freeze(batches),
    oversizedCaptureIds: Object.freeze(oversizedCaptureIds),
    oversizedCaptures: Object.freeze(oversizedCaptures),
  });
}

// ---------------------------------------------------------------------------
// Pillar 2 Implementation: Discreet Sanitized In-App Support ("Reportar problema")
// ---------------------------------------------------------------------------

interface ScrubbedSpanCandidate {
  readonly kind: SensitiveEntityKind;
  readonly priority: number;
  readonly start: number;
  readonly end: number;
}

interface TextScrubResult {
  readonly text: string;
  readonly counts: Readonly<Record<SensitiveEntityKind, number>>;
  readonly strippedControlCharCount: number;
}

function collectSensitiveSpansForSupport(text: string): readonly ScrubbedSpanCandidate[] {
  const candidates: ScrubbedSpanCandidate[] = [];

  for (const span of inspectSensitiveDataSpans(text)) {
    const priority =
      span.kind === 'secret'
        ? 1
        : span.kind === 'email'
          ? 2
          : span.kind === 'cnpj'
            ? 3
            : span.kind === 'cpf'
              ? 4
              : 5;
    candidates.push({
      kind: span.kind,
      priority,
      start: span.start,
      end: span.end,
    });
  }

  for (const rule of SUPPLEMENTAL_SUPPORT_REDACTION_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null = regex.exec(text);
    while (match !== null) {
      const fullMatch = match[0];
      if (fullMatch.length === 0) {
        regex.lastIndex += 1;
        match = regex.exec(text);
        continue;
      }
      candidates.push({
        kind: rule.kind,
        priority: rule.priority,
        start: match.index,
        end: match.index + fullMatch.length,
      });
      match = regex.exec(text);
    }
  }

  candidates.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    if (a.start !== b.start) {
      return a.start - b.start;
    }
    return b.end - b.start - (a.end - a.start);
  });

  const accepted: ScrubbedSpanCandidate[] = [];
  for (const candidate of candidates) {
    let overlaps = false;
    for (const existing of accepted) {
      if (candidate.start < existing.end && existing.start < candidate.end) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  accepted.sort((a, b) => a.start - b.start);
  return accepted;
}

function scrubSensitiveDataIrreversibly(rawText: string): TextScrubResult {
  const controlMatches = rawText.match(CONTROL_AND_BIDI_PATTERN);
  const strippedControlCharCount = controlMatches ? controlMatches.length : 0;
  const cleanedText = rawText.replace(CONTROL_AND_BIDI_PATTERN, '');

  const spans = collectSensitiveSpansForSupport(cleanedText);
  const counts: Record<SensitiveEntityKind, number> = {
    email: 0,
    cpf: 0,
    cnpj: 0,
    phone: 0,
    secret: 0,
  };

  if (spans.length === 0) {
    return {
      text: cleanedText,
      counts,
      strippedControlCharCount,
    };
  }

  const chunks: string[] = [];
  let cursor = 0;
  for (const span of spans) {
    chunks.push(cleanedText.slice(cursor, span.start));
    chunks.push(REDACTION_PLACEHOLDER_BY_KIND[span.kind]);
    counts[span.kind] += 1;
    cursor = span.end;
  }
  chunks.push(cleanedText.slice(cursor));

  return {
    text: chunks.join(''),
    counts,
    strippedControlCharCount,
  };
}

function extractCompactUtcDate(isoTimestamp: string): string {
  const dt = new Date(Date.parse(isoTimestamp));
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Builds a sanitized in-app support ticket ("Reportar problema") safe for dispatch
 * to `ecbyts_admin`: irreversibly scrubs PII (emails, CPF, CNPJ, Brazilian phones)
 * and credentials (`Bearer`, `sk_live_`, `ghp_`, PEM keys, DB URIs) across all text
 * and route fields, then assigns a deterministic `ticketId` and WebCrypto SHA-256 receipt.
 */
export async function buildSanitizedInAppSupportTicket(
  input: InAppSupportTicketInput,
): Promise<SanitizedInAppSupportTicket> {
  const rawSummary = requireNonEmptyString(input.summary, 'summary', 'INVALID_SUPPORT_INPUT');
  if (typeof input.details !== 'string') {
    throw new FieldPwaLegalError('INVALID_SUPPORT_INPUT', 'details must be a string.');
  }
  const rawDetails = input.details.trim();
  const rawActiveRoute = requireNonEmptyString(
    input.activeRoute,
    'activeRoute',
    'INVALID_SUPPORT_INPUT',
  );
  const rawBuildHash = requireNonEmptyString(input.buildHash, 'buildHash', 'INVALID_SUPPORT_INPUT');
  const rawLocale = requireNonEmptyString(input.locale, 'locale', 'INVALID_SUPPORT_INPUT');
  const submittedAtIso = validateIsoTimestampStrict(input.submittedAtIso, 'submittedAtIso');

  if (
    typeof input.consoleErrorCount !== 'number' ||
    !Number.isSafeInteger(input.consoleErrorCount) ||
    input.consoleErrorCount < 0
  ) {
    throw new FieldPwaLegalError(
      'INVALID_SUPPORT_INPUT',
      `consoleErrorCount must be a safe integer >= 0; received ${String(input.consoleErrorCount)}.`,
    );
  }

  if (
    input.activeSectorId !== undefined &&
    input.activeSectorId !== null &&
    typeof input.activeSectorId !== 'string'
  ) {
    throw new FieldPwaLegalError(
      'INVALID_SUPPORT_INPUT',
      'activeSectorId must be a string, null, or undefined.',
    );
  }

  const scrubbedSummary = scrubSensitiveDataIrreversibly(rawSummary);
  const scrubbedDetails = scrubSensitiveDataIrreversibly(rawDetails);
  const scrubbedRoute = scrubSensitiveDataIrreversibly(rawActiveRoute);
  const scrubbedBuildHash = scrubSensitiveDataIrreversibly(rawBuildHash);
  const scrubbedSector =
    typeof input.activeSectorId === 'string' && input.activeSectorId.trim().length > 0
      ? scrubSensitiveDataIrreversibly(input.activeSectorId.trim())
      : null;

  const allScrubs: readonly TextScrubResult[] = [
    scrubbedSummary,
    scrubbedDetails,
    scrubbedRoute,
    scrubbedBuildHash,
    ...(scrubbedSector !== null ? [scrubbedSector] : []),
  ];

  let emailRedactions = 0;
  let cpfRedactions = 0;
  let cnpjRedactions = 0;
  let phoneRedactions = 0;
  let secretRedactions = 0;
  let strippedControlCharCount = 0;

  for (const item of allScrubs) {
    emailRedactions += item.counts.email;
    cpfRedactions += item.counts.cpf;
    cnpjRedactions += item.counts.cnpj;
    phoneRedactions += item.counts.phone;
    secretRedactions += item.counts.secret;
    strippedControlCharCount += item.strippedControlCharCount;
  }

  const sanitizedPayload: SanitizedSupportTicketPayload = Object.freeze({
    schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
    channel: SUPPORT_TICKET_CHANNEL,
    summary: scrubbedSummary.text,
    details: scrubbedDetails.text,
    activeRoute: scrubbedRoute.text,
    activeSectorId: scrubbedSector !== null ? scrubbedSector.text : null,
    buildHash: scrubbedBuildHash.text,
    consoleErrorCount: input.consoleErrorCount,
    locale: rawLocale,
    submittedAtIso,
  });

  // Self-verify zero residual PII or secret spans across every outbound field
  const outboundCombined = [
    sanitizedPayload.summary,
    sanitizedPayload.details,
    sanitizedPayload.activeRoute,
    sanitizedPayload.activeSectorId ?? '',
    sanitizedPayload.buildHash,
  ].join('\n');
  const zeroLeakVerified = collectSensitiveSpansForSupport(outboundCombined).length === 0;

  const canonicalPayloadJson = canonicalizeJsonDeterministic(sanitizedPayload);
  const receiptSha256 = await sha256HexFromText(canonicalPayloadJson);
  const compactDate = extractCompactUtcDate(submittedAtIso);
  const ticketId = `SUP-${compactDate}-${receiptSha256.slice(0, 12).toUpperCase()}`;

  const totalRedactions =
    emailRedactions + cpfRedactions + cnpjRedactions + phoneRedactions + secretRedactions;

  const redactionReport: SupportRedactionReport = Object.freeze({
    emailRedactions,
    cpfRedactions,
    cnpjRedactions,
    phoneRedactions,
    secretRedactions,
    totalRedactions,
    strippedControlCharCount,
    zeroLeakVerified,
  });

  const userConfirmationPtBr =
    totalRedactions > 0
      ? `Relato registrado com protocolo ${ticketId}. Removemos automaticamente ${totalRedactions} dado(s) pessoal(is) ou credencial(is) antes do envio ao suporte.`
      : `Relato registrado com protocolo ${ticketId}. Nenhum dado pessoal ou credencial sensível foi detectado no envio ao suporte.`;

  return Object.freeze({
    schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
    targetAdminChannel: SUPPORT_TICKET_CHANNEL,
    uiTriggerLabelPtBr: SUPPORT_UI_TRIGGER_LABEL_PT_BR,
    ticketId,
    receiptSha256,
    sanitizedPayload,
    redactionReport,
    userConfirmationPtBr,
  });
}

// ---------------------------------------------------------------------------
// Pillar 3 Implementation: Enterprise DPA (LGPD Art. 39 / GDPR Art. 28)
// ---------------------------------------------------------------------------

function extractDpaBodyForHash(doc: EnterpriseDpaDocumentBody): EnterpriseDpaDocumentBody {
  return {
    schemaVersion: doc.schemaVersion,
    agreementFramework: doc.agreementFramework,
    titlePtBr: doc.titlePtBr,
    effectiveDateIso: doc.effectiveDateIso,
    controller: doc.controller,
    processor: doc.processor,
    operationalRetentionDays: doc.operationalRetentionDays,
    incidentNotificationHours: doc.incidentNotificationHours,
    statutoryRetentionCarveOutDays: doc.statutoryRetentionCarveOutDays,
    processorRole: doc.processorRole,
    subprocessorTransparency: doc.subprocessorTransparency,
    zeroAiTrainingGuarantee: doc.zeroAiTrainingGuarantee,
    incidentNotificationClause: doc.incidentNotificationClause,
    retentionAndStatutoryCarveOutClause: doc.retentionAndStatutoryCarveOutClause,
    technicalResponsibilityClause: doc.technicalResponsibilityClause,
    clauses: doc.clauses,
    canonicalSummary: doc.canonicalSummary,
  };
}

/**
 * Independently recomputes the deterministic RFC 8785 / canonical JSON SHA-256
 * digest for an Enterprise DPA document using WebCrypto.
 */
export async function computeEnterpriseDpaSha256(
  doc: EnterpriseDpaDocumentBody,
): Promise<string> {
  const canonical = canonicalizeJsonDeterministic(extractDpaBodyForHash(doc));
  return sha256HexFromText(canonical);
}

/**
 * Generates a structured LGPD Art. 39 / GDPR Art. 28 Enterprise Data Processing
 * Agreement (DPA) with processor role, subprocessor transparency, zero AI model
 * training guarantee, 48-hour incident notification window, 1,825-day (5-year)
 * statutory retention carve-out, ART/TRT/RRT boundary clause, and WebCrypto SHA-256 hash.
 */
export async function generateEnterpriseDpaDocument(
  input: GenerateEnterpriseDpaInput,
): Promise<EnterpriseDpaDocument> {
  const controllerLegalName = requireNonEmptyString(
    input.controllerLegalName,
    'controllerLegalName',
    'INVALID_DPA_INPUT',
  );
  if (controllerLegalName.length < 2) {
    throw new FieldPwaLegalError(
      'INVALID_DPA_INPUT',
      'controllerLegalName must contain at least 2 characters.',
    );
  }

  const controllerCnpj = normalizeAndValidateCnpj(input.controllerCnpj);
  const dpoContactEmail = normalizeAndValidateEmail(input.dpoContactEmail, 'dpoContactEmail');
  const effectiveDateIso = validateIsoDateOrTimestampStrict(
    input.effectiveDateIso,
    'effectiveDateIso',
  );

  if (
    typeof input.retentionDays !== 'number' ||
    !Number.isSafeInteger(input.retentionDays) ||
    input.retentionDays < 1 ||
    input.retentionDays > 36_500
  ) {
    throw new FieldPwaLegalError(
      'INVALID_RETENTION_DAYS',
      `retentionDays must be a safe integer between 1 and 36500; received ${String(input.retentionDays)}.`,
      { retentionDays: input.retentionDays },
    );
  }

  const controller = Object.freeze({
    legalName: controllerLegalName,
    cnpj: controllerCnpj,
    dpoContactEmail,
  });

  const processor = Object.freeze({
    legalName: 'ECBYTS LTDA',
    cnpj: '68.538.915/0001-99' as const,
    headquartersAddress:
      'Rua Desembargador Armando Fairbanks, 310, apto. 93, Butantã, São Paulo-SP, CEP 05501-040, Brasil',
    roleCode: 'OPERADOR_LGPD_ART39_PROCESSOR_GDPR_ART28' as const,
    dpoName: 'Calvin Stefan Iost' as const,
    dpoContactEmail: 'founder@ecbyts.com' as const,
  });

  const processorRole: EnterpriseDpaProcessorRoleClause = Object.freeze({
    clauseNumber: '1',
    clauseId: 'processor_role' as const,
    titlePtBr: 'Papel de Operador e Instruções Documentadas do Controlador',
    legalBasis: 'LGPD (Lei nº 13.709/2018) Art. 39; GDPR Art. 28(3)(a)',
    controllerActsAs: 'CONTROLADOR_LGPD_CONTROLLER_GDPR' as const,
    processorActsAs: 'OPERADOR_LGPD_ART39_PROCESSOR_GDPR_ART28' as const,
    documentedInstructionsOnly: true as const,
    summaryPtBr:
      'A Ecbyts atua exclusivamente como Operadora de dados pessoais sob instruções documentadas da Contratante (Controladora).',
    textPtBr:
      `Para fins da LGPD (Lei nº 13.709/2018, Art. 39) e do GDPR (Art. 28), ${controllerLegalName} (CNPJ ${controllerCnpj}) ` +
      'figura como Controladora dos dados pessoais inseridos na plataforma, enquanto a Ecbyts atua estritamente como Operadora, ' +
      'realizando o tratamento unicamente conforme instruções documentadas da Controladora para operação do gêmeo digital, ' +
      'coleta de campo e custódia documental, vedado o uso para finalidades próprias incompatíveis.',
  });

  const subprocessorTransparency: EnterpriseDpaSubprocessorClause = Object.freeze({
    clauseNumber: '2',
    clauseId: 'subprocessor_transparency' as const,
    titlePtBr: 'Transparência e Governança de Suboperadores',
    legalBasis: 'LGPD Art. 39; GDPR Art. 28(2) e Art. 28(4)',
    priorWrittenAuthorizationRequired: true as const,
    advanceNoticeDays: DPA_SUBPROCESSOR_ADVANCE_NOTICE_DAYS,
    flowDownObligationsMandatory: true as const,
    summaryPtBr:
      'Lista pública de suboperadores, repasse contratual integral de segurança e aviso prévio mínimo de 30 dias para alterações.',
    textPtBr:
      'A Operadora mantém inventário transparente de suboperadores de infraestrutura de nuvem, armazenamento e e-mail transacional, ' +
      'impondo-lhes obrigações contratuais de sigilo e segurança no mínimo equivalentes às deste Acordo. ' +
      `Qualquer inclusão ou substituição de suboperador será comunicada ao Encarregado/DPO da Controladora (${dpoContactEmail}) ` +
      `com antecedência mínima de ${DPA_SUBPROCESSOR_ADVANCE_NOTICE_DAYS} dias corridos, assegurado o direito fundamentado de oposição.`,
  });

  const zeroAiTrainingGuarantee: EnterpriseDpaZeroAiTrainingClause = Object.freeze({
    clauseNumber: '3',
    clauseId: 'zero_ai_training_guarantee' as const,
    titlePtBr: 'Garantia Contratual de Não Treinamento de Modelos de IA (Zero AI Training)',
    legalBasis: 'LGPD Art. 6º (Finalidade, Adequação e Necessidade); GDPR Art. 5(1)(b)',
    modelTrainingProhibited: true as const,
    zeroDataRetentionRequiredForAi: true as const,
    localPiiScrubbingBeforeAiEgress: true as const,
    summaryPtBr:
      'Dados de projetos, medições e dados pessoais da Controladora jamais são utilizados para treinar modelos de IA próprios ou de terceiros.',
    textPtBr:
      'A Operadora garante contratualmente que nenhum dado pessoal, conjunto amostral, laudo, planta 3D/4D ou segredo industrial ' +
      'da Controladora será utilizado para treinamento, ajuste fino (fine-tuning) ou avaliação externa de modelos de inteligência artificial. ' +
      'Recursos opcionais de assistência por IA operam exclusivamente com provedores sob política Zero Data Retention (ZDR) e ' +
      'mascaramento prévio local de identificadores pessoais (e-mail, CPF, CNPJ e telefone) no navegador do usuário.',
  });

  const incidentNotificationClause: EnterpriseDpaIncidentClause = Object.freeze({
    clauseNumber: '4',
    clauseId: 'incident_notification' as const,
    titlePtBr: 'Notificação de Incidentes de Segurança em até 48 Horas',
    legalBasis: 'LGPD Art. 48; GDPR Art. 33(2)',
    notificationWindowHours: DPA_INCIDENT_NOTIFICATION_HOURS,
    summaryPtBr:
      'Comunicação formal ao DPO da Controladora em até 48 horas após a confirmação de incidente envolvendo dados pessoais.',
    textPtBr:
      'Confirmado qualquer incidente de segurança que acarrete risco ou dano relevante aos dados pessoais tratados sob este DPA, ' +
      `a Operadora notificará formalmente o Encarregado/DPO da Controladora (${dpoContactEmail}) no prazo máximo de ` +
      `${DPA_INCIDENT_NOTIFICATION_HOURS} horas, informando natureza do evento, categorias de registros afetados, medidas técnicas ` +
      'de contenção já adotadas e trilha de auditoria para eventual comunicação à ANPD ou autoridade europeia competente.',
  });

  const retentionAndStatutoryCarveOutClause: EnterpriseDpaRetentionClause = Object.freeze({
    clauseNumber: '5',
    clauseId: 'retention_and_statutory_carve_out' as const,
    titlePtBr: 'Retenção Operacional, Eliminação e Exceção Legal Fiscal (1.825 dias)',
    legalBasis:
      'LGPD Art. 15, Art. 16 I e Art. 18; GDPR Art. 17(3)(b); CTN Art. 173/174; Marco Civil Lei nº 12.965/2014',
    operationalRetentionDays: input.retentionDays,
    statutoryRetentionCarveOutDays: DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS,
    summaryPtBr:
      `Retenção operacional de ${input.retentionDays} dia(s) com exportação/eliminação verificável e ressalva legal obrigatória de 1.825 dias (5 anos) para documentos fiscais e custódia pseudonimizada.`,
    textPtBr:
      `Os dados operacionais de projeto serão mantidos durante a vigência contratual e por até ${input.retentionDays} dia(s) após o encerramento ` +
      'para portabilidade (LGPD Art. 18 V / GDPR Art. 20), procedendo-se em seguida à eliminação verificável com recibo criptográfico SHA-256. ' +
      `Permanecem ressalvados estritamente pelo prazo legal obrigatório de ${DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS} dias (5 anos) ` +
      'os documentos fiscais (NFS-e e registros tributários), os logs de acesso exigidos pelo Marco Civil da Internet e os hashes ' +
      'pseudonimizados necessários à integridade matemática de envelopes de custódia selados.',
  });

  const technicalResponsibilityClause: EnterpriseDpaTechnicalBoundaryClause = Object.freeze({
    clauseNumber: '6',
    clauseId: 'technical_responsibility_boundary' as const,
    titlePtBr: 'Delimitação de Responsabilidade Técnica (ART / TRT / RRT e 1ª Parte ISO 14021)',
    legalBasis: 'Lei nº 5.194/1966 (CREA); Lei nº 13.639/2018 (CFT); Lei nº 12.378/2010 (CAU); ABNT NBR ISO 14021',
    coveredCouncils: Object.freeze(['CREA', 'CFT', 'CAU', 'CRQ', 'CRBio'] as const),
    coveredInstruments: Object.freeze(['ART', 'TRT', 'RRT'] as const),
    replacesProfessionalResponsibility: false as const,
    replacesAccreditedThirdPartyBody: false as const,
    summaryPtBr:
      'Software determinístico de apoio técnico; não substitui ART/CREA, TRT/CFT, RRT/CAU, CRQ, CRBio nem organismos acreditados de 3ª parte.',
    textPtBr: TECHNICAL_RESPONSIBILITY_BOUNDARY_PT_BR,
  });

  const clauses: readonly EnterpriseDpaClause[] = Object.freeze([
    processorRole,
    subprocessorTransparency,
    zeroAiTrainingGuarantee,
    incidentNotificationClause,
    retentionAndStatutoryCarveOutClause,
    technicalResponsibilityClause,
  ]);

  const canonicalSummary =
    `DPA LGPD Art. 39 / GDPR Art. 28 | Controlador: ${controllerLegalName} (${controllerCnpj}) | ` +
    `DPO: ${dpoContactEmail} | Vigência: ${effectiveDateIso} | Retenção operacional: ${input.retentionDays}d | ` +
    `Ressalva legal fiscal: ${DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS}d | Incidente: ${DPA_INCIDENT_NOTIFICATION_HOURS}h | ` +
    'Zero AI Training: SIM | Fronteira ART/TRT/RRT: ATIVA';

  const body: EnterpriseDpaDocumentBody = {
    schemaVersion: FIELD_PWA_SUPPORT_LEGAL_SCHEMA_VERSION,
    agreementFramework: 'LGPD_ART39_GDPR_ART28' as const,
    titlePtBr: 'Acordo de Tratamento de Dados Corporativo (DPA — LGPD Art. 39 / GDPR Art. 28)',
    effectiveDateIso,
    controller,
    processor,
    operationalRetentionDays: input.retentionDays,
    incidentNotificationHours: DPA_INCIDENT_NOTIFICATION_HOURS,
    statutoryRetentionCarveOutDays: DPA_STATUTORY_RETENTION_CARVE_OUT_DAYS,
    processorRole,
    subprocessorTransparency,
    zeroAiTrainingGuarantee,
    incidentNotificationClause,
    retentionAndStatutoryCarveOutClause,
    technicalResponsibilityClause,
    clauses,
    canonicalSummary,
  };

  const documentSha256 = await computeEnterpriseDpaSha256(body);

  return Object.freeze({
    ...body,
    documentSha256,
  });
}
