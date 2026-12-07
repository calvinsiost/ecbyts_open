// AGPL-3.0-only - Clean-room browser persistence, authenticated cloud sync & lazy real-file intake for ecbyts-zero (AT-098).

import type {
  AnalyticalObservation,
  RegulatoryMatrix,
  SelfDeclarationSeal,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../contracts/types.ts';
import type {
  LegacyHydrationAuditSummary,
  UploadCustodyFileInput,
  UploadMerkleCustodyReceipt,
} from '../domain/ioExportAndLegacyHydrationEngine.ts';

import {
  ACTIVE_SNAPSHOT_STORAGE_KEY, LAST_AUTHENTICATED_EMAIL_KEY, LEGACY_SNAPSHOT_OWNER_KEY,
  LOCAL_SNAPSHOT_STORAGE_PREFIX, canReadLegacySnapshots, readSavedProjectSnapshotSync,
  readStoredRecord, decodeSnapshotRecord, prepareSnapshotRecord, observeSnapshot, writeLocalRecord,
  legacyLocalRecord, type ProjectSnapshotRecord, rememberProjectSelection, setVerifiedSnapshotOwner, snapshotOwner,
  snapshotStorageKey, snapshotWriteOwner, storedProjectSelection,
} from './localSnapshotSyncReader.ts';

export { hasProjectSaveConflict, readSavedProjectSnapshotSync } from './localSnapshotSyncReader.ts';

export type WorkspaceSaveStatus = 'unsaved_demo' | 'saving' | 'saved_local' | 'saved_cloud';

export interface CloudClientOptions {
  readonly fetchImpl?: typeof fetch;
  readonly apiBaseUrl?: string;
  readonly email?: string;
  readonly extraHeaders?: Readonly<Record<string, string>>;
}

export interface CloudSyncResult {
  readonly ok: boolean;
  readonly token: string | null;
  readonly status: number;
  readonly error?: string;
  readonly errorCode?: string;
  readonly serverMessage?: string;
}

export interface FileSafetySummary {
  readonly safe: boolean;
  readonly detectedKind: string;
  readonly rejectionCodes: readonly string[];
  readonly reasons: readonly string[];
}

export type UploadedFileProcessKind =
  | 'blocked'
  | 'lims_csv'
  | 'json_snapshot'
  | 'ecbt_bundle'
  | 'geojson'
  | 'legacy_key'
  | 'classified_document'
  | 'error';

export interface UploadedFileProcessResult {
  readonly ok: boolean;
  readonly blocked?: boolean;
  readonly kind: UploadedFileProcessKind;
  readonly fileName: string;
  readonly summary: string;
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly importedObservationsCount?: number;
  readonly importedElementsCount?: number;
  readonly addedObservations?: number;
  readonly addedElements?: number;
  readonly restoredGovernance?: Readonly<Record<string, unknown>>;
  readonly restoredActivePlugins?: readonly string[];
  readonly bundleSha256?: string;
  readonly safetyVerdict?: FileSafetySummary;
  readonly legacyAuditSummary?: LegacyHydrationAuditSummary;
  readonly warnings?: readonly string[];
  readonly merkleReceipt?: UploadMerkleCustodyReceipt;
}

export interface UploadedBatchFileReport {
  readonly fileName: string;
  readonly byteLength: number;
  readonly ok: boolean;
  readonly blocked: boolean;
  readonly kind: UploadedFileProcessKind | 'bim3d' | 'geotiff';
  readonly summary: string;
  readonly importedElementsCount: number;
  readonly importedObservationsCount: number;
  readonly warnings?: readonly string[];
}

export interface UploadedFilesBatchResult {
  readonly ok: boolean;
  readonly processedCount: number;
  readonly successCount: number;
  readonly errorCount: number;
  readonly blockedCount: number;
  readonly totalImportedElements: number;
  readonly totalImportedObservations: number;
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly fileReports: readonly UploadedBatchFileReport[];
  readonly merkleReceipt: UploadMerkleCustodyReceipt | null;
  readonly summary: string;
  readonly primaryResult: UploadedFileProcessResult | null;
  readonly legacyAuditSummary?: LegacyHydrationAuditSummary;
  readonly warnings?: readonly string[];
}

const UPLOAD_MERKLE_STORAGE_PREFIX = 'ecbyts.upload.merkle.v1.';
const MERKLE_HEX64_RE = /^[0-9a-f]{64}$/;
const memoryUploadMerkleReceipts = new Map<string, UploadMerkleCustodyReceipt>();
const projectMerkleSealQueues = new Map<string, Promise<unknown>>();

function isValidUploadMerkleFileEntry(value: unknown): boolean {
  if (!isPlainObject(value)) return false;
  return (
    typeof value['artifactId'] === 'string' &&
    value['artifactId'].length > 0 &&
    typeof value['sanitizedFileName'] === 'string' &&
    value['sanitizedFileName'].length > 0 &&
    typeof value['byteLength'] === 'number' &&
    Number.isFinite(value['byteLength']) &&
    value['byteLength'] >= 0 &&
    typeof value['mediaType'] === 'string' &&
    typeof value['capturedAtIso'] === 'string' &&
    typeof value['sha256Hex'] === 'string' &&
    MERKLE_HEX64_RE.test(value['sha256Hex']) &&
    typeof value['sha3_256Hex'] === 'string' &&
    MERKLE_HEX64_RE.test(value['sha3_256Hex']) &&
    (value['status'] === 'imported' || value['status'] === 'blocked' || value['status'] === 'error')
  );
}

function isValidUploadMerkleCustodyReceipt(value: unknown): value is UploadMerkleCustodyReceipt {
  if (!isPlainObject(value)) return false;
  if (value['schemaVersion'] !== 'ecbt.upload.merkle-receipt/1.0.0') return false;
  if (typeof value['linkId'] !== 'string' || value['linkId'].trim().length === 0) return false;
  if (
    typeof value['sequenceNumber'] !== 'number' ||
    !Number.isInteger(value['sequenceNumber']) ||
    value['sequenceNumber'] <= 0
  ) {
    return false;
  }
  if (typeof value['sealedAtIso'] !== 'string' || value['sealedAtIso'].trim().length === 0) {
    return false;
  }
  const prevRoot = value['previousRootSha256'];
  if (prevRoot !== null && (typeof prevRoot !== 'string' || !MERKLE_HEX64_RE.test(prevRoot))) {
    return false;
  }
  if (
    typeof value['fileCount'] !== 'number' ||
    !Number.isInteger(value['fileCount']) ||
    value['fileCount'] <= 0
  ) {
    return false;
  }
  if (
    typeof value['totalBytes'] !== 'number' ||
    !Number.isFinite(value['totalBytes']) ||
    value['totalBytes'] < 0
  ) {
    return false;
  }
  if (
    typeof value['rootSha256'] !== 'string' ||
    !MERKLE_HEX64_RE.test(value['rootSha256']) ||
    typeof value['secondaryRootSha3_256'] !== 'string' ||
    !MERKLE_HEX64_RE.test(value['secondaryRootSha3_256']) ||
    typeof value['chainSealSha256'] !== 'string' ||
    !MERKLE_HEX64_RE.test(value['chainSealSha256']) ||
    typeof value['chainSealSha3_256'] !== 'string' ||
    !MERKLE_HEX64_RE.test(value['chainSealSha3_256'])
  ) {
    return false;
  }
  const entries = value['entries'];
  if (!Array.isArray(entries) || entries.length !== value['fileCount']) return false;
  if (!entries.every((item) => isValidUploadMerkleFileEntry(item))) return false;
  const link = value['tripleCustodyLink'];
  if (!isPlainObject(link) || link['schemaVersion'] !== 'ecbt.ingestion.triple-custody/1.0.0') {
    return false;
  }
  return true;
}

export function readProjectUploadMerkleReceipt(
  projectId: string,
): UploadMerkleCustodyReceipt | null {
  const cleanId = projectId.trim();
  if (!cleanId) return null;
  const cached = memoryUploadMerkleReceipts.get(cleanId);
  if (cached !== undefined) return cached;
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(`${UPLOAD_MERKLE_STORAGE_PREFIX}${cleanId}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidUploadMerkleCustodyReceipt(parsed)) {
      memoryUploadMerkleReceipts.set(cleanId, parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveProjectUploadMerkleReceipt(
  projectId: string,
  receipt: UploadMerkleCustodyReceipt,
): boolean {
  const cleanId = projectId.trim();
  if (!cleanId) return false;
  memoryUploadMerkleReceipts.set(cleanId, receipt);
  const ls = getLocalStorageSafe();
  if (!ls) return true;
  try {
    ls.setItem(`${UPLOAD_MERKLE_STORAGE_PREFIX}${cleanId}`, JSON.stringify(receipt));
    return true;
  } catch {
    return false;
  }
}

export async function enqueueProjectMerkleSeal(
  projectId: string,
  crsEpsg: number,
  custodyFiles: readonly UploadCustodyFileInput[],
): Promise<UploadMerkleCustodyReceipt> {
  const cleanId = projectId.trim() || 'workspace';
  const previousTail = projectMerkleSealQueues.get(cleanId) ?? Promise.resolve();
  const nextTask = previousTail
    .catch(() => undefined)
    .then(async () => {
      const ioMod = await import('../domain/ioExportAndLegacyHydrationEngine.ts');
      const existingReceipt = readProjectUploadMerkleReceipt(cleanId);
      const sealed = await ioMod.buildUploadMerkleCustodyReceipt(custodyFiles, existingReceipt, {
        projectId: cleanId,
        crsEpsg,
      });
      saveProjectUploadMerkleReceipt(cleanId, sealed);
      return sealed;
    });

  projectMerkleSealQueues.set(cleanId, nextTask);
  try {
    return await nextTask;
  } finally {
    if (projectMerkleSealQueues.get(cleanId) === nextTask) {
      projectMerkleSealQueues.delete(cleanId);
    }
  }
}

export interface ProfessionalCredentialProfile {
  readonly displayName: string;
  readonly roleId: 'MODELER' | 'RT' | 'RL' | 'AUDITOR';
  readonly councilScheme: 'CREA' | 'CRQ' | 'CFT' | 'CAU' | 'CRBIO' | 'NONE';
  readonly registryCode: string;
  readonly defaultArtRef: string;
  readonly uf?: string;
  readonly specialty?: string;
  readonly updatedAtIso: string;
}

export type PersistSealToCloudInput = SelfDeclarationSeal & {
  readonly snapshot?: TwinProjectSnapshot;
  readonly declarationSha256?: string;
  readonly technicalDocumentRef?: string;
  readonly enforceCommercialEntitlement?: boolean;
  readonly rtReviewerRegistryCode?: string;
  readonly humanJudgmentConfirmed?: boolean;
};

const IDB_NAME = 'ecbyts_zero_workspace_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'snapshots';
const SESSION_TOKEN_KEY = 'ecbyts_zero_auth_token_v1';
const LEGACY_SESSION_TOKEN_KEY = 'ecbyts.auth.sessionToken.v1';
const DEFAULT_SESSION_EMAIL = 'analista@ecbyts.local';

const ALLOWED_VERTICAL_SET: ReadonlySet<string> = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'water_sanitation',
]);

const HARD_SECURITY_REJECTION_CODES: ReadonlySet<string> = new Set([
  'EXECUTABLE_BLOCKED',
  'MACRO_ENABLED_BLOCKED',
  'ACTIVE_SCRIPT_DETECTED',
  'OVERSIZE_PAYLOAD',
  'MAGIC_BYTE_MISMATCH',
]);

const DOMAIN_TEXT_EXTENSIONS: ReadonlySet<string> = new Set([
  '.geojson',
  '.tsv',
  '.ecbt',
  '.ecokey',
  '.dxf',
  '.las',
  '.ifc',
]);

const SUBSTANCE_ALIASES: Readonly<Record<string, string>> = {
  benzene: 'benzene',
  benzeno: 'benzene',
  '71-43-2': 'benzene',
  toluene: 'toluene',
  tolueno: 'toluene',
  '108-88-3': 'toluene',
  ethylbenzene: 'ethylbenzene',
  etilbenzeno: 'ethylbenzene',
  '100-41-4': 'ethylbenzene',
  xylene: 'xylenes',
  xylenes: 'xylenes',
  xileno: 'xylenes',
  xilenos: 'xylenes',
  'xilenos totais': 'xylenes',
  'total xylenes': 'xylenes',
  '1330-20-7': 'xylenes',
  benzo_a_pyrene: 'benzo_a_pyrene',
  'benzo(a)pyrene': 'benzo_a_pyrene',
  'benzo(a)pireno': 'benzo_a_pyrene',
  'benzo[a]pireno': 'benzo_a_pyrene',
  '50-32-8': 'benzo_a_pyrene',
  naphthalene: 'naphthalene',
  naftaleno: 'naphthalene',
  '91-20-3': 'naphthalene',
  lead: 'lead',
  chumbo: 'lead',
  pb: 'lead',
  '7439-92-1': 'lead',
  arsenic: 'arsenic',
  arsenio: 'arsenic',
  as: 'arsenic',
  '7440-38-2': 'arsenic',
  chromium_vi: 'chromium_vi',
  'chromium vi': 'chromium_vi',
  'cromo vi': 'chromium_vi',
  'cromo hexavalente': 'chromium_vi',
  'cr vi': 'chromium_vi',
  '18540-29-9': 'chromium_vi',
  mercury: 'mercury',
  mercurio: 'mercury',
  hg: 'mercury',
  '7439-97-6': 'mercury',
  nitrate: 'nitrate',
  nitrato: 'nitrate',
  'nitrato (como n)': 'nitrate',
  '14797-55-8': 'nitrate',
  trichloroethene: 'trichloroethene',
  tricloroeteno: 'trichloroethene',
  'tricloroeteno (tce)': 'trichloroethene',
  tce: 'trichloroethene',
  '79-01-6': 'trichloroethene',
  tetrachloroethene: 'tetrachloroethene',
  tetracloroeteno: 'tetrachloroethene',
  'tetracloroeteno (pce)': 'tetrachloroethene',
  perchloroethene: 'tetrachloroethene',
  pce: 'tetrachloroethene',
  '127-18-4': 'tetrachloroethene',
  cadmium: 'cadmium',
  cadmio: 'cadmium',
  cd: 'cadmium',
  '7440-43-9': 'cadmium',
  nickel: 'nickel',
  niquel: 'nickel',
  ni: 'nickel',
  '7440-02-0': 'nickel',
};

let memoryAuthToken: string | null = null;
let memoryAuthEmail: string | null = null;
let memoryCsrfToken: string | null = null;

export function hasProPlanDeepLinkParam(rawSearch?: string): boolean {
  try {
    const search = rawSearch ?? globalThis.location?.search ?? '';
    if (!search) return false;
    const params = new URLSearchParams(search);
    const item = params.get('item')?.trim().toLowerCase() ?? '';
    return (
      params.get('plan')?.trim().toLowerCase() === 'pro' ||
      item === 'iso14021_seal' ||
      item === 'community_coffee_support' ||
      item === 'community_coffee_pix' ||
      item === 'community_coffee_card' ||
      params.get('checkout') !== null
    );
  } catch {
    return false;
  }
}

export type CheckoutPaymentProvider = 'mercado_pago' | 'stripe';

export interface MarketingAttributionParams {
  readonly utmSource?: string;
  readonly utmMedium?: string;
  readonly utmCampaign?: string;
  readonly utmContent?: string;
  readonly gclid?: string;
  readonly oppref?: string;
  readonly adsConsent?: 'granted' | 'revoked';
}

const SESSION_UTM_STORAGE_KEY = 'ecbyts_zero_utm_v1';
const UTM_COOKIE_NAME = 'ecbyts_utm';
const UTM_COOKIE_MAX_AGE_SECONDS = 2_592_000;

function extractCleanUtmField(
  record: Record<string, unknown>,
  camelKey: string,
  snakeKey: string,
): string | undefined {
  const rawVal =
    typeof record[camelKey] === 'string' && record[camelKey].trim().length > 0
      ? record[camelKey]
      : typeof record[snakeKey] === 'string' && record[snakeKey].trim().length > 0
        ? record[snakeKey]
        : undefined;
  return rawVal ? rawVal.trim().slice(0, 120) : undefined;
}

function parseMarketingAttributionRecord(parsed: unknown): MarketingAttributionParams | null {
  if (!isPlainObject(parsed)) return null;
  const utmSource = extractCleanUtmField(parsed, 'utmSource', 'utm_source');
  const utmMedium = extractCleanUtmField(parsed, 'utmMedium', 'utm_medium');
  const utmCampaign = extractCleanUtmField(parsed, 'utmCampaign', 'utm_campaign');
  const utmContent = extractCleanUtmField(parsed, 'utmContent', 'utm_content');
  const gclid = extractCleanUtmField(parsed, 'gclid', 'gclid');
  const oppref = extractCleanUtmField(parsed, 'oppref', 'oppref');
  if (!utmSource && !utmMedium && !utmCampaign && !utmContent && !gclid && !oppref) {
    return null;
  }
  return {
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(utmContent ? { utmContent } : {}),
    ...(gclid ? { gclid } : {}),
    ...(oppref ? { oppref } : {}),
  };
}

function writeMarketingAttributionCookie(captured: MarketingAttributionParams): void {
  try {
    const doc = (globalThis as { readonly document?: { cookie?: string } }).document;
    if (!doc || typeof doc.cookie !== 'string') return;
    const cookiePayload = {
      ...captured,
      ...(captured.utmSource ? { utm_source: captured.utmSource } : {}),
      ...(captured.utmMedium ? { utm_medium: captured.utmMedium } : {}),
      ...(captured.utmCampaign ? { utm_campaign: captured.utmCampaign } : {}),
      ...(captured.utmContent ? { utm_content: captured.utmContent } : {}),
    };
    const secureFlag = globalThis.location?.protocol === 'https:' ? '; Secure' : '';
    doc.cookie = `${UTM_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(cookiePayload))}; Max-Age=${UTM_COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secureFlag}`;
  } catch {
    // ignore restricted cookie environment
  }
}

export function readMarketingAttributionCookie(
  cookieHeaderOverride?: string,
): MarketingAttributionParams | null {
  let rawCookie = cookieHeaderOverride;
  if (rawCookie === undefined) {
    try {
      const doc = (globalThis as { readonly document?: { readonly cookie?: string } }).document;
      rawCookie = typeof doc?.cookie === 'string' ? doc.cookie : '';
    } catch {
      rawCookie = '';
    }
  }
  if (!rawCookie) return null;
  for (const part of rawCookie.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name !== UTM_COOKIE_NAME) continue;
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!rawVal) continue;
    try {
      const parsed: unknown = JSON.parse(decodeURIComponent(rawVal));
      return parseMarketingAttributionRecord(parsed);
    } catch {
      return null;
    }
  }
  return null;
}

export function captureAndReadMarketingAttributionFromSearch(
  rawSearch?: string,
): MarketingAttributionParams | null {
  try {
    const ls = getLocalStorageSafe();
    const consentRaw = ls?.getItem('ecbyts.consent.v2') ?? null;
    if (consentRaw === 'denied') {
      const ssDenied = getSessionStorageSafe();
      try {
        ssDenied?.removeItem(SESSION_UTM_STORAGE_KEY);
        ssDenied?.removeItem('ecbyts.ads.click_attribution.v1');
      } catch {
        // ignore restricted sessionStorage
      }
      try {
        const doc = (globalThis as { readonly document?: { cookie?: string } }).document;
        if (doc && typeof doc.cookie === 'string') {
          doc.cookie = `${UTM_COOKIE_NAME}=; Max-Age=0; Path=/; SameSite=Lax`;
        }
      } catch {
        // ignore restricted cookie environment
      }
      return null;
    }

    const adsConsent: 'granted' | undefined = consentRaw === 'granted' ? 'granted' : undefined;
    const search = rawSearch ?? globalThis.location?.search ?? '';
    const ss = getSessionStorageSafe();
    if (search) {
      let strictOppref: string | undefined;
      const rawNoQ = search.startsWith('?') ? search.slice(1) : search;
      for (const seg of rawNoQ.split('&')) {
        const eq = seg.indexOf('=');
        if (eq > 0 && seg.slice(0, eq) === 'oppref') {
          const val = seg.slice(eq + 1).trim();
          if (!val.includes('%') && /^[A-Za-z0-9_-]{6,128}$/.test(val)) {
            strictOppref = val;
          }
          break;
        }
      }
      const params = new URLSearchParams(search);
      const utmSource = params.get('utm_source')?.trim().slice(0, 120) || undefined;
      const utmMedium = params.get('utm_medium')?.trim().slice(0, 120) || undefined;
      const utmCampaign = params.get('utm_campaign')?.trim().slice(0, 120) || undefined;
      const utmContent = params.get('utm_content')?.trim().slice(0, 120) || undefined;
      const gclid = params.get('gclid')?.trim().slice(0, 120) || undefined;
      const oppref = strictOppref;
      if (utmSource || utmMedium || utmCampaign || utmContent || gclid || oppref) {
        const captured: MarketingAttributionParams = {
          ...(utmSource ? { utmSource } : {}),
          ...(utmMedium ? { utmMedium } : {}),
          ...(utmCampaign ? { utmCampaign } : {}),
          ...(utmContent ? { utmContent } : {}),
          ...(gclid ? { gclid } : {}),
          ...(oppref ? { oppref } : {}),
          ...(adsConsent ? { adsConsent } : {}),
        };
        if (ss) {
          try {
            ss.setItem(SESSION_UTM_STORAGE_KEY, JSON.stringify(captured));
          } catch {
            // ignore restricted sessionStorage
          }
        }
        if (consentRaw === 'granted') {
          writeMarketingAttributionCookie(captured);
        }
        return captured;
      }
    }
    if (ss) {
      const saved = ss.getItem(SESSION_UTM_STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        const restored = parseMarketingAttributionRecord(parsed);
        if (restored !== null) {
          return restored;
        }
      }
    }
    const fromCookie = readMarketingAttributionCookie();
    if (fromCookie !== null) {
      if (ss) {
        try {
          ss.setItem(SESSION_UTM_STORAGE_KEY, JSON.stringify(fromCookie));
        } catch {
          // ignore restricted sessionStorage
        }
      }
      return fromCookie;
    }
    return null;
  } catch {
    return null;
  }
}

export function validateBrazilCpfOrCnpjClient(rawInput: string): {
  readonly valid: boolean;
  readonly documentType: 'CPF' | 'CNPJ' | null;
  readonly digits: string;
} {
  const digits = rawInput.replace(/\D+/g, '');
  if (digits.length === 11) {
    if (/^(\d)\1{10}$/.test(digits)) {
      return { valid: false, documentType: null, digits };
    }
    let sum1 = 0;
    for (let i = 0; i < 9; i += 1) sum1 += Number(digits[i]) * (10 - i);
    const d1 = ((sum1 * 10) % 11) % 10;
    let sum2 = 0;
    for (let i = 0; i < 10; i += 1) sum2 += Number(digits[i]) * (11 - i);
    const d2 = ((sum2 * 10) % 11) % 10;
    if (d1 === Number(digits[9]) && d2 === Number(digits[10])) {
      return { valid: true, documentType: 'CPF', digits };
    }
    return { valid: false, documentType: null, digits };
  }
  if (digits.length === 14) {
    if (/^(\d)\1{13}$/.test(digits)) {
      return { valid: false, documentType: null, digits };
    }
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let s1 = 0;
    for (let i = 0; i < 12; i += 1) s1 += Number(digits[i]) * (w1[i] ?? 0);
    const r1 = s1 % 11;
    const c1 = r1 < 2 ? 0 : 11 - r1;
    let s2 = 0;
    for (let i = 0; i < 13; i += 1) s2 += Number(digits[i]) * (w2[i] ?? 0);
    const r2 = s2 % 11;
    const c2 = r2 < 2 ? 0 : 11 - r2;
    if (c1 === Number(digits[12]) && c2 === Number(digits[13])) {
      return { valid: true, documentType: 'CNPJ', digits };
    }
    return { valid: false, documentType: null, digits };
  }
  return { valid: false, documentType: null, digits };
}

const ALLOWED_BILLING_CHECKOUT_HOSTS = new Set<string>([
  'checkout.stripe.com',
  'billing.stripe.com',
  'mercadopago.com.br',
  'www.mercadopago.com.br',
  'sandbox.mercadopago.com.br',
  'mercadopago.com',
  'www.mercadopago.com',
  'sandbox.mercadopago.com',
]);

export function isSafeBillingCheckoutUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (trimmed.length < 12 || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_BILLING_CHECKOUT_HOSTS.has(host);
  } catch {
    return false;
  }
}

export interface CheckoutReturnBannerState {
  readonly status: 'success' | 'pending' | 'cancelled';
  readonly provider: string;
  readonly itemCode: string;
  readonly messagePtBr: string;
}

export function resolveCheckoutReturnBannerFromSearch(
  rawSearch?: string,
): CheckoutReturnBannerState | null {
  try {
    const search = rawSearch ?? globalThis.location?.search ?? '';
    if (!search) return null;
    const params = new URLSearchParams(search);
    const rawStatus = params.get('checkout')?.trim().toLowerCase() ?? '';
    const provider = params.get('provider')?.trim().toLowerCase() ?? '';
    const itemCode = params.get('item')?.trim() ?? '';
    const isCommunitySupport =
      itemCode === 'community_coffee_support' ||
      itemCode === 'community_coffee_pix' ||
      itemCode === 'community_coffee_card';
    const itemLabel =
      itemCode === 'pro_monthly'
        ? 'Plano Pro Mensal'
        : itemCode === 'pro_annual'
          ? 'Plano Pro Anual'
          : itemCode === 'iso14021_seal'
            ? 'Registro de Selo ISO 14021'
            : isCommunitySupport
              ? 'Apoio Comunitário (Café)'
              : '';
    const itemPrefix = itemLabel ? `${itemLabel} · ` : '';
    const providerLabel =
      provider === 'mercado_pago'
        ? 'Mercado Pago (Pix / Boleto / Cartão)'
        : provider === 'stripe'
          ? 'Stripe PJ (Pix / Boleto / Cartão)'
          : 'gateway de pagamento';
    if (rawStatus === 'success') {
      return {
        status: 'success',
        provider,
        itemCode,
        messagePtBr: isCommunitySupport
          ? `${itemPrefix}Micro-apoio recebido pelo ${providerLabel}. Assim que o aviso criptográfico confirmar, seu apoio aparece no histórico da comunidade com emissão de NFS-e.`
          : `${itemPrefix}Pagamento recebido pelo ${providerLabel}. Assim que o aviso criptográfico confirmar, seu acesso é liberado automaticamente na conta.`,
      };
    }
    if (rawStatus === 'pending') {
      return {
        status: 'pending',
        provider,
        itemCode,
        messagePtBr: isCommunitySupport
          ? `${itemPrefix}Micro-apoio em processamento no ${providerLabel} (ex.: Pix). O reconhecimento será registrado automaticamente assim que compensar.`
          : `${itemPrefix}Pagamento em processamento no ${providerLabel} (ex.: Pix ou boleto). O acesso será liberado automaticamente assim que compensar.`,
      };
    }
    if (rawStatus === 'cancelled') {
      return {
        status: 'cancelled',
        provider,
        itemCode,
        messagePtBr: `${itemPrefix}Checkout cancelado antes da conclusão. Nenhuma cobrança foi realizada e o modo local gratuito segue liberado.`,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function readCsrfCookieToken(cookieHeaderOverride?: string): string | null {
  let rawCookie = cookieHeaderOverride;
  if (rawCookie === undefined) {
    try {
      const doc = (globalThis as { readonly document?: { readonly cookie?: string } }).document;
      rawCookie = typeof doc?.cookie === 'string' ? doc.cookie : '';
    } catch {
      rawCookie = '';
    }
  }
  if (!rawCookie) return null;
  const parts = rawCookie.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name === 'ecbyts_csrf') {
      const val = part.slice(eqIdx + 1).trim();
      if (val.length > 0) {
        try {
          return decodeURIComponent(val);
        } catch {
          return val;
        }
      }
    }
  }
  return null;
}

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

function getLocalStorageSafe(): Storage | null {
  try {
    const storage = (globalThis as { readonly localStorage?: Storage }).localStorage;
    if (
      storage &&
      typeof storage.getItem === 'function' &&
      typeof storage.setItem === 'function' &&
      typeof storage.removeItem === 'function'
    ) {
      return storage;
    }
    return null;
  } catch {
    return null;
  }
}

function getSessionStorageSafe(): Storage | null {
  try {
    const storage = (globalThis as { readonly sessionStorage?: Storage }).sessionStorage;
    if (
      storage &&
      typeof storage.getItem === 'function' &&
      typeof storage.setItem === 'function' &&
      typeof storage.removeItem === 'function'
    ) {
      return storage;
    }
    return null;
  } catch {
    return null;
  }
}

function getIndexedDbSafe(): IDBFactory | null {
  try {
    const idb = (globalThis as { readonly indexedDB?: IDBFactory }).indexedDB;
    return idb && typeof idb.open === 'function' ? idb : null;
  } catch {
    return null;
  }
}

export const UNIFIED_MESSENGER_PORTFOLIO_KEY = 'ecbyts.messenger.portfolio.v8';
let memoryAuthenticatedEmail: string | null = null;

function openWorkspaceIdb(): Promise<IDBDatabase | null> {
  const idb = getIndexedDbSafe();
  if (!idb) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = idb.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function withSnapshotStore<T>(
  mode: IDBTransactionMode, fallback: T,
  work: (store: IDBObjectStore, done: (value: T) => void) => void,
): Promise<T> {
  const db = await openWorkspaceIdb();
  if (!db) return fallback;
  return new Promise(resolve => {
    let tx: IDBTransaction | undefined;
    try {
      let result = fallback;
      tx = db.transaction(IDB_STORE, mode);
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = tx.onerror = () => { db.close(); resolve(fallback); };
      work(tx.objectStore(IDB_STORE), value => { result = value; });
    } catch {
      try { tx?.abort(); } catch { /* Transaction is already closed. */ }
      db.close();
      resolve(fallback);
    }
  });
}

function validatedSnapshot(value: unknown, vertical: VerticalDomainId, id?: string): TwinProjectSnapshot | null {
  return isValidTwinProjectSnapshot(value) && value.vertical === vertical &&
    (id === undefined || value.projectId === id) ? value : null;
}

function removeLegacySnapshotLocally(vertical: VerticalDomainId, id: string, owner: string | null): void {
  if (!canReadLegacySnapshots(owner)) return;
  for (const key of [LOCAL_SNAPSHOT_STORAGE_PREFIX + vertical, ACTIVE_SNAPSHOT_STORAGE_KEY]) {
    if (readStoredRecord(key, vertical, id)) getLocalStorageSafe()?.removeItem(key);
  }
}

async function readWorkspaceRecord(
  vertical: VerticalDomainId, id: string | undefined, subject: string | null,
): Promise<ProjectSnapshotRecord | null> {
  const pointer = snapshotStorageKey(vertical, subject);
  return withSnapshotStore<ProjectSnapshotRecord | null>('readonly', null, (store, done) => {
    const readProject = (resolvedId?: string) => {
      const readLegacy = () => {
        const local = legacyLocalRecord(vertical, resolvedId, subject);
        if (local) { done(local); return; }
        if (!canReadLegacySnapshots(subject)) return;
        const request = store.get(vertical);
        request.onsuccess = () => done(decodeSnapshotRecord(request.result, vertical, resolvedId));
      };
      if (resolvedId === undefined) { readLegacy(); return; }
      const request = store.get(snapshotStorageKey(vertical, subject, resolvedId));
      request.onsuccess = () => {
        const record = decodeSnapshotRecord(request.result, vertical, resolvedId);
        if (record) done(record); else readLegacy();
      };
    };
    if (id !== undefined) { readProject(id); return; }
    const selected = store.get(pointer);
    selected.onsuccess = () => readProject(typeof selected.result === 'string' ? selected.result : undefined);
  });
}

function newestSnapshot(local: ProjectSnapshotRecord | null, database: ProjectSnapshotRecord | null): ProjectSnapshotRecord | null {
  if (!database || database.legacy) return local ?? database;
  // A synchronous write can be a direct descendant of the committed revision. Divergent records
  // must resolve to the transactionally committed IDB version, never an unconfirmed stale mirror.
  return local?.pendingOn === database.revision ? local : database;
}

export async function loadSavedProjectSnapshot(
  vertical: VerticalDomainId, projectId?: string, owner?: string | null,
): Promise<TwinProjectSnapshot | null> {
  const subject = snapshotOwner(owner);
  const id = projectId ?? storedProjectSelection(snapshotStorageKey(vertical, subject)) ?? undefined;
  const database = await readWorkspaceRecord(vertical, id, subject);
  const resolvedId = id ?? database?.snapshot.projectId;
  if (resolvedId === undefined) return readSavedProjectSnapshotSync(vertical, undefined, subject);
  const key = snapshotStorageKey(vertical, subject, resolvedId);
  const local = readStoredRecord(key, vertical, resolvedId);
  const record = newestSnapshot(local, database) ?? legacyLocalRecord(vertical, resolvedId, subject);
  if (record === database && local && database && local.revision !== database.revision) {
    try {
      const storage = getLocalStorageSafe();
      if (readStoredRecord(key, vertical, resolvedId)?.revision === local.revision) {
        storage?.setItem(key, JSON.stringify(database));
      }
    } catch { /* The confirmed IDB version remains readable. */ }
  }
  return observeSnapshot(key, record);
}

export async function saveProjectSnapshotLocally(
  vertical: VerticalDomainId, snapshot: TwinProjectSnapshot, owner?: string | null,
): Promise<boolean> {
  if (snapshot.vertical !== vertical || !snapshot.projectId) return false;
  const subject = snapshotWriteOwner(owner);
  const id = snapshot.projectId;
  const pointer = snapshotStorageKey(vertical, subject);
  const key = snapshotStorageKey(vertical, subject, id);
  const commit = async (): Promise<boolean> => {
    const storage = getLocalStorageSafe();
    let previous: string | null = null;
    try { previous = storage?.getItem(key) ?? null; } catch { /* IndexedDB may still work. */ }
    let record: ProjectSnapshotRecord | null = null;
    let rejected = false;
    // The check and the write are one database transaction, including when browser locks are unavailable.
    const dbOk = await withSnapshotStore('readwrite', false, (store, done) => {
      const req = store.get(key);
      req.onsuccess = () => {
        const local = readStoredRecord(key, vertical, id);
        const localLegacy = legacyLocalRecord(vertical, id, subject);
        const choose = (current: ProjectSnapshotRecord | null) => {
          record = prepareSnapshotRecord(key, snapshot, current);
          if (!record) { rejected = true; return; }
          record = { revision: record.revision, snapshot: record.snapshot };
          store.put(record, key);
          store.put(id, pointer);
          done(true);
        };
        const current = newestSnapshot(local, decodeSnapshotRecord(req.result, vertical, id)) ?? localLegacy;
        if (current || !canReadLegacySnapshots(subject)) { choose(current); return; }
        const legacy = store.get(vertical);
        legacy.onsuccess = () => choose(decodeSnapshotRecord(legacy.result, vertical, id));
      };
    });
    if (rejected) return false;
    if (!dbOk) {
      const current = readStoredRecord(key, vertical, id) ?? legacyLocalRecord(vertical, id, subject);
      record = prepareSnapshotRecord(key, snapshot, current);
    }
    if (!record) return false;
    const localOk = writeLocalRecord(key, pointer, record);
    if (dbOk && !localOk) {
      // Never leave an older synchronous copy in front of the revision committed to IndexedDB.
      try {
        if (storage?.getItem(key) === previous) storage.removeItem(key);
        removeLegacySnapshotLocally(vertical, id, subject);
      } catch { /* Recovery remains possible via IndexedDB. */ }
      rememberProjectSelection(pointer, id);
      observeSnapshot(key, record);
    }
    return localOk || dbOk;
  };
  const locks = globalThis.navigator?.locks;
  return locks ? locks.request(key, commit) : commit();
}

export async function clearSavedProjectSnapshot(
  vertical: VerticalDomainId, projectId?: string, owner?: string | null,
): Promise<boolean> {
  const subject = snapshotOwner(owner);
  const pointer = snapshotStorageKey(vertical, subject);
  const id = projectId ?? storedProjectSelection(pointer) ??
    (await loadSavedProjectSnapshot(vertical, undefined, subject))?.projectId;
  if (!id) return false;
  const key = snapshotStorageKey(vertical, subject, id);
  const storage = getLocalStorageSafe();
  let localOk = false;
  try {
    if (storage) {
      storage.removeItem(key);
      if (storage.getItem(pointer) === id) storage.removeItem(pointer);
      removeLegacySnapshotLocally(vertical, id, subject);
      localOk = true;
    }
    const session = getSessionStorageSafe();
    if (session?.getItem(pointer) === id) session.removeItem(pointer);
  } catch { /* Try the independent IDB copy. */ }
  const dbOk = await withSnapshotStore('readwrite', false, (store, done) => {
    store.delete(key);
    const selection = store.get(pointer);
    selection.onsuccess = () => { if (selection.result === id) store.delete(pointer); };
    if (canReadLegacySnapshots(subject)) {
      const legacy = store.get(vertical);
      legacy.onsuccess = () => { if (validatedSnapshot(legacy.result, vertical, id)) store.delete(vertical); };
    }
    done(true);
  });
  if (localOk || dbOk) observeSnapshot(key, null);
  return localOk || dbOk;
}

function clearStaleBearerTokensOnly(): void {
  memoryAuthToken = null;
  const ss = getSessionStorageSafe();
  if (ss) {
    try {
      ss.removeItem(SESSION_TOKEN_KEY);
      ss.removeItem(LEGACY_SESSION_TOKEN_KEY);
    } catch {
      // Ignore restricted sessionStorage
    }
  }
}

export function clearCachedAuthSession(): void {
  setVerifiedSnapshotOwner(null);
  memoryAuthToken = null;
  memoryAuthEmail = null;
  memoryAuthenticatedEmail = null;
  memoryCsrfToken = null;
  const ss = getSessionStorageSafe();
  if (ss) {
    try {
      ss.removeItem(SESSION_TOKEN_KEY);
      ss.removeItem(LEGACY_SESSION_TOKEN_KEY);
    } catch {
      // Ignore restricted sessionStorage
    }
  }
}

export function readCachedSessionToken(): string | null {
  if (memoryAuthToken && memoryAuthToken.trim().length > 0) {
    return memoryAuthToken.trim();
  }
  const ss = getSessionStorageSafe();
  if (!ss) return null;
  try {
    const raw = ss.getItem(SESSION_TOKEN_KEY)?.trim() ?? '';
    return raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

export function markCookieAuthenticatedSession(email: string, csrfToken?: string): void {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail.length > 0) {
    memoryAuthenticatedEmail = cleanEmail;
    setVerifiedSnapshotOwner(cleanEmail);
  }
  if (typeof csrfToken === 'string' && csrfToken.trim().length > 0) {
    memoryCsrfToken = csrfToken.trim();
  }
}

const accountStateClearedListeners = new Set<
  (detail: { readonly previousEmail: string | null }) => void
>();

export function subscribeAccountStateCleared(
  listener: (detail: { readonly previousEmail: string | null }) => void,
): () => void {
  accountStateClearedListeners.add(listener);
  return () => {
    accountStateClearedListeners.delete(listener);
  };
}

export function clearAccountScopedClientState(previousEmail?: string | null): void {
  clearCachedAuthSession();
  memoryUploadMerkleReceipts.clear();
  const ls = getLocalStorageSafe();
  if (ls) {
    try {
      ls.removeItem('ecbyts.professionalProfile.v1');
      ls.removeItem('ecbyts.publishedSeals.v1');
      ls.setItem(LEGACY_SNAPSHOT_OWNER_KEY, 'retired');
      ls.removeItem(LAST_AUTHENTICATED_EMAIL_KEY);
      ls.removeItem(UNIFIED_MESSENGER_PORTFOLIO_KEY);
      ls.removeItem(ACTIVE_SNAPSHOT_STORAGE_KEY);
      const keysToRemove: string[] = [];
      for (let i = 0; i < ls.length; i += 1) {
        const key = ls.key(i);
        if (
          typeof key === 'string' &&
          (key.startsWith('ecbyts.projectLinks.v1.') ||
            key.startsWith('ecbyts.messenger.v7.') ||
            key.startsWith(LOCAL_SNAPSHOT_STORAGE_PREFIX) ||
            key.startsWith(UPLOAD_MERKLE_STORAGE_PREFIX))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) {
        ls.removeItem(k);
      }
    } catch {
      // Ignore storage restrictions
    }
  }
  for (const v of [
    'contaminated_sites',
    'geotech_dams',
    'agro_carbon_mrv',
    'mining_aggregates',
    'occupational_ohs',
    'atmospheric_emissions',
  ] as const) {
    void withSnapshotStore('readwrite', false, (store, done) => { store.delete(v); done(true); });
  }
  const detail = { previousEmail: previousEmail ?? null };
  for (const fn of accountStateClearedListeners) {
    try {
      fn(detail);
    } catch {
      // Ignore listener errors
    }
  }
  try {
    if (typeof CustomEvent === 'function' && typeof globalThis.dispatchEvent === 'function') {
      globalThis.dispatchEvent(new CustomEvent('ecbyts:account-state-cleared', { detail }));
    }
  } catch {
    // Ignore non-DOM test runtimes
  }
}

export function prepareAccountSessionTransition(nextEmail: string): {
  readonly switchedFromOtherAccount: boolean;
  readonly wasAnonymousBefore: boolean;
} {
  const cleanNext = nextEmail.trim().toLowerCase();
  const ls = getLocalStorageSafe();
  let prevEmail: string | null = null;
  if (ls) {
    try {
      const rawPrev = ls.getItem(LAST_AUTHENTICATED_EMAIL_KEY)?.trim().toLowerCase() ?? '';
      prevEmail = rawPrev.length > 0 ? rawPrev : null;
      // Retain the identity of unscoped v1 records across the first upgraded login.
      if (ls.getItem(LEGACY_SNAPSHOT_OWNER_KEY) === null) {
        ls.setItem(LEGACY_SNAPSHOT_OWNER_KEY, JSON.stringify(prevEmail));
      }
    } catch {
      prevEmail = null;
    }
  }
  const switchedFromOtherAccount = prevEmail !== null && prevEmail !== cleanNext;
  if (switchedFromOtherAccount) {
    clearAccountScopedClientState(prevEmail);
  }
  if (ls && cleanNext.length > 0) {
    try {
      ls.setItem(LAST_AUTHENTICATED_EMAIL_KEY, cleanNext);
    } catch {
      // Ignore storage quota errors
    }
  }
  // Already authenticated: new writes belong to this account. During the first login, the
  // caller may still explicitly reconcile the previous guest selection before activating reads.
  if (cleanNext) setVerifiedSnapshotOwner(cleanNext, prevEmail === null);
  return {
    switchedFromOtherAccount,
    wasAnonymousBefore: prevEmail === null,
  };
}

function buildApiUrl(pathname: string, apiBaseUrl?: string): string {
  if (!apiBaseUrl) return pathname;
  return `${apiBaseUrl.replace(/\/+$/, '')}${pathname}`;
}

export async function ensureLocalAuthSession(
  email: string = DEFAULT_SESSION_EMAIL,
  options?: CloudClientOptions,
): Promise<string | null> {
  const normalizedEmail = (email || DEFAULT_SESSION_EMAIL).trim().toLowerCase();
  const useDefaultCache = options?.fetchImpl === undefined;

  if (useDefaultCache && memoryAuthToken && memoryAuthEmail === normalizedEmail) {
    return memoryAuthToken;
  }

  if (useDefaultCache) {
    const ss = getSessionStorageSafe();
    if (ss) {
      try {
        const stored = ss.getItem(SESSION_TOKEN_KEY);
        if (stored && stored.trim().length > 0) {
          memoryAuthToken = stored.trim();
          memoryAuthEmail = normalizedEmail;
          return memoryAuthToken;
        }
      } catch {
        // Ignore restricted sessionStorage
      }
    }
  }

  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return null;
  }

  try {
    const res = await fetchFn(buildApiUrl('/api/auth/session', options?.apiBaseUrl), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedEmail,
        role: 'analyst',
      }),
    });
    if (!res.ok) {
      return null;
    }
    const payload = (await res.json()) as {
      readonly ok?: boolean;
      readonly token?: unknown;
      readonly csrfToken?: unknown;
    };
    if (typeof payload.token !== 'string' || payload.token.trim().length === 0) {
      return null;
    }
    const token = payload.token.trim();
    if (useDefaultCache) {
      memoryAuthToken = token;
      memoryAuthEmail = normalizedEmail;
      if (typeof payload.csrfToken === 'string' && payload.csrfToken.trim().length > 0) {
        memoryCsrfToken = payload.csrfToken.trim();
      }
      const ss = getSessionStorageSafe();
      if (ss) {
        try {
          ss.setItem(SESSION_TOKEN_KEY, token);
        } catch {
          // Ignore restricted sessionStorage
        }
      }
    }
    return token;
  } catch {
    return null;
  }
}

async function postAuthenticatedJson(
  pathname: string,
  body: unknown,
  existingToken?: string | null,
  options?: CloudClientOptions,
): Promise<CloudSyncResult> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, token: null, status: 0, error: 'fetch_unavailable' };
  }

  let token: string | null =
    typeof existingToken === 'string' && existingToken.trim().length > 0
      ? existingToken.trim()
      : readCachedSessionToken();

  const csrfCookieNow = readCsrfCookieToken() ?? memoryCsrfToken;
  const hasCookieAuth = token === null && (memoryAuthenticatedEmail !== null || Boolean(csrfCookieNow));

  if (!token && !hasCookieAuth) {
    token = await ensureLocalAuthSession(options?.email ?? DEFAULT_SESSION_EMAIL, options);
  }

  if (!token && !hasCookieAuth) {
    return { ok: false, token: null, status: 0, error: 'auth_session_unavailable' };
  }

  const url = buildApiUrl(pathname, options?.apiBaseUrl);
  const serialized = JSON.stringify(body);
  const buildRequestHeaders = (bearerToken: string | null): Record<string, string> => {
    const csrfToken = readCsrfCookieToken() ?? memoryCsrfToken;
    return {
      'Content-Type': 'application/json',
      ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      ...(options?.extraHeaders ?? {}),
    };
  };

  try {
    let res = await fetchFn(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildRequestHeaders(token),
      body: serialized,
    });

    if (res.status === 401 && token !== null) {
      const csrfBeforeClear = readCsrfCookieToken() ?? memoryCsrfToken;
      clearStaleBearerTokensOnly();
      if (csrfBeforeClear || options?.fetchImpl === undefined) {
        token = null;
        res = await fetchFn(url, {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildRequestHeaders(null),
          body: serialized,
        });
      }
    }
    if (res.status === 401 && !existingToken && !memoryAuthenticatedEmail) {
      clearCachedAuthSession();
      const refreshed = await ensureLocalAuthSession(
        options?.email ?? DEFAULT_SESSION_EMAIL,
        options,
      );
      if (refreshed) {
        token = refreshed;
        res = await fetchFn(url, {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildRequestHeaders(token),
          body: serialized,
        });
      }
    }

    if (res.ok) {
      return {
        ok: true,
        token,
        status: res.status,
      };
    }

    let errorCode: string | undefined;
    let serverMessage: string | undefined;
    try {
      const errBody = (await res.json()) as Record<string, unknown>;
      if (typeof errBody['error'] === 'string' && errBody['error'].trim().length > 0) {
        errorCode = errBody['error'].trim();
      }
      const rawMessage =
        typeof errBody['messagePtBr'] === 'string'
          ? errBody['messagePtBr']
          : typeof errBody['detail'] === 'string'
            ? errBody['detail']
            : undefined;
      if (rawMessage !== undefined && rawMessage.trim().length > 0) {
        serverMessage = rawMessage.trim();
      }
    } catch {
      // Ignore non-JSON error body
    }

    return {
      ok: false,
      token,
      status: res.status,
      error: errorCode ?? `http_${res.status}`,
      ...(errorCode !== undefined ? { errorCode } : {}),
      ...(serverMessage !== undefined ? { serverMessage } : {}),
    };
  } catch {
    return { ok: false, token, status: 0, error: 'network_unavailable' };
  }
}

export function cacheAuthenticatedSessionToken(
  token: string,
  email?: string,
  csrfToken?: string,
): void {
  const cleanToken = token.trim();
  if (!cleanToken) return;
  memoryAuthToken = cleanToken;
  if (typeof email === 'string' && email.trim().length > 0) {
    memoryAuthEmail = email.trim().toLowerCase();
    memoryAuthenticatedEmail = memoryAuthEmail;
    setVerifiedSnapshotOwner(memoryAuthEmail);
  }
  if (typeof csrfToken === 'string' && csrfToken.trim().length > 0) {
    memoryCsrfToken = csrfToken.trim();
  }
  const ss = getSessionStorageSafe();
  if (ss) {
    try {
      ss.setItem(SESSION_TOKEN_KEY, cleanToken);
    } catch {
      // Ignore restricted sessionStorage
    }
  }
}

export interface CloudProjectListSummaryItem {
  readonly projectId: string;
  readonly title: string;
  readonly vertical: VerticalDomainId;
  readonly updatedAtIso: string;
  readonly snapshot?: TwinProjectSnapshot;
  readonly sharedWithMe?: boolean;
  readonly sharedRoleId?: string;
  readonly sharedOwnerEmail?: string;
}

export interface CloudProjectsListResult {
  readonly ok: boolean;
  readonly status: number;
  readonly token: string | null;
  readonly projects: readonly TwinProjectSnapshot[];
  readonly items: readonly CloudProjectListSummaryItem[];
  readonly error?: string;
  readonly errorCode?: string;
  readonly serverMessage?: string;
}

export async function syncProjectSnapshotToCloud(
  snapshot: TwinProjectSnapshot,
  existingToken?: string | null,
  options?: CloudClientOptions,
): Promise<CloudSyncResult> {
  const res = await postAuthenticatedJson('/api/projects', snapshot, existingToken, options);
  if (res.ok) {
    return res;
  }

  // Cookie-authenticated fallback (e.g. after Google OAuth 302 redirect when HttpOnly cookie is set)
  if (res.error === 'auth_session_unavailable') {
    const fetchFn = options?.fetchImpl ?? globalThis.fetch;
    const csrfToken = readCsrfCookieToken() ?? memoryCsrfToken;
    if (typeof fetchFn === 'function' && csrfToken) {
      try {
        const cookieRes = await fetchFn(buildApiUrl('/api/projects', options?.apiBaseUrl), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'x-csrf-token': csrfToken,
            ...(options?.extraHeaders ?? {}),
          },
          body: JSON.stringify(snapshot),
        });
        if (cookieRes.ok) {
          return {
            ok: true,
            token: null,
            status: cookieRes.status,
          };
        }
        if (cookieRes.status !== 401 && cookieRes.status !== 403) {
          const errBody = (await cookieRes.json().catch(() => null)) as Record<string, unknown> | null;
          const serverMessage =
            typeof errBody?.['messagePtBr'] === 'string' ? errBody['messagePtBr'] : undefined;
          const errorCode =
            typeof errBody?.['error'] === 'string' ? errBody['error'] : undefined;
          return {
            ok: false,
            token: null,
            status: cookieRes.status,
            error: errorCode ?? `http_${cookieRes.status}`,
            ...(errorCode ? { errorCode } : {}),
            ...(serverMessage ? { serverMessage } : {}),
          };
        }
      } catch {
        return { ok: false, token: null, status: 0, error: 'network_unavailable' };
      }
    }
  }

  if (
    res.status === 401 ||
    res.status === 403 ||
    res.error === 'auth_session_unavailable'
  ) {
    return {
      ok: false,
      token: null,
      status: res.status === 403 ? 403 : 401,
      error: 'AUTH_REQUIRED',
      errorCode: 'AUTH_REQUIRED',
      serverMessage: 'Entre na sua conta Ecbyts para sincronizar este projeto na nuvem.',
    };
  }

  return res;
}

export { syncProjectSnapshotToCloud as syncSnapshotToCloud };

export async function fetchCloudProjectsList(
  existingToken?: string | null,
  options?: CloudClientOptions,
): Promise<CloudProjectsListResult> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 0,
      token: null,
      projects: [],
      items: [],
      error: 'fetch_unavailable',
    };
  }

  let resolvedToken: string | null =
    typeof existingToken === 'string' && existingToken.trim().length > 0
      ? existingToken.trim()
      : memoryAuthToken;
  if (!resolvedToken && options?.fetchImpl === undefined) {
    const ss = getSessionStorageSafe();
    const stored = ss?.getItem(SESSION_TOKEN_KEY)?.trim() ?? '';
    if (stored.length > 0) {
      resolvedToken = stored;
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(resolvedToken ? { Authorization: `Bearer ${resolvedToken}` } : {}),
    ...(options?.extraHeaders ?? {}),
  };

  try {
    let res = await fetchFn(buildApiUrl('/api/projects', options?.apiBaseUrl), {
      method: 'GET',
      credentials: 'same-origin',
      headers,
    });

    if (res.status === 401 && resolvedToken !== null) {
      clearStaleBearerTokensOnly();
      resolvedToken = null;
      const cookieHeaders: Record<string, string> = {
        Accept: 'application/json',
        ...(options?.extraHeaders ?? {}),
      };
      res = await fetchFn(buildApiUrl('/api/projects', options?.apiBaseUrl), {
        method: 'GET',
        credentials: 'same-origin',
        headers: cookieHeaders,
      });
    }

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        status: res.status,
        token: null,
        projects: [],
        items: [],
        error: 'AUTH_REQUIRED',
        errorCode: 'AUTH_REQUIRED',
        serverMessage: 'Entre na sua conta Ecbyts para sincronizar este projeto na nuvem.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        token: resolvedToken,
        projects: [],
        items: [],
        error: `http_${res.status}`,
      };
    }

    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const rawList = Array.isArray(body['projects']) ? body['projects'] : [];
    const projects: TwinProjectSnapshot[] = [];
    const items: CloudProjectListSummaryItem[] = [];

    for (const entry of rawList) {
      if (isValidTwinProjectSnapshot(entry)) {
        const metaRec = entry as unknown as Record<string, unknown>;
        const sharedWithMe = metaRec['sharedWithMe'] === true;
        const sharedRoleId =
          typeof metaRec['sharedRoleId'] === 'string' && metaRec['sharedRoleId'].trim().length > 0
            ? metaRec['sharedRoleId'].trim()
            : undefined;
        const sharedOwnerEmail =
          typeof metaRec['sharedOwnerEmail'] === 'string' &&
          metaRec['sharedOwnerEmail'].trim().length > 0
            ? metaRec['sharedOwnerEmail'].trim()
            : undefined;
        if (sharedWithMe) {
          markExternalSharedProjectId(entry.projectId);
        }
        projects.push(entry);
        items.push({
          projectId: entry.projectId,
          title: entry.title,
          vertical: entry.vertical,
          updatedAtIso: entry.updatedAtIso,
          snapshot: entry,
          ...(sharedWithMe ? { sharedWithMe: true } : {}),
          ...(sharedRoleId ? { sharedRoleId } : {}),
          ...(sharedOwnerEmail ? { sharedOwnerEmail } : {}),
        });
      } else if (isPlainObject(entry)) {
        const nested = entry['snapshot'];
        const nestedSnap = isValidTwinProjectSnapshot(nested) ? nested : undefined;
        if (nestedSnap !== undefined) {
          projects.push(nestedSnap);
        }
        const sharedWithMe = entry['sharedWithMe'] === true;
        const sharedRoleId =
          typeof entry['sharedRoleId'] === 'string' && entry['sharedRoleId'].trim().length > 0
            ? entry['sharedRoleId'].trim()
            : undefined;
        const sharedOwnerEmail =
          typeof entry['sharedOwnerEmail'] === 'string' &&
          entry['sharedOwnerEmail'].trim().length > 0
            ? entry['sharedOwnerEmail'].trim()
            : undefined;
        const projectId =
          typeof entry['projectId'] === 'string'
            ? entry['projectId'].trim()
            : nestedSnap?.projectId ?? '';
        const title =
          typeof entry['title'] === 'string' ? entry['title'].trim() : nestedSnap?.title ?? '';
        const rawVertical =
          typeof entry['vertical'] === 'string' ? entry['vertical'] : nestedSnap?.vertical ?? '';
        const updatedAtIso =
          typeof entry['updatedAtIso'] === 'string'
            ? entry['updatedAtIso']
            : nestedSnap?.updatedAtIso ?? '';
        if (projectId && title && ALLOWED_VERTICAL_SET.has(rawVertical)) {
          items.push({
            projectId,
            title,
            vertical: rawVertical as VerticalDomainId,
            updatedAtIso,
            ...(nestedSnap !== undefined ? { snapshot: nestedSnap } : {}),
            ...(sharedWithMe ? { sharedWithMe: true } : {}),
            ...(sharedRoleId ? { sharedRoleId } : {}),
            ...(sharedOwnerEmail ? { sharedOwnerEmail } : {}),
          });
        }
      }
    }

    return {
      ok: true,
      status: res.status,
      token: resolvedToken,
      projects,
      items,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      token: resolvedToken,
      projects: [],
      items: [],
      error: 'network_unavailable',
    };
  }
}

export async function persistSealToCloud(
  seal: PersistSealToCloudInput,
  existingToken?: string | null,
  options?: CloudClientOptions,
): Promise<CloudSyncResult> {
  const payload: Record<string, unknown> = {
    ...seal,
    ...(seal.snapshot !== undefined ? { snapshot: seal.snapshot } : {}),
    ...(typeof seal.declarationSha256 === 'string' && seal.declarationSha256.trim().length > 0
      ? { declarationSha256: seal.declarationSha256.trim() }
      : {}),
    ...(typeof seal.technicalDocumentRef === 'string' && seal.technicalDocumentRef.trim().length > 0
      ? { technicalDocumentRef: seal.technicalDocumentRef.trim() }
      : {}),
    ...(typeof seal.enforceCommercialEntitlement === 'boolean'
      ? { enforceCommercialEntitlement: seal.enforceCommercialEntitlement }
      : {}),
  };
  return postAuthenticatedJson('/api/seals', payload, existingToken, options);
}

const ALLOWED_PROF_ROLES: ReadonlySet<ProfessionalCredentialProfile['roleId']> = new Set([
  'MODELER',
  'RT',
  'RL',
  'AUDITOR',
]);

const ALLOWED_COUNCIL_SCHEMES: ReadonlySet<ProfessionalCredentialProfile['councilScheme']> = new Set([
  'CREA',
  'CRQ',
  'CFT',
  'CAU',
  'CRBIO',
  'NONE',
]);

function resolveCallerBearerToken(
  explicitToken: string | null | undefined,
  options?: CloudClientOptions,
): string | null {
  if (typeof explicitToken === 'string' && explicitToken.trim().length > 0) {
    return explicitToken.trim();
  }
  if (explicitToken === null) {
    return null;
  }
  if (memoryAuthToken) {
    return memoryAuthToken;
  }
  if (options?.fetchImpl === undefined) {
    const ss = getSessionStorageSafe();
    const stored = ss?.getItem(SESSION_TOKEN_KEY)?.trim() ?? '';
    if (stored.length > 0) {
      return stored;
    }
  }
  return null;
}

function buildCollabHeaders(
  bearerToken: string | null,
  includeJsonContentType: boolean,
  options?: CloudClientOptions,
): Record<string, string> {
  const csrfToken = readCsrfCookieToken() ?? memoryCsrfToken;
  return {
    Accept: 'application/json',
    ...(includeJsonContentType ? { 'Content-Type': 'application/json' } : {}),
    ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
    ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
    ...(options?.extraHeaders ?? {}),
  };
}

function parseProfessionalProfileRecord(raw: unknown): ProfessionalCredentialProfile | null {
  if (!isPlainObject(raw)) return null;
  const candidate = isPlainObject(raw['profile']) ? raw['profile'] : raw;
  if (!isPlainObject(candidate)) return null;

  const displayName =
    typeof candidate['displayName'] === 'string' ? candidate['displayName'].trim() : '';
  const rawRole = typeof candidate['roleId'] === 'string' ? candidate['roleId'].trim() : '';
  const rawCouncil =
    typeof candidate['councilScheme'] === 'string' ? candidate['councilScheme'].trim() : '';
  const registryCode =
    typeof candidate['registryCode'] === 'string' ? candidate['registryCode'].trim() : '';
  const defaultArtRef =
    typeof candidate['defaultArtRef'] === 'string' ? candidate['defaultArtRef'].trim() : '';
  const uf =
    typeof candidate['uf'] === 'string' && candidate['uf'].trim().length > 0
      ? candidate['uf'].trim().toUpperCase()
      : undefined;
  const specialty =
    typeof candidate['specialty'] === 'string' && candidate['specialty'].trim().length > 0
      ? candidate['specialty'].trim()
      : undefined;
  const updatedAtIso =
    typeof candidate['updatedAtIso'] === 'string' && candidate['updatedAtIso'].trim().length > 0
      ? candidate['updatedAtIso'].trim()
      : new Date().toISOString();

  if (
    !ALLOWED_PROF_ROLES.has(rawRole as ProfessionalCredentialProfile['roleId']) ||
    !ALLOWED_COUNCIL_SCHEMES.has(rawCouncil as ProfessionalCredentialProfile['councilScheme'])
  ) {
    return null;
  }
  if (!displayName && !registryCode && !defaultArtRef) {
    return null;
  }

  return {
    displayName,
    roleId: rawRole as ProfessionalCredentialProfile['roleId'],
    councilScheme: rawCouncil as ProfessionalCredentialProfile['councilScheme'],
    registryCode,
    defaultArtRef,
    ...(uf ? { uf } : {}),
    ...(specialty ? { specialty } : {}),
    updatedAtIso,
  };
}

function extractPtBrMessageFromBody(body: Record<string, unknown>, fallbackPtBr: string): string {
  if (typeof body['messagePtBr'] === 'string' && body['messagePtBr'].trim().length > 0) {
    return body['messagePtBr'].trim();
  }
  if (typeof body['detail'] === 'string' && body['detail'].trim().length > 0) {
    return body['detail'].trim();
  }
  return fallbackPtBr;
}

export async function fetchProfessionalProfileFromServer(
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<ProfessionalCredentialProfile | null> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') return null;
  const token = resolveCallerBearerToken(authToken, options);

  try {
    let res = await fetchFn(buildApiUrl('/api/account/professional-profile', options?.apiBaseUrl), {
      method: 'GET',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, false, options),
    });
    if (res.status === 401 && token !== null) {
      clearStaleBearerTokensOnly();
      res = await fetchFn(buildApiUrl('/api/account/professional-profile', options?.apiBaseUrl), {
        method: 'GET',
        credentials: 'same-origin',
        headers: buildCollabHeaders(null, false, options),
      });
    }
    if (!res.ok) return null;
    const body: unknown = await res.json().catch(() => null);
    if (isPlainObject(body) && body['profile'] === null) {
      return null;
    }
    return parseProfessionalProfileRecord(body);
  } catch {
    return null;
  }
}

export async function saveProfessionalProfileToServer(
  profile: ProfessionalCredentialProfile,
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly profile?: ProfessionalCredentialProfile;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, messagePtBr: 'Conexão de rede indisponível neste ambiente.' };
  }
  const token = resolveCallerBearerToken(authToken, options);

  try {
    let res = await fetchFn(buildApiUrl('/api/account/professional-profile', options?.apiBaseUrl), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, true, options),
      body: JSON.stringify(profile),
    });
    if (res.status === 401 && token !== null) {
      clearStaleBearerTokensOnly();
      res = await fetchFn(buildApiUrl('/api/account/professional-profile', options?.apiBaseUrl), {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildCollabHeaders(null, true, options),
        body: JSON.stringify(profile),
      });
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Não foi possível salvar a credencial profissional no servidor.',
        ),
      };
    }
    const saved = parseProfessionalProfileRecord(body) ?? profile;
    return {
      ok: true,
      profile: saved,
      messagePtBr: extractPtBrMessageFromBody(
        body,
        'Credencial profissional atualizada na conta.',
      ),
    };
  } catch {
    return { ok: false, messagePtBr: 'Falha de comunicação ao salvar a credencial profissional.' };
  }
}

export async function createServerProjectInvite(
  input: {
    readonly projectId: string;
    readonly projectTitle: string;
    readonly roleId: string;
    readonly inviteeEmail: string;
    readonly snapshot?: TwinProjectSnapshot;
  },
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly inviteToken?: string;
  readonly inviteUrl?: string;
  readonly emailDispatched?: boolean;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return { ok: false, messagePtBr: 'Conexão de rede indisponível para emitir o convite.' };
  }
  const token = resolveCallerBearerToken(authToken, options);
  const projectIdClean = input.projectId.trim();
  if (!projectIdClean) {
    return { ok: false, messagePtBr: 'Identificador do projeto inválido para convite.' };
  }

  try {
    const res = await fetchFn(
      buildApiUrl(`/api/projects/${encodeURIComponent(projectIdClean)}/invites`, options?.apiBaseUrl),
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, true, options),
        body: JSON.stringify({
          projectId: projectIdClean,
          projectTitle: input.projectTitle,
          roleId: input.roleId,
          inviteeEmail: input.inviteeEmail,
          ...(input.snapshot !== undefined ? { snapshot: input.snapshot } : {}),
        }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Não foi possível gerar o convite colaborativo no servidor.',
        ),
      };
    }
    const inviteToken =
      typeof body['inviteToken'] === 'string' && body['inviteToken'].trim().length > 0
        ? body['inviteToken'].trim()
        : undefined;
    const inviteUrl =
      typeof body['inviteUrl'] === 'string' && body['inviteUrl'].trim().length > 0
        ? body['inviteUrl'].trim()
        : undefined;
    const emailDispatched =
      typeof body['emailDispatched'] === 'boolean' ? body['emailDispatched'] : undefined;

    return {
      ok: true,
      ...(inviteToken !== undefined ? { inviteToken } : {}),
      ...(inviteUrl !== undefined ? { inviteUrl } : {}),
      ...(emailDispatched !== undefined ? { emailDispatched } : {}),
      messagePtBr: extractPtBrMessageFromBody(body, 'Convite colaborativo enviado com sucesso.'),
    };
  } catch {
    return { ok: false, messagePtBr: 'Falha de rede ao criar o convite colaborativo.' };
  }
}

export async function acceptServerProjectInvite(
  inviteToken: string,
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status?: number;
  readonly errorCode?: string;
  readonly previewOnly?: boolean;
  readonly projectId?: string;
  readonly projectTitle?: string;
  readonly ownerEmail?: string;
  readonly roleId?: string;
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanInvite = inviteToken.trim();
  if (!cleanInvite) {
    return { ok: false, messagePtBr: 'Token de convite vazio ou inválido.' };
  }
  if (typeof fetchFn !== 'function') {
    return { ok: false, messagePtBr: 'Conexão de rede indisponível para aceitar o convite.' };
  }
  const token = resolveCallerBearerToken(authToken, options);

  try {
    const res = await fetchFn(buildApiUrl('/api/projects/invites/accept', options?.apiBaseUrl), {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, true, options),
      body: JSON.stringify({ inviteToken: cleanInvite }),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      const errorCode =
        typeof body['error'] === 'string' && body['error'].trim().length > 0
          ? body['error'].trim()
          : `http_${res.status}`;
      return {
        ok: false,
        status: res.status,
        errorCode,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Convite não encontrado, expirado ou sem permissão.',
        ),
      };
    }
    const projectId =
      typeof body['projectId'] === 'string' && body['projectId'].trim().length > 0
        ? body['projectId'].trim()
        : undefined;
    const projectTitle =
      typeof body['projectTitle'] === 'string' && body['projectTitle'].trim().length > 0
        ? body['projectTitle'].trim()
        : undefined;
    const ownerEmail =
      typeof body['ownerEmail'] === 'string' && body['ownerEmail'].trim().length > 0
        ? body['ownerEmail'].trim()
        : undefined;
    const roleId =
      typeof body['roleId'] === 'string' && body['roleId'].trim().length > 0
        ? body['roleId'].trim()
        : undefined;
    const previewOnly = body['previewOnly'] === true;
    const snapshot = isValidTwinProjectSnapshot(body['snapshot']) ? body['snapshot'] : null;
    markExternalSharedProjectId(projectId ?? snapshot?.projectId);

    return {
      ok: true,
      status: res.status,
      previewOnly,
      ...(projectId !== undefined ? { projectId } : {}),
      ...(projectTitle !== undefined ? { projectTitle } : {}),
      ...(ownerEmail !== undefined ? { ownerEmail } : {}),
      ...(roleId !== undefined ? { roleId } : {}),
      snapshot,
      messagePtBr: extractPtBrMessageFromBody(
        body,
        previewOnly
          ? 'Pré-visualização do projeto compartilhado carregada. Entre ou crie sua conta para confirmar o aceite.'
          : 'Convite aceito e projeto compartilhado carregado.',
      ),
    };
  } catch {
    return { ok: false, messagePtBr: 'Falha de comunicação ao aceitar o convite do projeto.' };
  }
}

export async function revokeServerProjectInvite(
  projectId: string,
  target: {
    readonly inviteeEmail?: string;
    readonly inviteToken?: string;
    readonly roleId?: string;
  },
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{ readonly ok: boolean; readonly status: number; readonly messagePtBr: string }> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanProj = projectId.trim();
  if (!cleanProj || typeof fetchFn !== 'function') {
    return { ok: false, status: 0, messagePtBr: 'Projeto ou rede indisponível para revogação.' };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(
      buildApiUrl(`/api/projects/${encodeURIComponent(cleanProj)}/invites/revoke`, options?.apiBaseUrl),
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, true, options),
        body: JSON.stringify(target),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        status: res.status,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Não foi possível revogar este convite no servidor.',
        ),
      };
    }
    return {
      ok: true,
      status: res.status,
      messagePtBr: extractPtBrMessageFromBody(
        body,
        'Convite revogado com sucesso.',
      ),
    };
  } catch {
    return { ok: false, status: 0, messagePtBr: 'Falha de comunicação ao revogar o convite.' };
  }
}

export async function fetchPublicShortLink(
  code: string,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly code?: string;
  readonly title?: string;
  readonly projectId?: string | null;
  readonly snapshotSha256?: string;
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanCode = code.trim();
  if (!cleanCode || typeof fetchFn !== 'function') {
    return { ok: false, status: 0, messagePtBr: 'Código de link curto ausente ou inválido.' };
  }
  try {
    const res = await fetchFn(
      buildApiUrl(`/api/short-links/${encodeURIComponent(cleanCode)}`, options?.apiBaseUrl),
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', ...(options?.extraHeaders ?? {}) },
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        status: res.status,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Link curto não encontrado, expirado ou revogado.',
        ),
      };
    }
    const rec = isPlainObject(body['record']) ? body['record'] : {};
    const snapshot = isValidTwinProjectSnapshot(body['snapshot']) ? body['snapshot'] : null;
    const projectId =
      typeof body['projectId'] === 'string' && body['projectId'].trim().length > 0
        ? body['projectId'].trim()
        : snapshot?.projectId ?? null;
    const title =
      typeof rec['title'] === 'string' && rec['title'].trim().length > 0
        ? rec['title'].trim()
        : snapshot?.title ?? 'Modelo 3D Compartilhado';
    const snapshotSha256 =
      typeof rec['snapshotSha256'] === 'string' ? rec['snapshotSha256'].trim() : undefined;
    return {
      ok: true,
      status: res.status,
      code: cleanCode,
      title,
      projectId,
      ...(snapshotSha256 ? { snapshotSha256 } : {}),
      snapshot,
      messagePtBr: `Modelo compartilhado "${title}" carregado pelo link curto /k/${cleanCode}.`,
    };
  } catch {
    return { ok: false, status: 0, messagePtBr: 'Falha de rede ao consultar o link curto.' };
  }
}

export async function revokeShortLinkOnServer(
  code: string,
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{ readonly ok: boolean; readonly status: number; readonly messagePtBr: string }> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanCode = code.trim();
  if (!cleanCode || typeof fetchFn !== 'function') {
    return { ok: false, status: 0, messagePtBr: 'Código de link curto inválido.' };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(
      buildApiUrl(`/api/short-links/${encodeURIComponent(cleanCode)}/revoke`, options?.apiBaseUrl),
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, true, options),
        body: JSON.stringify({ code: cleanCode }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        status: res.status,
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Não foi possível revogar o link curto no servidor.',
        ),
      };
    }
    return {
      ok: true,
      status: res.status,
      messagePtBr: extractPtBrMessageFromBody(
        body,
        'Link curto revogado com sucesso.',
      ),
    };
  } catch {
    return { ok: false, status: 0, messagePtBr: 'Falha de comunicação ao revogar o link curto.' };
  }
}

export async function fetchServerProjectCollaboration(
  projectId: string,
  authToken: string | null,
  inviteToken?: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status?: number;
  readonly collaborators: readonly Record<string, unknown>[];
  readonly messages: readonly Record<string, unknown>[];
  readonly snapshot?: TwinProjectSnapshot | null;
  readonly raciMatrix?: TwinProjectSnapshot['raciMatrix'] | null;
  readonly rtDecisions?: TwinProjectSnapshot['rtDecisions'];
  readonly viewerRoleId?: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanProject = projectId.trim();
  if (!cleanProject || typeof fetchFn !== 'function') {
    return { ok: false, status: 0, collaborators: [], messages: [] };
  }
  const token = resolveCallerBearerToken(authToken, options);
  const query =
    typeof inviteToken === 'string' && inviteToken.trim().length > 0
      ? `?invite=${encodeURIComponent(inviteToken.trim())}`
      : '';

  try {
    const res = await fetchFn(
      buildApiUrl(`/api/projects/${encodeURIComponent(cleanProject)}/collaboration${query}`, options?.apiBaseUrl),
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, false, options),
      },
    );
    if (!res.ok) {
      return { ok: false, status: res.status, collaborators: [], messages: [] };
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (body['ok'] === false) {
      return { ok: false, status: res.status, collaborators: [], messages: [] };
    }
    const collaborators = Array.isArray(body['collaborators'])
      ? body['collaborators'].filter((item): item is Record<string, unknown> => isPlainObject(item))
      : [];
    const messages = Array.isArray(body['messages'])
      ? body['messages'].filter((item): item is Record<string, unknown> => isPlainObject(item))
      : [];
    const snapshot = isValidTwinProjectSnapshot(body['snapshot']) ? body['snapshot'] : null;
    const raciMatrix = isPlainObject(body['raciMatrix'])
      ? (body['raciMatrix'] as unknown as TwinProjectSnapshot['raciMatrix'])
      : snapshot?.raciMatrix ?? null;
    const rtDecisions = Array.isArray(body['rtDecisions'])
      ? (body['rtDecisions'] as unknown as TwinProjectSnapshot['rtDecisions'])
      : snapshot?.rtDecisions;
    const viewerRoleId =
      typeof body['viewerRoleId'] === 'string' && body['viewerRoleId'].trim().length > 0
        ? body['viewerRoleId'].trim()
        : undefined;

    return {
      ok: true,
      status: res.status,
      collaborators,
      messages,
      snapshot,
      raciMatrix,
      ...(rtDecisions !== undefined ? { rtDecisions } : {}),
      ...(viewerRoleId !== undefined ? { viewerRoleId } : {}),
    };
  } catch {
    return { ok: false, status: 0, collaborators: [], messages: [] };
  }
}

export async function appendServerProjectMessage(
  projectId: string,
  messagePayload: Record<string, unknown>,
  authToken: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly error?: string;
  readonly messagePtBr?: string;
  readonly message?: Record<string, unknown>;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanProject = projectId.trim();
  if (!cleanProject || typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Conexão de rede indisponível para sincronizar no servidor.',
    };
  }
  const token = resolveCallerBearerToken(authToken, options);
  const rawInvite = messagePayload['inviteToken'];
  const query =
    !token && typeof rawInvite === 'string' && rawInvite.trim().length > 0
      ? `?invite=${encodeURIComponent(rawInvite.trim())}`
      : '';

  const innerMessage = isPlainObject(messagePayload['message'])
    ? messagePayload['message']
    : messagePayload;

  try {
    const res = await fetchFn(
      buildApiUrl(`/api/projects/${encodeURIComponent(cleanProject)}/collaboration${query}`, options?.apiBaseUrl),
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, true, options),
        body: JSON.stringify({
          ...messagePayload,
          message: innerMessage,
        }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      const error =
        typeof body['error'] === 'string' && body['error'].trim().length > 0
          ? body['error'].trim()
          : `http_${res.status}`;
      const messagePtBr = extractPtBrMessageFromBody(
        body,
        res.status === 403
          ? 'Permissão negada pelo servidor para executar esta ação neste projeto.'
          : res.status === 402
            ? 'Plano ou habilitação comercial necessária para concluir esta operação.'
            : 'O servidor rejeitou a gravação desta ação no projeto.',
      );
      return {
        ok: false,
        status: res.status,
        error,
        messagePtBr,
      };
    }
    const savedMsg = isPlainObject(body['message']) ? body['message'] : undefined;
    return {
      ok: true,
      status: res.status,
      ...(savedMsg !== undefined ? { message: savedMsg } : {}),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Falha de comunicação com o servidor do projeto.',
    };
  }
}

export async function enrollMfaTotpOnServer(
  currentPassword: string,
  authToken?: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly secretBase32?: string;
  readonly otpauthUri?: string;
  readonly error?: string;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Conexão de rede indisponível para ativar o 2FA.',
    };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(buildApiUrl('/api/auth/mfa/enroll', options?.apiBaseUrl), {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, true, options),
      body: JSON.stringify({ currentPassword }),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false || typeof body['secretBase32'] !== 'string') {
      return {
        ok: false,
        status: res.status,
        ...(typeof body['error'] === 'string' ? { error: body['error'] } : {}),
        messagePtBr: extractPtBrMessageFromBody(
          body,
          res.status === 409
            ? 'O 2FA já está cadastrado nesta conta. Informe o código de 6 dígitos do seu aplicativo autenticador.'
            : 'Confirme sua senha atual para gerar a chave do aplicativo autenticador (2FA).',
        ),
      };
    }
    return {
      ok: true,
      status: res.status,
      secretBase32: body['secretBase32'],
      ...(typeof body['otpauthUri'] === 'string' ? { otpauthUri: body['otpauthUri'] } : {}),
      messagePtBr:
        'Chave 2FA gerada! Adicione ao seu aplicativo autenticador e digite os 6 dígitos abaixo para confirmar.',
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Não foi possível contatar o servidor para ativar o 2FA.',
    };
  }
}

export async function verifyStepUp2faOnServer(
  totpCode: string,
  authToken?: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly stepUpVerifiedAtIso?: string;
  readonly error?: string;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanCode = totpCode.replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) {
    return {
      ok: false,
      status: 400,
      error: 'INVALID_TOTP_CODE',
      messagePtBr: 'Informe os 6 dígitos numéricos do seu aplicativo autenticador.',
    };
  }
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Conexão de rede indisponível para validar o código 2FA.',
    };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(buildApiUrl('/api/auth/step-up', options?.apiBaseUrl), {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, true, options),
      body: JSON.stringify({ totpCode: cleanCode }),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      return {
        ok: false,
        status: res.status,
        ...(typeof body['error'] === 'string' ? { error: body['error'] } : {}),
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Código 2FA inválido ou já utilizado. Gere um novo código de 6 dígitos.',
        ),
      };
    }
    return {
      ok: true,
      status: res.status,
      ...(typeof body['stepUpVerifiedAtIso'] === 'string'
        ? { stepUpVerifiedAtIso: body['stepUpVerifiedAtIso'] }
        : {}),
      messagePtBr: 'Confirmação 2FA (Step-Up) validada por 10 minutos!',
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'network_unavailable',
      messagePtBr: 'Falha de comunicação ao verificar o código 2FA.',
    };
  }
}

export async function revokeSealOnCloud(
  sealId: string,
  reason: string,
  authToken?: string | null,
  options?: CloudClientOptions,
): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly errorCode?: string;
  readonly revokedAtIso?: string | null;
  readonly messagePtBr: string;
}> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanId = sealId.trim();
  const cleanReason = reason.trim();
  if (!cleanId) {
    return { ok: false, status: 400, messagePtBr: 'Identificador do selo ausente.' };
  }
  if (cleanReason.length < 5) {
    return {
      ok: false,
      status: 400,
      messagePtBr: 'Informe o motivo técnico da revogação do selo (mínimo de 5 caracteres).',
    };
  }
  if (typeof fetchFn !== 'function') {
    return {
      ok: false,
      status: 0,
      messagePtBr: 'Conexão de rede indisponível para revogar o selo.',
    };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(
      buildApiUrl(`/api/seals/${encodeURIComponent(cleanId)}/revoke`, options?.apiBaseUrl),
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, true, options),
        body: JSON.stringify({ reason: cleanReason, enforceStepUp2fa: true }),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || body['ok'] === false) {
      const errorCode =
        typeof body['error'] === 'string' && body['error'].trim().length > 0
          ? body['error'].trim()
          : undefined;
      return {
        ok: false,
        status: res.status,
        ...(errorCode ? { errorCode } : {}),
        messagePtBr: extractPtBrMessageFromBody(
          body,
          'Não foi possível revogar o selo no servidor.',
        ),
      };
    }
    return {
      ok: true,
      status: res.status,
      revokedAtIso: typeof body['revokedAtIso'] === 'string' ? body['revokedAtIso'] : null,
      messagePtBr: extractPtBrMessageFromBody(
        body,
        'Selo revogado com sucesso no registro público (/verify-stamp).',
      ),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      messagePtBr: 'Falha de comunicação ao revogar o selo.',
    };
  }
}

function extractFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const base = trimmed.split(/[\\/]/).pop() ?? '';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
  return base.slice(dotIdx).toLowerCase();
}

function normalizeDeclaredMimeForSafety(ext: string, rawMime: string): string {
  const primary = (rawMime.split(';')[0] ?? '').trim().toLowerCase();
  if (ext === '.xlsx') {
    if (
      primary === '' ||
      primary === 'text/plain' ||
      primary === 'application/octet-stream' ||
      primary === 'application/zip' ||
      primary === 'application/x-zip-compressed' ||
      primary === 'application/vnd.ms-excel'
    ) {
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }
    return primary;
  }
  if (ext === '.csv') {
    if (
      primary === '' ||
      primary === 'text/plain' ||
      primary === 'application/vnd.ms-excel' ||
      primary === 'application/octet-stream'
    ) {
      return 'text/csv';
    }
    return primary;
  }
  if (ext === '.json') {
    if (primary === '' || primary === 'text/plain' || primary === 'application/octet-stream') {
      return 'application/json';
    }
    return primary;
  }
  if (ext === '.txt' && primary === '') {
    return 'text/plain';
  }
  if (ext === '.pdf' && primary === '') {
    return 'application/pdf';
  }
  if (ext === '.svg' && primary === '') {
    return 'image/svg+xml';
  }
  return primary || 'text/plain';
}

function stripDiacriticsLower(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function resolveSubstanceKey(analyteName: string | null, casNumber: string | null): string {
  if (casNumber) {
    const byCas = SUBSTANCE_ALIASES[casNumber.trim()];
    if (byCas) return byCas;
  }
  if (analyteName) {
    const normalized = stripDiacriticsLower(analyteName);
    const direct = SUBSTANCE_ALIASES[normalized];
    if (direct) return direct;
    const compact = normalized.replace(/[^a-z0-9]+/g, ' ').trim();
    const byCompact = SUBSTANCE_ALIASES[compact];
    if (byCompact) return byCompact;
    for (const [alias, key] of Object.entries(SUBSTANCE_ALIASES)) {
      if (alias.length >= 4 && normalized.includes(alias)) {
        return key;
      }
    }
    const slug = normalized.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (slug.length > 0) return slug;
  }
  return 'benzene';
}

const ENRICHED_EDD_COLUMN_ALIASES: Readonly<Record<string, readonly string[]>> = {
  project_code: ['codigo_projeto', 'cod_projeto', 'projeto', 'id_projeto', 'obra', 'project_id', 'project_number', 'facility_code'],
  project_name: ['nome_projeto', 'empreendimento', 'area', 'site', 'site_name', 'facility_name'],
  campaign_code: ['campanha', 'codigo_campanha', 'etapa', 'monitoramento', 'sampling_event', 'event_code', 'sampling_round'],
  lab_name: ['laboratorio', 'lab', 'emissor', 'lab_name', 'lab_name_code', 'laboratory'],
  report_id: ['laudo', 'numero_laudo', 'relatorio', 'relatorio_ensaio', 'boletim', 'lab_report_id', 'lab_report_number', 'report_number'],
  station_id: ['id_ponto',
    'poco',
    'estacao',
    'ponto',
    'ponto_coleta',
    'ponto_amostragem',
    'local',
    'id_poco',
    'station',
    'station_id',
    'well',
    'well_id',
    'monitoring_well',
    'sys_loc_code',
    'location_id',
    'loc_id',
    'location_code',
    'loccode',
    'loc_code',
  ],
  station_type: ['tipo_estacao', 'tipo_ponto', 'loc_type', 'location_type'],
  coord_easting: ['x_m', 'utm_e', 'este', 'easting', 'coord_e', 'x', 'x_coord', 'longitude', 'lon', 'long'],
  coord_northing: ['y_m', 'utm_n', 'norte', 'northing', 'coord_n', 'y', 'y_coord', 'latitude', 'lat'],
  coord_elevation_m: ['cota', 'elevacao', 'altitude', 'z', 'cota_boca_m', 'elev', 'elevation', 'rl_m'],
  crs_epsg: ['epsg', 'crs', 'datum', 'sistema_coordenadas', 'srid', 'coord_type_code', 'coord_sys', 'coordinate_system'],
  depth_top_m: ['prof_topo', 'profundidade_topo', 'prof_inicial', 'profundidade_inicial', 'prof_de', 'de_m', 'start_depth', 'top_depth', 'depth_from'],
  depth_bottom_m: ['prof_base', 'profundidade_base', 'prof_final', 'profundidade_final', 'prof_ate', 'ate_m', 'end_depth', 'bottom_depth', 'depth_to'],
  screen_top_m: ['filtro_topo', 'secao_filtrante_topo', 'topo_filtro_m', 'screen_top_depth', 'screen_from'],
  screen_bottom_m: ['filtro_base', 'secao_filtrante_base', 'base_filtro_m', 'screen_bottom_depth', 'screen_to'],
  sample_id: ['id_medicao', 'amostra', 'id_amostra', 'codigo_amostra', 'amostra_campo', 'sample', 'sample_id', 'sys_sample_code', 'field_sample_id', 'samplecode', 'sample_code', 'field_id'],
  lab_sample_id: ['amostra_lab', 'id_amostra_lab', 'codigo_lab', 'lab_sample_id', 'lab_id'],
  matrix: ['matriz', 'meio', 'tipo_matriz', 'matrix', 'matrix_code', 'lab_matrix_code', 'sample_matrix', 'matrix_type'],
  cas_number: ['cas', 'numero_cas', 'num_cas', 'cas_rn', 'cas_no', 'chemcode'],
  analyte_name: ['parametro', 'substancia', 'analito', 'composto', 'ensaio', 'analyte', 'analyte_name', 'parameter', 'chemical_name', 'param_name', 'originalchemname', 'chemname'],
  result_prefix: ['prefixo', 'sinal', 'operador', 'prefix'],
  result_value: ['valor_exibido', 'resultado', 'valor', 'concentracao', 'teor', 'result_value', 'result', 'result_numeric', 'report_result_text', 'result_text', 'concentration', 'value'],
  result_unit: ['unidade', 'unid', 'unidade_resultado', 'result_unit', 'units', 'unit'],
  qualifier: ['qualificador', 'flag', 'qualificadores', 'sinalizador', 'lab_qualifiers', 'interpreted_qualifiers', 'qualifier'],
  detect_flag: ['detectado', 'flag_deteccao', 'detect_flag', 'detected'],
  detection_limit: ['ld', 'ldm', 'mdl', 'lod', 'limite_deteccao', 'limite_de_deteccao', 'detection_limit', 'method_detection_limit'],
  quantitation_limit: ['lq', 'lqm', 'loq', 'pql', 'rl', 'eql', 'lor', 'limite_quantificacao', 'limite_de_quantificacao', 'quantitation_limit', 'reporting_detection_limit'],
  analytical_method: ['metodo', 'metodo_analitico', 'norma', 'metodologia', 'analytical_method', 'lab_anl_method_name', 'method_name'],
  sampled_date: ['data_coleta', 'data_de_coleta', 'data_amostragem', 'dt_coleta', 'data', 'coleta', 'date', 'sample_date', 'sampled_date', 'sampled_date_time', 'collection_date'],
  analyzed_date: ['data_analise', 'data_de_analise', 'data_ensaio', 'dt_analise', 'analysis_date', 'analysed_date'],
  received_date: ['data_recebimento', 'dt_recebimento', 'lab_receipt_date', 'received_date', 'date_received'],
};

export async function processUploadedFileBytes(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
  currentSnapshot: TwinProjectSnapshot,
): Promise<UploadedFileProcessResult> {
  const safeName = fileName.trim() || 'arquivo_sem_nome';
  const ext = extractFileExtension(safeName);
  const effectiveMime = normalizeDeclaredMimeForSafety(ext, mimeType || '');

  // Step 1: Always run EDMS binary magic-byte & active-script safety inspection lazily
  const { inspectFileMagicAndSafety } = await import('../domain/edmsDocumentVault.ts');
  const inspection = inspectFileMagicAndSafety(safeName, effectiveMime, bytes);
  const safetyVerdict: FileSafetySummary = {
    safe: inspection.safe,
    detectedKind: inspection.detectedKind,
    rejectionCodes: inspection.rejectionCodes,
    reasons: inspection.reasons,
  };

  const hasHardSecurityBlock =
    inspection.detectedKind === 'html_or_svg' ||
    inspection.detectedKind === 'executable' ||
    inspection.detectedKind === 'macro_office' ||
    inspection.rejectionCodes.some((code) => HARD_SECURITY_REJECTION_CODES.has(code));

  const isAllowedDomainTextFallback =
    !inspection.safe &&
    !hasHardSecurityBlock &&
    inspection.detectedKind === 'plaintext' &&
    DOMAIN_TEXT_EXTENSIONS.has(ext) &&
    inspection.rejectionCodes.every((code) => code === 'UNSUPPORTED_MIME');

  if (!inspection.safe && !isAllowedDomainTextFallback) {
    const codes = inspection.rejectionCodes.join(', ') || 'BLOCKED_UNSAFE';
    return {
      ok: false,
      blocked: true,
      kind: 'blocked',
      fileName: safeName,
      nextSnapshot: currentSnapshot,
      safetyVerdict,
      summary: `Arquivo "${safeName}" bloqueado por segurança (${codes}): ${inspection.reasons[0] ?? 'conteúdo não permitido'}.`,
    };
  }

  // Step 2A: Real Multi-Sheet OOXML (.xlsx) Intake BEFORE UTF-8 plaintext decoding
  if (ext === '.xlsx' || inspection.detectedKind === 'zip_ooxml_xlsx') {
    const { resolveEddMedium, scaleEddValue } = await import('../domain/analyticalEddMedium.ts');
    const [xlsxMod, limsMod] = await Promise.all([
      import('../domain/xlsxAndGeodeticIntakeEngine.ts'),
      import('../domain/limsEddUniversalParser.ts'),
    ]);

    const extraction = await xlsxMod.extractXlsxWorkbookToCsvTables(bytes);
    if (!extraction.ok) {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        importedObservationsCount: 0,
        importedElementsCount: 0,
        addedObservations: 0,
        addedElements: 0,
        safetyVerdict,
        summary: extraction.messagePtBr,
      };
    }

    const tsvProfiles = [
      {
        ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
        delimiter: '\t' as const,
        decimalSeparator: '.' as const,
        explicitDateFormat: 'ISO_YYYY_MM_DD' as const,
        columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
      },
      {
        ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
        delimiter: '\t' as const,
        decimalSeparator: '.' as const,
        explicitDateFormat: 'BR_DD_MM_YYYY' as const,
        columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
      },
      {
        ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
        delimiter: '\t' as const,
        decimalSeparator: ',' as const,
        explicitDateFormat: 'BR_DD_MM_YYYY' as const,
        columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
      },
      {
        ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
        delimiter: '\t' as const,
        decimalSeparator: ',' as const,
        explicitDateFormat: 'ISO_YYYY_MM_DD' as const,
        columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
      },
    ];

    const sheetsToScan =
      extraction.analyticalSheets.length > 0 ? extraction.analyticalSheets : extraction.sheets;

    const aggregatedRecords: ReturnType<typeof limsMod.parseLimsEddText>['records'][number][] = [];
    let matchedSheetsCount = 0;
    let labRejectedCount = 0;
    let totalCensored = 0;

    for (const sheet of sheetsToScan) {
      if (sheet.tsvText.trim().length === 0) continue;
      let bestSheetReport = limsMod.parseLimsEddText(sheet.tsvText, tsvProfiles[0]!);
      for (let i = 1; i < tsvProfiles.length; i += 1) {
        const candidateReport = limsMod.parseLimsEddText(sheet.tsvText, tsvProfiles[i]!);
        if (candidateReport.records.length > bestSheetReport.records.length) {
          bestSheetReport = candidateReport;
        }
      }
      if (bestSheetReport.records.length > 0) {
        matchedSheetsCount += 1;
        for (const rec of bestSheetReport.records) {
          if (rec.rejectedByValidator) {
            labRejectedCount += 1;
            continue;
          }
          if (rec.belowDetectionLimit) totalCensored += 1;
          aggregatedRecords.push(rec);
        }
      }
    }

    if (aggregatedRecords.length === 0) {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        importedObservationsCount: 0,
        importedElementsCount: 0,
        addedObservations: 0,
        addedElements: 0,
        safetyVerdict,
        summary: `Nenhuma linha analítica reconhecível encontrada nas ${extraction.sheets.length} aba(s) da planilha "${safeName}" (${labRejectedCount} com rejeição R do laboratório). Verifique colunas de Ponto/Amostra, Parâmetro e Resultado.`,
      };
    }

    const stations = xlsxMod.extractStationsFromEddRecords(aggregatedRecords, safeName);
    const projected = xlsxMod.projectParsedStationsIntoSnapshot(currentSnapshot, stations, {
      defaultCrsEpsg: currentSnapshot.crsEpsg,
      sourceFile: safeName,
    });

    const baseStamp = Date.now();
    const newObservations: AnalyticalObservation[] = [];

    for (let idx = 0; idx < aggregatedRecords.length; idx += 1) {
      const rec = aggregatedRecords[idx];
      if (!rec) continue;
      const rawConc = rec.belowDetectionLimit
        ? (rec.censoringLimit ?? rec.detectionLimit ?? rec.quantitationLimit ?? 0)
        : rec.numericValue;
      if (rawConc === null || !Number.isFinite(rawConc) || rawConc < 0) continue;

      const substanceKey = resolveSubstanceKey(rec.analyteName, rec.casNumber);
      const { matrix, unit, multiplier } = resolveEddMedium(rec.matrix, rec.resultUnit);
      const concentration = scaleEddValue(rawConc, multiplier);
      const lookupKey = xlsxMod.resolveStationLookupKey(rec.stationId, rec.sampleId);
      const elementId =
        projected.elementIdByStationKey[lookupKey] ??
        projected.elementIdByStationKey['__site_default__'] ??
        'site-well-01';
      const sampledAtIso =
        rec.sampledTimestampIso ??
        (rec.sampledDateIso ? `${rec.sampledDateIso}T12:00:00Z` : new Date().toISOString());

      newObservations.push({
        id: `obs-xlsx-${baseStamp}-${idx + 1}`,
        elementId,
        campaignCode: rec.campaignCode ?? rec.reportId ?? 'XLSX-UPLOAD',
        sampledAtIso,
        substanceKey,
        matrix,
        concentration,
        unit,
        ...(rec.belowDetectionLimit ? { belowDetectionLimit: true } : {}),
        ...(rec.detectionLimit !== null && rec.detectionLimit > 0
          ? { lod: scaleEddValue(rec.detectionLimit, multiplier) }
          : {}),
        ...(rec.quantitationLimit !== null && rec.quantitationLimit > 0
          ? { loq: scaleEddValue(rec.quantitationLimit, multiplier) }
          : {}),
      });
    }

    if (newObservations.length === 0) {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        importedObservationsCount: 0,
        importedElementsCount: 0,
        addedObservations: 0,
        addedElements: 0,
        safetyVerdict,
        summary: `Planilha "${safeName}" lida (${matchedSheetsCount} aba(s)), mas sem medições numéricas aproveitáveis.`,
      };
    }

    const nextSnapshot: TwinProjectSnapshot = {
      ...projected.nextSnapshot,
      updatedAtIso: new Date().toISOString(),
      observations: [...currentSnapshot.observations, ...newObservations],
    };

    return {
      ok: true,
      kind: 'lims_csv',
      fileName: safeName,
      importedObservationsCount: newObservations.length,
      importedElementsCount: projected.addedElements.length,
      addedObservations: newObservations.length,
      addedElements: projected.addedElements.length,
      nextSnapshot,
      safetyVerdict,
      summary: `Planilha "${safeName}" importada (${matchedSheetsCount} aba(s)): ${newObservations.length} medição(ões) e ${projected.addedElements.length} ponto(s) espacial(is) novo(s) no gêmeo (${totalCensored} censurada(s) <LD; ${labRejectedCount} com rejeição R excluída(s)).`,
    };
  }

  const decodedText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);

  // Step 2B: CSV / TSV LIMS/EDD laboratory ingestion with geodetic station projection
  if (ext === '.csv' || ext === '.tsv') {
    const { resolveEddMedium, scaleEddValue } = await import('../domain/analyticalEddMedium.ts');
    const [limsMod, xlsxMod] = await Promise.all([
      import('../domain/limsEddUniversalParser.ts'),
      import('../domain/xlsxAndGeodeticIntakeEngine.ts'),
    ]);

    const cleanedCsvText = xlsxMod.stripLeadingCsvMetadataRows(decodedText);
    const firstNonEmptyLine =
      cleanedCsvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0) ?? '';

    const tabCount = (firstNonEmptyLine.match(/\t/g) ?? []).length;
    const semiCount = (firstNonEmptyLine.match(/;/g) ?? []).length;
    const commaCount = (firstNonEmptyLine.match(/,/g) ?? []).length;

    const candidates =
      ext === '.tsv' || (tabCount > semiCount && tabCount > commaCount)
        ? [
            {
              ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
              delimiter: '\t' as const,
              decimalSeparator: '.' as const,
              explicitDateFormat: 'ISO_YYYY_MM_DD' as const,
              columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
            },
            {
              ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
              delimiter: '\t' as const,
              columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
            },
          ]
        : semiCount >= commaCount && semiCount > 0
          ? [
              {
                ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
                columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
              },
              {
                ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
                decimalSeparator: '.' as const,
                explicitDateFormat: 'ISO_YYYY_MM_DD' as const,
                columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
              },
              {
                ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
                decimalSeparator: '.' as const,
                explicitDateFormat: 'BR_DD_MM_YYYY' as const,
                columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
              },
            ]
          : [
              {
                ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
                delimiter: ',' as const,
                decimalSeparator: '.' as const,
                explicitDateFormat: 'ISO_YYYY_MM_DD' as const,
                columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
              },
              {
                ...limsMod.SIMPLIFIED_BR_CSV_PROFILE,
                delimiter: ',' as const,
                decimalSeparator: '.' as const,
                explicitDateFormat: 'BR_DD_MM_YYYY' as const,
                columnAliases: ENRICHED_EDD_COLUMN_ALIASES,
              },
              limsMod.EQUIS_4FILE_CHEM_PROFILE,
              limsMod.ESDAT_CHEMISTRY_PROFILE,
            ];

    let bestReport = limsMod.parseLimsEddText(
      cleanedCsvText,
      candidates[0] ?? limsMod.SIMPLIFIED_BR_CSV_PROFILE,
    );
    for (let i = 1; i < candidates.length; i += 1) {
      const profile = candidates[i];
      if (!profile) continue;
      const report = limsMod.parseLimsEddText(cleanedCsvText, profile);
      if (report.records.length > bestReport.records.length) {
        bestReport = report;
      }
    }

    const usableRecords = bestReport.records.filter((record) => !record.rejectedByValidator);
    const labRejectedCount = bestReport.records.length - usableRecords.length;
    if (usableRecords.length === 0) {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        importedObservationsCount: 0,
        importedElementsCount: 0,
        addedObservations: 0,
        addedElements: 0,
        safetyVerdict,
        summary: `Nenhum registro analítico válido encontrado em "${safeName}" (${bestReport.rejectedRows.length} linha(s) inválida(s); ${labRejectedCount} com rejeição R do laboratório).`,
      };
    }

    const stations = xlsxMod.extractStationsFromEddRecords(usableRecords, safeName);
    const projected = xlsxMod.projectParsedStationsIntoSnapshot(currentSnapshot, stations, {
      defaultCrsEpsg: currentSnapshot.crsEpsg,
      sourceFile: safeName,
    });

    const baseStamp = Date.now();
    const newObservations: AnalyticalObservation[] = [];

    for (let idx = 0; idx < usableRecords.length; idx += 1) {
      const rec = usableRecords[idx];
      if (!rec) continue;
      const rawConc = rec.belowDetectionLimit
        ? (rec.censoringLimit ?? rec.detectionLimit ?? rec.quantitationLimit ?? 0)
        : rec.numericValue;
      if (rawConc === null || !Number.isFinite(rawConc) || rawConc < 0) continue;

      const substanceKey = resolveSubstanceKey(rec.analyteName, rec.casNumber);
      const { matrix, unit, multiplier } = resolveEddMedium(rec.matrix, rec.resultUnit);
      const concentration = scaleEddValue(rawConc, multiplier);
      const lookupKey = xlsxMod.resolveStationLookupKey(rec.stationId, rec.sampleId);
      const elementId =
        projected.elementIdByStationKey[lookupKey] ??
        projected.elementIdByStationKey['__site_default__'] ??
        'site-well-01';
      const sampledAtIso =
        rec.sampledTimestampIso ??
        (rec.sampledDateIso ? `${rec.sampledDateIso}T12:00:00Z` : new Date().toISOString());

      newObservations.push({
        id: `obs-csv-${baseStamp}-${idx + 1}`,
        elementId,
        campaignCode: rec.campaignCode ?? rec.reportId ?? 'CSV-UPLOAD',
        sampledAtIso,
        substanceKey,
        matrix,
        concentration,
        unit,
        ...(rec.belowDetectionLimit ? { belowDetectionLimit: true } : {}),
        ...(rec.detectionLimit !== null && rec.detectionLimit > 0
          ? { lod: scaleEddValue(rec.detectionLimit, multiplier) }
          : {}),
        ...(rec.quantitationLimit !== null && rec.quantitationLimit > 0
          ? { loq: scaleEddValue(rec.quantitationLimit, multiplier) }
          : {}),
      });
    }

    if (newObservations.length === 0) {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        importedObservationsCount: 0,
        importedElementsCount: 0,
        addedObservations: 0,
        addedElements: 0,
        safetyVerdict,
        summary: `Planilha "${safeName}" lida, mas sem medições numéricas aproveitáveis.`,
      };
    }

    const nextSnapshot: TwinProjectSnapshot = {
      ...projected.nextSnapshot,
      updatedAtIso: new Date().toISOString(),
      observations: [...currentSnapshot.observations, ...newObservations],
    };

    return {
      ok: true,
      kind: 'lims_csv',
      fileName: safeName,
      importedObservationsCount: newObservations.length,
      importedElementsCount: projected.addedElements.length,
      addedObservations: newObservations.length,
      addedElements: projected.addedElements.length,
      nextSnapshot,
      safetyVerdict,
      summary: `CSV LIMS "${safeName}" importado: ${newObservations.length} medição(ões) adicionada(s) ao gêmeo (${usableRecords.filter((record) => record.belowDetectionLimit).length} censurada(s) <LD; ${labRejectedCount} com rejeição R excluída(s)).`,
    };
  }

  // Step 3: JSON project snapshot, CompleteEcbtProjectBundle (.ecbt.json / .ecbt), or GeoJSON spatial FeatureCollection / Feature
  if (
    ext === '.json' ||
    ext === '.geojson' ||
    ((ext === '.ecbt' || ext === '.ecokey') && decodedText.trimStart().startsWith('{'))
  ) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(decodedText);
    } catch {
      return {
        ok: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Arquivo "${safeName}" não contém JSON sintaticamente válido.`,
      };
    }

    if (
      isPlainObject(parsed) &&
      (parsed['schemaVersion'] === 'ecbt.project-bundle/2.1.0' ||
        (typeof parsed['schemaVersion'] === 'string' && Array.isArray(parsed['stamps'])))
    ) {
      const { ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION, parseCompleteEcbtProjectBundleJson } =
        await import('../domain/stampsRoutesLicensesSanitationEngine.ts');
      if (parsed['schemaVersion'] !== ECBT_COMPLETE_BUNDLE_SCHEMA_VERSION) {
        return {
          ok: false,
          kind: 'error',
          fileName: safeName,
          nextSnapshot: currentSnapshot,
          safetyVerdict,
          summary: `Versão de envelope .ecbt incompatível ("${String(parsed['schemaVersion'])}").`,
        };
      }
      const bundleRes = parseCompleteEcbtProjectBundleJson(decodedText);
      if (!bundleRes.ok || !isValidTwinProjectSnapshot(bundleRes.bundle.snapshot)) {
        return {
          ok: false,
          kind: 'error',
          fileName: safeName,
          nextSnapshot: currentSnapshot,
          safetyVerdict,
          summary: !bundleRes.ok
            ? bundleRes.messagePtBr
            : `Pacote .ecbt "${safeName}" não contém um snapshot 3D válido.`,
        };
      }
      const restoredSnap: TwinProjectSnapshot = {
        ...bundleRes.bundle.snapshot,
        updatedAtIso: bundleRes.bundle.snapshot.updatedAtIso || new Date().toISOString(),
      };
      return {
        ok: true,
        kind: 'ecbt_bundle',
        fileName: safeName,
        nextSnapshot: restoredSnap,
        importedElementsCount: restoredSnap.elements.length,
        importedObservationsCount: restoredSnap.observations.length,
        restoredGovernance: {
          stamps: bundleRes.bundle.stamps,
          routes: bundleRes.bundle.routes,
          permits: bundleRes.bundle.permits,
          conditions: bundleRes.bundle.conditions,
          pdcaActions: bundleRes.bundle.pdcaActions,
          contenciosos: bundleRes.bundle.contenciosos,
          mtrRecords: bundleRes.bundle.mtrRecords,
        },
        restoredActivePlugins: bundleRes.bundle.activePlugins,
        bundleSha256: bundleRes.bundle.sha256,
        safetyVerdict,
        summary: `Pacote completo .ecbt "${restoredSnap.title}" verificado por SHA-256 (#${bundleRes.bundle.sha256.slice(0, 12)}) e reaberto (${restoredSnap.elements.length} elementos · ${restoredSnap.observations.length} observações).`,
      };
    }

    if (isPlainObject(parsed) && parsed['containerSchema'] === 'ecbt.container/2.0.0') {
      const { hydrateLegacyEcbtPayloadToSnapshot } = await import(
        '../domain/ioExportAndLegacyHydrationEngine.ts'
      );
      const hydrated = hydrateLegacyEcbtPayloadToSnapshot(decodedText);
      if (hydrated.ok) {
        return {
          ok: true,
          kind: 'ecbt_bundle',
          fileName: safeName,
          nextSnapshot: hydrated.snapshot,
          importedElementsCount: hydrated.auditSummary.elementsCount,
          importedObservationsCount: hydrated.auditSummary.observationsCount,
          legacyAuditSummary: hydrated.auditSummary,
          warnings: hydrated.warnings,
          safetyVerdict,
          summary: `Conteiner .ecbt v2 "${hydrated.snapshot.title}" hidratado com marcacao unverified_legacy (${hydrated.auditSummary.elementsCount} elementos · ${hydrated.auditSummary.observationsCount} observacoes).`,
        };
      }
      if (hydrated.errorCode === 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED') {
        return {
          ok: false,
          blocked: true,
          kind: 'blocked',
          fileName: safeName,
          nextSnapshot: currentSnapshot,
          safetyVerdict,
          summary: `Conteiner .ecbt v2 "${safeName}" bloqueado por seguranca (${hydrated.errorCode}): ${hydrated.errorMessage}`,
        };
      }
      return {
        ok: false,
        blocked: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Conteiner .ecbt v2 "${safeName}" rejeitado (${hydrated.errorCode}): ${hydrated.errorMessage}`,
      };
    }

    if (isValidTwinProjectSnapshot(parsed)) {
      const restored: TwinProjectSnapshot = {
        ...parsed,
        updatedAtIso: parsed.updatedAtIso || new Date().toISOString(),
      };
      return {
        ok: true,
        kind: 'json_snapshot',
        fileName: safeName,
        nextSnapshot: restored,
        importedElementsCount: restored.elements.length,
        importedObservationsCount: restored.observations.length,
        safetyVerdict,
        summary: `Projeto "${restored.title}" restaurado de "${safeName}" (${restored.elements.length} elementos · ${restored.observations.length} observações).`,
      };
    }

    if (isPlainObject(parsed) && isValidTwinProjectSnapshot(parsed['snapshot'])) {
      const innerSnap = parsed['snapshot'];
      const restored: TwinProjectSnapshot = {
        ...innerSnap,
        updatedAtIso: innerSnap.updatedAtIso || new Date().toISOString(),
      };
      return {
        ok: true,
        kind: 'ecbt_bundle',
        fileName: safeName,
        nextSnapshot: restored,
        importedElementsCount: restored.elements.length,
        importedObservationsCount: restored.observations.length,
        safetyVerdict,
        summary: `Pacote "${restored.title}" restaurado de "${safeName}" (${restored.elements.length} elementos · ${restored.observations.length} observações).`,
      };
    }

    if (
      isPlainObject(parsed) &&
      (parsed['type'] === 'FeatureCollection' || parsed['type'] === 'Feature')
    ) {
      const { projectGeoJsonIntoSnapshot } = await import(
        '../domain/xlsxAndGeodeticIntakeEngine.ts'
      );
      const geoProjected = projectGeoJsonIntoSnapshot(parsed, safeName, currentSnapshot);
      if (geoProjected.addedElements.length === 0) {
        return {
          ok: false,
          kind: 'error',
          fileName: safeName,
          nextSnapshot: currentSnapshot,
          importedElementsCount: 0,
          addedElements: 0,
          safetyVerdict,
          summary: `GeoJSON "${safeName}" não possui geometrias válidas com coordenadas numéricas.`,
        };
      }
      return {
        ok: true,
        kind: 'geojson',
        fileName: safeName,
        importedElementsCount: geoProjected.addedElements.length,
        addedElements: geoProjected.addedElements.length,
        importedObservationsCount: 0,
        addedObservations: 0,
        nextSnapshot: geoProjected.nextSnapshot,
        safetyVerdict,
        summary: `GeoJSON "${safeName}" importado: ${geoProjected.addedElements.length} elemento(s) espacial(is) adicionado(s) ao gêmeo (${geoProjected.detectedRegime}).`,
      };
    }
    if (isPlainObject(parsed) && parsed['schemaVersion'] === 'ecbt.container/2.0.0') {
      const { importEcbtContainerJsonV2 } = await import('../domain/ecbtContainerIo.ts');
      const v2Res = await importEcbtContainerJsonV2(decodedText);
      if (!v2Res.ok || !isValidTwinProjectSnapshot(v2Res.snapshot)) {
        return {
          ok: false,
          kind: 'error',
          fileName: safeName,
          nextSnapshot: currentSnapshot,
          safetyVerdict,
          summary: !v2Res.ok
            ? `Falha de integridade no contêiner .ecbt v2 ("${safeName}"): ${v2Res.message}`
            : `Contêiner .ecbt v2 "${safeName}" não contém um snapshot 3D válido.`,
        };
      }
      return {
        ok: true,
        kind: 'ecbt_bundle',
        fileName: safeName,
        nextSnapshot: v2Res.snapshot,
        importedElementsCount: v2Res.snapshot.elements.length,
        importedObservationsCount: v2Res.snapshot.observations.length,
        safetyVerdict,
        summary: `Contêiner .ecbt v2 "${v2Res.snapshot.title}" verificado (SHA-256 + SHA3-256) e reaberto (${v2Res.snapshot.elements.length} elementos · ${v2Res.snapshot.observations.length} observações).`,
      };
    }

    if (isPlainObject(parsed) && parsed['containerSchema'] === 'ecbt.container/2.0.0') {
      const { inspectPortableKey } = await import('../domain/legacyKeyCodec.ts');
      const keyResult = inspectPortableKey(decodedText);
      const v2Payload = isPlainObject(parsed['payload']) ? parsed['payload'] : null;
      const embeddedSnap = isValidTwinProjectSnapshot(parsed['snapshot'])
        ? parsed['snapshot']
        : v2Payload && isValidTwinProjectSnapshot(v2Payload['snapshot'])
          ? v2Payload['snapshot']
          : null;
      if (keyResult.ok && embeddedSnap !== null) {
        return {
          ok: true,
          kind: 'ecbt_bundle',
          fileName: safeName,
          nextSnapshot: embeddedSnap,
          importedElementsCount: embeddedSnap.elements.length,
          importedObservationsCount: embeddedSnap.observations.length,
          safetyVerdict,
          summary: `Contêiner .ecbt v2 "${embeddedSnap.title}" reaberto (${embeddedSnap.elements.length} elementos · ${embeddedSnap.observations.length} observações).`,
        };
      }
      return {
        ok: keyResult.ok,
        kind: keyResult.ok ? 'legacy_key' : 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Contêiner .ecbt v2 ("${safeName}"): ${keyResult.humanExplanation}`,
      };
    }
  }

  // Step 4: Portable legacy key (.ecbt / .ecokey / .txt)
  if (ext === '.ecbt' || ext === '.ecokey' || ext === '.txt') {
    const { hydrateLegacyEcbtPayloadToSnapshot } = await import(
      '../domain/ioExportAndLegacyHydrationEngine.ts'
    );
    const hydrated = hydrateLegacyEcbtPayloadToSnapshot(decodedText);
    if (hydrated.ok) {
      return {
        ok: true,
        kind: 'legacy_key',
        fileName: safeName,
        nextSnapshot: hydrated.snapshot,
        importedElementsCount: hydrated.auditSummary.elementsCount,
        importedObservationsCount: hydrated.auditSummary.observationsCount,
        legacyAuditSummary: hydrated.auditSummary,
        warnings: hydrated.warnings,
        safetyVerdict,
        summary: `Chave legada ${hydrated.sourceFormat} ("${safeName}") hidratada em "${hydrated.snapshot.title}" (${hydrated.auditSummary.elementsCount} elementos, ${hydrated.auditSummary.observationsCount} observacoes, origem unverified_legacy).`,
      };
    }
    if (hydrated.errorCode === 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED') {
      return {
        ok: false,
        blocked: true,
        kind: 'blocked',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Arquivo "${safeName}" bloqueado por seguranca (${hydrated.errorCode}): ${hydrated.errorMessage}`,
      };
    }
    if (
      hydrated.errorCode === 'LEGACY_CHECKSUM_MISMATCH' ||
      hydrated.errorCode === 'LEGACY_INVALID_PAYLOAD_ENCODING' ||
      hydrated.errorCode === 'LEGACY_INVALID_JSON' ||
      hydrated.errorCode === 'LEGACY_PAYLOAD_SCHEMA_INVALID' ||
      hydrated.errorCode === 'LEGACY_INPUT_TOO_LARGE' ||
      hydrated.errorCode === 'LEGACY_ENCRYPTED_TYPE_D_UNSUPPORTED'
    ) {
      return {
        ok: false,
        blocked: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Chave legada em "${safeName}" rejeitada (${hydrated.errorCode}): ${hydrated.errorMessage}`,
      };
    }
    if (ext === '.ecbt' || ext === '.ecokey') {
      return {
        ok: false,
        blocked: false,
        kind: 'error',
        fileName: safeName,
        nextSnapshot: currentSnapshot,
        safetyVerdict,
        summary: `Chave invalida em "${safeName}" (${hydrated.errorCode}): ${hydrated.errorMessage}`,
      };
    }
  }

  // Step 5: Safe fallback classification via Drop-to-Twin intent engine
  const { classifyAndPlanDroppedFiles } = await import('../domain/dropToTwinIntentEngine.ts');
  const intake = classifyAndPlanDroppedFiles([
    {
      fileName: safeName,
      mimeType: effectiveMime,
      sampleText: decodedText.slice(0, 4096),
      headerBytes: bytes.subarray(0, 4096),
    },
  ]);
  const primary = intake.classifications[0];

  return {
    ok: true,
    kind: 'classified_document',
    fileName: safeName,
    nextSnapshot: currentSnapshot,
    safetyVerdict,
    summary: `Arquivo seguro "${safeName}" classificado como ${primary?.intent ?? 'documento'} (pipeline: ${primary?.recommendedPipeline ?? 'manual'}).`,
  };
}

