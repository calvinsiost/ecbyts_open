// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-002).

import { jcsCanonicalize } from './custodyV2.ts';

export const DETACHED_SIGNATURE_DOMAIN = 'ecbt-zero.detached-sig/2.0.0' as const;
export const MIN_SIGNATURE_B64URL_LENGTH = 86 as const;
const NATIVE_RAW_SIGNATURE_BYTES = 64;

export const NATIVE_SIGNATURE_SUITES = ['ecdsa-p256-sha256', 'ed25519'] as const;
export const PQC_SIGNATURE_SUITES = ['mldsa65-ed25519-hybrid', 'slhdsa-sha2-128s'] as const;
export const SIGNATURE_SUITES = [...NATIVE_SIGNATURE_SUITES, ...PQC_SIGNATURE_SUITES] as const;

export type NativeSignatureSuite = (typeof NATIVE_SIGNATURE_SUITES)[number];
export type PqcSignatureSuite = (typeof PQC_SIGNATURE_SUITES)[number];
export type SignatureSuite = (typeof SIGNATURE_SUITES)[number];

export const CUSTODIAN_ROLES = [
  'origin_laboratory',
  'field_sampler',
  'technical_responsible',
  'client_custodian',
  'independent_auditor',
  'system_timestamp_witness',
] as const;

export type CustodianRole = (typeof CUSTODIAN_ROLES)[number];

export interface DigestBundle {
  readonly 'sha-256': string;
  readonly 'sha3-256': string;
}

export interface GeneratedSigningKeyPair {
  readonly suite: NativeSignatureSuite;
  readonly role: CustodianRole;
  readonly keyId: string;
  readonly publicKeySpkiB64Url: string;
  readonly publicKey: CryptoKey;
  readonly privateKey: CryptoKey;
  readonly createdAtIso: string;
}

export interface DetachedSignatureRecord {
  readonly domain: typeof DETACHED_SIGNATURE_DOMAIN;
  readonly suite: SignatureSuite;
  readonly role: CustodianRole;
  readonly keyId: string;
  readonly publicKeySpkiB64Url: string;
  readonly signedAtIso: string;
  readonly credential?: string;
  readonly digests: DigestBundle;
  readonly signatureBytesB64Url: string;
}

export type SignatureRejectionCode =
  | 'truncated_signature_rejected'
  | 'invalid_domain'
  | 'unsupported_suite'
  | 'invalid_role'
  | 'invalid_timestamp'
  | 'invalid_credential'
  | 'malformed_signature_encoding'
  | 'invalid_signature_length'
  | 'malformed_public_key_encoding'
  | 'key_id_mismatch'
  | 'invalid_digest_bundle'
  | 'digest_mismatch'
  | 'pqc_verifier_required'
  | 'pqc_suite_not_supported_by_verifier'
  | 'pqc_verifier_error'
  | 'cryptographic_verification_failed';

export interface SignatureCheckOutcome {
  readonly valid: boolean;
  readonly suite: SignatureSuite | string;
  readonly role: CustodianRole | string;
  readonly keyId: string;
  readonly reason: 'verified' | SignatureRejectionCode;
  readonly detail: string;
  readonly signatureLengthChars: number;
  readonly signatureLengthBytes: number;
  readonly verifiedBy: 'webcrypto-native' | 'external-pqc' | 'none';
}

export interface ExternalPqcVerifyParams {
  readonly suite: PqcSignatureSuite;
  readonly canonicalMessageBytes: Uint8Array;
  readonly signatureBytes: Uint8Array;
  readonly publicKeySpkiBytes: Uint8Array;
  readonly keyId: string;
  readonly record: DetachedSignatureRecord;
}

export interface ExternalPqcVerifier {
  readonly supportedSuites?: readonly PqcSignatureSuite[];
  verify(params: ExternalPqcVerifyParams): Promise<boolean> | boolean;
}

