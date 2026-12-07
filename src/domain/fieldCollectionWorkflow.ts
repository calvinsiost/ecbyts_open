// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-041).

import type { RegulatoryMatrix } from '../contracts/types.ts';
import { jcsCanonicalize } from './custodyV2.ts';
import { decodeBase64UrlStrict, encodeBase64Url } from './detachedSignatures.ts';

export const FIELD_COLLECTION_TOKEN_DOMAIN = 'ecbt-zero.field-invite.hmac-sha256/1.0.0' as const;
export const FIELD_CUSTODY_EVENT_DOMAIN = 'ecbt-zero.field-custody-event/1.0.0' as const;
export const MIN_HMAC_SECRET_BYTES = 16 as const;

const HMAC_SHA256_BYTE_LENGTH = 32;
const HEX_64_PATTERN = /^[0-9a-f]{64}$/;
const ISO_TIMESTAMP_CAPTURE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const UTC_TIMESTAMP_CAPTURE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]00:00)$/;

export const FIELD_COLLECTION_ROLES = [
  'field_technician',
  'partner_laboratory',
] as const;

export type FieldCollectionRole = (typeof FIELD_COLLECTION_ROLES)[number];

export const FIELD_SUBMISSION_STATUSES = [
  'pending_rt_review',
  'approved_to_twin',
  'rejected_by_rt',
] as const;

export type FieldSubmissionStatus = (typeof FIELD_SUBMISSION_STATUSES)[number];

export type FieldAdjudicationAction = 'approve_to_twin' | 'reject_with_reason';

export type FieldMeasurementMatrix =
  | RegulatoryMatrix
  | 'surface_water'
  | 'ambient_air'
  | 'soil_vapor'
  | 'field_parameter';

export interface FieldCollectionInviteClaims {
  readonly domain: typeof FIELD_COLLECTION_TOKEN_DOMAIN;
  readonly inviteId: string;
  readonly projectId: string;
  readonly campaignCode: string;
  readonly allowedStationIds: readonly string[];
  readonly allowedRole: FieldCollectionRole;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly maxSubmissions: number;
  readonly revoked: boolean;
}

export interface IssueFieldInviteInput {
  readonly inviteId: string;
  readonly projectId: string;
  readonly campaignCode: string;
  readonly allowedStationIds: readonly string[];
  readonly allowedRole: FieldCollectionRole;
  readonly expiresAtIso: string;
  readonly maxSubmissions: number;
  readonly issuedAtIso?: string;
  readonly revoked?: boolean;
}

export interface FieldInviteLifecycleState {
  readonly inviteId: string;
  readonly revoked: boolean;
  readonly revokedAtIso?: string;
  readonly revocationReason?: string;
  readonly submissionCount: number;
}

export interface RevokeFieldInviteOptions {
  readonly revokedAtIso?: string;
  readonly reason?: string;
}

export interface IssuedFieldCollectionInvite extends FieldInviteLifecycleState {
  readonly projectId: string;
  readonly campaignCode: string;
  readonly allowedStationIds: readonly string[];
  readonly allowedRole: FieldCollectionRole;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly maxSubmissions: number;
  readonly token: string;
  readonly tokenSha256: string;
  readonly sharePath: string;
  readonly claims: FieldCollectionInviteClaims;
}

export interface VerifyFieldInviteOptions {
  readonly nowIso?: string;
  readonly currentSubmissionCount?: number;
  readonly registryState?: FieldInviteLifecycleState;
  readonly revokedInviteIds?: ReadonlySet<string> | readonly string[];
}

export type FieldInviteRejectionCode =
  | 'invalid_secret'
  | 'malformed_token'
  | 'malformed_encoding'
  | 'invalid_signature'
  | 'invalid_claims'
  | 'invalid_verification_time'
  | 'registry_invite_mismatch'
  | 'invalid_submission_count'
  | 'invite_revoked'
  | 'invite_expired'
  | 'max_submissions_exceeded';

export type FieldInviteVerificationResult =
  | {
      readonly valid: true;
      readonly reason: 'verified';
      readonly detail: string;
      readonly claims: FieldCollectionInviteClaims;
      readonly verifiedAtIso: string;
      readonly usedSubmissions: number;
      readonly remainingSubmissions: number;
    }
  | {
      readonly valid: false;
      readonly reason: FieldInviteRejectionCode;
      readonly detail: string;
      readonly claims: FieldCollectionInviteClaims | null;
      readonly verifiedAtIso: string;
      readonly usedSubmissions: number;
      readonly remainingSubmissions: number;
    };

export interface FieldGpsCoordinate {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly altitudeM?: number;
  readonly accuracyM?: number;
}

export interface FieldMeasurementItem {
  readonly parameterKey: string;
  readonly value: number;
  readonly unit: string;
  readonly matrix?: FieldMeasurementMatrix;
  readonly belowDetectionLimit?: boolean;
  readonly detectionLimit?: number;
  readonly methodCode?: string;
  readonly sampleBarcode?: string;
}

export interface SubmitFieldReadingInput {
  readonly token: string;
  readonly submissionId?: string;
  readonly stationId: string;
  readonly collectorName: string;
  readonly collectorAffiliation?: string;
  readonly collectorDocumentCode?: string;
  readonly collectedAtUtcIso: string;
  readonly receivedAtUtcIso?: string;
  readonly gps?: FieldGpsCoordinate;
  readonly measurements: readonly FieldMeasurementItem[];
  readonly fieldNotes?: string;
  readonly photoHashesSha256?: readonly string[];
}

export type FieldCustodyEventType =
  | 'submitted_to_quarantine'
  | 'rt_approved_to_twin'
  | 'rt_rejected_submission';

export interface FieldCustodyEvent {
  readonly sequence: number;
  readonly eventType: FieldCustodyEventType;
  readonly occurredAtIso: string;
  readonly actorRole: FieldCollectionRole | 'technical_responsible';
  readonly actorName: string;
  readonly actorCredential?: string;
  readonly note: string;
  readonly previousEventHashSha256: string | null;
  readonly eventHashSha256: string;
}

export interface RtAdjudicationRecord {
  readonly action: FieldAdjudicationAction;
  readonly rtName: string;
  readonly rtCouncilCode?: string;
  readonly reviewedAtIso: string;
  readonly decisionNote: string;
  readonly adjudicationHashSha256: string;
}

export interface FieldCollectionSubmissionRecord {
  readonly submissionId: string;
  readonly inviteId: string;
  readonly projectId: string;
  readonly campaignCode: string;
  readonly stationId: string;
  readonly submittedByRole: FieldCollectionRole;
  readonly collectorName: string;
  readonly collectorAffiliation?: string;
  readonly collectorDocumentCode?: string;
  readonly collectedAtUtcIso: string;
  readonly receivedAtUtcIso: string;
  readonly gps?: FieldGpsCoordinate;
  readonly measurements: readonly FieldMeasurementItem[];
  readonly fieldNotes?: string;
  readonly photoHashesSha256?: readonly string[];
  readonly status: FieldSubmissionStatus;
  readonly promotedToOfficialTwin: boolean;
  readonly payloadSha256: string;
  readonly rtReview?: RtAdjudicationRecord;
  readonly custodyTrail: readonly FieldCustodyEvent[];
}

export type FieldSubmissionRejectionCode =
  | FieldInviteRejectionCode
  | 'station_not_authorized'
  | 'collector_name_required'
  | 'invalid_utc_timestamp'
  | 'invalid_received_timestamp'
  | 'invalid_gps_coordinates'
  | 'empty_measurements'
  | 'invalid_measurement'
  | 'invalid_photo_hash';

