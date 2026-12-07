// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-061).

export const DEFAULT_MAX_CHECKPOINTS_PER_PROJECT = 5;
export const DEFAULT_SYNC_MAX_ATTEMPTS = 5;
export const DEFAULT_BACKOFF_BASE_DELAY_MS = 1_000;
export const DEFAULT_BACKOFF_MAX_DELAY_MS = 300_000;

export const DEFAULT_INDEXEDDB_NAME = 'ecbyts_zero_offline_v1';
export const DEFAULT_INDEXEDDB_STORE_NAME = 'offline_kv_records';
export const DEFAULT_INDEXEDDB_SCHEMA_VERSION = 1;

export const OFFLINE_CHECKPOINT_PREFIX = 'ecbyts:offline:cp:';
export const OFFLINE_CHECKPOINT_INDEX_PREFIX = 'ecbyts:offline:cp-index:';
export const OFFLINE_SYNC_QUEUE_PREFIX = 'ecbyts:offline:syncq:';
export const OFFLINE_SYNC_INDEX_PREFIX = 'ecbyts:offline:syncq-index:';

const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const DEFAULT_CHECKPOINT_SEQ_PATTERN = /^cp-(\d+)-/;

export type OfflineStorageErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_PAYLOAD_JSON'
  | 'INVALID_BACKOFF_INPUT'
  | 'WEBCRYPTO_UNAVAILABLE'
  | 'INDEXEDDB_UNAVAILABLE'
  | 'INDEXEDDB_OPERATION_FAILED'
  | 'CHECKPOINT_NOT_FOUND'
  | 'CHECKPOINT_CORRUPTED'
  | 'MUTATION_NOT_FOUND'
  | 'MUTATION_NOT_DEAD_LETTER';

export class OfflineStorageError extends Error {
  readonly code: OfflineStorageErrorCode;

  constructor(code: OfflineStorageErrorCode, message: string) {
    super(message);
    this.name = 'OfflineStorageError';
    this.code = code;
  }
}

export type OfflineStoreBatchOp =
  | { readonly kind: 'put'; readonly key: string; readonly value: string }
  | { readonly kind: 'delete'; readonly key: string };

export interface OfflineKeyValueStorePort {
  readonly backendKind: 'memory' | 'indexeddb' | 'custom';
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
  listKeysByPrefix(prefix: string): Promise<readonly string[]>;
  runBatchTransaction?(operations: readonly OfflineStoreBatchOp[]): Promise<void>;
}

export interface MemoryOfflineStore extends OfflineKeyValueStorePort {
  readonly backendKind: 'memory';
  size(): number;
  clear(): void;
  entriesSnapshot(): ReadonlyArray<readonly [string, string]>;
}

export interface IndexedDbStoreConfig {
  readonly dbName?: string;
  readonly storeName?: string;
  readonly schemaVersion?: number;
  readonly idbFactory?: IDBFactory;
}

export interface IndexedDbOfflineStore extends OfflineKeyValueStorePort {
  readonly backendKind: 'indexeddb';
  readonly dbName: string;
  readonly storeName: string;
  readonly schemaVersion: number;
  close(): Promise<void>;
}

export interface LocalCheckpointRecord {
  readonly schemaVersion: 1;
  readonly checkpointId: string;
  readonly projectId: string;
  readonly revisionSeq: number;
  readonly savedAtIso: string;
  readonly payloadJson: string;
  readonly payloadSha256: string;
  readonly committedToCloud: boolean;
  readonly baseCloudRevision: number | null;
}

export interface SaveLocalCheckpointInput {
  readonly projectId: string;
  readonly payloadJson: string;
  readonly checkpointId?: string;
  readonly revisionSeq?: number;
  readonly savedAtIso?: string;
  readonly committedToCloud?: boolean;
  readonly baseCloudRevision?: number | null;
  readonly maxCheckpointsPerProject?: number;
}

export interface SaveLocalCheckpointResult {
  readonly checkpoint: LocalCheckpointRecord;
  readonly storageKey: string;
  readonly retainedCheckpointIds: readonly string[];
  readonly evictedCheckpointIds: readonly string[];
  readonly ringCapacity: number;
}

export type CheckpointCorruptionReasonCode =
  | 'MISSING_RECORD'
  | 'RECORD_JSON_PARSE_FAILED'
  | 'INVALID_RECORD_SCHEMA'
  | 'PROJECT_ID_MISMATCH'
  | 'PAYLOAD_JSON_INVALID'
  | 'SHA256_CHECKSUM_MISMATCH';

export interface CorruptedCheckpointDiagnostic {
  readonly checkpointId: string;
  readonly storageKey: string;
  readonly reasonCode: CheckpointCorruptionReasonCode;
  readonly message: string;
}

export type CheckpointRecoveryStatus =
  | 'RECOVERED_LATEST'
  | 'RECOVERED_FROM_FALLBACK'
  | 'NO_CHECKPOINTS_FOUND'
  | 'ALL_CHECKPOINTS_CORRUPTED';

export interface CheckpointRecoveryResult {
  readonly ok: boolean;
  readonly status: CheckpointRecoveryStatus;
  readonly checkpoint: LocalCheckpointRecord | null;
  readonly recoveredFromFallback: boolean;
  readonly corruptedCheckpointIds: readonly string[];
  readonly corruptionDetails: readonly CorruptedCheckpointDiagnostic[];
  readonly inspectedCount: number;
  readonly indexWasRebuilt: boolean;
}

export type OfflineMutationStatus = 'pending' | 'synced' | 'dead_letter';

export type OfflineMutationOperationKind =
  | 'upsert_element'
  | 'delete_element'
  | 'submit_field_reading'
  | 'attach_evidence'
  | 'save_project_snapshot'
  | (string & {});

export interface OfflineSyncMutation {
  readonly schemaVersion: 1;
  readonly mutationId: string;
  readonly idempotencyKey: string;
  readonly projectId: string;
  readonly operationKind: OfflineMutationOperationKind;
  readonly payloadJson: string;
  readonly payloadSha256: string;
  readonly enqueuedAtIso: string;
  readonly enqueuedSeq: number;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly nextRetryAtMs: number;
  readonly status: OfflineMutationStatus;
  readonly lastErrorCode: string | null;
  readonly lastErrorMessage: string | null;
  readonly serverAckRevision: number | null;
  readonly syncedAtIso: string | null;
}

export interface EnqueueOfflineMutationInput {
  readonly projectId: string;
  readonly idempotencyKey: string;
  readonly operationKind: OfflineMutationOperationKind;
  readonly payloadJson: string;
  readonly mutationId?: string;
  readonly enqueuedAtIso?: string;
  readonly maxAttempts?: number;
  readonly initialRetryAtMs?: number;
}

export interface EnqueueOfflineMutationResult {
  readonly mutation: OfflineSyncMutation;
  readonly deduplicated: boolean;
  readonly existingStatus: OfflineMutationStatus | null;
  readonly queueDepthForProject: number;
}

export type SyncTransportResult =
  | {
      readonly kind: 'acked';
      readonly acknowledged: boolean;
      readonly serverRevision?: number;
      readonly serverTimestampIso?: string;
    }
  | {
      readonly kind: 'transient_error';
      readonly errorCode: string;
      readonly message: string;
      readonly retryAfterMs?: number;
    }
  | {
      readonly kind: 'permanent_rejection';
      readonly errorCode: string;
      readonly message: string;
    };

export interface OfflineSyncTransportPort {
  sendMutation(mutation: OfflineSyncMutation): Promise<SyncTransportResult>;
}

export interface FlushOfflineSyncQueueOptions {
  readonly projectId?: string;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
  readonly maxMutationsPerFlush?: number;
}

export interface FlushOfflineSyncQueueResult {
  readonly executedAtMs: number;
  readonly attemptedCount: number;
  readonly syncedMutationIds: readonly string[];
  readonly retriedMutationIds: readonly string[];
  readonly deadLetteredMutationIds: readonly string[];
  readonly deferredByBackoffIds: readonly string[];
  readonly blockedBehindHeadIds: readonly string[];
  readonly remainingPendingCount: number;
}

export type OfflineReconciliationVerdict =
  | 'FAST_FORWARD_PUSH'
  | 'FAST_FORWARD_PULL'
  | 'ALREADY_IN_SYNC'
  | 'THREE_WAY_CONFLICT_REQUIRES_MERGE';