export type ExpressCheckoutSku = 'pro_monthly' | 'pro_annual' | 'iso14021_seal';

export function resolveExpressCheckoutSkuFromSearch(rawSearch?: string): ExpressCheckoutSku | null {
  try {
    const search = rawSearch ?? globalThis.location?.search ?? '';
    if (!search) return null;
    const params = new URLSearchParams(search);
    if (params.get('checkout')) return null;
    const item = params.get('item')?.trim().toLowerCase() ?? '';
    if (item === 'iso14021_seal') return 'iso14021_seal';
    const plan = params.get('plan')?.trim().toLowerCase() ?? '';
    if (plan === 'pro') {
      return params.get('billing')?.trim().toLowerCase() === 'annual' ? 'pro_annual' : 'pro_monthly';
    }
    return null;
  } catch {
    return null;
  }
}

export function inferActiveCheckoutCurrencyFromBrowser(): 'BRL' | 'USD' | 'EUR' {
  try {
    const loc = globalThis.location;
    if (loc) {
      const sp = new URLSearchParams(loc.search || '');
      const qCur = (sp.get('currency') ?? '').trim().toUpperCase();
      if (qCur === 'USD' || qCur === 'EUR' || qCur === 'BRL') return qCur;
      const qJur = (sp.get('jurisdiction') ?? '').trim().toLowerCase();
      if (qJur === 'us_epa' || qJur === 'us' || qJur === 'epa') return 'USD';
      if (qJur.startsWith('eu') || qJur === 'rivm' || qJur === 'bbodschv') return 'EUR';
      const qLang = (sp.get('lang') ?? '').trim().toLowerCase();
      if (qLang === 'en-us' || qLang === 'en') return 'USD';
      if (
        qLang === 'en-gb' ||
        qLang.startsWith('de') ||
        qLang.startsWith('fr') ||
        qLang.startsWith('es-es') ||
        qLang.startsWith('it') ||
        qLang.startsWith('pl') ||
        qLang.startsWith('sv')
      ) {
        return 'EUR';
      }
      const pathSeg = (loc.pathname.split('/').filter(Boolean)[0] ?? '').toLowerCase();
      if (pathSeg === 'en-us' || pathSeg === 'en') return 'USD';
      if (
        pathSeg === 'de-de' ||
        pathSeg === 'fr-fr' ||
        pathSeg === 'es-es' ||
        pathSeg === 'it-it' ||
        pathSeg === 'en-gb'
      ) {
        return 'EUR';
      }
    }
    const storedLoc = (globalThis.localStorage?.getItem('ecbyts.locale') ?? '').trim().toLowerCase();
    if (storedLoc === 'en-us') return 'USD';
    if (
      storedLoc === 'de-de' ||
      storedLoc === 'fr-fr' ||
      storedLoc === 'es-es' ||
      storedLoc === 'it-it' ||
      storedLoc === 'pl-pl' ||
      storedLoc === 'sv-se'
    ) {
      return 'EUR';
    }
  } catch {
    // ignore non-browser test runtime
  }
  return 'BRL';
}

