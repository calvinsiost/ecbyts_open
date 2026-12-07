// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-148).

/**
 * Official Ecbyts Authentication & OWASP App/Backend Security Hardening Engine:
 *  - Strong password policy & WebCrypto PBKDF2-HMAC-SHA256 hashing (>= 600,000 iterations)
 *  - Rotating refresh-token session registry with reuse theft detection (family-wide revocation),
 *    absolute family session lifetime ceiling (90d), and active multi-device session management
 *  - Hardened session cookie builder (`HttpOnly; Secure; SameSite`), logout clear cookie,
 *    Origin/Sec-Fetch-Site + constant-time double-submit CSRF validation, and sandboxed
 *    attachment download headers
 *  - Progressive brute-force rate limiter (IP + account + IP-account buckets) & anti-enumeration copy
 *  - Anti-DoS JSON payload size limits (HTTP 413) & production fail-closed posture guard
 *
 * Pure browser + Node.js 22+ TypeScript: strictly zero `node:*` imports and zero browser-only
 * DOM globals (`globalThis.crypto` only).
 */

import {
  bytesToBase64Url,
  bytesToHexLower,
  constantTimeEqualStrings,
  hexToBytes,
  sha256HexFromText,
  toOwnedArrayBuffer,
  utf8ToBytes,
} from './cryptoCanonicalCore.ts';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const MIN_PASSWORD_LENGTH = 8 as const;
export const MAX_PASSWORD_LENGTH = 128 as const;
export const PBKDF2_MIN_ITERATIONS = 600_000 as const;
export const PBKDF2_DEFAULT_ITERATIONS = 600_000 as const;
export const PBKDF2_MAX_ITERATIONS = 2_000_000 as const;
export const PBKDF2_SALT_BYTES = 16 as const;
export const PBKDF2_KEY_BYTES = 32 as const;
export const PBKDF2_HASH_SCHEME = 'pbkdf2-sha256' as const;

export const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 900 as const; // 15 minutes
export const DEFAULT_REFRESH_TOKEN_TTL_SECONDS = 2_592_000 as const; // 30 days
export const DEFAULT_SESSION_FAMILY_ABSOLUTE_TTL_SECONDS = 7_776_000 as const; // 90 days absolute ceiling
export const MIN_CSRF_TOKEN_LENGTH = 16 as const;

export const DEFAULT_MAX_JSON_BODY_BYTES = 1_048_576 as const; // 1 MiB
export const AUTH_MAX_JSON_BODY_BYTES = 65_536 as const; // 64 KiB
export const MIN_PRODUCTION_AUTH_SECRET_LENGTH = 32 as const;

export const GENERIC_AUTH_FAILURE_MESSAGE_PT_BR =
  'E-mail ou senha inválidos. Verifique os dados e tente novamente.' as const;

export const GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR =
  'Se o endereço informado estiver cadastrado, enviaremos instruções seguras de recuperação em instantes.' as const;

export const PRIVILEGED_NON_SELF_ISSUABLE_ROLES = ['owner', 'admin', 'technical_lead'] as const;

export const AUTH_SESSION_ROLES = [
  'owner',
  'admin',
  'technical_lead',
  'technical_responsible',
  'analyst',
  'editor',
  'member',
  'auditor',
  'viewer',
] as const;

export type AuthSessionRole = (typeof AUTH_SESSION_ROLES)[number];

export const COMMON_BREACHED_PASSWORDS: readonly string[] = Object.freeze([
  '12345678',
  '123456789',
  '1234567890',
  '12345678901',
  '123456789012',
  '1234567890123',
  '12345678901234',
  '00000000',
  '11111111',
  'aaaaaaaa',
  '000000000000',
  '111111111111',
  'aaaaaaaaaaaa',
  'password',
  'password1',
  'password12',
  'password123',
  'password1234',
  'password12345',
  'password123!',
  'passw0rd',
  'p@ssw0rd',
  'passw0rd1234',
  'qwerty12',
  'qwerty123',
  'qwertyui',
  'qwertyuiop',
  'qwertyuiop12',
  'qwerty123456',
  'ecbyts123',
  'ecbyts2025',
  'ecbyts2026',
  'ecbyts123456',
  'ecbyts2025!!',
  'ecbyts2026!!',
  'ecbyts@12345',
  'admin123',
  'admin1234',
  'admin1234567',
  'administrator1',
  'welcome1',
  'welcome12345',
  'iloveyou',
  'iloveyou1234',
  'letmein1',
  'letmein12345',
  'abc12345',
  'abcdef12',
  'abc123456789',
  'senha123',
  'senha1234',
  'senha1234567',
  'mudar123',
  'mudar1234',
  'mudar1234567',
  'brasil123',
  'brasil1234',
  'brasil123456',
  'changeme',
  'changeme1234',
  'default1',
  'default12345',
  'test1234',
  'testuser',
  'testuser1234',
]);

const COMMON_BREACHED_PASSWORD_SET: ReadonlySet<string> = new Set(COMMON_BREACHED_PASSWORDS);
const REFRESH_HASH_DOMAIN_PREFIX = 'ecbt-zero.refresh-token.sha256/1.0.0:' as const;
const ASCII_CONTROL_REGEX = /[\u0000-\u001f\u007f]/;
const ASCII_CONTROL_GLOBAL_REGEX = /[\u0000-\u001f\u007f]/g;
const COOKIE_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const COOKIE_VALUE_FORBIDDEN_REGEX = /[\u0000-\u0020\u007f",;\\]/;
const SAFE_HTTP_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);
const REPEATED_CHAR_RUN_REGEX = /(.)\1{4,}/;
const LOWERCASE_REGEX = /[a-z]/;
const UPPERCASE_REGEX = /[A-Z]/;
const DIGIT_REGEX = /[0-9]/;
const SYMBOL_REGEX = /[^a-zA-Z0-9\s]/;
const HEX_LOWER_OR_UPPER_REGEX = /^[0-9a-fA-F]+$/;

// ---------------------------------------------------------------------------
// Error Type & Crypto Helpers
// ---------------------------------------------------------------------------

export type AuthHardeningErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_PBKDF2_PARAMETERS'
  | 'INVALID_PASSWORD_INPUT'
  | 'INVALID_COOKIE_NAME'
  | 'INVALID_COOKIE_VALUE'
  | 'INVALID_COOKIE_OPTION'
  | 'INVALID_SESSION_INPUT';

export class AuthHardeningError extends Error {
  readonly code: AuthHardeningErrorCode;

  constructor(code: AuthHardeningErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'AuthHardeningError';
    this.code = code;
  }
}

function requireCryptoApi(): Crypto {
  const api = globalThis.crypto;
  if (api === undefined || api.subtle === undefined || typeof api.getRandomValues !== 'function') {
    throw new AuthHardeningError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Web Crypto API (globalThis.crypto.subtle + getRandomValues) is unavailable in this runtime.',
    );
  }
  return api;
}

function generateRandomBytes(byteLength: number): Uint8Array {
  const api = requireCryptoApi();
  const out = new Uint8Array(byteLength);
  api.getRandomValues(out);
  return out;
}

function normalizeEmailValue(email: string): string {
  return email.trim().toLowerCase();
}