export interface SignatureQuorumPolicy {
  readonly minValid: number;
  readonly requiredRoles: readonly CustodianRole[];
}

export interface SignatureQuorumOutcome {
  readonly quorumMet: boolean;
  readonly validCount: number;
  readonly invalidCount: number;
  readonly distinctValidKeyIds: readonly string[];
  readonly duplicateKeyIds: readonly string[];
  readonly satisfiedRoles: readonly CustodianRole[];
  readonly missingRoles: readonly CustodianRole[];
  readonly minValidRequired: number;
  readonly outcomes: readonly SignatureCheckOutcome[];
  readonly summary: string;
}

const B64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64URL_DECODE_TABLE: Readonly<Record<string, number>> = (() => {
  const table: Record<string, number> = {};
  for (let i = 0; i < B64URL_ALPHABET.length; i += 1) {
    const ch = B64URL_ALPHABET[i];
    if (ch !== undefined) {
      table[ch] = i;
    }
  }
  return table;
})();

const HEX_64_PATTERN = /^[0-9a-f]{64}$/;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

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
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

function constantTimeEqualAscii(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function isNativeSuite(value: string): value is NativeSignatureSuite {
  return value === 'ecdsa-p256-sha256' || value === 'ed25519';
}

function isPqcSuite(value: string): value is PqcSignatureSuite {
  return value === 'mldsa65-ed25519-hybrid' || value === 'slhdsa-sha2-128s';
}

function isSignatureSuite(value: string): value is SignatureSuite {
  return isNativeSuite(value) || isPqcSuite(value);
}

function isCustodianRole(value: string): value is CustodianRole {
  for (const role of CUSTODIAN_ROLES) {
    if (role === value) {
      return true;
    }
  }
  return false;
}

function isCryptoKeyPair(value: CryptoKey | CryptoKeyPair): value is CryptoKeyPair {
  return 'publicKey' in value && 'privateKey' in value;
}

function isValidIsoTimestamp(value: string): boolean {
  if (!ISO_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

/**
 * Encodes raw bytes to strict unpadded RFC 4648 Section 5 Base64URL.
 */
export function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  let i = 0;

  while (i + 3 <= len) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    out +=
      (B64URL_ALPHABET[b0 >> 2] ?? '') +
      (B64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? '') +
      (B64URL_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] ?? '') +
      (B64URL_ALPHABET[b2 & 0x3f] ?? '');
    i += 3;
  }

  const remaining = len - i;
  if (remaining === 1) {
    const b0 = bytes[i] ?? 0;
    out += (B64URL_ALPHABET[b0 >> 2] ?? '') + (B64URL_ALPHABET[(b0 & 0x03) << 4] ?? '');
  } else if (remaining === 2) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    out +=
      (B64URL_ALPHABET[b0 >> 2] ?? '') +
      (B64URL_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] ?? '') +
      (B64URL_ALPHABET[(b1 & 0x0f) << 2] ?? '');
  }

  return out;
}

/**
 * Decodes strict unpadded Base64URL and rejects padding, non-alphabet chars,
 * impossible lengths, or non-canonical trailing bits.
 */