export async function launchExpressStripeCheckoutFromApp(params: {
  readonly itemCode: ExpressCheckoutSku;
  readonly authToken?: string | null;
  readonly customerEmail?: string | null;
  readonly snapshot?: TwinProjectSnapshot;
  readonly provider?: CheckoutPaymentProvider;
  readonly paymentMode?: 'subscription' | 'pix_one_time';
  readonly currency?: 'BRL' | 'USD' | 'EUR';
  readonly idempotencySeed?: string;
}): Promise<{ readonly ok: boolean; readonly checkoutUrl?: string; readonly messagePtBr: string }> {
  try {
    const csrf = readCsrfCookieToken() ?? memoryCsrfToken;
    const cleanAuth = typeof params.authToken === 'string' ? params.authToken.trim() : '';
    const resolvedCurrency: 'BRL' | 'USD' | 'EUR' =
      params.currency === 'USD' || params.currency === 'EUR' || params.currency === 'BRL'
        ? params.currency
        : inferActiveCheckoutCurrencyFromBrowser();
    const resolvedProvider: CheckoutPaymentProvider =
      resolvedCurrency !== 'BRL'
        ? 'stripe'
        : params.provider === 'mercado_pago'
          ? 'mercado_pago'
          : 'stripe';
    const resolvedPaymentMode: 'subscription' | 'pix_one_time' =
      params.paymentMode === 'pix_one_time' || params.paymentMode === 'subscription'
        ? params.paymentMode
        : params.itemCode === 'iso14021_seal'
          ? 'pix_one_time'
          : 'subscription';
    const windowBucket5m = Math.floor(Date.now() / (5 * 60_000));
    const resolvedIdempotencySeed =
      typeof params.idempotencySeed === 'string' && params.idempotencySeed.trim().length > 0
        ? params.idempotencySeed.trim().slice(0, 128)
        : `express:${params.itemCode}:${resolvedProvider}:${resolvedPaymentMode}:${resolvedCurrency}:${windowBucket5m}`;
    const utm = captureAndReadMarketingAttributionFromSearch();
    const requestPayload = JSON.stringify({
      itemCode: params.itemCode,
      provider: resolvedProvider,
      paymentMode: resolvedPaymentMode,
      currency: resolvedCurrency,
      idempotencySeed: resolvedIdempotencySeed,
      ...(params.itemCode === 'iso14021_seal' && params.snapshot
        ? { snapshot: params.snapshot, actorRole: 'RT' }
        : {}),
      ...(params.customerEmail ? { customerEmail: params.customerEmail } : {}),
      ...(utm !== null ? { utm } : {}),
    });
    let res = await fetch('/api/billing/checkout-session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'x-csrf-token': csrf } : {}),
        ...(cleanAuth ? { Authorization: `Bearer ${cleanAuth}` } : {}),
      },
      body: requestPayload,
    });
    if (res.status === 401 && cleanAuth.length > 0) {
      clearStaleBearerTokensOnly();
      const retryCsrf = readCsrfCookieToken() ?? memoryCsrfToken;
      res = await fetch('/api/billing/checkout-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(retryCsrf ? { 'x-csrf-token': retryCsrf } : {}),
        },
        body: requestPayload,
      });
    }
    const data = (await res.json().catch(() => ({}))) as {
      readonly ok?: boolean;
      readonly checkoutUrl?: string;
      readonly summaryPtBr?: string;
      readonly messagePtBr?: string;
    };
    const safeUrl = isSafeBillingCheckoutUrl(data.checkoutUrl) ? data.checkoutUrl : undefined;
    if (res.ok && data.ok && safeUrl) {
      try {
        const adsMod = await import('../domain/googleAdsConsentAndSeoEngine.ts');
        adsMod.trackGoogleAdsConversion('begin_checkout', {
          valueBrl: 1.0,
          planId: params.itemCode,
        });
      } catch {
        // non-blocking analytics beacon
      }
      if (typeof globalThis.setTimeout === 'function') {
        globalThis.setTimeout(() => {
          globalThis.location?.assign?.(safeUrl);
        }, 120);
      } else {
        globalThis.location?.assign?.(safeUrl);
      }
      return {
        ok: true,
        checkoutUrl: safeUrl,
        messagePtBr:
          data.summaryPtBr ?? 'Redirecionando automaticamente para o pagamento seguro (ECBYTS LTDA)…',
      };
    }
    return {
      ok: Boolean(res.ok && data.ok),
      messagePtBr:
        data.messagePtBr ??
        data.summaryPtBr ??
        'Conta conectada. Conclua a contratação na aba Licença & Assinatura.',
    };
  } catch {
    return {
      ok: false,
      messagePtBr: 'Conta conectada. Selecione o botão de pagamento na aba Licença & Assinatura.',
    };
  }
}