function parseIsoToEpochMs(iso: string, fallbackMs: number): number {
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

function sanitizeTextLabel(raw: string | undefined, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const cleaned = raw.replace(ASCII_CONTROL_GLOBAL_REGEX, '').trim();
  if (cleaned.length === 0) {
    return fallback;
  }
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function generateCsrfToken(byteLength: number = 32): string {
  if (!Number.isSafeInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new AuthHardeningError(
      'INVALID_SESSION_INPUT',
      'CSRF token byte length must be an integer between 16 and 128.',
    );
  }
  return bytesToBase64Url(generateRandomBytes(byteLength));
}

// ---------------------------------------------------------------------------
// Section 1: Strong Password Policy & WebCrypto PBKDF2-SHA256 Hashing
// ---------------------------------------------------------------------------

export type PasswordStrengthViolationCode =
  | 'TOO_SHORT'
  | 'TOO_LONG'
  | 'CONTROL_CHAR_FORBIDDEN'
  | 'LOW_CHARACTER_DIVERSITY'
  | 'CONTAINS_EMAIL_PREFIX'
  | 'COMMON_BREACHED_PASSWORD'
  | 'REPEATED_CHAR_RUN';

export type PasswordStrengthLevel = 'weak' | 'fair' | 'strong' | 'excellent';

export interface PasswordCharacterClasses {
  readonly lowercase: boolean;
  readonly uppercase: boolean;
  readonly digit: boolean;
  readonly symbol: boolean;
  readonly count: number;
}

export interface PasswordStrengthResult {
  readonly valid: boolean;
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly level: PasswordStrengthLevel;
  readonly length: number;
  readonly classesPresent: PasswordCharacterClasses;
  readonly violations: readonly PasswordStrengthViolationCode[];
  readonly messagesPtBr: readonly string[];
}

export interface HashPasswordOptions {
  readonly iterations?: number;
  readonly saltBytes?: Uint8Array;
  readonly saltHex?: string;
  readonly keyLengthBytes?: number;
}

export interface ParsedPbkdf2Hash {
  readonly scheme: typeof PBKDF2_HASH_SCHEME;
  readonly iterations: number;
  readonly saltHexLower: string;
  readonly hashHexLower: string;
  readonly keyLengthBytes: number;
}

function extractEmailPrefixTokens(email: string | undefined): readonly string[] {
  if (typeof email !== 'string') {
    return [];
  }
  const normalized = normalizeEmailValue(email);
  const atIndex = normalized.indexOf('@');
  const localPart = atIndex >= 0 ? normalized.slice(0, atIndex) : normalized;
  if (localPart.length < 4) {
    return [];
  }
  return [localPart];
}

export function validatePasswordStrength(
  password: string,
  email?: string,
): PasswordStrengthResult {
  const safePassword = typeof password === 'string' ? password : '';
  const length = safePassword.length;

  const lowercase = LOWERCASE_REGEX.test(safePassword);
  const uppercase = UPPERCASE_REGEX.test(safePassword);
  const digit = DIGIT_REGEX.test(safePassword);
  const symbol = SYMBOL_REGEX.test(safePassword);
  const classCount =
    (lowercase ? 1 : 0) + (uppercase ? 1 : 0) + (digit ? 1 : 0) + (symbol ? 1 : 0);

  const violations: PasswordStrengthViolationCode[] = [];
  const messagesPtBr: string[] = [];

  if (length < MIN_PASSWORD_LENGTH) {
    violations.push('TOO_SHORT');
    messagesPtBr.push(`Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (length > MAX_PASSWORD_LENGTH) {
    violations.push('TOO_LONG');
    messagesPtBr.push(`Use no máximo ${MAX_PASSWORD_LENGTH} caracteres.`);
  }
  if (ASCII_CONTROL_REGEX.test(safePassword)) {
    violations.push('CONTROL_CHAR_FORBIDDEN');
    messagesPtBr.push('A senha não pode conter caracteres de controle.');
  }

  // NIST SP 800-63B: block common/breached passwords without punitive character-class composition rules.
  const normalizedLower = safePassword.trim().toLowerCase();
  if (COMMON_BREACHED_PASSWORD_SET.has(normalizedLower)) {
    violations.push('COMMON_BREACHED_PASSWORD');
    messagesPtBr.push('Esta senha aparece em listas de senhas vazadas. Escolha outra.');
  }

  if (REPEATED_CHAR_RUN_REGEX.test(safePassword)) {
    violations.push('REPEATED_CHAR_RUN');
    messagesPtBr.push('Evite repetir o mesmo caractere 5 ou mais vezes seguidas.');
  }

  const emailTokens = extractEmailPrefixTokens(email);
  const passwordLower = safePassword.toLowerCase();
  for (let i = 0; i < emailTokens.length; i += 1) {
    const token = emailTokens[i];
    if (token !== undefined && passwordLower.includes(token)) {
      violations.push('CONTAINS_EMAIL_PREFIX');
      messagesPtBr.push('A senha não deve conter o nome ou prefixo do seu e-mail.');
      break;
    }
  }

  const valid = violations.length === 0;
  const baseScore: 0 | 1 | 2 | 3 | 4 =
    length >= 16 || (length >= 14 && classCount >= 3)
      ? 4
      : length >= 12 || (length >= 10 && classCount >= 3)
        ? 3
        : length >= MIN_PASSWORD_LENGTH
          ? 2
          : length >= 5
            ? 1
            : 0;
  let score: 0 | 1 | 2 | 3 | 4;
  let level: PasswordStrengthLevel;

  if (!valid) {
    const hasCriticalIssue =
      violations.includes('COMMON_BREACHED_PASSWORD') ||
      violations.includes('CONTROL_CHAR_FORBIDDEN') ||
      violations.includes('TOO_LONG');
    if (hasCriticalIssue) {
      score = 0;
      level = 'weak';
    } else if (classCount === 4 && length >= 12) {
      const penalized = Math.max(2, baseScore - 1) as 2 | 3;
      score = penalized;
      level = penalized >= 3 ? 'strong' : 'fair';
    } else if (classCount === 4 && length >= MIN_PASSWORD_LENGTH) {
      score = 2;
      level = 'fair';
    } else {
      const hasSevereIssue = violations.includes('TOO_SHORT') || violations.length >= 2;
      score = hasSevereIssue ? 0 : 1;
      level = 'weak';
    }
  } else {
    score = baseScore;
    level = score === 4 ? 'excellent' : score === 3 ? 'strong' : 'fair';
  }

  return Object.freeze({
    valid,
    score,
    level,
    length,
    classesPresent: Object.freeze({
      lowercase,
      uppercase,
      digit,
      symbol,
      count: classCount,
    }),
    violations: Object.freeze(violations),
    messagesPtBr: Object.freeze(messagesPtBr),
  });
}

export function parsePbkdf2PasswordHash(encodedHash: string): ParsedPbkdf2Hash | null {
  if (typeof encodedHash !== 'string' || encodedHash.length === 0 || encodedHash.length > 512) {
    return null;
  }
  const parts = encodedHash.split('$');
  if (parts.length !== 4) {
    return null;
  }
  const [scheme, iterText, saltHex, hashHex] = parts;
  if (
    scheme !== PBKDF2_HASH_SCHEME ||
    iterText === undefined ||
    saltHex === undefined ||
    hashHex === undefined
  ) {
    return null;
  }
  if (!/^\d+$/.test(iterText)) {
    return null;
  }
  const iterations = Number(iterText);
  if (
    !Number.isSafeInteger(iterations) ||
    iterations < PBKDF2_MIN_ITERATIONS ||
    iterations > PBKDF2_MAX_ITERATIONS
  ) {
    return null;
  }
  if (
    saltHex.length < PBKDF2_SALT_BYTES * 2 ||
    saltHex.length > 128 ||
    saltHex.length % 2 !== 0 ||
    !HEX_LOWER_OR_UPPER_REGEX.test(saltHex)
  ) {
    return null;
  }
  if (
    hashHex.length < PBKDF2_KEY_BYTES * 2 ||
    hashHex.length > 128 ||
    hashHex.length % 2 !== 0 ||
    !HEX_LOWER_OR_UPPER_REGEX.test(hashHex)
  ) {
    return null;
  }

  return Object.freeze({
    scheme: PBKDF2_HASH_SCHEME,
    iterations,
    saltHexLower: saltHex.toLowerCase(),
    hashHexLower: hashHex.toLowerCase(),
    keyLengthBytes: hashHex.length / 2,
  });
}

async function derivePbkdf2Sha256Hex(
  password: string,
  salt: Uint8Array,
  iterations: number,
  keyLengthBytes: number,
): Promise<string> {
  const api = requireCryptoApi();
  const baseKey = await api.subtle.importKey(
    'raw',
    toOwnedArrayBuffer(utf8ToBytes(password)),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derivedBits = await api.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toOwnedArrayBuffer(salt),
      iterations,
    },
    baseKey,
    keyLengthBytes * 8,
  );
  return bytesToHexLower(new Uint8Array(derivedBits));
}

export async function hashPasswordWebCrypto(
  password: string,
  opts?: HashPasswordOptions,
): Promise<string> {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    throw new AuthHardeningError(
      'INVALID_PASSWORD_INPUT',
      `Password must be a non-empty string of at most ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }

  const iterations = opts?.iterations ?? PBKDF2_DEFAULT_ITERATIONS;
  if (
    !Number.isSafeInteger(iterations) ||
    iterations < PBKDF2_MIN_ITERATIONS ||
    iterations > PBKDF2_MAX_ITERATIONS
  ) {
    throw new AuthHardeningError(
      'INVALID_PBKDF2_PARAMETERS',
      `PBKDF2 iterations must be an integer between ${PBKDF2_MIN_ITERATIONS} and ${PBKDF2_MAX_ITERATIONS}.`,
    );
  }

  const keyLengthBytes = opts?.keyLengthBytes ?? PBKDF2_KEY_BYTES;
  if (!Number.isSafeInteger(keyLengthBytes) || keyLengthBytes < PBKDF2_KEY_BYTES || keyLengthBytes > 64) {
    throw new AuthHardeningError(
      'INVALID_PBKDF2_PARAMETERS',
      `PBKDF2 derived key length must be between ${PBKDF2_KEY_BYTES} and 64 bytes.`,
    );
  }

  let salt: Uint8Array;
  if (opts?.saltBytes !== undefined) {
    if (opts.saltBytes.length < PBKDF2_SALT_BYTES || opts.saltBytes.length > 64) {
      throw new AuthHardeningError(
        'INVALID_PBKDF2_PARAMETERS',
        `PBKDF2 salt must be between ${PBKDF2_SALT_BYTES} and 64 bytes.`,
      );
    }
    salt = new Uint8Array(opts.saltBytes);
  } else if (opts?.saltHex !== undefined) {
    let decodedSalt: Uint8Array;
    try {
      decodedSalt = hexToBytes(opts.saltHex);
    } catch {
      throw new AuthHardeningError('INVALID_PBKDF2_PARAMETERS', 'Invalid hexadecimal PBKDF2 salt.');
    }
    if (decodedSalt.length < PBKDF2_SALT_BYTES || decodedSalt.length > 64) {
      throw new AuthHardeningError(
        'INVALID_PBKDF2_PARAMETERS',
        `PBKDF2 salt must be between ${PBKDF2_SALT_BYTES} and 64 bytes.`,
      );
    }
    salt = decodedSalt;
  } else {
    salt = generateRandomBytes(PBKDF2_SALT_BYTES);
  }

  const derivedHex = await derivePbkdf2Sha256Hex(password, salt, iterations, keyLengthBytes);
  return `${PBKDF2_HASH_SCHEME}$${iterations}$${bytesToHexLower(salt)}$${derivedHex}`;
}

export async function verifyPasswordWebCrypto(
  password: string,
  encodedHash: string,
): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  const parsed = parsePbkdf2PasswordHash(encodedHash);
  if (parsed === null) {
    return false;
  }
  const saltBytes = hexToBytes(parsed.saltHexLower);
  const candidateHex = await derivePbkdf2Sha256Hex(
    password,
    saltBytes,
    parsed.iterations,
    parsed.keyLengthBytes,
  );
  return constantTimeEqualStrings(candidateHex, parsed.hashHexLower);
}

// ---------------------------------------------------------------------------
// Section 2: Rotating Session Registry with Reuse Theft Detection
// ---------------------------------------------------------------------------

export type AuthSessionRevokeReason =
  | 'user_single_logout'
  | 'user_revoke_all_devices'
  | 'refresh_token_reuse_detected';

export interface AuthSessionRecord {
  readonly sessionId: string;
  readonly familyId: string;
  readonly userId: string;
  readonly email: string;
  readonly organizationId: string;
  readonly role: AuthSessionRole;
  readonly deviceLabel: string;
  readonly ipHint: string;
  readonly createdAtIso: string;
  readonly lastSeenIso: string;
  readonly expiresAtIso: string;
  readonly familyAbsoluteExpiresAtIso: string;
  readonly refreshTokenHash: string;
  readonly rotatedAtIso: string | null;
  readonly revokedAtIso: string | null;
  readonly revokedReason: AuthSessionRevokeReason | null;
  readonly mfaVerifiedAtIso: string | null;
}

export interface AuthSessionRegistry {
  readonly sessionsById: Map<string, AuthSessionRecord>;
  readonly sessionIdByRefreshHash: Map<string, string>;
  readonly sessionIdsByFamilyId: Map<string, Set<string>>;
  readonly sessionIdsByUserId: Map<string, Set<string>>;
}

export interface IssueRotatingSessionInput {
  readonly userId: string;
  readonly email: string;
  readonly organizationId: string;
  readonly role: AuthSessionRole;
  readonly deviceLabel?: string;
  readonly ipHint?: string;
  readonly nowIso?: string;
  readonly accessTtlSeconds?: number;
  readonly refreshTtlSeconds?: number;
  readonly familyAbsoluteTtlSeconds?: number;
  readonly familyAbsoluteExpiresAtIso?: string;
  readonly mfaVerifiedAtIso?: string | null;
  readonly familyId?: string;
  readonly sessionId?: string;
}

export interface IssuedRotatingSessionPair {
  readonly session: AuthSessionRecord;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessExpiresAtIso: string;
  readonly refreshExpiresAtIso: string;
}

export interface RotateRefreshTokenInput {
  readonly refreshToken: string;
  readonly nowIso?: string;
  readonly accessTtlSeconds?: number;
  readonly refreshTtlSeconds?: number;
  readonly deviceLabel?: string;
  readonly ipHint?: string;
}

export type RotateRefreshTokenErrorCode =
  | 'REFRESH_TOKEN_UNKNOWN'
  | 'REFRESH_TOKEN_EXPIRED'
  | 'SESSION_REVOKED'
  | 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED';

export type RotateRefreshTokenResult =
  | {
      readonly ok: true;
      readonly session: AuthSessionRecord;
      readonly previousSessionId: string;
      readonly accessToken: string;
      readonly refreshToken: string;
      readonly accessExpiresAtIso: string;
      readonly refreshExpiresAtIso: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: RotateRefreshTokenErrorCode;
      readonly revokedSessionCount: number;
      readonly familyId?: string;
    };

export interface RevokeSingleSessionResult {
  readonly revoked: boolean;
  readonly sessionId: string;
  readonly session: AuthSessionRecord | null;
}

export interface RevokeAllUserSessionsResult {
  readonly userId: string;
  readonly revokedCount: number;
  readonly revokedSessionIds: readonly string[];
}

export function createAuthSessionRegistry(): AuthSessionRegistry {
  return {
    sessionsById: new Map<string, AuthSessionRecord>(),
    sessionIdByRefreshHash: new Map<string, string>(),
    sessionIdsByFamilyId: new Map<string, Set<string>>(),
    sessionIdsByUserId: new Map<string, Set<string>>(),
  };
}

async function hashRefreshTokenValue(refreshToken: string): Promise<string> {
  return sha256HexFromText(`${REFRESH_HASH_DOMAIN_PREFIX}${refreshToken}`);
}

function addToIndexSet(index: Map<string, Set<string>>, key: string, value: string): void {
  let bucket = index.get(key);
  if (bucket === undefined) {
    bucket = new Set<string>();
    index.set(key, bucket);
  }
  bucket.add(value);
}

function resolvePositiveTtlSeconds(raw: number | undefined, fallback: number): number {
  if (raw === undefined) {
    return fallback;
  }
  if (!Number.isFinite(raw) || raw <= 0 || raw > 31_536_000) {
    throw new AuthHardeningError(
      'INVALID_SESSION_INPUT',
      'Session TTL must be a positive number up to 31536000 seconds.',
    );
  }
  return Math.floor(raw);
}

function revokeEntireSessionFamily(
  registry: AuthSessionRegistry,
  familyId: string,
  nowIso: string,
): number {
  const familySet = registry.sessionIdsByFamilyId.get(familyId);
  if (familySet === undefined) {
    return 0;
  }
  let revokedCount = 0;
  for (const sid of familySet) {
    const existing = registry.sessionsById.get(sid);
    if (existing !== undefined && existing.revokedAtIso === null) {
      const updated: AuthSessionRecord = Object.freeze({
        ...existing,
        revokedAtIso: nowIso,
        revokedReason: 'refresh_token_reuse_detected',
      });
      registry.sessionsById.set(sid, updated);
      revokedCount += 1;
    }
  }
  return revokedCount;
}

export async function issueRotatingSessionPair(
  registry: AuthSessionRegistry,
  input: IssueRotatingSessionInput,
): Promise<IssuedRotatingSessionPair> {
  const userId = sanitizeTextLabel(input.userId, '', 128);
  const email = normalizeEmailValue(input.email);
  const organizationId = sanitizeTextLabel(input.organizationId, '', 128);

  if (userId.length === 0 || email.length === 0 || !email.includes('@') || organizationId.length === 0) {
    throw new AuthHardeningError(
      'INVALID_SESSION_INPUT',
      'userId, valid email, and organizationId are required to issue a session.',
    );
  }

  const nowDate = input.nowIso !== undefined ? new Date(input.nowIso) : new Date();
  const nowMs = nowDate.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new AuthHardeningError('INVALID_SESSION_INPUT', 'Invalid nowIso timestamp.');
  }
  const nowIso = new Date(nowMs).toISOString();

  const accessTtlSec = resolvePositiveTtlSeconds(
    input.accessTtlSeconds,
    DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
  );
  const refreshTtlSec = resolvePositiveTtlSeconds(
    input.refreshTtlSeconds,
    DEFAULT_REFRESH_TOKEN_TTL_SECONDS,
  );
  const familyAbsoluteTtlSec = resolvePositiveTtlSeconds(
    input.familyAbsoluteTtlSeconds,
    DEFAULT_SESSION_FAMILY_ABSOLUTE_TTL_SECONDS,
  );

  let familyAbsoluteExpiresAtMs: number;
  if (input.familyAbsoluteExpiresAtIso !== undefined) {
    const parsedAbs = parseIsoToEpochMs(input.familyAbsoluteExpiresAtIso, Number.NaN);
    if (!Number.isFinite(parsedAbs)) {
      throw new AuthHardeningError(
        'INVALID_SESSION_INPUT',
        'Invalid familyAbsoluteExpiresAtIso timestamp.',
      );
    }
    familyAbsoluteExpiresAtMs = parsedAbs;
  } else {
    familyAbsoluteExpiresAtMs = nowMs + familyAbsoluteTtlSec * 1000;
  }

  const sessionId =
    input.sessionId !== undefined && input.sessionId.trim().length > 0
      ? sanitizeTextLabel(input.sessionId, '', 128)
      : `sess_${bytesToHexLower(generateRandomBytes(12))}`;

  const familyId =
    input.familyId !== undefined && input.familyId.trim().length > 0
      ? sanitizeTextLabel(input.familyId, '', 128)
      : `fam_${bytesToHexLower(generateRandomBytes(12))}`;

  const accessToken = `ecbt_at_${bytesToBase64Url(generateRandomBytes(32))}`;
  const refreshToken = `ecbt_rt_${bytesToBase64Url(generateRandomBytes(32))}`;
  const refreshTokenHash = await hashRefreshTokenValue(refreshToken);

  const accessExpiresAtIso = new Date(
    Math.min(nowMs + accessTtlSec * 1000, familyAbsoluteExpiresAtMs),
  ).toISOString();
  const refreshExpiresAtIso = new Date(
    Math.min(nowMs + refreshTtlSec * 1000, familyAbsoluteExpiresAtMs),
  ).toISOString();
  const familyAbsoluteExpiresAtIso = new Date(familyAbsoluteExpiresAtMs).toISOString();

  const record: AuthSessionRecord = Object.freeze({
    sessionId,
    familyId,
    userId,
    email,
    organizationId,
    role: input.role,
    deviceLabel: sanitizeTextLabel(input.deviceLabel, 'Navegador Web', 120),
    ipHint: sanitizeTextLabel(input.ipHint, 'indisponível', 64),
    createdAtIso: nowIso,
    lastSeenIso: nowIso,
    expiresAtIso: refreshExpiresAtIso,
    familyAbsoluteExpiresAtIso,
    refreshTokenHash,
    rotatedAtIso: null,
    revokedAtIso: null,
    revokedReason: null,
    mfaVerifiedAtIso: input.mfaVerifiedAtIso ?? null,
  });

  registry.sessionsById.set(record.sessionId, record);
  registry.sessionIdByRefreshHash.set(refreshTokenHash, record.sessionId);
  addToIndexSet(registry.sessionIdsByFamilyId, record.familyId, record.sessionId);
  addToIndexSet(registry.sessionIdsByUserId, record.userId, record.sessionId);

  return Object.freeze({
    session: record,
    accessToken,
    refreshToken,
    accessExpiresAtIso,
    refreshExpiresAtIso,
  });
}

export async function rotateRefreshToken(
  registry: AuthSessionRegistry,
  input: RotateRefreshTokenInput,
): Promise<RotateRefreshTokenResult> {
  if (typeof input.refreshToken !== 'string' || input.refreshToken.trim().length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'REFRESH_TOKEN_UNKNOWN',
      revokedSessionCount: 0,
    });
  }

  const nowMs =
    input.nowIso !== undefined ? parseIsoToEpochMs(input.nowIso, Number.NaN) : Date.now();
  if (!Number.isFinite(nowMs)) {
    throw new AuthHardeningError('INVALID_SESSION_INPUT', 'Invalid nowIso timestamp.');
  }
  const nowIso = new Date(nowMs).toISOString();

  const tokenHash = await hashRefreshTokenValue(input.refreshToken);
  const existingSessionId = registry.sessionIdByRefreshHash.get(tokenHash);
  if (existingSessionId === undefined) {
    return Object.freeze({
      ok: false,
      errorCode: 'REFRESH_TOKEN_UNKNOWN',
      revokedSessionCount: 0,
    });
  }

  const existing = registry.sessionsById.get(existingSessionId);
  if (existing === undefined) {
    return Object.freeze({
      ok: false,
      errorCode: 'REFRESH_TOKEN_UNKNOWN',
      revokedSessionCount: 0,
    });
  }

  // CRITICAL SECURITY INVARIANT:
  // Presenting an already-rotated refresh token indicates token theft or replay.
  // Immediately revoke EVERY session belonging to this token's familyId.
  if (existing.rotatedAtIso !== null) {
    const revokedSessionCount = revokeEntireSessionFamily(registry, existing.familyId, nowIso);
    return Object.freeze({
      ok: false,
      errorCode: 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED',
      revokedSessionCount,
      familyId: existing.familyId,
    });
  }

  if (existing.revokedAtIso !== null) {
    return Object.freeze({
      ok: false,
      errorCode:
        existing.revokedReason === 'refresh_token_reuse_detected'
          ? 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED'
          : 'SESSION_REVOKED',
      revokedSessionCount: 0,
      familyId: existing.familyId,
    });
  }

  const expiresAtMs = parseIsoToEpochMs(existing.expiresAtIso, 0);
  const familyAbsoluteExpiresAtMs = parseIsoToEpochMs(existing.familyAbsoluteExpiresAtIso, 0);
  if (expiresAtMs <= nowMs || familyAbsoluteExpiresAtMs <= nowMs) {
    return Object.freeze({
      ok: false,
      errorCode: 'REFRESH_TOKEN_EXPIRED',
      revokedSessionCount: 0,
      familyId: existing.familyId,
    });
  }

  const consumedRecord: AuthSessionRecord = Object.freeze({
    ...existing,
    lastSeenIso: nowIso,
    rotatedAtIso: nowIso,
  });
  registry.sessionsById.set(existing.sessionId, consumedRecord);

  const issueInput: IssueRotatingSessionInput = {
    userId: existing.userId,
    email: existing.email,
    organizationId: existing.organizationId,
    role: existing.role,
    deviceLabel: input.deviceLabel ?? existing.deviceLabel,
    ipHint: input.ipHint ?? existing.ipHint,
    nowIso,
    familyId: existing.familyId,
    familyAbsoluteExpiresAtIso: existing.familyAbsoluteExpiresAtIso,
    mfaVerifiedAtIso: existing.mfaVerifiedAtIso,
    ...(input.accessTtlSeconds !== undefined ? { accessTtlSeconds: input.accessTtlSeconds } : {}),
    ...(input.refreshTtlSeconds !== undefined
      ? { refreshTtlSeconds: input.refreshTtlSeconds }
      : {}),
  };

  const issued = await issueRotatingSessionPair(registry, issueInput);

  return Object.freeze({
    ok: true,
    session: issued.session,
    previousSessionId: existing.sessionId,
    accessToken: issued.accessToken,
    refreshToken: issued.refreshToken,
    accessExpiresAtIso: issued.accessExpiresAtIso,
    refreshExpiresAtIso: issued.refreshExpiresAtIso,
  });
}