export function decodeBase64UrlStrict(encoded: string): Uint8Array<ArrayBuffer> | null {
  const len = encoded.length;
  if (len === 0) {
    return new Uint8Array(new ArrayBuffer(0));
  }
  const rem = len % 4;
  if (rem === 1) {
    return null;
  }

  const fullGroups = Math.floor(len / 4);
  const extraBytes = rem === 0 ? 0 : rem - 1;
  const out = new Uint8Array(new ArrayBuffer(fullGroups * 3 + extraBytes));

  let inPos = 0;
  let outPos = 0;

  for (let g = 0; g < fullGroups; g += 1) {
    const c0 = B64URL_DECODE_TABLE[encoded[inPos] ?? ''];
    const c1 = B64URL_DECODE_TABLE[encoded[inPos + 1] ?? ''];
    const c2 = B64URL_DECODE_TABLE[encoded[inPos + 2] ?? ''];
    const c3 = B64URL_DECODE_TABLE[encoded[inPos + 3] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
    out[outPos + 2] = ((c2 & 0x03) << 6) | c3;
    inPos += 4;
    outPos += 3;
  }

  if (rem === 2) {
    const c0 = B64URL_DECODE_TABLE[encoded[inPos] ?? ''];
    const c1 = B64URL_DECODE_TABLE[encoded[inPos + 1] ?? ''];
    if (c0 === undefined || c1 === undefined || (c1 & 0x0f) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
  } else if (rem === 3) {
    const c0 = B64URL_DECODE_TABLE[encoded[inPos] ?? ''];
    const c1 = B64URL_DECODE_TABLE[encoded[inPos + 1] ?? ''];
    const c2 = B64URL_DECODE_TABLE[encoded[inPos + 2] ?? ''];
    if (c0 === undefined || c1 === undefined || c2 === undefined || (c2 & 0x03) !== 0) {
      return null;
    }
    out[outPos] = (c0 << 2) | (c1 >> 4);
    out[outPos + 1] = ((c1 & 0x0f) << 4) | (c2 >> 2);
  }

  return out;
}

/**
 * Computes the deterministic 64-character lowercase hex SHA-256 key identifier
 * over raw SPKI public key bytes.
 */
export async function computePublicKeyId(spkiBytes: Uint8Array): Promise<string> {
  const subtle = getSubtleCrypto();
  const digestBuffer = await subtle.digest('SHA-256', toExactArrayBuffer(spkiBytes));
  return bytesToHex(new Uint8Array(digestBuffer));
}

interface NormalizedDigestMap extends DigestBundle {
  readonly [algorithm: string]: string;
}

function normalizeAndValidateDigests(digests: DigestBundle): NormalizedDigestMap | null {
  if (typeof digests !== 'object' || digests === null) {
    return null;
  }
  const sha256 = digests['sha-256'];
  const sha3_256 = digests['sha3-256'];
  if (
    typeof sha256 !== 'string' ||
    typeof sha3_256 !== 'string' ||
    !HEX_64_PATTERN.test(sha256) ||
    !HEX_64_PATTERN.test(sha3_256)
  ) {
    return null;
  }

  const rawRecord = digests as unknown as Readonly<Record<string, unknown>>;
  const sortedKeys = Object.keys(rawRecord).sort();
  const normalized: Record<string, string> = {};

  for (const key of sortedKeys) {
    const val = rawRecord[key];
    if (typeof val !== 'string' || !HEX_64_PATTERN.test(val)) {
      return null;
    }
    normalized[key] = val;
  }

  return {
    ...normalized,
    'sha-256': sha256,
    'sha3-256': sha3_256,
  };
}

function digestsEqualConstantTime(
  left: Readonly<Record<string, string>>,
  right: Readonly<Record<string, string>>,
): boolean {
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }

  let allMatch = true;
  for (let i = 0; i < leftKeys.length; i += 1) {
    const lk = leftKeys[i];
    const rk = rightKeys[i];
    if (lk === undefined || rk === undefined || lk !== rk) {
      return false;
    }
    const lv = left[lk] ?? '';
    const rv = right[rk] ?? '';
    if (!constantTimeEqualAscii(lv, rv)) {
      allMatch = false;
    }
  }
  return allMatch;
}

/**
 * Deterministically builds the RFC 8785 JCS canonical message signed for a detached
 * signature record, binding domain separation, ordered digests (`sha-256`, `sha3-256`),
 * suite, role, keyId, timestamp, and optional credential.
 */
export function buildCanonicalSigningMessage(params: {
  readonly suite: SignatureSuite;
  readonly role: CustodianRole;
  readonly keyId: string;
  readonly signedAtIso: string;
  readonly digests: DigestBundle;
  readonly credential?: string;
}): string {
  const normalizedDigests = normalizeAndValidateDigests(params.digests);
  if (!normalizedDigests) {
    throw new Error('Invalid digest bundle: expected 64-char lowercase hex sha-256 and sha3-256.');
  }

  const payload: Record<string, unknown> = {
    domain: DETACHED_SIGNATURE_DOMAIN,
    suite: params.suite,
    role: params.role,
    keyId: params.keyId,
    signedAtIso: params.signedAtIso,
    digests: normalizedDigests,
  };

  if (params.credential !== undefined) {
    payload['credential'] = params.credential;
  }

  return jcsCanonicalize(payload);
}

function webCryptoKeyAlgorithm(suite: NativeSignatureSuite): EcKeyGenParams | Algorithm {
  if (suite === 'ecdsa-p256-sha256') {
    return { name: 'ECDSA', namedCurve: 'P-256' };
  }
  return { name: 'Ed25519' };
}

function webCryptoSignAlgorithm(suite: NativeSignatureSuite): EcdsaParams | Algorithm {
  if (suite === 'ecdsa-p256-sha256') {
    return { name: 'ECDSA', hash: 'SHA-256' };
  }
  return { name: 'Ed25519' };
}

/**
 * Generates an active WebCrypto signing key pair (`ecdsa-p256-sha256` or `ed25519`)
 * with non-extractable private key and SHA-256 SPKI-derived `keyId`.
 */
export async function generateSigningKeyPair(
  suite: NativeSignatureSuite,
  role: CustodianRole,
): Promise<GeneratedSigningKeyPair> {
  if (!isNativeSuite(suite)) {
    throw new Error(`Unsupported native signing suite: ${String(suite)}`);
  }
  if (!isCustodianRole(role)) {
    throw new Error(`Invalid custodian role: ${String(role)}`);
  }

  const subtle = getSubtleCrypto();
  const generated = await subtle.generateKey(webCryptoKeyAlgorithm(suite), false, [
    'sign',
    'verify',
  ]);
  if (!isCryptoKeyPair(generated)) {
    throw new Error(`WebCrypto generateKey did not return an asymmetric key pair for ${suite}.`);
  }

  const spkiBuffer = await subtle.exportKey('spki', generated.publicKey);
  const spkiBytes = new Uint8Array(spkiBuffer);
  const keyId = await computePublicKeyId(spkiBytes);
  const publicKeySpkiB64Url = encodeBase64Url(spkiBytes);

  return {
    suite,
    role,
    keyId,
    publicKeySpkiB64Url,
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Produces a full, non-truncated detached signature record bound to the canonical
 * `.ecbt` v2 multi-digest payload (`sha-256` + `sha3-256`).
 */
export async function signDigestBundle(
  keyPair: GeneratedSigningKeyPair,
  digests: DigestBundle,
  signedAtIso?: string,
  credential?: string,
): Promise<DetachedSignatureRecord> {
  if (!isNativeSuite(keyPair.suite)) {
    throw new Error(`Cannot sign natively with non-native suite: ${String(keyPair.suite)}`);
  }
  if (!isCustodianRole(keyPair.role)) {
    throw new Error(`Invalid custodian role on key pair: ${String(keyPair.role)}`);
  }

  const normalizedDigests = normalizeAndValidateDigests(digests);
  if (!normalizedDigests) {
    throw new Error('Digest bundle must contain valid 64-char lowercase hex sha-256 and sha3-256.');
  }

  const timestamp = signedAtIso ?? new Date().toISOString();
  if (!isValidIsoTimestamp(timestamp)) {
    throw new Error(`Invalid ISO-8601 signing timestamp: ${timestamp}`);
  }

  const spkiBytes = decodeBase64UrlStrict(keyPair.publicKeySpkiB64Url);
  if (!spkiBytes || spkiBytes.byteLength === 0) {
    throw new Error('Invalid SPKI Base64URL encoding on signing key pair.');
  }
  const derivedKeyId = await computePublicKeyId(spkiBytes);
  if (!constantTimeEqualAscii(derivedKeyId, keyPair.keyId)) {
    throw new Error('Signing key pair keyId does not match SHA-256 of SPKI public key.');
  }

  const trimmedCredential =
    credential !== undefined && credential.trim().length > 0 ? credential.trim() : undefined;

  const canonicalMessage = buildCanonicalSigningMessage({
    suite: keyPair.suite,
    role: keyPair.role,
    keyId: keyPair.keyId,
    signedAtIso: timestamp,
    digests,
    ...(trimmedCredential !== undefined ? { credential: trimmedCredential } : {}),
  });

  const payloadBytes = new TextEncoder().encode(canonicalMessage);
  const subtle = getSubtleCrypto();
  const sigBuffer = await subtle.sign(
    webCryptoSignAlgorithm(keyPair.suite),
    keyPair.privateKey,
    toExactArrayBuffer(payloadBytes),
  );
  const sigBytes = new Uint8Array(sigBuffer);
  if (sigBytes.byteLength !== NATIVE_RAW_SIGNATURE_BYTES) {
    throw new Error(
      `Unexpected native signature byte length (${sigBytes.byteLength}); expected ${NATIVE_RAW_SIGNATURE_BYTES}.`,
    );
  }

  const signatureBytesB64Url = encodeBase64Url(sigBytes);
  if (signatureBytesB64Url.length < MIN_SIGNATURE_B64URL_LENGTH) {
    throw new Error(
      `Refusing to emit truncated signature (${signatureBytesB64Url.length} < ${MIN_SIGNATURE_B64URL_LENGTH} chars).`,
    );
  }

  return {
    domain: DETACHED_SIGNATURE_DOMAIN,
    suite: keyPair.suite,
    role: keyPair.role,
    keyId: keyPair.keyId,
    publicKeySpkiB64Url: keyPair.publicKeySpkiB64Url,
    signedAtIso: timestamp,
    ...(trimmedCredential !== undefined ? { credential: trimmedCredential } : {}),
    digests: normalizedDigests,
    signatureBytesB64Url,
  };
}

function rejectedOutcome(
  record: DetachedSignatureRecord,
  reason: SignatureRejectionCode,
  detail: string,
  signatureLengthBytes = 0,
): SignatureCheckOutcome {
  const sigLenChars =
    typeof record.signatureBytesB64Url === 'string' ? record.signatureBytesB64Url.length : 0;
  return {
    valid: false,
    suite: typeof record.suite === 'string' ? record.suite : 'unknown',
    role: typeof record.role === 'string' ? record.role : 'unknown',
    keyId: typeof record.keyId === 'string' ? record.keyId : '',
    reason,
    detail,
    signatureLengthChars: sigLenChars,
    signatureLengthBytes,
    verifiedBy: 'none',
  };
}

/**
 * Fail-closed verification of a detached signature record against expected `.ecbt` v2 digests.
 * Rejects any signature shorter than 86 Base64URL chars (`truncated_signature_rejected`),
 * enforces SPKI SHA-256 `keyId` binding and digest integrity, and dispatches PQC suites
 * exclusively to an explicit pluggable `ExternalPqcVerifier`.
 */
export async function verifyDetachedSignature(
  record: DetachedSignatureRecord,
  expectedDigests: DigestBundle,
  externalPqcVerifier?: ExternalPqcVerifier,
): Promise<SignatureCheckOutcome> {
  if (
    typeof record.signatureBytesB64Url !== 'string' ||
    record.signatureBytesB64Url.length < MIN_SIGNATURE_B64URL_LENGTH
  ) {
    const actualLen =
      typeof record.signatureBytesB64Url === 'string' ? record.signatureBytesB64Url.length : 0;
    return rejectedOutcome(
      record,
      'truncated_signature_rejected',
      `Signature Base64URL length ${actualLen} is below mandatory minimum of ${MIN_SIGNATURE_B64URL_LENGTH} chars.`,
    );
  }

  if (record.domain !== DETACHED_SIGNATURE_DOMAIN) {
    return rejectedOutcome(
      record,
      'invalid_domain',
      `Unexpected signature domain: ${String(record.domain)}.`,
    );
  }

  if (typeof record.suite !== 'string' || !isSignatureSuite(record.suite)) {
    return rejectedOutcome(
      record,
      'unsupported_suite',
      `Unsupported signature suite: ${String(record.suite)}.`,
    );
  }

  if (typeof record.role !== 'string' || !isCustodianRole(record.role)) {
    return rejectedOutcome(record, 'invalid_role', `Invalid custodian role: ${String(record.role)}.`);
  }

  if (typeof record.signedAtIso !== 'string' || !isValidIsoTimestamp(record.signedAtIso)) {
    return rejectedOutcome(
      record,
      'invalid_timestamp',
      `Invalid ISO-8601 signedAtIso value: ${String(record.signedAtIso)}.`,
    );
  }

  if (
    record.credential !== undefined &&
    (typeof record.credential !== 'string' || record.credential.trim().length === 0)
  ) {
    return rejectedOutcome(
      record,
      'invalid_credential',
      'Optional credential field must be a non-empty string when present.',
    );
  }

  const signatureBytes = decodeBase64UrlStrict(record.signatureBytesB64Url);
  if (!signatureBytes || signatureBytes.byteLength === 0) {
    return rejectedOutcome(
      record,
      'malformed_signature_encoding',
      'signatureBytesB64Url is not valid canonical unpadded Base64URL.',
    );
  }

  if (typeof record.publicKeySpkiB64Url !== 'string' || record.publicKeySpkiB64Url.length === 0) {
    return rejectedOutcome(
      record,
      'malformed_public_key_encoding',
      'publicKeySpkiB64Url is missing or empty.',
      signatureBytes.byteLength,
    );
  }
  const publicKeySpkiBytes = decodeBase64UrlStrict(record.publicKeySpkiB64Url);
  if (!publicKeySpkiBytes || publicKeySpkiBytes.byteLength === 0) {
    return rejectedOutcome(
      record,
      'malformed_public_key_encoding',
      'publicKeySpkiB64Url is not valid canonical unpadded Base64URL.',
      signatureBytes.byteLength,
    );
  }

  if (typeof record.keyId !== 'string' || !HEX_64_PATTERN.test(record.keyId)) {
    return rejectedOutcome(
      record,
      'key_id_mismatch',
      'keyId must be a 64-character lowercase hexadecimal SHA-256 digest.',
      signatureBytes.byteLength,
    );
  }

  let derivedKeyId: string;
  try {
    derivedKeyId = await computePublicKeyId(publicKeySpkiBytes);
  } catch (err) {
    return rejectedOutcome(
      record,
      'cryptographic_verification_failed',
      `Failed to compute SHA-256 keyId over SPKI bytes: ${errorMessage(err)}`,
      signatureBytes.byteLength,
    );
  }

  if (!constantTimeEqualAscii(derivedKeyId, record.keyId)) {
    return rejectedOutcome(
      record,
      'key_id_mismatch',
      'Declared keyId does not match SHA-256 digest of publicKeySpkiB64Url bytes.',
      signatureBytes.byteLength,
    );
  }

  const normalizedRecordDigests = normalizeAndValidateDigests(record.digests);
  const normalizedExpectedDigests = normalizeAndValidateDigests(expectedDigests);
  if (!normalizedRecordDigests || !normalizedExpectedDigests) {
    return rejectedOutcome(
      record,
      'invalid_digest_bundle',
      'Both record.digests and expectedDigests must provide valid 64-char hex sha-256 and sha3-256.',
      signatureBytes.byteLength,
    );
  }

  if (!digestsEqualConstantTime(normalizedRecordDigests, normalizedExpectedDigests)) {
    return rejectedOutcome(
      record,
      'digest_mismatch',
      'Signed digest bundle does not match expected envelope digests.',
      signatureBytes.byteLength,
    );
  }

  const canonicalMessage = buildCanonicalSigningMessage({
    suite: record.suite,
    role: record.role,
    keyId: record.keyId,
    signedAtIso: record.signedAtIso,
    digests: expectedDigests,
    ...(record.credential !== undefined ? { credential: record.credential } : {}),
  });
  const canonicalMessageBytes = new TextEncoder().encode(canonicalMessage);

  if (isPqcSuite(record.suite)) {
    if (!externalPqcVerifier) {
      return rejectedOutcome(
        record,
        'pqc_verifier_required',
        `Post-quantum suite ${record.suite} requires an ExternalPqcVerifier plug-in.`,
        signatureBytes.byteLength,
      );
    }
    if (
      externalPqcVerifier.supportedSuites !== undefined &&
      !externalPqcVerifier.supportedSuites.includes(record.suite)
    ) {
      return rejectedOutcome(
        record,
        'pqc_suite_not_supported_by_verifier',
        `Provided ExternalPqcVerifier does not support suite ${record.suite}.`,
        signatureBytes.byteLength,
      );
    }

    let verified = false;
    try {
      verified = await externalPqcVerifier.verify({
        suite: record.suite,
        canonicalMessageBytes,
        signatureBytes,
        publicKeySpkiBytes,
        keyId: record.keyId,
        record,
      });
    } catch (err) {
      return rejectedOutcome(
        record,
        'pqc_verifier_error',
        `ExternalPqcVerifier threw an error: ${errorMessage(err)}`,
        signatureBytes.byteLength,
      );
    }

    if (verified !== true) {
      return rejectedOutcome(
        record,
        'cryptographic_verification_failed',
        `ExternalPqcVerifier rejected signature for suite ${record.suite}.`,
        signatureBytes.byteLength,
      );
    }

    return {
      valid: true,
      suite: record.suite,
      role: record.role,
      keyId: record.keyId,
      reason: 'verified',
      detail: `Verified via ExternalPqcVerifier (${record.suite}).`,
      signatureLengthChars: record.signatureBytesB64Url.length,
      signatureLengthBytes: signatureBytes.byteLength,
      verifiedBy: 'external-pqc',
    };
  }

  if (signatureBytes.byteLength !== NATIVE_RAW_SIGNATURE_BYTES) {
    return rejectedOutcome(
      record,
      'invalid_signature_length',
      `Native suite ${record.suite} requires exact ${NATIVE_RAW_SIGNATURE_BYTES}-byte signature; received ${signatureBytes.byteLength} bytes.`,
      signatureBytes.byteLength,
    );
  }

  try {
    const subtle = getSubtleCrypto();
    const publicKey = await subtle.importKey(
      'spki',
      toExactArrayBuffer(publicKeySpkiBytes),
      webCryptoKeyAlgorithm(record.suite),
      true,
      ['verify'],
    );
    const verified = await subtle.verify(
      webCryptoSignAlgorithm(record.suite),
      publicKey,
      toExactArrayBuffer(signatureBytes),
      toExactArrayBuffer(canonicalMessageBytes),
    );

    if (!verified) {
      return rejectedOutcome(
        record,
        'cryptographic_verification_failed',
        `WebCrypto ${record.suite} signature verification returned false.`,
        signatureBytes.byteLength,
      );
    }

    return {
      valid: true,
      suite: record.suite,
      role: record.role,
      keyId: record.keyId,
      reason: 'verified',
      detail: `Verified via native WebCrypto (${record.suite}).`,
      signatureLengthChars: record.signatureBytesB64Url.length,
      signatureLengthBytes: signatureBytes.byteLength,
      verifiedBy: 'webcrypto-native',
    };
  } catch (err) {
    return rejectedOutcome(
      record,
      'cryptographic_verification_failed',
      `WebCrypto verification error (${record.suite}): ${errorMessage(err)}`,
      signatureBytes.byteLength,
    );
  }
}

/**
 * Evaluates a multi-party custody signature quorum against a policy requiring at least
 * `minValid` distinct verified signers (`keyId`) and full coverage of `requiredRoles`.
 */
export async function evaluateSignatureQuorum(
  records: readonly DetachedSignatureRecord[],
  expectedDigests: DigestBundle,
  policy: SignatureQuorumPolicy,
  externalPqcVerifier?: ExternalPqcVerifier,
): Promise<SignatureQuorumOutcome> {
  const outcomes: SignatureCheckOutcome[] = [];
  for (const record of records) {
    const outcome = await verifyDetachedSignature(record, expectedDigests, externalPqcVerifier);
    outcomes.push(outcome);
  }

  const validKeyIds = new Set<string>();
  const duplicateKeyIdsSet = new Set<string>();
  const satisfiedRoleSet = new Set<CustodianRole>();
  let invalidCount = 0;

  for (const outcome of outcomes) {
    if (!outcome.valid) {
      invalidCount += 1;
      continue;
    }
    if (validKeyIds.has(outcome.keyId)) {
      duplicateKeyIdsSet.add(outcome.keyId);
      continue;
    }
    validKeyIds.add(outcome.keyId);
    if (isCustodianRole(outcome.role)) {
      satisfiedRoleSet.add(outcome.role);
    }
  }

  const uniqueRequiredRoles: CustodianRole[] = [];
  let hasInvalidRequiredRole = false;
  for (const reqRole of policy.requiredRoles) {
    if (!isCustodianRole(reqRole)) {
      hasInvalidRequiredRole = true;
      continue;
    }
    if (!uniqueRequiredRoles.includes(reqRole)) {
      uniqueRequiredRoles.push(reqRole);
    }
  }

  const policyValid =
    Number.isInteger(policy.minValid) && policy.minValid >= 1 && !hasInvalidRequiredRole;
  const effectiveMinValid = policyValid ? Math.max(policy.minValid, uniqueRequiredRoles.length) : 1;

  const missingRoles = uniqueRequiredRoles.filter((role) => !satisfiedRoleSet.has(role));
  const distinctValidKeyIds = Array.from(validKeyIds);
  const duplicateKeyIds = Array.from(duplicateKeyIdsSet);
  const satisfiedRoles = Array.from(satisfiedRoleSet);
  const validCount = distinctValidKeyIds.length;

  const quorumMet =
    policyValid && validCount >= effectiveMinValid && missingRoles.length === 0;

  let summary: string;
  if (!policyValid) {
    summary = hasInvalidRequiredRole
      ? 'Quorum policy rejected fail-closed: requiredRoles contains an unsupported custodian role.'
      : `Quorum policy rejected fail-closed: minValid (${String(policy.minValid)}) must be an integer >= 1.`;
  } else if (quorumMet) {
    summary = `Quorum met with ${validCount}/${effectiveMinValid} distinct verified signers covering all required roles.`;
  } else {
    const reasons: string[] = [];
    if (validCount < effectiveMinValid) {
      reasons.push(`distinct valid signers ${validCount}/${effectiveMinValid}`);
    }
    if (missingRoles.length > 0) {
      reasons.push(`missing required roles: ${missingRoles.join(', ')}`);
    }
    summary = `Quorum not met (${reasons.join('; ')}).`;
  }

  return {
    quorumMet,
    validCount,
    invalidCount,
    distinctValidKeyIds,
    duplicateKeyIds,
    satisfiedRoles,
    missingRoles,
    minValidRequired: effectiveMinValid,
    outcomes,
    summary,
  };
}