export type FieldSubmissionResult =
  | {
      readonly accepted: true;
      readonly reason: 'quarantined_pending_rt_review';
      readonly detail: string;
      readonly submission: FieldCollectionSubmissionRecord;
      readonly updatedInviteState: FieldInviteLifecycleState;
    }
  | {
      readonly accepted: false;
      readonly reason: FieldSubmissionRejectionCode;
      readonly detail: string;
      readonly submission: null;
    };

export type FieldAdjudicationInput =
  | {
      readonly action: 'approve_to_twin';
      readonly rtName: string;
      readonly rtCouncilCode: string;
      readonly reviewedAtIso: string;
      readonly reviewNotes?: string;
    }
  | {
      readonly action: 'reject_with_reason';
      readonly rtName: string;
      readonly rtCouncilCode?: string;
      readonly reviewedAtIso: string;
      readonly rejectionReason: string;
    };

export type FieldAdjudicationRejectionCode =
  | 'invalid_adjudication_action'
  | 'submission_already_adjudicated'
  | 'payload_integrity_mismatch'
  | 'custody_trail_corrupted'
  | 'rt_name_required'
  | 'rt_council_code_required'
  | 'rejection_reason_required'
  | 'invalid_review_timestamp'
  | 'review_before_collection';

export type FieldAdjudicationResult =
  | {
      readonly adjudicated: true;
      readonly reason: 'approved_to_twin' | 'rejected_by_rt';
      readonly detail: string;
      readonly submission: FieldCollectionSubmissionRecord;
    }
  | {
      readonly adjudicated: false;
      readonly reason: FieldAdjudicationRejectionCode;
      readonly detail: string;
      readonly submission: FieldCollectionSubmissionRecord;
    };

export interface FieldCustodyVerificationResult {
  readonly valid: boolean;
  readonly payloadDigestValid: boolean;
  readonly custodyChainValid: boolean;
  readonly eventCount: number;
  readonly detail: string;
}

export type FieldStationCampaignStatus =
  | 'approved_to_twin'
  | 'pending_rt_review'
  | 'rejected_requires_recollection'
  | 'not_collected';

export interface FieldStationProgressItem {
  readonly stationId: string;
  readonly status: FieldStationCampaignStatus;
  readonly totalSubmissions: number;
  readonly approvedSubmissions: number;
  readonly pendingSubmissions: number;
  readonly rejectedSubmissions: number;
  readonly latestSubmissionId?: string;
  readonly latestCollectedAtUtcIso?: string;
}

export interface SummarizeFieldCampaignInput {
  readonly campaignCode: string;
  readonly projectId?: string;
  readonly plannedStationIds: readonly string[];
  readonly submissions: readonly FieldCollectionSubmissionRecord[];
}

export interface FieldCampaignProgressSummary {
  readonly campaignCode: string;
  readonly projectId?: string;
  readonly plannedStationCount: number;
  readonly collectedStationCount: number;
  readonly pendingRtReviewStationCount: number;
  readonly approvedStationCount: number;
  readonly rejectedOnlyStationCount: number;
  readonly notCollectedStationCount: number;
  readonly completionPct: number;
  readonly collectionPct: number;
  readonly totalSubmissions: number;
  readonly approvedSubmissions: number;
  readonly pendingSubmissions: number;
  readonly rejectedSubmissions: number;
  readonly ignoredOtherCampaignSubmissions: number;
  readonly unplannedStationIds: readonly string[];
  readonly stations: readonly FieldStationProgressItem[];
}

interface CanonicalPayloadInput {
  readonly inviteId: string;
  readonly projectId: string;
  readonly campaignCode: string;
  readonly stationId: string;
  readonly submittedByRole: FieldCollectionRole;
  readonly collectorName: string;
  readonly collectorAffiliation?: string;
  readonly collectorDocumentCode?: string;
  readonly collectedAtUtcIso: string;
  readonly gps?: FieldGpsCoordinate;
  readonly measurements: readonly FieldMeasurementItem[];
  readonly fieldNotes?: string;
  readonly photoHashesSha256?: readonly string[];
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('WebCrypto SubtleCrypto API is unavailable in this runtime.');
  }
  return subtle;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy.buffer;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return hex;
}

function constantTimeEqualAscii(left: string, right: string): boolean {
  const maxLen = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < maxLen; i += 1) {
    const lc = i < left.length ? left.charCodeAt(i) : 0;
    const rc = i < right.length ? right.charCodeAt(i) : 0;
    diff |= lc ^ rc;
  }
  return diff === 0;
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFieldCollectionRole(value: unknown): value is FieldCollectionRole {
  return value === 'field_technician' || value === 'partner_laboratory';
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

function validateTimestampPattern(value: unknown, pattern: RegExp): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  const match = pattern.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tz = match[7] ?? '';

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    Number.isNaN(second)
  ) {
    return false;
  }
  if (!isValidCalendarDate(year, month, day)) {
    return false;
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return false;
  }
  if (tz !== 'Z') {
    const tzHours = Number(tz.slice(1, 3));
    const tzMinutes = Number(tz.slice(4, 6));
    if (Number.isNaN(tzHours) || Number.isNaN(tzMinutes) || tzHours > 23 || tzMinutes > 59) {
      return false;
    }
  }
  return !Number.isNaN(Date.parse(value));
}

function isValidIsoTimestamp(value: unknown): value is string {
  return validateTimestampPattern(value, ISO_TIMESTAMP_CAPTURE);
}

function isValidUtcIsoTimestamp(value: unknown): value is string {
  return validateTimestampPattern(value, UTC_TIMESTAMP_CAPTURE);
}

function normalizeSecretBytes(secret: string | Uint8Array): Uint8Array | null {
  if (typeof secret === 'string') {
    const bytes = new TextEncoder().encode(secret);
    return bytes.byteLength >= MIN_HMAC_SECRET_BYTES ? bytes : null;
  }
  if (secret instanceof Uint8Array) {
    return secret.byteLength >= MIN_HMAC_SECRET_BYTES ? secret : null;
  }
  return null;
}

async function importHmacKey(
  secretBytes: Uint8Array,
  usage: readonly ('sign' | 'verify')[],
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  return subtle.importKey(
    'raw',
    toExactArrayBuffer(secretBytes),
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    [...usage],
  );
}

async function sha256HexUtf8(text: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoded = new TextEncoder().encode(text);
  const digest = await subtle.digest('SHA-256', toExactArrayBuffer(encoded));
  return bytesToHex(new Uint8Array(digest));
}

function deduplicateTrimmedStrings(values: readonly string[]): readonly string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of values) {
    if (typeof raw !== 'string') {
      continue;
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    normalized.push(trimmed);
  }
  Object.freeze(normalized);
  return normalized;
}

function parseAndValidateClaims(raw: unknown): FieldCollectionInviteClaims | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const rec = raw as Readonly<Record<string, unknown>>;

  if (rec['domain'] !== FIELD_COLLECTION_TOKEN_DOMAIN) {
    return null;
  }
  const inviteId = rec['inviteId'];
  const projectId = rec['projectId'];
  const campaignCode = rec['campaignCode'];
  const allowedStationIdsRaw = rec['allowedStationIds'];
  const allowedRole = rec['allowedRole'];
  const issuedAtIso = rec['issuedAtIso'];
  const expiresAtIso = rec['expiresAtIso'];
  const maxSubmissions = rec['maxSubmissions'];
  const revoked = rec['revoked'];

  if (
    !isNonEmptyString(inviteId) ||
    !isNonEmptyString(projectId) ||
    !isNonEmptyString(campaignCode) ||
    !Array.isArray(allowedStationIdsRaw) ||
    !isFieldCollectionRole(allowedRole) ||
    !isValidIsoTimestamp(issuedAtIso) ||
    !isValidIsoTimestamp(expiresAtIso) ||
    typeof maxSubmissions !== 'number' ||
    !Number.isSafeInteger(maxSubmissions) ||
    maxSubmissions < 1 ||
    typeof revoked !== 'boolean'
  ) {
    return null;
  }

  const stations: string[] = [];
  const seen = new Set<string>();
  for (const entry of allowedStationIdsRaw) {
    if (!isNonEmptyString(entry)) {
      return null;
    }
    const trimmed = entry.trim();
    if (trimmed !== entry || seen.has(trimmed)) {
      return null;
    }
    seen.add(trimmed);
    stations.push(trimmed);
  }
  if (stations.length === 0) {
    return null;
  }

  if (Date.parse(expiresAtIso) <= Date.parse(issuedAtIso)) {
    return null;
  }

  Object.freeze(stations);
  const claims: FieldCollectionInviteClaims = {
    domain: FIELD_COLLECTION_TOKEN_DOMAIN,
    inviteId: inviteId.trim(),
    projectId: projectId.trim(),
    campaignCode: campaignCode.trim(),
    allowedStationIds: stations,
    allowedRole,
    issuedAtIso,
    expiresAtIso,
    maxSubmissions,
    revoked,
  };
  Object.freeze(claims);
  return claims;
}