export function revokeSingleSession(
  registry: AuthSessionRegistry,
  sessionId: string,
  nowIso: string = new Date().toISOString(),
): RevokeSingleSessionResult {
  const existing = registry.sessionsById.get(sessionId);
  if (existing === undefined) {
    return Object.freeze({
      revoked: false,
      sessionId,
      session: null,
    });
  }
  if (existing.revokedAtIso !== null) {
    return Object.freeze({
      revoked: false,
      sessionId,
      session: existing,
    });
  }
  const updated: AuthSessionRecord = Object.freeze({
    ...existing,
    revokedAtIso: nowIso,
    revokedReason: 'user_single_logout',
  });
  registry.sessionsById.set(sessionId, updated);
  return Object.freeze({
    revoked: true,
    sessionId,
    session: updated,
  });
}

export function revokeAllUserSessions(
  registry: AuthSessionRegistry,
  userId: string,
  nowIso: string = new Date().toISOString(),
): RevokeAllUserSessionsResult {
  const userSessions = registry.sessionIdsByUserId.get(userId);
  if (userSessions === undefined) {
    return Object.freeze({
      userId,
      revokedCount: 0,
      revokedSessionIds: Object.freeze([]),
    });
  }
  const revokedSessionIds: string[] = [];
  for (const sid of userSessions) {
    const existing = registry.sessionsById.get(sid);
    if (existing !== undefined && existing.revokedAtIso === null) {
      const updated: AuthSessionRecord = Object.freeze({
        ...existing,
        revokedAtIso: nowIso,
        revokedReason: 'user_revoke_all_devices',
      });
      registry.sessionsById.set(sid, updated);
      revokedSessionIds.push(sid);
    }
  }
  return Object.freeze({
    userId,
    revokedCount: revokedSessionIds.length,
    revokedSessionIds: Object.freeze(revokedSessionIds),
  });
}

