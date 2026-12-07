// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-092).

/**
 * Pure, deterministic WebCrypto + UTF-8 + RFC 8785 JCS canonicalization primitives
 * shared across ecbyts-zero domain engines.
 *
 * Strictly zero Node-only imports (`node:*` forbidden) so every module runs
 * identically in Vite browser bundles and Node.js 22+ runtimes.
 */

export const GENESIS_SHA256_HEX =
  '0000000000000000000000000000000000000000000000000000000000000000' as const;

export const SHA256_HEX_64_REGEX = /^[0-9a-f]{64}$/;
export const SHA256_HEX_64_CASE_INSENSITIVE_REGEX = /^[0-9a-fA-F]{64}$/;

export type CryptoCanonicalErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_HEX_STRING'
  | 'INVALID_BASE64URL_STRING'
  | 'NON_FINITE_NUMBER'
  | 'CIRCULAR_REFERENCE'
  | 'UNSUPPORTED_VALUE';

export class CryptoCanonicalError extends Error {
  readonly code: CryptoCanonicalErrorCode;

  constructor(code: CryptoCanonicalErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'CryptoCanonicalError';
    this.code = code;
  }
}

export interface Sha256HexValidationOptions {
  readonly caseInsensitive?: boolean;
}

export interface CanonicalJsonOptions {
  readonly nonFinite?: 'null' | 'throw';
  readonly bigInt?: 'null' | 'decimal' | 'decimalN' | 'throw';
  readonly unsupported?: 'null' | 'throw';
  readonly detectCycles?: boolean;
}

export type HashChainBreakReason =
  | 'GENESIS_PREV_MISMATCH'
  | 'BROKEN_CHAIN_LINK'
  | 'TAMPERED_ENTRY_HASH';

export interface VerifyHashChainHooks<T> {
  readonly getPrevHash: (item: T) => string | null;
  readonly getHash: (item: T) => string;
  readonly computeExpectedHash: (item: T, index: number) => Promise<string>;
  readonly genesisPrevHash?: string | null;
}

export interface HashChainVerificationResult {
  readonly intact: boolean;
  readonly brokenIndex: number | null;
  readonly reason?: HashChainBreakReason;
}

const SHARED_TEXT_ENCODER = new TextEncoder();

const HEX_BYTE_TABLE: readonly string[] = Object.freeze(
  Array.from({ length: 256 }, (_, value) => value.toString(16).padStart(2, '0')),
);

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BASE64URL_DECODE_TABLE: Int8Array = (() => {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < BASE64URL_ALPHABET.length; i += 1) {
    table[BASE64URL_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

const BASE64URL_PADDED_REGEX = /^[A-Za-z0-9_-]+={1,2}$/;

function compareUtf16CodeUnits(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function hexCharCodeToNibble(codeUnit: number): number {
  if (codeUnit >= 48 && codeUnit <= 57) {
    return codeUnit - 48;
  }
  if (codeUnit >= 97 && codeUnit <= 102) {
    return codeUnit - 87;
  }
  if (codeUnit >= 65 && codeUnit <= 70) {
    return codeUnit - 55;
  }
  return -1;
}

function requireSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new CryptoCanonicalError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Web Crypto API (globalThis.crypto.subtle) is unavailable in this runtime.',
    );
  }
  return subtle;
}

export function utf8ToBytes(text: string): Uint8Array {
  return SHARED_TEXT_ENCODER.encode(text);
}

export function toOwnedArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

export function isSha256Hex64(
  value: unknown,
  options?: Sha256HexValidationOptions,
): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  return options?.caseInsensitive === true
    ? SHA256_HEX_64_CASE_INSENSITIVE_REGEX.test(value)
    : SHA256_HEX_64_REGEX.test(value);
}

