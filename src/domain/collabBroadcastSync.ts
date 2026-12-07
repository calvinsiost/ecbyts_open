// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-060).

import type {
  AnalyticalObservation,
  LicenseConditionItem,
  TwinElement,
  VerticalDomainId,
} from '../contracts/types.ts';

export const COLLAB_SYNC_PROTOCOL_VERSION = 'ecbt-zero.collab-hlc-lww/1.0.0' as const;
export const INSTITUTIONAL_SHARE_PROTOCOL_VERSION = 'ecbt-zero.institutional-share/1.0.0' as const;
export const REDACTED_FINANCIAL_MARKER = '[REDACTED_FINANCIAL]' as const;
export const REDACTED_EMAIL_MARKER = '[REDACTED_EMAIL]' as const;

export type RedactedFinancialValue = number | typeof REDACTED_FINANCIAL_MARKER;

export const INSTITUTIONAL_RECIPIENT_KINDS = [
  'environmental_agency',
  'external_auditor',
  'ma_buyer',
] as const;

export type InstitutionalRecipientKind = (typeof INSTITUTIONAL_RECIPIENT_KINDS)[number];

export interface HlcTimestamp {
  readonly physicalMs: number;
  readonly logicalCounter: number;
  readonly clientId: string;
}

export type HlcComparison = -1 | 0 | 1;

export type ConflictResolutionAxis =
  | 'physical_ms'
  | 'logical_counter'
  | 'client_id'
  | 'patch_id_tiebreak'
  | 'value_tiebreak';

export type CollabPrimitiveValue = string | number | boolean | null;

export type CollabFieldValue =
  | CollabPrimitiveValue
  | readonly CollabFieldValue[]
  | { readonly [key: string]: CollabFieldValue };

export interface LwwRegisterEntry {
  readonly fieldPath: string;
  readonly value: CollabFieldValue;
  readonly timestamp: HlcTimestamp;
  readonly patchId: string;
  readonly authorUserId: string;
  readonly deleted?: boolean;
}

export type LwwRegisterMap = Readonly<Record<string, LwwRegisterEntry>>;

export interface CollabConflictCandidate {
  readonly patchId: string;
  readonly authorUserId: string;
  readonly timestamp: HlcTimestamp;
  readonly value: CollabFieldValue;
  readonly deleted: boolean;
}

export interface CollabConflictRecord {
  readonly conflictId: string;
  readonly fieldPath: string;
  readonly resolutionAxis: ConflictResolutionAxis;
  readonly winner: CollabConflictCandidate;
  readonly loser: CollabConflictCandidate;
}

export interface MergeLwwRegisterMapResult {
  readonly registers: LwwRegisterMap;
  readonly conflicts: readonly CollabConflictRecord[];
  readonly appliedFieldCount: number;
}

export interface CollabPatchOperation {
  readonly fieldPath: string;
  readonly value: CollabFieldValue;
  readonly timestamp?: HlcTimestamp;
  readonly deleted?: boolean;
}

export interface CollabPatch {
  readonly patchId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly authorUserId: string;
  readonly timestamp: HlcTimestamp;
  readonly operations: readonly CollabPatchOperation[];
}

export type CollabPatchRejectionCode =
  | 'DUPLICATE_PATCH'
  | 'CROSS_TENANT_MISMATCH'
  | 'PROJECT_MISMATCH'
  | 'INVALID_PATCH';

export interface CollabDocumentState {
  readonly protocolVersion: typeof COLLAB_SYNC_PROTOCOL_VERSION;
  readonly organizationId: string;
  readonly projectId: string;
  readonly registers: LwwRegisterMap;
  readonly appliedPatchIds: readonly string[];
  readonly conflictHistory: readonly CollabConflictRecord[];
  readonly latestHlc: HlcTimestamp | null;
}

export interface ApplyCollabPatchResult {
  readonly state: CollabDocumentState;
  readonly applied: boolean;
  readonly appliedFieldCount: number;
  readonly conflicts: readonly CollabConflictRecord[];
  readonly ignoredReason?: CollabPatchRejectionCode;
  readonly detail?: string;
}

export interface ApplyCollabPatchBatchResult {
  readonly state: CollabDocumentState;
  readonly appliedPatchCount: number;
  readonly appliedFieldCount: number;
  readonly conflicts: readonly CollabConflictRecord[];
  readonly rejectedPatchIds: readonly string[];
}

export interface CollabPeerPresence {
  readonly clientId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly activeTab: string;
  readonly selectedElementId: string | null;
  readonly lastSeenMs: number;
  readonly cursorRegion?: string;
}

export interface CollabPeerPresenceInput {
  readonly organizationId?: string;
  readonly projectId?: string;
  readonly clientId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly activeTab: string;
  readonly selectedElementId: string | null;
  readonly lastSeenMs: number;
  readonly cursorRegion?: string;
}

export interface CollabElementLock {
  readonly elementId: string;
  readonly holderClientId: string;
  readonly holderUserId: string;
  readonly holderDisplayName: string;
  readonly acquiredAtMs: number;
  readonly expiresAtMs: number;
}

export interface CollabPresenceState {
  readonly organizationId: string;
  readonly projectId: string;
  readonly peers: Readonly<Record<string, CollabPeerPresence>>;
  readonly locks: Readonly<Record<string, CollabElementLock>>;
}

export type PeerPresenceRejectionCode =
  | 'CROSS_TENANT_MISMATCH'
  | 'PROJECT_MISMATCH'
  | 'STALE_HEARTBEAT'
  | 'INVALID_PRESENCE';

export interface UpdatePeerPresenceResult {
  readonly state: CollabPresenceState;
  readonly updated: boolean;
  readonly ignoredReason?: PeerPresenceRejectionCode;
  readonly detail?: string;
}

export interface PruneStalePeersResult {
  readonly state: CollabPresenceState;
  readonly activePeers: readonly CollabPeerPresence[];
  readonly prunedClientIds: readonly string[];
  readonly releasedLockElementIds: readonly string[];
}

export interface AcquireElementLockInput {
  readonly elementId: string;
  readonly clientId: string;
  readonly userId: string;
  readonly displayName: string;
  readonly nowMs: number;
  readonly lockTtlMs: number;
}

export type AcquireElementLockResult =
  | {
      readonly acquired: true;
      readonly renewed: boolean;
      readonly state: CollabPresenceState;
      readonly lock: CollabElementLock;
    }
  | {
      readonly acquired: false;
      readonly reason: 'LOCKED_BY_OTHER_PEER' | 'INVALID_LOCK_REQUEST';
      readonly state: CollabPresenceState;
      readonly currentLock?: CollabElementLock;
      readonly detail: string;
    };

export interface ReleaseElementLockInput {
  readonly elementId: string;
  readonly clientId: string;
  readonly force?: boolean;
}

export interface ReleaseElementLockResult {
  readonly released: boolean;
  readonly state: CollabPresenceState;
  readonly reason?: 'LOCK_NOT_FOUND' | 'NOT_LOCK_HOLDER';
}

export interface CreateInstitutionalShareGrantInput {
  readonly grantId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly recipientKind: InstitutionalRecipientKind;
  readonly recipientName: string;
  readonly recipientReferenceCode?: string;
  readonly allowedPartitionIds: readonly string[];
  readonly issuedByUserId: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly redactFinancialValues: boolean;
  readonly redactPersonalEmails: boolean;
  readonly readOnly?: true;
}

export interface InstitutionalShareGrant {
  readonly protocolVersion: typeof INSTITUTIONAL_SHARE_PROTOCOL_VERSION;
  readonly grantId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly recipientKind: InstitutionalRecipientKind;
  readonly recipientName: string;
  readonly recipientReferenceCode?: string;
  readonly allowedPartitionIds: readonly string[];
  readonly readOnly: true;
  readonly issuedByUserId: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly redactFinancialValues: boolean;
  readonly redactPersonalEmails: boolean;
  readonly revoked: boolean;
  readonly revokedAtIso?: string;
  readonly revokedByUserId?: string;
  readonly revocationReason?: string;
}

export interface RevokeInstitutionalShareGrantOptions {
  readonly revokedAtIso: string;
  readonly revokedByUserId: string;
  readonly reason: string;
}