export function listActiveUserSessions(
  registry: AuthSessionRegistry,
  userId: string,
  nowIso: string = new Date().toISOString(),
): readonly AuthSessionRecord[] {
  const userSessions = registry.sessionIdsByUserId.get(userId);
  if (userSessions === undefined) {
    return Object.freeze([]);
  }
  const nowMs = parseIsoToEpochMs(nowIso, Date.now());
  const active: AuthSessionRecord[] = [];
  for (const sid of userSessions) {
    const session = registry.sessionsById.get(sid);
    if (
      session !== undefined &&
      session.revokedAtIso === null &&
      session.rotatedAtIso === null &&
      parseIsoToEpochMs(session.expiresAtIso, 0) > nowMs &&
      parseIsoToEpochMs(session.familyAbsoluteExpiresAtIso, 0) > nowMs
    ) {
      active.push(session);
    }
  }
  active.sort((a, b) => parseIsoToEpochMs(b.lastSeenIso, 0) - parseIsoToEpochMs(a.lastSeenIso, 0));
  return Object.freeze(active);
}

// ---------------------------------------------------------------------------
// Section 3: Hardened Cookies, Origin/CSRF Protection & Safe Download Headers
// ---------------------------------------------------------------------------

export type CookieSameSitePolicy = 'Lax' | 'Strict';