function isInviteInRevokedList(
  inviteId: string,
  revokedInviteIds?: ReadonlySet<string> | readonly string[],
): boolean {
  if (!revokedInviteIds) {
    return false;
  }
  if ('has' in revokedInviteIds) {
    return revokedInviteIds.has(inviteId);
  }
  for (const id of revokedInviteIds) {
    if (id === inviteId) {
      return true;
    }
  }
  return false;
}

function normalizeAndValidateGps(gps: FieldGpsCoordinate): FieldGpsCoordinate | null {
  if (typeof gps !== 'object' || gps === null) {
    return null;
  }
  const { latitudeDeg, longitudeDeg, altitudeM, accuracyM } = gps;
  if (
    typeof latitudeDeg !== 'number' ||
    !Number.isFinite(latitudeDeg) ||
    latitudeDeg < -90 ||
    latitudeDeg > 90
  ) {
    return null;
  }
  if (
    typeof longitudeDeg !== 'number' ||
    !Number.isFinite(longitudeDeg) ||
    longitudeDeg < -180 ||
    longitudeDeg > 180
  ) {
    return null;
  }
  if (altitudeM !== undefined && (typeof altitudeM !== 'number' || !Number.isFinite(altitudeM))) {
    return null;
  }
  if (
    accuracyM !== undefined &&
    (typeof accuracyM !== 'number' || !Number.isFinite(accuracyM) || accuracyM < 0)
  ) {
    return null;
  }

  const normalized: FieldGpsCoordinate = {
    latitudeDeg,
    longitudeDeg,
    ...(altitudeM !== undefined ? { altitudeM } : {}),
    ...(accuracyM !== undefined ? { accuracyM } : {}),
  };
  Object.freeze(normalized);
  return normalized;
}

function normalizeAndValidateMeasurement(item: FieldMeasurementItem): FieldMeasurementItem | null {
  if (typeof item !== 'object' || item === null) {
    return null;
  }
  if (!isNonEmptyString(item.parameterKey) || !isNonEmptyString(item.unit)) {
    return null;
  }
  if (typeof item.value !== 'number' || !Number.isFinite(item.value)) {
    return null;
  }
  if (item.belowDetectionLimit === true && item.value <= 0) {
    return null;
  }
  if (
    item.detectionLimit !== undefined &&
    (typeof item.detectionLimit !== 'number' ||
      !Number.isFinite(item.detectionLimit) ||
      item.detectionLimit <= 0)
  ) {
    return null;
  }
  if (item.methodCode !== undefined && !isNonEmptyString(item.methodCode)) {
    return null;
  }
  if (item.sampleBarcode !== undefined && !isNonEmptyString(item.sampleBarcode)) {
    return null;
  }

  const normalized: FieldMeasurementItem = {
    parameterKey: item.parameterKey.trim(),
    value: item.value,
    unit: item.unit.trim(),
    ...(item.matrix !== undefined ? { matrix: item.matrix } : {}),
    ...(item.belowDetectionLimit !== undefined
      ? { belowDetectionLimit: item.belowDetectionLimit }
      : {}),
    ...(item.detectionLimit !== undefined ? { detectionLimit: item.detectionLimit } : {}),
    ...(item.methodCode !== undefined ? { methodCode: item.methodCode.trim() } : {}),
    ...(item.sampleBarcode !== undefined ? { sampleBarcode: item.sampleBarcode.trim() } : {}),
  };
  Object.freeze(normalized);
  return normalized;
}

function buildCanonicalPayloadObject(input: CanonicalPayloadInput): Readonly<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    inviteId: input.inviteId,
    projectId: input.projectId,
    campaignCode: input.campaignCode,
    stationId: input.stationId,
    submittedByRole: input.submittedByRole,
    collectorName: input.collectorName,
    collectedAtUtcIso: input.collectedAtUtcIso,
    measurements: input.measurements,
  };
  if (input.collectorAffiliation !== undefined) {
    payload['collectorAffiliation'] = input.collectorAffiliation;
  }
  if (input.collectorDocumentCode !== undefined) {
    payload['collectorDocumentCode'] = input.collectorDocumentCode;
  }
  if (input.gps !== undefined) {
    payload['gps'] = input.gps;
  }
  if (input.fieldNotes !== undefined) {
    payload['fieldNotes'] = input.fieldNotes;
  }
  if (input.photoHashesSha256 !== undefined) {
    payload['photoHashesSha256'] = input.photoHashesSha256;
  }
  return payload;
}

/**
 * Computes the deterministic RFC 8785 JCS SHA-256 digest of a received field collection payload.
 */
export async function computeFieldPayloadSha256(
  input: CanonicalPayloadInput,
): Promise<string> {
  const canonical = jcsCanonicalize(buildCanonicalPayloadObject(input));
  return sha256HexUtf8(canonical);
}

async function computeCustodyEventHash(params: {
  readonly submissionId: string;
  readonly payloadSha256: string;
  readonly sequence: number;
  readonly eventType: FieldCustodyEventType;
  readonly occurredAtIso: string;
  readonly actorRole: FieldCollectionRole | 'technical_responsible';
  readonly actorName: string;
  readonly actorCredential?: string;
  readonly note: string;
  readonly previousEventHashSha256: string | null;
}): Promise<string> {
  const canonical = jcsCanonicalize({
    domain: FIELD_CUSTODY_EVENT_DOMAIN,
    submissionId: params.submissionId,
    payloadSha256: params.payloadSha256,
    sequence: params.sequence,
    eventType: params.eventType,
    occurredAtIso: params.occurredAtIso,
    actorRole: params.actorRole,
    actorName: params.actorName,
    ...(params.actorCredential !== undefined ? { actorCredential: params.actorCredential } : {}),
    note: params.note,
    previousEventHashSha256: params.previousEventHashSha256,
  });
  return sha256HexUtf8(canonical);
}

function roundPct2(numerator: number, denominator: number): number {
  if (denominator <= 0) {
    return 0;
  }
  return Math.round(((numerator / denominator) * 100) * 100) / 100;
}

/**
 * Issues a signed external field/laboratory collection invite link token protected by
 * WebCrypto HMAC-SHA256 over canonical RFC 8785 JCS claims.
 */
