// AGPL-3.0-only — Clean-room Persistent Multi-Key Tabs, Soft-Delete Trash with Undo & In-App Notifications / Novidades Engine.

/**
 * Workspace resilience and user-safety engine for ecbyts-zero:
 *  - Persistent Multi-Key Tabs across page reloads (F5), schema v1, max 16 tabs, pin protection
 *  - Soft-Delete Trash Bin with deterministic undo tokens (`undoId`), 30-day retention & max 100 items
 *  - In-App Notifications and layman-friendly pt-BR "Novidades" feed with safe persistence
 *
 * Pure browser- and Node 22-compatible TypeScript with zero `node:*` or `window.*` dependencies.
 */

export interface KeyValueStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const KEY_TABS_STORAGE_KEY = 'ecbyts_zero_open_key_tabs_v1';
export const KEY_TABS_SCHEMA_VERSION = 'v1' as const;
export const MAX_OPEN_KEY_TABS = 16;

export const TRASH_STORAGE_KEY = 'ecbyts_zero_soft_delete_trash_v1';
export const TRASH_SCHEMA_VERSION = 'v1' as const;
export const DEFAULT_TRASH_RETENTION_DAYS = 30;
export const MAX_TRASH_ITEMS = 100;
export const DEFAULT_UNDO_TOAST_DURATION_MS = 8000;

export const NOTIFICATIONS_STORAGE_KEY = 'ecbyts_zero_notifications_v1';
export const NOTIFICATIONS_SCHEMA_VERSION = 'v1' as const;
export const MAX_NOTIFICATION_ITEMS = 60;

const MS_PER_DAY = 86_400_000;

export function createMemoryStorage(
  initialEntries?: Readonly<Record<string, string>>,
): KeyValueStorageLike {
  const store = new Map<string, string>();
  if (initialEntries) {
    for (const [key, value] of Object.entries(initialEntries)) {
      store.set(key, value);
    }
  }
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

const FALLBACK_MEMORY_STORAGE: KeyValueStorageLike = createMemoryStorage();

export function resolveSafeStorage(overrideStorage?: KeyValueStorageLike): KeyValueStorageLike {
  if (overrideStorage) {
    return overrideStorage;
  }
  try {
    const candidate = (globalThis as { readonly localStorage?: unknown }).localStorage;
    if (
      candidate !== null &&
      typeof candidate === 'object' &&
      typeof (candidate as KeyValueStorageLike).getItem === 'function' &&
      typeof (candidate as KeyValueStorageLike).setItem === 'function' &&
      typeof (candidate as KeyValueStorageLike).removeItem === 'function'
    ) {
      return candidate as KeyValueStorageLike;
    }
  } catch (err) {
    void err;
  }
  return FALLBACK_MEMORY_STORAGE;
}

function safeReadStorage(storage: KeyValueStorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch (err) {
    void err;
    return null;
  }
}

function safeWriteStorage(storage: KeyValueStorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch (err) {
    void err;
    return false;
  }
}

function fnv1aHex32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function parseSafeIsoTimestamp(iso: string | undefined, fallbackIso: string): string {
  if (typeof iso === 'string' && iso.trim().length > 0 && !Number.isNaN(Date.parse(iso))) {
    return iso.trim();
  }
  return fallbackIso;
}

function sanitizeShortText(value: unknown, fallback: string, maxLen = 120): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return fallback;
  }
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

// ---------------------------------------------------------------------------
// 1. Persistent Multi-Key Tabs across F5
// ---------------------------------------------------------------------------

export interface OpenKeyTabRecord {
  readonly id: string;
  readonly title: string;
  readonly vertical: string;
  readonly presetId: string;
  readonly sha256Short: string;
  readonly lastOpenedIso: string;
  readonly dirty: boolean;
  readonly pinned: boolean;
  readonly elementCount: number;
  readonly badgeColor: string;
}

export interface PersistedKeyTabsEnvelope {
  readonly schemaVersion: typeof KEY_TABS_SCHEMA_VERSION;
  readonly activeTabId: string | null;
  readonly savedAtIso: string;
  readonly tabs: readonly OpenKeyTabRecord[];
}

export interface SavePersistedKeyTabsOptions {
  readonly activeTabId?: string | null;
  readonly storage?: KeyValueStorageLike;
  readonly nowIso?: string;
  readonly maxTabs?: number;
}

export interface UpsertKeyTabOptions {
  readonly maxTabs?: number;
}

export interface CloseKeyTabResult {
  readonly tabs: readonly OpenKeyTabRecord[];
  readonly closedTab: OpenKeyTabRecord | null;
  readonly nextActiveTabId: string | null;
}

const DEFAULT_TAB_BADGE_COLOR = '#24c4c2';

