// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-147).

/**
 * Pure, runtime-portable Two-Factor Authentication (2FA) & Step-Up Policy engine:
 *  - RFC 6238 TOTP & RFC 4226 HOTP using Web Crypto API HMAC-SHA1 (30s period, 6 digits default)
 *  - RFC 4648 Base32 secret generation (160-bit CSPRNG) & otpauth:// URI builder
 *  - Anti-replay monotonic time-step tracking with constant-time code comparison
 *  - One-time emergency recovery codes (8x XXXX-XXXX-XXXX, 60-bit entropy) storing ONLY salted SHA-256 digests
 *  - WebAuthn Passkey Relying Party policy descriptor (zero SMS / SIM-swap resistant)
 *  - Fail-closed Step-Up 2FA policy matrix keeping local free `ecbt-small` 100% zero-login
 *
 * Strictly zero Node-only module imports and zero browser-only global bindings —
 * identical behavior in browsers (Vite) and Node.js 22+.
 */

import {
  bytesToHexLower,
  constantTimeEqualStrings,
  sha256HexFromText,
  toOwnedArrayBuffer,
} from './cryptoCanonicalCore.ts';

export const DEFAULT_TOTP_PERIOD_SECONDS = 30 as const;
export const DEFAULT_TOTP_DIGITS = 6 as const;
export const DEFAULT_TOTP_WINDOW_STEPS = 1 as const;
export const DEFAULT_TOTP_SECRET_BYTES = 20 as const; // 160-bit per RFC 4226 §4 R6
export const MIN_TOTP_SECRET_BYTES = 16 as const; // 128-bit floor per RFC 4226 §4
export const MAX_TOTP_SECRET_BYTES = 64 as const;
export const DEFAULT_TOTP_ISSUER = 'ecbyts' as const;
export const DEFAULT_RECOVERY_CODE_COUNT = 8 as const;
export const RECOVERY_CODE_LENGTH = 12 as const;
export const RECOVERY_SALT_BYTES = 16 as const;
export const DEFAULT_STEP_UP_FRESHNESS_MINUTES = 10 as const;
export const MAX_STEP_UP_FRESHNESS_MINUTES = 60 as const;

const RECOVERY_HASH_DOMAIN_PREFIX = 'ecbt-zero.2fa-recovery.sha256/1.0.0:' as const;
const MAX_FUTURE_CLOCK_SKEW_MS = 30_000;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
// 32 unambiguous symbols (omits 0, 1, I, O) -> 5 bits per char, zero modulo bias.
const RECOVERY_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const ASCII_CONTROL_REGEX = /[\u0000-\u001f\u007f]/;
const ISO_TIMESTAMP_WITH_TZ_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;
const BASE32_PADDED_REGEX = /^[A-Z2-7]+(?:={1,6})?$/;

const BASE32_DECODE_TABLE: Int8Array = (() => {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < BASE32_ALPHABET.length; i += 1) {
    table[BASE32_ALPHABET.charCodeAt(i)] = i;
  }
  return table;
})();

const RECOVERY_CHAR_SET: ReadonlySet<string> = new Set(RECOVERY_CODE_ALPHABET.split(''));

export type TwoFactorAuthErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_BASE32_SECRET'
  | 'INVALID_SECRET_LENGTH'
  | 'INVALID_TOTP_PARAMETER'
  | 'INVALID_COUNTER'
  | 'INVALID_OTPAUTH_ACCOUNT'
  | 'INVALID_RECOVERY_OPTION';

export class TwoFactorAuthError extends Error {
  readonly code: TwoFactorAuthErrorCode;

  constructor(code: TwoFactorAuthErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'TwoFactorAuthError';
    this.code = code;
  }
}

export type TotpDigits = 6 | 7 | 8;

export interface GenerateTotpSecretOptions {
  readonly byteLength?: number;
  readonly deterministicSeedBytes?: Uint8Array;
}

export interface ComputeTotpCodeInput {
  readonly secretBase32: string;
  readonly timestampMs: number;
  readonly periodSeconds?: number;
  readonly digits?: TotpDigits;
  readonly t0UnixSeconds?: number;
}

export interface VerifyTotpCodeInput {
  readonly secretBase32: string;
  readonly code: string;
  readonly timestampMs: number;
  readonly windowSteps?: number;
  readonly periodSeconds?: number;
  readonly digits?: TotpDigits;
  readonly t0UnixSeconds?: number;
  readonly lastAcceptedStep?: number | null;
}

export type VerifyTotpRejectionReason =
  | 'INVALID_FORMAT'
  | 'INVALID_SECRET'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_LAST_ACCEPTED_STEP'
  | 'CODE_MISMATCH'
  | 'REPLAYED_TIME_STEP';

export interface VerifyTotpCodeResult {
  readonly valid: boolean;
  readonly matchedStep: number | null;
  readonly deltaSteps: number | null;
  readonly nextLastAcceptedStep: number | null;
  readonly reason?: VerifyTotpRejectionReason;
}

export interface BuildOtpAuthUriInput {
  readonly accountName: string;
  readonly secretBase32: string;
  readonly issuer?: string;
  readonly digits?: TotpDigits;
  readonly periodSeconds?: number;
}

export interface RecoveryCodeRecord {
  readonly codeId: string;
  readonly codeHashSha256: string;
  readonly saltHex?: string;
  readonly consumedAtIso: string | null;
}

export interface GeneratedRecoveryCodeSet {
  /** Displayed ONCE to the user on activation; NEVER persisted in storedRecords. */
  readonly plaintextCodesOnce: readonly string[];
  /** Per-user CSPRNG salt hex used to derive salted SHA-256 recovery code hashes. */
  readonly saltHex: string;
  /** Persistence-safe records storing ONLY salted SHA-256 hashes (zero plaintext). */
  readonly storedRecords: readonly RecoveryCodeRecord[];
  readonly createdAtIso: string;
}

export interface GenerateRecoveryCodesOptions {
  readonly count?: number;
  readonly createdAtIso?: string;
  readonly saltHex?: string;
  readonly deterministicSeedBytes?: Uint8Array;
}

