// AGPL-3.0-only — Ultra-light synchronous localStorage snapshot reader for instant zero-bloat boot.

import type { TwinProjectSnapshot, VerticalDomainId } from '../contracts/types.ts';

export type WorkspaceSaveStatus = 'unsaved_demo' | 'saving' | 'saved_local' | 'saved_cloud';

export const LOCAL_SNAPSHOT_STORAGE_PREFIX = 'ecbyts_zero_snapshot_v1:';
export const ACTIVE_SNAPSHOT_STORAGE_KEY = 'ecbyts_zero_active_snapshot_v1';

const ALLOWED_VERTICAL_SET: ReadonlySet<string> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidTwinProjectSnapshot(value: unknown): value is TwinProjectSnapshot {
  if (!isPlainObject(value)) return false;
  return (
    typeof value['projectId'] === 'string' &&
    value['projectId'].trim().length > 0 &&
    typeof value['title'] === 'string' &&
    value['title'].trim().length > 0 &&
    typeof value['vertical'] === 'string' &&
    ALLOWED_VERTICAL_SET.has(value['vertical']) &&
    typeof value['crsEpsg'] === 'number' &&
    Number.isFinite(value['crsEpsg']) &&
    Array.isArray(value['elements']) &&
    Array.isArray(value['observations']) &&
    Array.isArray(value['conditions']) &&
    Array.isArray(value['ghgInputs']) &&
    Array.isArray(value['lcaInputs'])
  );
}

export const LAST_AUTHENTICATED_EMAIL_KEY = 'ecbyts.lastAuthenticatedEmail.v1';
export const LEGACY_SNAPSHOT_OWNER_KEY = 'ecbyts.snapshot.legacy-owner.v2';
let verifiedOwner: string | null = null;
let writeOwner: string | null = null;

export function setVerifiedSnapshotOwner(email: string | null, retainGuestRead = false): void {
  writeOwner = email?.trim().toLowerCase() || null;
  if (!retainGuestRead || verifiedOwner !== null) verifiedOwner = writeOwner;
}

export function snapshotWriteOwner(owner = writeOwner): string | null {
  return snapshotOwner(owner);
}

export function snapshotOwner(owner = verifiedOwner): string | null {
  return owner?.trim().toLowerCase() || null;
}

export function snapshotStorageKey(vertical: VerticalDomainId, owner: string | null, projectId?: string): string {
  return 'ecbyts.snapshot.v2:' + JSON.stringify([owner, vertical, projectId ?? null]);
}

export function storedProjectSelection(key: string): string | null {
  try {
    const selected = globalThis.sessionStorage?.getItem(key);
    if (selected) return selected;
  } catch { /* Storage can be restricted independently in each browser. */ }
  try { return globalThis.localStorage?.getItem(key) || null; } catch { return null; }
}

export function rememberProjectSelection(key: string, id: string): void {
  try { globalThis.sessionStorage?.setItem(key, id); } catch { /* The IDB pointer is still usable. */ }
  try { globalThis.localStorage?.setItem(key, id); } catch { /* Storage quota may be exhausted. */ }
}

export function canReadLegacySnapshots(owner: string | null): boolean {
  try {
    const store = globalThis.localStorage;
    if (!store) return false;
    const fence = store.getItem(LEGACY_SNAPSHOT_OWNER_KEY);
    if (fence !== null) return fence === JSON.stringify(owner);
    return (store.getItem(LAST_AUTHENTICATED_EMAIL_KEY)?.trim().toLowerCase() || null) === owner;
  } catch { return false; }
}

export interface ProjectSnapshotRecord {
  readonly revision: string;
  readonly pendingOn?: string | null;
  readonly legacy?: true;
  readonly snapshot: TwinProjectSnapshot;
}

const observedRevisions = new Map<string, string | null>();
const conflictingProjects = new Set<string>();

export function hasProjectSaveConflict(vertical: VerticalDomainId, projectId: string, owner = writeOwner): boolean {
  return conflictingProjects.has(snapshotStorageKey(vertical, snapshotOwner(owner), projectId));
}