export interface ServerActiveSessionRecord {
  readonly sessionId: string;
  readonly deviceLabel: string;
  readonly ipHint: string;
  readonly lastSeenIso: string;
  readonly isCurrent?: boolean;
  readonly mfaVerified?: boolean;
}

export async function fetchActiveAuthSessionsFromServer(
  authToken?: string | null,
  currentSessionId?: string | null,
  options?: CloudClientOptions,
): Promise<readonly ServerActiveSessionRecord[]> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') return [];
  const token = resolveCallerBearerToken(authToken, options);
  try {
    let res = await fetchFn(buildApiUrl('/api/auth/sessions', options?.apiBaseUrl), {
      method: 'GET',
      credentials: 'same-origin',
      headers: buildCollabHeaders(token, false, options),
    });
    if (res.status === 401 && token !== null) {
      clearStaleBearerTokensOnly();
      res = await fetchFn(buildApiUrl('/api/auth/sessions', options?.apiBaseUrl), {
        method: 'GET',
        credentials: 'same-origin',
        headers: buildCollabHeaders(null, false, options),
      });
    }
    if (!res.ok) return [];
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const rawList = Array.isArray(body['sessions']) ? body['sessions'] : [];
    const out: ServerActiveSessionRecord[] = [];
    for (const item of rawList) {
      if (!isPlainObject(item) || typeof item['sessionId'] !== 'string') continue;
      const sid = item['sessionId'].trim();
      if (!sid) continue;
      out.push({
        sessionId: sid,
        deviceLabel:
          typeof item['deviceLabel'] === 'string' && item['deviceLabel'].trim().length > 0
            ? item['deviceLabel'].trim()
            : 'Navegador Web',
        ipHint:
          typeof item['ipHint'] === 'string' && item['ipHint'].trim().length > 0
            ? item['ipHint'].trim()
            : 'same-origin',
        lastSeenIso:
          typeof item['lastSeenIso'] === 'string' && item['lastSeenIso'].trim().length > 0
            ? item['lastSeenIso'].trim()
            : new Date().toISOString(),
        isCurrent: currentSessionId ? sid === currentSessionId : out.length === 0,
        mfaVerified: Boolean(item['mfaVerifiedAtIso'] || item['mfaVerified']),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function revokeAuthSessionOnServer(
  sessionId: string,
  authToken?: string | null,
  options?: CloudClientOptions,
): Promise<{ readonly ok: boolean; readonly revoked: boolean }> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const cleanId = sessionId.trim();
  if (!cleanId || typeof fetchFn !== 'function') {
    return { ok: false, revoked: false };
  }
  const token = resolveCallerBearerToken(authToken, options);
  try {
    const res = await fetchFn(
      buildApiUrl(`/api/auth/sessions?sessionId=${encodeURIComponent(cleanId)}`, options?.apiBaseUrl),
      {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildCollabHeaders(token, false, options),
      },
    );
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      ok: res.ok && body['ok'] !== false,
      revoked: Boolean(body['revoked'] ?? res.ok),
    };
  } catch {
    return { ok: false, revoked: false };
  }
}

const EXTERNAL_SHARED_PROJECT_IDS_KEY = 'ecbyts.externalSharedProjectIds.v1';
const memoryExternalSharedProjectIds = new Set<string>();

export function markExternalSharedProjectId(projectId: string | null | undefined): void {
  const clean = typeof projectId === 'string' ? projectId.trim() : '';
  if (!clean) return;
  memoryExternalSharedProjectIds.add(clean);
  const ss = getSessionStorageSafe();
  if (!ss) return;
  try {
    const raw = ss.getItem(EXTERNAL_SHARED_PROJECT_IDS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
    if (!list.includes(clean)) {
      list.push(clean);
      ss.setItem(EXTERNAL_SHARED_PROJECT_IDS_KEY, JSON.stringify(list.slice(-64)));
    }
  } catch {
    // ignore storage errors
  }
}

export function isExternalSharedProjectId(projectId: string | null | undefined): boolean {
  const clean = typeof projectId === 'string' ? projectId.trim() : '';
  if (!clean) return false;
  if (memoryExternalSharedProjectIds.has(clean)) return true;
  const ss = getSessionStorageSafe();
  if (!ss) return false;
  try {
    const raw = ss.getItem(EXTERNAL_SHARED_PROJECT_IDS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) && parsed.includes(clean);
  } catch {
    return false;
  }
}

export async function reconcileAnonymousWorkAndHydrateCloudProjects(params: {
  readonly currentSnapshot: TwinProjectSnapshot;
  readonly wasUserEdited: boolean;
  readonly authToken?: string | null;
  readonly options?: CloudClientOptions;
}): Promise<{
  readonly syncedLocalToCloud: boolean;
  readonly cloudProjects: readonly TwinProjectSnapshot[];
  readonly preferredSnapshot: TwinProjectSnapshot | null;
}> {
  let syncedLocalToCloud = false;
  const isExternalOrInvitePreview =
    isExternalSharedProjectId(params.currentSnapshot.projectId) ||
    /[?&](?:invite|shortLink)=/.test(globalThis.location?.search ?? '');
  if (params.wasUserEdited && !isExternalOrInvitePreview) {
    const syncRes = await syncProjectSnapshotToCloud(
      params.currentSnapshot,
      params.authToken,
      params.options,
    );
    syncedLocalToCloud = syncRes.ok;
  }
  const listRes = await fetchCloudProjectsList(params.authToken, params.options);
  const cloudProjects = listRes.ok ? listRes.projects : [];
  try {
    if (
      cloudProjects.length > 0 &&
      typeof CustomEvent === 'function' &&
      typeof globalThis.dispatchEvent === 'function'
    ) {
      globalThis.dispatchEvent(
        new CustomEvent('ecbyts:cloud-projects-hydrated', {
          detail: { projects: cloudProjects },
        }),
      );
    }
  } catch {
    // Ignore non-DOM runtimes
  }
  const preferredSnapshot =
    !params.wasUserEdited && cloudProjects.length > 0 ? cloudProjects[0]! : null;
  return {
    syncedLocalToCloud,
    cloudProjects,
    preferredSnapshot,
  };
}

export interface ClientAuthSessionInfo {
  readonly sessionId?: string;
  readonly email?: string;
  readonly role?: string;
  readonly displayName?: string;
  readonly legalTermsAccepted?: boolean;
  readonly mfaVerifiedAtIso?: string;
}

export async function executePasswordLoginClient(payload: {
  readonly email: string;
  readonly password: string;
  readonly totpCode?: string;
}): Promise<{
  readonly ok: boolean;
  readonly mfaRequired?: boolean;
  readonly token?: string;
  readonly csrfToken?: string;
  readonly session?: ClientAuthSessionInfo;
  readonly message?: string;
}> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        ...(payload.totpCode ? { totpCode: payload.totpCode } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      readonly ok?: boolean;
      readonly error?: string;
      readonly mfaRequired?: boolean;
      readonly retryAfterSec?: number;
      readonly messagePtBr?: string;
      readonly token?: string;
      readonly csrfToken?: string;
      readonly session?: ClientAuthSessionInfo;
    };
    if (res.ok && data.ok && data.token) {
      return {
        ok: true,
        token: data.token,
        ...(data.csrfToken ? { csrfToken: data.csrfToken } : {}),
        ...(data.session ? { session: data.session } : {}),
      };
    }
    if (data.error === 'mfa_totp_required' || data.mfaRequired === true) {
      return {
        ok: false,
        mfaRequired: true,
        message:
          data.messagePtBr ??
          'Sua conta possui verificação em 2 etapas (2FA) ativa. Digite o código de 6 dígitos do aplicativo autenticador.',
      };
    }
    if (res.status === 429 || data.error === 'rate_limited') {
      return {
        ok: false,
        message:
          data.messagePtBr ??
          `Muitas tentativas seguidas. Aguarde ${data.retryAfterSec ?? 60}s antes de tentar novamente.`,
      };
    }
    return {
      ok: false,
      message:
        data.messagePtBr ?? 'E-mail ou senha inválidos. Verifique os dados e tente novamente.',
    };
  } catch {
    return { ok: false, message: 'Servidor de autenticação indisponível no momento.' };
  }
}

export async function executeAccountRegisterClient(payload: {
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
  readonly acceptedTermsAndHumanJudgment: boolean;
  readonly checkoutExpress?: boolean;
  readonly anonJourneyId?: string;
  readonly viewportBucket?: string;
  readonly buildHash?: string;
}): Promise<{
  readonly ok: boolean;
  readonly autoSignedIn?: boolean;
  readonly httpStatus?: number;
  readonly errorCode?: string;
  readonly token?: string;
  readonly csrfToken?: string;
  readonly session?: ClientAuthSessionInfo;
  readonly message: string;
}> {
  try {
    const consentRaw = getLocalStorageSafe()?.getItem('ecbyts.consent.v2') ?? null;
    const advertisingConsent: 'granted' | 'revoked' | undefined =
      consentRaw === 'granted' ? 'granted' : consentRaw === 'denied' ? 'revoked' : undefined;
    const utm = consentRaw === 'granted' ? captureAndReadMarketingAttributionFromSearch() : null;
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
        displayName: payload.displayName,
        acceptedTermsAndHumanJudgment: payload.acceptedTermsAndHumanJudgment,
        role: 'analyst',
        ...(payload.checkoutExpress ? { checkoutExpress: true } : {}),
        ...(payload.anonJourneyId ? { anonJourneyId: payload.anonJourneyId } : {}),
        ...(payload.viewportBucket ? { viewportBucket: payload.viewportBucket } : {}),
        ...(payload.buildHash ? { buildHash: payload.buildHash } : {}),
        ...(advertisingConsent !== undefined ? { advertisingConsent } : {}),
        ...(utm !== null ? { utm } : {}),
      }),
    });
    const regData = (await res.json().catch(() => ({}))) as {
      readonly ok?: boolean;
      readonly authenticated?: boolean;
      readonly token?: string;
      readonly csrfToken?: string;
      readonly session?: ClientAuthSessionInfo;
      readonly error?: string;
      readonly messagesPtBr?: readonly string[];
      readonly messagePtBr?: string;
      readonly account?: { readonly displayName?: string };
    };
    if (res.status === 409) {
      return {
        ok: false,
        httpStatus: 409,
        errorCode: regData.error ?? 'account_already_exists',
        message: 'Este e-mail já possui conta cadastrada. Use a aba "Entrar" com sua senha.',
      };
    }
    if (res.ok && regData.ok) {
      const inlineToken =
        regData.authenticated === true &&
        typeof regData.token === 'string' &&
        regData.token.trim().length > 0
          ? regData.token.trim()
          : null;
      if (inlineToken !== null) {
        const displayName =
          regData.session?.displayName || regData.account?.displayName || payload.displayName.trim();
        return {
          ok: true,
          httpStatus: res.status,
          autoSignedIn: true,
          token: inlineToken,
          ...(typeof regData.csrfToken === 'string' && regData.csrfToken.trim().length > 0
            ? { csrfToken: regData.csrfToken.trim() }
            : {}),
          session: {
            ...regData.session,
            ...(displayName ? { displayName } : {}),
          },
          message: displayName
            ? `Bem-vindo(a), ${displayName}! Conta criada e sessão conectada com sucesso.`
            : 'Conta criada e sessão conectada com sucesso!',
        };
      }
      const loginRes = await executePasswordLoginClient({
        email: payload.email,
        password: payload.password,
      });
      if (loginRes.ok && loginRes.token) {
        const displayName =
          loginRes.session?.displayName || regData.account?.displayName || payload.displayName.trim();
        return {
          ok: true,
          httpStatus: res.status,
          autoSignedIn: true,
          token: loginRes.token,
          ...(loginRes.csrfToken ? { csrfToken: loginRes.csrfToken } : {}),
          session: {
            ...loginRes.session,
            ...(displayName ? { displayName } : {}),
          },
          message: displayName
            ? `Bem-vindo(a), ${displayName}! Conta criada e sessão conectada com sucesso.`
            : 'Conta criada e sessão conectada com sucesso!',
        };
      }
      return {
        ok: true,
        httpStatus: res.status,
        message: 'Conta criada! Use a aba Entrar com seu e-mail e senha.',
      };
    }
    return {
      ok: false,
      httpStatus: res.status,
      ...(regData.error ? { errorCode: regData.error } : {}),
      message:
        regData.messagesPtBr?.[0] ??
        regData.messagePtBr ??
        'Não foi possível criar a conta. Verifique o e-mail e a força da senha.',
    };
  } catch {
    return {
      ok: false,
      httpStatus: 0,
      errorCode: 'network_error',
      message: 'Servidor de cadastro indisponível no momento.',
    };
  }
}