export async function issueFieldCollectionInvite(
  input: IssueFieldInviteInput,
  signingSecret: string | Uint8Array,
): Promise<IssuedFieldCollectionInvite> {
  const secretBytes = normalizeSecretBytes(signingSecret);
  if (!secretBytes) {
    throw new Error(
      `HMAC signing secret must contain at least ${MIN_HMAC_SECRET_BYTES} UTF-8 bytes.`,
    );
  }
  if (!isNonEmptyString(input.inviteId)) {
    throw new Error('inviteId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.projectId)) {
    throw new Error('projectId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.campaignCode)) {
    throw new Error('campaignCode must be a non-empty string.');
  }
  if (!isFieldCollectionRole(input.allowedRole)) {
    throw new Error(
      `allowedRole must be one of: ${FIELD_COLLECTION_ROLES.join(', ')}.`,
    );
  }

  const normalizedStations = deduplicateTrimmedStrings(input.allowedStationIds);
  if (normalizedStations.length === 0) {
    throw new Error('allowedStationIds must contain at least one valid station identifier.');
  }

  const issuedAtIso = input.issuedAtIso ?? new Date().toISOString();
  if (!isValidIsoTimestamp(issuedAtIso)) {
    throw new Error(`Invalid ISO-8601 issuedAtIso timestamp: ${String(issuedAtIso)}`);
  }
  if (!isValidIsoTimestamp(input.expiresAtIso)) {
    throw new Error(`Invalid ISO-8601 expiresAtIso timestamp: ${String(input.expiresAtIso)}`);
  }
  if (Date.parse(input.expiresAtIso) <= Date.parse(issuedAtIso)) {
    throw new Error('expiresAtIso must be strictly later than issuedAtIso.');
  }
  if (
    typeof input.maxSubmissions !== 'number' ||
    !Number.isSafeInteger(input.maxSubmissions) ||
    input.maxSubmissions < 1
  ) {
    throw new Error('maxSubmissions must be a positive safe integer (>= 1).');
  }

  const revoked = input.revoked ?? false;
  if (typeof revoked !== 'boolean') {
    throw new Error('revoked must be a boolean when provided.');
  }

  const claims: FieldCollectionInviteClaims = {
    domain: FIELD_COLLECTION_TOKEN_DOMAIN,
    inviteId: input.inviteId.trim(),
    projectId: input.projectId.trim(),
    campaignCode: input.campaignCode.trim(),
    allowedStationIds: normalizedStations,
    allowedRole: input.allowedRole,
    issuedAtIso,
    expiresAtIso: input.expiresAtIso,
    maxSubmissions: input.maxSubmissions,
    revoked,
  };
  Object.freeze(claims);

  const canonicalClaims = jcsCanonicalize(claims);
  const payloadB64Url = encodeBase64Url(new TextEncoder().encode(canonicalClaims));
  const signingInputBytes = new TextEncoder().encode(
    `${FIELD_COLLECTION_TOKEN_DOMAIN}.${payloadB64Url}`,
  );

  const hmacKey = await importHmacKey(secretBytes, ['sign']);
  const subtle = getSubtleCrypto();
  const macBuffer = await subtle.sign('HMAC', hmacKey, toExactArrayBuffer(signingInputBytes));
  const macBytes = new Uint8Array(macBuffer);
  if (macBytes.byteLength !== HMAC_SHA256_BYTE_LENGTH) {
    throw new Error(
      `Unexpected HMAC-SHA256 output length (${macBytes.byteLength} bytes); expected ${HMAC_SHA256_BYTE_LENGTH}.`,
    );
  }

  const macB64Url = encodeBase64Url(macBytes);
  const token = `${payloadB64Url}.${macB64Url}`;
  const tokenSha256 = await sha256HexUtf8(token);
  const sharePath = `/field-collection/${encodeURIComponent(claims.inviteId)}?token=${token}`;

  const issued: IssuedFieldCollectionInvite = {
    inviteId: claims.inviteId,
    projectId: claims.projectId,
    campaignCode: claims.campaignCode,
    allowedStationIds: claims.allowedStationIds,
    allowedRole: claims.allowedRole,
    issuedAtIso: claims.issuedAtIso,
    expiresAtIso: claims.expiresAtIso,
    maxSubmissions: claims.maxSubmissions,
    revoked: claims.revoked,
    submissionCount: 0,
    token,
    tokenSha256,
    sharePath,
    claims,
  };
  Object.freeze(issued);
  return issued;
}

/**
 * Produces an immutable revoked lifecycle state for an existing invite without mutating the input.
 */
export function revokeFieldCollectionInvite(
  invite: FieldInviteLifecycleState,
  options?: RevokeFieldInviteOptions,
): FieldInviteLifecycleState {
  const revokedAtIso = options?.revokedAtIso ?? new Date().toISOString();
  if (!isValidIsoTimestamp(revokedAtIso)) {
    throw new Error(`Invalid ISO-8601 revokedAtIso timestamp: ${String(revokedAtIso)}`);
  }
  const trimmedReason =
    options?.reason !== undefined && options.reason.trim().length > 0
      ? options.reason.trim()
      : undefined;

  const revokedState: FieldInviteLifecycleState = {
    inviteId: invite.inviteId,
    revoked: true,
    revokedAtIso,
    ...(trimmedReason !== undefined ? { revocationReason: trimmedReason } : {}),
    submissionCount: invite.submissionCount,
  };
  Object.freeze(revokedState);
  return revokedState;
}

/**
 * Fail-closed cryptographic verification of an external field collection invite token.
 * Rejects tampered MAC/payload, invalid secret, expired timestamp, revoked status,
 * or exhausted `maxSubmissions` quota.
 */
export async function verifyFieldCollectionInvite(
  token: string,
  signingSecret: string | Uint8Array,
  options?: VerifyFieldInviteOptions,
): Promise<FieldInviteVerificationResult> {
  const verifiedAtIso = options?.nowIso ?? new Date().toISOString();

  const reject = (
    reason: FieldInviteRejectionCode,
    detail: string,
    claims: FieldCollectionInviteClaims | null = null,
    usedSubmissions = 0,
  ): FieldInviteVerificationResult => {
    const remaining =
      claims !== null ? Math.max(0, claims.maxSubmissions - usedSubmissions) : 0;
    const outcome: FieldInviteVerificationResult = {
      valid: false,
      reason,
      detail,
      claims,
      verifiedAtIso,
      usedSubmissions,
      remainingSubmissions: remaining,
    };
    Object.freeze(outcome);
    return outcome;
  };

  if (!isValidIsoTimestamp(verifiedAtIso)) {
    return reject(
      'invalid_verification_time',
      `Invalid ISO-8601 verification timestamp: ${String(verifiedAtIso)}.`,
    );
  }

  const secretBytes = normalizeSecretBytes(signingSecret);
  if (!secretBytes) {
    return reject(
      'invalid_secret',
      `HMAC signing secret must be at least ${MIN_HMAC_SECRET_BYTES} UTF-8 bytes.`,
    );
  }

  if (typeof token !== 'string' || token.length === 0 || /\s/.test(token)) {
    return reject('malformed_token', 'Invite token must be a non-empty string without whitespace.');
  }

  const segments = token.split('.');
  if (segments.length !== 2) {
    return reject(
      'malformed_token',
      'Invite token must have exactly two dot-separated Base64URL segments (<payload>.<hmac>).',
    );
  }
  const payloadB64Url = segments[0] ?? '';
  const macB64Url = segments[1] ?? '';
  if (payloadB64Url.length === 0 || macB64Url.length === 0) {
    return reject('malformed_token', 'Invite token payload and signature segments must be non-empty.');
  }

  const macBytes = decodeBase64UrlStrict(macB64Url);
  if (!macBytes || macBytes.byteLength !== HMAC_SHA256_BYTE_LENGTH) {
    return reject(
      'invalid_signature',
      'HMAC-SHA256 signature segment is malformed or has invalid byte length.',
    );
  }

  let signatureValid = false;
  try {
    const hmacKey = await importHmacKey(secretBytes, ['verify']);
    const subtle = getSubtleCrypto();
    const signingInputBytes = new TextEncoder().encode(
      `${FIELD_COLLECTION_TOKEN_DOMAIN}.${payloadB64Url}`,
    );
    signatureValid = await subtle.verify(
      'HMAC',
      hmacKey,
      toExactArrayBuffer(macBytes),
      toExactArrayBuffer(signingInputBytes),
    );
  } catch (err: unknown) {
    return reject(
      'invalid_signature',
      `WebCrypto HMAC verification error: ${errorMessage(err)}`,
    );
  }

  if (!signatureValid) {
    return reject(
      'invalid_signature',
      'HMAC-SHA256 verification failed: token payload or signature was tampered or signed with a different key.',
    );
  }

  const payloadBytes = decodeBase64UrlStrict(payloadB64Url);
  if (!payloadBytes || payloadBytes.byteLength === 0) {
    return reject(
      'malformed_encoding',
      'Signed payload segment is not canonical unpadded Base64URL.',
    );
  }

  let parsedRaw: unknown;
  try {
    const decodedJson = new TextDecoder('utf-8', { fatal: true }).decode(payloadBytes);
    parsedRaw = JSON.parse(decodedJson);
  } catch (err: unknown) {
    return reject(
      'invalid_claims',
      `Unable to decode UTF-8 JSON claims from verified token: ${errorMessage(err)}`,
    );
  }

  const claims = parseAndValidateClaims(parsedRaw);
  if (!claims) {
    return reject(
      'invalid_claims',
      'Token claims failed mandatory schema and domain validation.',
    );
  }

  const registryState = options?.registryState;
  if (registryState !== undefined && registryState.inviteId !== claims.inviteId) {
    return reject(
      'registry_invite_mismatch',
      `Registry state inviteId (${registryState.inviteId}) does not match token inviteId (${claims.inviteId}).`,
      claims,
    );
  }

  const optCount = options?.currentSubmissionCount;
  if (
    optCount !== undefined &&
    (typeof optCount !== 'number' || !Number.isSafeInteger(optCount) || optCount < 0)
  ) {
    return reject(
      'invalid_submission_count',
      'currentSubmissionCount must be a non-negative safe integer.',
      claims,
    );
  }

  const regCount = registryState?.submissionCount;
  if (
    regCount !== undefined &&
    (typeof regCount !== 'number' || !Number.isSafeInteger(regCount) || regCount < 0)
  ) {
    return reject(
      'invalid_submission_count',
      'registryState.submissionCount must be a non-negative safe integer.',
      claims,
    );
  }

  const usedSubmissions = Math.max(optCount ?? 0, regCount ?? 0);

  if (
    claims.revoked ||
    registryState?.revoked === true ||
    isInviteInRevokedList(claims.inviteId, options?.revokedInviteIds)
  ) {
    return reject(
      'invite_revoked',
      `Field collection invite ${claims.inviteId} has been revoked and cannot accept submissions.`,
      claims,
      usedSubmissions,
    );
  }

  if (Date.parse(verifiedAtIso) >= Date.parse(claims.expiresAtIso)) {
    return reject(
      'invite_expired',
      `Field collection invite ${claims.inviteId} expired at ${claims.expiresAtIso}.`,
      claims,
      usedSubmissions,
    );
  }

  if (usedSubmissions >= claims.maxSubmissions) {
    return reject(
      'max_submissions_exceeded',
      `Field collection invite ${claims.inviteId} reached maxSubmissions (${usedSubmissions}/${claims.maxSubmissions}).`,
      claims,
      usedSubmissions,
    );
  }

  const verifiedOutcome: FieldInviteVerificationResult = {
    valid: true,
    reason: 'verified',
    detail: `Invite ${claims.inviteId} verified via WebCrypto HMAC-SHA256.`,
    claims,
    verifiedAtIso,
    usedSubmissions,
    remainingSubmissions: claims.maxSubmissions - usedSubmissions,
  };
  Object.freeze(verifiedOutcome);
  return verifiedOutcome;
}

/**
 * Validates and quarantines a field or partner-laboratory reading submitted via a signed invite link.
 * Always writes initial status `'pending_rt_review'` (`promotedToOfficialTwin: false`), never
 * promoting directly into the official digital twin baseline without explicit RT adjudication.
 */
export async function submitFieldReading(
  input: SubmitFieldReadingInput,
  signingSecret: string | Uint8Array,
  options?: VerifyFieldInviteOptions,
): Promise<FieldSubmissionResult> {
  const reject = (
    reason: FieldSubmissionRejectionCode,
    detail: string,
  ): FieldSubmissionResult => {
    const outcome: FieldSubmissionResult = {
      accepted: false,
      reason,
      detail,
      submission: null,
    };
    Object.freeze(outcome);
    return outcome;
  };

  const receivedAtUtcIso = input.receivedAtUtcIso ?? options?.nowIso ?? new Date().toISOString();
  if (!isValidUtcIsoTimestamp(receivedAtUtcIso)) {
    return reject(
      'invalid_received_timestamp',
      `receivedAtUtcIso must be a valid UTC ISO-8601 timestamp (Z or +00:00): ${String(receivedAtUtcIso)}.`,
    );
  }

  const verifyOpts: VerifyFieldInviteOptions = {
    ...(options !== undefined && options.currentSubmissionCount !== undefined
      ? { currentSubmissionCount: options.currentSubmissionCount }
      : {}),
    ...(options !== undefined && options.registryState !== undefined
      ? { registryState: options.registryState }
      : {}),
    ...(options !== undefined && options.revokedInviteIds !== undefined
      ? { revokedInviteIds: options.revokedInviteIds }
      : {}),
    nowIso: options?.nowIso ?? receivedAtUtcIso,
  };
  const verification = await verifyFieldCollectionInvite(input.token, signingSecret, verifyOpts);
  if (!verification.valid) {
    return reject(verification.reason, verification.detail);
  }

  const { claims } = verification;

  if (!isNonEmptyString(input.stationId)) {
    return reject('station_not_authorized', 'stationId must be a non-empty string.');
  }
  const normalizedStationId = input.stationId.trim();
  if (!claims.allowedStationIds.includes(normalizedStationId)) {
    return reject(
      'station_not_authorized',
      `Station ${normalizedStationId} is not authorized for invite ${claims.inviteId} (allowed: ${claims.allowedStationIds.join(', ')}).`,
    );
  }

  if (!isNonEmptyString(input.collectorName)) {
    return reject('collector_name_required', 'collectorName must be a non-empty string.');
  }
  const collectorName = input.collectorName.trim();

  if (!isValidUtcIsoTimestamp(input.collectedAtUtcIso)) {
    return reject(
      'invalid_utc_timestamp',
      `collectedAtUtcIso must be a valid UTC ISO-8601 timestamp (Z or +00:00): ${String(input.collectedAtUtcIso)}.`,
    );
  }

  let normalizedGps: FieldGpsCoordinate | undefined;
  if (input.gps !== undefined) {
    const validatedGps = normalizeAndValidateGps(input.gps);
    if (!validatedGps) {
      return reject(
        'invalid_gps_coordinates',
        'Optional GPS coordinates must specify finite latitudeDeg [-90, 90], longitudeDeg [-180, 180], and non-negative accuracyM.',
      );
    }
    normalizedGps = validatedGps;
  }

  if (!Array.isArray(input.measurements) || input.measurements.length === 0) {
    return reject(
      'empty_measurements',
      'At least one analytical or field measurement item is required.',
    );
  }

  const normalizedMeasurements: FieldMeasurementItem[] = [];
  for (let i = 0; i < input.measurements.length; i += 1) {
    const rawItem = input.measurements[i];
    if (rawItem === undefined) {
      return reject('invalid_measurement', `Measurement at index ${i} is undefined.`);
    }
    const normalizedItem = normalizeAndValidateMeasurement(rawItem);
    if (!normalizedItem) {
      return reject(
        'invalid_measurement',
        `Measurement at index ${i} failed validation (parameterKey, unit, finite value, and positive <LD threshold required).`,
      );
    }
    normalizedMeasurements.push(normalizedItem);
  }
  Object.freeze(normalizedMeasurements);

  let normalizedPhotos: readonly string[] | undefined;
  if (input.photoHashesSha256 !== undefined) {
    if (!Array.isArray(input.photoHashesSha256)) {
      return reject('invalid_photo_hash', 'photoHashesSha256 must be an array of 64-char hex SHA-256 hashes.');
    }
    const validatedHashes: string[] = [];
    for (const hash of input.photoHashesSha256) {
      if (typeof hash !== 'string' || !HEX_64_PATTERN.test(hash)) {
        return reject(
          'invalid_photo_hash',
          `Invalid photo SHA-256 digest: ${String(hash)}. Expected 64 lowercase hex characters.`,
        );
      }
      validatedHashes.push(hash);
    }
    Object.freeze(validatedHashes);
    normalizedPhotos = validatedHashes;
  }

  const collectorAffiliation =
    input.collectorAffiliation !== undefined && input.collectorAffiliation.trim().length > 0
      ? input.collectorAffiliation.trim()
      : undefined;
  const collectorDocumentCode =
    input.collectorDocumentCode !== undefined && input.collectorDocumentCode.trim().length > 0
      ? input.collectorDocumentCode.trim()
      : undefined;
  const fieldNotes =
    input.fieldNotes !== undefined && input.fieldNotes.trim().length > 0
      ? input.fieldNotes.trim()
      : undefined;

  const payloadForDigest: CanonicalPayloadInput = {
    inviteId: claims.inviteId,
    projectId: claims.projectId,
    campaignCode: claims.campaignCode,
    stationId: normalizedStationId,
    submittedByRole: claims.allowedRole,
    collectorName,
    ...(collectorAffiliation !== undefined ? { collectorAffiliation } : {}),
    ...(collectorDocumentCode !== undefined ? { collectorDocumentCode } : {}),
    collectedAtUtcIso: input.collectedAtUtcIso,
    ...(normalizedGps !== undefined ? { gps: normalizedGps } : {}),
    measurements: normalizedMeasurements,
    ...(fieldNotes !== undefined ? { fieldNotes } : {}),
    ...(normalizedPhotos !== undefined ? { photoHashesSha256: normalizedPhotos } : {}),
  };

  const payloadSha256 = await computeFieldPayloadSha256(payloadForDigest);
  const submissionId =
    input.submissionId !== undefined && input.submissionId.trim().length > 0
      ? input.submissionId.trim()
      : `fsub-${payloadSha256.slice(0, 16)}`;

  const initialCustodyNote = `Received from ${claims.allowedRole} (${collectorName}) at station ${normalizedStationId}; quarantined in pending_rt_review awaiting RT adjudication.`;
  const initialEventHashSha256 = await computeCustodyEventHash({
    submissionId,
    payloadSha256,
    sequence: 1,
    eventType: 'submitted_to_quarantine',
    occurredAtIso: receivedAtUtcIso,
    actorRole: claims.allowedRole,
    actorName: collectorName,
    ...(collectorDocumentCode !== undefined ? { actorCredential: collectorDocumentCode } : {}),
    note: initialCustodyNote,
    previousEventHashSha256: null,
  });

  const initialEvent: FieldCustodyEvent = {
    sequence: 1,
    eventType: 'submitted_to_quarantine',
    occurredAtIso: receivedAtUtcIso,
    actorRole: claims.allowedRole,
    actorName: collectorName,
    ...(collectorDocumentCode !== undefined ? { actorCredential: collectorDocumentCode } : {}),
    note: initialCustodyNote,
    previousEventHashSha256: null,
    eventHashSha256: initialEventHashSha256,
  };
  Object.freeze(initialEvent);

  const initialTrail: readonly FieldCustodyEvent[] = [initialEvent];
  Object.freeze(initialTrail);

  const submission: FieldCollectionSubmissionRecord = {
    submissionId,
    inviteId: claims.inviteId,
    projectId: claims.projectId,
    campaignCode: claims.campaignCode,
    stationId: normalizedStationId,
    submittedByRole: claims.allowedRole,
    collectorName,
    ...(collectorAffiliation !== undefined ? { collectorAffiliation } : {}),
    ...(collectorDocumentCode !== undefined ? { collectorDocumentCode } : {}),
    collectedAtUtcIso: input.collectedAtUtcIso,
    receivedAtUtcIso,
    ...(normalizedGps !== undefined ? { gps: normalizedGps } : {}),
    measurements: normalizedMeasurements,
    ...(fieldNotes !== undefined ? { fieldNotes } : {}),
    ...(normalizedPhotos !== undefined ? { photoHashesSha256: normalizedPhotos } : {}),
    status: 'pending_rt_review',
    promotedToOfficialTwin: false,
    payloadSha256,
    custodyTrail: initialTrail,
  };
  Object.freeze(submission);

  const updatedInviteState: FieldInviteLifecycleState = {
    inviteId: claims.inviteId,
    revoked: false,
    submissionCount: verification.usedSubmissions + 1,
  };
  Object.freeze(updatedInviteState);

  const acceptedOutcome: FieldSubmissionResult = {
    accepted: true,
    reason: 'quarantined_pending_rt_review',
    detail: `Submission ${submissionId} quarantined in pending_rt_review with payload SHA-256 ${payloadSha256}.`,
    submission,
    updatedInviteState,
  };
  Object.freeze(acceptedOutcome);
  return acceptedOutcome;
}

/**
 * Verifies both the payload SHA-256 digest and the entire immutable hash-chained custody trail
 * from field collector submission through RT adjudication.
 */
export async function verifyFieldSubmissionCustody(
  submission: FieldCollectionSubmissionRecord,
): Promise<FieldCustodyVerificationResult> {
  const finish = (result: FieldCustodyVerificationResult): FieldCustodyVerificationResult => {
    Object.freeze(result);
    return result;
  };

  if (!HEX_64_PATTERN.test(submission.payloadSha256)) {
    return finish({
      valid: false,
      payloadDigestValid: false,
      custodyChainValid: false,
      eventCount: submission.custodyTrail.length,
      detail: 'Submission payloadSha256 is not a valid 64-char lowercase hex SHA-256 digest.',
    });
  }

  const recomputedPayloadSha256 = await computeFieldPayloadSha256({
    inviteId: submission.inviteId,
    projectId: submission.projectId,
    campaignCode: submission.campaignCode,
    stationId: submission.stationId,
    submittedByRole: submission.submittedByRole,
    collectorName: submission.collectorName,
    ...(submission.collectorAffiliation !== undefined
      ? { collectorAffiliation: submission.collectorAffiliation }
      : {}),
    ...(submission.collectorDocumentCode !== undefined
      ? { collectorDocumentCode: submission.collectorDocumentCode }
      : {}),
    collectedAtUtcIso: submission.collectedAtUtcIso,
    ...(submission.gps !== undefined ? { gps: submission.gps } : {}),
    measurements: submission.measurements,
    ...(submission.fieldNotes !== undefined ? { fieldNotes: submission.fieldNotes } : {}),
    ...(submission.photoHashesSha256 !== undefined
      ? { photoHashesSha256: submission.photoHashesSha256 }
      : {}),
  });

  const payloadDigestValid = constantTimeEqualAscii(
    recomputedPayloadSha256,
    submission.payloadSha256,
  );

  if (!Array.isArray(submission.custodyTrail) || submission.custodyTrail.length === 0) {
    return finish({
      valid: false,
      payloadDigestValid,
      custodyChainValid: false,
      eventCount: 0,
      detail: 'Custody trail is missing or empty.',
    });
  }

  let expectedPreviousHash: string | null = null;
  for (let i = 0; i < submission.custodyTrail.length; i += 1) {
    const event = submission.custodyTrail[i];
    if (event === undefined) {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: `Custody trail event at index ${i} is missing.`,
      });
    }
    if (event.sequence !== i + 1) {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: `Custody trail sequence mismatch at index ${i}: expected ${i + 1}, got ${event.sequence}.`,
      });
    }
    if (i === 0 && event.eventType !== 'submitted_to_quarantine') {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: 'First custody trail event must be submitted_to_quarantine.',
      });
    }
    if (event.previousEventHashSha256 !== expectedPreviousHash) {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: `Custody trail previous hash link broken at sequence ${event.sequence}.`,
      });
    }
    const expectedEventHash = await computeCustodyEventHash({
      submissionId: submission.submissionId,
      payloadSha256: submission.payloadSha256,
      sequence: event.sequence,
      eventType: event.eventType,
      occurredAtIso: event.occurredAtIso,
      actorRole: event.actorRole,
      actorName: event.actorName,
      ...(event.actorCredential !== undefined ? { actorCredential: event.actorCredential } : {}),
      note: event.note,
      previousEventHashSha256: event.previousEventHashSha256,
    });
    if (!constantTimeEqualAscii(expectedEventHash, event.eventHashSha256)) {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: `Custody trail event hash mismatch at sequence ${event.sequence}.`,
      });
    }
    expectedPreviousHash = event.eventHashSha256;
  }

  if (submission.rtReview !== undefined) {
    const lastEvent = submission.custodyTrail[submission.custodyTrail.length - 1];
    if (
      !lastEvent ||
      !constantTimeEqualAscii(submission.rtReview.adjudicationHashSha256, lastEvent.eventHashSha256)
    ) {
      return finish({
        valid: false,
        payloadDigestValid,
        custodyChainValid: false,
        eventCount: submission.custodyTrail.length,
        detail: 'RT review adjudication hash does not match terminal custody trail event.',
      });
    }
  }

  const valid = payloadDigestValid;
  return finish({
    valid,
    payloadDigestValid,
    custodyChainValid: true,
    eventCount: submission.custodyTrail.length,
    detail: valid
      ? `Payload SHA-256 and ${submission.custodyTrail.length}-event custody chain verified.`
      : 'Payload SHA-256 mismatch detected against stored field submission payload.',
  });
}