export interface HardenedCookieOptions {
  readonly name: string;
  readonly value: string;
  readonly maxAgeSec: number;
  readonly sameSite?: CookieSameSitePolicy;
  readonly secure?: boolean;
  readonly path?: string;
}

export interface ClearCookieOptions {
  readonly sameSite?: CookieSameSitePolicy;
  readonly secure?: boolean;
  readonly path?: string;
}

export interface ValidateOriginAndCsrfInput {
  readonly method: string;
  readonly originHeader?: string | null;
  readonly secFetchSiteHeader?: string | null;
  readonly allowedOrigins: readonly string[];
  readonly csrfCookieToken?: string | null;
  readonly csrfHeaderToken?: string | null;
}

export type OriginCsrfErrorCode =
  | 'ORIGIN_NOT_ALLOWED'
  | 'CROSS_SITE_FETCH_BLOCKED'
  | 'MISSING_ORIGIN_AND_FETCH_SITE'
  | 'CSRF_TOKEN_MISSING'
  | 'CSRF_TOKEN_MISMATCH';

export type OriginCsrfValidationResult =
  | {
      readonly ok: true;
      readonly safeMethod: boolean;
    }
  | {
      readonly ok: false;
      readonly httpStatus: 403;
      readonly errorCode: OriginCsrfErrorCode;
      readonly detail: string;
    };