export async function executeSignOutClient(
  authToken?: string | null,
  previousEmail?: string | null,
): Promise<void> {
  const csrf = readCsrfCookieToken() ?? memoryCsrfToken;
  const cleanTok = typeof authToken === 'string' ? authToken.trim() : '';
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'x-csrf-token': csrf } : {}),
        ...(cleanTok ? { Authorization: `Bearer ${cleanTok}` } : {}),
      },
      body: JSON.stringify({}),
    });
  } catch {
    // Proceed with local state cleanup even when offline
  }
  clearAccountScopedClientState(previousEmail);
}

export interface CadSnapshotMutationResult {
  readonly snapshot: TwinProjectSnapshot;
  readonly selectedElementId: string;
  readonly feedbackPtBr: string;
}

export function buildCadWellMutation(
  current: TwinProjectSnapshot,
  hoverCoords: { readonly x: number; readonly y: number; readonly z: number } | null,
): CadSnapshotMutationResult {
  const wellCount = current.elements.filter((el) => el.family === 'monitoring_well').length + 1;
  const basePos = hoverCoords ?? {
    x: ((wellCount % 5) - 2) * 8,
    y: (Math.floor(wellCount / 5) - 1) * 8,
    z: 0,
  };
  const snappedX = Math.round(basePos.x / 2) * 2;
  const snappedY = Math.round(basePos.y / 2) * 2;
  const wellId = `cad-pm-${String(wellCount).padStart(2, '0')}-${Date.now().toString(36).slice(-4)}`;
  const label = `Poço PM-CAD-${String(wellCount).padStart(2, '0')}`;
  return {
    snapshot: {
      ...current,
      updatedAtIso: new Date().toISOString(),
      elements: [
        ...current.elements,
        {
          id: wellId,
          partitionId: current.elements[0]?.partitionId ?? 'part-cad-01',
          family: 'monitoring_well',
          label,
          position: { x: snappedX, y: snappedY, z: -10 },
          dimensions: { width: 1.6, depth: 1.6, height: 10 },
          attributes: {
            assemblyKind: 'monitoring_wellhead',
            screenTopM: -4,
            screenBottomM: -10,
            waterLevelM: -3.5,
            createdBy: 'cad_toolbar',
          },
        },
      ],
    },
    selectedElementId: wellId,
    feedbackPtBr: `Poço "${label}" adicionado em X:${snappedX}m Y:${snappedY}m.`,
  };
}