function sanitizeKeyTabRecord(raw: unknown, fallbackIso: string): OpenKeyTabRecord | null {
  if (raw === null || typeof raw !== 'object') {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  const id = sanitizeShortText(rec.id, '', 96);
  if (id.length === 0) {
    return null;
  }
  const title = sanitizeShortText(rec.title, 'Chave sem título', 120);
  const vertical = sanitizeShortText(rec.vertical, 'contaminated_sites', 64);
  const presetId = sanitizeShortText(rec.presetId, 'default', 80);
  const sha256Short = sanitizeShortText(rec.sha256Short, '00000000', 24);
  const lastOpenedIso = parseSafeIsoTimestamp(
    typeof rec.lastOpenedIso === 'string' ? rec.lastOpenedIso : undefined,
    fallbackIso,
  );
  const dirty = rec.dirty === true;
  const pinned = rec.pinned === true;
  const rawCount = rec.elementCount;
  const elementCount =
    typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount >= 0
      ? Math.floor(rawCount)
      : 0;
  const badgeColor = sanitizeShortText(rec.badgeColor, DEFAULT_TAB_BADGE_COLOR, 32);

  return Object.freeze({
    id,
    title,
    vertical,
    presetId,
    sha256Short,
    lastOpenedIso,
    dirty,
    pinned,
    elementCount,
    badgeColor,
  });
}

function orderTabsPinnedFirst(tabs: readonly OpenKeyTabRecord[]): readonly OpenKeyTabRecord[] {
  const pinned: OpenKeyTabRecord[] = [];
  const regular: OpenKeyTabRecord[] = [];
  for (const tab of tabs) {
    if (tab.pinned) {
      pinned.push(tab);
    } else {
      regular.push(tab);
    }
  }
  return Object.freeze([...pinned, ...regular]);
}

function enforceKeyTabLimit(
  tabs: readonly OpenKeyTabRecord[],
  maxTabs: number,
  protectedId?: string,
): readonly OpenKeyTabRecord[] {
  const safeLimit = Number.isFinite(maxTabs) && maxTabs >= 1 ? Math.floor(maxTabs) : MAX_OPEN_KEY_TABS;
  const working = [...tabs];

  while (working.length > safeLimit) {
    let evictIndex = -1;
    let oldestTime = Number.POSITIVE_INFINITY;

    // First pass: evict the least-recently-opened unpinned tab (never evicting protectedId).
    for (let i = 0; i < working.length; i += 1) {
      const candidate = working[i];
      if (!candidate || candidate.pinned || candidate.id === protectedId) {
        continue;
      }
      const ts = Date.parse(candidate.lastOpenedIso);
      const rank = Number.isNaN(ts) ? 0 : ts;
      if (rank < oldestTime) {
        oldestTime = rank;
        evictIndex = i;
      }
    }

    // Fallback pass if every remaining tab is pinned: evict oldest non-protected tab.
    if (evictIndex === -1) {
      oldestTime = Number.POSITIVE_INFINITY;
      for (let i = 0; i < working.length; i += 1) {
        const candidate = working[i];
        if (!candidate || candidate.id === protectedId) {
          continue;
        }
        const ts = Date.parse(candidate.lastOpenedIso);
        const rank = Number.isNaN(ts) ? 0 : ts;
        if (rank < oldestTime) {
          oldestTime = rank;
          evictIndex = i;
        }
      }
    }

    if (evictIndex === -1) {
      evictIndex = working.length - 1;
    }
    working.splice(evictIndex, 1);
  }

  return orderTabsPinnedFirst(working);
}

export function loadPersistedKeyTabs(storage?: KeyValueStorageLike): PersistedKeyTabsEnvelope {
  const resolved = resolveSafeStorage(storage);
  const nowIso = new Date().toISOString();
  const emptyEnvelope: PersistedKeyTabsEnvelope = Object.freeze({
    schemaVersion: KEY_TABS_SCHEMA_VERSION,
    activeTabId: null,
    savedAtIso: nowIso,
    tabs: Object.freeze([]),
  });

  const raw = safeReadStorage(resolved, KEY_TABS_STORAGE_KEY);
  if (!raw) {
    return emptyEnvelope;
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed === null || typeof parsed !== 'object' || parsed.schemaVersion !== KEY_TABS_SCHEMA_VERSION) {
      return emptyEnvelope;
    }

    const rawTabs = Array.isArray(parsed.tabs) ? parsed.tabs : [];
    const seenIds = new Set<string>();
    const cleanTabs: OpenKeyTabRecord[] = [];
    for (const item of rawTabs) {
      const sanitized = sanitizeKeyTabRecord(item, nowIso);
      if (sanitized && !seenIds.has(sanitized.id)) {
        seenIds.add(sanitized.id);
        cleanTabs.push(sanitized);
      }
    }

    const bounded = enforceKeyTabLimit(cleanTabs, MAX_OPEN_KEY_TABS);
    const requestedActiveId = typeof parsed.activeTabId === 'string' ? parsed.activeTabId.trim() : null;
    const activeTabId =
      requestedActiveId && bounded.some((tab) => tab.id === requestedActiveId)
        ? requestedActiveId
        : (bounded[0]?.id ?? null);
    const savedAtIso = parseSafeIsoTimestamp(
      typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : undefined,
      nowIso,
    );

    return Object.freeze({
      schemaVersion: KEY_TABS_SCHEMA_VERSION,
      activeTabId,
      savedAtIso,
      tabs: bounded,
    });
  } catch (err) {
    void err;
    return emptyEnvelope;
  }
}