function assertValidCookieName(name: string): void {
  if (typeof name !== 'string' || name.length === 0 || !COOKIE_NAME_REGEX.test(name)) {
    throw new AuthHardeningError(
      'INVALID_COOKIE_NAME',
      'Cookie name must be a valid RFC 6265 token with no control characters or delimiters.',
    );
  }
}

function assertValidCookiePath(path: string): void {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    ASCII_CONTROL_REGEX.test(path) ||
    path.includes(';')
  ) {
    throw new AuthHardeningError(
      'INVALID_COOKIE_OPTION',
      'Cookie path must start with "/" and contain no semicolons or control characters.',
    );
  }
}

export function buildHardenedSessionCookieHeader(options: HardenedCookieOptions): string {
  assertValidCookieName(options.name);
  if (typeof options.value !== 'string' || COOKIE_VALUE_FORBIDDEN_REGEX.test(options.value)) {
    throw new AuthHardeningError(
      'INVALID_COOKIE_VALUE',
      'Cookie value contains forbidden characters (CRLF, whitespace, semicolon, or quotes).',
    );
  }
  if (!Number.isFinite(options.maxAgeSec) || options.maxAgeSec < 0) {
    throw new AuthHardeningError(
      'INVALID_COOKIE_OPTION',
      'Cookie maxAgeSec must be a finite non-negative number.',
    );
  }

  const sameSite: CookieSameSitePolicy = options.sameSite ?? 'Lax';
  const secure = options.secure ?? true;
  const path = options.path ?? '/';
  assertValidCookiePath(path);

  const segments: string[] = [
    `${options.name}=${options.value}`,
    `Max-Age=${Math.floor(options.maxAgeSec)}`,
    'HttpOnly',
  ];
  if (secure) {
    segments.push('Secure');
  }
  segments.push(`SameSite=${sameSite}`);
  segments.push(`Path=${path}`);
  return segments.join('; ');
}