export interface ConsumeRecoveryCodeInput {
  readonly storedRecords: readonly RecoveryCodeRecord[];
  readonly candidateCode: string;
  readonly consumedAtIso: string;
  readonly saltHex?: string;
}

export type RecoveryCodeRejectionReason =
  | 'INVALID_FORMAT'
  | 'CODE_NOT_FOUND'
  | 'CODE_ALREADY_CONSUMED';

export interface ConsumeRecoveryCodeResult {
  readonly valid: boolean;
  readonly matchedCodeId: string | null;
  readonly remainingUnusedCount: number;
  readonly updatedRecords: readonly RecoveryCodeRecord[];
  readonly reason?: RecoveryCodeRejectionReason;
}

export type PasskeyAuthenticatorAttachment = 'platform' | 'cross-platform';

export interface PasskeyRelyingPartyPolicy {
  readonly rpId: 'ecbyts.com';
  readonly rpName: 'ecbyts';
  readonly allowedOrigins: readonly string[];
  readonly userVerification: 'required';
  readonly residentKey: 'preferred';
  readonly attestation: 'none';
  readonly supportedAttachments: readonly PasskeyAuthenticatorAttachment[];
  readonly defaultAttachment: PasskeyAuthenticatorAttachment;
  readonly pubKeyCredAlgIds: readonly number[];
  readonly timeoutMs: number;
  readonly smsFallbackAllowed: false;
  readonly voiceFallbackAllowed: false;
}

export interface PasskeyRegistrationDescriptorInput {
  readonly userId: string;
  readonly userName: string;
  readonly userDisplayName: string;
  readonly challengeBase64Url: string;
  readonly authenticatorAttachment?: PasskeyAuthenticatorAttachment;
}

export interface PasskeyRegistrationDescriptor {
  readonly rp: {
    readonly id: 'ecbyts.com';
    readonly name: 'ecbyts';
  };
  readonly user: {
    readonly id: string;
    readonly name: string;
    readonly displayName: string;
  };
  readonly challengeBase64Url: string;
  readonly pubKeyCredParams: readonly { readonly type: 'public-key'; readonly alg: number }[];
  readonly timeout: number;
  readonly attestation: 'none';
  readonly authenticatorSelection: {
    readonly authenticatorAttachment: PasskeyAuthenticatorAttachment;
    readonly residentKey: 'preferred';
    readonly userVerification: 'required';
  };
}

export const PASSKEY_RP_POLICY: PasskeyRelyingPartyPolicy = Object.freeze({
  rpId: 'ecbyts.com',
  rpName: 'ecbyts',
  allowedOrigins: Object.freeze(['https://ecbyts.com', 'https://www.ecbyts.com']),
  userVerification: 'required',
  residentKey: 'preferred',
  attestation: 'none',
  supportedAttachments: Object.freeze(['platform', 'cross-platform'] as const),
  defaultAttachment: 'platform',
  pubKeyCredAlgIds: Object.freeze([-7, -257]),
  timeoutMs: 60_000,
  smsFallbackAllowed: false,
  voiceFallbackAllowed: false,
});

export const STEP_UP_ACTION_KINDS = [
  'free_local_studio',
  'standard_user_login',
  'enterprise_org_member',
  'rt_human_judgment_lock',
  'iso14021_seal_sign',
  'prize_payout_release',
  'bank_or_pix_change',
  'lgpd_account_delete',
  'admin_backoffice_action',
] as const;

export type StepUpActionKind = (typeof STEP_UP_ACTION_KINDS)[number];

export type StepUp2faRequirementLevel =
  | 'never_required'
  | 'optional_recommended'
  | 'org_policy_enforced'
  | 'mandatory_step_up';

export interface StepUp2faPolicyEntry {
  readonly action: StepUpActionKind;
  readonly requirement: StepUp2faRequirementLevel;
  readonly labelPtBr: string;
  readonly rationalePtBr: string;
  readonly defaultMaxFreshnessMinutes: number | null;
  readonly requiresAuthenticatedSession: boolean;
  readonly allowsSms: false;
}