export function savePersistedKeyTabs(
  tabs: readonly OpenKeyTabRecord[],
  options?: SavePersistedKeyTabsOptions,
): PersistedKeyTabsEnvelope {
  const resolved = resolveSafeStorage(options?.storage);
  const nowIso = parseSafeIsoTimestamp(options?.nowIso, new Date().toISOString());
  const maxTabs = options?.maxTabs ?? MAX_OPEN_KEY_TABS;

  const seenIds = new Set<string>();
  const cleanTabs: OpenKeyTabRecord[] = [];
  for (const tab of tabs) {
    const sanitized = sanitizeKeyTabRecord(tab, nowIso);
    if (sanitized && !seenIds.has(sanitized.id)) {
      seenIds.add(sanitized.id);
      cleanTabs.push(sanitized);
    }
  }

  const bounded = enforceKeyTabLimit(cleanTabs, maxTabs, options?.activeTabId ?? undefined);
  const requestedActive = options?.activeTabId ?? null;
  const activeTabId =
    requestedActive && bounded.some((tab) => tab.id === requestedActive)
      ? requestedActive
      : (bounded[0]?.id ?? null);

  const envelope: PersistedKeyTabsEnvelope = Object.freeze({
    schemaVersion: KEY_TABS_SCHEMA_VERSION,
    activeTabId,
    savedAtIso: nowIso,
    tabs: bounded,
  });

  safeWriteStorage(resolved, KEY_TABS_STORAGE_KEY, JSON.stringify(envelope));
  return envelope;
}

export function upsertKeyTab(
  tabs: readonly OpenKeyTabRecord[],
  incoming: OpenKeyTabRecord,
  options?: UpsertKeyTabOptions,
): readonly OpenKeyTabRecord[] {
  const nowIso = new Date().toISOString();
  const sanitized = sanitizeKeyTabRecord(incoming, nowIso);
  if (!sanitized) {
    return orderTabsPinnedFirst(tabs);
  }

  const maxTabs = options?.maxTabs ?? MAX_OPEN_KEY_TABS;
  const existingIndex = tabs.findIndex((item) => item.id === sanitized.id);

  let nextList: OpenKeyTabRecord[];
  if (existingIndex >= 0) {
    nextList = tabs.map((item, idx) => (idx === existingIndex ? sanitized : item));
  } else {
    nextList = [...tabs, sanitized];
  }

  return enforceKeyTabLimit(nextList, maxTabs, sanitized.id);
}

export function closeKeyTab(
  tabs: readonly OpenKeyTabRecord[],
  tabId: string,
  currentActiveTabId?: string | null,
): CloseKeyTabResult {
  const index = tabs.findIndex((item) => item.id === tabId);
  if (index === -1) {
    return Object.freeze({
      tabs: Object.freeze([...tabs]),
      closedTab: null,
      nextActiveTabId: currentActiveTabId ?? (tabs[0]?.id ?? null),
    });
  }

  const closedTab = tabs[index] ?? null;
  const remaining = tabs.filter((item) => item.id !== tabId);

  let nextActiveTabId: string | null = currentActiveTabId ?? null;
  if (nextActiveTabId === null || nextActiveTabId === tabId || !remaining.some((t) => t.id === nextActiveTabId)) {
    const fallbackNeighbor = remaining[Math.min(index, remaining.length - 1)] ?? remaining[0] ?? null;
    nextActiveTabId = fallbackNeighbor ? fallbackNeighbor.id : null;
  }

  return Object.freeze({
    tabs: Object.freeze(remaining),
    closedTab,
    nextActiveTabId,
  });
}

export function pinKeyTab(
  tabs: readonly OpenKeyTabRecord[],
  tabId: string,
  pinned?: boolean,
): readonly OpenKeyTabRecord[] {
  const updated = tabs.map((tab) => {
    if (tab.id !== tabId) {
      return tab;
    }
    const nextPinned = typeof pinned === 'boolean' ? pinned : !tab.pinned;
    return Object.freeze({
      ...tab,
      pinned: nextPinned,
    });
  });

  return orderTabsPinnedFirst(updated);
}

// ---------------------------------------------------------------------------
// 2. Soft-Delete Trash Bin with Undo
// ---------------------------------------------------------------------------