export function buildCadStructureMutation(
  current: TwinProjectSnapshot,
  hoverCoords: { readonly x: number; readonly y: number; readonly z: number } | null,
): CadSnapshotMutationResult {
  const structCount =
    current.elements.filter((el) => el.family === 'engineered_structure').length + 1;
  const basePos = hoverCoords ?? {
    x: ((structCount % 4) - 1) * 12,
    y: (Math.floor(structCount / 4) - 1) * 12,
    z: 0,
  };
  const snappedX = Math.round(basePos.x / 2) * 2;
  const snappedY = Math.round(basePos.y / 2) * 2;
  const structId = `cad-str-${String(structCount).padStart(2, '0')}-${Date.now().toString(36).slice(-4)}`;
  const label = `Estrutura CAD-${String(structCount).padStart(2, '0')}`;
  return {
    snapshot: {
      ...current,
      updatedAtIso: new Date().toISOString(),
      elements: [
        ...current.elements,
        {
          id: structId,
          partitionId: current.elements[0]?.partitionId ?? 'part-cad-01',
          family: 'engineered_structure',
          label,
          position: { x: snappedX, y: snappedY, z: 0 },
          dimensions: { width: 12, depth: 8, height: 4.8 },
          attributes: {
            assemblyKind: 'industrial_hall',
            createdBy: 'cad_toolbar',
          },
        },
      ],
    },
    selectedElementId: structId,
    feedbackPtBr: `Estrutura "${label}" adicionada em X:${snappedX}m Y:${snappedY}m.`,
  };
}