export interface ShareablePartitionMetadata {
  readonly partitionId: string;
  readonly name: string;
  readonly contactEmail?: string;
  readonly estimatedValuationBrl?: number;
  readonly estimatedLiabilityBrl?: number;
  readonly remediationBudgetBrl?: number;
  readonly notes?: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface FilteredPartitionMetadata {
  readonly partitionId: string;
  readonly name: string;
  readonly contactEmail?: string;
  readonly estimatedValuationBrl?: RedactedFinancialValue;
  readonly estimatedLiabilityBrl?: RedactedFinancialValue;
  readonly remediationBudgetBrl?: RedactedFinancialValue;
  readonly notes?: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface ShareableObservation extends AnalyticalObservation {
  readonly partitionId?: string;
  readonly analystEmail?: string;
  readonly labContactEmail?: string;
  readonly analysisCostBrl?: number;
  readonly notes?: string;
}

export interface FilteredObservation extends AnalyticalObservation {
  readonly partitionId?: string;
  readonly analystEmail?: string;
  readonly labContactEmail?: string;
  readonly analysisCostBrl?: RedactedFinancialValue;
  readonly notes?: string;
}

export interface ShareableAttachment {
  readonly id: string;
  readonly partitionId: string;
  readonly elementId?: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sha256: string;
  readonly uploadedByEmail?: string;
  readonly contractValueBrl?: number;
  readonly description?: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface FilteredAttachment {
  readonly id: string;
  readonly partitionId: string;
  readonly elementId?: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sha256: string;
  readonly uploadedByEmail?: string;
  readonly contractValueBrl?: RedactedFinancialValue;
  readonly description?: string;
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface ShareableLicenseCondition extends LicenseConditionItem {
  readonly partitionId?: string;
  readonly responsibleEmail?: string;
  readonly estimatedFineBrl?: number;
  readonly complianceCostBrl?: number;
}

export interface FilteredLicenseCondition extends LicenseConditionItem {
  readonly partitionId?: string;
  readonly responsibleEmail?: string;
  readonly estimatedFineBrl?: RedactedFinancialValue;
  readonly complianceCostBrl?: RedactedFinancialValue;
}

export interface ShareableContact {
  readonly name: string;
  readonly role: string;
  readonly email: string;
  readonly partitionId?: string;
}

export interface ShareableFinancialSummary {
  readonly partitionId?: string;
  readonly ecbtNetValueBrl?: number;
  readonly assetValuationBrl?: number;
  readonly estimatedRemediationBrl?: number;
  readonly uncertaintyBandBrl?: number;
  readonly fineExposureBrl?: number;
  readonly capexBrl?: number;
  readonly opexBrl?: number;
}

export interface FilteredFinancialSummary {
  readonly partitionId?: string;
  readonly ecbtNetValueBrl?: RedactedFinancialValue;
  readonly assetValuationBrl?: RedactedFinancialValue;
  readonly estimatedRemediationBrl?: RedactedFinancialValue;
  readonly uncertaintyBandBrl?: RedactedFinancialValue;
  readonly fineExposureBrl?: RedactedFinancialValue;
  readonly capexBrl?: RedactedFinancialValue;
  readonly opexBrl?: RedactedFinancialValue;
}

export interface ShareableProjectSnapshot {
  readonly organizationId: string;
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly updatedAtIso: string;
  readonly partitions?: readonly ShareablePartitionMetadata[];
  readonly elements: readonly TwinElement[];
  readonly observations: readonly ShareableObservation[];
  readonly attachments: readonly ShareableAttachment[];
  readonly conditions?: readonly ShareableLicenseCondition[];
  readonly contacts?: readonly ShareableContact[];
  readonly financialSummary?: ShareableFinancialSummary;
}

export interface FilteredShareSnapshot {
  readonly organizationId: string;
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly crsEpsg: number;
  readonly updatedAtIso: string;
  readonly sharedPartitionIds: readonly string[];
  readonly readOnly: true;
  readonly partitions: readonly FilteredPartitionMetadata[];
  readonly elements: readonly TwinElement[];
  readonly observations: readonly FilteredObservation[];
  readonly attachments: readonly FilteredAttachment[];
  readonly conditions: readonly FilteredLicenseCondition[];
  readonly contacts: readonly ShareableContact[];
  readonly financialSummary?: FilteredFinancialSummary;
}

export interface ShareRedactionReport {
  readonly financialValuesRedactedCount: number;
  readonly personalEmailsRedactedCount: number;
  readonly excludedPartitionCount: number;
  readonly excludedElementCount: number;
  readonly excludedObservationCount: number;
  readonly excludedAttachmentCount: number;
  readonly excludedConditionCount: number;
  readonly excludedContactCount: number;
}

export type InstitutionalShareRejectionCode =
  | 'SHARE_REVOKED'
  | 'SHARE_EXPIRED'
  | 'SHARE_NOT_YET_VALID'
  | 'WRITE_ACCESS_FORBIDDEN'
  | 'CROSS_TENANT_MISMATCH'
  | 'PROJECT_MISMATCH'
  | 'INVALID_GRANT'
  | 'INVALID_TIMESTAMP';

export type FilterSnapshotForShareGrantResult =
  | {
      readonly ok: true;
      readonly readOnly: true;
      readonly grantId: string;
      readonly recipientKind: InstitutionalRecipientKind;
      readonly allowedPartitionIds: readonly string[];
      readonly snapshot: FilteredShareSnapshot;
      readonly redactionReport: ShareRedactionReport;
    }
  | {
      readonly ok: false;
      readonly code: InstitutionalShareRejectionCode;
      readonly detail: string;
    };

const STRICT_ISO_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|([+-])(\d{2}):(\d{2}))$/;
const EMAIL_TEXT_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const CURRENCY_TEXT_PATTERN = /(?:\b(?:R\$|US\$)|\b(?:BRL|USD|EUR)(?=\s*\d))\s*\d[\d.,]*/gi;

const DIRECT_FINANCIAL_TOKENS = new Set<string>([
  'brl',
  'usd',
  'eur',
  'cost',
  'costs',
  'custo',
  'custos',
  'price',
  'preco',
  'valuation',
  'capex',
  'opex',
  'budget',
  'orcamento',
  'liability',
  'passivo',
  'fine',
  'multa',
  'revenue',
  'receita',
  'margin',
  'margem',
  'ebitda',
  'npv',
  'vpl',
  'invoice',
  'fatura',
  'monetary',
  'financial',
  'financeiro',
  'financeira',
  'compensation',
  'indenizacao',
  'tariff',
  'tarifa',
  'fee',
  'honorarios',
]);

const VALUE_MODIFIER_FINANCIAL_TOKENS = new Set<string>([
  'contract',
  'contrato',
  'asset',
  'ativo',
  'net',
  'liquido',
  'market',
  'mercado',
  'deal',
  'ecbt',
  'remediation',
  'remediacao',
  'estimated',
  'estimado',
]);

const RECIPIENT_KIND_SET = new Set<string>(INSTITUTIONAL_RECIPIENT_KINDS);

function compareLex(a: string, b: string): HlcComparison {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isValidHlcTimestamp(ts: unknown): ts is HlcTimestamp {
  if (typeof ts !== 'object' || ts === null) {
    return false;
  }
  const candidate = ts as Partial<HlcTimestamp>;
  return (
    isNonNegativeSafeInteger(candidate.physicalMs) &&
    isNonNegativeSafeInteger(candidate.logicalCounter) &&
    isNonEmptyString(candidate.clientId)
  );
}

function assertValidHlcTimestamp(ts: HlcTimestamp, label: string): void {
  if (!isValidHlcTimestamp(ts)) {
    throw new Error(
      `Invalid HlcTimestamp (${label}): physicalMs and logicalCounter must be non-negative integers and clientId must be a non-empty string.`,
    );
  }
}

function cloneHlcTimestamp(ts: HlcTimestamp): HlcTimestamp {
  return {
    physicalMs: ts.physicalMs,
    logicalCounter: ts.logicalCounter,
    clientId: ts.clientId,
  };
}

function isValidCollabFieldValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet<object>(),
): value is CollabFieldValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return true;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  if (typeof value !== 'object') {
    return false;
  }
  if (seen.has(value)) {
    return false;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!isValidCollabFieldValue(item, seen)) {
        return false;
      }
    }
    return true;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!isValidCollabFieldValue(record[key], seen)) {
      return false;
    }
  }
  return true;
}

function cloneCollabFieldValue(value: CollabFieldValue): CollabFieldValue {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneCollabFieldValue(item));
  }
  const record = value as Readonly<Record<string, CollabFieldValue>>;
  const keys = Object.keys(record).sort(compareLex);
  const cloned: Record<string, CollabFieldValue> = {};
  for (const key of keys) {
    const prop = record[key];
    if (prop !== undefined) {
      cloned[key] = cloneCollabFieldValue(prop);
    }
  }
  return cloned;
}

