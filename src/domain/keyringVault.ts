// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-003).

export const KEYRING_SCHEMA_VERSION = 'ecbt.keyring/1.0.0' as const;
export const PUBLIC_KEY_BUNDLE_SCHEMA_VERSION = 'ecbt.public-key-bundle/1.0.0' as const;
export const ENVELOPE_TYPE_D_SCHEMA_VERSION = 'ecbt.envelope.type-d/1.0.0' as const;
const SEALED_KEYRING_PAYLOAD_SCHEMA = 'ecbt.keyring.sealed/1.0.0' as const;

export const DEFAULT_PBKDF2_ITERATIONS = 150_000;
export const MIN_PBKDF2_ITERATIONS = 10_000;
export const MAX_PBKDF2_ITERATIONS = 5_000_000;
export const ENVELOPE_TYPE_D_SALT_BYTES = 16;
export const ENVELOPE_TYPE_D_IV_BYTES = 12;
export const ENVELOPE_TYPE_D_TAG_BITS = 128;

const AES_KEY_BITS = 256;
const ENVELOPE_TYPE_D_TAG_BYTES = ENVELOPE_TYPE_D_TAG_BITS / 8;
const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export type SigningKeyAlgorithm = 'ECDSA-P256' | 'Ed25519';

export type KeyIdentityStatus = 'active' | 'rotated' | 'revoked';

export type SigningIdentityRole =
  | 'org_admin'
  | 'technical_lead'
  | 'declarant'
  | 'auditor'
  | 'custodian'
  | (string & {});

export type KeyringVaultErrorCode =
  | 'INVALID_ORG_ID'
  | 'INVALID_LABEL'
  | 'INVALID_ROLE'
  | 'INVALID_TIMESTAMP'
  | 'UNSUPPORTED_ALGORITHM'
  | 'KEY_NOT_FOUND'
  | 'KEY_REVOKED'
  | 'KEY_ALREADY_ROTATED'
  | 'KEY_ALREADY_REVOKED'
  | 'INVALID_REVOCATION_REASON'
  | 'INVALID_PASSPHRASE'
  | 'INVALID_CONTAINER_ID'
  | 'INVALID_KDF_ITERATIONS'
  | 'PRIVATE_KEY_UNAVAILABLE'
  | 'WEBCRYPTO_UNAVAILABLE'
  | 'KEY_GENERATION_FAILED';

export class KeyringVaultError extends Error {
  public readonly code: KeyringVaultErrorCode;

  public constructor(code: KeyringVaultErrorCode, message: string) {
    super(message);
    this.name = 'KeyringVaultError';
    this.code = code;
  }
}

export interface SigningIdentityMetadata {
  readonly keyId: string;
  readonly label: string;
  readonly role: SigningIdentityRole;
  readonly algorithm: SigningKeyAlgorithm;
  readonly status: KeyIdentityStatus;
  readonly publicKeySpkiBase64: string;
  readonly createdAtIso: string;
  readonly predecessorKeyId?: string;
  readonly replacedByKeyId?: string;
  readonly rotatedAtIso?: string;
  readonly revokedAtIso?: string;
  readonly revocationReason?: string;
}

export interface OrganizationKeyring {
  readonly schemaVersion: typeof KEYRING_SCHEMA_VERSION;
  readonly orgId: string;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly revision: number;
  readonly identities: readonly SigningIdentityMetadata[];
}

export interface ProvisionIdentityResult {
  readonly keyring: OrganizationKeyring;
  readonly identity: SigningIdentityMetadata;
}

export interface RotateIdentityOptions {
  readonly label?: string;
  readonly algorithm?: SigningKeyAlgorithm;
}

export interface RotateIdentityResult {
  readonly keyring: OrganizationKeyring;
  readonly rotatedIdentity: SigningIdentityMetadata;
  readonly newIdentity: SigningIdentityMetadata;
}

export interface RevokeIdentityResult {
  readonly keyring: OrganizationKeyring;
  readonly revokedIdentity: SigningIdentityMetadata;
}

export interface PublicKeyBundleEntry {
  readonly keyId: string;
  readonly label: string;
  readonly role: SigningIdentityRole;
  readonly algorithm: SigningKeyAlgorithm;
  readonly status: KeyIdentityStatus;
  readonly canSignNewEmissions: boolean;
  readonly canVerifyHistory: boolean;
  readonly publicKeySpkiBase64: string;
  readonly createdAtIso: string;
  readonly predecessorKeyId?: string;
  readonly replacedByKeyId?: string;
  readonly rotatedAtIso?: string;
  readonly revokedAtIso?: string;
  readonly revocationReason?: string;
}

export interface PublicKeyBundle {
  readonly bundleSchema: typeof PUBLIC_KEY_BUNDLE_SCHEMA_VERSION;
  readonly orgId: string;
  readonly keyringRevision: number;
  readonly exportedAtIso: string;
  readonly activeKeyIds: readonly string[];
  readonly rotatedKeyIds: readonly string[];
  readonly revokedKeyIds: readonly string[];
  readonly keys: readonly PublicKeyBundleEntry[];
}

export interface IdentitySignatureResult {
  readonly ok: boolean;
  readonly keyId: string;
  readonly algorithm?: SigningKeyAlgorithm;
  readonly signatureBase64?: string;
  readonly code?:
    | 'KEY_NOT_FOUND'
    | 'KEY_ROTATED_SIGNING_BLOCKED'
    | 'KEY_REVOKED'
    | 'PRIVATE_KEY_UNAVAILABLE'
    | 'SIGNING_FAILED';
  readonly reason?: string;
}

export interface VerifySignatureResult {
  readonly ok: boolean;
  readonly keyId: string;
  readonly keyStatus?: KeyIdentityStatus;
  readonly code:
    | 'VERIFIED'
    | 'KEY_NOT_FOUND'
    | 'KEY_REVOKED'
    | 'KEY_ID_MISMATCH'
    | 'INVALID_SIGNATURE_ENCODING'
    | 'SIGNATURE_INVALID'
    | 'VERIFICATION_ERROR';
  readonly reason?: string;
}

