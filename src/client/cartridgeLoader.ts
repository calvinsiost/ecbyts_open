// AGPL-3.0-only - Lazy on-demand browser cartridge loader with memory + IndexedDB cache & fail-closed SHA-256 + SHA3-256 + ECDSA-P256 verification (PLN-66B / DEC-48).
// Pure browser + Node 22 compatible TypeScript: zero Node-only imports, globalThis only, strictly typed, zero boot-bundle footprint.

import type {
  CartridgeEnvelopeSignatureV2,
  CartridgeScopeLevel,
  EpistemicProvenanceTier,
  NormativeCriterion,
} from '../contracts/types.ts';
import { jcsCanonicalize, sha3_256Hex } from '../domain/custodyV2.ts';
import {
  ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2,
  TRUSTED_OFFICIAL_CARTRIDGE_ISSUER_KEYS,
  type CartridgeAuthorshipStatus,
} from '../domain/universalCartridgeRuntime.ts';

export {
  ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2,
  TRUSTED_OFFICIAL_CARTRIDGE_ISSUER_KEYS,
  type CartridgeAuthorshipStatus,
};

export const CARTRIDGE_SCHEMA_VERSION_V2 = 'ecbt.cartridge/2.0.0' as const;
export const CARTRIDGE_INDEX_SCHEMA_VERSION_V2 = 'ecbt.cartridge-index/2.0.0' as const;
export const DEFAULT_CARTRIDGE_BASE_URL = '/cartridges/v2';

const IDB_DATABASE_NAME = 'ecbyts-cartridges-v2';
const IDB_DATABASE_VERSION = 1;
const IDB_STORE_CARTRIDGES = 'cartridges';
const IDB_STORE_INDEX = 'index_catalog';
const HEX64_RE = /^[0-9a-f]{64}$/;
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

export type CartridgeKind =
  | 'domain_blueprint'
  | 'rule_pack'
  | 'valuation_schedule'
  | 'demo_world'
  | 'solver_pack';

export type CartridgeTrustTier = 'curated_core' | 'official_authority';

export interface CartridgeDigestsV2 {
  readonly 'sha-256': string;
  readonly 'sha3-256': string;
}

export interface CartridgeManifestV2 {
  readonly cartridgeId: string;
  readonly namespace: string;
  readonly version: string;
  readonly scope: CartridgeScopeLevel;
  readonly priority: number;
  readonly validFromUtc: string;
  readonly validToUtc: string | null;
  readonly provenanceTier: EpistemicProvenanceTier;
  readonly kind: CartridgeKind;
  readonly titleI18nKey: string;
  readonly fallbackTitle: string;
  readonly trustTier: CartridgeTrustTier;
  readonly license: string;
  readonly originatorAccountId: string;
  readonly verifiedAtUtc: string;
  readonly stalenessHorizonUtc: string;
  readonly officialGazetteRef: string;
  readonly supersedesSha256: string | null;
  readonly conflictGroup: string | null;
  readonly allowedPrincipals: readonly string[];
  readonly tags: readonly string[];
}

export interface CartridgeEnvelopeV2<TPayload = Readonly<Record<string, unknown>>> {
  readonly schemaVersion: typeof CARTRIDGE_SCHEMA_VERSION_V2;
  readonly canonicalization: 'rfc8785-jcs';
  readonly digests: CartridgeDigestsV2;
  readonly signature: CartridgeEnvelopeSignatureV2;
  readonly manifest: CartridgeManifestV2;
  readonly payload: TPayload;
}

export interface IntegrityOnlyCartridgeEnvelopeV2<TPayload = Readonly<Record<string, unknown>>> {
  readonly schemaVersion: typeof CARTRIDGE_SCHEMA_VERSION_V2;
  readonly canonicalization: 'rfc8785-jcs';
  readonly signatureStatus?: 'unsigned_integrity_only';
  readonly digests: CartridgeDigestsV2;
  readonly signature?: null;
  readonly manifest: CartridgeManifestV2;
  readonly payload: TPayload;
}