export type TrashEntityKind = 'element' | 'observation' | 'preset' | 'key_tab';

export const TRASH_ENTITY_KIND_LABELS_PT_BR: Readonly<Record<TrashEntityKind, string>> =
  Object.freeze({
    element: 'Elemento 3D',
    observation: 'Amostra analítica',
    preset: 'Pacote de regras (Preset)',
    key_tab: 'Aba de chave .ecbt',
  });

export interface TrashItemRecord<TPayload = unknown> {
  readonly undoId: string;
  readonly entityKind: TrashEntityKind;
  readonly entityId: string;
  readonly labelPtBr: string;
  readonly summaryPtBr: string;
  readonly deletedAtIso: string;
  readonly expiresAtIso: string;
  readonly payload: TPayload;
  readonly sourceContext?: string;
}

export interface SoftDeleteItemInput<TPayload = unknown> {
  readonly entityKind: TrashEntityKind;
  readonly entityId: string;
  readonly labelPtBr: string;
  readonly summaryPtBr?: string;
  readonly payload: TPayload;
  readonly sourceContext?: string;
}

export interface SoftDeleteOptions {
  readonly nowIso?: string;
  readonly retentionDays?: number;
  readonly maxItems?: number;
  readonly toastDurationMs?: number;
}

export interface UndoToastPayload {
  readonly undoId: string;
  readonly entityKind: TrashEntityKind;
  readonly entityId: string;
  readonly messagePtBr: string;
  readonly actionLabelPtBr: string;
  readonly durationMs: number;
  readonly createdAtIso: string;
}

export interface SoftDeleteResult<TPayload = unknown> {
  readonly trash: readonly TrashItemRecord[];
  readonly item: TrashItemRecord<TPayload>;
  readonly toast: UndoToastPayload;
}

export interface RestoreTrashItemResult {
  readonly trash: readonly TrashItemRecord[];
  readonly restored: TrashItemRecord | null;
}

export interface PurgeExpiredTrashResult {
  readonly trash: readonly TrashItemRecord[];
  readonly purgedCount: number;
  readonly purgedUndoIds: readonly string[];
}

export function buildUndoToastPayload(
  item: TrashItemRecord,
  options?: { readonly durationMs?: number },
): UndoToastPayload {
  const durationMs =
    typeof options?.durationMs === 'number' &&
    Number.isFinite(options.durationMs) &&
    options.durationMs >= 1500
      ? Math.floor(options.durationMs)
      : DEFAULT_UNDO_TOAST_DURATION_MS;
  const kindLabel = TRASH_ENTITY_KIND_LABELS_PT_BR[item.entityKind];

  return Object.freeze({
    undoId: item.undoId,
    entityKind: item.entityKind,
    entityId: item.entityId,
    messagePtBr: `${kindLabel} "${item.labelPtBr}" movido para a Lixeira. Clique em Desfazer para restaurar agora.`,
    actionLabelPtBr: 'Desfazer',
    durationMs,
    createdAtIso: item.deletedAtIso,
  });
}

function buildDeterministicUndoId(
  existingTrash: readonly TrashItemRecord[],
  entityKind: TrashEntityKind,
  entityId: string,
  deletedAtIso: string,
): string {
  const digest = fnv1aHex32(`${entityKind}|${entityId}|${deletedAtIso}`);
  const baseId = `undo_${entityKind}_${digest}`;
  const existingIds = new Set(existingTrash.map((item) => item.undoId));
  if (!existingIds.has(baseId)) {
    return baseId;
  }
  let suffix = 2;
  while (existingIds.has(`${baseId}_${suffix}`)) {
    suffix += 1;
  }
  return `${baseId}_${suffix}`;
}