export type OfflineReconciliationAction =
  | 'NOOP_KEEP_CURRENT'
  | 'PUSH_LOCAL_MUTATIONS'
  | 'PULL_REMOTE_SNAPSHOT'
  | 'OPEN_THREE_WAY_MERGE_WORKFLOW';

export type OfflineReconciliationReasonCode =
  | 'REVISIONS_MATCH_AND_CLEAN'
  | 'LOCAL_AHEAD_OF_MATCHING_CLOUD_BASE'
  | 'CLOUD_AHEAD_AND_LOCAL_CLEAN'
  | 'CONCURRENT_LOCAL_AND_CLOUD_EDITS'
  | 'REMOTE_REVISION_REGRESSED';

export interface ReconcileOfflineVsCloudInput {
  readonly localBaseCloudRevision: number;
  readonly localDirty: boolean;
  readonly remoteCloudRevision: number;
  readonly pendingMutationCount?: number;
}

export interface ReconcileOfflineVsCloudResult {
  readonly verdict: OfflineReconciliationVerdict;
  readonly reasonCode: OfflineReconciliationReasonCode;
  readonly recommendedAction: OfflineReconciliationAction;
  readonly canAutoApply: boolean;
  readonly requiresUserMerge: boolean;
  readonly silentOverwritePermitted: false;
  readonly revisionDelta: number;
  readonly localBaseCloudRevision: number;
  readonly remoteCloudRevision: number;
  readonly effectiveLocalDirty: boolean;
  readonly explanation: string;
}

interface ProjectCheckpointIndexEntry {
  readonly checkpointId: string;
  readonly revisionSeq: number;
  readonly savedAtIso: string;
  readonly storageKey: string;
}

interface ProjectCheckpointIndex {
  readonly schemaVersion: 1;
  readonly projectId: string;
  readonly highestRevisionSeq: number;
  readonly entries: readonly ProjectCheckpointIndexEntry[];
}