function canonicalSerializeValue(value: CollabFieldValue): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerializeValue(item)).join(',')}]`;
  }
  const record = value as Readonly<Record<string, CollabFieldValue>>;
  const keys = Object.keys(record).sort(compareLex);
  const segments: string[] = [];
  for (const key of keys) {
    const prop = record[key];
    if (prop !== undefined) {
      segments.push(`${JSON.stringify(key)}:${canonicalSerializeValue(prop)}`);
    }
  }
  return `{${segments.join(',')}}`;
}

function canonicalSerializeArbitrary(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalSerializeArbitrary(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort(compareLex);
    const segments: string[] = [];
    for (const key of keys) {
      const prop = record[key];
      if (prop !== undefined) {
        segments.push(`${JSON.stringify(key)}:${canonicalSerializeArbitrary(prop)}`);
      }
    }
    return `{${segments.join(',')}}`;
  }
  return JSON.stringify(String(value));
}

function cloneLwwRegisterEntry(entry: LwwRegisterEntry): LwwRegisterEntry {
  const deletedFlag = entry.deleted === true;
  return {
    fieldPath: entry.fieldPath,
    value: cloneCollabFieldValue(entry.value),
    timestamp: cloneHlcTimestamp(entry.timestamp),
    patchId: entry.patchId,
    authorUserId: entry.authorUserId,
    ...(deletedFlag ? { deleted: true } : {}),
  };
}

function toConflictCandidate(entry: LwwRegisterEntry): CollabConflictCandidate {
  return {
    patchId: entry.patchId,
    authorUserId: entry.authorUserId,
    timestamp: cloneHlcTimestamp(entry.timestamp),
    value: cloneCollabFieldValue(entry.value),
    deleted: entry.deleted === true,
  };
}

function formatHlcKey(ts: HlcTimestamp): string {
  return `${ts.physicalMs}:${ts.logicalCounter}:${ts.clientId}`;
}

function buildConflictId(
  fieldPath: string,
  winner: CollabConflictCandidate,
  loser: CollabConflictCandidate,
): string {
  return [
    fieldPath,
    formatHlcKey(winner.timestamp),
    winner.patchId,
    formatHlcKey(loser.timestamp),
    loser.patchId,
  ].join('|');
}

function compareLwwEntries(
  incoming: LwwRegisterEntry,
  existing: LwwRegisterEntry,
): { readonly order: HlcComparison; readonly axis: ConflictResolutionAxis } {
  if (incoming.timestamp.physicalMs !== existing.timestamp.physicalMs) {
    return {
      order: incoming.timestamp.physicalMs < existing.timestamp.physicalMs ? -1 : 1,
      axis: 'physical_ms',
    };
  }
  if (incoming.timestamp.logicalCounter !== existing.timestamp.logicalCounter) {
    return {
      order: incoming.timestamp.logicalCounter < existing.timestamp.logicalCounter ? -1 : 1,
      axis: 'logical_counter',
    };
  }
  const clientOrder = compareLex(incoming.timestamp.clientId, existing.timestamp.clientId);
  if (clientOrder !== 0) {
    return { order: clientOrder, axis: 'client_id' };
  }
  const patchOrder = compareLex(incoming.patchId, existing.patchId);
  if (patchOrder !== 0) {
    return { order: patchOrder, axis: 'patch_id_tiebreak' };
  }
  const incomingValueStr = canonicalSerializeValue(incoming.value);
  const existingValueStr = canonicalSerializeValue(existing.value);
  const valueOrder = compareLex(incomingValueStr, existingValueStr);
  if (valueOrder !== 0) {
    return { order: valueOrder, axis: 'value_tiebreak' };
  }
  const incomingDeleted = incoming.deleted === true ? 1 : 0;
  const existingDeleted = existing.deleted === true ? 1 : 0;
  if (incomingDeleted !== existingDeleted) {
    return { order: incomingDeleted < existingDeleted ? -1 : 1, axis: 'value_tiebreak' };
  }
  const authorOrder = compareLex(incoming.authorUserId, existing.authorUserId);
  return { order: authorOrder, axis: 'value_tiebreak' };
}

function daysInCalendarMonth(year: number, month: number): number {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const lengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[month - 1] ?? 0;
}

function parseStrictIsoTimestampMs(iso: string): number | null {
  if (typeof iso !== 'string') {
    return null;
  }
  const match = STRICT_ISO_REGEX.exec(iso);
  if (match === null) {
    return null;
  }
  const yearStr = match[1];
  const monthStr = match[2];
  const dayStr = match[3];
  const hourStr = match[4];
  const minuteStr = match[5];
  const secondStr = match[6];
  const fracStr = match[7];
  const tzStr = match[8];
  if (
    yearStr === undefined ||
    monthStr === undefined ||
    dayStr === undefined ||
    hourStr === undefined ||
    minuteStr === undefined ||
    secondStr === undefined ||
    tzStr === undefined
  ) {
    return null;
  }
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = Number(secondStr);

  if (month < 1 || month > 12) {
    return null;
  }
  const maxDay = daysInCalendarMonth(year, month);
  if (day < 1 || day > maxDay) {
    return null;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  const ms = fracStr === undefined ? 0 : Number(fracStr.slice(0, 3).padEnd(3, '0'));
  let offsetMs = 0;
  if (tzStr !== 'Z') {
    const signStr = match[9];
    const tzHourStr = match[10];
    const tzMinStr = match[11];
    if (signStr === undefined || tzHourStr === undefined || tzMinStr === undefined) {
      return null;
    }
    const tzHour = Number(tzHourStr);
    const tzMin = Number(tzMinStr);
    if (tzHour > 23 || tzMin > 59) {
      return null;
    }
    const sign = signStr === '+' ? 1 : -1;
    offsetMs = sign * (tzHour * 60 + tzMin) * 60_000;
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second, ms) - offsetMs;
  return Number.isFinite(utcMs) ? utcMs : null;
}

function tokenizeAttributeKey(key: string): readonly string[] {
  const splitCamel = key.replace(/([a-z0-9])([A-Z])/g, '$1_$2');
  return splitCamel
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

function isFinancialAttributeKey(key: string): boolean {
  const tokens = tokenizeAttributeKey(key);
  let hasValueToken = false;
  let hasValueModifier = false;
  for (const token of tokens) {
    if (DIRECT_FINANCIAL_TOKENS.has(token)) {
      return true;
    }
    if (token === 'value' || token === 'valor') {
      hasValueToken = true;
    }
    if (VALUE_MODIFIER_FINANCIAL_TOKENS.has(token)) {
      hasValueModifier = true;
    }
  }
  return hasValueToken && hasValueModifier;
}

function isEmailAttributeKey(key: string): boolean {
  const tokens = tokenizeAttributeKey(key);
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === 'email' || token === 'emails') {
      return true;
    }
    if (token === 'e' && tokens[i + 1] === 'mail') {
      return true;
    }
  }
  return key.toLowerCase().endsWith('mail');
}

interface MutableRedactionCounters {
  financialValuesRedactedCount: number;
  personalEmailsRedactedCount: number;
  excludedPartitionCount: number;
  excludedElementCount: number;
  excludedObservationCount: number;
  excludedAttachmentCount: number;
  excludedConditionCount: number;
  excludedContactCount: number;
}

function redactFreeText(
  text: string,
  redactFinancial: boolean,
  redactEmails: boolean,
  counters: MutableRedactionCounters,
): string {
  let output = text;
  if (redactEmails) {
    output = output.replace(EMAIL_TEXT_PATTERN, () => {
      counters.personalEmailsRedactedCount += 1;
      return REDACTED_EMAIL_MARKER;
    });
  }
  if (redactFinancial) {
    output = output.replace(CURRENCY_TEXT_PATTERN, () => {
      counters.financialValuesRedactedCount += 1;
      return REDACTED_FINANCIAL_MARKER;
    });
  }
  return output;
}

function redactAttributesRecord(
  attributes: Readonly<Record<string, string | number | boolean>>,
  redactFinancial: boolean,
  redactEmails: boolean,
  counters: MutableRedactionCounters,
): Readonly<Record<string, string | number | boolean>> {
  const keys = Object.keys(attributes).sort(compareLex);
  const next: Record<string, string | number | boolean> = {};
  for (const key of keys) {
    const val = attributes[key];
    if (val === undefined) {
      continue;
    }
    if (redactFinancial && isFinancialAttributeKey(key)) {
      next[key] = REDACTED_FINANCIAL_MARKER;
      counters.financialValuesRedactedCount += 1;
      continue;
    }
    if (redactEmails && isEmailAttributeKey(key)) {
      next[key] = REDACTED_EMAIL_MARKER;
      counters.personalEmailsRedactedCount += 1;
      continue;
    }
    if (typeof val === 'string') {
      next[key] = redactFreeText(val, redactFinancial, redactEmails, counters);
    } else {
      next[key] = val;
    }
  }
  return next;
}

function redactEmailField(
  value: string,
  redactEmails: boolean,
  counters: MutableRedactionCounters,
): string {
  if (!redactEmails) {
    return value;
  }
  counters.personalEmailsRedactedCount += 1;
  return REDACTED_EMAIL_MARKER;
}

function redactMonetaryNumber(
  value: number,
  redactFinancial: boolean,
  counters: MutableRedactionCounters,
): RedactedFinancialValue {
  if (!redactFinancial) {
    return value;
  }
  counters.financialValuesRedactedCount += 1;
  return REDACTED_FINANCIAL_MARKER;
}

async function sha256HexWebCrypto(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new Error('Web Crypto API (globalThis.crypto.subtle) is required for SHA-256 hashing.');
  }
  const bytes = new TextEncoder().encode(text);
  const digestBuffer = await subtle.digest('SHA-256', bytes);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (const byte of digestBytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
}

// ============================================================================
// 1. Hybrid Logical Clock (HLC) & LWW Register Map Merge (SEC)
// ============================================================================

export function compareHlcTimestamps(a: HlcTimestamp, b: HlcTimestamp): HlcComparison {
  assertValidHlcTimestamp(a, 'a');
  assertValidHlcTimestamp(b, 'b');

  if (a.physicalMs !== b.physicalMs) {
    return a.physicalMs < b.physicalMs ? -1 : 1;
  }
  if (a.logicalCounter !== b.logicalCounter) {
    return a.logicalCounter < b.logicalCounter ? -1 : 1;
  }
  return compareLex(a.clientId, b.clientId);
}

export function tickHlcClock(
  current: HlcTimestamp,
  nowPhysicalMs: number,
  clientId?: string,
): HlcTimestamp {
  assertValidHlcTimestamp(current, 'current');
  if (!isNonNegativeSafeInteger(nowPhysicalMs)) {
    throw new Error('nowPhysicalMs must be a non-negative integer.');
  }
  const resolvedClientId = clientId ?? current.clientId;
  if (!isNonEmptyString(resolvedClientId)) {
    throw new Error('clientId must be a non-empty string.');
  }
  if (nowPhysicalMs > current.physicalMs) {
    return {
      physicalMs: nowPhysicalMs,
      logicalCounter: 0,
      clientId: resolvedClientId,
    };
  }
  return {
    physicalMs: current.physicalMs,
    logicalCounter: current.logicalCounter + 1,
    clientId: resolvedClientId,
  };
}

export function receiveHlcClock(
  local: HlcTimestamp,
  remote: HlcTimestamp,
  nowPhysicalMs: number,
): HlcTimestamp {
  assertValidHlcTimestamp(local, 'local');
  assertValidHlcTimestamp(remote, 'remote');
  if (!isNonNegativeSafeInteger(nowPhysicalMs)) {
    throw new Error('nowPhysicalMs must be a non-negative integer.');
  }

  const nextPhysical = Math.max(local.physicalMs, remote.physicalMs, nowPhysicalMs);
  let nextCounter = 0;

  if (nextPhysical === local.physicalMs && nextPhysical === remote.physicalMs) {
    nextCounter = Math.max(local.logicalCounter, remote.logicalCounter) + 1;
  } else if (nextPhysical === local.physicalMs) {
    nextCounter = local.logicalCounter + 1;
  } else if (nextPhysical === remote.physicalMs) {
    nextCounter = remote.logicalCounter + 1;
  }

  return {
    physicalMs: nextPhysical,
    logicalCounter: nextCounter,
    clientId: local.clientId,
  };
}

export function createCollabDocumentState(input: {
  readonly organizationId: string;
  readonly projectId: string;
}): CollabDocumentState {
  if (!isNonEmptyString(input.organizationId)) {
    throw new Error('organizationId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.projectId)) {
    throw new Error('projectId must be a non-empty string.');
  }
  return {
    protocolVersion: COLLAB_SYNC_PROTOCOL_VERSION,
    organizationId: input.organizationId.trim(),
    projectId: input.projectId.trim(),
    registers: {},
    appliedPatchIds: [],
    conflictHistory: [],
    latestHlc: null,
  };
}

export function mergeLwwRegisterMap(
  base: LwwRegisterMap,
  incoming: LwwRegisterMap,
): MergeLwwRegisterMapResult {
  const allKeysSet = new Set<string>([...Object.keys(base), ...Object.keys(incoming)]);
  const sortedKeys = Array.from(allKeysSet).sort(compareLex);

  const merged: Record<string, LwwRegisterEntry> = {};
  const conflicts: CollabConflictRecord[] = [];
  let appliedFieldCount = 0;

  for (const key of sortedKeys) {
    const baseEntry = base[key];
    const incomingEntry = incoming[key];

    if (baseEntry !== undefined) {
      assertValidHlcTimestamp(baseEntry.timestamp, `base[${key}].timestamp`);
      if (baseEntry.fieldPath !== key) {
        throw new Error(`Register key mismatch in base map for key "${key}".`);
      }
    }
    if (incomingEntry !== undefined) {
      assertValidHlcTimestamp(incomingEntry.timestamp, `incoming[${key}].timestamp`);
      if (incomingEntry.fieldPath !== key) {
        throw new Error(`Register key mismatch in incoming map for key "${key}".`);
      }
    }

    if (baseEntry === undefined && incomingEntry !== undefined) {
      merged[key] = cloneLwwRegisterEntry(incomingEntry);
      appliedFieldCount += 1;
      continue;
    }

    if (baseEntry !== undefined && incomingEntry === undefined) {
      merged[key] = cloneLwwRegisterEntry(baseEntry);
      continue;
    }

    if (baseEntry !== undefined && incomingEntry !== undefined) {
      const comparison = compareLwwEntries(incomingEntry, baseEntry);
      if (comparison.order === 0) {
        merged[key] = cloneLwwRegisterEntry(baseEntry);
        continue;
      }

      if (comparison.order > 0) {
        merged[key] = cloneLwwRegisterEntry(incomingEntry);
        appliedFieldCount += 1;
        const winner = toConflictCandidate(incomingEntry);
        const loser = toConflictCandidate(baseEntry);
        conflicts.push({
          conflictId: buildConflictId(key, winner, loser),
          fieldPath: key,
          resolutionAxis: comparison.axis,
          winner,
          loser,
        });
      } else {
        merged[key] = cloneLwwRegisterEntry(baseEntry);
        const winner = toConflictCandidate(baseEntry);
        const loser = toConflictCandidate(incomingEntry);
        conflicts.push({
          conflictId: buildConflictId(key, winner, loser),
          fieldPath: key,
          resolutionAxis: comparison.axis,
          winner,
          loser,
        });
      }
    }
  }

  return {
    registers: merged,
    conflicts,
    appliedFieldCount,
  };
}

export function applyCollabPatch(
  state: CollabDocumentState,
  patch: CollabPatch,
): ApplyCollabPatchResult {
  if (
    !isNonEmptyString(patch.patchId) ||
    !isNonEmptyString(patch.organizationId) ||
    !isNonEmptyString(patch.projectId) ||
    !isNonEmptyString(patch.authorUserId) ||
    !isValidHlcTimestamp(patch.timestamp) ||
    !Array.isArray(patch.operations)
  ) {
    return {
      state,
      applied: false,
      appliedFieldCount: 0,
      conflicts: [],
      ignoredReason: 'INVALID_PATCH',
      detail: 'Patch metadata, timestamp, or operations list is malformed.',
    };
  }

  const normalizedOrgId = patch.organizationId.trim();
  if (normalizedOrgId !== state.organizationId) {
    return {
      state,
      applied: false,
      appliedFieldCount: 0,
      conflicts: [],
      ignoredReason: 'CROSS_TENANT_MISMATCH',
      detail: `Rejected cross-tenant patch "${patch.patchId}" for organization "${normalizedOrgId}" against document organization "${state.organizationId}".`,
    };
  }

  const normalizedProjectId = patch.projectId.trim();
  if (normalizedProjectId !== state.projectId) {
    return {
      state,
      applied: false,
      appliedFieldCount: 0,
      conflicts: [],
      ignoredReason: 'PROJECT_MISMATCH',
      detail: `Rejected patch "${patch.patchId}" for project "${normalizedProjectId}" against document project "${state.projectId}".`,
    };
  }

  const normalizedPatchId = patch.patchId.trim();
  if (state.appliedPatchIds.includes(normalizedPatchId)) {
    return {
      state,
      applied: false,
      appliedFieldCount: 0,
      conflicts: [],
      ignoredReason: 'DUPLICATE_PATCH',
      detail: `Patch "${normalizedPatchId}" was already applied; ignored idempotently.`,
    };
  }

  let incomingMap: LwwRegisterMap = {};
  const intraPatchConflicts: CollabConflictRecord[] = [];
  let maxObservedHlc: HlcTimestamp =
    state.latestHlc === null || compareHlcTimestamps(patch.timestamp, state.latestHlc) > 0
      ? cloneHlcTimestamp(patch.timestamp)
      : cloneHlcTimestamp(state.latestHlc);

  for (const op of patch.operations) {
    if (!isNonEmptyString(op.fieldPath)) {
      return {
        state,
        applied: false,
        appliedFieldCount: 0,
        conflicts: [],
        ignoredReason: 'INVALID_PATCH',
        detail: 'Patch operation fieldPath must be a non-empty string.',
      };
    }
    const opTimestamp = op.timestamp ?? patch.timestamp;
    if (!isValidHlcTimestamp(opTimestamp)) {
      return {
        state,
        applied: false,
        appliedFieldCount: 0,
        conflicts: [],
        ignoredReason: 'INVALID_PATCH',
        detail: `Invalid HLC timestamp on operation "${op.fieldPath}".`,
      };
    }
    if (!isValidCollabFieldValue(op.value)) {
      return {
        state,
        applied: false,
        appliedFieldCount: 0,
        conflicts: [],
        ignoredReason: 'INVALID_PATCH',
        detail: `Invalid value on operation "${op.fieldPath}" (non-finite numbers or cyclic objects are forbidden).`,
      };
    }

    if (compareHlcTimestamps(opTimestamp, maxObservedHlc) > 0) {
      maxObservedHlc = cloneHlcTimestamp(opTimestamp);
    }

    const fieldKey = op.fieldPath.trim();
    const entry: LwwRegisterEntry = {
      fieldPath: fieldKey,
      value: cloneCollabFieldValue(op.value),
      timestamp: cloneHlcTimestamp(opTimestamp),
      patchId: normalizedPatchId,
      authorUserId: patch.authorUserId.trim(),
      ...(op.deleted === true ? { deleted: true } : {}),
    };

    const singleMap: LwwRegisterMap = { [fieldKey]: entry };
    const stepMerge = mergeLwwRegisterMap(incomingMap, singleMap);
    incomingMap = stepMerge.registers;
    for (const conflict of stepMerge.conflicts) {
      intraPatchConflicts.push(conflict);
    }
  }

  const mergeResult = mergeLwwRegisterMap(state.registers, incomingMap);
  const discoveredConflicts = [...intraPatchConflicts, ...mergeResult.conflicts].sort((a, b) =>
    compareLex(a.conflictId, b.conflictId),
  );

  const conflictMap = new Map<string, CollabConflictRecord>();
  for (const existingConflict of state.conflictHistory) {
    conflictMap.set(existingConflict.conflictId, existingConflict);
  }
  for (const conflict of discoveredConflicts) {
    conflictMap.set(conflict.conflictId, conflict);
  }
  const nextConflictHistory = Array.from(conflictMap.values()).sort((a, b) =>
    compareLex(a.conflictId, b.conflictId),
  );

  const nextAppliedPatchIds = [...state.appliedPatchIds, normalizedPatchId].sort(compareLex);

  const nextState: CollabDocumentState = {
    protocolVersion: state.protocolVersion,
    organizationId: state.organizationId,
    projectId: state.projectId,
    registers: mergeResult.registers,
    appliedPatchIds: nextAppliedPatchIds,
    conflictHistory: nextConflictHistory,
    latestHlc: maxObservedHlc,
  };

  return {
    state: nextState,
    applied: true,
    appliedFieldCount: mergeResult.appliedFieldCount,
    conflicts: discoveredConflicts,
  };
}

export function applyCollabPatchBatch(
  initialState: CollabDocumentState,
  patches: readonly CollabPatch[],
): ApplyCollabPatchBatchResult {
  let current = initialState;
  let appliedPatchCount = 0;
  let appliedFieldCount = 0;
  const conflicts: CollabConflictRecord[] = [];
  const rejectedPatchIds: string[] = [];

  for (const patch of patches) {
    const result = applyCollabPatch(current, patch);
    current = result.state;
    if (result.applied) {
      appliedPatchCount += 1;
      appliedFieldCount += result.appliedFieldCount;
      for (const conflict of result.conflicts) {
        conflicts.push(conflict);
      }
    } else {
      rejectedPatchIds.push(patch.patchId);
    }
  }

  return {
    state: current,
    appliedPatchCount,
    appliedFieldCount,
    conflicts,
    rejectedPatchIds,
  };
}

export function extractMaterializedFields(
  state: CollabDocumentState,
): Readonly<Record<string, CollabFieldValue>> {
  const keys = Object.keys(state.registers).sort(compareLex);
  const result: Record<string, CollabFieldValue> = {};
  for (const key of keys) {
    const entry = state.registers[key];
    if (entry !== undefined && entry.deleted !== true) {
      result[key] = cloneCollabFieldValue(entry.value);
    }
  }
  return result;
}

export async function computeCollabStateDigestSha256(
  state: CollabDocumentState,
): Promise<string> {
  const canonicalPayload = canonicalSerializeArbitrary({
    protocolVersion: state.protocolVersion,
    organizationId: state.organizationId,
    projectId: state.projectId,
    registers: state.registers,
    appliedPatchIds: state.appliedPatchIds,
    latestHlc: state.latestHlc,
  });
  return sha256HexWebCrypto(canonicalPayload);
}

// ============================================================================
// 2. Team Presence & Optional Collaborative Locks
// ============================================================================

export function createCollabPresenceState(input: {
  readonly organizationId: string;
  readonly projectId: string;
}): CollabPresenceState {
  if (!isNonEmptyString(input.organizationId)) {
    throw new Error('organizationId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.projectId)) {
    throw new Error('projectId must be a non-empty string.');
  }
  return {
    organizationId: input.organizationId.trim(),
    projectId: input.projectId.trim(),
    peers: {},
    locks: {},
  };
}

export function updatePeerPresence(
  presenceState: CollabPresenceState,
  heartbeat: CollabPeerPresenceInput,
): UpdatePeerPresenceResult {
  if (
    !isNonEmptyString(heartbeat.clientId) ||
    !isNonEmptyString(heartbeat.userId) ||
    !isNonEmptyString(heartbeat.displayName) ||
    !isNonEmptyString(heartbeat.activeTab) ||
    !isNonNegativeSafeInteger(heartbeat.lastSeenMs) ||
    (heartbeat.selectedElementId !== null && !isNonEmptyString(heartbeat.selectedElementId))
  ) {
    return {
      state: presenceState,
      updated: false,
      ignoredReason: 'INVALID_PRESENCE',
      detail: 'Peer presence heartbeat has invalid fields.',
    };
  }

  if (
    heartbeat.organizationId !== undefined &&
    heartbeat.organizationId.trim() !== presenceState.organizationId
  ) {
    return {
      state: presenceState,
      updated: false,
      ignoredReason: 'CROSS_TENANT_MISMATCH',
      detail: `Rejected peer presence from organization "${heartbeat.organizationId}" on "${presenceState.organizationId}".`,
    };
  }

  if (
    heartbeat.projectId !== undefined &&
    heartbeat.projectId.trim() !== presenceState.projectId
  ) {
    return {
      state: presenceState,
      updated: false,
      ignoredReason: 'PROJECT_MISMATCH',
      detail: `Rejected peer presence for project "${heartbeat.projectId}" on "${presenceState.projectId}".`,
    };
  }

  const clientId = heartbeat.clientId.trim();
  const existingPeer = presenceState.peers[clientId];
  if (existingPeer !== undefined && heartbeat.lastSeenMs < existingPeer.lastSeenMs) {
    return {
      state: presenceState,
      updated: false,
      ignoredReason: 'STALE_HEARTBEAT',
      detail: `Ignored out-of-order heartbeat (${heartbeat.lastSeenMs} < ${existingPeer.lastSeenMs}) for peer "${clientId}".`,
    };
  }

  const updatedPeer: CollabPeerPresence = {
    clientId,
    userId: heartbeat.userId.trim(),
    displayName: heartbeat.displayName.trim(),
    activeTab: heartbeat.activeTab.trim(),
    selectedElementId:
      heartbeat.selectedElementId === null ? null : heartbeat.selectedElementId.trim(),
    lastSeenMs: heartbeat.lastSeenMs,
    ...(heartbeat.cursorRegion !== undefined && isNonEmptyString(heartbeat.cursorRegion)
      ? { cursorRegion: heartbeat.cursorRegion.trim() }
      : {}),
  };

  const nextPeers: Record<string, CollabPeerPresence> = {};
  const peerKeys = Array.from(new Set([...Object.keys(presenceState.peers), clientId])).sort(
    compareLex,
  );
  for (const key of peerKeys) {
    if (key === clientId) {
      nextPeers[key] = updatedPeer;
    } else {
      const peer = presenceState.peers[key];
      if (peer !== undefined) {
        nextPeers[key] = peer;
      }
    }
  }

  return {
    state: {
      organizationId: presenceState.organizationId,
      projectId: presenceState.projectId,
      peers: nextPeers,
      locks: presenceState.locks,
    },
    updated: true,
  };
}

export function pruneStalePeers(
  presenceState: CollabPresenceState,
  nowMs: number,
  ttlMs: number,
): PruneStalePeersResult {
  if (!isNonNegativeSafeInteger(nowMs)) {
    throw new Error('nowMs must be a non-negative integer.');
  }
  if (!isNonNegativeSafeInteger(ttlMs)) {
    throw new Error('ttlMs must be a non-negative integer.');
  }

  const nextPeers: Record<string, CollabPeerPresence> = {};
  const activePeers: CollabPeerPresence[] = [];
  const prunedClientIds: string[] = [];
  const prunedSet = new Set<string>();

  const peerKeys = Object.keys(presenceState.peers).sort(compareLex);
  for (const key of peerKeys) {
    const peer = presenceState.peers[key];
    if (peer === undefined) {
      continue;
    }
    const idleMs = nowMs - peer.lastSeenMs;
    if (idleMs > ttlMs) {
      prunedClientIds.push(peer.clientId);
      prunedSet.add(peer.clientId);
    } else {
      nextPeers[key] = peer;
      activePeers.push(peer);
    }
  }

  const nextLocks: Record<string, CollabElementLock> = {};
  const releasedLockElementIds: string[] = [];
  const lockKeys = Object.keys(presenceState.locks).sort(compareLex);
  for (const elementId of lockKeys) {
    const lock = presenceState.locks[elementId];
    if (lock === undefined) {
      continue;
    }
    if (prunedSet.has(lock.holderClientId) || lock.expiresAtMs <= nowMs) {
      releasedLockElementIds.push(elementId);
    } else {
      nextLocks[elementId] = lock;
    }
  }

  return {
    state: {
      organizationId: presenceState.organizationId,
      projectId: presenceState.projectId,
      peers: nextPeers,
      locks: nextLocks,
    },
    activePeers,
    prunedClientIds,
    releasedLockElementIds,
  };
}

export function acquireElementLock(
  presenceState: CollabPresenceState,
  input: AcquireElementLockInput,
): AcquireElementLockResult {
  if (
    !isNonEmptyString(input.elementId) ||
    !isNonEmptyString(input.clientId) ||
    !isNonEmptyString(input.userId) ||
    !isNonEmptyString(input.displayName) ||
    !isNonNegativeSafeInteger(input.nowMs) ||
    !isNonNegativeSafeInteger(input.lockTtlMs) ||
    input.lockTtlMs <= 0
  ) {
    return {
      acquired: false,
      reason: 'INVALID_LOCK_REQUEST',
      state: presenceState,
      detail: 'Lock request parameters must be non-empty strings with positive lockTtlMs.',
    };
  }

  const elementId = input.elementId.trim();
  const clientId = input.clientId.trim();
  const existing = presenceState.locks[elementId];

  if (
    existing !== undefined &&
    existing.expiresAtMs > input.nowMs &&
    existing.holderClientId !== clientId
  ) {
    return {
      acquired: false,
      reason: 'LOCKED_BY_OTHER_PEER',
      state: presenceState,
      currentLock: existing,
      detail: `Element "${elementId}" is currently locked by peer "${existing.holderClientId}" until ${existing.expiresAtMs}.`,
    };
  }

  const isExistingActiveBySamePeer =
    existing !== undefined &&
    existing.expiresAtMs > input.nowMs &&
    existing.holderClientId === clientId;

  const acquiredAtMs =
    isExistingActiveBySamePeer && existing !== undefined ? existing.acquiredAtMs : input.nowMs;

  const lock: CollabElementLock = {
    elementId,
    holderClientId: clientId,
    holderUserId: input.userId.trim(),
    holderDisplayName: input.displayName.trim(),
    acquiredAtMs,
    expiresAtMs: input.nowMs + input.lockTtlMs,
  };

  const nextLocks: Record<string, CollabElementLock> = {};
  const lockKeys = Array.from(new Set([...Object.keys(presenceState.locks), elementId])).sort(
    compareLex,
  );
  for (const key of lockKeys) {
    if (key === elementId) {
      nextLocks[key] = lock;
    } else {
      const otherLock = presenceState.locks[key];
      if (otherLock !== undefined) {
        nextLocks[key] = otherLock;
      }
    }
  }

  return {
    acquired: true,
    renewed: isExistingActiveBySamePeer,
    state: {
      organizationId: presenceState.organizationId,
      projectId: presenceState.projectId,
      peers: presenceState.peers,
      locks: nextLocks,
    },
    lock,
  };
}

export function releaseElementLock(
  presenceState: CollabPresenceState,
  input: ReleaseElementLockInput,
): ReleaseElementLockResult {
  const elementId = input.elementId.trim();
  const clientId = input.clientId.trim();
  const existing = presenceState.locks[elementId];

  if (existing === undefined) {
    return {
      released: false,
      state: presenceState,
      reason: 'LOCK_NOT_FOUND',
    };
  }

  if (existing.holderClientId !== clientId && input.force !== true) {
    return {
      released: false,
      state: presenceState,
      reason: 'NOT_LOCK_HOLDER',
    };
  }

  const nextLocks: Record<string, CollabElementLock> = {};
  for (const key of Object.keys(presenceState.locks).sort(compareLex)) {
    if (key === elementId) {
      continue;
    }
    const otherLock = presenceState.locks[key];
    if (otherLock !== undefined) {
      nextLocks[key] = otherLock;
    }
  }

  return {
    released: true,
    state: {
      organizationId: presenceState.organizationId,
      projectId: presenceState.projectId,
      peers: presenceState.peers,
      locks: nextLocks,
    },
  };
}

// ============================================================================
// 3. Selective Institutional Partition Sharing & Redaction
// ============================================================================

export function createInstitutionalShareGrant(
  input: CreateInstitutionalShareGrantInput,
): InstitutionalShareGrant {
  if (!isNonEmptyString(input.grantId)) {
    throw new Error('grantId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.organizationId)) {
    throw new Error('organizationId must be a non-empty string.');
  }
  if (!isNonEmptyString(input.projectId)) {
    throw new Error('projectId must be a non-empty string.');
  }
  if (!RECIPIENT_KIND_SET.has(input.recipientKind)) {
    throw new Error(
      `Unsupported recipientKind "${String(input.recipientKind)}". Must be one of: ${INSTITUTIONAL_RECIPIENT_KINDS.join(', ')}.`,
    );
  }
  if (!isNonEmptyString(input.recipientName)) {
    throw new Error('recipientName must be a non-empty string.');
  }
  if (!isNonEmptyString(input.issuedByUserId)) {
    throw new Error('issuedByUserId must be a non-empty string.');
  }
  if (input.readOnly !== undefined && (input.readOnly as boolean) !== true) {
    throw new Error(
      'WRITE_ACCESS_FORBIDDEN: Institutional share grants must strictly enforce readOnly: true.',
    );
  }
  if (!Array.isArray(input.allowedPartitionIds) || input.allowedPartitionIds.length === 0) {
    throw new Error('allowedPartitionIds must contain at least one explicit partition ID.');
  }

  const normalizedPartitionSet = new Set<string>();
  for (const rawPartitionId of input.allowedPartitionIds) {
    if (!isNonEmptyString(rawPartitionId)) {
      throw new Error('Every partition ID in allowedPartitionIds must be a non-empty string.');
    }
    const trimmed = rawPartitionId.trim();
    if (trimmed === '*') {
      throw new Error(
        'Wildcard "*" is forbidden in allowedPartitionIds; list explicit partition IDs only.',
      );
    }
    normalizedPartitionSet.add(trimmed);
  }

  const issuedAtMs = parseStrictIsoTimestampMs(input.issuedAtIso);
  if (issuedAtMs === null) {
    throw new Error(`Invalid ISO-8601 issuedAtIso: "${input.issuedAtIso}".`);
  }
  const expiresAtMs = parseStrictIsoTimestampMs(input.expiresAtIso);
  if (expiresAtMs === null) {
    throw new Error(`Invalid ISO-8601 expiresAtIso: "${input.expiresAtIso}".`);
  }
  if (expiresAtMs <= issuedAtMs) {
    throw new Error('expiresAtIso must be strictly later than issuedAtIso.');
  }

  return {
    protocolVersion: INSTITUTIONAL_SHARE_PROTOCOL_VERSION,
    grantId: input.grantId.trim(),
    organizationId: input.organizationId.trim(),
    projectId: input.projectId.trim(),
    recipientKind: input.recipientKind,
    recipientName: input.recipientName.trim(),
    ...(input.recipientReferenceCode !== undefined && isNonEmptyString(input.recipientReferenceCode)
      ? { recipientReferenceCode: input.recipientReferenceCode.trim() }
      : {}),
    allowedPartitionIds: Array.from(normalizedPartitionSet).sort(compareLex),
    readOnly: true,
    issuedByUserId: input.issuedByUserId.trim(),
    issuedAtIso: input.issuedAtIso,
    expiresAtIso: input.expiresAtIso,
    redactFinancialValues: Boolean(input.redactFinancialValues),
    redactPersonalEmails: Boolean(input.redactPersonalEmails),
    revoked: false,
  };
}

export function revokeInstitutionalShareGrant(
  grant: InstitutionalShareGrant,
  options: RevokeInstitutionalShareGrantOptions,
): InstitutionalShareGrant {
  if (parseStrictIsoTimestampMs(options.revokedAtIso) === null) {
    throw new Error(`Invalid ISO-8601 revokedAtIso: "${options.revokedAtIso}".`);
  }
  if (!isNonEmptyString(options.revokedByUserId)) {
    throw new Error('revokedByUserId must be a non-empty string.');
  }
  if (!isNonEmptyString(options.reason)) {
    throw new Error('reason must be a non-empty string.');
  }

  if (grant.revoked) {
    return {
      ...grant,
      allowedPartitionIds: [...grant.allowedPartitionIds],
    };
  }

  return {
    ...grant,
    allowedPartitionIds: [...grant.allowedPartitionIds],
    revoked: true,
    revokedAtIso: options.revokedAtIso,
    revokedByUserId: options.revokedByUserId.trim(),
    revocationReason: options.reason.trim(),
  };
}

export function filterSnapshotForShareGrant(
  grant: InstitutionalShareGrant,
  snapshot: ShareableProjectSnapshot,
  nowIso: string,
): FilterSnapshotForShareGrantResult {
  const nowMs = parseStrictIsoTimestampMs(nowIso);
  if (nowMs === null) {
    return {
      ok: false,
      code: 'INVALID_TIMESTAMP',
      detail: `Invalid ISO-8601 evaluation timestamp "${nowIso}".`,
    };
  }

  if ((grant.readOnly as boolean) !== true) {
    return {
      ok: false,
      code: 'WRITE_ACCESS_FORBIDDEN',
      detail: 'Institutional share grants must enforce readOnly: true.',
    };
  }

  if (grant.revoked) {
    return {
      ok: false,
      code: 'SHARE_REVOKED',
      detail: `Share grant "${grant.grantId}" was revoked${grant.revocationReason !== undefined ? ` (${grant.revocationReason})` : ''}.`,
    };
  }

  const issuedAtMs = parseStrictIsoTimestampMs(grant.issuedAtIso);
  const expiresAtMs = parseStrictIsoTimestampMs(grant.expiresAtIso);
  if (
    issuedAtMs === null ||
    expiresAtMs === null ||
    !Array.isArray(grant.allowedPartitionIds) ||
    grant.allowedPartitionIds.length === 0 ||
    grant.allowedPartitionIds.some((id) => !isNonEmptyString(id) || id.trim() === '*')
  ) {
    return {
      ok: false,
      code: 'INVALID_GRANT',
      detail: `Share grant "${grant.grantId}" contains invalid timestamps or partition scopes.`,
    };
  }

  if (nowMs >= expiresAtMs) {
    return {
      ok: false,
      code: 'SHARE_EXPIRED',
      detail: `Share grant "${grant.grantId}" expired at ${grant.expiresAtIso} (evaluated at ${nowIso}).`,
    };
  }

  if (nowMs < issuedAtMs) {
    return {
      ok: false,
      code: 'SHARE_NOT_YET_VALID',
      detail: `Share grant "${grant.grantId}" is not valid before ${grant.issuedAtIso}.`,
    };
  }

  if (grant.organizationId !== snapshot.organizationId) {
    return {
      ok: false,
      code: 'CROSS_TENANT_MISMATCH',
      detail: `Grant organization "${grant.organizationId}" does not match snapshot organization "${snapshot.organizationId}".`,
    };
  }

  if (grant.projectId !== snapshot.projectId) {
    return {
      ok: false,
      code: 'PROJECT_MISMATCH',
      detail: `Grant project "${grant.projectId}" does not match snapshot project "${snapshot.projectId}".`,
    };
  }

  const allowedPartitionsSorted = Array.from(
    new Set(grant.allowedPartitionIds.map((id) => id.trim())),
  ).sort(compareLex);
  const allowedPartitionSet = new Set<string>(allowedPartitionsSorted);

  const counters: MutableRedactionCounters = {
    financialValuesRedactedCount: 0,
    personalEmailsRedactedCount: 0,
    excludedPartitionCount: 0,
    excludedElementCount: 0,
    excludedObservationCount: 0,
    excludedAttachmentCount: 0,
    excludedConditionCount: 0,
    excludedContactCount: 0,
  };

  const redactFinancial = grant.redactFinancialValues;
  const redactEmails = grant.redactPersonalEmails;

  // 1. Filter and redact partition metadata
  const filteredPartitions: FilteredPartitionMetadata[] = [];
  for (const part of snapshot.partitions ?? []) {
    if (!allowedPartitionSet.has(part.partitionId)) {
      counters.excludedPartitionCount += 1;
      continue;
    }
    const nextPart: FilteredPartitionMetadata = {
      partitionId: part.partitionId,
      name: redactFreeText(part.name, redactFinancial, redactEmails, counters),
      ...(part.contactEmail !== undefined
        ? { contactEmail: redactEmailField(part.contactEmail, redactEmails, counters) }
        : {}),
      ...(part.estimatedValuationBrl !== undefined
        ? {
            estimatedValuationBrl: redactMonetaryNumber(
              part.estimatedValuationBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
      ...(part.estimatedLiabilityBrl !== undefined
        ? {
            estimatedLiabilityBrl: redactMonetaryNumber(
              part.estimatedLiabilityBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
      ...(part.remediationBudgetBrl !== undefined
        ? {
            remediationBudgetBrl: redactMonetaryNumber(
              part.remediationBudgetBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
      ...(part.notes !== undefined
        ? { notes: redactFreeText(part.notes, redactFinancial, redactEmails, counters) }
        : {}),
      ...(part.metadata !== undefined
        ? {
            metadata: redactAttributesRecord(
              part.metadata,
              redactFinancial,
              redactEmails,
              counters,
            ),
          }
        : {}),
    };
    filteredPartitions.push(nextPart);
  }

  // 2. Filter and redact twin elements strictly by allowedPartitionIds
  const allowedElementIds = new Set<string>();
  const filteredElements: TwinElement[] = [];
  for (const element of snapshot.elements) {
    if (!allowedPartitionSet.has(element.partitionId)) {
      counters.excludedElementCount += 1;
      continue;
    }
    allowedElementIds.add(element.id);
    filteredElements.push({
      id: element.id,
      partitionId: element.partitionId,
      family: element.family,
      label: redactFreeText(element.label, redactFinancial, redactEmails, counters),
      position: {
        x: element.position.x,
        y: element.position.y,
        z: element.position.z,
      },
      dimensions: {
        width: element.dimensions.width,
        depth: element.dimensions.depth,
        height: element.dimensions.height,
      },
      attributes: redactAttributesRecord(
        element.attributes,
        redactFinancial,
        redactEmails,
        counters,
      ),
    });
  }

  // 3. Filter and redact analytical observations strictly by allowed elements & partitions
  const filteredObservations: FilteredObservation[] = [];
  for (const obs of snapshot.observations) {
    const elementAllowed = allowedElementIds.has(obs.elementId);
    const partitionAllowed =
      obs.partitionId === undefined || allowedPartitionSet.has(obs.partitionId);
    if (!elementAllowed || !partitionAllowed) {
      counters.excludedObservationCount += 1;
      continue;
    }
    filteredObservations.push({
      id: obs.id,
      elementId: obs.elementId,
      campaignCode: obs.campaignCode,
      sampledAtIso: obs.sampledAtIso,
      substanceKey: obs.substanceKey,
      matrix: obs.matrix,
      concentration: obs.concentration,
      unit: obs.unit,
      ...(obs.belowDetectionLimit !== undefined
        ? { belowDetectionLimit: obs.belowDetectionLimit }
        : {}),
      ...(obs.partitionId !== undefined ? { partitionId: obs.partitionId } : {}),
      ...(obs.analystEmail !== undefined
        ? { analystEmail: redactEmailField(obs.analystEmail, redactEmails, counters) }
        : {}),
      ...(obs.labContactEmail !== undefined
        ? { labContactEmail: redactEmailField(obs.labContactEmail, redactEmails, counters) }
        : {}),
      ...(obs.analysisCostBrl !== undefined
        ? {
            analysisCostBrl: redactMonetaryNumber(obs.analysisCostBrl, redactFinancial, counters),
          }
        : {}),
      ...(obs.notes !== undefined
        ? { notes: redactFreeText(obs.notes, redactFinancial, redactEmails, counters) }
        : {}),
    });
  }

  // 4. Filter and redact attachments strictly by allowedPartitionIds (and linked element if set)
  const filteredAttachments: FilteredAttachment[] = [];
  for (const attachment of snapshot.attachments) {
    const partitionAllowed = allowedPartitionSet.has(attachment.partitionId);
    const linkedElementAllowed =
      attachment.elementId === undefined || allowedElementIds.has(attachment.elementId);
    if (!partitionAllowed || !linkedElementAllowed) {
      counters.excludedAttachmentCount += 1;
      continue;
    }
    filteredAttachments.push({
      id: attachment.id,
      partitionId: attachment.partitionId,
      ...(attachment.elementId !== undefined ? { elementId: attachment.elementId } : {}),
      fileName: redactFreeText(attachment.fileName, redactFinancial, redactEmails, counters),
      mimeType: attachment.mimeType,
      sha256: attachment.sha256,
      ...(attachment.uploadedByEmail !== undefined
        ? {
            uploadedByEmail: redactEmailField(attachment.uploadedByEmail, redactEmails, counters),
          }
        : {}),
      ...(attachment.contractValueBrl !== undefined
        ? {
            contractValueBrl: redactMonetaryNumber(
              attachment.contractValueBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
      ...(attachment.description !== undefined
        ? {
            description: redactFreeText(
              attachment.description,
              redactFinancial,
              redactEmails,
              counters,
            ),
          }
        : {}),
      ...(attachment.metadata !== undefined
        ? {
            metadata: redactAttributesRecord(
              attachment.metadata,
              redactFinancial,
              redactEmails,
              counters,
            ),
          }
        : {}),
    });
  }

  // 5. Filter and redact license conditions (fail-closed: must belong explicitly to allowedPartitionIds)
  const filteredConditions: FilteredLicenseCondition[] = [];
  for (const condition of snapshot.conditions ?? []) {
    if (condition.partitionId === undefined || !allowedPartitionSet.has(condition.partitionId)) {
      counters.excludedConditionCount += 1;
      continue;
    }
    filteredConditions.push({
      id: condition.id,
      code: condition.code,
      phase: condition.phase,
      description: redactFreeText(condition.description, redactFinancial, redactEmails, counters),
      dueAtIso: condition.dueAtIso,
      completedRatio: condition.completedRatio,
      ...(condition.evidenceHash !== undefined ? { evidenceHash: condition.evidenceHash } : {}),
      gravity: condition.gravity,
      urgency: condition.urgency,
      tendency: condition.tendency,
      partitionId: condition.partitionId,
      ...(condition.responsibleEmail !== undefined
        ? {
            responsibleEmail: redactEmailField(
              condition.responsibleEmail,
              redactEmails,
              counters,
            ),
          }
        : {}),
      ...(condition.estimatedFineBrl !== undefined
        ? {
            estimatedFineBrl: redactMonetaryNumber(
              condition.estimatedFineBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
      ...(condition.complianceCostBrl !== undefined
        ? {
            complianceCostBrl: redactMonetaryNumber(
              condition.complianceCostBrl,
              redactFinancial,
              counters,
            ),
          }
        : {}),
    });
  }

  // 6. Filter and redact contacts (fail-closed: only contacts bound to allowed partitions)
  const filteredContacts: ShareableContact[] = [];
  for (const contact of snapshot.contacts ?? []) {
    if (contact.partitionId === undefined || !allowedPartitionSet.has(contact.partitionId)) {
      counters.excludedContactCount += 1;
      continue;
    }
    filteredContacts.push({
      name: contact.name,
      role: contact.role,
      email: redactEmailField(contact.email, redactEmails, counters),
      partitionId: contact.partitionId,
    });
  }

  // 7. Filter and redact optional financialSummary
  let filteredFinancialSummary: FilteredFinancialSummary | undefined;
  const rawFinancial = snapshot.financialSummary;
  if (rawFinancial !== undefined) {
    const hasExcludedPartitions =
      counters.excludedPartitionCount > 0 || counters.excludedElementCount > 0;
    const summaryPartitionAllowed =
      rawFinancial.partitionId !== undefined
        ? allowedPartitionSet.has(rawFinancial.partitionId)
        : redactFinancial || !hasExcludedPartitions;

    if (summaryPartitionAllowed) {
      filteredFinancialSummary = {
        ...(rawFinancial.partitionId !== undefined
          ? { partitionId: rawFinancial.partitionId }
          : {}),
        ...(rawFinancial.ecbtNetValueBrl !== undefined
          ? {
              ecbtNetValueBrl: redactMonetaryNumber(
                rawFinancial.ecbtNetValueBrl,
                redactFinancial,
                counters,
              ),
            }
          : {}),
        ...(rawFinancial.assetValuationBrl !== undefined
          ? {
              assetValuationBrl: redactMonetaryNumber(
                rawFinancial.assetValuationBrl,
                redactFinancial,
                counters,
              ),
            }
          : {}),
        ...(rawFinancial.estimatedRemediationBrl !== undefined
          ? {
              estimatedRemediationBrl: redactMonetaryNumber(
                rawFinancial.estimatedRemediationBrl,
                redactFinancial,
                counters,
              ),
            }
          : {}),
        ...(rawFinancial.uncertaintyBandBrl !== undefined
          ? {
              uncertaintyBandBrl: redactMonetaryNumber(
                rawFinancial.uncertaintyBandBrl,
                redactFinancial,
                counters,
              ),
            }
          : {}),
        ...(rawFinancial.fineExposureBrl !== undefined
          ? {
              fineExposureBrl: redactMonetaryNumber(
                rawFinancial.fineExposureBrl,
                redactFinancial,
                counters,
              ),
            }
          : {}),
        ...(rawFinancial.capexBrl !== undefined
          ? {
              capexBrl: redactMonetaryNumber(rawFinancial.capexBrl, redactFinancial, counters),
            }
          : {}),
        ...(rawFinancial.opexBrl !== undefined
          ? {
              opexBrl: redactMonetaryNumber(rawFinancial.opexBrl, redactFinancial, counters),
            }
          : {}),
      };
    }
  }

  const filteredSnapshot: FilteredShareSnapshot = {
    organizationId: snapshot.organizationId,
    projectId: snapshot.projectId,
    title: redactFreeText(snapshot.title, redactFinancial, redactEmails, counters),
    vertical: snapshot.vertical,
    crsEpsg: snapshot.crsEpsg,
    updatedAtIso: snapshot.updatedAtIso,
    sharedPartitionIds: allowedPartitionsSorted,
    readOnly: true,
    partitions: filteredPartitions,
    elements: filteredElements,
    observations: filteredObservations,
    attachments: filteredAttachments,
    conditions: filteredConditions,
    contacts: filteredContacts,
    ...(filteredFinancialSummary !== undefined
      ? { financialSummary: filteredFinancialSummary }
      : {}),
  };

  return {
    ok: true,
    readOnly: true,
    grantId: grant.grantId,
    recipientKind: grant.recipientKind,
    allowedPartitionIds: allowedPartitionsSorted,
    snapshot: filteredSnapshot,
    redactionReport: {
      financialValuesRedactedCount: counters.financialValuesRedactedCount,
      personalEmailsRedactedCount: counters.personalEmailsRedactedCount,
      excludedPartitionCount: counters.excludedPartitionCount,
      excludedElementCount: counters.excludedElementCount,
      excludedObservationCount: counters.excludedObservationCount,
      excludedAttachmentCount: counters.excludedAttachmentCount,
      excludedConditionCount: counters.excludedConditionCount,
      excludedContactCount: counters.excludedContactCount,
    },
  };
}

export async function computeFilteredShareDigestSha256(
  filteredSnapshot: FilteredShareSnapshot,
): Promise<string> {
  return sha256HexWebCrypto(canonicalSerializeArbitrary(filteredSnapshot));
}