export function softDeleteItem<TPayload = unknown>(
  trash: readonly TrashItemRecord[],
  input: SoftDeleteItemInput<TPayload>,
  options?: SoftDeleteOptions,
): SoftDeleteResult<TPayload> {
  const deletedAtIso = parseSafeIsoTimestamp(options?.nowIso, new Date().toISOString());
  const retentionDays =
    typeof options?.retentionDays === 'number' &&
    Number.isFinite(options.retentionDays) &&
    options.retentionDays > 0
      ? options.retentionDays
      : DEFAULT_TRASH_RETENTION_DAYS;
  const maxItems =
    typeof options?.maxItems === 'number' &&
    Number.isFinite(options.maxItems) &&
    options.maxItems >= 1
      ? Math.floor(options.maxItems)
      : MAX_TRASH_ITEMS;

  const deletedMs = Date.parse(deletedAtIso);
  const expiresAtIso = new Date(deletedMs + retentionDays * MS_PER_DAY).toISOString();
  const labelPtBr = sanitizeShortText(input.labelPtBr, input.entityId, 120);
  const kindLabel = TRASH_ENTITY_KIND_LABELS_PT_BR[input.entityKind];
  const summaryPtBr = sanitizeShortText(
    input.summaryPtBr,
    `${kindLabel} guardado com segurança na Lixeira por ${Math.round(retentionDays)} dias.`,
    220,
  );
  const undoId = buildDeterministicUndoId(trash, input.entityKind, input.entityId, deletedAtIso);

  const sourceContextClean =
    typeof input.sourceContext === 'string' && input.sourceContext.trim().length > 0
      ? input.sourceContext.trim()
      : undefined;

  const item: TrashItemRecord<TPayload> = Object.freeze({
    undoId,
    entityKind: input.entityKind,
    entityId: sanitizeShortText(input.entityId, undoId, 96),
    labelPtBr,
    summaryPtBr,
    deletedAtIso,
    expiresAtIso,
    payload: input.payload,
    ...(sourceContextClean !== undefined ? { sourceContext: sourceContextClean } : {}),
  });

  const nextTrash = [item as TrashItemRecord, ...trash].slice(0, maxItems);
  const toast = buildUndoToastPayload(item as TrashItemRecord, {
    ...(typeof options?.toastDurationMs === 'number' ? { durationMs: options.toastDurationMs } : {}),
  });

  return Object.freeze({
    trash: Object.freeze(nextTrash),
    item,
    toast,
  });
}

export function restoreTrashItem(
  trash: readonly TrashItemRecord[],
  undoId: string,
): RestoreTrashItemResult {
  const index = trash.findIndex((item) => item.undoId === undoId);
  if (index === -1) {
    return Object.freeze({
      trash: Object.freeze([...trash]),
      restored: null,
    });
  }

  const restored = trash[index] ?? null;
  const remaining = trash.filter((item) => item.undoId !== undoId);

  return Object.freeze({
    trash: Object.freeze(remaining),
    restored,
  });
}

export function purgeExpiredTrash(
  trash: readonly TrashItemRecord[],
  nowIso?: string,
): PurgeExpiredTrashResult {
  const referenceIso = parseSafeIsoTimestamp(nowIso, new Date().toISOString());
  const nowMs = Date.parse(referenceIso);

  const active: TrashItemRecord[] = [];
  const purgedUndoIds: string[] = [];

  for (const item of trash) {
    const expMs = Date.parse(item.expiresAtIso);
    if (Number.isNaN(expMs) || expMs <= nowMs) {
      purgedUndoIds.push(item.undoId);
    } else {
      active.push(item);
    }
  }

  return Object.freeze({
    trash: Object.freeze(active),
    purgedCount: purgedUndoIds.length,
    purgedUndoIds: Object.freeze(purgedUndoIds),
  });
}

const VALID_TRASH_KINDS: ReadonlySet<string> = new Set<TrashEntityKind>([
  'element',
  'observation',
  'preset',
  'key_tab',
]);

export function loadPersistedTrash(
  storage?: KeyValueStorageLike,
  nowIso?: string,
): readonly TrashItemRecord[] {
  const resolved = resolveSafeStorage(storage);
  const raw = safeReadStorage(resolved, TRASH_STORAGE_KEY);
  if (!raw) {
    return Object.freeze([]);
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed === null || typeof parsed !== 'object' || parsed.schemaVersion !== TRASH_SCHEMA_VERSION) {
      return Object.freeze([]);
    }
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const fallbackIso = parseSafeIsoTimestamp(nowIso, new Date().toISOString());
    const clean: TrashItemRecord[] = [];
    for (const candidate of rawItems) {
      if (candidate === null || typeof candidate !== 'object') {
        continue;
      }
      const rec = candidate as Record<string, unknown>;
      const undoId = sanitizeShortText(rec.undoId, '', 96);
      const kind = typeof rec.entityKind === 'string' && VALID_TRASH_KINDS.has(rec.entityKind)
        ? (rec.entityKind as TrashEntityKind)
        : null;
      const entityId = sanitizeShortText(rec.entityId, '', 96);
      if (!undoId || !kind || !entityId) {
        continue;
      }
      const sourceCtx =
        typeof rec.sourceContext === 'string' && rec.sourceContext.trim().length > 0
          ? rec.sourceContext.trim()
          : undefined;
      clean.push(
        Object.freeze({
          undoId,
          entityKind: kind,
          entityId,
          labelPtBr: sanitizeShortText(rec.labelPtBr, entityId, 120),
          summaryPtBr: sanitizeShortText(rec.summaryPtBr, 'Item guardado na Lixeira.', 220),
          deletedAtIso: parseSafeIsoTimestamp(
            typeof rec.deletedAtIso === 'string' ? rec.deletedAtIso : undefined,
            fallbackIso,
          ),
          expiresAtIso: parseSafeIsoTimestamp(
            typeof rec.expiresAtIso === 'string' ? rec.expiresAtIso : undefined,
            fallbackIso,
          ),
          payload: rec.payload,
          ...(sourceCtx !== undefined ? { sourceContext: sourceCtx } : {}),
        }),
      );
    }
    return purgeExpiredTrash(clean.slice(0, MAX_TRASH_ITEMS), fallbackIso).trash;
  } catch (err) {
    void err;
    return Object.freeze([]);
  }
}