/**
 * Technical Responsible (RT) adjudication gate for quarantined field submissions.
 * Enforces mandatory RT identity & council registry (`CREA`/`CRQ`/`CRBio`) on `'approve_to_twin'`
 * and mandatory non-empty justification on `'reject_with_reason'`, appending an immutable
 * hash-chained custody event without mutating prior records.
 */
export async function adjudicateFieldSubmission(
  submission: FieldCollectionSubmissionRecord,
  decision: FieldAdjudicationInput,
): Promise<FieldAdjudicationResult> {
  const reject = (
    reason: FieldAdjudicationRejectionCode,
    detail: string,
  ): FieldAdjudicationResult => {
    const outcome: FieldAdjudicationResult = {
      adjudicated: false,
      reason,
      detail,
      submission,
    };
    Object.freeze(outcome);
    return outcome;
  };

  if (submission.status !== 'pending_rt_review') {
    return reject(
      'submission_already_adjudicated',
      `Submission ${submission.submissionId} is already finalized with status ${submission.status}.`,
    );
  }

  const custodyCheck = await verifyFieldSubmissionCustody(submission);
  if (!custodyCheck.payloadDigestValid) {
    return reject('payload_integrity_mismatch', custodyCheck.detail);
  }
  if (!custodyCheck.custodyChainValid) {
    return reject('custody_trail_corrupted', custodyCheck.detail);
  }

  if (!isNonEmptyString(decision.rtName)) {
    return reject('rt_name_required', 'rtName is required for RT adjudication.');
  }
  const rtName = decision.rtName.trim();

  if (!isValidIsoTimestamp(decision.reviewedAtIso)) {
    return reject(
      'invalid_review_timestamp',
      `reviewedAtIso must be a valid ISO-8601 timestamp: ${String(decision.reviewedAtIso)}.`,
    );
  }

  if (Date.parse(decision.reviewedAtIso) < Date.parse(submission.collectedAtUtcIso)) {
    return reject(
      'review_before_collection',
      `RT review timestamp (${decision.reviewedAtIso}) cannot precede collection timestamp (${submission.collectedAtUtcIso}).`,
    );
  }

  const previousEvent = submission.custodyTrail[submission.custodyTrail.length - 1];
  if (!previousEvent) {
    return reject('custody_trail_corrupted', 'Submission has no prior custody event to chain from.');
  }

  if (decision.action === 'approve_to_twin') {
    if (!isNonEmptyString(decision.rtCouncilCode)) {
      return reject(
        'rt_council_code_required',
        'rtCouncilCode (e.g. CREA/CRQ/CRBio registry) is mandatory to approve_to_twin.',
      );
    }
    const rtCouncilCode = decision.rtCouncilCode.trim();
    const decisionNote =
      decision.reviewNotes !== undefined && decision.reviewNotes.trim().length > 0
        ? decision.reviewNotes.trim()
        : `Approved for official digital twin baseline by RT ${rtName} (${rtCouncilCode}).`;

    const nextSequence = submission.custodyTrail.length + 1;
    const eventHashSha256 = await computeCustodyEventHash({
      submissionId: submission.submissionId,
      payloadSha256: submission.payloadSha256,
      sequence: nextSequence,
      eventType: 'rt_approved_to_twin',
      occurredAtIso: decision.reviewedAtIso,
      actorRole: 'technical_responsible',
      actorName: rtName,
      actorCredential: rtCouncilCode,
      note: decisionNote,
      previousEventHashSha256: previousEvent.eventHashSha256,
    });

    const rtEvent: FieldCustodyEvent = {
      sequence: nextSequence,
      eventType: 'rt_approved_to_twin',
      occurredAtIso: decision.reviewedAtIso,
      actorRole: 'technical_responsible',
      actorName: rtName,
      actorCredential: rtCouncilCode,
      note: decisionNote,
      previousEventHashSha256: previousEvent.eventHashSha256,
      eventHashSha256,
    };
    Object.freeze(rtEvent);

    const rtReview: RtAdjudicationRecord = {
      action: 'approve_to_twin',
      rtName,
      rtCouncilCode,
      reviewedAtIso: decision.reviewedAtIso,
      decisionNote,
      adjudicationHashSha256: eventHashSha256,
    };
    Object.freeze(rtReview);

    const nextTrail: readonly FieldCustodyEvent[] = [...submission.custodyTrail, rtEvent];
    Object.freeze(nextTrail);

    const updatedSubmission: FieldCollectionSubmissionRecord = {
      ...submission,
      status: 'approved_to_twin',
      promotedToOfficialTwin: true,
      rtReview,
      custodyTrail: nextTrail,
    };
    Object.freeze(updatedSubmission);

    const approvedOutcome: FieldAdjudicationResult = {
      adjudicated: true,
      reason: 'approved_to_twin',
      detail: `Submission ${submission.submissionId} approved by RT ${rtName} (${rtCouncilCode}) and promoted to official twin baseline.`,
      submission: updatedSubmission,
    };
    Object.freeze(approvedOutcome);
    return approvedOutcome;
  }

  if (decision.action === 'reject_with_reason') {
    if (!isNonEmptyString(decision.rejectionReason)) {
      return reject(
        'rejection_reason_required',
        'Non-empty rejectionReason justification is mandatory for reject_with_reason.',
      );
    }
    const rejectionReason = decision.rejectionReason.trim();
    if (decision.rtCouncilCode !== undefined && !isNonEmptyString(decision.rtCouncilCode)) {
      return reject(
        'rt_council_code_required',
        'Optional rtCouncilCode must be non-empty when provided.',
      );
    }
    const rtCouncilCode =
      decision.rtCouncilCode !== undefined ? decision.rtCouncilCode.trim() : undefined;

    const nextSequence = submission.custodyTrail.length + 1;
    const eventHashSha256 = await computeCustodyEventHash({
      submissionId: submission.submissionId,
      payloadSha256: submission.payloadSha256,
      sequence: nextSequence,
      eventType: 'rt_rejected_submission',
      occurredAtIso: decision.reviewedAtIso,
      actorRole: 'technical_responsible',
      actorName: rtName,
      ...(rtCouncilCode !== undefined ? { actorCredential: rtCouncilCode } : {}),
      note: rejectionReason,
      previousEventHashSha256: previousEvent.eventHashSha256,
    });

    const rtEvent: FieldCustodyEvent = {
      sequence: nextSequence,
      eventType: 'rt_rejected_submission',
      occurredAtIso: decision.reviewedAtIso,
      actorRole: 'technical_responsible',
      actorName: rtName,
      ...(rtCouncilCode !== undefined ? { actorCredential: rtCouncilCode } : {}),
      note: rejectionReason,
      previousEventHashSha256: previousEvent.eventHashSha256,
      eventHashSha256,
    };
    Object.freeze(rtEvent);

    const rtReview: RtAdjudicationRecord = {
      action: 'reject_with_reason',
      rtName,
      ...(rtCouncilCode !== undefined ? { rtCouncilCode } : {}),
      reviewedAtIso: decision.reviewedAtIso,
      decisionNote: rejectionReason,
      adjudicationHashSha256: eventHashSha256,
    };
    Object.freeze(rtReview);

    const nextTrail: readonly FieldCustodyEvent[] = [...submission.custodyTrail, rtEvent];
    Object.freeze(nextTrail);

    const updatedSubmission: FieldCollectionSubmissionRecord = {
      ...submission,
      status: 'rejected_by_rt',
      promotedToOfficialTwin: false,
      rtReview,
      custodyTrail: nextTrail,
    };
    Object.freeze(updatedSubmission);

    const rejectedOutcome: FieldAdjudicationResult = {
      adjudicated: true,
      reason: 'rejected_by_rt',
      detail: `Submission ${submission.submissionId} rejected by RT ${rtName}: ${rejectionReason}`,
      submission: updatedSubmission,
    };
    Object.freeze(rejectedOutcome);
    return rejectedOutcome;
  }

  return reject(
    'invalid_adjudication_action',
    'Unsupported RT adjudication action; expected approve_to_twin or reject_with_reason.',
  );
}