export interface VerifyCartridgeEnvelopeOptions {
  readonly allowIntegrityHashOnly?: boolean;
}

export type VerifiedCartridgeAssessment<TPayload = Readonly<Record<string, unknown>>> =
  | {
      readonly authorshipStatus: 'official_ecbyts_signed';
      readonly envelope: CartridgeEnvelopeV2<TPayload>;
      readonly sha256: string;
      readonly sha3_256: string;
      readonly verifiedOfficialIssuerKid: string;
    }
  | {
      readonly authorshipStatus: 'integrity_hash_only';
      readonly envelope: IntegrityOnlyCartridgeEnvelopeV2<TPayload>;
      readonly sha256: string;
      readonly sha3_256: string;
      readonly verifiedOfficialIssuerKid: null;
    };

export interface RulePackTriggerSpecV2 {
  readonly triggerId: string;
  readonly parameterKey: string;
  readonly parameterLabel: string;
  readonly operator: '>' | '>=' | '<' | '<=' | '==';
  readonly threshold: number;
  readonly unit: string;
  readonly actionText: string;
  readonly responsibleRole: string;
  readonly slaHours: number;
  readonly escalationChannel?: string;
}

export interface RulePackPayloadV2 {
  readonly kind: 'rule_pack';
  readonly rulePackId: string;
  readonly jurisdictionIso3166: string;
  readonly authorityCode: string;
  readonly authority: string;
  readonly legalInstrument: string;
  readonly criteria: readonly NormativeCriterion[];
  readonly triggers: readonly RulePackTriggerSpecV2[];
}

export interface CartridgeIndexEntry {
  readonly id: string;
  readonly kind: CartridgeKind;
  readonly path: string;
  readonly sha256: string;
  readonly title: string;
  readonly sectorOrJurisdiction: string;
  readonly tags: readonly string[];
  readonly trustTier: CartridgeTrustTier;
}

export interface CartridgeIndexCatalog {
  readonly schemaVersion: typeof CARTRIDGE_INDEX_SCHEMA_VERSION_V2;
  readonly indexVersion: number;
  readonly generatedAtUtc: string;
  readonly issuerKid: string;
  readonly sig: string;
  readonly entries: readonly CartridgeIndexEntry[];
}

export interface CartridgeFetchResponseLike {
  readonly ok: boolean;
  readonly status: number;
  text(): Promise<string>;
}

export type CartridgeFetchFn = (
  url: string,
  init?: RequestInit,
) => Promise<CartridgeFetchResponseLike>;

export interface CartridgeLoaderOptions {
  readonly baseUrl?: string;
  readonly bypassCache?: boolean;
  readonly fetchImpl?: CartridgeFetchFn;
}

export interface FetchActiveRulePacksOptions extends CartridgeLoaderOptions {
  readonly asOfUtc?: string;
}

export type CartridgeVerificationErrorCode =
  | 'HTTP_ERROR'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'TAMPERED_DIGEST'
  | 'EXPECTED_SHA256_MISMATCH'
  | 'INVALID_SIGNATURE'
  | 'INVALID_PATH';

export class CartridgeVerificationError extends Error {
  readonly code: CartridgeVerificationErrorCode;

  constructor(code: CartridgeVerificationErrorCode, message: string) {
    super(`[${code}] ${message}`);
    this.name = 'CartridgeVerificationError';
    this.code = code;
  }
}

const VALID_KINDS: ReadonlySet<string> = new Set<CartridgeKind>([
  'domain_blueprint',
  'rule_pack',
  'valuation_schedule',
  'demo_world',
  'solver_pack',
]);

const VALID_TRUST_TIERS: ReadonlySet<string> = new Set<CartridgeTrustTier>([
  'curated_core',
  'official_authority',
]);

const memoryIndexCache = new Map<string, CartridgeIndexCatalog>();
const memoryCartridgeCache = new Map<string, CartridgeEnvelopeV2>();
let cachedIssuerPublicKeyPromise: Promise<CryptoKey> | null = null;