export interface EncryptedEnvelopeTypeD {
  readonly envelopeSchema: typeof ENVELOPE_TYPE_D_SCHEMA_VERSION;
  readonly containerType: 'D';
  readonly containerId: string;
  readonly cipher: 'AES-256-GCM';
  readonly kdf: {
    readonly algorithm: 'PBKDF2';
    readonly hash: 'SHA-256';
    readonly iterations: number;
    readonly saltBase64: string;
    readonly keyLengthBits: 256;
  };
  readonly ivBase64: string;
  readonly tagLengthBits: 128;
  readonly aadBinding: 'containerId-utf8';
  readonly ciphertextBase64: string;
}

export type DecryptEnvelopeErrorCode =
  | 'INVALID_ENVELOPE_SCHEMA'
  | 'INVALID_PASSPHRASE'
  | 'INVALID_CONTAINER_ID'
  | 'CONTAINER_ID_MISMATCH'
  | 'INVALID_KDF_PARAMS'
  | 'INVALID_IV_LENGTH'
  | 'INVALID_CIPHERTEXT'
  | 'DECRYPTION_AUTH_FAILED';

export interface DecryptEnvelopeResult {
  readonly ok: boolean;
  readonly plaintextUtf8: string | null;
  readonly code?: DecryptEnvelopeErrorCode;
  readonly reason?: string;
}

export interface UnsealKeyringResult {
  readonly ok: boolean;
  readonly keyring: OrganizationKeyring | null;
  readonly code?: DecryptEnvelopeErrorCode | 'INVALID_SEALED_KEYRING_PAYLOAD';
  readonly reason?: string;
}

interface PrivateKeyVaultRecord {
  readonly algorithm: SigningKeyAlgorithm;
  readonly pkcs8Base64: string;
}

interface SealedKeyringPersistencePayload {
  readonly payloadSchema: typeof SEALED_KEYRING_PAYLOAD_SCHEMA;
  readonly keyring: OrganizationKeyring;
  readonly privateKeys: readonly {
    readonly keyId: string;
    readonly algorithm: SigningKeyAlgorithm;
    readonly pkcs8Base64: string;
  }[];
}

// Private key material lives exclusively inside a module-private WeakMap keyed
// by immutable OrganizationKeyring instances so console.log, util.inspect, and
// JSON.stringify on any keyring object can never expose secret bytes.
const privateVaultRegistry = new WeakMap<
  OrganizationKeyring,
  ReadonlyMap<string, PrivateKeyVaultRecord>
>();

const BASE64_DECODE_TABLE: Readonly<Int16Array> = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < BASE64_ALPHABET.length; i += 1) {
    table[BASE64_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new KeyringVaultError(
      'WEBCRYPTO_UNAVAILABLE',
      'WebCrypto SubtleCrypto is unavailable in this runtime.',
    );
  }
  return subtle;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== 'function') {
    throw new KeyringVaultError(
      'WEBCRYPTO_UNAVAILABLE',
      'WebCrypto getRandomValues is unavailable in this runtime.',
    );
  }
  const buffer = new ArrayBuffer(length);
  const out = new Uint8Array(buffer);
  globalThis.crypto.getRandomValues(out);
  return out;
}

function utf8ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(value);
  const buffer = new ArrayBuffer(encoded.byteLength);
  const out = new Uint8Array(buffer);
  out.set(encoded);
  return out;
}

function copyArrayBufferToBytes(source: ArrayBuffer): Uint8Array<ArrayBuffer> {
  const view = new Uint8Array(source);
  const buffer = new ArrayBuffer(view.byteLength);
  const out = new Uint8Array(buffer);
  out.set(view);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

function encodeBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;

    out += BASE64_ALPHABET[(triple >>> 18) & 0x3f] ?? '';
    out += BASE64_ALPHABET[(triple >>> 12) & 0x3f] ?? '';
    out += has1 ? (BASE64_ALPHABET[(triple >>> 6) & 0x3f] ?? '') : '=';
    out += has2 ? (BASE64_ALPHABET[triple & 0x3f] ?? '') : '=';
  }
  return out;
}

function lookupBase64Sextet(charCode: number): number {
  if (charCode < 0 || charCode >= BASE64_DECODE_TABLE.length) {
    return -1;
  }
  return BASE64_DECODE_TABLE[charCode] ?? -1;
}

function decodeBase64Strict(input: string): Uint8Array<ArrayBuffer> | null {
  if (typeof input !== 'string') {
    return null;
  }
  if (input.length === 0) {
    return new Uint8Array(new ArrayBuffer(0));
  }
  if (input.length % 4 !== 0) {
    return null;
  }

  let padding = 0;
  if (input.charCodeAt(input.length - 1) === 61) {
    padding += 1;
    if (input.charCodeAt(input.length - 2) === 61) {
      padding += 1;
    }
  }

  const outputLength = (input.length / 4) * 3 - padding;
  const buffer = new ArrayBuffer(outputLength);
  const out = new Uint8Array(buffer);
  let outOffset = 0;

  for (let i = 0; i < input.length; i += 4) {
    const isFinalGroup = i + 4 === input.length;
    const c0 = lookupBase64Sextet(input.charCodeAt(i));
    const c1 = lookupBase64Sextet(input.charCodeAt(i + 1));
    const raw2 = input.charCodeAt(i + 2);
    const raw3 = input.charCodeAt(i + 3);

    if (c0 < 0 || c1 < 0) {
      return null;
    }

    if (isFinalGroup && padding === 2) {
      if (raw2 !== 61 || raw3 !== 61) {
        return null;
      }
      if ((c1 & 0x0f) !== 0) {
        return null;
      }
      out[outOffset] = (c0 << 2) | (c1 >>> 4);
      outOffset += 1;
      continue;
    }

    const c2 = lookupBase64Sextet(raw2);
    if (c2 < 0) {
      return null;
    }

    if (isFinalGroup && padding === 1) {
      if (raw3 !== 61) {
        return null;
      }
      if ((c2 & 0x03) !== 0) {
        return null;
      }
      const combined = (c0 << 12) | (c1 << 6) | c2;
      out[outOffset] = (combined >>> 10) & 0xff;
      out[outOffset + 1] = (combined >>> 2) & 0xff;
      outOffset += 2;
      continue;
    }

    const c3 = lookupBase64Sextet(raw3);
    if (c3 < 0) {
      return null;
    }
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out[outOffset] = (triple >>> 16) & 0xff;
    out[outOffset + 1] = (triple >>> 8) & 0xff;
    out[outOffset + 2] = triple & 0xff;
    outOffset += 3;
  }

  return out;
}