export function bytesToHexLower(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      out += HEX_BYTE_TABLE[byte] ?? '00';
    }
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  if (typeof hex !== 'string') {
    throw new CryptoCanonicalError('INVALID_HEX_STRING', 'Hex input must be a string.');
  }
  if (hex.length === 0) {
    return new Uint8Array(0);
  }
  if (hex.length % 2 !== 0) {
    throw new CryptoCanonicalError(
      'INVALID_HEX_STRING',
      `Hex input length must be even; received ${hex.length}.`,
    );
  }
  const byteLength = hex.length / 2;
  const out = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i += 1) {
    const hi = hexCharCodeToNibble(hex.charCodeAt(i * 2));
    const lo = hexCharCodeToNibble(hex.charCodeAt(i * 2 + 1));
    if (hi < 0 || lo < 0) {
      throw new CryptoCanonicalError(
        'INVALID_HEX_STRING',
        `Invalid hexadecimal character at byte offset ${i}.`,
      );
    }
    out[i] = (hi << 4) | lo;
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return '';
  }
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const remaining = bytes.length - i;
    const b0 = bytes[i] ?? 0;
    if (remaining >= 3) {
      const b1 = bytes[i + 1] ?? 0;
      const b2 = bytes[i + 2] ?? 0;
      const triple = (b0 << 16) | (b1 << 8) | b2;
      chunks.push(
        BASE64URL_ALPHABET[(triple >>> 18) & 0x3f] ?? '',
        BASE64URL_ALPHABET[(triple >>> 12) & 0x3f] ?? '',
        BASE64URL_ALPHABET[(triple >>> 6) & 0x3f] ?? '',
        BASE64URL_ALPHABET[triple & 0x3f] ?? '',
      );
    } else if (remaining === 2) {
      const b1 = bytes[i + 1] ?? 0;
      const pair = (b0 << 16) | (b1 << 8);
      chunks.push(
        BASE64URL_ALPHABET[(pair >>> 18) & 0x3f] ?? '',
        BASE64URL_ALPHABET[(pair >>> 12) & 0x3f] ?? '',
        BASE64URL_ALPHABET[(pair >>> 6) & 0x3f] ?? '',
      );
    } else {
      const single = b0 << 16;
      chunks.push(
        BASE64URL_ALPHABET[(single >>> 18) & 0x3f] ?? '',
        BASE64URL_ALPHABET[(single >>> 12) & 0x3f] ?? '',
      );
    }
  }
  return chunks.join('');
}

export function base64UrlToBytes(b64u: string): Uint8Array {
  if (typeof b64u !== 'string') {
    throw new CryptoCanonicalError(
      'INVALID_BASE64URL_STRING',
      'Base64URL input must be a string.',
    );
  }
  if (b64u.length === 0) {
    return new Uint8Array(0);
  }

  let clean = b64u;
  if (b64u.includes('=')) {
    if (b64u.length % 4 !== 0 || !BASE64URL_PADDED_REGEX.test(b64u)) {
      throw new CryptoCanonicalError(
        'INVALID_BASE64URL_STRING',
        'Base64URL padding is malformed.',
      );
    }
    clean = b64u.replace(/=+$/, '');
  }

  const remainder = clean.length % 4;
  if (remainder === 1) {
    throw new CryptoCanonicalError(
      'INVALID_BASE64URL_STRING',
      `Invalid Base64URL length (${clean.length}); length mod 4 cannot be 1.`,
    );
  }

  const decodeChar = (index: number): number => {
    const code = clean.charCodeAt(index);
    const val = code < 128 ? (BASE64URL_DECODE_TABLE[code] ?? -1) : -1;
    if (val < 0) {
      throw new CryptoCanonicalError(
        'INVALID_BASE64URL_STRING',
        `Invalid Base64URL character at index ${index}.`,
      );
    }
    return val;
  };

  const fullGroups = Math.floor(clean.length / 4);
  const outLength = fullGroups * 3 + (remainder === 2 ? 1 : remainder === 3 ? 2 : 0);
  const out = new Uint8Array(outLength);
  let writePos = 0;

  for (let i = 0; i < fullGroups * 4; i += 4) {
    const c0 = decodeChar(i);
    const c1 = decodeChar(i + 1);
    const c2 = decodeChar(i + 2);
    const c3 = decodeChar(i + 3);
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    out[writePos] = (triple >>> 16) & 0xff;
    out[writePos + 1] = (triple >>> 8) & 0xff;
    out[writePos + 2] = triple & 0xff;
    writePos += 3;
  }

  const tailOffset = fullGroups * 4;
  if (remainder === 2) {
    const c0 = decodeChar(tailOffset);
    const c1 = decodeChar(tailOffset + 1);
    if ((c1 & 0x0f) !== 0) {
      throw new CryptoCanonicalError(
        'INVALID_BASE64URL_STRING',
        'Non-zero trailing bits in 2-character Base64URL block.',
      );
    }
    out[writePos] = (c0 << 2) | (c1 >>> 4);
  } else if (remainder === 3) {
    const c0 = decodeChar(tailOffset);
    const c1 = decodeChar(tailOffset + 1);
    const c2 = decodeChar(tailOffset + 2);
    if ((c2 & 0x03) !== 0) {
      throw new CryptoCanonicalError(
        'INVALID_BASE64URL_STRING',
        'Non-zero trailing bits in 3-character Base64URL block.',
      );
    }
    out[writePos] = (c0 << 2) | (c1 >>> 4);
    out[writePos + 1] = ((c1 & 0x0f) << 4) | (c2 >>> 2);
  }

  return out;
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const maxLength = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLength; i += 1) {
    const leftByte = a[i] ?? 0;
    const rightByte = b[i] ?? 0;
    diff |= leftByte ^ rightByte;
  }
  return diff === 0;
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const maxLength = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLength; i += 1) {
    const leftCode = i < a.length ? a.charCodeAt(i) : 0;
    const rightCode = i < b.length ? b.charCodeAt(i) : 0;
    diff |= leftCode ^ rightCode;
  }
  return diff === 0;
}