export function savePersistedTrash(
  trash: readonly TrashItemRecord[],
  storage?: KeyValueStorageLike,
): readonly TrashItemRecord[] {
  const resolved = resolveSafeStorage(storage);
  const bounded = Object.freeze(trash.slice(0, MAX_TRASH_ITEMS));
  safeWriteStorage(
    resolved,
    TRASH_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: TRASH_SCHEMA_VERSION,
      items: bounded,
    }),
  );
  return bounded;
}

// ---------------------------------------------------------------------------
// 3. In-App Notifications & "Novidades" Feed
// ---------------------------------------------------------------------------

export type NotificationCategory =
  | 'l1_validation'
  | 'seal_issued'
  | 'prize_update'
  | 'studio_3d'
  | 'workspace_safety'
  | 'system_info';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'action_required';

export interface NotificationItem {
  readonly id: string;
  readonly category: NotificationCategory;
  readonly severity: NotificationSeverity;
  readonly titlePtBr: string;
  readonly bodyPtBr: string;
  readonly createdAtIso: string;
  readonly read: boolean;
  readonly actionLabelPtBr?: string;
  readonly actionHref?: string;
  readonly relatedEntityId?: string;
}

export interface CreateNotificationInput {
  readonly id?: string;
  readonly category: NotificationCategory;
  readonly severity?: NotificationSeverity;
  readonly titlePtBr: string;
  readonly bodyPtBr: string;
  readonly createdAtIso?: string;
  readonly read?: boolean;
  readonly actionLabelPtBr?: string;
  readonly actionHref?: string;
  readonly relatedEntityId?: string;
}

export type WhatsNewCategory = 'studio_3d' | 'presets' | 'custody_seal' | 'prizes' | 'usability';

export interface WhatsNewEntry {
  readonly id: string;
  readonly publishedDateIso: string;
  readonly category: WhatsNewCategory;
  readonly badgePtBr: string;
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly highlightBenefitPtBr: string;
  readonly actionLabelPtBr?: string;
  readonly actionRoute?: string;
}

export const NOTIFICATION_CATEGORY_LABELS_PT_BR: Readonly<Record<NotificationCategory, string>> =
  Object.freeze({
    l1_validation: 'Validação física (L1)',
    seal_issued: 'Autodeclaração ISO 14021',
    prize_update: 'Prêmios (/prize)',
    studio_3d: 'Estúdio 3D',
    workspace_safety: 'Segurança e Lixeira',
    system_info: 'Sistema',
  });

export function createNotification(input: CreateNotificationInput): NotificationItem {
  const createdAtIso = parseSafeIsoTimestamp(input.createdAtIso, new Date().toISOString());
  const titlePtBr = sanitizeShortText(input.titlePtBr, 'Atualização do ecbyts', 140);
  const bodyPtBr = sanitizeShortText(input.bodyPtBr, '', 420);
  const severity: NotificationSeverity = input.severity ?? 'info';
  const digest = fnv1aHex32(`${input.category}|${titlePtBr}|${createdAtIso}|${input.relatedEntityId ?? ''}`);
  const id = sanitizeShortText(input.id, `notif_${input.category}_${digest}`, 96);

  const actionLabelPtBr =
    typeof input.actionLabelPtBr === 'string' && input.actionLabelPtBr.trim().length > 0
      ? input.actionLabelPtBr.trim()
      : undefined;
  const actionHref =
    typeof input.actionHref === 'string' && input.actionHref.trim().length > 0
      ? input.actionHref.trim()
      : undefined;
  const relatedEntityId =
    typeof input.relatedEntityId === 'string' && input.relatedEntityId.trim().length > 0
      ? input.relatedEntityId.trim()
      : undefined;

  return Object.freeze({
    id,
    category: input.category,
    severity,
    titlePtBr,
    bodyPtBr,
    createdAtIso,
    read: input.read === true,
    ...(actionLabelPtBr !== undefined ? { actionLabelPtBr } : {}),
    ...(actionHref !== undefined ? { actionHref } : {}),
    ...(relatedEntityId !== undefined ? { relatedEntityId } : {}),
  });
}

export function prependNotification(
  notifications: readonly NotificationItem[],
  item: NotificationItem,
  maxItems: number = MAX_NOTIFICATION_ITEMS,
): readonly NotificationItem[] {
  const deduped = notifications.filter((entry) => entry.id !== item.id);
  const safeMax = Number.isFinite(maxItems) && maxItems >= 1 ? Math.floor(maxItems) : MAX_NOTIFICATION_ITEMS;
  return Object.freeze([item, ...deduped].slice(0, safeMax));
}