/**
 * Summarizes field campaign execution comparing planned monitoring stations against
 * field-collected (quarantined or approved) and RT-approved stations (`completionPct`).
 */
export function summarizeFieldCampaignProgress(
  input: SummarizeFieldCampaignInput,
): FieldCampaignProgressSummary {
  const campaignCode = input.campaignCode.trim();
  const projectIdFilter =
    input.projectId !== undefined && input.projectId.trim().length > 0
      ? input.projectId.trim()
      : undefined;

  const plannedStationIds = deduplicateTrimmedStrings(input.plannedStationIds);
  const plannedSet = new Set<string>(plannedStationIds);

  const byStation = new Map<string, FieldCollectionSubmissionRecord[]>();
  for (const stationId of plannedStationIds) {
    byStation.set(stationId, []);
  }

  let ignoredOtherCampaignSubmissions = 0;
  let totalSubmissions = 0;
  let approvedSubmissions = 0;
  let pendingSubmissions = 0;
  let rejectedSubmissions = 0;
  const unplannedSet = new Set<string>();

  for (const sub of input.submissions) {
    if (sub.campaignCode !== campaignCode) {
      ignoredOtherCampaignSubmissions += 1;
      continue;
    }
    if (projectIdFilter !== undefined && sub.projectId !== projectIdFilter) {
      ignoredOtherCampaignSubmissions += 1;
      continue;
    }

    totalSubmissions += 1;
    if (sub.status === 'approved_to_twin' && sub.promotedToOfficialTwin) {
      approvedSubmissions += 1;
    } else if (sub.status === 'pending_rt_review') {
      pendingSubmissions += 1;
    } else if (sub.status === 'rejected_by_rt') {
      rejectedSubmissions += 1;
    }

    if (!plannedSet.has(sub.stationId)) {
      unplannedSet.add(sub.stationId);
      continue;
    }

    const list = byStation.get(sub.stationId);
    if (list !== undefined) {
      list.push(sub);
    }
  }

  let collectedStationCount = 0;
  let pendingRtReviewStationCount = 0;
  let approvedStationCount = 0;
  let rejectedOnlyStationCount = 0;
  let notCollectedStationCount = 0;

  const stations: FieldStationProgressItem[] = [];

  for (const stationId of plannedStationIds) {
    const stationSubs = byStation.get(stationId) ?? [];
    let stApproved = 0;
    let stPending = 0;
    let stRejected = 0;
    let latestSub: FieldCollectionSubmissionRecord | undefined;
    let latestMs = Number.NEGATIVE_INFINITY;

    for (const sub of stationSubs) {
      if (sub.status === 'approved_to_twin' && sub.promotedToOfficialTwin) {
        stApproved += 1;
      } else if (sub.status === 'pending_rt_review') {
        stPending += 1;
      } else if (sub.status === 'rejected_by_rt') {
        stRejected += 1;
      }

      const ts = Date.parse(sub.collectedAtUtcIso);
      if (!Number.isNaN(ts) && ts >= latestMs) {
        latestMs = ts;
        latestSub = sub;
      }
    }

    let status: FieldStationCampaignStatus;
    if (stApproved > 0) {
      status = 'approved_to_twin';
      approvedStationCount += 1;
      collectedStationCount += 1;
    } else if (stPending > 0) {
      status = 'pending_rt_review';
      pendingRtReviewStationCount += 1;
      collectedStationCount += 1;
    } else if (stRejected > 0) {
      status = 'rejected_requires_recollection';
      rejectedOnlyStationCount += 1;
    } else {
      status = 'not_collected';
      notCollectedStationCount += 1;
    }

    const stationItem: FieldStationProgressItem = {
      stationId,
      status,
      totalSubmissions: stationSubs.length,
      approvedSubmissions: stApproved,
      pendingSubmissions: stPending,
      rejectedSubmissions: stRejected,
      ...(latestSub !== undefined
        ? {
            latestSubmissionId: latestSub.submissionId,
            latestCollectedAtUtcIso: latestSub.collectedAtUtcIso,
          }
        : {}),
    };
    Object.freeze(stationItem);
    stations.push(stationItem);
  }

  Object.freeze(stations);
  const unplannedStationIds: readonly string[] = [...unplannedSet].sort();
  Object.freeze(unplannedStationIds);

  const plannedStationCount = plannedStationIds.length;

  const summary: FieldCampaignProgressSummary = {
    campaignCode,
    ...(projectIdFilter !== undefined ? { projectId: projectIdFilter } : {}),
    plannedStationCount,
    collectedStationCount,
    pendingRtReviewStationCount,
    approvedStationCount,
    rejectedOnlyStationCount,
    notCollectedStationCount,
    completionPct: roundPct2(approvedStationCount, plannedStationCount),
    collectionPct: roundPct2(collectedStationCount, plannedStationCount),
    totalSubmissions,
    approvedSubmissions,
    pendingSubmissions,
    rejectedSubmissions,
    ignoredOtherCampaignSubmissions,
    unplannedStationIds,
    stations,
  };
  Object.freeze(summary);
  return summary;
}