function isCryptoKeyPair(value: CryptoKey | CryptoKeyPair): value is CryptoKeyPair {
  return (
    typeof value === 'object' &&
    value !== null &&
    'publicKey' in value &&
    'privateKey' in value
  );
}

function isSigningKeyAlgorithm(value: unknown): value is SigningKeyAlgorithm {
  return value === 'ECDSA-P256' || value === 'Ed25519';
}

function isKeyIdentityStatus(value: unknown): value is KeyIdentityStatus {
  return value === 'active' || value === 'rotated' || value === 'revoked';
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveIsoTimestamp(candidate?: string): string {
  if (candidate === undefined) {
    return new Date().toISOString();
  }
  const trimmed = candidate.trim();
  if (!ISO_TIMESTAMP_PATTERN.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
    throw new KeyringVaultError(
      'INVALID_TIMESTAMP',
      `Invalid ISO-8601 timestamp: "${candidate}".`,
    );
  }
  return trimmed;
}

function validateNonEmptyString(
  value: string,
  code: KeyringVaultErrorCode,
  fieldName: string,
): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new KeyringVaultError(code, `${fieldName} must be a non-empty string.`);
  }
  return value.trim();
}

function getKeyGenAlgorithmParams(algorithm: SigningKeyAlgorithm): AlgorithmIdentifier {
  if (algorithm === 'ECDSA-P256') {
    const params: EcKeyGenParams = { name: 'ECDSA', namedCurve: 'P-256' };
    return params;
  }
  return { name: 'Ed25519' };
}

function getKeyImportAlgorithmParams(algorithm: SigningKeyAlgorithm): AlgorithmIdentifier {
  if (algorithm === 'ECDSA-P256') {
    const params: EcKeyImportParams = { name: 'ECDSA', namedCurve: 'P-256' };
    return params;
  }
  return { name: 'Ed25519' };
}

function getSignVerifyAlgorithmParams(algorithm: SigningKeyAlgorithm): AlgorithmIdentifier {
  if (algorithm === 'ECDSA-P256') {
    const params: EcdsaParams = { name: 'ECDSA', hash: 'SHA-256' };
    return params;
  }
  return { name: 'Ed25519' };
}

async function computeSpkiKeyId(spkiBytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await getSubtleCrypto().digest('SHA-256', spkiBytes);
  return bytesToHex(new Uint8Array(digest));
}

async function generateSigningKeyPairMaterial(algorithm: SigningKeyAlgorithm): Promise<{
  readonly keyId: string;
  readonly publicKeySpkiBase64: string;
  readonly privateRecord: PrivateKeyVaultRecord;
}> {
  if (!isSigningKeyAlgorithm(algorithm)) {
    throw new KeyringVaultError(
      'UNSUPPORTED_ALGORITHM',
      `Unsupported signing algorithm: "${String(algorithm)}".`,
    );
  }

  try {
    const subtle = getSubtleCrypto();
    const generated = await subtle.generateKey(
      getKeyGenAlgorithmParams(algorithm),
      true,
      ['sign', 'verify'],
    );
    if (!isCryptoKeyPair(generated)) {
      throw new KeyringVaultError(
        'KEY_GENERATION_FAILED',
        `WebCrypto did not return an asymmetric key pair for ${algorithm}.`,
      );
    }

    const spkiBuffer = await subtle.exportKey('spki', generated.publicKey);
    const pkcs8Buffer = await subtle.exportKey('pkcs8', generated.privateKey);
    const spkiBytes = copyArrayBufferToBytes(spkiBuffer);
    const pkcs8Bytes = copyArrayBufferToBytes(pkcs8Buffer);
    const keyId = await computeSpkiKeyId(spkiBytes);

    return {
      keyId,
      publicKeySpkiBase64: encodeBase64(spkiBytes),
      privateRecord: Object.freeze({
        algorithm,
        pkcs8Base64: encodeBase64(pkcs8Bytes),
      }),
    };
  } catch (err: unknown) {
    if (err instanceof KeyringVaultError) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new KeyringVaultError(
      'KEY_GENERATION_FAILED',
      `Failed to generate ${algorithm} key pair: ${detail}`,
    );
  }
}

function freezeKeyringWithVault(
  keyring: OrganizationKeyring,
  vaultMap: Map<string, PrivateKeyVaultRecord>,
): OrganizationKeyring {
  const frozenIdentities = Object.freeze(
    keyring.identities.map((entry) => Object.freeze({ ...entry })),
  );
  const frozenRing: OrganizationKeyring = Object.freeze({
    schemaVersion: keyring.schemaVersion,
    orgId: keyring.orgId,
    createdAtIso: keyring.createdAtIso,
    updatedAtIso: keyring.updatedAtIso,
    revision: keyring.revision,
    identities: frozenIdentities,
  });
  privateVaultRegistry.set(frozenRing, vaultMap);
  return frozenRing;
}

function keyringPersistenceContainerId(orgId: string): string {
  return `ecbt-keyring:${orgId}`;
}

export function isIdentityAllowedToSign(
  entry: Pick<SigningIdentityMetadata, 'status'>,
): boolean {
  return entry.status === 'active';
}

export function isIdentityAllowedToVerify(
  entry: Pick<SigningIdentityMetadata, 'status'>,
): boolean {
  return entry.status === 'active' || entry.status === 'rotated';
}

export function hasPrivateKeyMaterial(ring: OrganizationKeyring, keyId: string): boolean {
  const vault = privateVaultRegistry.get(ring);
  return vault ? vault.has(keyId) : false;
}

export function createKeyring(orgId: string, createdAtIso?: string): OrganizationKeyring {
  const normalizedOrgId = validateNonEmptyString(orgId, 'INVALID_ORG_ID', 'orgId');
  const timestamp = resolveIsoTimestamp(createdAtIso);

  return freezeKeyringWithVault(
    {
      schemaVersion: KEYRING_SCHEMA_VERSION,
      orgId: normalizedOrgId,
      createdAtIso: timestamp,
      updatedAtIso: timestamp,
      revision: 0,
      identities: [],
    },
    new Map<string, PrivateKeyVaultRecord>(),
  );
}