function normalizeBaseUrl(baseUrl?: string): string {
  const raw = (baseUrl ?? DEFAULT_CARTRIDGE_BASE_URL).trim();
  if (!raw) return DEFAULT_CARTRIDGE_BASE_URL;
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

function normalizeEntryPath(entryPath: string): string {
  const cleaned = entryPath.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || !cleaned.endsWith('.ecbt-cartridge.json')) {
    throw new CartridgeVerificationError(
      'INVALID_PATH',
      `Invalid cartridge path "${entryPath}".`,
    );
  }
  return cleaned;
}

function resolveFetchFn(fetchImpl?: CartridgeFetchFn): CartridgeFetchFn {
  if (fetchImpl !== undefined) return fetchImpl;
  const globalFetch = globalThis.fetch;
  if (typeof globalFetch !== 'function') {
    throw new CartridgeVerificationError(
      'HTTP_ERROR',
      'globalThis.fetch is unavailable in this runtime.',
    );
  }
  return (url: string, init?: RequestInit) => globalFetch(url, init);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

function decodeBase64UrlBytes(raw: string): Uint8Array | null {
  const trimmed = raw.trim();
  if (!trimmed || !BASE64URL_RE.test(trimmed)) return null;
  const padded = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  try {
    const bin = globalThis.atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function getPinnedIssuerCryptoKey(): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new CartridgeVerificationError(
      'WEB_CRYPTO_UNAVAILABLE',
      'WebCrypto SubtleCrypto is required for fail-closed cartridge signature verification.',
    );
  }
  if (cachedIssuerPublicKeyPromise === null) {
    cachedIssuerPublicKeyPromise = subtle.importKey(
      'jwk',
      {
        kty: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kty,
        crv: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.crv,
        x: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.x,
        y: ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.y,
        ext: true,
      },
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
  }
  return cachedIssuerPublicKeyPromise;
}

async function verifyEs256Signature(
  canonicalUtf8: string,
  kid: string,
  sigBase64Url: string,
  contextLabel: string,
): Promise<void> {
  if (kid !== ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid) {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      `Untrusted issuer keyId "${kid}" on ${contextLabel} (expected "${ECBYTS_OPEN_CORE_CARTRIDGE_ISSUER_KEY_V2.kid}").`,
    );
  }
  const sigBytes = decodeBase64UrlBytes(sigBase64Url);
  if (sigBytes === null || sigBytes.byteLength !== 64) {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      `Malformed ES256 IEEE-P1363 signature on ${contextLabel}.`,
    );
  }
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new CartridgeVerificationError(
      'WEB_CRYPTO_UNAVAILABLE',
      'WebCrypto SubtleCrypto is required for fail-closed cartridge verification.',
    );
  }
  const pubKey = await getPinnedIssuerCryptoKey();
  const dataBytes = new TextEncoder().encode(canonicalUtf8);
  const ok = await subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    pubKey,
    toArrayBuffer(sigBytes),
    toArrayBuffer(dataBytes),
  );
  if (!ok) {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      `ECDSA P-256 (ES256) signature verification failed for ${contextLabel}.`,
    );
  }
}

async function computeSha256Hex(utf8Text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new CartridgeVerificationError(
      'WEB_CRYPTO_UNAVAILABLE',
      'WebCrypto SubtleCrypto is required for fail-closed cartridge verification.',
    );
  }
  const encoded = new TextEncoder().encode(utf8Text);
  const digest = await subtle.digest('SHA-256', toArrayBuffer(encoded));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return hex;
}