export function buildCadElementTransformMutation(
  current: TwinProjectSnapshot,
  selectedElementId: string | null,
  op: { readonly kind: 'rotate' } | { readonly kind: 'scale'; readonly factor: number } | { readonly kind: 'duplicate' },
): CadSnapshotMutationResult | null {
  const target = current.elements.find((e) => e.id === selectedElementId);
  if (!target) return null;
  const nowIso = new Date().toISOString();
  if (op.kind === 'rotate') {
    const nextDeg = (Number(target.attributes?.['rotationDeg'] ?? 0) + 45) % 360;
    return {
      snapshot: {
        ...current,
        updatedAtIso: nowIso,
        elements: current.elements.map((el) =>
          el.id === target.id ? { ...el, attributes: { ...el.attributes, rotationDeg: nextDeg } } : el,
        ),
      },
      selectedElementId: target.id,
      feedbackPtBr: `"${target.label}" girado para ${nextDeg}°.`,
    };
  }
  if (op.kind === 'scale') {
    const clampDim = (v: number): number => Math.round(Math.max(0.5, Math.min(120, v * op.factor)) * 100) / 100;
    return {
      snapshot: {
        ...current,
        updatedAtIso: nowIso,
        elements: current.elements.map((el) =>
          el.id === target.id
            ? {
                ...el,
                dimensions: {
                  width: clampDim(el.dimensions.width),
                  depth: clampDim(el.dimensions.depth),
                  height: clampDim(el.dimensions.height),
                },
              }
            : el,
        ),
      },
      selectedElementId: target.id,
      feedbackPtBr: `Escala de "${target.label}" ajustada (${op.factor > 1 ? '+15%' : '-15%'}).`,
    };
  }
  const cloneId = `${target.id}-copia-${Date.now().toString(36).slice(-4)}`;
  const clonePos = { x: target.position.x + 4, y: target.position.y + 4, z: target.position.z };
  return {
    snapshot: {
      ...current,
      updatedAtIso: nowIso,
      elements: [
        ...current.elements,
        {
          ...target,
          id: cloneId,
          label: `${target.label} (Cópia)`,
          position: clonePos,
        },
      ],
    },
    selectedElementId: cloneId,
    feedbackPtBr: `"${target.label}" duplicado em X:${clonePos.x}m Y:${clonePos.y}m.`,
  };
}

export const STRICT_CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidClientEmailFormat(rawEmail: string): boolean {
  const clean = rawEmail.trim().toLowerCase();
  return clean.length >= 5 && clean.length <= 254 && STRICT_CLIENT_EMAIL_REGEX.test(clean);
}

export async function hydrateLegacyKeyTextWithMerkle(
  rawInput: string,
  currentSnapshot: TwinProjectSnapshot,
): Promise<UploadedFileProcessResult> {
  const ioMod = await import('../domain/ioExportAndLegacyHydrationEngine.ts');
  if (rawInput.length > ioMod.MAX_LEGACY_INPUT_CHARS) {
    return {
      ok: false,
      blocked: true,
      kind: 'blocked',
      fileName: 'chave-legada.ecbt',
      nextSnapshot: currentSnapshot,
      summary: `Chave legada rejeitada (LEGACY_INPUT_TOO_LARGE): excede o limite seguro de ${ioMod.MAX_LEGACY_INPUT_CHARS.toLocaleString('en-US')} caracteres.`,
    };
  }
  const hydrated = ioMod.hydrateLegacyEcbtPayloadToSnapshot(rawInput);
  if (!hydrated.ok) {
    const isSecurityBlock = hydrated.errorCode === 'LEGACY_PROTOTYPE_POLLUTION_BLOCKED';
    return {
      ok: false,
      blocked: isSecurityBlock,
      kind: isSecurityBlock ? 'blocked' : 'error',
      fileName: 'chave-legada.ecbt',
      nextSnapshot: currentSnapshot,
      summary: `Falha ao hidratar chave legada (${hydrated.errorCode}): ${hydrated.errorMessage}`,
    };
  }

  const rawBytes = new TextEncoder().encode(rawInput);
  const merkleReceipt = await enqueueProjectMerkleSeal(
    hydrated.snapshot.projectId,
    hydrated.snapshot.crsEpsg,
    [
      {
        fileName: `legacy-${hydrated.sourceFormat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ecbt`,
        bytes: rawBytes,
        mimeType: 'text/plain',
        status: 'imported',
      },
    ],
  );

  return {
    ok: true,
    blocked: false,
    kind: 'legacy_key',
    fileName: `legacy-${hydrated.sourceFormat}.ecbt`,
    nextSnapshot: hydrated.snapshot,
    importedElementsCount: hydrated.auditSummary.elementsCount,
    importedObservationsCount: hydrated.auditSummary.observationsCount,
    legacyAuditSummary: hydrated.auditSummary,
    warnings: hydrated.warnings,
    merkleReceipt,
    summary: `Chave legada ${hydrated.sourceFormat} hidratada em "${hydrated.snapshot.title}" (${hydrated.auditSummary.elementsCount} elementos, ${hydrated.auditSummary.layersCount} camadas, ${hydrated.auditSummary.observationsCount} observacoes; origem unverified_legacy; Merkle #${merkleReceipt.sequenceNumber}).`,
  };
}

function getBatchFilePriority(fileName: string): number {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.ecbt') || lower.endsWith('.ecokey') || lower.endsWith('.ecbt.json')) {
    return 0;
  }
  if (lower.endsWith('.json') && !lower.endsWith('.geojson')) {
    return 1;
  }
  return 2;
}