export function markNotificationRead(
  notifications: readonly NotificationItem[],
  notificationId: string,
): readonly NotificationItem[] {
  return Object.freeze(
    notifications.map((item) => {
      if (item.id !== notificationId || item.read) {
        return item;
      }
      return Object.freeze({
        ...item,
        read: true,
      });
    }),
  );
}

export function markAllNotificationsRead(
  notifications: readonly NotificationItem[],
): readonly NotificationItem[] {
  return Object.freeze(
    notifications.map((item) => {
      if (item.read) {
        return item;
      }
      return Object.freeze({
        ...item,
        read: true,
      });
    }),
  );
}

export function getUnreadNotificationCount(notifications: readonly NotificationItem[]): number {
  let count = 0;
  for (const item of notifications) {
    if (!item.read) {
      count += 1;
    }
  }
  return count;
}

const VALID_NOTIFICATION_CATEGORIES: ReadonlySet<string> = new Set<NotificationCategory>([
  'l1_validation',
  'seal_issued',
  'prize_update',
  'studio_3d',
  'workspace_safety',
  'system_info',
]);

const VALID_NOTIFICATION_SEVERITIES: ReadonlySet<string> = new Set<NotificationSeverity>([
  'info',
  'success',
  'warning',
  'action_required',
]);

export function loadPersistedNotifications(
  storage?: KeyValueStorageLike,
): readonly NotificationItem[] {
  const resolved = resolveSafeStorage(storage);
  const raw = safeReadStorage(resolved, NOTIFICATIONS_STORAGE_KEY);
  if (!raw) {
    return Object.freeze([]);
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== NOTIFICATIONS_SCHEMA_VERSION
    ) {
      return Object.freeze([]);
    }
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const fallbackIso = new Date().toISOString();
    const out: NotificationItem[] = [];
    for (const candidate of rawItems) {
      if (candidate === null || typeof candidate !== 'object') {
        continue;
      }
      const rec = candidate as Record<string, unknown>;
      const category =
        typeof rec.category === 'string' && VALID_NOTIFICATION_CATEGORIES.has(rec.category)
          ? (rec.category as NotificationCategory)
          : null;
      if (!category) {
        continue;
      }
      const severity =
        typeof rec.severity === 'string' && VALID_NOTIFICATION_SEVERITIES.has(rec.severity)
          ? (rec.severity as NotificationSeverity)
          : 'info';
      const titlePtBr = sanitizeShortText(rec.titlePtBr, '', 140);
      if (!titlePtBr) {
        continue;
      }
      out.push(
        createNotification({
          ...(typeof rec.id === 'string' && rec.id.trim().length > 0 ? { id: rec.id.trim() } : {}),
          category,
          severity,
          titlePtBr,
          bodyPtBr: sanitizeShortText(rec.bodyPtBr, '', 420),
          createdAtIso: parseSafeIsoTimestamp(
            typeof rec.createdAtIso === 'string' ? rec.createdAtIso : undefined,
            fallbackIso,
          ),
          read: rec.read === true,
          ...(typeof rec.actionLabelPtBr === 'string' ? { actionLabelPtBr: rec.actionLabelPtBr } : {}),
          ...(typeof rec.actionHref === 'string' ? { actionHref: rec.actionHref } : {}),
          ...(typeof rec.relatedEntityId === 'string' ? { relatedEntityId: rec.relatedEntityId } : {}),
        }),
      );
    }
    return Object.freeze(out.slice(0, MAX_NOTIFICATION_ITEMS));
  } catch (err) {
    void err;
    return Object.freeze([]);
  }
}

export function savePersistedNotifications(
  notifications: readonly NotificationItem[],
  storage?: KeyValueStorageLike,
): readonly NotificationItem[] {
  const resolved = resolveSafeStorage(storage);
  const bounded = Object.freeze(notifications.slice(0, MAX_NOTIFICATION_ITEMS));
  safeWriteStorage(
    resolved,
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: NOTIFICATIONS_SCHEMA_VERSION,
      items: bounded,
    }),
  );
  return bounded;
}