export const STEP_UP_2FA_POLICY_CATALOG: Readonly<Record<StepUpActionKind, StepUp2faPolicyEntry>> =
  Object.freeze({
    free_local_studio: Object.freeze({
      action: 'free_local_studio',
      requirement: 'never_required',
      labelPtBr: 'Estúdio local grátis (ecbt-small no navegador)',
      rationalePtBr:
        'Uso local 100% livre, sem login, sem cartão e sem 2FA para modelar, simular e exportar arquivos .ecbt.',
      defaultMaxFreshnessMinutes: null,
      requiresAuthenticatedSession: false,
      allowsSms: false,
    }),
    standard_user_login: Object.freeze({
      action: 'standard_user_login',
      requirement: 'optional_recommended',
      labelPtBr: 'Entrada padrão na conta em nuvem',
      rationalePtBr:
        '2FA opcional e recomendado via app autenticador (TOTP) ou passkey, sem dependência de SMS.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    enterprise_org_member: Object.freeze({
      action: 'enterprise_org_member',
      requirement: 'org_policy_enforced',
      labelPtBr: 'Membro de organização corporativa (Enterprise)',
      rationalePtBr:
        'Aplicado quando a organização exige 2FA obrigatório para acesso dos seus membros.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    rt_human_judgment_lock: Object.freeze({
      action: 'rt_human_judgment_lock',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Julgamento humano do Responsável Técnico (RT)',
      rationalePtBr:
        'Empreendimentos com impacto ambiental ou humano só avançam com julgamento humano autenticado em 2FA recente.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    iso14021_seal_sign: Object.freeze({
      action: 'iso14021_seal_sign',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Assinatura de selo e autodeclaração ISO 14021',
      rationalePtBr:
        'Assinatura de autodeclaração ambiental de primeira parte (ISO 14021) exige 2FA recente.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    prize_payout_release: Object.freeze({
      action: 'prize_payout_release',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Liberação de saque e premiação (/prize)',
      rationalePtBr:
        'Liberação de desembolso de premiação exige verificação 2FA recente para evitar fraude financeira.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    bank_or_pix_change: Object.freeze({
      action: 'bank_or_pix_change',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Alteração de dados bancários ou chave Pix',
      rationalePtBr:
        'Mudança de conta bancária ou chave Pix exige 2FA recente contra sequestro de conta.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    lgpd_account_delete: Object.freeze({
      action: 'lgpd_account_delete',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Exclusão definitiva de conta (LGPD)',
      rationalePtBr:
        'Eliminação definitiva de conta do titular exige confirmação 2FA recente (preservando custódia legal obrigatória).',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
    admin_backoffice_action: Object.freeze({
      action: 'admin_backoffice_action',
      requirement: 'mandatory_step_up',
      labelPtBr: 'Ação administrativa de backoffice (Admin)',
      rationalePtBr:
        'Operações privilegiadas de administração exigem Step-Up 2FA recente a cada janela curta.',
      defaultMaxFreshnessMinutes: DEFAULT_STEP_UP_FRESHNESS_MINUTES,
      requiresAuthenticatedSession: true,
      allowsSms: false,
    }),
  });

export interface EvaluateStepUp2faInput {
  readonly action: StepUpActionKind;
  readonly userHas2faEnabled: boolean;
  readonly stepUpVerifiedAtIso?: string | null;
  readonly nowIso: string;
  readonly maxFreshnessMinutes?: number;
  readonly orgRequires2fa?: boolean;
}

export type StepUp2faErrorCode =
  | 'ENROLL_2FA_FIRST'
  | 'STEP_UP_2FA_REQUIRED'
  | 'STEP_UP_2FA_EXPIRED';

export interface EvaluateStepUp2faResult {
  readonly allowed: boolean;
  readonly action: StepUpActionKind;
  readonly requirement: StepUp2faRequirementLevel;
  readonly stepUpRequired: boolean;
  readonly remainingFreshnessSeconds: number | null;
  readonly errorCode?: StepUp2faErrorCode;
  readonly messagePtBr: string;
}

// ---------------------------------------------------------------------------
// Internal Crypto & Parsing Helpers
// ---------------------------------------------------------------------------

function requireWebCrypto(): Crypto {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj === undefined || cryptoObj.subtle === undefined) {
    throw new TwoFactorAuthError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Web Crypto API (globalThis.crypto.subtle) is unavailable in this runtime.',
    );
  }
  return cryptoObj;
}