const FORBIDDEN_PROTO_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasPrototypePollutionKeys(value: unknown, depth = 0): boolean {
  if (depth > 24 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasPrototypePollutionKeys(item, depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.getOwnPropertyNames(value)) {
    if (FORBIDDEN_PROTO_KEYS.has(key)) return true;
    if (hasPrototypePollutionKeys((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

function openCartridgeIdb(): Promise<IDBDatabase | null> {
  const idb = globalThis.indexedDB;
  if (idb === undefined || typeof idb.open !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = idb.open(IDB_DATABASE_NAME, IDB_DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE_CARTRIDGES)) {
          db.createObjectStore(IDB_STORE_CARTRIDGES);
        }
        if (!db.objectStoreNames.contains(IDB_STORE_INDEX)) {
          db.createObjectStore(IDB_STORE_INDEX);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openCartridgeIdb();
  if (db === null) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbPut(storeName: string, key: string, value: unknown): Promise<void> {
  const db = await openCartridgeIdb();
  if (db === null) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openCartridgeIdb();
  if (db === null) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([IDB_STORE_CARTRIDGES, IDB_STORE_INDEX], 'readwrite');
      tx.objectStore(IDB_STORE_CARTRIDGES).clear();
      tx.objectStore(IDB_STORE_INDEX).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function parseEntryObject(raw: unknown): CartridgeIndexEntry {
  if (!isRecord(raw)) {
    throw new CartridgeVerificationError('INVALID_SCHEMA', 'Index entry must be an object.');
  }
  const id = typeof raw['id'] === 'string' ? raw['id'].trim() : '';
  const kind = typeof raw['kind'] === 'string' ? raw['kind'] : '';
  const entryPath = typeof raw['path'] === 'string' ? raw['path'].trim() : '';
  const sha256 = typeof raw['sha256'] === 'string' ? raw['sha256'].trim().toLowerCase() : '';
  const title = typeof raw['title'] === 'string' ? raw['title'].trim() : '';
  const sectorOrJurisdiction =
    typeof raw['sectorOrJurisdiction'] === 'string' ? raw['sectorOrJurisdiction'].trim() : '';
  const trustTier = typeof raw['trustTier'] === 'string' ? raw['trustTier'] : '';
  const rawTags = Array.isArray(raw['tags']) ? raw['tags'] : [];
  const tags = rawTags.filter((t): t is string => typeof t === 'string');

  if (!id || !VALID_KINDS.has(kind) || !entryPath || !HEX64_RE.test(sha256) || !VALID_TRUST_TIERS.has(trustTier)) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Malformed cartridge index entry for "${id || 'unknown'}".`,
    );
  }

  return Object.freeze({
    id,
    kind: kind as CartridgeKind,
    path: normalizeEntryPath(entryPath),
    sha256,
    title: title || id,
    sectorOrJurisdiction,
    tags: Object.freeze(tags),
    trustTier: trustTier as CartridgeTrustTier,
  });
}

function parseCartridgeIndexWithRawObject(rawJsonText: string): {
  readonly catalog: CartridgeIndexCatalog;
  readonly parsedObj: Readonly<Record<string, unknown>>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch (err) {
    throw new CartridgeVerificationError(
      'INVALID_JSON',
      `Failed to parse cartridge index JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!isRecord(parsed)) {
    throw new CartridgeVerificationError('INVALID_SCHEMA', 'Cartridge index must be a JSON object.');
  }
  if (parsed['schemaVersion'] !== CARTRIDGE_INDEX_SCHEMA_VERSION_V2) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Unsupported cartridge index schemaVersion "${String(parsed['schemaVersion'])}".`,
    );
  }

  const indexVersion = typeof parsed['indexVersion'] === 'number' ? parsed['indexVersion'] : 0;
  const issuerKid = typeof parsed['issuerKid'] === 'string' ? parsed['issuerKid'].trim() : '';
  const sig = typeof parsed['sig'] === 'string' ? parsed['sig'].trim() : '';
  if (!Number.isInteger(indexVersion) || indexVersion < 2 || !issuerKid || !sig) {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      'Cartridge index missing required indexVersion >= 2, issuerKid, or ES256 sig.',
    );
  }

  const generatedAtUtc =
    typeof parsed['generatedAtUtc'] === 'string' ? parsed['generatedAtUtc'] : '';
  const entries: CartridgeIndexEntry[] = [];

  if (Array.isArray(parsed['rows'])) {
    const kinds = Array.isArray(parsed['kinds']) ? parsed['kinds'] : [];
    const trustTiers = Array.isArray(parsed['trustTiers']) ? parsed['trustTiers'] : [];
    const kindDirs = isRecord(parsed['kindDirs']) ? parsed['kindDirs'] : {};
    const fileSuffix =
      typeof parsed['fileSuffix'] === 'string' ? parsed['fileSuffix'] : '.ecbt-cartridge.json';

    for (const row of parsed['rows']) {
      if (!Array.isArray(row) || row.length < 7) {
        throw new CartridgeVerificationError('INVALID_SCHEMA', 'Malformed columnar row in cartridge index.');
      }
      const id = typeof row[0] === 'string' ? row[0].trim() : '';
      const kindIdx = typeof row[1] === 'number' ? row[1] : -1;
      const sha256 = typeof row[2] === 'string' ? row[2].trim().toLowerCase() : '';
      const title = typeof row[3] === 'string' ? row[3].trim() : '';
      const sectorOrJurisdiction = typeof row[4] === 'string' ? row[4].trim() : '';
      const tags = Array.isArray(row[5])
        ? row[5].filter((t): t is string => typeof t === 'string')
        : [];
      const trustIdx = typeof row[6] === 'number' ? row[6] : -1;

      const kind = typeof kinds[kindIdx] === 'string' ? kinds[kindIdx] : '';
      const trustTier = typeof trustTiers[trustIdx] === 'string' ? trustTiers[trustIdx] : '';
      const dir = typeof kindDirs[kind] === 'string' ? kindDirs[kind] : '';
      const entryPath = dir ? `${dir}/${id}${fileSuffix}` : `${id}${fileSuffix}`;

      entries.push(
        parseEntryObject({
          id,
          kind,
          path: entryPath,
          sha256,
          title,
          sectorOrJurisdiction,
          tags,
          trustTier,
        }),
      );
    }
  } else if (Array.isArray(parsed['entries'])) {
    for (const rawEntry of parsed['entries']) {
      entries.push(parseEntryObject(rawEntry));
    }
  } else {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      'Cartridge index must contain either "rows" or "entries".',
    );
  }

  return {
    catalog: Object.freeze({
      schemaVersion: CARTRIDGE_INDEX_SCHEMA_VERSION_V2,
      indexVersion,
      generatedAtUtc,
      issuerKid,
      sig,
      entries: Object.freeze(entries),
    }),
    parsedObj: parsed,
  };
}

export function parseCartridgeIndex(rawJsonText: string): CartridgeIndexCatalog {
  return parseCartridgeIndexWithRawObject(rawJsonText).catalog;
}

export async function verifyCartridgeIndexText(rawJsonText: string): Promise<CartridgeIndexCatalog> {
  const { catalog, parsedObj } = parseCartridgeIndexWithRawObject(rawJsonText);
  const unsignedIndex: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsedObj)) {
    if (k !== 'sig') {
      unsignedIndex[k] = v;
    }
  }
  const canonicalIndex = jcsCanonicalize(unsignedIndex);
  await verifyEs256Signature(canonicalIndex, catalog.issuerKid, catalog.sig, 'cartridges/v2/index.json');
  return catalog;
}

export async function verifyCartridgeEnvelopeWithTrust<
  TPayload = Readonly<Record<string, unknown>>,
>(
  candidate: unknown,
  expectedSha256?: string,
  options?: VerifyCartridgeEnvelopeOptions,
): Promise<VerifiedCartridgeAssessment<TPayload>> {
  if (!isRecord(candidate)) {
    throw new CartridgeVerificationError('INVALID_SCHEMA', 'Cartridge envelope must be an object.');
  }
  if (hasPrototypePollutionKeys(candidate)) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      'Cartridge envelope contains forbidden prototype-pollution keys (__proto__, constructor, or prototype).',
    );
  }
  if (candidate['schemaVersion'] !== CARTRIDGE_SCHEMA_VERSION_V2) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Invalid cartridge schemaVersion "${String(candidate['schemaVersion'])}".`,
    );
  }
  if (candidate['canonicalization'] !== 'rfc8785-jcs') {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Unsupported canonicalization "${String(candidate['canonicalization'])}".`,
    );
  }

  const digests = candidate['digests'];
  const manifest = candidate['manifest'];
  const payload = candidate['payload'];
  if (!isRecord(digests) || !isRecord(manifest) || !isRecord(payload)) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      'Cartridge envelope missing digests, manifest, or payload object.',
    );
  }

  const declaredSha256 =
    typeof digests['sha-256'] === 'string' ? digests['sha-256'].trim().toLowerCase() : '';
  const declaredSha3 =
    typeof digests['sha3-256'] === 'string' ? digests['sha3-256'].trim().toLowerCase() : '';

  if (!HEX64_RE.test(declaredSha256) || !HEX64_RE.test(declaredSha3)) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      'Cartridge digests must contain valid 64-char hex sha-256 and sha3-256 values.',
    );
  }

  const kind = manifest['kind'];
  if (typeof kind !== 'string' || !VALID_KINDS.has(kind)) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Invalid manifest.kind "${String(kind)}".`,
    );
  }
  if (payload['kind'] !== kind) {
    throw new CartridgeVerificationError(
      'INVALID_SCHEMA',
      `Cartridge payload.kind ("${String(payload['kind'])}") must match manifest.kind ("${kind}").`,
    );
  }
  if (kind === 'solver_pack') {
    if (manifest['provenanceTier'] === 'PROSE') {
      throw new CartridgeVerificationError(
        'INVALID_SCHEMA',
        'solver_pack cartridge forbids PROSE provenanceTier (requires CHECKED or GROUNDED).',
      );
    }
    const solvers = payload['solvers'];
    if (!Array.isArray(solvers) || solvers.length === 0) {
      throw new CartridgeVerificationError(
        'INVALID_SCHEMA',
        'solver_pack cartridge requires a non-empty solvers[] array.',
      );
    }
    for (let i = 0; i < solvers.length; i += 1) {
      const s = solvers[i];
      if (!isRecord(s) || (s['provenanceTier'] !== 'CHECKED' && s['provenanceTier'] !== 'GROUNDED')) {
        throw new CartridgeVerificationError(
          'INVALID_SCHEMA',
          `solver_pack solver[${i}] requires CHECKED or GROUNDED provenanceTier.`,
        );
      }
    }
  }

  const canonical = jcsCanonicalize({
    schemaVersion: candidate['schemaVersion'],
    canonicalization: candidate['canonicalization'],
    manifest,
    payload,
  });
  const computedSha256 = await computeSha256Hex(canonical);
  const computedSha3 = sha3_256Hex(canonical);

  if (computedSha256 !== declaredSha256 || computedSha3 !== declaredSha3) {
    throw new CartridgeVerificationError(
      'TAMPERED_DIGEST',
      `Digest mismatch for cartridge "${String(manifest['cartridgeId'])}": sha256=${computedSha256}/${declaredSha256}, sha3-256=${computedSha3}/${declaredSha3}.`,
    );
  }

  if (expectedSha256 !== undefined) {
    const normalizedExpected = expectedSha256.trim().toLowerCase();
    if (!HEX64_RE.test(normalizedExpected) || computedSha256 !== normalizedExpected) {
      throw new CartridgeVerificationError(
        'EXPECTED_SHA256_MISMATCH',
        `Verified cartridge digest ${computedSha256} does not match expected index SHA-256 ${normalizedExpected}.`,
      );
    }
  }

  const sigObj = candidate['signature'];
  if (sigObj === null || sigObj === undefined) {
    if (options?.allowIntegrityHashOnly === true) {
      return Object.freeze({
        authorshipStatus: 'integrity_hash_only' as const,
        envelope: Object.freeze(candidate as unknown as IntegrityOnlyCartridgeEnvelopeV2<TPayload>),
        sha256: computedSha256,
        sha3_256: computedSha3,
        verifiedOfficialIssuerKid: null,
      });
    }
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      `Cartridge "${String(manifest['cartridgeId'])}" is unsigned (integrity_hash_only) and lacks official ECBYTS ES256 authorship signature.`,
    );
  }

  if (
    !isRecord(sigObj) ||
    sigObj['alg'] !== 'ES256' ||
    typeof sigObj['kid'] !== 'string' ||
    typeof sigObj['sig'] !== 'string'
  ) {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      `Cartridge "${String(manifest['cartridgeId'])}" has malformed ES256 signature block.`,
    );
  }
  const verifiedKid = sigObj['kid'].trim();
  await verifyEs256Signature(
    canonical,
    verifiedKid,
    sigObj['sig'].trim(),
    `cartridge:${String(manifest['cartridgeId'])}`,
  );

  return Object.freeze({
    authorshipStatus: 'official_ecbyts_signed' as const,
    envelope: Object.freeze(candidate as unknown as CartridgeEnvelopeV2<TPayload>),
    sha256: computedSha256,
    sha3_256: computedSha3,
    verifiedOfficialIssuerKid: verifiedKid,
  });
}

export async function verifyCartridgeEnvelope<TPayload = Readonly<Record<string, unknown>>>(
  candidate: unknown,
  expectedSha256?: string,
): Promise<CartridgeEnvelopeV2<TPayload>> {
  const verified = await verifyCartridgeEnvelopeWithTrust<TPayload>(candidate, expectedSha256, {
    allowIntegrityHashOnly: false,
  });
  if (verified.authorshipStatus !== 'official_ecbyts_signed') {
    throw new CartridgeVerificationError(
      'INVALID_SIGNATURE',
      'Official ECBYTS ES256 signature is required.',
    );
  }
  return verified.envelope;
}

export async function fetchCartridgeIndex(
  baseUrlOrOptions?: string | CartridgeLoaderOptions,
): Promise<CartridgeIndexCatalog> {
  const options: CartridgeLoaderOptions =
    typeof baseUrlOrOptions === 'string'
      ? { baseUrl: baseUrlOrOptions }
      : (baseUrlOrOptions ?? {});
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const indexUrl = `${baseUrl}/index.json`;
  const fetchFn = resolveFetchFn(options.fetchImpl);

  let res: CartridgeFetchResponseLike | null = null;
  let networkFailedErr: unknown = null;
  try {
    res = await fetchFn(indexUrl, { cache: 'no-cache' });
  } catch (err) {
    networkFailedErr = err;
  }

  if (res !== null) {
    if (!res.ok) {
      throw new CartridgeVerificationError(
        'HTTP_ERROR',
        `Failed to fetch cartridge index "${indexUrl}" (HTTP ${res.status}).`,
      );
    }
    const rawText = await res.text();
    const catalog = await verifyCartridgeIndexText(rawText);
    memoryIndexCache.set(indexUrl, catalog);
    await idbPut(IDB_STORE_INDEX, indexUrl, rawText);
    return catalog;
  }

  // Offline fallback ONLY when network fetch failed and bypassCache is not requested
  if (options.bypassCache !== true) {
    const memHit = memoryIndexCache.get(indexUrl);
    if (memHit !== undefined) return memHit;

    const idbHit = await idbGet<string>(IDB_STORE_INDEX, indexUrl);
    if (typeof idbHit === 'string') {
      const verifiedCached = await verifyCartridgeIndexText(idbHit);
      memoryIndexCache.set(indexUrl, verifiedCached);
      return verifiedCached;
    }
  }

  throw new CartridgeVerificationError(
    'HTTP_ERROR',
    `Network unavailable while fetching cartridge index "${indexUrl}": ${networkFailedErr instanceof Error ? networkFailedErr.message : String(networkFailedErr)}`,
  );
}

export async function fetchVerifiedCartridge<TPayload = Readonly<Record<string, unknown>>>(
  entryPath: string,
  expectedSha256?: string,
  options?: CartridgeLoaderOptions,
): Promise<CartridgeEnvelopeV2<TPayload>> {
  const relPath = normalizeEntryPath(entryPath);
  const baseUrl = normalizeBaseUrl(options?.baseUrl);
  const url = `${baseUrl}/${relPath}`;
  const normalizedExpected = expectedSha256?.trim().toLowerCase();
  const cacheKey = normalizedExpected ? `${url}#${normalizedExpected}` : url;

  if (options?.bypassCache !== true && normalizedExpected !== undefined) {
    const memHit = memoryCartridgeCache.get(cacheKey);
    if (memHit !== undefined) {
      return memHit as CartridgeEnvelopeV2<TPayload>;
    }

    const idbHit = await idbGet<string>(IDB_STORE_CARTRIDGES, cacheKey);
    if (typeof idbHit === 'string') {
      try {
        const parsedIdb: unknown = JSON.parse(idbHit);
        const verifiedIdb = await verifyCartridgeEnvelope<TPayload>(parsedIdb, normalizedExpected);
        memoryCartridgeCache.set(cacheKey, verifiedIdb as CartridgeEnvelopeV2);
        return verifiedIdb;
      } catch {
        // Corrupt or tampered local cache entry: never trust, fall through to fresh verified fetch
      }
    }
  }

  const fetchFn = resolveFetchFn(options?.fetchImpl);
  const res = await fetchFn(
    url,
    normalizedExpected === undefined ? { cache: 'no-cache' } : undefined,
  );
  if (!res.ok) {
    throw new CartridgeVerificationError(
      'HTTP_ERROR',
      `Failed to fetch cartridge "${url}" (HTTP ${res.status}).`,
    );
  }

  const rawText = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    throw new CartridgeVerificationError(
      'INVALID_JSON',
      `Invalid JSON in cartridge "${url}": ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const verified = await verifyCartridgeEnvelope<TPayload>(parsed, normalizedExpected);
  memoryCartridgeCache.set(cacheKey, verified as CartridgeEnvelopeV2);
  await idbPut(IDB_STORE_CARTRIDGES, cacheKey, rawText);
  return verified;
}

function isManifestActiveAt(manifest: CartridgeManifestV2, asOfUtc: string): boolean {
  const refMs = Date.parse(asOfUtc);
  const fromMs = Date.parse(manifest.validFromUtc);
  if (Number.isFinite(refMs) && Number.isFinite(fromMs) && fromMs > refMs) {
    return false;
  }
  if (manifest.validToUtc !== null && manifest.validToUtc.trim().length > 0) {
    const toMs = Date.parse(manifest.validToUtc);
    if (Number.isFinite(refMs) && Number.isFinite(toMs) && refMs >= toMs) {
      return false;
    }
  }
  return true;
}

export async function fetchAllActiveRulePacks(
  options?: FetchActiveRulePacksOptions,
): Promise<readonly CartridgeEnvelopeV2<RulePackPayloadV2>[]> {
  const index = await fetchCartridgeIndex(options);
  const rulePackEntries = index.entries.filter((entry) => entry.kind === 'rule_pack');
  const loaded = await Promise.all(
    rulePackEntries.map((entry) =>
      fetchVerifiedCartridge<RulePackPayloadV2>(entry.path, entry.sha256, options),
    ),
  );

  const asOfUtc = options?.asOfUtc ?? new Date().toISOString();
  return Object.freeze(loaded.filter((pack) => isManifestActiveAt(pack.manifest, asOfUtc)));
}

export async function clearCartridgeLoaderCache(): Promise<void> {
  memoryIndexCache.clear();
  memoryCartridgeCache.clear();
  await idbClearAll();
}