const DEFAULT_WHATS_NEW_FEED: readonly WhatsNewEntry[] = Object.freeze([
  Object.freeze({
    id: 'whats-new-multd-persistent-tabs',
    publishedDateIso: '2026-11-24',
    category: 'usability',
    badgePtBr: 'Abas Persistentes',
    titlePtBr: 'Suas chaves .ecbt continuam abertas mesmo após atualizar a página (F5)',
    summaryPtBr:
      'Fixe as chaves mais importantes no topo e alterne entre modelos sem perder o ponto onde parou. Até 16 chaves ficam salvas automaticamente no seu navegador.',
    highlightBenefitPtBr: 'Troque de cenário em um clique sem reabrir arquivos repetidamente.',
    actionLabelPtBr: 'Abrir Estúdio 3D',
    actionRoute: '/app',
  }),
  Object.freeze({
    id: 'whats-new-trash-undo-safety',
    publishedDateIso: '2026-11-24',
    category: 'usability',
    badgePtBr: 'Lixeira e Desfazer',
    titlePtBr: 'Exclusão segura com botão Desfazer imediato e Lixeira de 30 dias',
    summaryPtBr:
      'Removeu um poço, amostra, pacote de regras ou fechou uma aba sem querer? Tudo passa pela Lixeira com restauração em um clique por até 30 dias.',
    highlightBenefitPtBr: 'Experimente alterações técnicas sem medo de perder trabalho.',
  }),
  Object.freeze({
    id: 'whats-new-studio-3d-direct-drop',
    publishedDateIso: '2026-11-23',
    category: 'studio_3d',
    badgePtBr: 'Estúdio 3D',
    titlePtBr: 'Arraste arquivos direto no palco 3D e use o menu rápido do botão direito',
    summaryPtBr:
      'Solte planilhas de laboratório, GeoJSON ou chaves .ecbt direto sobre a cena 3D. Clique com o botão direito em qualquer elemento para inspecionar a origem dos números.',
    highlightBenefitPtBr: 'Do arquivo bruto ao modelo 3D navegável em poucos segundos.',
    actionLabelPtBr: 'Explorar Biblioteca',
    actionRoute: '/library',
  }),
  Object.freeze({
    id: 'whats-new-abstract-presets-capacity',
    publishedDateIso: '2026-11-22',
    category: 'presets',
    badgePtBr: 'Pacotes de Regras',
    titlePtBr: 'Novos Presets plugáveis com cálculo automático de capacidade de suporte',
    summaryPtBr:
      'Encaixe diferentes conjuntos de limites normativos e custos unitários sobre a mesma chave .ecbt para comparar cenários lado a lado com total transparência.',
    highlightBenefitPtBr: 'Separe os dados do terreno das regras de avaliação sem retrabalho.',
    actionLabelPtBr: 'Ver Pacotes de Regras',
    actionRoute: '/library',
  }),
  Object.freeze({
    id: 'whats-new-iso14021-seal-verification',
    publishedDateIso: '2026-11-21',
    category: 'custody_seal',
    badgePtBr: 'Integridade',
    titlePtBr: 'Validação física automática e Autodeclaração Ambiental ISO 14021 verificável',
    summaryPtBr:
      'Antes de emitir o selo de primeira parte, o motor confere invariantes físicos e registra a impressão digital SHA-256 para conferência pública instantânea.',
    highlightBenefitPtBr: 'Evidência auditável e transparente sem promessas genéricas.',
    actionLabelPtBr: 'Verificar Selo Público',
    actionRoute: '/verify',
  }),
  Object.freeze({
    id: 'whats-new-prize-challenges',
    publishedDateIso: '2026-11-20',
    category: 'prizes',
    badgePtBr: 'Prêmios',
    titlePtBr: 'Vitrine de Prêmios (/prize) com avaliação técnica objetiva e rastreável',
    summaryPtBr:
      'Acompanhe desafios abertos de modelagem 3D e melhoria ambiental com regras públicas, critérios reprodutíveis e acompanhamento de cada rodada.',
    highlightBenefitPtBr: 'Qualquer especialista pode participar com entrega verificável.',
    actionLabelPtBr: 'Abrir Vitrine de Prêmios',
    actionRoute: '/prize',
  }),
]);

export function getDefaultWhatsNewFeed(): readonly WhatsNewEntry[] {
  return DEFAULT_WHATS_NEW_FEED;
}

export function getDefaultSeedNotifications(nowIso?: string): readonly NotificationItem[] {
  const ts = parseSafeIsoTimestamp(nowIso, '2026-11-24T12:00:00.000Z');
  return Object.freeze([
    createNotification({
      id: 'notif_seed_l1_ready',
      category: 'l1_validation',
      severity: 'success',
      titlePtBr: 'Conferência física automática (L1) concluída',
      bodyPtBr:
        'As coordenadas, unidades e integridade da chave ativa foram verificadas sem inconsistências físicas.',
      createdAtIso: ts,
      read: false,
    }),
    createNotification({
      id: 'notif_seed_prize_open',
      category: 'prize_update',
      severity: 'info',
      titlePtBr: 'Novos desafios abertos na vitrine /prize',
      bodyPtBr:
        'Confira os pacotes de regras públicos e critérios técnicos para submissões auditáveis desta rodada.',
      createdAtIso: ts,
      read: false,
      actionLabelPtBr: 'Ver /prize',
      actionHref: '/prize',
    }),
  ]);
}