function parseStrictIsoTimestampMs(iso: string): number | null {
  if (typeof iso !== 'string') {
    return null;
  }
  const match = ISO_TIMESTAMP_WITH_TZ_REGEX.exec(iso);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tz = match[8] ?? '';

  if (
    !Number.isInteger(year) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  if (tz !== 'Z') {
    const tzHour = Number(tz.slice(1, 3));
    const tzMin = Number(tz.slice(4, 6));
    if (tzHour > 23 || tzMin > 59) {
      return null;
    }
  }

  // Reject JavaScript Date calendar rollover (e.g. 2026-02-31 -> 2026-03-03).
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function encodeUint64BigEndian(counter: bigint): Uint8Array {
  if (counter < 0n || counter > 0xffffffffffffffffn) {
    throw new TwoFactorAuthError(
      'INVALID_COUNTER',
      'HOTP/TOTP counter must be a 64-bit unsigned integer.',
    );
  }
  const out = new Uint8Array(8);
  let remaining = counter;
  for (let i = 7; i >= 0; i -= 1) {
    out[i] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }
  return out;
}

function validateTotpDigits(digits: number): TotpDigits {
  if (digits !== 6 && digits !== 7 && digits !== 8) {
    throw new TwoFactorAuthError(
      'INVALID_TOTP_PARAMETER',
      `TOTP digits must be 6, 7, or 8; received ${String(digits)}.`,
    );
  }
  return digits;
}

function validatePeriodSeconds(periodSeconds: number): number {
  if (!Number.isInteger(periodSeconds) || periodSeconds < 1 || periodSeconds > 300) {
    throw new TwoFactorAuthError(
      'INVALID_TOTP_PARAMETER',
      `TOTP periodSeconds must be an integer between 1 and 300; received ${String(periodSeconds)}.`,
    );
  }
  return periodSeconds;
}

async function hmacSha1Bytes(secretBytes: Uint8Array, messageBytes: Uint8Array): Promise<Uint8Array> {
  const { subtle } = requireWebCrypto();
  const key = await subtle.importKey(
    'raw',
    toOwnedArrayBuffer(secretBytes),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const signatureBuffer = await subtle.sign('HMAC', key, toOwnedArrayBuffer(messageBytes));
  return new Uint8Array(signatureBuffer);
}

// ---------------------------------------------------------------------------
// Section 1: RFC 4648 Base32 Encoding / Decoding & Secret Generation
// ---------------------------------------------------------------------------

export function encodeBase32(bytes: Uint8Array): string {
  if (bytes.length === 0) {
    return '';
  }
  let output = '';
  let buffer = 0;
  let bitsInBuffer = 0;

  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte === undefined) {
      continue;
    }
    buffer = (buffer << 8) | byte;
    bitsInBuffer += 8;
    while (bitsInBuffer >= 5) {
      bitsInBuffer -= 5;
      const index = (buffer >>> bitsInBuffer) & 0x1f;
      output += BASE32_ALPHABET[index] ?? '';
    }
    buffer &= (1 << bitsInBuffer) - 1;
  }

  if (bitsInBuffer > 0) {
    const index = (buffer << (5 - bitsInBuffer)) & 0x1f;
    output += BASE32_ALPHABET[index] ?? '';
  }

  return output;
}

export function decodeBase32(secretBase32: string): Uint8Array {
  if (typeof secretBase32 !== 'string') {
    throw new TwoFactorAuthError('INVALID_BASE32_SECRET', 'Base32 secret must be a string.');
  }

  const normalized = secretBase32.replace(/[\s-]+/g, '').toUpperCase();
  if (normalized.length === 0) {
    return new Uint8Array(0);
  }

  if (!BASE32_PADDED_REGEX.test(normalized)) {
    throw new TwoFactorAuthError(
      'INVALID_BASE32_SECRET',
      'Base32 secret contains invalid characters or misplaced padding.',
    );
  }

  if (normalized.includes('=') && normalized.length % 8 !== 0) {
    throw new TwoFactorAuthError(
      'INVALID_BASE32_SECRET',
      'Padded Base32 secret length must be a multiple of 8.',
    );
  }

  const unpadded = normalized.replace(/=+$/, '');
  const remainder = unpadded.length % 8;
  if (remainder === 1 || remainder === 3 || remainder === 6) {
    throw new TwoFactorAuthError(
      'INVALID_BASE32_SECRET',
      `Invalid unpadded Base32 length (${unpadded.length}).`,
    );
  }

  const byteLength = Math.floor((unpadded.length * 5) / 8);
  const output = new Uint8Array(byteLength);
  let buffer = 0;
  let bitsInBuffer = 0;
  let writePos = 0;

  for (let i = 0; i < unpadded.length; i += 1) {
    const code = unpadded.charCodeAt(i);
    const value = code < 128 ? (BASE32_DECODE_TABLE[code] ?? -1) : -1;
    if (value < 0) {
      throw new TwoFactorAuthError(
        'INVALID_BASE32_SECRET',
        `Invalid Base32 character at position ${i}.`,
      );
    }
    buffer = (buffer << 5) | value;
    bitsInBuffer += 5;
    if (bitsInBuffer >= 8) {
      bitsInBuffer -= 8;
      output[writePos] = (buffer >>> bitsInBuffer) & 0xff;
      writePos += 1;
      buffer &= (1 << bitsInBuffer) - 1;
    }
  }

  if (bitsInBuffer > 0 && (buffer & ((1 << bitsInBuffer) - 1)) !== 0) {
    throw new TwoFactorAuthError(
      'INVALID_BASE32_SECRET',
      'Non-zero trailing bits in Base32 secret.',
    );
  }

  return output;
}

export function generateBase32TotpSecret(options?: GenerateTotpSecretOptions): string {
  const requestedByteLength = options?.byteLength ?? DEFAULT_TOTP_SECRET_BYTES;
  if (
    !Number.isInteger(requestedByteLength) ||
    requestedByteLength < MIN_TOTP_SECRET_BYTES ||
    requestedByteLength > MAX_TOTP_SECRET_BYTES
  ) {
    throw new TwoFactorAuthError(
      'INVALID_SECRET_LENGTH',
      `TOTP secret byte length must be an integer between ${MIN_TOTP_SECRET_BYTES} and ${MAX_TOTP_SECRET_BYTES}.`,
    );
  }

  if (options?.deterministicSeedBytes !== undefined) {
    const seed = options.deterministicSeedBytes;
    if (seed.length < MIN_TOTP_SECRET_BYTES || seed.length > MAX_TOTP_SECRET_BYTES) {
      throw new TwoFactorAuthError(
        'INVALID_SECRET_LENGTH',
        `Deterministic TOTP seed must have between ${MIN_TOTP_SECRET_BYTES} and ${MAX_TOTP_SECRET_BYTES} bytes.`,
      );
    }
    if (options.byteLength !== undefined && seed.length !== options.byteLength) {
      throw new TwoFactorAuthError(
        'INVALID_SECRET_LENGTH',
        `Deterministic seed length (${seed.length}) does not match byteLength (${options.byteLength}).`,
      );
    }
    const copy = new Uint8Array(seed.length);
    copy.set(seed);
    return encodeBase32(copy);
  }

  const cryptoObj = requireWebCrypto();
  const randomBytes = new Uint8Array(requestedByteLength);
  cryptoObj.getRandomValues(randomBytes);
  return encodeBase32(randomBytes);
}

// ---------------------------------------------------------------------------
// Section 2: RFC 4226 HOTP & RFC 6238 TOTP (HMAC-SHA1 WebCrypto)
// ---------------------------------------------------------------------------

export function computeTotpTimeStep(
  timestampMs: number,
  periodSeconds: number = DEFAULT_TOTP_PERIOD_SECONDS,
  t0UnixSeconds = 0,
): number {
  const validatedPeriod = validatePeriodSeconds(periodSeconds);
  if (!Number.isFinite(timestampMs) || !Number.isFinite(t0UnixSeconds)) {
    throw new TwoFactorAuthError(
      'INVALID_TOTP_PARAMETER',
      'timestampMs and t0UnixSeconds must be finite numbers.',
    );
  }
  const unixSeconds = Math.floor(timestampMs / 1000);
  const deltaSeconds = unixSeconds - Math.floor(t0UnixSeconds);
  if (deltaSeconds < 0) {
    throw new TwoFactorAuthError(
      'INVALID_COUNTER',
      'Timestamp precedes TOTP epoch t0UnixSeconds.',
    );
  }
  return Math.floor(deltaSeconds / validatedPeriod);
}

export async function computeHotpCode(
  secretBytes: Uint8Array,
  counter: number | bigint,
  digits: TotpDigits = DEFAULT_TOTP_DIGITS,
): Promise<string> {
  if (secretBytes.length === 0) {
    throw new TwoFactorAuthError('INVALID_BASE32_SECRET', 'HOTP secret must not be empty.');
  }
  const validatedDigits = validateTotpDigits(digits);
  const counterBigInt =
    typeof counter === 'bigint'
      ? counter
      : Number.isSafeInteger(counter) && counter >= 0
        ? BigInt(counter)
        : (() => {
            throw new TwoFactorAuthError(
              'INVALID_COUNTER',
              'HOTP numeric counter must be a non-negative safe integer.',
            );
          })();

  const counterBytes = encodeUint64BigEndian(counterBigInt);
  const mac = await hmacSha1Bytes(secretBytes, counterBytes);
  const lastByte = mac[mac.length - 1];
  if (lastByte === undefined || mac.length < 20) {
    throw new TwoFactorAuthError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Unexpected HMAC-SHA1 output length.',
    );
  }

  const offset = lastByte & 0x0f;
  const b0 = mac[offset] ?? 0;
  const b1 = mac[offset + 1] ?? 0;
  const b2 = mac[offset + 2] ?? 0;
  const b3 = mac[offset + 3] ?? 0;

  const binaryCode =
    (((b0 & 0x7f) << 24) | ((b1 & 0xff) << 16) | ((b2 & 0xff) << 8) | (b3 & 0xff)) >>> 0;
  const modulo = 10 ** validatedDigits;
  return (binaryCode % modulo).toString(10).padStart(validatedDigits, '0');
}