interface ResolvedCanonicalOptions {
  readonly nonFinite: 'null' | 'throw';
  readonly bigInt: 'null' | 'decimal' | 'decimalN' | 'throw';
  readonly unsupported: 'null' | 'throw';
  readonly detectCycles: boolean;
}

function serializeCanonicalJsonNode(
  value: unknown,
  opts: ResolvedCanonicalOptions,
  ancestors: WeakSet<object> | null,
): string {
  if (value === null) {
    return 'null';
  }
  if (value === undefined) {
    if (opts.unsupported === 'throw') {
      throw new CryptoCanonicalError(
        'UNSUPPORTED_VALUE',
        'Unsupported value type "undefined" in canonical JSON payload.',
      );
    }
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      if (opts.nonFinite === 'throw') {
        throw new CryptoCanonicalError(
          'NON_FINITE_NUMBER',
          `Non-finite number "${String(value)}" cannot be serialized to canonical JSON.`,
        );
      }
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'bigint') {
    if (opts.bigInt === 'decimal') {
      return JSON.stringify(value.toString());
    }
    if (opts.bigInt === 'decimalN') {
      return JSON.stringify(`${value.toString()}n`);
    }
    if (opts.bigInt === 'throw') {
      throw new CryptoCanonicalError(
        'UNSUPPORTED_VALUE',
        'Unsupported value type "bigint" in canonical JSON payload.',
      );
    }
    return 'null';
  }
  if (Array.isArray(value)) {
    if (ancestors !== null) {
      if (ancestors.has(value)) {
        throw new CryptoCanonicalError(
          'CIRCULAR_REFERENCE',
          'Circular array reference detected during canonical JSON serialization.',
        );
      }
      ancestors.add(value);
    }
    const items: string[] = [];
    for (let i = 0; i < value.length; i += 1) {
      const element: unknown = value[i];
      items.push(
        element === undefined
          ? 'null'
          : serializeCanonicalJsonNode(element, opts, ancestors),
      );
    }
    if (ancestors !== null) {
      ancestors.delete(value);
    }
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    if (ancestors !== null) {
      if (ancestors.has(value)) {
        throw new CryptoCanonicalError(
          'CIRCULAR_REFERENCE',
          'Circular object reference detected during canonical JSON serialization.',
        );
      }
      ancestors.add(value);
    }
    const record = value as Readonly<Record<string, unknown>>;
    const sortedKeys = Object.keys(record).sort(compareUtf16CodeUnits);
    const pairs: string[] = [];
    for (let i = 0; i < sortedKeys.length; i += 1) {
      const key = sortedKeys[i];
      if (key === undefined) {
        continue;
      }
      const propValue = record[key];
      if (propValue === undefined) {
        continue;
      }
      pairs.push(
        `${JSON.stringify(key)}:${serializeCanonicalJsonNode(propValue, opts, ancestors)}`,
      );
    }
    if (ancestors !== null) {
      ancestors.delete(value);
    }
    return `{${pairs.join(',')}}`;
  }
  if (opts.unsupported === 'throw') {
    throw new CryptoCanonicalError(
      'UNSUPPORTED_VALUE',
      `Unsupported value type "${typeof value}" in canonical JSON payload.`,
    );
  }
  return 'null';
}