export async function processUploadedFilesBatch(
  files: FileList | readonly File[] | null | undefined,
  currentSnapshot: TwinProjectSnapshot,
  onProgressFeedback?: (msg: string) => void,
): Promise<UploadedFilesBatchResult> {
  const rawFileArray = files ? Array.from(files) : [];
  if (rawFileArray.length === 0) {
    return {
      ok: false,
      processedCount: 0,
      successCount: 0,
      errorCount: 0,
      blockedCount: 0,
      totalImportedElements: 0,
      totalImportedObservations: 0,
      nextSnapshot: currentSnapshot,
      fileReports: [],
      merkleReceipt: null,
      summary: 'Nenhum arquivo selecionado.',
      primaryResult: null,
    };
  }

  // Stable order: snapshot-base files (.ecbt/.ecokey/.json) run before incremental layers/tables
  const fileArray = rawFileArray
    .map((file, idx) => ({ file, idx, priority: getBatchFilePriority(file.name) }))
    .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.idx - b.idx))
    .map((item) => item.file);

  const MAX_FILE_BYTES = 15 * 1024 * 1024;
  const bimCadGisExts = new Set(['ifc', 'dxf', 'obj', 'gltf', 'glb', 'kml', 'las', 'shp']);
  const sidecarExts = new Set(['prj', 'dbf']);
  const hasShpInBatch = fileArray.some((f) => (f.name.toLowerCase().split('.').pop() ?? '') === 'shp');

  let sidecarPrjText: string | undefined;
  let sidecarDbfBytes: Uint8Array | undefined;
  const batchWarnings: string[] = [];
  if (hasShpInBatch) {
    for (const f of fileArray) {
      const fExt = f.name.toLowerCase().split('.').pop() ?? '';
      try {
        if (fExt === 'prj' && f.size <= 128 * 1024) {
          sidecarPrjText = await f.text();
        } else if (fExt === 'dbf' && f.size <= MAX_FILE_BYTES) {
          sidecarDbfBytes = new Uint8Array(await f.arrayBuffer());
        }
      } catch (err: unknown) {
        batchWarnings.push(
          `Falha ao ler sidecar "${f.name}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  const ioMod = await import('../domain/ioExportAndLegacyHydrationEngine.ts');
  let workingSnapshot = currentSnapshot;
  const initialProjectId = currentSnapshot.projectId;
  const seenProjectIds = new Set<string>([initialProjectId]);
  const reports: UploadedBatchFileReport[] = [];
  const custodyFiles: UploadCustodyFileInput[] = [];
  let successCount = 0;
  let errorCount = 0;
  let blockedCount = 0;
  let totalImportedElements = 0;
  let totalImportedObservations = 0;
  let primaryResult: UploadedFileProcessResult | null = null;
  let accumulatedLegacyAuditSummary: LegacyHydrationAuditSummary | undefined;

  for (let i = 0; i < fileArray.length; i += 1) {
    const file = fileArray[i];
    if (!file) continue;
    const ext = file.name.toLowerCase().split('.').pop() ?? '';
    onProgressFeedback?.(
      `Processando arquivo ${i + 1}/${fileArray.length}: "${file.name}"...`,
    );

    if (file.size > MAX_FILE_BYTES) {
      blockedCount += 1;
      reports.push({
        fileName: file.name,
        byteLength: file.size,
        ok: false,
        blocked: true,
        kind: 'blocked',
        summary: `Arquivo "${file.name}" excede o limite seguro de 15 MB.`,
        importedElementsCount: 0,
        importedObservationsCount: 0,
      });
      continue;
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch (err: unknown) {
      errorCount += 1;
      const detail = err instanceof Error ? err.message : String(err);
      reports.push({
        fileName: file.name,
        byteLength: file.size,
        ok: false,
        blocked: false,
        kind: 'error',
        summary: `Falha ao ler bytes de "${file.name}": ${detail}`,
        importedElementsCount: 0,
        importedObservationsCount: 0,
      });
      continue;
    }

    if (hasShpInBatch && sidecarExts.has(ext)) {
      successCount += 1;
      custodyFiles.push({
        fileName: file.name,
        bytes,
        mimeType: file.type || 'application/octet-stream',
        status: 'imported',
      });
      reports.push({
        fileName: file.name,
        byteLength: bytes.byteLength,
        ok: true,
        blocked: false,
        kind: 'bim3d',
        summary: `Sidecar "${file.name}" associado ao Shapefile (.shp) do lote e incluido na cadeia Merkle.`,
        importedElementsCount: 0,
        importedObservationsCount: 0,
      });
      continue;
    }

    if (ext === 'tif' || ext === 'tiff') {
      try {
        const geoSummary = ioMod.buildGeotiffHeaderSummaryFromBytes(file.name, bytes);
        if (geoSummary.ok) {
          successCount += 1;
          if (geoSummary.warnings.length > 0) {
            batchWarnings.push(...geoSummary.warnings);
          }
          custodyFiles.push({
            fileName: file.name,
            bytes,
            mimeType: file.type || 'image/tiff',
            status: 'imported',
          });
          reports.push({
            fileName: file.name,
            byteLength: bytes.byteLength,
            ok: true,
            blocked: false,
            kind: 'geotiff',
            summary: geoSummary.summaryPtBr,
            importedElementsCount: 0,
            importedObservationsCount: 0,
            warnings: geoSummary.warnings,
          });
        } else {
          errorCount += 1;
          custodyFiles.push({
            fileName: file.name,
            bytes,
            mimeType: file.type || 'image/tiff',
            status: 'error',
          });
          reports.push({
            fileName: file.name,
            byteLength: bytes.byteLength,
            ok: false,
            blocked: false,
            kind: 'geotiff',
            summary: `GeoTIFF invalido (${geoSummary.errorCode}): ${geoSummary.errorMessage}`,
            importedElementsCount: 0,
            importedObservationsCount: 0,
          });
        }
      } catch (err: unknown) {
        errorCount += 1;
        const detail = err instanceof Error ? err.message : String(err);
        custodyFiles.push({
          fileName: file.name,
          bytes,
          mimeType: file.type || 'image/tiff',
          status: 'error',
        });
        reports.push({
          fileName: file.name,
          byteLength: bytes.byteLength,
          ok: false,
          blocked: false,
          kind: 'geotiff',
          summary: `Falha ao inspecionar GeoTIFF "${file.name}": ${detail}`,
          importedElementsCount: 0,
          importedObservationsCount: 0,
        });
      }
      continue;
    }

    if (bimCadGisExts.has(ext)) {
      try {
        const bridgeMod = await import('../domain/bimIfcGisCad3dBridgeEngine.ts');
        const assembly = bridgeMod.buildImported3dSceneAssembly({
          fileName: file.name,
          content: bytes,
          ...(ext === 'shp' && sidecarPrjText !== undefined ? { sidecarPrjText } : {}),
          ...(ext === 'shp' && sidecarDbfBytes !== undefined ? { sidecarDbfBytes } : {}),
        });
        const addedEls = assembly.twinElements.length;
        if (addedEls > 0) {
          workingSnapshot = {
            ...workingSnapshot,
            updatedAtIso: new Date().toISOString(),
            elements: [...workingSnapshot.elements, ...assembly.twinElements],
          };
        }
        successCount += 1;
        totalImportedElements += addedEls;
        const msg = `BIM/GIS/CAD "${file.name}" (${assembly.format.toUpperCase()} · ${assembly.crsInfo.epsgCode}): ${addedEls} elemento(s), ${assembly.layers.length} camada(s).`;
        custodyFiles.push({
          fileName: file.name,
          bytes,
          mimeType: file.type || 'application/octet-stream',
          status: 'imported',
        });
        reports.push({
          fileName: file.name,
          byteLength: bytes.byteLength,
          ok: true,
          blocked: false,
          kind: 'bim3d',
          summary: msg,
          importedElementsCount: addedEls,
          importedObservationsCount: 0,
        });
        primaryResult = {
          ok: true,
          blocked: false,
          kind: 'geojson',
          fileName: file.name,
          summary: msg,
          nextSnapshot: workingSnapshot,
          importedElementsCount: addedEls,
          importedObservationsCount: 0,
        };
      } catch (err: unknown) {
        errorCount += 1;
        const detail = err instanceof Error ? err.message : String(err);
        custodyFiles.push({
          fileName: file.name,
          bytes,
          mimeType: file.type || 'application/octet-stream',
          status: 'error',
        });
        reports.push({
          fileName: file.name,
          byteLength: bytes.byteLength,
          ok: false,
          blocked: false,
          kind: 'error',
          summary: `Falha ao ler "${file.name}": ${detail}`,
          importedElementsCount: 0,
          importedObservationsCount: 0,
        });
      }
      continue;
    }

    try {
      const res = await processUploadedFileBytes(file.name, file.type, bytes, workingSnapshot);
      const addedEls = res.importedElementsCount ?? 0;
      const addedObs = res.importedObservationsCount ?? 0;
      if (res.blocked) {
        blockedCount += 1;
      } else if (res.ok) {
        successCount += 1;
        totalImportedElements += addedEls;
        totalImportedObservations += addedObs;
        if (res.nextSnapshot.projectId !== workingSnapshot.projectId) {
          seenProjectIds.add(res.nextSnapshot.projectId);
        }
        workingSnapshot = res.nextSnapshot;
        if (res.legacyAuditSummary !== undefined) {
          accumulatedLegacyAuditSummary = res.legacyAuditSummary;
        }
        if (res.warnings && res.warnings.length > 0) {
          batchWarnings.push(...res.warnings);
        }
        primaryResult = res;
      } else {
        errorCount += 1;
      }

      custodyFiles.push({
        fileName: file.name,
        bytes,
        mimeType: file.type || 'application/octet-stream',
        status: res.blocked ? 'blocked' : res.ok ? 'imported' : 'error',
      });
      reports.push({
        fileName: file.name,
        byteLength: bytes.byteLength,
        ok: res.ok && !res.blocked,
        blocked: Boolean(res.blocked),
        kind: res.kind,
        summary: res.summary,
        importedElementsCount: addedEls,
        importedObservationsCount: addedObs,
        ...(res.warnings !== undefined ? { warnings: res.warnings } : {}),
      });
    } catch (err: unknown) {
      errorCount += 1;
      const detail = err instanceof Error ? err.message : String(err);
      custodyFiles.push({
        fileName: file.name,
        bytes,
        mimeType: file.type || 'application/octet-stream',
        status: 'error',
      });
      reports.push({
        fileName: file.name,
        byteLength: bytes.byteLength,
        ok: false,
        blocked: false,
        kind: 'error',
        summary: `Excecao ao processar "${file.name}": ${detail}`,
        importedElementsCount: 0,
        importedObservationsCount: 0,
      });
    }
  }

  if (seenProjectIds.size > 1 && fileArray.length > 1) {
    batchWarnings.push(
      `Lote misto detectado com multiplos projectId (${Array.from(seenProjectIds).join(', ')}): arquivos incrementais foram aplicados sobre o projeto final "${workingSnapshot.projectId}".`,
    );
  }

  const dedupedWarnings = Array.from(new Set(batchWarnings));

  let merkleReceipt: UploadMerkleCustodyReceipt | null = null;
  if (custodyFiles.length > 0) {
    merkleReceipt = await enqueueProjectMerkleSeal(
      workingSnapshot.projectId,
      workingSnapshot.crsEpsg,
      custodyFiles,
    );
  }

  const batchOk = successCount > 0;
  const merkleTag = merkleReceipt
    ? ` · Cadeia Merkle #${merkleReceipt.sequenceNumber} (${merkleReceipt.rootSha256.slice(0, 12)})`
    : '';
  const summary =
    fileArray.length === 1 && reports[0]
      ? `${reports[0].summary}${merkleTag}`
      : `Lote processado (${fileArray.length} arquivo(s)): ${successCount} ok, ${errorCount} erro(s), ${blockedCount} bloqueado(s) · +${totalImportedElements} elemento(s), +${totalImportedObservations} observacao(oes)${merkleTag}.`;

  const finalPrimary: UploadedFileProcessResult | null =
    primaryResult !== null
      ? {
          ...primaryResult,
          nextSnapshot: workingSnapshot,
          summary,
          importedElementsCount: totalImportedElements,
          importedObservationsCount: totalImportedObservations,
          ...(accumulatedLegacyAuditSummary !== undefined
            ? { legacyAuditSummary: accumulatedLegacyAuditSummary }
            : {}),
          ...(dedupedWarnings.length > 0 ? { warnings: dedupedWarnings } : {}),
          ...(merkleReceipt !== null ? { merkleReceipt } : {}),
        }
      : null;

  return {
    ok: batchOk,
    processedCount: fileArray.length,
    successCount,
    errorCount,
    blockedCount,
    totalImportedElements,
    totalImportedObservations,
    nextSnapshot: workingSnapshot,
    fileReports: reports,
    merkleReceipt,
    summary,
    primaryResult: finalPrimary,
    ...(accumulatedLegacyAuditSummary !== undefined
      ? { legacyAuditSummary: accumulatedLegacyAuditSummary }
      : {}),
    ...(dedupedWarnings.length > 0 ? { warnings: dedupedWarnings } : {}),
  };
}

export async function processDirectViewportDropFiles(
  files: FileList | readonly File[] | null | undefined,
  currentSnapshot: TwinProjectSnapshot,
  onProgressFeedback?: (msg: string) => void,
): Promise<
  | { readonly kind: 'noop' }
  | { readonly kind: 'feedback'; readonly messagePtBr: string }
  | {
      readonly kind: 'bim3d';
      readonly assembly: Awaited<
        ReturnType<typeof import('../domain/bimIfcGisCad3dBridgeEngine.ts')['buildImported3dSceneAssembly']>
      >;
      readonly nextSnapshot: TwinProjectSnapshot | null;
      readonly messagePtBr: string;
    }
  | {
      readonly kind: 'snapshot';
      readonly nextSnapshot: TwinProjectSnapshot;
      readonly messagePtBr: string;
    }
> {
  const fileArray = files ? Array.from(files) : [];
  if (fileArray.length === 0) return { kind: 'noop' };
  const MAX_DROP_BYTES = 15 * 1024 * 1024;
  const bimCadGisExts = ['ifc', 'dxf', 'obj', 'gltf', 'glb', 'kml', 'las', 'shp'];
  const sidecarExts = new Set(['prj', 'dbf']);
  const hasShpInDrop = fileArray.some((f) => (f.name.toLowerCase().split('.').pop() ?? '') === 'shp');

  const nonSidecarFiles = hasShpInDrop
    ? fileArray.filter((f) => {
        const fExt = f.name.toLowerCase().split('.').pop() ?? '';
        return !sidecarExts.has(fExt);
      })
    : fileArray;

  // Single BIM/CAD/GIS drop (optionally paired with .prj/.dbf sidecars when .shp is present): return rich 3D assembly + seal Merkle chain
  const singlePrimary = nonSidecarFiles.length === 1 ? nonSidecarFiles[0] : null;
  const singlePrimaryExt = singlePrimary ? (singlePrimary.name.toLowerCase().split('.').pop() ?? '') : '';
  if (singlePrimary && bimCadGisExts.includes(singlePrimaryExt)) {
    if (singlePrimary.size > MAX_DROP_BYTES) {
      return {
        kind: 'feedback',
        messagePtBr: `Arquivo "${singlePrimary.name}" excede o limite seguro de 15 MB para importação direta na cena 3D.`,
      };
    }
    onProgressFeedback?.(`Lendo "${singlePrimary.name}" solto diretamente na cena 3D...`);
    try {
      const bytes = new Uint8Array(await singlePrimary.arrayBuffer());
      const bridgeMod = await import('../domain/bimIfcGisCad3dBridgeEngine.ts');
      const custodyInputs: UploadCustodyFileInput[] = [
        {
          fileName: singlePrimary.name,
          bytes,
          mimeType: singlePrimary.type || 'application/octet-stream',
          status: 'imported',
        },
      ];
      let sidecarPrjText: string | undefined;
      let sidecarDbfBytes: Uint8Array | undefined;
      if (singlePrimaryExt === 'shp' && fileArray.length > 1) {
        for (const sib of fileArray) {
          if (sib === singlePrimary) continue;
          const sExt = sib.name.toLowerCase().split('.').pop() ?? '';
          if (sExt === 'prj' && sib.size <= 128 * 1024) {
            const sibBytes = new Uint8Array(await sib.arrayBuffer());
            sidecarPrjText = new TextDecoder('utf-8').decode(sibBytes);
            custodyInputs.push({ fileName: sib.name, bytes: sibBytes, mimeType: 'text/plain', status: 'imported' });
          } else if (sExt === 'dbf' && sib.size <= MAX_DROP_BYTES) {
            sidecarDbfBytes = new Uint8Array(await sib.arrayBuffer());
            custodyInputs.push({ fileName: sib.name, bytes: sidecarDbfBytes, mimeType: 'application/octet-stream', status: 'imported' });
          }
        }
      }
      const assembly = bridgeMod.buildImported3dSceneAssembly({
        fileName: singlePrimary.name,
        content: bytes,
        ...(sidecarPrjText !== undefined ? { sidecarPrjText } : {}),
        ...(sidecarDbfBytes !== undefined ? { sidecarDbfBytes } : {}),
      });
      const nextSnapshot =
        assembly.twinElements.length > 0
          ? {
              ...currentSnapshot,
              updatedAtIso: new Date().toISOString(),
              elements: [...currentSnapshot.elements, ...assembly.twinElements],
            }
          : null;
      const merkleReceipt = await enqueueProjectMerkleSeal(
        currentSnapshot.projectId,
        currentSnapshot.crsEpsg,
        custodyInputs,
      );
      return {
        kind: 'bim3d',
        assembly,
        nextSnapshot,
        messagePtBr: `BIM/GIS/CAD "${singlePrimary.name}" (${assembly.format.toUpperCase()} · ${assembly.crsInfo.epsgCode}) renderizado em 3D (${assembly.twinElements.length} elementos, ${assembly.layers.length} camadas) · Cadeia Merkle #${merkleReceipt.sequenceNumber} (${merkleReceipt.rootSha256.slice(0, 12)}).`,
      };
    } catch (err: unknown) {
      return {
        kind: 'feedback',
        messagePtBr: `Falha ao ler "${singlePrimary.name}": ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  // Multi-file or tabular/GeoTIFF/legacy drop: process ALL files via batch pipeline with Merkle custody chain
  const batch = await processUploadedFilesBatch(fileArray, currentSnapshot, onProgressFeedback);
  if (batch.ok) {
    return {
      kind: 'snapshot',
      nextSnapshot: batch.nextSnapshot,
      messagePtBr: batch.summary,
    };
  }
  return {
    kind: 'feedback',
    messagePtBr: batch.summary || 'Nenhum arquivo do lote pode ser importado.',
  };
}

export async function executeQuickLocalDemoLoginClient(): Promise<{
  readonly ok: boolean;
  readonly token?: string;
  readonly email: string;
  readonly session?: {
    readonly sessionId?: string;
    readonly email?: string;
    readonly displayName?: string;
    readonly mfaVerifiedAtIso?: string;
  };
  readonly csrfToken?: string;
  readonly feedbackMessage: string;
  readonly returnMessage: string;
}> {
  const demoEmail = 'demo.local@ecbyts.local';
  const demoPassword = 'Aquifero!Sirgas#2026';
  let res = await executePasswordLoginClient({ email: demoEmail, password: demoPassword });
  if (!res.ok) {
    const reg = await executeAccountRegisterClient({
      displayName: 'Conta Local Demo',
      email: demoEmail,
      password: demoPassword,
      acceptedTermsAndHumanJudgment: true,
    });
    if (reg.ok && reg.token) {
      return {
        ok: true,
        token: reg.token,
        email: demoEmail,
        ...(reg.session ? { session: reg.session } : {}),
        ...(reg.csrfToken ? { csrfToken: reg.csrfToken } : {}),
        feedbackMessage: reg.message,
        returnMessage: reg.message,
      };
    }
    res = await executePasswordLoginClient({ email: demoEmail, password: demoPassword });
  }
  if (res.ok && res.token) {
    return {
      ok: true,
      token: res.token,
      email: demoEmail,
      ...(res.session ? { session: res.session } : {}),
      ...(res.csrfToken ? { csrfToken: res.csrfToken } : {}),
      feedbackMessage: `Sessão local de teste conectada (${res.session?.email ?? demoEmail}).`,
      returnMessage: 'Conta local de teste conectada com sucesso!',
    };
  }
  return {
    ok: false,
    email: demoEmail,
    feedbackMessage: res.message ?? 'Servidor local indisponível.',
    returnMessage: res.message ?? 'Servidor local indisponível.',
  };
}

const INSPECTOR_EXTENDED_ONLY_MATRICES: ReadonlySet<string> = new Set([
  'surface_water_effluent',
  'ambient_air_emission',
  'noise_vibration_ohs',
  'solid_waste_tailings',
  'sediment_biota',
]);

const INSPECTOR_MATRIX_PRESETS: readonly { readonly code: string; readonly label: string }[] = [
  { code: 'groundwater', label: 'Água Subterrânea (ug/L)' },
  { code: 'surface_water_effluent', label: 'Água Superficial / Efluente' },
  { code: 'soil_industrial', label: 'Solo Industrial (mg/kg)' },
  { code: 'soil_residential', label: 'Solo Residencial (mg/kg)' },
  { code: 'soil_agricultural', label: 'Solo Agrícola (mg/kg)' },
  { code: 'ambient_air_emission', label: 'Ar Ambiente / Emissão' },
  { code: 'noise_vibration_ohs', label: 'Ruído / Vibração / SST' },
  { code: 'solid_waste_tailings', label: 'Rejeito / Resíduo Sólido' },
  { code: 'sediment_biota', label: 'Sedimento / Biota' },
];

const INSPECTOR_MATRIX_RULES: readonly (readonly [RegExp, string])[] = [
  [/superf|eflu|rio|lago/, 'surface_water_effluent'],
  [/ar|air|emiss|vapor/, 'ambient_air_emission'],
  [/ru[ií]d|noise|vibra|sst|ohs/, 'noise_vibration_ohs'],
  [/res[ií]du|rejeit|lodo|waste/, 'solid_waste_tailings'],
  [/sedim|biota|flora|fauna/, 'sediment_biota'],
  [/agric/, 'soil_agricultural'],
  [/resid/, 'soil_residential'],
  [/solo|soil/, 'soil_industrial'],
];

function resolveInspectorMatrix(rawInput: string): { readonly matrix: string; readonly isCustomLabel: boolean } {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();
  const direct = INSPECTOR_MATRIX_PRESETS.find((m) => m.code.toLowerCase() === lower || m.label.toLowerCase() === lower);
  if (direct) return { matrix: direct.code, isCustomLabel: false };
  const hit = INSPECTOR_MATRIX_RULES.find(([re]) => re.test(lower));
  if (hit) return { matrix: hit[1], isCustomLabel: trimmed.length > 0 };
  return { matrix: 'groundwater', isCustomLabel: trimmed.length > 0 && lower !== 'groundwater' };
}

function defaultInspectorUnitForMatrix(m: string): string {
  return m === 'groundwater'
    ? 'ug/L'
    : m === 'surface_water_effluent'
      ? 'mg/L'
      : m === 'ambient_air_emission'
        ? 'ug/m3'
        : m === 'noise_vibration_ohs'
          ? 'dB(A)'
          : 'mg/kg';
}

export async function buildInspectorObservationSubmission(params: {
  readonly snapshot: TwinProjectSnapshot;
  readonly targetEl: string | undefined;
  readonly sampleConc: string;
  readonly sampleBelowLq: boolean;
  readonly sampleSubstance: string;
  readonly customParamName: string;
  readonly sampleMatrix: string;
  readonly sampleCampaign: string;
  readonly customParamUnit: string;
  readonly sampleUnit: string;
  readonly customParamLimit: string;
  readonly uniqueSubstances: readonly (readonly [string, string])[];
  readonly locale?: string;
}): Promise<
  | { readonly ok: false; readonly feedback: string }
  | { readonly ok: true; readonly nextSnapshot: TwinProjectSnapshot; readonly feedback: string; readonly clearCustom: boolean }
> {
  const isPt = !params.locale || params.locale.trim().toLowerCase().startsWith('pt');
  try {
    const mod = await import('../domain/userCustomCasesEngine.ts');
    const res = mod.submitAnalyticalObservationFromForm({
      snapshot: params.snapshot,
      targetElementId: params.targetEl,
      sampleConc: params.sampleConc,
      sampleBelowLq: params.sampleBelowLq,
      sampleSubstance: params.sampleSubstance,
      customParamName: params.customParamName,
      sampleMatrix: params.sampleMatrix,
      sampleCampaign: params.sampleCampaign,
      sampleUnit: params.sampleUnit,
      customParamUnit: params.customParamUnit,
      customParamLimit: params.customParamLimit,
      matrixSuggestions: INSPECTOR_MATRIX_PRESETS as Parameters<
        typeof mod.submitAnalyticalObservationFromForm
      >[0]['matrixSuggestions'],
      uniqueSubstances: params.uniqueSubstances,
      locale: params.locale,
    });
    if (!res.ok) {
      return { ok: false, feedback: res.message };
    }
    return {
      ok: true,
      nextSnapshot: res.nextSnapshot,
      feedback: res.message,
      clearCustom: res.clearCustom,
    };
  } catch (err) {
    return {
      ok: false,
      feedback:
        err instanceof Error
          ? err.message
          : isPt
            ? 'Erro ao registrar parâmetro livre.'
            : 'Failed to record observation.',
    };
  }
}

export async function buildCustomAttributeSubmission(params: {
  readonly snapshot: TwinProjectSnapshot;
  readonly targetEl: string | undefined;
  readonly rawKey: string;
  readonly rawVal: string;
}): Promise<
  | { readonly ok: false; readonly feedback: string }
  | { readonly ok: true; readonly nextSnapshot: TwinProjectSnapshot; readonly feedback: string }
> {
  const rawKey = params.rawKey.trim();
  const rawVal = params.rawVal.trim();
  if (!params.targetEl || rawKey.length === 0 || rawVal.length === 0) {
    return { ok: false, feedback: 'Informe chave e valor para gravar a propriedade personalizada.' };
  }
  const parsedVal: string | number | boolean =
    rawVal === 'true'
      ? true
      : rawVal === 'false'
        ? false
        : /^-?\d+(?:\.\d+)?$/.test(rawVal) && Number.isFinite(Number(rawVal))
          ? Number(rawVal)
          : rawVal;
  try {
    const mod = await import('../domain/userCustomCasesEngine.ts');
    const nextSnap = mod.upsertElementCustomAttribute(
      params.snapshot,
      params.targetEl,
      rawKey,
      parsedVal,
      new Date().toISOString(),
    );
    return {
      ok: true,
      nextSnapshot: nextSnap,
      feedback: `Propriedade "${rawKey} = ${String(parsedVal)}" salva no elemento ${params.targetEl}.`,
    };
  } catch (err) {
    return {
      ok: false,
      feedback: err instanceof Error ? err.message : 'Chave ou valor de propriedade inválido.',
    };
  }
}

export type StudioMenuHandlersTuple = readonly [
  focusElement: (id: string) => void,
  toggleMoveSnap: () => void,
  rotate: () => void,
  scaleUp: () => void,
  duplicate: () => void,
  hideElement: (id: string) => void,
  deleteSelected: () => void,
  resetCamera: () => void,
  togglePhotoMode: () => void,
  addWell: () => void,
  addStructure: () => void,
  showAllHidden: () => void,
  toggleHudLayer: (layer: string) => void,
  showProvenance: () => void,
  openGlossary: (query: string) => void,
  openDualCompare: () => void,
  addKeyTab: () => void,
  exportJson: () => void,
  closeKeyTab: (id: string) => void,
  openHelpScreen: () => void,
  openShortcuts: () => void,
  toggleTour: () => void,
  toggleLayMode: () => void,
  reportBug: () => void,
];

export function dispatchStudioContextMenuAction(
  actionId: string,
  menu: readonly [targetId: string | undefined, targetLabel: string | undefined, hasProvenance: boolean],
  h: StudioMenuHandlersTuple,
): void {
  const [tid, tlabel, hasProv] = menu;
  if (actionId === 'el:focus' && tid) return h[0](tid);
  if (actionId === 'el:move') return h[1]();
  if (actionId === 'el:rotate') return h[2]();
  if (actionId === 'el:scale_up') return h[3]();
  if (actionId === 'el:duplicate') return h[4]();
  if (actionId === 'el:hide' && tid) return h[5](tid);
  if (actionId === 'el:delete') return h[6]();
  if (actionId === 'scene:reset_camera') return h[7]();
  if (actionId === 'scene:photo_mode') return h[8]();
  if (actionId === 'scene:add_well') return h[9]();
  if (actionId === 'scene:add_structure') return h[10]();
  if (actionId === 'scene:show_all') return h[11]();
  if (actionId.startsWith('hud:toggle:')) return h[12](actionId.slice(11));
  if (actionId === 'metric:provenance' && hasProv) return h[13]();
  if (actionId === 'metric:glossary') {
    return h[14](tid === 'remediation-shadow' ? 'Sombra' : (tlabel?.split(' ')[0] ?? ''));
  }
  if (actionId === 'global:open_dual_multd' || actionId === 'tab:compare_dual') return h[15]();
  if (actionId === 'tab:duplicate') return h[16]();
  if (actionId === 'tab:export_json') return h[17]();
  if (actionId === 'tab:close' && tid) return h[18](tid);
  if (actionId === 'global:help') return h[19]();
  if (actionId === 'global:shortcuts') return h[20]();
  if (actionId === 'global:tour') return h[21]();
  if (actionId === 'global:toggle_lay_mode') return h[22]();
  if (actionId === 'global:report_bug') h[23]();
}

export type StudioShortcutFlagsTuple = readonly [
  activeTab: string,
  studioLens: string,
  firstPersonMode3d: boolean,
  hasContextMenu: boolean,
  hasProvenanceCard: boolean,
  helpModalOpen: boolean,
  commandPaletteOpen: boolean,
  hitlDrawerOpen: boolean,
  hasTourSession: boolean,
  photoMode3d: boolean,
  showNewProjectWizard: boolean,
  selectedElementId: string | null,
  snapshot: TwinProjectSnapshot,
];

export type StudioShortcutHandlersTuple = readonly [
  dismissLayer: (idx: number) => void,
  undo: () => void,
  redo: () => void,
  duplicate: () => void,
  openDual: () => void,
  togglePhotoMode: () => void,
  toggleCanvasExpanded: () => void,
  toggleLayMode: () => void,
  addTab: () => void,
  toggleSystemic2d: () => void,
  openHelpScreen: () => void,
  focusElement: (id: string) => void,
  resetCamera: () => void,
  toggleLabels3d: () => void,
  toggleShadow3d: () => void,
  clearHiddenElements: () => void,
  hideElement: (id: string) => void,
  toggleMoveSnap: () => void,
  rotate: () => void,
  scaleUp: () => void,
  del: () => void,
  moveElement: (id: string, pos: { x: number; y: number; z: number }) => void,
];

export function dispatchStudioShortcutKeyDown(
  ev: KeyboardEvent,
  f: StudioShortcutFlagsTuple,
  h: StudioShortcutHandlersTuple,
): void {
  const target = ev.target as HTMLElement | null;
  const tag = target?.tagName?.toUpperCase() ?? '';
  const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable === true;

  if (ev.key === 'Escape') {
    for (let i = 0; i < 8; i += 1) {
      if (f[3 + i]) { h[0](i); return; }
    }
    return;
  }
  if (isEditing) return;

  const lower = ev.key.toLowerCase();
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey) {
    if (lower === 'z' && !ev.shiftKey) { ev.preventDefault(); h[1](); return; }
    if (lower === 'y' || (lower === 'z' && ev.shiftKey)) { ev.preventDefault(); h[2](); return; }
    if (lower === 'd' && !ev.shiftKey) { ev.preventDefault(); h[3](); return; }
    if (ev.shiftKey && lower === 'm') { ev.preventDefault(); h[4](); return; }
    if (ev.shiftKey && lower === 's') { ev.preventDefault(); h[5](); return; }
    if (ev.shiftKey && lower === 'f') { ev.preventDefault(); h[6](); }
    return;
  }
  if (ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    if (lower === 'l') { ev.preventDefault(); h[7](); return; }
    if (lower === 'n') { ev.preventDefault(); h[8](); return; }
    if (lower === 'd') { ev.preventDefault(); h[9](); }
    return;
  }
  if (ev.key === '?') { ev.preventDefault(); h[10](); return; }

  const hasOpenOverlay = f[3] || f[4] || f[5] || f[6];
  const selId = f[11];
  if (f[2] || f[0] !== 'studio' || f[1] !== '3d' || hasOpenOverlay) return;

  if (lower === 'f' && selId) h[11](selId);
  else if (ev.key === '0') h[12]();
  else if (lower === 'l') h[13]();
  else if (lower === 's') h[14]();
  else if (lower === 'h' && ev.shiftKey) h[15]();
  else if (lower === 'h' && selId) h[16](selId);
  else if (lower === 'w') h[17]();
  else if (lower === 'e') h[18]();
  else if (lower === 'r') h[19]();
  else if ((ev.key === 'Delete' || ev.key === 'Backspace') && selId) h[20]();
  else if (
    (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') &&
    selId
  ) {
    const selEl = f[12].elements.find((e) => e.id === selId);
    if (!selEl) return;
    ev.preventDefault();
    const step = ev.shiftKey ? 10 : 2;
    const dx = ev.key === 'ArrowRight' ? step : ev.key === 'ArrowLeft' ? -step : 0;
    const dy = ev.key === 'ArrowUp' ? step : ev.key === 'ArrowDown' ? -step : 0;
    h[21](selEl.id, { x: selEl.position.x + dx, y: selEl.position.y + dy, z: selEl.position.z });
  }
}

export function buildDirectCanvasClickElement(
  curr: TwinProjectSnapshot,
  mode: string,
  pt: { readonly x: number; readonly y: number; readonly z: number },
): {
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly selectedElementId: string;
  readonly feedbackPtBr: string;
} | null {
  if (mode !== 'add_well' && mode !== 'add_tank') return null;
  const isWell = mode === 'add_well';
  const idx = curr.elements.length + 1;
  const x = Math.round(pt.x * 10) / 10;
  const y = Math.round(pt.y * 10) / 10;
  const newEl = {
    id: `${isWell ? 'mw' : 'tk'}-3d-${idx}`,
    partitionId: curr.elements[0]?.partitionId ?? 'part-default',
    family: (isWell ? 'monitoring_well' : 'engineered_structure') as 'monitoring_well' | 'engineered_structure',
    label: isWell ? `Poço 3D #${idx}` : `Tanque 3D #${idx}`,
    position: { x, y, z: isWell ? -10 : 0 },
    dimensions: isWell ? { width: 1.4, depth: 1.4, height: 10 } : { width: 8, depth: 8, height: 6.5 },
    attributes: { createdBy: 'direct_3d_click' },
    dataOrigin: 'field_measured' as const,
  };
  return {
    nextSnapshot: {
      ...curr,
      updatedAtIso: new Date().toISOString(),
      elements: [...curr.elements, newEl],
    },
    selectedElementId: newEl.id,
    feedbackPtBr: `${newEl.label} adicionado no 3D em (${x}, ${y}) m.`,
  };
}