export async function computeTotpCode(input: ComputeTotpCodeInput): Promise<string> {
  const digits = validateTotpDigits(input.digits ?? DEFAULT_TOTP_DIGITS);
  const periodSeconds = validatePeriodSeconds(input.periodSeconds ?? DEFAULT_TOTP_PERIOD_SECONDS);
  const t0UnixSeconds = input.t0UnixSeconds ?? 0;
  const secretBytes = decodeBase32(input.secretBase32);
  if (secretBytes.length === 0) {
    throw new TwoFactorAuthError('INVALID_BASE32_SECRET', 'TOTP secret cannot be empty.');
  }
  const step = computeTotpTimeStep(input.timestampMs, periodSeconds, t0UnixSeconds);
  return computeHotpCode(secretBytes, step, digits);
}

export async function verifyTotpCode(input: VerifyTotpCodeInput): Promise<VerifyTotpCodeResult> {
  if (
    input.lastAcceptedStep !== undefined &&
    input.lastAcceptedStep !== null &&
    (typeof input.lastAcceptedStep !== 'number' ||
      !Number.isSafeInteger(input.lastAcceptedStep) ||
      input.lastAcceptedStep < 0)
  ) {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: null,
      reason: 'INVALID_LAST_ACCEPTED_STEP',
    };
  }

  const previousAccepted =
    input.lastAcceptedStep !== undefined && input.lastAcceptedStep !== null
      ? input.lastAcceptedStep
      : null;

  const digits = validateTotpDigits(input.digits ?? DEFAULT_TOTP_DIGITS);
  const periodSeconds = validatePeriodSeconds(input.periodSeconds ?? DEFAULT_TOTP_PERIOD_SECONDS);
  const windowSteps = input.windowSteps ?? DEFAULT_TOTP_WINDOW_STEPS;
  if (!Number.isInteger(windowSteps) || windowSteps < 0 || windowSteps > 2) {
    throw new TwoFactorAuthError(
      'INVALID_TOTP_PARAMETER',
      'windowSteps must be an integer between 0 and 2.',
    );
  }

  const normalizedCode = typeof input.code === 'string' ? input.code.replace(/\s+/g, '') : '';
  if (normalizedCode.length !== digits || !/^\d+$/.test(normalizedCode)) {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'INVALID_FORMAT',
    };
  }

  let secretBytes: Uint8Array;
  try {
    secretBytes = decodeBase32(input.secretBase32);
  } catch {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'INVALID_SECRET',
    };
  }
  if (secretBytes.length < MIN_TOTP_SECRET_BYTES) {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'INVALID_SECRET',
    };
  }

  let currentStep: number;
  try {
    currentStep = computeTotpTimeStep(
      input.timestampMs,
      periodSeconds,
      input.t0UnixSeconds ?? 0,
    );
  } catch {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'INVALID_TIMESTAMP',
    };
  }

  // Evaluate the entire window without early break to avoid leaking matched step via timing.
  let matchedStep: number | null = null;
  let matchedDelta: number | null = null;

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) {
      continue;
    }
    const expectedCode = await computeHotpCode(secretBytes, candidateStep, digits);
    if (constantTimeEqualStrings(normalizedCode, expectedCode)) {
      matchedStep = candidateStep;
      matchedDelta = delta;
    }
  }

  if (matchedStep === null || matchedDelta === null) {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'CODE_MISMATCH',
    };
  }

  // RFC 6238 §5.2 anti-replay: reject current or earlier already-accepted steps monotonically.
  if (previousAccepted !== null && matchedStep <= previousAccepted) {
    return {
      valid: false,
      matchedStep: null,
      deltaSteps: null,
      nextLastAcceptedStep: previousAccepted,
      reason: 'REPLAYED_TIME_STEP',
    };
  }

  return {
    valid: true,
    matchedStep,
    deltaSteps: matchedDelta,
    nextLastAcceptedStep: matchedStep,
  };
}

export function buildOtpAuthUri(input: BuildOtpAuthUriInput): string {
  const issuer = (input.issuer ?? DEFAULT_TOTP_ISSUER).trim();
  const accountName = input.accountName.trim();
  const digits = validateTotpDigits(input.digits ?? DEFAULT_TOTP_DIGITS);
  const periodSeconds = validatePeriodSeconds(input.periodSeconds ?? DEFAULT_TOTP_PERIOD_SECONDS);

  if (issuer.length === 0 || issuer.includes(':') || ASCII_CONTROL_REGEX.test(issuer)) {
    throw new TwoFactorAuthError(
      'INVALID_OTPAUTH_ACCOUNT',
      'TOTP issuer must be non-empty and must not contain ":" or control characters.',
    );
  }
  if (accountName.length === 0 || ASCII_CONTROL_REGEX.test(accountName)) {
    throw new TwoFactorAuthError(
      'INVALID_OTPAUTH_ACCOUNT',
      'TOTP accountName must be non-empty and must not contain control characters.',
    );
  }

  const secretBytes = decodeBase32(input.secretBase32);
  if (secretBytes.length < MIN_TOTP_SECRET_BYTES) {
    throw new TwoFactorAuthError(
      'INVALID_SECRET_LENGTH',
      `TOTP secret must contain at least ${MIN_TOTP_SECRET_BYTES} bytes.`,
    );
  }
  const canonicalSecret = encodeBase32(secretBytes);

  const encodedIssuer = encodeURIComponent(issuer);
  const encodedAccount = encodeURIComponent(accountName);
  return (
    `otpauth://totp/${encodedIssuer}:${encodedAccount}` +
    `?secret=${canonicalSecret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=${digits}&period=${periodSeconds}`
  );
}