export function buildLogoutClearCookieHeader(
  name: string,
  options?: ClearCookieOptions,
): string {
  assertValidCookieName(name);
  const sameSite: CookieSameSitePolicy = options?.sameSite ?? 'Lax';
  const secure = options?.secure ?? true;
  const path = options?.path ?? '/';
  assertValidCookiePath(path);

  const segments: string[] = [`${name}=`, 'Max-Age=0', 'HttpOnly'];
  if (secure) {
    segments.push('Secure');
  }
  segments.push(`SameSite=${sameSite}`);
  segments.push(`Path=${path}`);
  return segments.join('; ');
}

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed === '*' || trimmed.toLowerCase() === 'null') {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function validateOriginAndCsrf(
  input: ValidateOriginAndCsrfInput,
): OriginCsrfValidationResult {
  const method = typeof input.method === 'string' ? input.method.trim().toUpperCase() : '';
  if (SAFE_HTTP_METHODS.has(method)) {
    return Object.freeze({ ok: true, safeMethod: true });
  }

  const secFetchSite =
    typeof input.secFetchSiteHeader === 'string'
      ? input.secFetchSiteHeader.trim().toLowerCase()
      : '';
  if (secFetchSite === 'cross-site') {
    return Object.freeze({
      ok: false,
      httpStatus: 403,
      errorCode: 'CROSS_SITE_FETCH_BLOCKED',
      detail: 'Cross-site state-changing requests are blocked by Sec-Fetch-Site policy.',
    });
  }

  const normalizedAllowed = new Set<string>();
  for (let i = 0; i < input.allowedOrigins.length; i += 1) {
    const candidate = input.allowedOrigins[i];
    if (candidate !== undefined) {
      const normalized = normalizeOrigin(candidate);
      if (normalized !== null) {
        normalizedAllowed.add(normalized);
      }
    }
  }

  const rawOrigin = typeof input.originHeader === 'string' ? input.originHeader.trim() : '';
  if (rawOrigin.length > 0) {
    const normalizedOrigin = normalizeOrigin(rawOrigin);
    if (normalizedOrigin === null || !normalizedAllowed.has(normalizedOrigin)) {
      return Object.freeze({
        ok: false,
        httpStatus: 403,
        errorCode: 'ORIGIN_NOT_ALLOWED',
        detail: 'Request Origin is not present in the strict Origin allowlist.',
      });
    }
  } else if (secFetchSite !== 'same-origin') {
    return Object.freeze({
      ok: false,
      httpStatus: 403,
      errorCode: 'MISSING_ORIGIN_AND_FETCH_SITE',
      detail: 'Mutating requests must provide an allowlisted Origin or Sec-Fetch-Site: same-origin.',
    });
  }

  const cookieToken =
    typeof input.csrfCookieToken === 'string' ? input.csrfCookieToken.trim() : '';
  const headerToken =
    typeof input.csrfHeaderToken === 'string' ? input.csrfHeaderToken.trim() : '';

  if (cookieToken.length < MIN_CSRF_TOKEN_LENGTH || headerToken.length < MIN_CSRF_TOKEN_LENGTH) {
    return Object.freeze({
      ok: false,
      httpStatus: 403,
      errorCode: 'CSRF_TOKEN_MISSING',
      detail: 'Missing or under-length double-submit CSRF token.',
    });
  }

  if (!constantTimeEqualStrings(cookieToken, headerToken)) {
    return Object.freeze({
      ok: false,
      httpStatus: 403,
      errorCode: 'CSRF_TOKEN_MISMATCH',
      detail: 'Double-submit CSRF cookie and header tokens do not match.',
    });
  }

  return Object.freeze({ ok: true, safeMethod: false });
}

export function sanitizeDownloadFileName(rawFileName: string): string {
  if (typeof rawFileName !== 'string') {
    return 'ecbyts-download.bin';
  }
  // Truncate at any CR/LF header-splitting injection, then strip remaining control chars
  const firstLineOnly = rawFileName.split(/[\r\n]/)[0] ?? '';
  let cleaned = firstLineOnly.replace(/[\u0000-\u001f\u007f]/g, '');
  // Extract basename across POSIX and Windows path separators
  const segments = cleaned.split(/[\\/]+/).filter((part) => part.length > 0 && part !== '.' && part !== '..');
  cleaned = segments[segments.length - 1] ?? '';
  // Remove any remaining traversal patterns, quotes, semicolons, and unsafe filename characters
  cleaned = cleaned
    .replace(/\.\.+/g, '.')
    .replace(/["'`;:<>|?*]/g, '')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '');

  if (cleaned.length === 0) {
    return 'ecbyts-download.bin';
  }
  if (cleaned.length > 120) {
    const dotIndex = cleaned.lastIndexOf('.');
    if (dotIndex > 0 && cleaned.length - dotIndex <= 12) {
      const ext = cleaned.slice(dotIndex);
      cleaned = `${cleaned.slice(0, 120 - ext.length)}${ext}`;
    } else {
      cleaned = cleaned.slice(0, 120);
    }
  }
  return cleaned;
}

export function buildSafeDownloadHeaders(
  fileName: string,
  contentType?: string,
): Readonly<Record<string, string>> {
  const safeName = sanitizeDownloadFileName(fileName);
  const headers: Record<string, string> = {
    'Content-Disposition': `attachment; filename="${safeName}"`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': 'no-store',
  };
  if (typeof contentType === 'string') {
    const cleanType = contentType.replace(/[\u0000-\u001f\u007f]/g, '').trim();
    if (cleanType.length > 0) {
      headers['Content-Type'] = cleanType;
    }
  }
  return Object.freeze(headers);
}

// ---------------------------------------------------------------------------
// Section 4: Progressive Brute-Force Rate Limiter & Anti-Enumeration
// ---------------------------------------------------------------------------

export interface LoginRateLimitBucket {
  readonly failureCount: number;
  readonly lockedUntilMs: number;
  readonly lastAttemptMs: number;
}

export interface LoginRateLimitStore {
  readonly byIp: Map<string, LoginRateLimitBucket>;
  readonly byAccount: Map<string, LoginRateLimitBucket>;
  readonly byIpAccount: Map<string, LoginRateLimitBucket>;
}

export interface EvaluateLoginRateLimitInput {
  readonly ipKey: string;
  readonly accountKey: string;
  readonly nowMs: number;
}

export interface RecordLoginAttemptInput {
  readonly ipKey: string;
  readonly accountKey: string;
  readonly succeeded: boolean;
  readonly nowMs: number;
}

export type LoginRateLimitEvaluation =
  | {
      readonly allowed: true;
      readonly httpStatus: 200;
      readonly retryAfterSeconds: 0;
      readonly failureCount: number;
      readonly lockedScope: null;
    }
  | {
      readonly allowed: false;
      readonly httpStatus: 429;
      readonly errorCode: 'AUTH_RATE_LIMITED';
      readonly retryAfterSeconds: number;
      readonly failureCount: number;
      readonly lockedScope: 'ip' | 'account' | 'both';
      readonly messagePtBr: string;
    };

const RATE_LIMIT_STALE_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

export function computeProgressiveLockoutSeconds(failureCount: number): number {
  if (failureCount >= 12) {
    return 900;
  }
  if (failureCount >= 8) {
    return 300;
  }
  if (failureCount >= 5) {
    return 60;
  }
  return 0;
}

export function createLoginRateLimitStore(): LoginRateLimitStore {
  return {
    byIp: new Map<string, LoginRateLimitBucket>(),
    byAccount: new Map<string, LoginRateLimitBucket>(),
    byIpAccount: new Map<string, LoginRateLimitBucket>(),
  };
}

function normalizeRateLimitKey(raw: string): string {
  return raw.trim().toLowerCase();
}

function readFreshBucket(
  map: Map<string, LoginRateLimitBucket>,
  key: string,
  nowMs: number,
): LoginRateLimitBucket | undefined {
  if (key.length === 0) {
    return undefined;
  }
  const bucket = map.get(key);
  if (bucket === undefined) {
    return undefined;
  }
  if (nowMs - bucket.lastAttemptMs > RATE_LIMIT_STALE_WINDOW_MS && bucket.lockedUntilMs <= nowMs) {
    map.delete(key);
    return undefined;
  }
  return bucket;
}

export function evaluateLoginRateLimit(
  store: LoginRateLimitStore,
  input: EvaluateLoginRateLimitInput,
): LoginRateLimitEvaluation {
  const ipKey = normalizeRateLimitKey(input.ipKey);
  const accountKey = normalizeRateLimitKey(input.accountKey);
  const ipAccountKey = ipKey.length > 0 && accountKey.length > 0 ? `${ipKey}::${accountKey}` : '';
  const nowMs = input.nowMs;

  const ipBucket = readFreshBucket(store.byIp, ipKey, nowMs);
  const accountBucket = readFreshBucket(store.byAccount, accountKey, nowMs);
  const ipAccountBucket =
    store.byIpAccount !== undefined && ipAccountKey.length > 0
      ? readFreshBucket(store.byIpAccount, ipAccountKey, nowMs)
      : undefined;

  const ipLocked = ipBucket !== undefined && ipBucket.lockedUntilMs > nowMs;
  const accountLocked =
    (accountBucket !== undefined && accountBucket.lockedUntilMs > nowMs) ||
    (ipAccountBucket !== undefined && ipAccountBucket.lockedUntilMs > nowMs);

  const maxFailures = Math.max(
    ipBucket?.failureCount ?? 0,
    accountBucket?.failureCount ?? 0,
    ipAccountBucket?.failureCount ?? 0,
  );

  if (!ipLocked && !accountLocked) {
    return Object.freeze({
      allowed: true,
      httpStatus: 200,
      retryAfterSeconds: 0,
      failureCount: maxFailures,
      lockedScope: null,
    });
  }

  const lockedUntilMs = Math.max(
    ipLocked ? (ipBucket?.lockedUntilMs ?? 0) : 0,
    accountBucket !== undefined && accountBucket.lockedUntilMs > nowMs
      ? accountBucket.lockedUntilMs
      : 0,
    ipAccountBucket !== undefined && ipAccountBucket.lockedUntilMs > nowMs
      ? ipAccountBucket.lockedUntilMs
      : 0,
  );
  const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
  const lockedScope: 'ip' | 'account' | 'both' =
    ipLocked && accountLocked ? 'both' : ipLocked ? 'ip' : 'account';

  return Object.freeze({
    allowed: false,
    httpStatus: 429,
    errorCode: 'AUTH_RATE_LIMITED',
    retryAfterSeconds,
    failureCount: maxFailures,
    lockedScope,
    messagePtBr: `Muitas tentativas de acesso. Aguarde ${retryAfterSeconds}s e tente novamente.`,
  });
}

function recordBucketFailure(
  map: Map<string, LoginRateLimitBucket>,
  key: string,
  nowMs: number,
): void {
  if (key.length === 0) {
    return;
  }
  const existing = readFreshBucket(map, key, nowMs);
  const nextFailures = (existing?.failureCount ?? 0) + 1;
  const lockoutSec = computeProgressiveLockoutSeconds(nextFailures);
  const lockedUntilMs = lockoutSec > 0 ? nowMs + lockoutSec * 1000 : 0;
  map.set(
    key,
    Object.freeze({
      failureCount: nextFailures,
      lockedUntilMs,
      lastAttemptMs: nowMs,
    }),
  );
}

export function recordLoginAttempt(
  store: LoginRateLimitStore,
  input: RecordLoginAttemptInput,
): LoginRateLimitEvaluation {
  const ipKey = normalizeRateLimitKey(input.ipKey);
  const accountKey = normalizeRateLimitKey(input.accountKey);
  const ipAccountKey = ipKey.length > 0 && accountKey.length > 0 ? `${ipKey}::${accountKey}` : '';

  if (input.succeeded) {
    // SECURITY INVARIANT (AT-150): NEVER wipe store.byIp on login success —
    // otherwise an attacker could reset IP-level brute-force lockout using a dummy account.
    if (accountKey.length > 0) {
      store.byAccount.delete(accountKey);
    }
    if (ipAccountKey.length > 0 && store.byIpAccount !== undefined) {
      store.byIpAccount.delete(ipAccountKey);
    }
    return evaluateLoginRateLimit(store, {
      ipKey,
      accountKey,
      nowMs: input.nowMs,
    });
  }

  recordBucketFailure(store.byIp, ipKey, input.nowMs);
  recordBucketFailure(store.byAccount, accountKey, input.nowMs);
  if (ipAccountKey.length > 0 && store.byIpAccount !== undefined) {
    recordBucketFailure(store.byIpAccount, ipAccountKey, input.nowMs);
  }

  return evaluateLoginRateLimit(store, {
    ipKey,
    accountKey,
    nowMs: input.nowMs,
  });
}

// ---------------------------------------------------------------------------
// Section 5: Anti-DoS Body Limit & Production Fail-Closed Posture Guard
// ---------------------------------------------------------------------------

export type BodySizeValidationResult =
  | {
      readonly ok: true;
      readonly httpStatus: 200;
      readonly byteLength: number;
      readonly maxBytes: number;
    }
  | {
      readonly ok: false;
      readonly httpStatus: 400 | 413;
      readonly errorCode: 'INVALID_CONTENT_LENGTH' | 'PAYLOAD_TOO_LARGE';
      readonly byteLength: number;
      readonly maxBytes: number;
    };

export function validateRequestBodySizeBytes(
  byteLength: number,
  maxBytes: number = DEFAULT_MAX_JSON_BODY_BYTES,
): BodySizeValidationResult {
  const safeMax = Number.isFinite(maxBytes) && maxBytes > 0 ? Math.floor(maxBytes) : DEFAULT_MAX_JSON_BODY_BYTES;
  if (!Number.isFinite(byteLength) || byteLength < 0 || !Number.isInteger(byteLength)) {
    return Object.freeze({
      ok: false,
      httpStatus: 400,
      errorCode: 'INVALID_CONTENT_LENGTH',
      byteLength,
      maxBytes: safeMax,
    });
  }
  if (byteLength > safeMax) {
    return Object.freeze({
      ok: false,
      httpStatus: 413,
      errorCode: 'PAYLOAD_TOO_LARGE',
      byteLength,
      maxBytes: safeMax,
    });
  }
  return Object.freeze({
    ok: true,
    httpStatus: 200,
    byteLength,
    maxBytes: safeMax,
  });
}

export interface ProductionSecurityPostureInput {
  readonly nodeEnv: string;
  readonly authSecretLength: number;
  readonly selfIssuableRoles: readonly string[];
  readonly supabaseUrlConfigured: boolean;
  readonly turnstileConfigured: boolean;
}

export type ProductionSecurityViolationCode =
  | 'PRODUCTION_AUTH_SECRET_TOO_SHORT'
  | 'PRODUCTION_PRIVILEGED_ROLE_SELF_ISSUABLE';

export type ProductionSecurityWarningCode =
  | 'SUPABASE_URL_NOT_CONFIGURED'
  | 'TURNSTILE_BOT_PROTECTION_NOT_CONFIGURED'
  | 'DEV_EPHEMERAL_SECRET_ACTIVE';

export interface ProductionSecurityPostureResult {
  readonly ok: boolean;
  readonly failClosed: boolean;
  readonly environment: 'production' | 'non_production';
  readonly blockingViolations: readonly ProductionSecurityViolationCode[];
  readonly advisoryWarnings: readonly ProductionSecurityWarningCode[];
  readonly forbiddenSelfIssuableRolesFound: readonly string[];
  readonly summaryPtBr: string;
}

const PRIVILEGED_ROLE_SET: ReadonlySet<string> = new Set(PRIVILEGED_NON_SELF_ISSUABLE_ROLES);

export function evaluateProductionSecurityPosture(
  input: ProductionSecurityPostureInput,
): ProductionSecurityPostureResult {
  const isProduction =
    typeof input.nodeEnv === 'string' && input.nodeEnv.trim().toLowerCase() === 'production';

  const forbiddenSet = new Set<string>();
  for (let i = 0; i < input.selfIssuableRoles.length; i += 1) {
    const rawRole = input.selfIssuableRoles[i];
    if (typeof rawRole === 'string') {
      const normalizedRole = rawRole.trim().toLowerCase();
      if (PRIVILEGED_ROLE_SET.has(normalizedRole)) {
        forbiddenSet.add(normalizedRole);
      }
    }
  }
  const forbiddenSelfIssuableRolesFound = Object.freeze(Array.from(forbiddenSet));

  const secretLengthValid =
    Number.isFinite(input.authSecretLength) &&
    input.authSecretLength >= MIN_PRODUCTION_AUTH_SECRET_LENGTH;

  const blockingViolations: ProductionSecurityViolationCode[] = [];
  const advisoryWarnings: ProductionSecurityWarningCode[] = [];

  if (isProduction) {
    if (!secretLengthValid) {
      blockingViolations.push('PRODUCTION_AUTH_SECRET_TOO_SHORT');
    }
    if (forbiddenSelfIssuableRolesFound.length > 0) {
      blockingViolations.push('PRODUCTION_PRIVILEGED_ROLE_SELF_ISSUABLE');
    }
  } else if (!secretLengthValid) {
    advisoryWarnings.push('DEV_EPHEMERAL_SECRET_ACTIVE');
  }

  if (!input.supabaseUrlConfigured) {
    advisoryWarnings.push('SUPABASE_URL_NOT_CONFIGURED');
  }
  if (!input.turnstileConfigured) {
    advisoryWarnings.push('TURNSTILE_BOT_PROTECTION_NOT_CONFIGURED');
  }

  const ok = blockingViolations.length === 0;
  const failClosed = !ok;

  const summaryPtBr = failClosed
    ? `Bloqueio fail-closed em produção: ${blockingViolations.join(', ')}.`
    : isProduction
      ? 'Postura de segurança em produção aprovada (segredo >= 32 bytes e papéis owner/admin/technical_lead bloqueados para autoemissão).'
      : 'Ambiente não produtivo: verificações de postura registradas em modo informativo.';

  return Object.freeze({
    ok,
    failClosed,
    environment: isProduction ? 'production' : 'non_production',
    blockingViolations: Object.freeze(blockingViolations),
    advisoryWarnings: Object.freeze(advisoryWarnings),
    forbiddenSelfIssuableRolesFound,
    summaryPtBr,
  });
}