interface ProjectSyncQueueIndex {
  readonly schemaVersion: 1;
  readonly projectId: string;
  readonly nextSeq: number;
  readonly mutationIds: readonly string[];
  readonly idempotencyMap: Readonly<Record<string, string>>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireNonEmptyString(value: string, fieldName: string): string {
  if (typeof value !== 'string') {
    throw new OfflineStorageError('INVALID_INPUT', `${fieldName} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new OfflineStorageError('INVALID_INPUT', `${fieldName} must be a non-empty string.`);
  }
  return trimmed;
}

function requireSafeIntAtLeast(value: number, min: number, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min) {
    throw new OfflineStorageError(
      'INVALID_INPUT',
      `${fieldName} must be a safe integer >= ${String(min)}.`,
    );
  }
  return value;
}

function requireValidJsonString(payloadJson: string, fieldName: string): string {
  if (typeof payloadJson !== 'string' || payloadJson.trim().length === 0) {
    throw new OfflineStorageError(
      'INVALID_PAYLOAD_JSON',
      `${fieldName} must be a non-empty JSON string.`,
    );
  }
  try {
    JSON.parse(payloadJson);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new OfflineStorageError(
      'INVALID_PAYLOAD_JSON',
      `${fieldName} is not valid JSON: ${detail}`,
    );
  }
  return payloadJson;
}

function hasOwn(record: Readonly<Record<string, string>>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

export function buildProjectCheckpointKeyPrefix(projectId: string): string {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  return `${OFFLINE_CHECKPOINT_PREFIX}${encodeURIComponent(validProjectId)}:`;
}

export function buildCheckpointStorageKey(projectId: string, checkpointId: string): string {
  const validCheckpointId = requireNonEmptyString(checkpointId, 'checkpointId');
  return `${buildProjectCheckpointKeyPrefix(projectId)}${encodeURIComponent(validCheckpointId)}`;
}

export function buildProjectCheckpointIndexKey(projectId: string): string {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  return `${OFFLINE_CHECKPOINT_INDEX_PREFIX}${encodeURIComponent(validProjectId)}`;
}

export function buildProjectSyncKeyPrefix(projectId: string): string {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  return `${OFFLINE_SYNC_QUEUE_PREFIX}${encodeURIComponent(validProjectId)}:`;
}

export function buildMutationStorageKey(projectId: string, mutationId: string): string {
  const validMutationId = requireNonEmptyString(mutationId, 'mutationId');
  return `${buildProjectSyncKeyPrefix(projectId)}${encodeURIComponent(validMutationId)}`;
}

export function buildProjectSyncIndexKey(projectId: string): string {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  return `${OFFLINE_SYNC_INDEX_PREFIX}${encodeURIComponent(validProjectId)}`;
}

export async function computePayloadSha256Hex(payloadJson: string): Promise<string> {
  if (typeof payloadJson !== 'string') {
    throw new OfflineStorageError('INVALID_INPUT', 'payloadJson must be a string.');
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new OfflineStorageError(
      'WEBCRYPTO_UNAVAILABLE',
      'Web Crypto API (globalThis.crypto.subtle) is unavailable for SHA-256 hashing.',
    );
  }
  const encoded = new TextEncoder().encode(payloadJson);
  const buffer = new ArrayBuffer(encoded.byteLength);
  new Uint8Array(buffer).set(encoded);
  const digestBuffer = await subtle.digest('SHA-256', buffer);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = '';
  for (let i = 0; i < digestBytes.length; i += 1) {
    const byte = digestBytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

export function createMemoryOfflineStore(): MemoryOfflineStore {
  const records = new Map<string, string>();

  return {
    backendKind: 'memory',

    async getItem(key: string): Promise<string | null> {
      const value = records.get(key);
      return value !== undefined ? value : null;
    },

    async setItem(key: string, value: string): Promise<void> {
      records.set(key, value);
    },

    async deleteItem(key: string): Promise<void> {
      records.delete(key);
    },

    async listKeysByPrefix(prefix: string): Promise<readonly string[]> {
      const matched: string[] = [];
      for (const key of records.keys()) {
        if (key.startsWith(prefix)) {
          matched.push(key);
        }
      }
      matched.sort();
      return matched;
    },

    async runBatchTransaction(operations: readonly OfflineStoreBatchOp[]): Promise<void> {
      for (const op of operations) {
        if (typeof op.key !== 'string' || op.key.length === 0) {
          throw new OfflineStorageError(
            'INVALID_INPUT',
            'Batch transaction key must be a non-empty string.',
          );
        }
        if (op.kind === 'put' && typeof op.value !== 'string') {
          throw new OfflineStorageError(
            'INVALID_INPUT',
            'Batch put operation value must be a string.',
          );
        }
      }
      for (const op of operations) {
        if (op.kind === 'put') {
          records.set(op.key, op.value);
        } else {
          records.delete(op.key);
        }
      }
    },

    size(): number {
      return records.size;
    },

    clear(): void {
      records.clear();
    },

    entriesSnapshot(): ReadonlyArray<readonly [string, string]> {
      const pairs: Array<readonly [string, string]> = [];
      for (const [k, v] of records.entries()) {
        pairs.push([k, v] as const);
      }
      pairs.sort((a, b) => a[0].localeCompare(b[0]));
      return pairs;
    },
  };
}

export function createIndexedDbOfflineStore(
  config?: IndexedDbStoreConfig,
): IndexedDbOfflineStore {
  const dbName =
    config?.dbName !== undefined
      ? requireNonEmptyString(config.dbName, 'dbName')
      : DEFAULT_INDEXEDDB_NAME;
  const storeName =
    config?.storeName !== undefined
      ? requireNonEmptyString(config.storeName, 'storeName')
      : DEFAULT_INDEXEDDB_STORE_NAME;
  const schemaVersion =
    config?.schemaVersion !== undefined
      ? requireSafeIntAtLeast(config.schemaVersion, 1, 'schemaVersion')
      : DEFAULT_INDEXEDDB_SCHEMA_VERSION;
  const explicitFactory = config?.idbFactory;

  let dbPromise: Promise<IDBDatabase> | null = null;

  const resolveFactory = (): IDBFactory => {
    const factory = explicitFactory ?? globalThis.indexedDB;
    if (!factory) {
      throw new OfflineStorageError(
        'INDEXEDDB_UNAVAILABLE',
        'IndexedDB is not available in this runtime environment.',
      );
    }
    return factory;
  };

  const openDb = (): Promise<IDBDatabase> => {
    if (dbPromise !== null) {
      return dbPromise;
    }
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let factory: IDBFactory;
      try {
        factory = resolveFactory();
      } catch (err) {
        dbPromise = null;
        reject(err);
        return;
      }

      let openReq: IDBOpenDBRequest;
      try {
        openReq = factory.open(dbName, schemaVersion);
      } catch (err) {
        dbPromise = null;
        const msg = err instanceof Error ? err.message : String(err);
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `Failed to initiate IndexedDB open for "${dbName}": ${msg}`,
          ),
        );
        return;
      }

      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      };

      openReq.onsuccess = () => {
        resolve(openReq.result);
      };

      openReq.onerror = () => {
        dbPromise = null;
        const detail = openReq.error?.message ?? 'Unknown IndexedDB open failure';
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `Failed to open IndexedDB "${dbName}": ${detail}`,
          ),
        );
      };

      openReq.onblocked = () => {
        dbPromise = null;
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `IndexedDB upgrade blocked for "${dbName}".`,
          ),
        );
      };
    });
    return dbPromise;
  };

  const runBatchTransaction = async (
    operations: readonly OfflineStoreBatchOp[],
  ): Promise<void> => {
    if (operations.length === 0) {
      return;
    }
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      let tx: IDBTransaction;
      try {
        tx = db.transaction(storeName, 'readwrite');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `Failed to start readwrite transaction on "${storeName}": ${msg}`,
          ),
        );
        return;
      }

      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        const detail = tx.error?.message ?? 'Unknown IndexedDB transaction error';
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `IndexedDB readwrite transaction failed: ${detail}`,
          ),
        );
      };
      tx.onabort = () => {
        const detail = tx.error?.message ?? 'IndexedDB transaction aborted';
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `IndexedDB readwrite transaction aborted: ${detail}`,
          ),
        );
      };

      try {
        const objectStore = tx.objectStore(storeName);
        for (const op of operations) {
          if (op.kind === 'put') {
            objectStore.put(op.value, op.key);
          } else {
            objectStore.delete(op.key);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        reject(
          new OfflineStorageError(
            'INDEXEDDB_OPERATION_FAILED',
            `IndexedDB batch operation failed: ${msg}`,
          ),
        );
      }
    });
  };

  return {
    backendKind: 'indexeddb',
    dbName,
    storeName,
    schemaVersion,

    async getItem(key: string): Promise<string | null> {
      const db = await openDb();
      return new Promise<string | null>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const objectStore = tx.objectStore(storeName);
        const req = objectStore.get(key);
        req.onsuccess = () => {
          const raw: unknown = req.result;
          resolve(typeof raw === 'string' ? raw : null);
        };
        req.onerror = () => {
          const detail = req.error?.message ?? 'Unknown IndexedDB get error';
          reject(
            new OfflineStorageError(
              'INDEXEDDB_OPERATION_FAILED',
              `IndexedDB getItem failed for key "${key}": ${detail}`,
            ),
          );
        };
      });
    },

    async setItem(key: string, value: string): Promise<void> {
      await runBatchTransaction([{ kind: 'put', key, value }]);
    },

    async deleteItem(key: string): Promise<void> {
      await runBatchTransaction([{ kind: 'delete', key }]);
    },

    async listKeysByPrefix(prefix: string): Promise<readonly string[]> {
      const db = await openDb();
      return new Promise<readonly string[]>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const objectStore = tx.objectStore(storeName);
        const req = objectStore.getAllKeys();
        req.onsuccess = () => {
          const keys: string[] = [];
          for (const rawKey of req.result) {
            if (typeof rawKey === 'string' && rawKey.startsWith(prefix)) {
              keys.push(rawKey);
            }
          }
          keys.sort();
          resolve(keys);
        };
        req.onerror = () => {
          const detail = req.error?.message ?? 'Unknown IndexedDB getAllKeys error';
          reject(
            new OfflineStorageError(
              'INDEXEDDB_OPERATION_FAILED',
              `IndexedDB listKeysByPrefix failed: ${detail}`,
            ),
          );
        };
      });
    },

    runBatchTransaction,

    async close(): Promise<void> {
      if (dbPromise === null) {
        return;
      }
      const pending = dbPromise;
      dbPromise = null;
      try {
        const db = await pending;
        db.close();
      } catch (err) {
        void err;
      }
    },
  };
}

async function commitStoreOps(
  store: OfflineKeyValueStorePort,
  operations: readonly OfflineStoreBatchOp[],
): Promise<void> {
  if (operations.length === 0) {
    return;
  }
  if (typeof store.runBatchTransaction === 'function') {
    await store.runBatchTransaction(operations);
    return;
  }
  for (const op of operations) {
    if (op.kind === 'put') {
      await store.setItem(op.key, op.value);
    } else {
      await store.deleteItem(op.key);
    }
  }
}

function parseCheckpointRecordSchema(rawObj: unknown): LocalCheckpointRecord | null {
  if (!isRecord(rawObj)) {
    return null;
  }
  if (rawObj['schemaVersion'] !== 1) {
    return null;
  }
  const checkpointId = rawObj['checkpointId'];
  const projectId = rawObj['projectId'];
  const revisionSeq = rawObj['revisionSeq'];
  const savedAtIso = rawObj['savedAtIso'];
  const payloadJson = rawObj['payloadJson'];
  const payloadSha256 = rawObj['payloadSha256'];
  const committedToCloud = rawObj['committedToCloud'];
  const baseCloudRevision = rawObj['baseCloudRevision'];

  if (typeof checkpointId !== 'string' || checkpointId.trim().length === 0) {
    return null;
  }
  if (typeof projectId !== 'string' || projectId.trim().length === 0) {
    return null;
  }
  if (typeof revisionSeq !== 'number' || !Number.isSafeInteger(revisionSeq) || revisionSeq < 1) {
    return null;
  }
  if (typeof savedAtIso !== 'string' || savedAtIso.trim().length === 0) {
    return null;
  }
  if (typeof payloadJson !== 'string') {
    return null;
  }
  if (typeof payloadSha256 !== 'string' || !SHA256_HEX_PATTERN.test(payloadSha256)) {
    return null;
  }
  if (typeof committedToCloud !== 'boolean') {
    return null;
  }
  if (
    baseCloudRevision !== null &&
    (typeof baseCloudRevision !== 'number' ||
      !Number.isSafeInteger(baseCloudRevision) ||
      baseCloudRevision < 0)
  ) {
    return null;
  }

  return {
    schemaVersion: 1,
    checkpointId,
    projectId,
    revisionSeq,
    savedAtIso,
    payloadJson,
    payloadSha256,
    committedToCloud,
    baseCloudRevision,
  };
}

function parseProjectCheckpointIndex(
  rawJson: string | null,
  expectedProjectId: string,
): { readonly index: ProjectCheckpointIndex | null; readonly corrupted: boolean } {
  if (rawJson === null) {
    return { index: null, corrupted: false };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    void err;
    return { index: null, corrupted: true };
  }
  if (!isRecord(parsed)) {
    return { index: null, corrupted: true };
  }
  if (parsed['schemaVersion'] !== 1 || parsed['projectId'] !== expectedProjectId) {
    return { index: null, corrupted: true };
  }
  const highestRevisionSeq = parsed['highestRevisionSeq'];
  const rawEntries = parsed['entries'];
  if (
    typeof highestRevisionSeq !== 'number' ||
    !Number.isSafeInteger(highestRevisionSeq) ||
    highestRevisionSeq < 0 ||
    !Array.isArray(rawEntries)
  ) {
    return { index: null, corrupted: true };
  }

  const entries: ProjectCheckpointIndexEntry[] = [];
  for (const item of rawEntries) {
    if (!isRecord(item)) {
      return { index: null, corrupted: true };
    }
    const checkpointId = item['checkpointId'];
    const revisionSeq = item['revisionSeq'];
    const savedAtIso = item['savedAtIso'];
    const storageKey = item['storageKey'];
    if (
      typeof checkpointId !== 'string' ||
      checkpointId.trim().length === 0 ||
      typeof revisionSeq !== 'number' ||
      !Number.isSafeInteger(revisionSeq) ||
      revisionSeq < 1 ||
      typeof savedAtIso !== 'string' ||
      savedAtIso.trim().length === 0 ||
      typeof storageKey !== 'string' ||
      storageKey.trim().length === 0
    ) {
      return { index: null, corrupted: true };
    }
    entries.push({ checkpointId, revisionSeq, savedAtIso, storageKey });
  }

  return {
    index: {
      schemaVersion: 1,
      projectId: expectedProjectId,
      highestRevisionSeq,
      entries,
    },
    corrupted: false,
  };
}

function extractRevisionHintFromCheckpointId(checkpointId: string): number {
  const match = DEFAULT_CHECKPOINT_SEQ_PATTERN.exec(checkpointId);
  const digits = match?.[1];
  if (digits === undefined) {
    return -1;
  }
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : -1;
}

function decodeKeySuffix(fullKey: string, prefix: string): string {
  const suffix = fullKey.slice(prefix.length);
  try {
    return decodeURIComponent(suffix);
  } catch (err) {
    void err;
    return suffix;
  }
}

async function rebuildCheckpointIndexFromStore(
  store: OfflineKeyValueStorePort,
  projectId: string,
): Promise<ProjectCheckpointIndex> {
  const prefix = buildProjectCheckpointKeyPrefix(projectId);
  const keys = await store.listKeysByPrefix(prefix);
  const entries: ProjectCheckpointIndexEntry[] = [];
  let highestRevisionSeq = 0;

  for (const key of keys) {
    const raw = await store.getItem(key);
    if (raw === null) {
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      const record = parseCheckpointRecordSchema(parsed);
      if (record !== null && record.projectId === projectId) {
        entries.push({
          checkpointId: record.checkpointId,
          revisionSeq: record.revisionSeq,
          savedAtIso: record.savedAtIso,
          storageKey: key,
        });
        if (record.revisionSeq > highestRevisionSeq) {
          highestRevisionSeq = record.revisionSeq;
        }
      }
    } catch (err) {
      void err;
    }
  }

  entries.sort((a, b) => {
    if (a.revisionSeq !== b.revisionSeq) {
      return a.revisionSeq - b.revisionSeq;
    }
    const isoCmp = a.savedAtIso.localeCompare(b.savedAtIso);
    if (isoCmp !== 0) {
      return isoCmp;
    }
    return a.checkpointId.localeCompare(b.checkpointId);
  });

  return {
    schemaVersion: 1,
    projectId,
    highestRevisionSeq,
    entries,
  };
}

export async function saveLocalCheckpoint(
  store: OfflineKeyValueStorePort,
  input: SaveLocalCheckpointInput,
): Promise<SaveLocalCheckpointResult> {
  const projectId = requireNonEmptyString(input.projectId, 'projectId');
  const payloadJson = requireValidJsonString(input.payloadJson, 'payloadJson');
  const ringCapacity =
    input.maxCheckpointsPerProject !== undefined
      ? requireSafeIntAtLeast(input.maxCheckpointsPerProject, 1, 'maxCheckpointsPerProject')
      : DEFAULT_MAX_CHECKPOINTS_PER_PROJECT;

  const indexKey = buildProjectCheckpointIndexKey(projectId);
  const rawIndex = await store.getItem(indexKey);
  const parsedIndexResult = parseProjectCheckpointIndex(rawIndex, projectId);
  const currentIndex =
    parsedIndexResult.index !== null
      ? parsedIndexResult.index
      : await rebuildCheckpointIndexFromStore(store, projectId);

  let maxEntryRevision = currentIndex.highestRevisionSeq;
  for (const entry of currentIndex.entries) {
    if (entry.revisionSeq > maxEntryRevision) {
      maxEntryRevision = entry.revisionSeq;
    }
  }

  const revisionSeq =
    input.revisionSeq !== undefined
      ? requireSafeIntAtLeast(input.revisionSeq, 1, 'revisionSeq')
      : maxEntryRevision + 1;

  const payloadSha256 = await computePayloadSha256Hex(payloadJson);

  const checkpointId =
    input.checkpointId !== undefined
      ? requireNonEmptyString(input.checkpointId, 'checkpointId')
      : `cp-${String(revisionSeq).padStart(6, '0')}-${payloadSha256.slice(0, 12)}`;

  const savedAtIso =
    input.savedAtIso !== undefined
      ? requireNonEmptyString(input.savedAtIso, 'savedAtIso')
      : new Date().toISOString();

  const committedToCloud = input.committedToCloud ?? false;

  const baseCloudRevision =
    input.baseCloudRevision === undefined || input.baseCloudRevision === null
      ? null
      : requireSafeIntAtLeast(input.baseCloudRevision, 0, 'baseCloudRevision');

  const storageKey = buildCheckpointStorageKey(projectId, checkpointId);

  const checkpoint: LocalCheckpointRecord = {
    schemaVersion: 1,
    checkpointId,
    projectId,
    revisionSeq,
    savedAtIso,
    payloadJson,
    payloadSha256,
    committedToCloud,
    baseCloudRevision,
  };

  const nextEntries: ProjectCheckpointIndexEntry[] = currentIndex.entries.filter(
    (entry) => entry.checkpointId !== checkpointId,
  );
  nextEntries.push({
    checkpointId,
    revisionSeq,
    savedAtIso,
    storageKey,
  });

  nextEntries.sort((a, b) => {
    if (a.revisionSeq !== b.revisionSeq) {
      return a.revisionSeq - b.revisionSeq;
    }
    const isoCmp = a.savedAtIso.localeCompare(b.savedAtIso);
    if (isoCmp !== 0) {
      return isoCmp;
    }
    return a.checkpointId.localeCompare(b.checkpointId);
  });

  const evictedEntries: ProjectCheckpointIndexEntry[] = [];
  while (nextEntries.length > ringCapacity) {
    const oldest = nextEntries.shift();
    if (oldest !== undefined) {
      evictedEntries.push(oldest);
    }
  }

  const nextIndex: ProjectCheckpointIndex = {
    schemaVersion: 1,
    projectId,
    highestRevisionSeq: Math.max(maxEntryRevision, revisionSeq),
    entries: nextEntries,
  };

  const ops: OfflineStoreBatchOp[] = [
    { kind: 'put', key: storageKey, value: JSON.stringify(checkpoint) },
    { kind: 'put', key: indexKey, value: JSON.stringify(nextIndex) },
  ];
  for (const evicted of evictedEntries) {
    if (evicted.storageKey !== storageKey) {
      ops.push({ kind: 'delete', key: evicted.storageKey });
    }
  }

  await commitStoreOps(store, ops);

  return {
    checkpoint,
    storageKey,
    retainedCheckpointIds: nextEntries.map((entry) => entry.checkpointId),
    evictedCheckpointIds: evictedEntries.map((entry) => entry.checkpointId),
    ringCapacity,
  };
}

interface RecoveryCandidate {
  readonly checkpointId: string;
  readonly storageKey: string;
  readonly sortRev: number;
  readonly sortIso: string;
  readonly indexOrder: number;
}

export async function recoverLatestHealthyCheckpoint(
  store: OfflineKeyValueStorePort,
  projectId: string,
): Promise<CheckpointRecoveryResult> {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  const indexKey = buildProjectCheckpointIndexKey(validProjectId);
  const rawIndex = await store.getItem(indexKey);
  const parsedIndexResult = parseProjectCheckpointIndex(rawIndex, validProjectId);
  let indexWasRebuilt = parsedIndexResult.corrupted;

  const candidateByKey = new Map<string, RecoveryCandidate>();

  if (parsedIndexResult.index !== null) {
    for (let idx = 0; idx < parsedIndexResult.index.entries.length; idx += 1) {
      const entry = parsedIndexResult.index.entries[idx];
      if (entry !== undefined) {
        candidateByKey.set(entry.storageKey, {
          checkpointId: entry.checkpointId,
          storageKey: entry.storageKey,
          sortRev: entry.revisionSeq,
          sortIso: entry.savedAtIso,
          indexOrder: idx,
        });
      }
    }
  }

  const prefix = buildProjectCheckpointKeyPrefix(validProjectId);
  const discoveredKeys = await store.listKeysByPrefix(prefix);
  for (const key of discoveredKeys) {
    if (candidateByKey.has(key)) {
      continue;
    }
    indexWasRebuilt = true;
    const inferredCheckpointId = decodeKeySuffix(key, prefix);
    let sortRev = extractRevisionHintFromCheckpointId(inferredCheckpointId);
    let sortIso = '';
    const raw = await store.getItem(key);
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        const record = parseCheckpointRecordSchema(parsed);
        if (record !== null && record.projectId === validProjectId) {
          sortRev = record.revisionSeq;
          sortIso = record.savedAtIso;
        }
      } catch (err) {
        void err;
      }
    }
    candidateByKey.set(key, {
      checkpointId: inferredCheckpointId,
      storageKey: key,
      sortRev,
      sortIso,
      indexOrder: -1,
    });
  }

  const candidates = Array.from(candidateByKey.values());
  candidates.sort((a, b) => {
    if (b.sortRev !== a.sortRev) {
      return b.sortRev - a.sortRev;
    }
    const isoCmp = b.sortIso.localeCompare(a.sortIso);
    if (isoCmp !== 0) {
      return isoCmp;
    }
    if (b.indexOrder !== a.indexOrder) {
      return b.indexOrder - a.indexOrder;
    }
    return b.checkpointId.localeCompare(a.checkpointId);
  });

  if (candidates.length === 0) {
    return {
      ok: false,
      status: 'NO_CHECKPOINTS_FOUND',
      checkpoint: null,
      recoveredFromFallback: false,
      corruptedCheckpointIds: [],
      corruptionDetails: [],
      inspectedCount: 0,
      indexWasRebuilt,
    };
  }

  const corruptedCheckpointIds: string[] = [];
  const corruptionDetails: CorruptedCheckpointDiagnostic[] = [];
  let inspectedCount = 0;

  const recordCorruption = (
    candidate: RecoveryCandidate,
    reasonCode: CheckpointCorruptionReasonCode,
    message: string,
  ): void => {
    corruptedCheckpointIds.push(candidate.checkpointId);
    corruptionDetails.push({
      checkpointId: candidate.checkpointId,
      storageKey: candidate.storageKey,
      reasonCode,
      message,
    });
  };

  for (const candidate of candidates) {
    inspectedCount += 1;
    const raw = await store.getItem(candidate.storageKey);
    if (raw === null) {
      recordCorruption(
        candidate,
        'MISSING_RECORD',
        `Checkpoint "${candidate.checkpointId}" referenced by index is missing from storage.`,
      );
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      recordCorruption(
        candidate,
        'RECORD_JSON_PARSE_FAILED',
        `Checkpoint "${candidate.checkpointId}" failed JSON parsing: ${detail}`,
      );
      continue;
    }

    const record = parseCheckpointRecordSchema(parsed);
    if (record === null) {
      recordCorruption(
        candidate,
        'INVALID_RECORD_SCHEMA',
        `Checkpoint "${candidate.checkpointId}" failed structural schema validation.`,
      );
      continue;
    }

    if (record.projectId !== validProjectId) {
      recordCorruption(
        candidate,
        'PROJECT_ID_MISMATCH',
        `Checkpoint "${candidate.checkpointId}" belongs to project "${record.projectId}", expected "${validProjectId}".`,
      );
      continue;
    }

    try {
      JSON.parse(record.payloadJson);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      recordCorruption(
        candidate,
        'PAYLOAD_JSON_INVALID',
        `Checkpoint "${candidate.checkpointId}" payloadJson is not valid JSON: ${detail}`,
      );
      continue;
    }

    const computedSha256 = await computePayloadSha256Hex(record.payloadJson);
    if (computedSha256 !== record.payloadSha256) {
      recordCorruption(
        candidate,
        'SHA256_CHECKSUM_MISMATCH',
        `Checkpoint "${candidate.checkpointId}" checksum mismatch: expected ${record.payloadSha256.slice(0, 12)}..., computed ${computedSha256.slice(0, 12)}....`,
      );
      continue;
    }

    const recoveredFromFallback = corruptedCheckpointIds.length > 0;
    return {
      ok: true,
      status: recoveredFromFallback ? 'RECOVERED_FROM_FALLBACK' : 'RECOVERED_LATEST',
      checkpoint: record,
      recoveredFromFallback,
      corruptedCheckpointIds,
      corruptionDetails,
      inspectedCount,
      indexWasRebuilt,
    };
  }

  return {
    ok: false,
    status: 'ALL_CHECKPOINTS_CORRUPTED',
    checkpoint: null,
    recoveredFromFallback: false,
    corruptedCheckpointIds,
    corruptionDetails,
    inspectedCount,
    indexWasRebuilt,
  };
}

export async function listLocalCheckpoints(
  store: OfflineKeyValueStorePort,
  projectId: string,
): Promise<readonly LocalCheckpointRecord[]> {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  const prefix = buildProjectCheckpointKeyPrefix(validProjectId);
  const keys = await store.listKeysByPrefix(prefix);
  const records: LocalCheckpointRecord[] = [];

  for (const key of keys) {
    const raw = await store.getItem(key);
    if (raw === null) {
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      const record = parseCheckpointRecordSchema(parsed);
      if (record !== null && record.projectId === validProjectId) {
        records.push(record);
      }
    } catch (err) {
      void err;
    }
  }

  records.sort((a, b) => {
    if (a.revisionSeq !== b.revisionSeq) {
      return a.revisionSeq - b.revisionSeq;
    }
    const isoCmp = a.savedAtIso.localeCompare(b.savedAtIso);
    if (isoCmp !== 0) {
      return isoCmp;
    }
    return a.checkpointId.localeCompare(b.checkpointId);
  });

  return records;
}

export async function markCheckpointCommittedToCloud(
  store: OfflineKeyValueStorePort,
  projectId: string,
  checkpointId: string,
  cloudRevision: number,
): Promise<LocalCheckpointRecord> {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  const validCheckpointId = requireNonEmptyString(checkpointId, 'checkpointId');
  const validCloudRevision = requireSafeIntAtLeast(cloudRevision, 0, 'cloudRevision');

  const key = buildCheckpointStorageKey(validProjectId, validCheckpointId);
  const raw = await store.getItem(key);
  if (raw === null) {
    throw new OfflineStorageError(
      'CHECKPOINT_NOT_FOUND',
      `Checkpoint "${validCheckpointId}" not found for project "${validProjectId}".`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new OfflineStorageError(
      'CHECKPOINT_CORRUPTED',
      `Checkpoint "${validCheckpointId}" could not be parsed: ${detail}`,
    );
  }

  const record = parseCheckpointRecordSchema(parsed);
  if (record === null || record.projectId !== validProjectId) {
    throw new OfflineStorageError(
      'CHECKPOINT_CORRUPTED',
      `Checkpoint "${validCheckpointId}" failed schema validation.`,
    );
  }

  const computedSha256 = await computePayloadSha256Hex(record.payloadJson);
  if (computedSha256 !== record.payloadSha256) {
    throw new OfflineStorageError(
      'CHECKPOINT_CORRUPTED',
      `Checkpoint "${validCheckpointId}" failed SHA-256 verification before cloud commit marking.`,
    );
  }

  const updated: LocalCheckpointRecord = {
    ...record,
    committedToCloud: true,
    baseCloudRevision: validCloudRevision,
  };
  await store.setItem(key, JSON.stringify(updated));
  return updated;
}

export function computeExponentialBackoffDelayMs(
  attempts: number,
  baseDelayMs: number = DEFAULT_BACKOFF_BASE_DELAY_MS,
  maxDelayMs: number = DEFAULT_BACKOFF_MAX_DELAY_MS,
): number {
  if (typeof attempts !== 'number' || !Number.isFinite(attempts) || attempts < 1) {
    throw new OfflineStorageError(
      'INVALID_BACKOFF_INPUT',
      'attempts must be a finite number >= 1.',
    );
  }
  if (typeof baseDelayMs !== 'number' || !Number.isFinite(baseDelayMs) || baseDelayMs <= 0) {
    throw new OfflineStorageError(
      'INVALID_BACKOFF_INPUT',
      'baseDelayMs must be a positive finite number.',
    );
  }
  if (typeof maxDelayMs !== 'number' || !Number.isFinite(maxDelayMs) || maxDelayMs < baseDelayMs) {
    throw new OfflineStorageError(
      'INVALID_BACKOFF_INPUT',
      'maxDelayMs must be a finite number >= baseDelayMs.',
    );
  }
  const exponent = Math.min(Math.floor(attempts) - 1, 30);
  const rawDelay = baseDelayMs * Math.pow(2, exponent);
  return Math.min(rawDelay, maxDelayMs);
}

function parseOfflineSyncMutationSchema(rawObj: unknown): OfflineSyncMutation | null {
  if (!isRecord(rawObj) || rawObj['schemaVersion'] !== 1) {
    return null;
  }
  const mutationId = rawObj['mutationId'];
  const idempotencyKey = rawObj['idempotencyKey'];
  const projectId = rawObj['projectId'];
  const operationKind = rawObj['operationKind'];
  const payloadJson = rawObj['payloadJson'];
  const payloadSha256 = rawObj['payloadSha256'];
  const enqueuedAtIso = rawObj['enqueuedAtIso'];
  const enqueuedSeq = rawObj['enqueuedSeq'];
  const attempts = rawObj['attempts'];
  const maxAttempts = rawObj['maxAttempts'];
  const nextRetryAtMs = rawObj['nextRetryAtMs'];
  const status = rawObj['status'];
  const lastErrorCode = rawObj['lastErrorCode'];
  const lastErrorMessage = rawObj['lastErrorMessage'];
  const serverAckRevision = rawObj['serverAckRevision'];
  const syncedAtIso = rawObj['syncedAtIso'];

  if (
    typeof mutationId !== 'string' ||
    mutationId.trim().length === 0 ||
    typeof idempotencyKey !== 'string' ||
    idempotencyKey.trim().length === 0 ||
    typeof projectId !== 'string' ||
    projectId.trim().length === 0 ||
    typeof operationKind !== 'string' ||
    operationKind.trim().length === 0 ||
    typeof payloadJson !== 'string' ||
    typeof payloadSha256 !== 'string' ||
    !SHA256_HEX_PATTERN.test(payloadSha256) ||
    typeof enqueuedAtIso !== 'string' ||
    enqueuedAtIso.trim().length === 0 ||
    typeof enqueuedSeq !== 'number' ||
    !Number.isSafeInteger(enqueuedSeq) ||
    enqueuedSeq < 1 ||
    typeof attempts !== 'number' ||
    !Number.isSafeInteger(attempts) ||
    attempts < 0 ||
    typeof maxAttempts !== 'number' ||
    !Number.isSafeInteger(maxAttempts) ||
    maxAttempts < 1 ||
    typeof nextRetryAtMs !== 'number' ||
    !Number.isFinite(nextRetryAtMs) ||
    nextRetryAtMs < 0
  ) {
    return null;
  }

  if (status !== 'pending' && status !== 'synced' && status !== 'dead_letter') {
    return null;
  }
  if (lastErrorCode !== null && typeof lastErrorCode !== 'string') {
    return null;
  }
  if (lastErrorMessage !== null && typeof lastErrorMessage !== 'string') {
    return null;
  }
  if (
    serverAckRevision !== null &&
    (typeof serverAckRevision !== 'number' ||
      !Number.isSafeInteger(serverAckRevision) ||
      serverAckRevision < 0)
  ) {
    return null;
  }
  if (syncedAtIso !== null && typeof syncedAtIso !== 'string') {
    return null;
  }

  return {
    schemaVersion: 1,
    mutationId,
    idempotencyKey,
    projectId,
    operationKind,
    payloadJson,
    payloadSha256,
    enqueuedAtIso,
    enqueuedSeq,
    attempts,
    maxAttempts,
    nextRetryAtMs,
    status,
    lastErrorCode,
    lastErrorMessage,
    serverAckRevision,
    syncedAtIso,
  };
}

function parseProjectSyncQueueIndex(
  rawJson: string | null,
  expectedProjectId: string,
): ProjectSyncQueueIndex | null {
  if (rawJson === null) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    void err;
    return null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  if (parsed['schemaVersion'] !== 1 || parsed['projectId'] !== expectedProjectId) {
    return null;
  }
  const nextSeq = parsed['nextSeq'];
  const rawMutationIds = parsed['mutationIds'];
  const rawIdemp = parsed['idempotencyMap'];
  if (
    typeof nextSeq !== 'number' ||
    !Number.isSafeInteger(nextSeq) ||
    nextSeq < 1 ||
    !Array.isArray(rawMutationIds) ||
    !isRecord(rawIdemp)
  ) {
    return null;
  }

  const mutationIds: string[] = [];
  for (const id of rawMutationIds) {
    if (typeof id !== 'string' || id.trim().length === 0) {
      return null;
    }
    mutationIds.push(id);
  }

  const idempotencyMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawIdemp)) {
    if (typeof v !== 'string' || v.trim().length === 0) {
      return null;
    }
    idempotencyMap[k] = v;
  }

  return {
    schemaVersion: 1,
    projectId: expectedProjectId,
    nextSeq,
    mutationIds,
    idempotencyMap,
  };
}

async function loadOrRebuildSyncQueueIndex(
  store: OfflineKeyValueStorePort,
  projectId: string,
): Promise<ProjectSyncQueueIndex> {
  const indexKey = buildProjectSyncIndexKey(projectId);
  const rawIndex = await store.getItem(indexKey);
  const parsed = parseProjectSyncQueueIndex(rawIndex, projectId);
  if (parsed !== null) {
    return parsed;
  }

  const prefix = buildProjectSyncKeyPrefix(projectId);
  const keys = await store.listKeysByPrefix(prefix);
  const mutations: OfflineSyncMutation[] = [];

  for (const key of keys) {
    const raw = await store.getItem(key);
    if (raw === null) {
      continue;
    }
    try {
      const obj: unknown = JSON.parse(raw);
      const mut = parseOfflineSyncMutationSchema(obj);
      if (mut !== null && mut.projectId === projectId) {
        mutations.push(mut);
      }
    } catch (err) {
      void err;
    }
  }

  mutations.sort((a, b) => a.enqueuedSeq - b.enqueuedSeq);

  let maxSeq = 0;
  const mutationIds: string[] = [];
  const idempotencyMap: Record<string, string> = {};
  for (const mut of mutations) {
    if (mut.enqueuedSeq > maxSeq) {
      maxSeq = mut.enqueuedSeq;
    }
    mutationIds.push(mut.mutationId);
    idempotencyMap[mut.idempotencyKey] = mut.mutationId;
  }

  return {
    schemaVersion: 1,
    projectId,
    nextSeq: maxSeq + 1,
    mutationIds,
    idempotencyMap,
  };
}

export async function listOfflineSyncQueue(
  store: OfflineKeyValueStorePort,
  projectId: string,
): Promise<readonly OfflineSyncMutation[]> {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  const index = await loadOrRebuildSyncQueueIndex(store, validProjectId);
  const seen = new Set<string>();
  const mutations: OfflineSyncMutation[] = [];

  for (const mutationId of index.mutationIds) {
    if (seen.has(mutationId)) {
      continue;
    }
    seen.add(mutationId);
    const raw = await store.getItem(buildMutationStorageKey(validProjectId, mutationId));
    if (raw === null) {
      continue;
    }
    try {
      const obj: unknown = JSON.parse(raw);
      const mut = parseOfflineSyncMutationSchema(obj);
      if (mut !== null && mut.projectId === validProjectId) {
        mutations.push(mut);
      }
    } catch (err) {
      void err;
    }
  }

  mutations.sort((a, b) => {
    if (a.enqueuedSeq !== b.enqueuedSeq) {
      return a.enqueuedSeq - b.enqueuedSeq;
    }
    return a.mutationId.localeCompare(b.mutationId);
  });

  return mutations;
}

export async function enqueueOfflineMutation(
  store: OfflineKeyValueStorePort,
  input: EnqueueOfflineMutationInput,
): Promise<EnqueueOfflineMutationResult> {
  const projectId = requireNonEmptyString(input.projectId, 'projectId');
  const idempotencyKey = requireNonEmptyString(input.idempotencyKey, 'idempotencyKey');
  const operationKind = requireNonEmptyString(input.operationKind, 'operationKind');
  const payloadJson = requireValidJsonString(input.payloadJson, 'payloadJson');
  const maxAttempts =
    input.maxAttempts !== undefined
      ? requireSafeIntAtLeast(input.maxAttempts, 1, 'maxAttempts')
      : DEFAULT_SYNC_MAX_ATTEMPTS;
  const initialRetryAtMs = input.initialRetryAtMs ?? 0;
  if (
    typeof initialRetryAtMs !== 'number' ||
    !Number.isFinite(initialRetryAtMs) ||
    initialRetryAtMs < 0
  ) {
    throw new OfflineStorageError(
      'INVALID_INPUT',
      'initialRetryAtMs must be a finite number >= 0.',
    );
  }

  const indexKey = buildProjectSyncIndexKey(projectId);
  const currentIndex = await loadOrRebuildSyncQueueIndex(store, projectId);

  if (hasOwn(currentIndex.idempotencyMap, idempotencyKey)) {
    const existingId = currentIndex.idempotencyMap[idempotencyKey];
    if (existingId !== undefined) {
      const rawExisting = await store.getItem(buildMutationStorageKey(projectId, existingId));
      if (rawExisting !== null) {
        try {
          const parsedObj: unknown = JSON.parse(rawExisting);
          const existingMutation = parseOfflineSyncMutationSchema(parsedObj);
          if (existingMutation !== null && existingMutation.projectId === projectId) {
            const allForProject = await listOfflineSyncQueue(store, projectId);
            const pendingCount = allForProject.filter((m) => m.status === 'pending').length;
            return {
              mutation: existingMutation,
              deduplicated: true,
              existingStatus: existingMutation.status,
              queueDepthForProject: pendingCount,
            };
          }
        } catch (err) {
          void err;
        }
      }
    }
  }

  const payloadSha256 = await computePayloadSha256Hex(payloadJson);
  const enqueuedSeq = currentIndex.nextSeq;
  const mutationId =
    input.mutationId !== undefined
      ? requireNonEmptyString(input.mutationId, 'mutationId')
      : `mut-${String(enqueuedSeq).padStart(6, '0')}-${payloadSha256.slice(0, 10)}`;

  if (currentIndex.mutationIds.includes(mutationId)) {
    throw new OfflineStorageError(
      'INVALID_INPUT',
      `Mutation ID "${mutationId}" already exists for project "${projectId}".`,
    );
  }

  const enqueuedAtIso =
    input.enqueuedAtIso !== undefined
      ? requireNonEmptyString(input.enqueuedAtIso, 'enqueuedAtIso')
      : new Date().toISOString();

  const mutation: OfflineSyncMutation = {
    schemaVersion: 1,
    mutationId,
    idempotencyKey,
    projectId,
    operationKind,
    payloadJson,
    payloadSha256,
    enqueuedAtIso,
    enqueuedSeq,
    attempts: 0,
    maxAttempts,
    nextRetryAtMs: initialRetryAtMs,
    status: 'pending',
    lastErrorCode: null,
    lastErrorMessage: null,
    serverAckRevision: null,
    syncedAtIso: null,
  };

  const nextIdempotencyMap: Record<string, string> = {
    ...currentIndex.idempotencyMap,
    [idempotencyKey]: mutationId,
  };

  const nextIndex: ProjectSyncQueueIndex = {
    schemaVersion: 1,
    projectId,
    nextSeq: enqueuedSeq + 1,
    mutationIds: [...currentIndex.mutationIds, mutationId],
    idempotencyMap: nextIdempotencyMap,
  };

  await commitStoreOps(store, [
    {
      kind: 'put',
      key: buildMutationStorageKey(projectId, mutationId),
      value: JSON.stringify(mutation),
    },
    {
      kind: 'put',
      key: indexKey,
      value: JSON.stringify(nextIndex),
    },
  ]);

  const updatedQueue = await listOfflineSyncQueue(store, projectId);
  const pendingCount = updatedQueue.filter((m) => m.status === 'pending').length;

  return {
    mutation,
    deduplicated: false,
    existingStatus: null,
    queueDepthForProject: pendingCount,
  };
}

export async function flushOfflineSyncQueue(
  store: OfflineKeyValueStorePort,
  transportPort: OfflineSyncTransportPort,
  nowMs: number,
  options?: FlushOfflineSyncQueueOptions,
): Promise<FlushOfflineSyncQueueResult> {
  if (typeof nowMs !== 'number' || !Number.isFinite(nowMs) || nowMs < 0) {
    throw new OfflineStorageError('INVALID_INPUT', 'nowMs must be a finite number >= 0.');
  }

  const baseDelayMs = options?.baseDelayMs ?? DEFAULT_BACKOFF_BASE_DELAY_MS;
  const maxDelayMs = options?.maxDelayMs ?? DEFAULT_BACKOFF_MAX_DELAY_MS;
  computeExponentialBackoffDelayMs(1, baseDelayMs, maxDelayMs);

  const maxMutationsPerFlush =
    options?.maxMutationsPerFlush !== undefined
      ? requireSafeIntAtLeast(options.maxMutationsPerFlush, 1, 'maxMutationsPerFlush')
      : Number.POSITIVE_INFINITY;

  const projectIds: string[] = [];
  if (options?.projectId !== undefined) {
    projectIds.push(requireNonEmptyString(options.projectId, 'projectId'));
  } else {
    const indexKeys = await store.listKeysByPrefix(OFFLINE_SYNC_INDEX_PREFIX);
    const uniqueProjects = new Set<string>();
    for (const indexKey of indexKeys) {
      const decoded = decodeKeySuffix(indexKey, OFFLINE_SYNC_INDEX_PREFIX);
      if (decoded.trim().length > 0) {
        uniqueProjects.add(decoded);
      }
    }
    const sorted = Array.from(uniqueProjects);
    sorted.sort();
    for (const pid of sorted) {
      projectIds.push(pid);
    }
  }

  let attemptedCount = 0;
  let remainingPendingCount = 0;
  const syncedMutationIds: string[] = [];
  const retriedMutationIds: string[] = [];
  const deadLetteredMutationIds: string[] = [];
  const deferredByBackoffIds: string[] = [];
  const blockedBehindHeadIds: string[] = [];

  for (const projectId of projectIds) {
    const allMutations = await listOfflineSyncQueue(store, projectId);
    const pendingMutations = allMutations.filter((m) => m.status === 'pending');

    for (let idx = 0; idx < pendingMutations.length; idx += 1) {
      const current = pendingMutations[idx];
      if (current === undefined) {
        continue;
      }

      if (attemptedCount >= maxMutationsPerFlush) {
        remainingPendingCount += pendingMutations.length - idx;
        break;
      }

      if (current.nextRetryAtMs > nowMs) {
        deferredByBackoffIds.push(current.mutationId);
        for (let tail = idx + 1; tail < pendingMutations.length; tail += 1) {
          const blocked = pendingMutations[tail];
          if (blocked !== undefined) {
            blockedBehindHeadIds.push(blocked.mutationId);
          }
        }
        remainingPendingCount += pendingMutations.length - idx;
        break;
      }

      const mutationKey = buildMutationStorageKey(projectId, current.mutationId);
      const computedSha256 = await computePayloadSha256Hex(current.payloadJson);
      if (computedSha256 !== current.payloadSha256) {
        const corruptedDeadLetter: OfflineSyncMutation = {
          ...current,
          status: 'dead_letter',
          lastErrorCode: 'LOCAL_PAYLOAD_CORRUPTED',
          lastErrorMessage:
            'Queued mutation payload failed SHA-256 verification before cloud transmission.',
        };
        await store.setItem(mutationKey, JSON.stringify(corruptedDeadLetter));
        deadLetteredMutationIds.push(current.mutationId);
        for (let tail = idx + 1; tail < pendingMutations.length; tail += 1) {
          const blocked = pendingMutations[tail];
          if (blocked !== undefined) {
            blockedBehindHeadIds.push(blocked.mutationId);
          }
        }
        remainingPendingCount += pendingMutations.length - (idx + 1);
        break;
      }

      attemptedCount += 1;

      let outcome: SyncTransportResult;
      try {
        outcome = await transportPort.sendMutation(current);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        outcome = {
          kind: 'transient_error',
          errorCode: 'TRANSPORT_EXCEPTION',
          message,
        };
      }

      if (outcome.kind === 'acked' && outcome.acknowledged === true) {
        const synced: OfflineSyncMutation = {
          ...current,
          attempts: current.attempts + 1,
          status: 'synced',
          lastErrorCode: null,
          lastErrorMessage: null,
          serverAckRevision: outcome.serverRevision ?? null,
          syncedAtIso: outcome.serverTimestampIso ?? new Date(nowMs).toISOString(),
        };
        await store.setItem(mutationKey, JSON.stringify(synced));
        syncedMutationIds.push(current.mutationId);
        continue;
      }

      if (outcome.kind === 'permanent_rejection') {
        const rejected: OfflineSyncMutation = {
          ...current,
          attempts: current.attempts + 1,
          status: 'dead_letter',
          lastErrorCode: outcome.errorCode,
          lastErrorMessage: outcome.message,
        };
        await store.setItem(mutationKey, JSON.stringify(rejected));
        deadLetteredMutationIds.push(current.mutationId);
        for (let tail = idx + 1; tail < pendingMutations.length; tail += 1) {
          const blocked = pendingMutations[tail];
          if (blocked !== undefined) {
            blockedBehindHeadIds.push(blocked.mutationId);
          }
        }
        remainingPendingCount += pendingMutations.length - (idx + 1);
        break;
      }

      const errorCode =
        outcome.kind === 'transient_error' ? outcome.errorCode : 'UNCONFIRMED_SERVER_ACK';
      const errorMessage =
        outcome.kind === 'transient_error'
          ? outcome.message
          : 'Server response omitted explicit acknowledged=true confirmation.';
      const nextAttempts = current.attempts + 1;

      if (nextAttempts >= current.maxAttempts) {
        const deadLettered: OfflineSyncMutation = {
          ...current,
          attempts: nextAttempts,
          status: 'dead_letter',
          lastErrorCode: errorCode,
          lastErrorMessage: errorMessage,
        };
        await store.setItem(mutationKey, JSON.stringify(deadLettered));
        deadLetteredMutationIds.push(current.mutationId);
        for (let tail = idx + 1; tail < pendingMutations.length; tail += 1) {
          const blocked = pendingMutations[tail];
          if (blocked !== undefined) {
            blockedBehindHeadIds.push(blocked.mutationId);
          }
        }
        remainingPendingCount += pendingMutations.length - (idx + 1);
        break;
      }

      const backoffDelayMs = computeExponentialBackoffDelayMs(
        nextAttempts,
        baseDelayMs,
        maxDelayMs,
      );
      const retryAfterMs =
        outcome.kind === 'transient_error' &&
        outcome.retryAfterMs !== undefined &&
        Number.isFinite(outcome.retryAfterMs) &&
        outcome.retryAfterMs > 0
          ? Math.min(outcome.retryAfterMs, maxDelayMs)
          : 0;
      const effectiveDelayMs = Math.max(backoffDelayMs, retryAfterMs);

      const retried: OfflineSyncMutation = {
        ...current,
        attempts: nextAttempts,
        nextRetryAtMs: nowMs + effectiveDelayMs,
        status: 'pending',
        lastErrorCode: errorCode,
        lastErrorMessage: errorMessage,
      };
      await store.setItem(mutationKey, JSON.stringify(retried));
      retriedMutationIds.push(current.mutationId);
      for (let tail = idx + 1; tail < pendingMutations.length; tail += 1) {
        const blocked = pendingMutations[tail];
        if (blocked !== undefined) {
          blockedBehindHeadIds.push(blocked.mutationId);
        }
      }
      remainingPendingCount += pendingMutations.length - idx;
      break;
    }
  }

  return {
    executedAtMs: nowMs,
    attemptedCount,
    syncedMutationIds,
    retriedMutationIds,
    deadLetteredMutationIds,
    deferredByBackoffIds,
    blockedBehindHeadIds,
    remainingPendingCount,
  };
}

export async function requeueDeadLetterMutation(
  store: OfflineKeyValueStorePort,
  projectId: string,
  mutationId: string,
  nowMs: number,
): Promise<OfflineSyncMutation> {
  const validProjectId = requireNonEmptyString(projectId, 'projectId');
  const validMutationId = requireNonEmptyString(mutationId, 'mutationId');
  if (typeof nowMs !== 'number' || !Number.isFinite(nowMs) || nowMs < 0) {
    throw new OfflineStorageError('INVALID_INPUT', 'nowMs must be a finite number >= 0.');
  }

  const key = buildMutationStorageKey(validProjectId, validMutationId);
  const raw = await store.getItem(key);
  if (raw === null) {
    throw new OfflineStorageError(
      'MUTATION_NOT_FOUND',
      `Mutation "${validMutationId}" not found for project "${validProjectId}".`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new OfflineStorageError(
      'MUTATION_NOT_FOUND',
      `Mutation "${validMutationId}" could not be parsed: ${detail}`,
    );
  }

  const record = parseOfflineSyncMutationSchema(parsed);
  if (record === null || record.projectId !== validProjectId) {
    throw new OfflineStorageError(
      'MUTATION_NOT_FOUND',
      `Mutation "${validMutationId}" failed schema validation.`,
    );
  }

  if (record.status !== 'dead_letter') {
    throw new OfflineStorageError(
      'MUTATION_NOT_DEAD_LETTER',
      `Mutation "${validMutationId}" has status "${record.status}" and cannot be requeued from dead_letter.`,
    );
  }

  const requeued: OfflineSyncMutation = {
    ...record,
    attempts: 0,
    nextRetryAtMs: nowMs,
    status: 'pending',
    lastErrorCode: null,
    lastErrorMessage: null,
  };

  await store.setItem(key, JSON.stringify(requeued));
  return requeued;
}

export function reconcileOfflineVsCloudRevision(
  input: ReconcileOfflineVsCloudInput,
): ReconcileOfflineVsCloudResult {
  const localBaseCloudRevision = requireSafeIntAtLeast(
    input.localBaseCloudRevision,
    0,
    'localBaseCloudRevision',
  );
  const remoteCloudRevision = requireSafeIntAtLeast(
    input.remoteCloudRevision,
    0,
    'remoteCloudRevision',
  );
  if (typeof input.localDirty !== 'boolean') {
    throw new OfflineStorageError('INVALID_INPUT', 'localDirty must be a boolean.');
  }
  const pendingMutationCount =
    input.pendingMutationCount !== undefined
      ? requireSafeIntAtLeast(input.pendingMutationCount, 0, 'pendingMutationCount')
      : 0;

  const effectiveLocalDirty = input.localDirty || pendingMutationCount > 0;
  const revisionDelta = remoteCloudRevision - localBaseCloudRevision;

  if (remoteCloudRevision < localBaseCloudRevision) {
    return {
      verdict: 'THREE_WAY_CONFLICT_REQUIRES_MERGE',
      reasonCode: 'REMOTE_REVISION_REGRESSED',
      recommendedAction: 'OPEN_THREE_WAY_MERGE_WORKFLOW',
      canAutoApply: false,
      requiresUserMerge: true,
      silentOverwritePermitted: false,
      revisionDelta,
      localBaseCloudRevision,
      remoteCloudRevision,
      effectiveLocalDirty,
      explanation:
        'Cloud revision regressed behind the local base revision; explicit three-way merge is required to protect offline field work.',
    };
  }

  if (remoteCloudRevision === localBaseCloudRevision) {
    if (!effectiveLocalDirty) {
      return {
        verdict: 'ALREADY_IN_SYNC',
        reasonCode: 'REVISIONS_MATCH_AND_CLEAN',
        recommendedAction: 'NOOP_KEEP_CURRENT',
        canAutoApply: true,
        requiresUserMerge: false,
        silentOverwritePermitted: false,
        revisionDelta: 0,
        localBaseCloudRevision,
        remoteCloudRevision,
        effectiveLocalDirty: false,
        explanation:
          'Local workspace and cloud head share the exact same revision with no pending local modifications.',
      };
    }

    return {
      verdict: 'FAST_FORWARD_PUSH',
      reasonCode: 'LOCAL_AHEAD_OF_MATCHING_CLOUD_BASE',
      recommendedAction: 'PUSH_LOCAL_MUTATIONS',
      canAutoApply: true,
      requiresUserMerge: false,
      silentOverwritePermitted: false,
      revisionDelta: 0,
      localBaseCloudRevision,
      remoteCloudRevision,
      effectiveLocalDirty: true,
      explanation:
        'Cloud head still matches the local base revision; offline changes can fast-forward push safely.',
    };
  }

  if (!effectiveLocalDirty) {
    return {
      verdict: 'FAST_FORWARD_PULL',
      reasonCode: 'CLOUD_AHEAD_AND_LOCAL_CLEAN',
      recommendedAction: 'PULL_REMOTE_SNAPSHOT',
      canAutoApply: true,
      requiresUserMerge: false,
      silentOverwritePermitted: false,
      revisionDelta,
      localBaseCloudRevision,
      remoteCloudRevision,
      effectiveLocalDirty: false,
      explanation:
        'Cloud advanced ahead of a clean local base; workspace can fast-forward pull without losing local edits.',
    };
  }

  return {
    verdict: 'THREE_WAY_CONFLICT_REQUIRES_MERGE',
    reasonCode: 'CONCURRENT_LOCAL_AND_CLOUD_EDITS',
    recommendedAction: 'OPEN_THREE_WAY_MERGE_WORKFLOW',
    canAutoApply: false,
    requiresUserMerge: true,
    silentOverwritePermitted: false,
    revisionDelta,
    localBaseCloudRevision,
    remoteCloudRevision,
    effectiveLocalDirty: true,
    explanation:
      'Both cloud and offline workspace diverged from the common base revision; silent overwrite is blocked and three-way merge is required.',
  };
}