// ---------------------------------------------------------------------------
// Section 3: One-Time Emergency Recovery Codes (Salted SHA-256 Hash-Only Storage)
// ---------------------------------------------------------------------------

const RECOVERY_SALT_HEX_REGEX = /^[0-9a-fA-F]{16,128}$/;

function normalizeRecoveryCode(rawCode: string, allowLegacyEightChar = false): string | null {
  if (typeof rawCode !== 'string') {
    return null;
  }
  const stripped = rawCode.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (stripped.length !== RECOVERY_CODE_LENGTH && !(allowLegacyEightChar && stripped.length === 8)) {
    return null;
  }
  for (let i = 0; i < stripped.length; i += 1) {
    const ch = stripped[i];
    if (ch === undefined || !RECOVERY_CHAR_SET.has(ch)) {
      return null;
    }
  }
  if (stripped.length === 8) {
    return `${stripped.slice(0, 4)}-${stripped.slice(4, 8)}`;
  }
  return `${stripped.slice(0, 4)}-${stripped.slice(4, 8)}-${stripped.slice(8, 12)}`;
}

export async function hashRecoveryCode(code: string, saltHex?: string): Promise<string> {
  const canonicalCode = normalizeRecoveryCode(code, true);
  if (canonicalCode === null) {
    throw new TwoFactorAuthError(
      'INVALID_RECOVERY_OPTION',
      'Recovery code must match XXXX-XXXX-XXXX (or legacy XXXX-XXXX) unambiguous alphabet.',
    );
  }
  if (saltHex !== undefined && saltHex.trim().length > 0) {
    const trimmedSalt = saltHex.trim();
    if (trimmedSalt.length % 2 !== 0 || !RECOVERY_SALT_HEX_REGEX.test(trimmedSalt)) {
      throw new TwoFactorAuthError(
        'INVALID_RECOVERY_OPTION',
        'Recovery saltHex must be an even-length hexadecimal string (16..128 hex chars).',
      );
    }
    return sha256HexFromText(
      `${RECOVERY_HASH_DOMAIN_PREFIX}salted:${trimmedSalt.toLowerCase()}:${canonicalCode}`,
    );
  }
  return sha256HexFromText(`${RECOVERY_HASH_DOMAIN_PREFIX}${canonicalCode}`);
}

function formatCodeFromTwelveBytes(bytes: Uint8Array, offset: number): string {
  let raw = '';
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i += 1) {
    const byte = bytes[offset + i] ?? 0;
    raw += RECOVERY_CODE_ALPHABET[byte & 0x1f] ?? '2';
  }
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export async function generateRecoveryCodes(
  options?: GenerateRecoveryCodesOptions,
): Promise<GeneratedRecoveryCodeSet> {
  const count = options?.count ?? DEFAULT_RECOVERY_CODE_COUNT;
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    throw new TwoFactorAuthError(
      'INVALID_RECOVERY_OPTION',
      'Recovery code count must be an integer between 1 and 20.',
    );
  }

  const createdAtIso = options?.createdAtIso ?? new Date().toISOString();
  if (parseStrictIsoTimestampMs(createdAtIso) === null) {
    throw new TwoFactorAuthError(
      'INVALID_RECOVERY_OPTION',
      'createdAtIso must be a valid ISO-8601 timestamp with timezone.',
    );
  }

  let saltHex: string;
  if (options?.saltHex !== undefined) {
    const trimmedSalt = options.saltHex.trim();
    if (
      trimmedSalt.length < RECOVERY_SALT_BYTES * 2 ||
      trimmedSalt.length % 2 !== 0 ||
      !RECOVERY_SALT_HEX_REGEX.test(trimmedSalt)
    ) {
      throw new TwoFactorAuthError(
        'INVALID_RECOVERY_OPTION',
        `Recovery saltHex must be at least ${RECOVERY_SALT_BYTES * 2} even-length hexadecimal characters.`,
      );
    }
    saltHex = trimmedSalt.toLowerCase();
  } else if (options?.deterministicSeedBytes !== undefined) {
    const fullSaltHash = await sha256HexFromText(
      `ecbt-zero.2fa-recovery-det-salt/1.0.0:${bytesToHexLower(options.deterministicSeedBytes)}`,
    );
    saltHex = fullSaltHash.slice(0, RECOVERY_SALT_BYTES * 2);
  } else {
    const cryptoObj = requireWebCrypto();
    const randomSaltBytes = new Uint8Array(RECOVERY_SALT_BYTES);
    cryptoObj.getRandomValues(randomSaltBytes);
    saltHex = bytesToHexLower(randomSaltBytes);
  }

  const plaintextCodes: string[] = [];
  const seen = new Set<string>();

  if (options?.deterministicSeedBytes !== undefined) {
    const seed = options.deterministicSeedBytes;
    const requiredBytes = count * RECOVERY_CODE_LENGTH;
    if (seed.length < requiredBytes) {
      throw new TwoFactorAuthError(
        'INVALID_RECOVERY_OPTION',
        `Deterministic seed requires at least ${requiredBytes} bytes for ${count} codes.`,
      );
    }
    for (let i = 0; i < count; i += 1) {
      const code = formatCodeFromTwelveBytes(seed, i * RECOVERY_CODE_LENGTH);
      if (seen.has(code)) {
        throw new TwoFactorAuthError(
          'INVALID_RECOVERY_OPTION',
          'Deterministic seed generated duplicate recovery codes.',
        );
      }
      seen.add(code);
      plaintextCodes.push(code);
    }
  } else {
    const cryptoObj = requireWebCrypto();
    const batchBytes = new Uint8Array(RECOVERY_CODE_LENGTH);
    let attempts = 0;
    const maxAttempts = count * 16;
    while (plaintextCodes.length < count && attempts < maxAttempts) {
      attempts += 1;
      cryptoObj.getRandomValues(batchBytes);
      const code = formatCodeFromTwelveBytes(batchBytes, 0);
      if (!seen.has(code)) {
        seen.add(code);
        plaintextCodes.push(code);
      }
    }
    if (plaintextCodes.length < count) {
      throw new TwoFactorAuthError(
        'INVALID_RECOVERY_OPTION',
        'Unable to generate unique recovery codes.',
      );
    }
  }

  const storedRecords: RecoveryCodeRecord[] = [];
  for (let i = 0; i < plaintextCodes.length; i += 1) {
    const code = plaintextCodes[i];
    if (code === undefined) {
      continue;
    }
    const codeHashSha256 = await hashRecoveryCode(code, saltHex);
    storedRecords.push(
      Object.freeze({
        codeId: `rec-${String(i + 1).padStart(2, '0')}`,
        codeHashSha256,
        saltHex,
        consumedAtIso: null,
      }),
    );
  }

  return Object.freeze({
    plaintextCodesOnce: Object.freeze(plaintextCodes),
    saltHex,
    storedRecords: Object.freeze(storedRecords),
    createdAtIso,
  });
}