export async function provisionSigningIdentity(
  ring: OrganizationKeyring,
  label: string,
  role: SigningIdentityRole,
  createdAtIso?: string,
  algorithm: SigningKeyAlgorithm = 'ECDSA-P256',
): Promise<ProvisionIdentityResult> {
  const normalizedLabel = validateNonEmptyString(label, 'INVALID_LABEL', 'label');
  const normalizedRole = validateNonEmptyString(
    role,
    'INVALID_ROLE',
    'role',
  ) as SigningIdentityRole;
  const timestamp = resolveIsoTimestamp(createdAtIso);

  const generated = await generateSigningKeyPairMaterial(algorithm);

  const identity: SigningIdentityMetadata = Object.freeze({
    keyId: generated.keyId,
    label: normalizedLabel,
    role: normalizedRole,
    algorithm,
    status: 'active',
    publicKeySpkiBase64: generated.publicKeySpkiBase64,
    createdAtIso: timestamp,
  });

  const nextVault = new Map<string, PrivateKeyVaultRecord>(
    privateVaultRegistry.get(ring) ?? [],
  );
  nextVault.set(generated.keyId, generated.privateRecord);

  const nextRing = freezeKeyringWithVault(
    {
      schemaVersion: KEYRING_SCHEMA_VERSION,
      orgId: ring.orgId,
      createdAtIso: ring.createdAtIso,
      updatedAtIso: timestamp,
      revision: ring.revision + 1,
      identities: [...ring.identities, identity],
    },
    nextVault,
  );

  return { keyring: nextRing, identity };
}

export async function rotateIdentity(
  ring: OrganizationKeyring,
  oldKeyId: string,
  rotatedAtIso?: string,
  options?: RotateIdentityOptions,
): Promise<RotateIdentityResult> {
  const existingIndex = ring.identities.findIndex((entry) => entry.keyId === oldKeyId);
  const existing = existingIndex >= 0 ? ring.identities[existingIndex] : undefined;
  if (!existing) {
    throw new KeyringVaultError(
      'KEY_NOT_FOUND',
      `Key "${oldKeyId}" was not found in keyring "${ring.orgId}".`,
    );
  }
  if (existing.status === 'revoked') {
    throw new KeyringVaultError(
      'KEY_REVOKED',
      `Cannot rotate revoked key "${oldKeyId}". Provision a fresh identity instead.`,
    );
  }
  if (existing.status === 'rotated') {
    throw new KeyringVaultError(
      'KEY_ALREADY_ROTATED',
      `Key "${oldKeyId}" has already been rotated.`,
    );
  }

  const timestamp = resolveIsoTimestamp(rotatedAtIso);
  const nextLabel =
    options?.label !== undefined
      ? validateNonEmptyString(options.label, 'INVALID_LABEL', 'options.label')
      : existing.label;
  const nextAlgorithm = options?.algorithm ?? existing.algorithm;
  const generated = await generateSigningKeyPairMaterial(nextAlgorithm);

  const rotatedIdentity: SigningIdentityMetadata = Object.freeze({
    keyId: existing.keyId,
    label: existing.label,
    role: existing.role,
    algorithm: existing.algorithm,
    status: 'rotated',
    publicKeySpkiBase64: existing.publicKeySpkiBase64,
    createdAtIso: existing.createdAtIso,
    ...(existing.predecessorKeyId !== undefined
      ? { predecessorKeyId: existing.predecessorKeyId }
      : {}),
    replacedByKeyId: generated.keyId,
    rotatedAtIso: timestamp,
  });

  const newIdentity: SigningIdentityMetadata = Object.freeze({
    keyId: generated.keyId,
    label: nextLabel,
    role: existing.role,
    algorithm: nextAlgorithm,
    status: 'active',
    publicKeySpkiBase64: generated.publicKeySpkiBase64,
    createdAtIso: timestamp,
    predecessorKeyId: existing.keyId,
  });

  const nextIdentities = ring.identities.map((entry, idx) =>
    idx === existingIndex ? rotatedIdentity : entry,
  );
  nextIdentities.push(newIdentity);

  // Drop private key material for the rotated key so it can never sign new emissions
  // while keeping its SPKI public key intact for historical signature verification.
  const nextVault = new Map<string, PrivateKeyVaultRecord>(
    privateVaultRegistry.get(ring) ?? [],
  );
  nextVault.delete(existing.keyId);
  nextVault.set(generated.keyId, generated.privateRecord);

  const nextRing = freezeKeyringWithVault(
    {
      schemaVersion: KEYRING_SCHEMA_VERSION,
      orgId: ring.orgId,
      createdAtIso: ring.createdAtIso,
      updatedAtIso: timestamp,
      revision: ring.revision + 1,
      identities: nextIdentities,
    },
    nextVault,
  );

  return {
    keyring: nextRing,
    rotatedIdentity,
    newIdentity,
  };
}

export function revokeIdentity(
  ring: OrganizationKeyring,
  keyId: string,
  reason: string,
  revokedAtIso?: string,
): RevokeIdentityResult {
  const normalizedReason = validateNonEmptyString(
    reason,
    'INVALID_REVOCATION_REASON',
    'reason',
  );
  const existingIndex = ring.identities.findIndex((entry) => entry.keyId === keyId);
  const existing = existingIndex >= 0 ? ring.identities[existingIndex] : undefined;
  if (!existing) {
    throw new KeyringVaultError(
      'KEY_NOT_FOUND',
      `Key "${keyId}" was not found in keyring "${ring.orgId}".`,
    );
  }
  if (existing.status === 'revoked') {
    throw new KeyringVaultError(
      'KEY_ALREADY_REVOKED',
      `Key "${keyId}" is already revoked.`,
    );
  }

  const timestamp = resolveIsoTimestamp(revokedAtIso);

  const revokedIdentity: SigningIdentityMetadata = Object.freeze({
    keyId: existing.keyId,
    label: existing.label,
    role: existing.role,
    algorithm: existing.algorithm,
    status: 'revoked',
    publicKeySpkiBase64: existing.publicKeySpkiBase64,
    createdAtIso: existing.createdAtIso,
    ...(existing.predecessorKeyId !== undefined
      ? { predecessorKeyId: existing.predecessorKeyId }
      : {}),
    ...(existing.replacedByKeyId !== undefined
      ? { replacedByKeyId: existing.replacedByKeyId }
      : {}),
    ...(existing.rotatedAtIso !== undefined
      ? { rotatedAtIso: existing.rotatedAtIso }
      : {}),
    revokedAtIso: timestamp,
    revocationReason: normalizedReason,
  });

  const nextIdentities = ring.identities.map((entry, idx) =>
    idx === existingIndex ? revokedIdentity : entry,
  );

  // Immediately purge private key material from the new vault snapshot.
  const nextVault = new Map<string, PrivateKeyVaultRecord>(
    privateVaultRegistry.get(ring) ?? [],
  );
  nextVault.delete(existing.keyId);

  const nextRing = freezeKeyringWithVault(
    {
      schemaVersion: KEYRING_SCHEMA_VERSION,
      orgId: ring.orgId,
      createdAtIso: ring.createdAtIso,
      updatedAtIso: timestamp,
      revision: ring.revision + 1,
      identities: nextIdentities,
    },
    nextVault,
  );

  return {
    keyring: nextRing,
    revokedIdentity,
  };
}