export function canonicalizeJsonDeterministic(
  value: unknown,
  options?: CanonicalJsonOptions,
): string {
  const resolved: ResolvedCanonicalOptions = {
    nonFinite: options?.nonFinite ?? 'null',
    bigInt: options?.bigInt ?? 'null',
    unsupported: options?.unsupported ?? 'null',
    detectCycles: options?.detectCycles ?? true,
  };
  const ancestors = resolved.detectCycles ? new WeakSet<object>() : null;
  return serializeCanonicalJsonNode(value, resolved, ancestors);
}

export async function sha256HexFromBytes(bytes: Uint8Array): Promise<string> {
  const subtle = requireSubtleCrypto();
  const digestBuffer = await subtle.digest('SHA-256', toOwnedArrayBuffer(bytes));
  return bytesToHexLower(new Uint8Array(digestBuffer));
}

export async function sha256HexFromText(text: string): Promise<string> {
  return sha256HexFromBytes(utf8ToBytes(text));
}

export async function sha256HexFromCanonicalJson(
  value: unknown,
  options?: CanonicalJsonOptions,
): Promise<string> {
  return sha256HexFromText(canonicalizeJsonDeterministic(value, options));
}

export async function hmacSha256Hex(
  secret: string | Uint8Array,
  message: string | Uint8Array,
): Promise<string> {
  const subtle = requireSubtleCrypto();
  const keyBytes = typeof secret === 'string' ? utf8ToBytes(secret) : secret;
  const messageBytes = typeof message === 'string' ? utf8ToBytes(message) : message;
  const cryptoKey = await subtle.importKey(
    'raw',
    toOwnedArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await subtle.sign(
    'HMAC',
    cryptoKey,
    toOwnedArrayBuffer(messageBytes),
  );
  return bytesToHexLower(new Uint8Array(signatureBuffer));
}

export async function verifyHashChainLinks<T>(
  entries: readonly T[],
  hooks: VerifyHashChainHooks<T>,
): Promise<HashChainVerificationResult> {
  let expectedPrev: string | null =
    hooks.genesisPrevHash !== undefined ? hooks.genesisPrevHash : null;

  for (let i = 0; i < entries.length; i += 1) {
    const item = entries[i];
    if (item === undefined) {
      continue;
    }

    const actualPrev = hooks.getPrevHash(item);
    const prevMatches =
      expectedPrev === null
        ? actualPrev === null
        : actualPrev !== null && constantTimeEqualStrings(actualPrev, expectedPrev);

    if (!prevMatches) {
      return {
        intact: false,
        brokenIndex: i,
        reason: i === 0 ? 'GENESIS_PREV_MISMATCH' : 'BROKEN_CHAIN_LINK',
      };
    }

    const expectedHash = await hooks.computeExpectedHash(item, i);
    const actualHash = hooks.getHash(item);
    if (typeof actualHash !== 'string' || !constantTimeEqualStrings(actualHash, expectedHash)) {
      return {
        intact: false,
        brokenIndex: i,
        reason: 'TAMPERED_ENTRY_HASH',
      };
    }

    expectedPrev = expectedHash;
  }

  return {
    intact: true,
    brokenIndex: null,
  };
}