export async function consumeRecoveryCode(
  input: ConsumeRecoveryCodeInput,
): Promise<ConsumeRecoveryCodeResult> {
  const unusedCountBefore = input.storedRecords.filter((rec) => rec.consumedAtIso === null).length;

  const allowLegacy =
    input.saltHex === undefined &&
    input.storedRecords.some((rec) => rec.saltHex === undefined);
  const canonicalCode = normalizeRecoveryCode(input.candidateCode, allowLegacy);
  if (canonicalCode === null || parseStrictIsoTimestampMs(input.consumedAtIso) === null) {
    return {
      valid: false,
      matchedCodeId: null,
      remainingUnusedCount: unusedCountBefore,
      updatedRecords: input.storedRecords,
      reason: 'INVALID_FORMAT',
    };
  }

  const hashBySalt = new Map<string, string>();
  const computeCandidateHash = async (effectiveSalt?: string): Promise<string> => {
    const key = effectiveSalt?.trim().toLowerCase() ?? '';
    const cached = hashBySalt.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const digest = await hashRecoveryCode(canonicalCode, key.length > 0 ? key : undefined);
    hashBySalt.set(key, digest);
    return digest;
  };

  // Full constant-time scan over every record without early exit.
  let matchedIndex = -1;
  for (let i = 0; i < input.storedRecords.length; i += 1) {
    const record = input.storedRecords[i];
    if (record === undefined) {
      continue;
    }
    let candidateHash: string;
    try {
      candidateHash = await computeCandidateHash(record.saltHex ?? input.saltHex);
    } catch {
      continue;
    }
    if (constantTimeEqualStrings(record.codeHashSha256, candidateHash)) {
      matchedIndex = i;
    }
  }

  if (matchedIndex < 0) {
    return {
      valid: false,
      matchedCodeId: null,
      remainingUnusedCount: unusedCountBefore,
      updatedRecords: input.storedRecords,
      reason: 'CODE_NOT_FOUND',
    };
  }

  const matchedRecord = input.storedRecords[matchedIndex];
  if (matchedRecord === undefined || matchedRecord.consumedAtIso !== null) {
    return {
      valid: false,
      matchedCodeId: null,
      remainingUnusedCount: unusedCountBefore,
      updatedRecords: input.storedRecords,
      reason: 'CODE_ALREADY_CONSUMED',
    };
  }

  const updatedRecords = input.storedRecords.map((record, index) =>
    index === matchedIndex
      ? Object.freeze({
          codeId: record.codeId,
          codeHashSha256: record.codeHashSha256,
          ...(record.saltHex !== undefined ? { saltHex: record.saltHex } : {}),
          consumedAtIso: input.consumedAtIso,
        })
      : record,
  );

  return {
    valid: true,
    matchedCodeId: matchedRecord.codeId,
    remainingUnusedCount: Math.max(0, unusedCountBefore - 1),
    updatedRecords: Object.freeze(updatedRecords),
  };
}

// ---------------------------------------------------------------------------
// Section 4: WebAuthn Passkey Policy Helpers
// ---------------------------------------------------------------------------

export function isWebAuthnPasskeySupportedInRuntime(): boolean {
  const scope = globalThis as { readonly PublicKeyCredential?: unknown };
  return typeof scope.PublicKeyCredential === 'function';
}

export function buildPasskeyRegistrationDescriptor(
  input: PasskeyRegistrationDescriptorInput,
): PasskeyRegistrationDescriptor {
  const attachment = input.authenticatorAttachment ?? PASSKEY_RP_POLICY.defaultAttachment;
  return Object.freeze({
    rp: Object.freeze({
      id: PASSKEY_RP_POLICY.rpId,
      name: PASSKEY_RP_POLICY.rpName,
    }),
    user: Object.freeze({
      id: input.userId.trim(),
      name: input.userName.trim(),
      displayName: input.userDisplayName.trim(),
    }),
    challengeBase64Url: input.challengeBase64Url.trim(),
    pubKeyCredParams: Object.freeze(
      PASSKEY_RP_POLICY.pubKeyCredAlgIds.map((alg) =>
        Object.freeze({ type: 'public-key' as const, alg }),
      ),
    ),
    timeout: PASSKEY_RP_POLICY.timeoutMs,
    attestation: PASSKEY_RP_POLICY.attestation,
    authenticatorSelection: Object.freeze({
      authenticatorAttachment: attachment,
      residentKey: PASSKEY_RP_POLICY.residentKey,
      userVerification: PASSKEY_RP_POLICY.userVerification,
    }),
  });
}

// ---------------------------------------------------------------------------
// Section 5: Fail-Closed Step-Up 2FA Policy Evaluator
// ---------------------------------------------------------------------------