export function exportPublicKeyBundle(
  ring: OrganizationKeyring,
  exportedAtIso?: string,
): PublicKeyBundle {
  const timestamp =
    exportedAtIso !== undefined ? resolveIsoTimestamp(exportedAtIso) : ring.updatedAtIso;

  const activeKeyIds: string[] = [];
  const rotatedKeyIds: string[] = [];
  const revokedKeyIds: string[] = [];

  // Explicitly whitelist only public key and lifecycle metadata fields.
  const keys: PublicKeyBundleEntry[] = ring.identities.map((entry) => {
    if (entry.status === 'active') {
      activeKeyIds.push(entry.keyId);
    } else if (entry.status === 'rotated') {
      rotatedKeyIds.push(entry.keyId);
    } else {
      revokedKeyIds.push(entry.keyId);
    }

    return Object.freeze({
      keyId: entry.keyId,
      label: entry.label,
      role: entry.role,
      algorithm: entry.algorithm,
      status: entry.status,
      canSignNewEmissions: isIdentityAllowedToSign(entry),
      canVerifyHistory: isIdentityAllowedToVerify(entry),
      publicKeySpkiBase64: entry.publicKeySpkiBase64,
      createdAtIso: entry.createdAtIso,
      ...(entry.predecessorKeyId !== undefined
        ? { predecessorKeyId: entry.predecessorKeyId }
        : {}),
      ...(entry.replacedByKeyId !== undefined
        ? { replacedByKeyId: entry.replacedByKeyId }
        : {}),
      ...(entry.rotatedAtIso !== undefined ? { rotatedAtIso: entry.rotatedAtIso } : {}),
      ...(entry.revokedAtIso !== undefined ? { revokedAtIso: entry.revokedAtIso } : {}),
      ...(entry.revocationReason !== undefined
        ? { revocationReason: entry.revocationReason }
        : {}),
    });
  });

  return Object.freeze({
    bundleSchema: PUBLIC_KEY_BUNDLE_SCHEMA_VERSION,
    orgId: ring.orgId,
    keyringRevision: ring.revision,
    exportedAtIso: timestamp,
    activeKeyIds: Object.freeze(activeKeyIds),
    rotatedKeyIds: Object.freeze(rotatedKeyIds),
    revokedKeyIds: Object.freeze(revokedKeyIds),
    keys: Object.freeze(keys),
  });
}

export async function signWithIdentity(
  ring: OrganizationKeyring,
  keyId: string,
  payloadUtf8: string,
): Promise<IdentitySignatureResult> {
  const entry = ring.identities.find((item) => item.keyId === keyId);
  if (!entry) {
    return {
      ok: false,
      keyId,
      code: 'KEY_NOT_FOUND',
      reason: `Key "${keyId}" is not registered in keyring "${ring.orgId}".`,
    };
  }
  if (entry.status === 'rotated') {
    return {
      ok: false,
      keyId,
      algorithm: entry.algorithm,
      code: 'KEY_ROTATED_SIGNING_BLOCKED',
      reason: `Key "${keyId}" is rotated and blocked for new emissions; valid for historical verification only.`,
    };
  }
  if (entry.status === 'revoked') {
    return {
      ok: false,
      keyId,
      algorithm: entry.algorithm,
      code: 'KEY_REVOKED',
      reason: `Key "${keyId}" was revoked (${entry.revocationReason ?? 'unspecified reason'}).`,
    };
  }

  const vault = privateVaultRegistry.get(ring);
  const privateRecord = vault?.get(keyId);
  if (!privateRecord) {
    return {
      ok: false,
      keyId,
      algorithm: entry.algorithm,
      code: 'PRIVATE_KEY_UNAVAILABLE',
      reason: `Private key custody is unavailable for active key "${keyId}".`,
    };
  }

  const pkcs8Bytes = decodeBase64Strict(privateRecord.pkcs8Base64);
  if (!pkcs8Bytes || pkcs8Bytes.byteLength === 0) {
    return {
      ok: false,
      keyId,
      algorithm: entry.algorithm,
      code: 'PRIVATE_KEY_UNAVAILABLE',
      reason: `Stored PKCS#8 private key material for "${keyId}" is malformed.`,
    };
  }

  try {
    const subtle = getSubtleCrypto();
    const privateKey = await subtle.importKey(
      'pkcs8',
      pkcs8Bytes,
      getKeyImportAlgorithmParams(privateRecord.algorithm),
      false,
      ['sign'],
    );
    const sigBuffer = await subtle.sign(
      getSignVerifyAlgorithmParams(privateRecord.algorithm),
      privateKey,
      utf8ToBytes(payloadUtf8),
    );
    return {
      ok: true,
      keyId,
      algorithm: privateRecord.algorithm,
      signatureBase64: encodeBase64(new Uint8Array(sigBuffer)),
    };
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      keyId,
      algorithm: entry.algorithm,
      code: 'SIGNING_FAILED',
      reason: `Signing failed for key "${keyId}": ${detail}`,
    };
  }
}