export function observeSnapshot(key: string, record: ProjectSnapshotRecord | null): TwinProjectSnapshot | null {
  observedRevisions.set(key, record?.revision ?? null);
  conflictingProjects.delete(key);
  return record?.snapshot ?? null;
}

export function decodeSnapshotRecord(value: unknown, vertical: VerticalDomainId, id?: string): ProjectSnapshotRecord | null {
  const wrapped = isPlainObject(value) && typeof value.revision === 'string';
  const snapshot = wrapped ? value.snapshot : value;
  if (!isValidTwinProjectSnapshot(snapshot) || snapshot.vertical !== vertical ||
      (id !== undefined && id !== snapshot.projectId)) return null;
  if (!wrapped) return { revision: JSON.stringify(snapshot), snapshot, legacy: true };
  const pendingOn = value.pendingOn;
  return { revision: value.revision as string, snapshot,
    ...(pendingOn === null || typeof pendingOn === 'string' ? { pendingOn } : {}) };
}

export function readStoredRecord(key: string, vertical: VerticalDomainId, id?: string): ProjectSnapshotRecord | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? decodeSnapshotRecord(JSON.parse(raw), vertical, id) : null;
  } catch { return null; }
}

export function legacyLocalRecord(vertical: VerticalDomainId, id: string | undefined, owner: string | null): ProjectSnapshotRecord | null {
  return canReadLegacySnapshots(owner) ? readStoredRecord(ACTIVE_SNAPSHOT_STORAGE_KEY, vertical, id) ??
    readStoredRecord(LOCAL_SNAPSHOT_STORAGE_PREFIX + vertical, vertical, id) : null;
}

export function prepareSnapshotRecord(
  key: string, snapshot: TwinProjectSnapshot, current: ProjectSnapshotRecord | null,
): ProjectSnapshotRecord | null {
  const base = observedRevisions.get(key);
  if (current && JSON.stringify(current.snapshot) === JSON.stringify(snapshot)) return current;
  if ((current && current.revision !== base) || (!current && base)) {
    conflictingProjects.add(key);
    return null;
  }
  return { revision: crypto.randomUUID(), snapshot,
    pendingOn: current?.pendingOn !== undefined ? current.pendingOn : current?.revision ?? null };
}

export function writeLocalRecord(
  key: string, pointer: string, record: ProjectSnapshotRecord,
): boolean {
  try {
    const store = globalThis.localStorage;
    if (!store) return false;
    store.setItem(key, JSON.stringify(record));
    rememberProjectSelection(pointer, record.snapshot.projectId);
    observeSnapshot(key, record);
    return true;
  } catch { return false; }
}

export function writeSavedProjectSnapshotSync(
  vertical: VerticalDomainId, snapshot: TwinProjectSnapshot, owner = writeOwner,
): boolean {
  if (snapshot.vertical !== vertical || !snapshot.projectId) return false;
  const subject = snapshotOwner(owner);
  const key = snapshotStorageKey(vertical, subject, snapshot.projectId);
  const current = readStoredRecord(key, vertical, snapshot.projectId) ??
    legacyLocalRecord(vertical, snapshot.projectId, subject);
  // The async path can compare against a revision which exists only in IndexedDB.
  if (!current && observedRevisions.get(key)) return false;
  const record = prepareSnapshotRecord(key, snapshot, current);
  return record !== null && writeLocalRecord(key, snapshotStorageKey(vertical, subject), record);
}

export function readSavedProjectSnapshotSync(
  vertical: VerticalDomainId, projectId?: string, owner = verifiedOwner,
): TwinProjectSnapshot | null {
  const subject = snapshotOwner(owner);
  const id = projectId ?? storedProjectSelection(snapshotStorageKey(vertical, subject)) ?? undefined;
  const record = (id ? readStoredRecord(snapshotStorageKey(vertical, subject, id), vertical, id) : null) ??
    legacyLocalRecord(vertical, id, subject);
  return record ? observeSnapshot(snapshotStorageKey(vertical, subject, record.snapshot.projectId), record) : null;
}