function evaluateFreshStepUpWindow(
  action: StepUpActionKind,
  requirement: StepUp2faRequirementLevel,
  userHas2faEnabled: boolean,
  stepUpVerifiedAtIso: string | null | undefined,
  nowIso: string,
  maxFreshnessMinutes: number,
): EvaluateStepUp2faResult {
  if (!userHas2faEnabled) {
    return {
      allowed: false,
      action,
      requirement,
      stepUpRequired: true,
      remainingFreshnessSeconds: null,
      errorCode: 'ENROLL_2FA_FIRST',
      messagePtBr:
        'Ative primeiro a autenticação em 2 fatores (app autenticador ou passkey) para executar esta ação sensível.',
    };
  }

  if (
    typeof stepUpVerifiedAtIso !== 'string' ||
    stepUpVerifiedAtIso.trim().length === 0
  ) {
    return {
      allowed: false,
      action,
      requirement,
      stepUpRequired: true,
      remainingFreshnessSeconds: null,
      errorCode: 'STEP_UP_2FA_REQUIRED',
      messagePtBr:
        'Confirme um código recente do seu app autenticador (ou passkey) antes de prosseguir.',
    };
  }

  if (
    !Number.isFinite(maxFreshnessMinutes) ||
    maxFreshnessMinutes <= 0 ||
    maxFreshnessMinutes > MAX_STEP_UP_FRESHNESS_MINUTES
  ) {
    return {
      allowed: false,
      action,
      requirement,
      stepUpRequired: true,
      remainingFreshnessSeconds: null,
      errorCode: 'STEP_UP_2FA_EXPIRED',
      messagePtBr:
        'Janela de validade do Step-Up 2FA inválida; revalide seu segundo fator.',
    };
  }

  const nowMs = parseStrictIsoTimestampMs(nowIso);
  const verifiedMs = parseStrictIsoTimestampMs(stepUpVerifiedAtIso);
  if (nowMs === null || verifiedMs === null) {
    return {
      allowed: false,
      action,
      requirement,
      stepUpRequired: true,
      remainingFreshnessSeconds: null,
      errorCode: 'STEP_UP_2FA_REQUIRED',
      messagePtBr:
        'Carimbo de verificação 2FA ausente ou malformado; confirme novamente o segundo fator.',
    };
  }

  const ageMs = nowMs - verifiedMs;
  const maxAgeMs = Math.floor(maxFreshnessMinutes * 60_000);
  if (ageMs < -MAX_FUTURE_CLOCK_SKEW_MS || ageMs > maxAgeMs) {
    return {
      allowed: false,
      action,
      requirement,
      stepUpRequired: true,
      remainingFreshnessSeconds: 0,
      errorCode: 'STEP_UP_2FA_EXPIRED',
      messagePtBr: `A confirmação 2FA expirou (limite de ${maxFreshnessMinutes} min). Informe um novo código para continuar.`,
    };
  }

  const remainingMs = Math.max(0, maxAgeMs - Math.max(0, ageMs));
  return {
    allowed: true,
    action,
    requirement,
    stepUpRequired: true,
    remainingFreshnessSeconds: Math.floor(remainingMs / 1000),
    messagePtBr: 'Step-Up 2FA válido dentro da janela de segurança.',
  };
}

export function evaluateStepUp2faRequirement(
  input: EvaluateStepUp2faInput,
): EvaluateStepUp2faResult {
  const policy = STEP_UP_2FA_POLICY_CATALOG[input.action];
  if (policy === undefined) {
    // Fail-closed guard against untyped runtime values.
    return {
      allowed: false,
      action: input.action,
      requirement: 'mandatory_step_up',
      stepUpRequired: true,
      remainingFreshnessSeconds: null,
      errorCode: 'STEP_UP_2FA_REQUIRED',
      messagePtBr: 'Ação não reconhecida; verificação em 2 fatores exigida por segurança.',
    };
  }

  const maxFreshnessMinutes =
    input.maxFreshnessMinutes ??
    policy.defaultMaxFreshnessMinutes ??
    DEFAULT_STEP_UP_FRESHNESS_MINUTES;

  if (policy.requirement === 'never_required') {
    return {
      allowed: true,
      action: policy.action,
      requirement: 'never_required',
      stepUpRequired: false,
      remainingFreshnessSeconds: null,
      messagePtBr:
        'Estúdio local grátis (ecbt-small): nunca exige login, cartão ou 2FA no navegador.',
    };
  }

  if (policy.requirement === 'optional_recommended') {
    if (!input.userHas2faEnabled) {
      return {
        allowed: true,
        action: policy.action,
        requirement: 'optional_recommended',
        stepUpRequired: false,
        remainingFreshnessSeconds: null,
        messagePtBr:
          'Entrada liberada; recomenda-se ativar 2FA (app autenticador ou passkey) para maior proteção.',
      };
    }
    return evaluateFreshStepUpWindow(
      policy.action,
      policy.requirement,
      true,
      input.stepUpVerifiedAtIso,
      input.nowIso,
      maxFreshnessMinutes,
    );
  }

  if (policy.requirement === 'org_policy_enforced') {
    if (input.orgRequires2fa !== true && !input.userHas2faEnabled) {
      return {
        allowed: true,
        action: policy.action,
        requirement: 'org_policy_enforced',
        stepUpRequired: false,
        remainingFreshnessSeconds: null,
        messagePtBr:
          'Organização sem exigência obrigatória de 2FA ativa para este membro.',
      };
    }
    return evaluateFreshStepUpWindow(
      policy.action,
      policy.requirement,
      input.userHas2faEnabled,
      input.stepUpVerifiedAtIso,
      input.nowIso,
      maxFreshnessMinutes,
    );
  }

  // mandatory_step_up: always fail-closed unless 2FA is enrolled AND verified within freshness interval.
  return evaluateFreshStepUpWindow(
    policy.action,
    policy.requirement,
    input.userHas2faEnabled,
    input.stepUpVerifiedAtIso,
    input.nowIso,
    maxFreshnessMinutes,
  );
}