export async function verifyWithPublicBundle(
  bundle: PublicKeyBundle,
  keyId: string,
  payloadUtf8: string,
  signatureBase64: string,
): Promise<VerifySignatureResult> {
  const entry = bundle.keys.find((item) => item.keyId === keyId);
  if (!entry) {
    return {
      ok: false,
      keyId,
      code: 'KEY_NOT_FOUND',
      reason: `Key "${keyId}" is not present in public key bundle for "${bundle.orgId}".`,
    };
  }
  if (entry.status === 'revoked') {
    return {
      ok: false,
      keyId,
      keyStatus: 'revoked',
      code: 'KEY_REVOKED',
      reason: `Key "${keyId}" was revoked (${entry.revocationReason ?? 'unspecified reason'}).`,
    };
  }

  const spkiBytes = decodeBase64Strict(entry.publicKeySpkiBase64);
  if (!spkiBytes || spkiBytes.byteLength === 0) {
    return {
      ok: false,
      keyId,
      keyStatus: entry.status,
      code: 'KEY_ID_MISMATCH',
      reason: 'Public key SPKI encoding is invalid.',
    };
  }

  const sigBytes = decodeBase64Strict(signatureBase64);
  if (!sigBytes || sigBytes.byteLength === 0) {
    return {
      ok: false,
      keyId,
      keyStatus: entry.status,
      code: 'INVALID_SIGNATURE_ENCODING',
      reason: 'Signature must be a valid non-empty base64 string.',
    };
  }

  try {
    const computedKeyId = await computeSpkiKeyId(spkiBytes);
    if (computedKeyId !== entry.keyId) {
      return {
        ok: false,
        keyId,
        keyStatus: entry.status,
        code: 'KEY_ID_MISMATCH',
        reason: 'SPKI SHA-256 digest does not match declared keyId.',
      };
    }

    const subtle = getSubtleCrypto();
    const publicKey = await subtle.importKey(
      'spki',
      spkiBytes,
      getKeyImportAlgorithmParams(entry.algorithm),
      false,
      ['verify'],
    );
    const valid = await subtle.verify(
      getSignVerifyAlgorithmParams(entry.algorithm),
      publicKey,
      sigBytes,
      utf8ToBytes(payloadUtf8),
    );
    if (!valid) {
      return {
        ok: false,
        keyId,
        keyStatus: entry.status,
        code: 'SIGNATURE_INVALID',
        reason: 'Cryptographic signature verification failed.',
      };
    }
    return {
      ok: true,
      keyId,
      keyStatus: entry.status,
      code: 'VERIFIED',
    };
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      keyId,
      keyStatus: entry.status,
      code: 'VERIFICATION_ERROR',
      reason: `Signature verification error: ${detail}`,
    };
  }
}

async function deriveAesGcmKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const baseKey = await subtle.importKey(
    'raw',
    utf8ToBytes(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: AES_KEY_BITS,
    },
    false,
    [usage],
  );
}

export async function encryptEnvelopeTypeD(
  plaintextUtf8: string,
  passphrase: string,
  containerId: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<EncryptedEnvelopeTypeD> {
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new KeyringVaultError(
      'INVALID_PASSPHRASE',
      'Passphrase must be a non-empty string.',
    );
  }
  if (typeof containerId !== 'string' || containerId.trim().length === 0) {
    throw new KeyringVaultError(
      'INVALID_CONTAINER_ID',
      'containerId must be a non-empty string for AAD binding.',
    );
  }
  if (
    !Number.isInteger(iterations) ||
    iterations < MIN_PBKDF2_ITERATIONS ||
    iterations > MAX_PBKDF2_ITERATIONS
  ) {
    throw new KeyringVaultError(
      'INVALID_KDF_ITERATIONS',
      `PBKDF2 iterations must be an integer between ${MIN_PBKDF2_ITERATIONS} and ${MAX_PBKDF2_ITERATIONS}.`,
    );
  }

  const salt = randomBytes(ENVELOPE_TYPE_D_SALT_BYTES);
  const iv = randomBytes(ENVELOPE_TYPE_D_IV_BYTES);
  const aesKey = await deriveAesGcmKey(passphrase, salt, iterations, 'encrypt');
  const additionalData = utf8ToBytes(containerId);
  const plaintextBytes = utf8ToBytes(plaintextUtf8);

  const cipherBuffer = await getSubtleCrypto().encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: ENVELOPE_TYPE_D_TAG_BITS,
    },
    aesKey,
    plaintextBytes,
  );

  return Object.freeze({
    envelopeSchema: ENVELOPE_TYPE_D_SCHEMA_VERSION,
    containerType: 'D',
    containerId,
    cipher: 'AES-256-GCM',
    kdf: Object.freeze({
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      saltBase64: encodeBase64(salt),
      keyLengthBits: 256,
    }),
    ivBase64: encodeBase64(iv),
    tagLengthBits: ENVELOPE_TYPE_D_TAG_BITS,
    aadBinding: 'containerId-utf8',
    ciphertextBase64: encodeBase64(new Uint8Array(cipherBuffer)),
  });
}

export async function decryptEnvelopeTypeD(
  envelope: EncryptedEnvelopeTypeD,
  passphrase: string,
  expectedContainerId: string,
): Promise<DecryptEnvelopeResult> {
  if (
    !isRecord(envelope) ||
    envelope.envelopeSchema !== ENVELOPE_TYPE_D_SCHEMA_VERSION ||
    envelope.containerType !== 'D' ||
    envelope.cipher !== 'AES-256-GCM' ||
    envelope.tagLengthBits !== ENVELOPE_TYPE_D_TAG_BITS ||
    envelope.aadBinding !== 'containerId-utf8' ||
    typeof envelope.containerId !== 'string' ||
    typeof envelope.ivBase64 !== 'string' ||
    typeof envelope.ciphertextBase64 !== 'string'
  ) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_ENVELOPE_SCHEMA',
      reason: 'Envelope does not conform to ecbt.envelope.type-d/1.0.0 schema.',
    };
  }

  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_PASSPHRASE',
      reason: 'Passphrase must be a non-empty string.',
    };
  }

  if (typeof expectedContainerId !== 'string' || expectedContainerId.trim().length === 0) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_CONTAINER_ID',
      reason: 'expectedContainerId must be a non-empty string.',
    };
  }

  if (envelope.containerId !== expectedContainerId) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'CONTAINER_ID_MISMATCH',
      reason: `Envelope containerId "${envelope.containerId}" does not match expected "${expectedContainerId}".`,
    };
  }

  if (
    !isRecord(envelope.kdf) ||
    envelope.kdf.algorithm !== 'PBKDF2' ||
    envelope.kdf.hash !== 'SHA-256' ||
    envelope.kdf.keyLengthBits !== AES_KEY_BITS ||
    typeof envelope.kdf.iterations !== 'number' ||
    !Number.isInteger(envelope.kdf.iterations) ||
    envelope.kdf.iterations < MIN_PBKDF2_ITERATIONS ||
    envelope.kdf.iterations > MAX_PBKDF2_ITERATIONS ||
    typeof envelope.kdf.saltBase64 !== 'string'
  ) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_KDF_PARAMS',
      reason: 'Envelope KDF parameters are invalid or outside permitted PBKDF2-SHA256 bounds.',
    };
  }

  const salt = decodeBase64Strict(envelope.kdf.saltBase64);
  if (!salt || salt.byteLength !== ENVELOPE_TYPE_D_SALT_BYTES) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_KDF_PARAMS',
      reason: `Envelope KDF salt must decode to exactly ${ENVELOPE_TYPE_D_SALT_BYTES} bytes.`,
    };
  }

  const iv = decodeBase64Strict(envelope.ivBase64);
  if (!iv || iv.byteLength !== ENVELOPE_TYPE_D_IV_BYTES) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_IV_LENGTH',
      reason: `Envelope IV must decode to exactly ${ENVELOPE_TYPE_D_IV_BYTES} bytes (96 bits).`,
    };
  }

  const ciphertext = decodeBase64Strict(envelope.ciphertextBase64);
  if (!ciphertext || ciphertext.byteLength < ENVELOPE_TYPE_D_TAG_BYTES) {
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'INVALID_CIPHERTEXT',
      reason: 'Envelope ciphertext is malformed or shorter than the 128-bit GCM authentication tag.',
    };
  }

  try {
    const aesKey = await deriveAesGcmKey(
      passphrase,
      salt,
      envelope.kdf.iterations,
      'decrypt',
    );
    const plainBuffer = await getSubtleCrypto().decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: utf8ToBytes(expectedContainerId),
        tagLength: ENVELOPE_TYPE_D_TAG_BITS,
      },
      aesKey,
      ciphertext,
    );
    const plaintextUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(plainBuffer);
    return {
      ok: true,
      plaintextUtf8,
    };
  } catch (err: unknown) {
    const errorTag = err instanceof Error ? err.name : 'UnknownError';
    return {
      ok: false,
      plaintextUtf8: null,
      code: 'DECRYPTION_AUTH_FAILED',
      reason: `AES-256-GCM authentication failed (${errorTag}): wrong passphrase, tampered ciphertext/IV, or AAD containerId mismatch.`,
    };
  }
}

export async function sealKeyringForPersistence(
  ring: OrganizationKeyring,
  passphrase: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<EncryptedEnvelopeTypeD> {
  const vault = privateVaultRegistry.get(ring);
  const activeIdentities = ring.identities.filter((entry) => entry.status === 'active');

  if (!vault && activeIdentities.length > 0) {
    throw new KeyringVaultError(
      'PRIVATE_KEY_UNAVAILABLE',
      `Keyring "${ring.orgId}" has active identities without live private key vault custody.`,
    );
  }

  const privateKeys: {
    readonly keyId: string;
    readonly algorithm: SigningKeyAlgorithm;
    readonly pkcs8Base64: string;
  }[] = [];

  for (const activeEntry of activeIdentities) {
    const record = vault?.get(activeEntry.keyId);
    if (!record) {
      throw new KeyringVaultError(
        'PRIVATE_KEY_UNAVAILABLE',
        `Missing private key material for active key "${activeEntry.keyId}".`,
      );
    }
    privateKeys.push({
      keyId: activeEntry.keyId,
      algorithm: record.algorithm,
      pkcs8Base64: record.pkcs8Base64,
    });
  }

  privateKeys.sort((a, b) => a.keyId.localeCompare(b.keyId));

  const payload: SealedKeyringPersistencePayload = {
    payloadSchema: SEALED_KEYRING_PAYLOAD_SCHEMA,
    keyring: ring,
    privateKeys,
  };

  return encryptEnvelopeTypeD(
    JSON.stringify(payload),
    passphrase,
    keyringPersistenceContainerId(ring.orgId),
    iterations,
  );
}

function parseIdentityMetadataRecord(raw: unknown): SigningIdentityMetadata | null {
  if (!isRecord(raw)) {
    return null;
  }
  const {
    keyId,
    label,
    role,
    algorithm,
    status,
    publicKeySpkiBase64,
    createdAtIso,
    predecessorKeyId,
    replacedByKeyId,
    rotatedAtIso,
    revokedAtIso,
    revocationReason,
  } = raw;

  if (
    typeof keyId !== 'string' ||
    !SHA256_HEX_PATTERN.test(keyId) ||
    typeof label !== 'string' ||
    label.trim().length === 0 ||
    typeof role !== 'string' ||
    role.trim().length === 0 ||
    !isSigningKeyAlgorithm(algorithm) ||
    !isKeyIdentityStatus(status) ||
    typeof publicKeySpkiBase64 !== 'string' ||
    typeof createdAtIso !== 'string' ||
    !ISO_TIMESTAMP_PATTERN.test(createdAtIso)
  ) {
    return null;
  }

  if (predecessorKeyId !== undefined && typeof predecessorKeyId !== 'string') {
    return null;
  }
  if (replacedByKeyId !== undefined && typeof replacedByKeyId !== 'string') {
    return null;
  }
  if (
    rotatedAtIso !== undefined &&
    (typeof rotatedAtIso !== 'string' || !ISO_TIMESTAMP_PATTERN.test(rotatedAtIso))
  ) {
    return null;
  }
  if (
    revokedAtIso !== undefined &&
    (typeof revokedAtIso !== 'string' || !ISO_TIMESTAMP_PATTERN.test(revokedAtIso))
  ) {
    return null;
  }
  if (revocationReason !== undefined && typeof revocationReason !== 'string') {
    return null;
  }

  return Object.freeze({
    keyId,
    label,
    role: role as SigningIdentityRole,
    algorithm,
    status,
    publicKeySpkiBase64,
    createdAtIso,
    ...(predecessorKeyId !== undefined ? { predecessorKeyId } : {}),
    ...(replacedByKeyId !== undefined ? { replacedByKeyId } : {}),
    ...(rotatedAtIso !== undefined ? { rotatedAtIso } : {}),
    ...(revokedAtIso !== undefined ? { revokedAtIso } : {}),
    ...(revocationReason !== undefined ? { revocationReason } : {}),
  });
}

export async function unsealKeyringFromPersistence(
  envelope: EncryptedEnvelopeTypeD,
  passphrase: string,
  expectedOrgId: string,
): Promise<UnsealKeyringResult> {
  if (typeof expectedOrgId !== 'string' || expectedOrgId.trim().length === 0) {
    return {
      ok: false,
      keyring: null,
      code: 'INVALID_CONTAINER_ID',
      reason: 'expectedOrgId must be a non-empty string.',
    };
  }
  const normalizedOrgId = expectedOrgId.trim();
  const decrypted = await decryptEnvelopeTypeD(
    envelope,
    passphrase,
    keyringPersistenceContainerId(normalizedOrgId),
  );
  if (!decrypted.ok || decrypted.plaintextUtf8 === null) {
    return {
      ok: false,
      keyring: null,
      code: decrypted.code ?? 'DECRYPTION_AUTH_FAILED',
      reason: decrypted.reason ?? 'Failed to decrypt sealed keyring envelope.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decrypted.plaintextUtf8);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      keyring: null,
      code: 'INVALID_SEALED_KEYRING_PAYLOAD',
      reason: `Decrypted keyring JSON is invalid: ${detail}`,
    };
  }

  if (
    !isRecord(parsed) ||
    parsed.payloadSchema !== SEALED_KEYRING_PAYLOAD_SCHEMA ||
    !isRecord(parsed.keyring) ||
    !Array.isArray(parsed.privateKeys)
  ) {
    return {
      ok: false,
      keyring: null,
      code: 'INVALID_SEALED_KEYRING_PAYLOAD',
      reason: 'Decrypted payload does not match sealed keyring schema.',
    };
  }

  const rawRing = parsed.keyring;
  if (
    rawRing.schemaVersion !== KEYRING_SCHEMA_VERSION ||
    rawRing.orgId !== normalizedOrgId ||
    typeof rawRing.createdAtIso !== 'string' ||
    !ISO_TIMESTAMP_PATTERN.test(rawRing.createdAtIso) ||
    typeof rawRing.updatedAtIso !== 'string' ||
    !ISO_TIMESTAMP_PATTERN.test(rawRing.updatedAtIso) ||
    typeof rawRing.revision !== 'number' ||
    !Number.isInteger(rawRing.revision) ||
    rawRing.revision < 0 ||
    !Array.isArray(rawRing.identities)
  ) {
    return {
      ok: false,
      keyring: null,
      code: 'INVALID_SEALED_KEYRING_PAYLOAD',
      reason: 'Decrypted keyring metadata failed structural validation.',
    };
  }

  const identities: SigningIdentityMetadata[] = [];
  const seenKeyIds = new Set<string>();
  for (const rawIdentity of rawRing.identities) {
    const entry = parseIdentityMetadataRecord(rawIdentity);
    if (!entry || seenKeyIds.has(entry.keyId)) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: 'Decrypted keyring contains malformed or duplicate identity metadata.',
      };
    }
    const spkiBytes = decodeBase64Strict(entry.publicKeySpkiBase64);
    if (!spkiBytes || spkiBytes.byteLength === 0) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Identity "${entry.keyId}" has invalid SPKI base64 encoding.`,
      };
    }
    const computedId = await computeSpkiKeyId(spkiBytes);
    if (computedId !== entry.keyId) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Identity "${entry.keyId}" SPKI digest mismatch.`,
      };
    }
    seenKeyIds.add(entry.keyId);
    identities.push(entry);
  }

  const restoredVault = new Map<string, PrivateKeyVaultRecord>();
  const subtle = getSubtleCrypto();
  for (const rawPrivate of parsed.privateKeys) {
    if (
      !isRecord(rawPrivate) ||
      typeof rawPrivate.keyId !== 'string' ||
      !isSigningKeyAlgorithm(rawPrivate.algorithm) ||
      typeof rawPrivate.pkcs8Base64 !== 'string'
    ) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: 'Sealed keyring contains malformed private key entry.',
      };
    }
    const matchingIdentity = identities.find((item) => item.keyId === rawPrivate.keyId);
    if (
      !matchingIdentity ||
      matchingIdentity.status !== 'active' ||
      matchingIdentity.algorithm !== rawPrivate.algorithm
    ) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Private key entry "${rawPrivate.keyId}" does not match an active identity.`,
      };
    }
    const pkcs8Bytes = decodeBase64Strict(rawPrivate.pkcs8Base64);
    if (!pkcs8Bytes || pkcs8Bytes.byteLength === 0) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Private key entry "${rawPrivate.keyId}" has invalid PKCS#8 base64.`,
      };
    }
    try {
      await subtle.importKey(
        'pkcs8',
        pkcs8Bytes,
        getKeyImportAlgorithmParams(rawPrivate.algorithm),
        false,
        ['sign'],
      );
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.name : 'UnknownError';
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Private key entry "${rawPrivate.keyId}" failed WebCrypto import (${detail}).`,
      };
    }
    restoredVault.set(
      rawPrivate.keyId,
      Object.freeze({
        algorithm: rawPrivate.algorithm,
        pkcs8Base64: rawPrivate.pkcs8Base64,
      }),
    );
  }

  for (const identity of identities) {
    if (identity.status === 'active' && !restoredVault.has(identity.keyId)) {
      return {
        ok: false,
        keyring: null,
        code: 'INVALID_SEALED_KEYRING_PAYLOAD',
        reason: `Active identity "${identity.keyId}" is missing its private key material.`,
      };
    }
  }

  const restoredRing = freezeKeyringWithVault(
    {
      schemaVersion: KEYRING_SCHEMA_VERSION,
      orgId: normalizedOrgId,
      createdAtIso: rawRing.createdAtIso,
      updatedAtIso: rawRing.updatedAtIso,
      revision: rawRing.revision,
      identities,
    },
    restoredVault,
  );

  return {
    ok: true,
    keyring: restoredRing,
  };
}
