// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-057).

/**
 * Frictionless authentication session model, cardless local guest workspace,
 * WebCrypto HMAC-SHA256 bulk corporate invitations, and enterprise SAML 2.0
 * SSO contract verification.
 *
 * Pure and runtime-portable across browsers (Vite) and Node.js 22+: relies
 * exclusively on standard Web Crypto API (`globalThis.crypto.subtle` and
 * `globalThis.crypto.getRandomValues`) with zero Node-only module imports.
 */

export const LOCAL_GUEST_ORGANIZATION_ID = 'guest-local' as const;
export const CORPORATE_INVITE_TOKEN_DOMAIN = 'ecbt-zero.corp-invite.hmac-sha256/1.0.0' as const;
export const DEFAULT_MAX_INVITE_BATCH_SIZE = 250 as const;
export const MIN_INVITE_SIGNING_SECRET_BYTES = 16 as const;
export const MAX_INVITE_EXPIRY_HOURS = 2160 as const; // 90 days ceiling
export const MAX_SAML_CLOCK_SKEW_SECONDS = 300 as const; // 5 minutes ceiling

export const SAML2_PROTOCOL_NS = 'urn:oasis:names:tc:SAML:2.0:protocol' as const;
export const SAML2_ASSERTION_NS = 'urn:oasis:names:tc:SAML:2.0:assertion' as const;
export const SAML2_BINDING_HTTP_POST = 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST' as const;
export const SAML2_NAMEID_EMAIL_FORMAT =
  'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress' as const;

export const ORGANIZATION_MEMBER_ROLES = [
  'viewer',
  'auditor',
  'member',
  'editor',
  'technical_responsible',
  'admin',
  'owner',
] as const;

export type OrganizationMemberRole = (typeof ORGANIZATION_MEMBER_ROLES)[number];

export const ROLE_PRIVILEGE_RANK: Readonly<Record<OrganizationMemberRole, number>> = Object.freeze({
  viewer: 10,
  auditor: 20,
  member: 30,
  editor: 40,
  technical_responsible: 50,
  admin: 80,
  owner: 100,
});

const ORGANIZATION_ROLE_SET: ReadonlySet<string> = new Set<string>(ORGANIZATION_MEMBER_ROLES);
const HMAC_SHA256_TAG_BYTES = 32;
const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/;
const EMAIL_LOCAL_PART_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const HEX_64_PATTERN = /^[0-9a-f]{64}$/;
const ASCII_CONTROL_PATTERN = /[\u0000-\u001f\u007f]/;
const UNSAFE_URI_SCHEME_PATTERN = /^\s*(?:javascript|data|vbscript):/i;

const B64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64STD_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const B64URL_DECODE_MAP: Readonly<Record<string, number>> = (() => {
  const map: Record<string, number> = Object.create(null) as Record<string, number>;
  for (let i = 0; i < B64URL_ALPHABET.length; i += 1) {
    const ch = B64URL_ALPHABET[i];
    if (ch !== undefined) {
      map[ch] = i;
    }
  }
  return Object.freeze(map);
})();

// ---------------------------------------------------------------------------
// Section 1: Session & Local Guest Mode Types
// ---------------------------------------------------------------------------

export type AuthSessionMode =
  | 'local_guest'
  | 'authenticated_passwordless'
  | 'authenticated_invite'
  | 'authenticated_sso_saml2';

export interface SessionCapabilities {
  readonly canEditLocalTwin: boolean;
  readonly canExportEcbtLocal: boolean;
  readonly canPublishCloudSeal: boolean;
  readonly canManageOrganizationInvites: boolean;
  readonly canSyncCloudProjects: boolean;
}

export interface LocalGuestCapabilities extends SessionCapabilities {
  readonly canEditLocalTwin: true;
  readonly canExportEcbtLocal: true;
  readonly canPublishCloudSeal: false;
  readonly canManageOrganizationInvites: false;
  readonly canSyncCloudProjects: false;
}

export interface LocalGuestSession {
  readonly sessionId: string;
  readonly guestId: string;
  readonly mode: 'local_guest';
  readonly organizationId: typeof LOCAL_GUEST_ORGANIZATION_ID;
  readonly requiresCard: false;
  readonly localProjectsUnlimited: true;
  readonly cloudSyncEnabled: false;
  readonly createdAtIso: string;
  readonly openLocalProjectIds: readonly string[];
  readonly capabilities: LocalGuestCapabilities;
}

export interface CreateLocalGuestSessionInput {
  readonly guestId?: string;
  readonly sessionId?: string;
  readonly createdAtIso?: string;
  readonly initialLocalProjectIds?: readonly string[];
}

export interface AuthenticatedSession {
  readonly sessionId: string;
  readonly userId: string;
  readonly email: string;
  readonly mode: Exclude<AuthSessionMode, 'local_guest'>;
  readonly organizationId: string;
  readonly role: OrganizationMemberRole;
  readonly requiresCard: false;
  readonly localProjectsUnlimited: true;
  readonly cloudSyncEnabled: true;
  readonly createdAtIso: string;
  readonly migratedFromGuestId: string | null;
  readonly openLocalProjectIds: readonly string[];
  readonly pendingCloudMigrationProjectIds: readonly string[];
  readonly capabilities: SessionCapabilities;
}

export interface UpgradeGuestSessionInput {
  readonly userId: string;
  readonly email: string;
  readonly organizationId: string;
  readonly role: OrganizationMemberRole;
  readonly authMethod?: 'passwordless' | 'corporate_invite' | 'sso_saml2';
  readonly upgradedAtIso?: string;
  readonly sessionId?: string;
  readonly additionalLocalProjectIds?: readonly string[];
}

export type SessionUpgradeErrorCode =
  | 'INVALID_GUEST_SESSION'
  | 'INVALID_USER_ID'
  | 'INVALID_EMAIL'
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_ROLE'
  | 'INVALID_TIMESTAMP';

export type UpgradeGuestSessionResult =
  | {
      readonly ok: true;
      readonly session: AuthenticatedSession;
      readonly preservedLocalProjectIds: readonly string[];
      readonly migratedFromGuestId: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: SessionUpgradeErrorCode;
      readonly detail: string;
    };

// ---------------------------------------------------------------------------
// Section 2: Corporate Bulk Invite Types
// ---------------------------------------------------------------------------

export interface CorporateInviteBatchEntryInput {
  readonly email: string;
  readonly role: OrganizationMemberRole;
}

export interface CreateCorporateInviteBatchInput {
  readonly organizationId: string;
  readonly issuerUserId: string;
  readonly entries: readonly CorporateInviteBatchEntryInput[];
  readonly expiresInHours: number;
  readonly signingSecret: string | Uint8Array;
  readonly issuedAtIso: string;
  readonly maxBatchSize?: number;
  readonly batchId?: string;
}

export interface CorporateInvitePayload {
  readonly domain: typeof CORPORATE_INVITE_TOKEN_DOMAIN;
  readonly inviteId: string;
  readonly organizationId: string;
  readonly email: string;
  readonly role: OrganizationMemberRole;
  readonly issuerUserId: string;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
}

export type CorporateInviteStatus = 'pending' | 'accepted' | 'revoked';

export interface CorporateInviteRecord {
  readonly inviteId: string;
  readonly batchId: string;
  readonly organizationId: string;
  readonly issuerUserId: string;
  readonly email: string;
  readonly role: OrganizationMemberRole;
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  readonly status: CorporateInviteStatus;
  readonly token: string;
  readonly tokenDigestSha256: string;
  readonly revokedAtIso?: string;
  readonly revokedByUserId?: string;
  readonly revocationReason?: string;
  readonly acceptedAtIso?: string;
  readonly acceptedByUserId?: string;
}

export interface SkippedDuplicateInvite {
  readonly index: number;
  readonly normalizedEmail: string;
  readonly role: OrganizationMemberRole;
  readonly firstSeenIndex: number;
}

export interface InvalidInviteEntry {
  readonly index: number;
  readonly rawEmail: string;
  readonly role: string;
  readonly reason: 'INVALID_EMAIL' | 'INVALID_ROLE';
}

export type CorporateInviteBatchErrorCode =
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_ISSUER_USER_ID'
  | 'INVALID_SIGNING_SECRET'
  | 'INVALID_ISSUED_AT'
  | 'INVALID_EXPIRY_HOURS'
  | 'INVALID_MAX_BATCH_SIZE'
  | 'BATCH_LIMIT_EXCEEDED';

export type CreateCorporateInviteBatchResult =
  | {
      readonly ok: true;
      readonly batchId: string;
      readonly organizationId: string;
      readonly issuerUserId: string;
      readonly issuedAtIso: string;
      readonly expiresAtIso: string;
      readonly maxBatchSize: number;
      readonly totalSubmitted: number;
      readonly invites: readonly CorporateInviteRecord[];
      readonly duplicatesSkipped: readonly SkippedDuplicateInvite[];
      readonly invalidEntries: readonly InvalidInviteEntry[];
    }
  | {
      readonly ok: false;
      readonly errorCode: CorporateInviteBatchErrorCode;
      readonly detail: string;
      readonly maxBatchSize: number;
      readonly totalSubmitted: number;
    };

export interface RevokeInviteInput {
  readonly invite: CorporateInviteRecord;
  readonly revokedByUserId: string;
  readonly revokedAtIso: string;
  readonly reason?: string;
}

export type RevokeInviteErrorCode =
  | 'INVALID_ACTOR_USER_ID'
  | 'INVALID_TIMESTAMP'
  | 'INVITE_ALREADY_ACCEPTED'
  | 'INVITE_ALREADY_REVOKED';

export type RevokeInviteResult =
  | {
      readonly ok: true;
      readonly invite: CorporateInviteRecord;
    }
  | {
      readonly ok: false;
      readonly errorCode: RevokeInviteErrorCode;
      readonly detail: string;
      readonly invite: CorporateInviteRecord;
    };

export interface OrganizationMembershipRecord {
  readonly membershipId: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly email: string;
  readonly role: OrganizationMemberRole;
  readonly joinedVia: 'corporate_invite' | 'sso_saml2';
  readonly sourceInviteId?: string;
  readonly sourceSamlAssertionId?: string;
  readonly grantedAtIso: string;
  readonly grantedByUserId: string;
}

export interface VerifyAndAcceptInviteInput {
  readonly token: string;
  readonly signingSecret: string | Uint8Array;
  readonly acceptingUserId: string;
  readonly acceptingEmail: string;
  readonly nowIso: string;
  readonly expectedOrganizationId?: string;
  readonly inviteRecord?: CorporateInviteRecord;
  readonly consumedInviteIds?: ReadonlySet<string>;
  readonly revokedInviteIds?: ReadonlySet<string>;
}

export type InviteAcceptErrorCode =
  | 'INVALID_SIGNING_SECRET'
  | 'INVALID_TIMESTAMP'
  | 'INVALID_ACCEPTOR_INPUT'
  | 'INVITE_TOKEN_MALFORMED'
  | 'INVITE_SIGNATURE_INVALID'
  | 'ORGANIZATION_MISMATCH'
  | 'INVITE_RECORD_MISMATCH'
  | 'INVITE_REVOKED'
  | 'INVITE_ALREADY_USED'
  | 'INVITE_NOT_YET_VALID'
  | 'INVITE_EXPIRED'
  | 'EMAIL_MISMATCH';

export type VerifyAndAcceptInviteResult =
  | {
      readonly ok: true;
      readonly membership: OrganizationMembershipRecord;
      readonly acceptedInviteId: string;
      readonly updatedInviteRecord: CorporateInviteRecord | null;
      readonly updatedConsumedInviteIds: ReadonlySet<string>;
      readonly claims: CorporateInvitePayload;
    }
  | {
      readonly ok: false;
      readonly errorCode: InviteAcceptErrorCode;
      readonly detail: string;
      readonly claims: CorporateInvitePayload | null;
    };

// ---------------------------------------------------------------------------
// Section 3: Enterprise SAML 2.0 SSO Types
// ---------------------------------------------------------------------------

export type SamlGroupConflictStrategy = 'highest_explicit' | 'least_privilege';

export interface Saml2IdpConfig {
  readonly organizationId: string;
  readonly idpEntityId: string;
  readonly ssoUrl: string;
  readonly spEntityId: string;
  readonly acsUrl: string;
  readonly allowedEmailDomains: readonly string[];
  readonly x509CertFingerprintSha256: string;
  readonly defaultRole: OrganizationMemberRole;
  readonly roleAttributeMapping: Readonly<Record<string, OrganizationMemberRole>>;
  readonly maxClockSkewSeconds: number;
  readonly groupConflictStrategy?: SamlGroupConflictStrategy;
}

export type Saml2ConfigIssueCode =
  | 'INVALID_ORGANIZATION_ID'
  | 'INVALID_IDP_ENTITY_ID'
  | 'INVALID_SP_ENTITY_ID'
  | 'INSECURE_OR_INVALID_SSO_URL'
  | 'INSECURE_OR_INVALID_ACS_URL'
  | 'EMPTY_ALLOWED_EMAIL_DOMAINS'
  | 'INVALID_EMAIL_DOMAIN'
  | 'INVALID_X509_FINGERPRINT'
  | 'INVALID_DEFAULT_ROLE'
  | 'OWNER_DEFAULT_ROLE_FORBIDDEN'
  | 'INVALID_ROLE_MAPPING_KEY'
  | 'INVALID_ROLE_MAPPING_VALUE'
  | 'INVALID_CLOCK_SKEW'
  | 'INVALID_GROUP_CONFLICT_STRATEGY';

export interface Saml2ConfigIssue {
  readonly code: Saml2ConfigIssueCode;
  readonly field: keyof Saml2IdpConfig;
  readonly detail: string;
}

export interface NormalizedSaml2IdpConfig {
  readonly organizationId: string;
  readonly idpEntityId: string;
  readonly ssoUrl: string;
  readonly spEntityId: string;
  readonly acsUrl: string;
  readonly allowedEmailDomains: readonly string[];
  readonly x509CertFingerprintSha256: string;
  readonly defaultRole: Exclude<OrganizationMemberRole, 'owner'>;
  readonly roleAttributeMapping: Readonly<Record<string, OrganizationMemberRole>>;
  readonly maxClockSkewSeconds: number;
  readonly groupConflictStrategy: SamlGroupConflictStrategy;
}

export type Saml2ConfigValidationResult =
  | {
      readonly valid: true;
      readonly issues: readonly [];
      readonly normalizedConfig: NormalizedSaml2IdpConfig;
    }
  | {
      readonly valid: false;
      readonly issues: readonly Saml2ConfigIssue[];
      readonly normalizedConfig: null;
    };

export type BuildSaml2AuthnRequestErrorCode =
  | 'INVALID_IDP_CONFIG'
  | 'INVALID_REQUEST_ID'
  | 'INVALID_ISSUED_AT'
  | 'INVALID_RELAY_STATE';

export type BuildSaml2AuthnRequestResult =
  | {
      readonly ok: true;
      readonly requestId: string;
      readonly issuedAtIso: string;
      readonly xml: string;
      readonly samlRequestBase64: string;
      readonly redirectUrl: string;
      readonly destinationUrl: string;
      readonly relayState?: string;
    }
  | {
      readonly ok: false;
      readonly errorCode: BuildSaml2AuthnRequestErrorCode;
      readonly detail: string;
      readonly configIssues?: readonly Saml2ConfigIssue[];
    };

export interface ParsedSaml2Assertion {
  readonly assertionId: string;
  readonly issuer: string;
  readonly audience: string;
  readonly recipient: string;
  readonly inResponseTo?: string;
  readonly nameIdEmail: string;
  readonly subjectUserId?: string;
  readonly issuedAtIso: string;
  readonly notBeforeIso: string;
  readonly notOnOrAfterIso: string;
  readonly groups: readonly string[];
  readonly signedXml: string;
  readonly signatureValueBase64: string;
  readonly signingCertFingerprintSha256: string;
}

export interface SamlSignatureVerifyRequest {
  readonly assertionId: string;
  readonly signedXml: string;
  readonly signatureValueBase64: string;
  readonly expectedCertFingerprintSha256: string;
  readonly presentedCertFingerprintSha256: string;
  readonly idpEntityId: string;
}

export interface SamlSignatureVerificationOutcome {
  readonly valid: boolean;
  readonly detail?: string;
}

export interface SamlSignatureVerifierPort {
  verifyXmlSignature(
    request: SamlSignatureVerifyRequest,
  ):
    | Promise<SamlSignatureVerificationOutcome | boolean>
    | SamlSignatureVerificationOutcome
    | boolean;
}

export type Saml2AssertionErrorCode =
  | 'INVALID_IDP_CONFIG'
  | 'INVALID_VERIFICATION_TIME'
  | 'INVALID_ASSERTION_FIELDS'
  | 'SIGNATURE_INVALID'
  | 'ASSERTION_REPLAY_DETECTED'
  | 'ISSUER_MISMATCH'
  | 'AUDIENCE_MISMATCH'
  | 'RECIPIENT_MISMATCH'
  | 'ASSERTION_NOT_YET_VALID'
  | 'ASSERTION_EXPIRED'
  | 'INVALID_SUBJECT_EMAIL'
  | 'DOMAIN_NOT_ALLOWED';

export interface VerifiedSaml2AssertionSummary {
  readonly assertionId: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly email: string;
  readonly emailDomain: string;
  readonly role: OrganizationMemberRole;
  readonly roleResolutionSource: 'explicit_group_mapping' | 'default_role_fallback';
  readonly matchedGroups: readonly string[];
  readonly verifiedAtIso: string;
  readonly idpEntityId: string;
}

export type VerifySaml2AssertionResult =
  | {
      readonly ok: true;
      readonly assertion: VerifiedSaml2AssertionSummary;
      readonly membership: OrganizationMembershipRecord;
      readonly session: AuthenticatedSession;
      readonly updatedSeenAssertionIds: ReadonlySet<string>;
    }
  | {
      readonly ok: false;
      readonly errorCode: Saml2AssertionErrorCode;
      readonly detail: string;
      readonly configIssues?: readonly Saml2ConfigIssue[];
    };

// ---------------------------------------------------------------------------
// Internal Pure Helpers (WebCrypto + Encoding + Validation)
// ---------------------------------------------------------------------------

function requireWebCrypto(): Crypto {
  const cryptoObj: Crypto | undefined = globalThis.crypto;
  if (
    cryptoObj === undefined ||
    typeof cryptoObj.getRandomValues !== 'function' ||
    (cryptoObj.subtle as SubtleCrypto | undefined) === undefined
  ) {
    throw new Error('Standard Web Crypto API (globalThis.crypto.subtle) is required.');
  }
  return cryptoObj;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function utf8ToBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function bytesToUtf8Strict(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (_err: unknown) {
    return null;
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const byte = bytes[i] ?? 0;
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
}

function generateRandomHex(byteLength: number): string {
  const cryptoObj = requireWebCrypto();
  const buf = new Uint8Array(byteLength);
  cryptoObj.getRandomValues(buf);
  return bytesToHex(buf);
}

function encodeBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;

    const c0 = b0 >>> 2;
    const c1 = ((b0 & 0x03) << 4) | (b1 >>> 4);
    const c2 = ((b1 & 0x0f) << 2) | (b2 >>> 6);
    const c3 = b2 & 0x3f;

    out += B64URL_ALPHABET[c0] ?? '';
    out += B64URL_ALPHABET[c1] ?? '';
    if (has1) {
      out += B64URL_ALPHABET[c2] ?? '';
    }
    if (has2) {
      out += B64URL_ALPHABET[c3] ?? '';
    }
  }
  return out;
}

function decodeBase64UrlStrict(encoded: string): Uint8Array | null {
  if (encoded.length === 0 || encoded.length % 4 === 1) {
    return null;
  }
  const fullGroups = Math.floor(encoded.length / 4);
  const rem = encoded.length % 4;
  const outputLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const output = new Uint8Array(outputLen);

  let outIdx = 0;
  let inIdx = 0;
  for (let g = 0; g < fullGroups; g += 1) {
    const ch0 = encoded[inIdx];
    const ch1 = encoded[inIdx + 1];
    const ch2 = encoded[inIdx + 2];
    const ch3 = encoded[inIdx + 3];
    inIdx += 4;

    const v0 = ch0 !== undefined ? B64URL_DECODE_MAP[ch0] : undefined;
    const v1 = ch1 !== undefined ? B64URL_DECODE_MAP[ch1] : undefined;
    const v2 = ch2 !== undefined ? B64URL_DECODE_MAP[ch2] : undefined;
    const v3 = ch3 !== undefined ? B64URL_DECODE_MAP[ch3] : undefined;
    if (v0 === undefined || v1 === undefined || v2 === undefined || v3 === undefined) {
      return null;
    }

    output[outIdx] = (v0 << 2) | (v1 >>> 4);
    output[outIdx + 1] = ((v1 & 0x0f) << 4) | (v2 >>> 2);
    output[outIdx + 2] = ((v2 & 0x03) << 6) | v3;
    outIdx += 3;
  }

  if (rem === 2) {
    const ch0 = encoded[inIdx];
    const ch1 = encoded[inIdx + 1];
    const v0 = ch0 !== undefined ? B64URL_DECODE_MAP[ch0] : undefined;
    const v1 = ch1 !== undefined ? B64URL_DECODE_MAP[ch1] : undefined;
    if (v0 === undefined || v1 === undefined || (v1 & 0x0f) !== 0) {
      return null;
    }
    output[outIdx] = (v0 << 2) | (v1 >>> 4);
  } else if (rem === 3) {
    const ch0 = encoded[inIdx];
    const ch1 = encoded[inIdx + 1];
    const ch2 = encoded[inIdx + 2];
    const v0 = ch0 !== undefined ? B64URL_DECODE_MAP[ch0] : undefined;
    const v1 = ch1 !== undefined ? B64URL_DECODE_MAP[ch1] : undefined;
    const v2 = ch2 !== undefined ? B64URL_DECODE_MAP[ch2] : undefined;
    if (v0 === undefined || v1 === undefined || v2 === undefined || (v2 & 0x03) !== 0) {
      return null;
    }
    output[outIdx] = (v0 << 2) | (v1 >>> 4);
    output[outIdx + 1] = ((v1 & 0x0f) << 4) | (v2 >>> 2);
  }

  return output;
}

function encodeBase64Standard(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;

    const c0 = b0 >>> 2;
    const c1 = ((b0 & 0x03) << 4) | (b1 >>> 4);
    const c2 = ((b1 & 0x0f) << 2) | (b2 >>> 6);
    const c3 = b2 & 0x3f;

    out += B64STD_ALPHABET[c0] ?? '';
    out += B64STD_ALPHABET[c1] ?? '';
    out += has1 ? (B64STD_ALPHABET[c2] ?? '') : '=';
    out += has2 ? (B64STD_ALPHABET[c3] ?? '') : '=';
  }
  return out;
}

export function constantTimeBytesEqual(left: Uint8Array, right: Uint8Array): boolean {
  const maxLength = Math.max(left.byteLength, right.byteLength);
  let diff = left.byteLength ^ right.byteLength;
  for (let i = 0; i < maxLength; i += 1) {
    const a = i < left.byteLength ? (left[i] ?? 0) : 0;
    const b = i < right.byteLength ? (right[i] ?? 0) : 0;
    diff |= a ^ b;
  }
  return diff === 0;
}

function constantTimeAsciiEqual(left: string, right: string): boolean {
  return constantTimeBytesEqual(utf8ToBytes(left), utf8ToBytes(right));
}

async function computeHmacSha256Bytes(
  secretBytes: Uint8Array,
  messageBytes: Uint8Array,
): Promise<Uint8Array> {
  const { subtle } = requireWebCrypto();
  const hmacKey = await subtle.importKey(
    'raw',
    toExactArrayBuffer(secretBytes),
    { name: 'HMAC', hash: { name: 'SHA-256' } },
    false,
    ['sign'],
  );
  const signatureBuffer = await subtle.sign('HMAC', hmacKey, toExactArrayBuffer(messageBytes));
  return new Uint8Array(signatureBuffer);
}

async function computeSha256HexUtf8(text: string): Promise<string> {
  const { subtle } = requireWebCrypto();
  const digest = await subtle.digest('SHA-256', toExactArrayBuffer(utf8ToBytes(text)));
  return bytesToHex(new Uint8Array(digest));
}

function normalizeSecretBytes(secret: string | Uint8Array): Uint8Array | null {
  if (typeof secret === 'string') {
    const encoded = utf8ToBytes(secret);
    return encoded.byteLength >= MIN_INVITE_SIGNING_SECRET_BYTES ? encoded : null;
  }
  if (secret instanceof Uint8Array) {
    return secret.byteLength >= MIN_INVITE_SIGNING_SECRET_BYTES ? secret : null;
  }
  return null;
}

function isOrganizationMemberRole(value: unknown): value is OrganizationMemberRole {
  return typeof value === 'string' && ORGANIZATION_ROLE_SET.has(value);
}

function parseStrictIsoTimestampMs(raw: unknown): number | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const match = ISO_TIMESTAMP_PATTERN.exec(raw);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (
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

  // Validate calendar day (rejects e.g. 2026-02-30).
  const calendarProbe = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarProbe.getUTCFullYear() !== year ||
    calendarProbe.getUTCMonth() !== month - 1 ||
    calendarProbe.getUTCDate() !== day
  ) {
    return null;
  }

  const parsedMs = Date.parse(raw);
  return Number.isFinite(parsedMs) ? parsedMs : null;
}

function normalizeEmailDomain(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const domain = raw.trim().toLowerCase();
  if (domain.length < 4 || domain.length > 253 || domain.includes('@') || domain.includes('*')) {
    return null;
  }
  const labels = domain.split('.');
  if (labels.length < 2) {
    return null;
  }
  for (const label of labels) {
    if (!DOMAIN_LABEL_PATTERN.test(label)) {
      return null;
    }
  }
  const tld = labels[labels.length - 1];
  if (tld === undefined || tld.length < 2 || /^\d+$/.test(tld)) {
    return null;
  }
  return domain;
}

export function normalizeAndValidateEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().toLowerCase();
  if (
    trimmed.length < 6 ||
    trimmed.length > 254 ||
    ASCII_CONTROL_PATTERN.test(trimmed) ||
    /\s/.test(trimmed)
  ) {
    return null;
  }
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx !== trimmed.lastIndexOf('@')) {
    return null;
  }
  const local = trimmed.slice(0, atIdx);
  const domainRaw = trimmed.slice(atIdx + 1);
  if (
    local.length === 0 ||
    local.length > 64 ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !EMAIL_LOCAL_PART_PATTERN.test(local)
  ) {
    return null;
  }
  const normalizedDomain = normalizeEmailDomain(domainRaw);
  if (normalizedDomain === null) {
    return null;
  }
  return `${local}@${normalizedDomain}`;
}

function extractEmailDomain(normalizedEmail: string): string | null {
  const atIdx = normalizedEmail.lastIndexOf('@');
  if (atIdx < 1 || atIdx >= normalizedEmail.length - 1) {
    return null;
  }
  return normalizedEmail.slice(atIdx + 1);
}

function normalizeSha256Fingerprint(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const stripped = raw.trim().toLowerCase().replace(/:/g, '');
  return HEX_64_PATTERN.test(stripped) ? stripped : null;
}

function isValidHttpsUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') {
    return false;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || ASCII_CONTROL_PATTERN.test(trimmed) || /\s/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.length > 0 &&
      parsed.username.length === 0 &&
      parsed.password.length === 0
    );
  } catch (_err: unknown) {
    return false;
  }
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeProjectIdList(ids: readonly string[] | undefined): readonly string[] {
  if (ids === undefined || ids.length === 0) {
    return Object.freeze([]);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const candidate of ids) {
    if (typeof candidate !== 'string') {
      continue;
    }
    const trimmed = candidate.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    result.push(trimmed);
  }
  return Object.freeze(result);
}

function buildCapabilitiesForRole(role: OrganizationMemberRole): SessionCapabilities {
  return Object.freeze({
    canEditLocalTwin: true,
    canExportEcbtLocal: true,
    canPublishCloudSeal:
      role === 'owner' ||
      role === 'admin' ||
      role === 'technical_responsible' ||
      role === 'editor',
    canManageOrganizationInvites: role === 'owner' || role === 'admin',
    canSyncCloudProjects: true,
  });
}

function buildInviteSigningMessage(payloadB64: string): Uint8Array {
  return utf8ToBytes(`${CORPORATE_INVITE_TOKEN_DOMAIN}\n${payloadB64}`);
}

function parseCorporateInvitePayload(raw: unknown): CorporateInvitePayload | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const rec = raw as Readonly<Record<string, unknown>>;
  if (rec['domain'] !== CORPORATE_INVITE_TOKEN_DOMAIN) {
    return null;
  }

  const inviteId = rec['inviteId'];
  const organizationId = rec['organizationId'];
  const emailRaw = rec['email'];
  const role = rec['role'];
  const issuerUserId = rec['issuerUserId'];
  const issuedAtIso = rec['issuedAtIso'];
  const expiresAtIso = rec['expiresAtIso'];

  if (
    typeof inviteId !== 'string' ||
    inviteId.trim().length === 0 ||
    typeof organizationId !== 'string' ||
    organizationId.trim().length === 0 ||
    organizationId.trim() === LOCAL_GUEST_ORGANIZATION_ID ||
    typeof issuerUserId !== 'string' ||
    issuerUserId.trim().length === 0 ||
    !isOrganizationMemberRole(role)
  ) {
    return null;
  }

  const email = normalizeAndValidateEmail(emailRaw);
  const issuedAtMs = parseStrictIsoTimestampMs(issuedAtIso);
  const expiresAtMs = parseStrictIsoTimestampMs(expiresAtIso);
  if (
    email === null ||
    issuedAtMs === null ||
    expiresAtMs === null ||
    expiresAtMs <= issuedAtMs ||
    typeof issuedAtIso !== 'string' ||
    typeof expiresAtIso !== 'string'
  ) {
    return null;
  }

  return Object.freeze({
    domain: CORPORATE_INVITE_TOKEN_DOMAIN,
    inviteId: inviteId.trim(),
    organizationId: organizationId.trim(),
    email,
    role,
    issuerUserId: issuerUserId.trim(),
    issuedAtIso,
    expiresAtIso,
  });
}

// ---------------------------------------------------------------------------
// Public API 1: Frictionless Local Guest Session & Non-Destructive Upgrade
// ---------------------------------------------------------------------------

/**
 * Creates an isolated, cardless local guest session with unlimited local twin
 * authoring and local `.ecbt` export, disabled cloud synchronization, and
 * explicit least-privilege capabilities ready for clean account upgrade.
 */
export function createLocalGuestSession(
  input: CreateLocalGuestSessionInput = {},
): LocalGuestSession {
  const guestId =
    input.guestId !== undefined && input.guestId.trim().length > 0
      ? input.guestId.trim()
      : `guest-${generateRandomHex(12)}`;

  const sessionId =
    input.sessionId !== undefined && input.sessionId.trim().length > 0
      ? input.sessionId.trim()
      : `sess-guest-${generateRandomHex(12)}`;

  let createdAtIso: string;
  if (input.createdAtIso !== undefined) {
    const parsedMs = parseStrictIsoTimestampMs(input.createdAtIso);
    if (parsedMs === null) {
      throw new Error(`Invalid ISO-8601 createdAtIso timestamp: ${input.createdAtIso}`);
    }
    createdAtIso = new Date(parsedMs).toISOString();
  } else {
    createdAtIso = new Date().toISOString();
  }

  const openLocalProjectIds = normalizeProjectIdList(input.initialLocalProjectIds);

  const capabilities: LocalGuestCapabilities = Object.freeze({
    canEditLocalTwin: true,
    canExportEcbtLocal: true,
    canPublishCloudSeal: false,
    canManageOrganizationInvites: false,
    canSyncCloudProjects: false,
  });

  return Object.freeze({
    sessionId,
    guestId,
    mode: 'local_guest',
    organizationId: LOCAL_GUEST_ORGANIZATION_ID,
    requiresCard: false,
    localProjectsUnlimited: true,
    cloudSyncEnabled: false,
    createdAtIso,
    openLocalProjectIds,
    capabilities,
  });
}

/**
 * Upgrades an active local guest session into an authenticated organization
 * session without discarding any currently open local twin projects.
 */
export function upgradeGuestSessionToAuthenticated(
  guestSession: LocalGuestSession,
  input: UpgradeGuestSessionInput,
): UpgradeGuestSessionResult {
  const rawGuest: unknown = guestSession;
  if (
    rawGuest === null ||
    typeof rawGuest !== 'object' ||
    guestSession.mode !== 'local_guest' ||
    guestSession.organizationId !== LOCAL_GUEST_ORGANIZATION_ID ||
    typeof guestSession.guestId !== 'string' ||
    guestSession.guestId.trim().length === 0
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_GUEST_SESSION',
      detail: 'Expected an active local_guest session bound to guest-local.',
    });
  }

  const userId = input.userId.trim();
  if (userId.length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_USER_ID',
      detail: 'Target authenticated userId must be a non-empty string.',
    });
  }

  const normalizedEmail = normalizeAndValidateEmail(input.email);
  if (normalizedEmail === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_EMAIL',
      detail: 'Target authenticated email address is invalid.',
    });
  }

  const organizationId = input.organizationId.trim();
  if (organizationId.length === 0 || organizationId === LOCAL_GUEST_ORGANIZATION_ID) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ORGANIZATION_ID',
      detail: 'Target organizationId must be a non-empty tenant identifier distinct from guest-local.',
    });
  }

  if (!isOrganizationMemberRole(input.role)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ROLE',
      detail: `Unsupported organization role: ${String(input.role)}.`,
    });
  }

  let upgradedAtIso: string;
  if (input.upgradedAtIso !== undefined) {
    const parsedMs = parseStrictIsoTimestampMs(input.upgradedAtIso);
    if (parsedMs === null) {
      return Object.freeze({
        ok: false,
        errorCode: 'INVALID_TIMESTAMP',
        detail: `Invalid ISO-8601 upgradedAtIso timestamp: ${input.upgradedAtIso}.`,
      });
    }
    upgradedAtIso = new Date(parsedMs).toISOString();
  } else {
    upgradedAtIso = new Date().toISOString();
  }

  const preservedLocalProjectIds = normalizeProjectIdList([
    ...guestSession.openLocalProjectIds,
    ...(input.additionalLocalProjectIds ?? []),
  ]);

  const mode: Exclude<AuthSessionMode, 'local_guest'> =
    input.authMethod === 'sso_saml2'
      ? 'authenticated_sso_saml2'
      : input.authMethod === 'passwordless'
        ? 'authenticated_passwordless'
        : 'authenticated_invite';

  const sessionId =
    input.sessionId !== undefined && input.sessionId.trim().length > 0
      ? input.sessionId.trim()
      : `sess-auth-${generateRandomHex(12)}`;

  const session: AuthenticatedSession = Object.freeze({
    sessionId,
    userId,
    email: normalizedEmail,
    mode,
    organizationId,
    role: input.role,
    requiresCard: false,
    localProjectsUnlimited: true,
    cloudSyncEnabled: true,
    createdAtIso: upgradedAtIso,
    migratedFromGuestId: guestSession.guestId,
    openLocalProjectIds: preservedLocalProjectIds,
    pendingCloudMigrationProjectIds: preservedLocalProjectIds,
    capabilities: buildCapabilitiesForRole(input.role),
  });

  return Object.freeze({
    ok: true,
    session,
    preservedLocalProjectIds,
    migratedFromGuestId: guestSession.guestId,
  });
}

// ---------------------------------------------------------------------------
// Public API 2: Corporate Bulk Invitations (WebCrypto HMAC-SHA256)
// ---------------------------------------------------------------------------

/**
 * Validates, normalizes, deduplicates, and signs a batch of corporate member
 * invitations (capped at 250 entries) with WebCrypto HMAC-SHA256 tokens
 * cryptographically binding inviteId, organizationId, email, role, and expiry.
 */
export async function createCorporateInviteBatch(
  input: CreateCorporateInviteBatchInput,
): Promise<CreateCorporateInviteBatchResult> {
  const totalSubmitted = Array.isArray(input.entries) ? input.entries.length : 0;
  const effectiveMaxBatchSize =
    input.maxBatchSize !== undefined ? input.maxBatchSize : DEFAULT_MAX_INVITE_BATCH_SIZE;

  if (
    !Number.isInteger(effectiveMaxBatchSize) ||
    effectiveMaxBatchSize < 1 ||
    effectiveMaxBatchSize > DEFAULT_MAX_INVITE_BATCH_SIZE
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_MAX_BATCH_SIZE',
      detail: `maxBatchSize must be an integer between 1 and ${DEFAULT_MAX_INVITE_BATCH_SIZE}.`,
      maxBatchSize: DEFAULT_MAX_INVITE_BATCH_SIZE,
      totalSubmitted,
    });
  }

  const organizationId = input.organizationId.trim();
  if (organizationId.length === 0 || organizationId === LOCAL_GUEST_ORGANIZATION_ID) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ORGANIZATION_ID',
      detail: 'organizationId must be a non-empty enterprise tenant identifier.',
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  const issuerUserId = input.issuerUserId.trim();
  if (issuerUserId.length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ISSUER_USER_ID',
      detail: 'issuerUserId must be a non-empty user identifier.',
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  const secretBytes = normalizeSecretBytes(input.signingSecret);
  if (secretBytes === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SIGNING_SECRET',
      detail: `signingSecret must contain at least ${MIN_INVITE_SIGNING_SECRET_BYTES} UTF-8 bytes.`,
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  const issuedAtMs = parseStrictIsoTimestampMs(input.issuedAtIso);
  if (issuedAtMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ISSUED_AT',
      detail: `Invalid ISO-8601 issuedAtIso timestamp: ${input.issuedAtIso}.`,
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  if (
    !Number.isFinite(input.expiresInHours) ||
    input.expiresInHours <= 0 ||
    input.expiresInHours > MAX_INVITE_EXPIRY_HOURS
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_EXPIRY_HOURS',
      detail: `expiresInHours must be a positive number up to ${MAX_INVITE_EXPIRY_HOURS}.`,
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  if (totalSubmitted > effectiveMaxBatchSize) {
    return Object.freeze({
      ok: false,
      errorCode: 'BATCH_LIMIT_EXCEEDED',
      detail: `Submitted ${totalSubmitted} invite entries, exceeding maxBatchSize=${effectiveMaxBatchSize}.`,
      maxBatchSize: effectiveMaxBatchSize,
      totalSubmitted,
    });
  }

  const normalizedIssuedAtIso = new Date(issuedAtMs).toISOString();
  const expiresAtIso = new Date(issuedAtMs + input.expiresInHours * 3_600_000).toISOString();
  const batchId =
    input.batchId !== undefined && input.batchId.trim().length > 0
      ? input.batchId.trim()
      : `batch-${generateRandomHex(10)}`;

  const seenEmails = new Map<string, number>();
  const invites: CorporateInviteRecord[] = [];
  const duplicatesSkipped: SkippedDuplicateInvite[] = [];
  const invalidEntries: InvalidInviteEntry[] = [];

  for (let idx = 0; idx < input.entries.length; idx += 1) {
    const entry = input.entries[idx];
    if (entry === undefined) {
      continue;
    }

    const normalizedEmail = normalizeAndValidateEmail(entry.email);
    if (normalizedEmail === null) {
      invalidEntries.push(
        Object.freeze({
          index: idx,
          rawEmail: typeof entry.email === 'string' ? entry.email : '',
          role: typeof entry.role === 'string' ? entry.role : '',
          reason: 'INVALID_EMAIL',
        }),
      );
      continue;
    }

    if (!isOrganizationMemberRole(entry.role)) {
      invalidEntries.push(
        Object.freeze({
          index: idx,
          rawEmail: entry.email,
          role: String(entry.role),
          reason: 'INVALID_ROLE',
        }),
      );
      continue;
    }

    const firstSeenIndex = seenEmails.get(normalizedEmail);
    if (firstSeenIndex !== undefined) {
      duplicatesSkipped.push(
        Object.freeze({
          index: idx,
          normalizedEmail,
          role: entry.role,
          firstSeenIndex,
        }),
      );
      continue;
    }
    seenEmails.set(normalizedEmail, idx);

    const inviteId = `inv-${generateRandomHex(12)}`;
    const payload: CorporateInvitePayload = Object.freeze({
      domain: CORPORATE_INVITE_TOKEN_DOMAIN,
      inviteId,
      organizationId,
      email: normalizedEmail,
      role: entry.role,
      issuerUserId,
      issuedAtIso: normalizedIssuedAtIso,
      expiresAtIso,
    });

    const payloadJson = JSON.stringify(payload);
    const payloadB64 = encodeBase64Url(utf8ToBytes(payloadJson));
    const macBytes = await computeHmacSha256Bytes(secretBytes, buildInviteSigningMessage(payloadB64));
    const token = `${payloadB64}.${encodeBase64Url(macBytes)}`;
    const tokenDigestSha256 = await computeSha256HexUtf8(token);

    invites.push(
      Object.freeze({
        inviteId,
        batchId,
        organizationId,
        issuerUserId,
        email: normalizedEmail,
        role: entry.role,
        issuedAtIso: normalizedIssuedAtIso,
        expiresAtIso,
        status: 'pending',
        token,
        tokenDigestSha256,
      }),
    );
  }

  return Object.freeze({
    ok: true,
    batchId,
    organizationId,
    issuerUserId,
    issuedAtIso: normalizedIssuedAtIso,
    expiresAtIso,
    maxBatchSize: effectiveMaxBatchSize,
    totalSubmitted,
    invites: Object.freeze(invites),
    duplicatesSkipped: Object.freeze(duplicatesSkipped),
    invalidEntries: Object.freeze(invalidEntries),
  });
}

/**
 * Transitions a pending corporate invitation record into an immutable revoked
 * state. Accepted or already revoked invitations are rejected cleanly.
 */
export function revokeInvite(input: RevokeInviteInput): RevokeInviteResult {
  const actor = input.revokedByUserId.trim();
  if (actor.length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ACTOR_USER_ID',
      detail: 'revokedByUserId must be a non-empty user identifier.',
      invite: input.invite,
    });
  }

  const revokedAtMs = parseStrictIsoTimestampMs(input.revokedAtIso);
  if (revokedAtMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      detail: `Invalid ISO-8601 revokedAtIso timestamp: ${input.revokedAtIso}.`,
      invite: input.invite,
    });
  }

  if (input.invite.status === 'accepted') {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_ALREADY_ACCEPTED',
      detail: `Invite ${input.invite.inviteId} was already accepted and cannot be revoked.`,
      invite: input.invite,
    });
  }

  if (input.invite.status === 'revoked') {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_ALREADY_REVOKED',
      detail: `Invite ${input.invite.inviteId} is already revoked.`,
      invite: input.invite,
    });
  }

  const trimmedReason = input.reason !== undefined ? input.reason.trim() : '';
  const updatedInvite: CorporateInviteRecord = Object.freeze({
    ...input.invite,
    status: 'revoked',
    revokedAtIso: new Date(revokedAtMs).toISOString(),
    revokedByUserId: actor,
    ...(trimmedReason.length > 0 ? { revocationReason: trimmedReason } : {}),
  });

  return Object.freeze({
    ok: true,
    invite: updatedInvite,
  });
}

/**
 * Verifies a corporate invite token using constant-time HMAC-SHA256 verification
 * before trusting any claim, enforces single-use / revocation / expiration /
 * email binding, and returns a ready-to-persist organization membership record.
 */
export async function verifyAndAcceptInviteToken(
  input: VerifyAndAcceptInviteInput,
): Promise<VerifyAndAcceptInviteResult> {
  const secretBytes = normalizeSecretBytes(input.signingSecret);
  if (secretBytes === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SIGNING_SECRET',
      detail: `signingSecret must contain at least ${MIN_INVITE_SIGNING_SECRET_BYTES} UTF-8 bytes.`,
      claims: null,
    });
  }

  const nowMs = parseStrictIsoTimestampMs(input.nowIso);
  if (nowMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_TIMESTAMP',
      detail: `Invalid ISO-8601 nowIso timestamp: ${input.nowIso}.`,
      claims: null,
    });
  }

  const acceptingUserId = input.acceptingUserId.trim();
  const normalizedAcceptingEmail = normalizeAndValidateEmail(input.acceptingEmail);
  if (acceptingUserId.length === 0 || normalizedAcceptingEmail === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ACCEPTOR_INPUT',
      detail: 'acceptingUserId must be non-empty and acceptingEmail must be a valid email address.',
      claims: null,
    });
  }

  if (typeof input.token !== 'string') {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite token must be a string.',
      claims: null,
    });
  }

  const parts = input.token.split('.');
  if (parts.length !== 2) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite token must contain exactly two dot-separated Base64URL segments.',
      claims: null,
    });
  }

  const payloadB64 = parts[0];
  const sigB64 = parts[1];
  if (
    payloadB64 === undefined ||
    sigB64 === undefined ||
    payloadB64.length === 0 ||
    sigB64.length === 0
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite token segments must be non-empty.',
      claims: null,
    });
  }

  const presentedMacBytes = decodeBase64UrlStrict(sigB64);
  if (presentedMacBytes === null || presentedMacBytes.byteLength !== HMAC_SHA256_TAG_BYTES) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_SIGNATURE_INVALID',
      detail: 'Invite token HMAC-SHA256 signature encoding or length is invalid.',
      claims: null,
    });
  }

  // Verify HMAC-SHA256 in constant time BEFORE parsing untrusted payload JSON.
  const expectedMacBytes = await computeHmacSha256Bytes(
    secretBytes,
    buildInviteSigningMessage(payloadB64),
  );
  if (!constantTimeBytesEqual(expectedMacBytes, presentedMacBytes)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_SIGNATURE_INVALID',
      detail: 'Invite token HMAC-SHA256 verification failed; payload or role may have been tampered.',
      claims: null,
    });
  }

  const payloadBytes = decodeBase64UrlStrict(payloadB64);
  if (payloadBytes === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite payload Base64URL encoding is malformed.',
      claims: null,
    });
  }

  const payloadText = bytesToUtf8Strict(payloadBytes);
  if (payloadText === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite payload is not valid UTF-8.',
      claims: null,
    });
  }

  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(payloadText);
  } catch (_err: unknown) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite payload is not valid JSON.',
      claims: null,
    });
  }

  const claims = parseCorporateInvitePayload(rawParsed);
  if (claims === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite payload claims failed schema validation.',
      claims: null,
    });
  }

  if (
    input.expectedOrganizationId !== undefined &&
    input.expectedOrganizationId.trim() !== claims.organizationId
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'ORGANIZATION_MISMATCH',
      detail: `Invite belongs to organization ${claims.organizationId}, not ${input.expectedOrganizationId.trim()}.`,
      claims,
    });
  }

  if (input.inviteRecord !== undefined) {
    const rec = input.inviteRecord;
    if (
      rec.inviteId !== claims.inviteId ||
      rec.organizationId !== claims.organizationId ||
      rec.email !== claims.email ||
      rec.role !== claims.role
    ) {
      return Object.freeze({
        ok: false,
        errorCode: 'INVITE_RECORD_MISMATCH',
        detail: 'Persisted invite record does not match the authenticated token claims.',
        claims,
      });
    }
  }

  if (
    input.inviteRecord?.status === 'revoked' ||
    input.revokedInviteIds?.has(claims.inviteId) === true
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_REVOKED',
      detail: `Invite ${claims.inviteId} has been revoked.`,
      claims,
    });
  }

  if (
    input.inviteRecord?.status === 'accepted' ||
    input.consumedInviteIds?.has(claims.inviteId) === true
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_ALREADY_USED',
      detail: `Invite ${claims.inviteId} has already been consumed (single-use policy).`,
      claims,
    });
  }

  const issuedAtMs = parseStrictIsoTimestampMs(claims.issuedAtIso);
  const expiresAtMs = parseStrictIsoTimestampMs(claims.expiresAtIso);
  if (issuedAtMs === null || expiresAtMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_TOKEN_MALFORMED',
      detail: 'Invite timestamps are invalid.',
      claims,
    });
  }

  if (nowMs < issuedAtMs) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_NOT_YET_VALID',
      detail: `Invite ${claims.inviteId} is not valid before ${claims.issuedAtIso}.`,
      claims,
    });
  }

  if (nowMs >= expiresAtMs) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVITE_EXPIRED',
      detail: `Invite ${claims.inviteId} expired at ${claims.expiresAtIso}.`,
      claims,
    });
  }

  if (normalizedAcceptingEmail !== claims.email) {
    return Object.freeze({
      ok: false,
      errorCode: 'EMAIL_MISMATCH',
      detail: `Invite is bound to ${claims.email}, but acceptance was attempted by ${normalizedAcceptingEmail}.`,
      claims,
    });
  }

  const normalizedNowIso = new Date(nowMs).toISOString();
  const membership: OrganizationMembershipRecord = Object.freeze({
    membershipId: `mem-${generateRandomHex(12)}`,
    organizationId: claims.organizationId,
    userId: acceptingUserId,
    email: claims.email,
    role: claims.role,
    joinedVia: 'corporate_invite',
    sourceInviteId: claims.inviteId,
    grantedAtIso: normalizedNowIso,
    grantedByUserId: claims.issuerUserId,
  });

  const updatedInviteRecord: CorporateInviteRecord | null =
    input.inviteRecord !== undefined
      ? Object.freeze({
          ...input.inviteRecord,
          status: 'accepted',
          acceptedAtIso: normalizedNowIso,
          acceptedByUserId: acceptingUserId,
        })
      : null;

  const updatedConsumedInviteIds = new Set<string>(input.consumedInviteIds ?? []);
  updatedConsumedInviteIds.add(claims.inviteId);

  return Object.freeze({
    ok: true,
    membership,
    acceptedInviteId: claims.inviteId,
    updatedInviteRecord,
    updatedConsumedInviteIds,
    claims,
  });
}

// ---------------------------------------------------------------------------
// Public API 3: Enterprise SAML 2.0 SSO Configuration, AuthnRequest & Verification
// ---------------------------------------------------------------------------

/**
 * Validates and normalizes an enterprise SAML 2.0 Identity Provider configuration:
 * requires HTTPS endpoints (`ssoUrl`, `acsUrl`), explicit allowed email domains,
 * valid X.509 SHA-256 fingerprint, bounded clock skew, and non-owner default role.
 */
export function validateSaml2IdpConfig(config: Saml2IdpConfig): Saml2ConfigValidationResult {
  const issues: Saml2ConfigIssue[] = [];

  const organizationId = typeof config.organizationId === 'string' ? config.organizationId.trim() : '';
  if (organizationId.length === 0 || organizationId === LOCAL_GUEST_ORGANIZATION_ID) {
    issues.push(
      Object.freeze({
        code: 'INVALID_ORGANIZATION_ID',
        field: 'organizationId',
        detail: 'organizationId must be a non-empty enterprise tenant identifier.',
      }),
    );
  }

  const idpEntityId = typeof config.idpEntityId === 'string' ? config.idpEntityId.trim() : '';
  if (
    idpEntityId.length === 0 ||
    idpEntityId.length > 1024 ||
    ASCII_CONTROL_PATTERN.test(idpEntityId) ||
    /\s/.test(idpEntityId)
  ) {
    issues.push(
      Object.freeze({
        code: 'INVALID_IDP_ENTITY_ID',
        field: 'idpEntityId',
        detail: 'idpEntityId must be a non-empty URI identifier without whitespace or control chars.',
      }),
    );
  }

  const spEntityId = typeof config.spEntityId === 'string' ? config.spEntityId.trim() : '';
  if (
    spEntityId.length === 0 ||
    spEntityId.length > 1024 ||
    ASCII_CONTROL_PATTERN.test(spEntityId) ||
    /\s/.test(spEntityId)
  ) {
    issues.push(
      Object.freeze({
        code: 'INVALID_SP_ENTITY_ID',
        field: 'spEntityId',
        detail: 'spEntityId must be a non-empty URI identifier without whitespace or control chars.',
      }),
    );
  }

  if (!isValidHttpsUrl(config.ssoUrl)) {
    issues.push(
      Object.freeze({
        code: 'INSECURE_OR_INVALID_SSO_URL',
        field: 'ssoUrl',
        detail: 'ssoUrl must be a valid https:// URL without embedded credentials.',
      }),
    );
  }

  if (!isValidHttpsUrl(config.acsUrl)) {
    issues.push(
      Object.freeze({
        code: 'INSECURE_OR_INVALID_ACS_URL',
        field: 'acsUrl',
        detail: 'acsUrl must be a valid https:// URL without embedded credentials.',
      }),
    );
  }

  const normalizedDomains: string[] = [];
  const seenDomains = new Set<string>();
  if (!Array.isArray(config.allowedEmailDomains) || config.allowedEmailDomains.length === 0) {
    issues.push(
      Object.freeze({
        code: 'EMPTY_ALLOWED_EMAIL_DOMAINS',
        field: 'allowedEmailDomains',
        detail: 'At least one allowed corporate email domain is required to block cross-tenant takeover.',
      }),
    );
  } else {
    for (const rawDomain of config.allowedEmailDomains) {
      const normalized = normalizeEmailDomain(rawDomain);
      if (normalized === null) {
        issues.push(
          Object.freeze({
            code: 'INVALID_EMAIL_DOMAIN',
            field: 'allowedEmailDomains',
            detail: `Invalid email domain in allowlist: ${String(rawDomain)}.`,
          }),
        );
      } else if (!seenDomains.has(normalized)) {
        seenDomains.add(normalized);
        normalizedDomains.push(normalized);
      }
    }
  }

  const normalizedFingerprint = normalizeSha256Fingerprint(config.x509CertFingerprintSha256);
  if (normalizedFingerprint === null) {
    issues.push(
      Object.freeze({
        code: 'INVALID_X509_FINGERPRINT',
        field: 'x509CertFingerprintSha256',
        detail: 'x509CertFingerprintSha256 must be a valid 64-hex SHA-256 X.509 fingerprint.',
      }),
    );
  }

  if (!isOrganizationMemberRole(config.defaultRole)) {
    issues.push(
      Object.freeze({
        code: 'INVALID_DEFAULT_ROLE',
        field: 'defaultRole',
        detail: `Unsupported defaultRole: ${String(config.defaultRole)}.`,
      }),
    );
  } else if (config.defaultRole === 'owner') {
    issues.push(
      Object.freeze({
        code: 'OWNER_DEFAULT_ROLE_FORBIDDEN',
        field: 'defaultRole',
        detail: 'defaultRole must obey least privilege and cannot auto-grant owner.',
      }),
    );
  }

  const normalizedMapping: Record<string, OrganizationMemberRole> = {};
  const rawRoleMapping: unknown = config.roleAttributeMapping;
  if (
    typeof rawRoleMapping !== 'object' ||
    rawRoleMapping === null ||
    Array.isArray(rawRoleMapping)
  ) {
    issues.push(
      Object.freeze({
        code: 'INVALID_ROLE_MAPPING_VALUE',
        field: 'roleAttributeMapping',
        detail: 'roleAttributeMapping must be an object mapping SAML group names to organization roles.',
      }),
    );
  } else {
    for (const [groupKey, mappedRole] of Object.entries(
      rawRoleMapping as Readonly<Record<string, unknown>>,
    )) {
      const trimmedKey = groupKey.trim();
      if (
        trimmedKey.length === 0 ||
        trimmedKey === '__proto__' ||
        trimmedKey === 'constructor' ||
        trimmedKey === 'prototype'
      ) {
        issues.push(
          Object.freeze({
            code: 'INVALID_ROLE_MAPPING_KEY',
            field: 'roleAttributeMapping',
            detail: 'roleAttributeMapping keys must be non-empty, safe SAML group identifiers.',
          }),
        );
        continue;
      }
      if (!isOrganizationMemberRole(mappedRole)) {
        issues.push(
          Object.freeze({
            code: 'INVALID_ROLE_MAPPING_VALUE',
            field: 'roleAttributeMapping',
            detail: `Invalid mapped role for group "${trimmedKey}": ${String(mappedRole)}.`,
          }),
        );
        continue;
      }
      Object.defineProperty(normalizedMapping, trimmedKey, {
        value: mappedRole,
        enumerable: true,
        writable: false,
        configurable: false,
      });
    }
  }

  if (
    !Number.isFinite(config.maxClockSkewSeconds) ||
    config.maxClockSkewSeconds < 0 ||
    config.maxClockSkewSeconds > MAX_SAML_CLOCK_SKEW_SECONDS
  ) {
    issues.push(
      Object.freeze({
        code: 'INVALID_CLOCK_SKEW',
        field: 'maxClockSkewSeconds',
        detail: `maxClockSkewSeconds must be between 0 and ${MAX_SAML_CLOCK_SKEW_SECONDS}.`,
      }),
    );
  }

  const rawStrategy: unknown = config.groupConflictStrategy ?? 'highest_explicit';
  let groupConflictStrategy: SamlGroupConflictStrategy = 'highest_explicit';
  if (rawStrategy === 'highest_explicit' || rawStrategy === 'least_privilege') {
    groupConflictStrategy = rawStrategy;
  } else {
    issues.push(
      Object.freeze({
        code: 'INVALID_GROUP_CONFLICT_STRATEGY',
        field: 'groupConflictStrategy',
        detail: `Unsupported groupConflictStrategy: ${String(rawStrategy)}.`,
      }),
    );
  }

  if (issues.length > 0 || normalizedFingerprint === null || config.defaultRole === 'owner') {
    return Object.freeze({
      valid: false,
      issues: Object.freeze(issues),
      normalizedConfig: null,
    });
  }

  const normalizedConfig: NormalizedSaml2IdpConfig = Object.freeze({
    organizationId,
    idpEntityId,
    ssoUrl: config.ssoUrl.trim(),
    spEntityId,
    acsUrl: config.acsUrl.trim(),
    allowedEmailDomains: Object.freeze(normalizedDomains),
    x509CertFingerprintSha256: normalizedFingerprint,
    defaultRole: config.defaultRole,
    roleAttributeMapping: Object.freeze(normalizedMapping),
    maxClockSkewSeconds: config.maxClockSkewSeconds,
    groupConflictStrategy,
  });

  return Object.freeze({
    valid: true,
    issues: Object.freeze([]) as readonly [],
    normalizedConfig,
  });
}

/**
 * Generates an XML-injection-safe `<samlp:AuthnRequest>` document and a safe
 * HTTPS redirect URL carrying the Base64-encoded `SAMLRequest` and optional `RelayState`.
 */
export function buildSaml2AuthnRequest(
  config: Saml2IdpConfig,
  requestId: string,
  issuedAtIso: string,
  relayState?: string,
): BuildSaml2AuthnRequestResult {
  const validation = validateSaml2IdpConfig(config);
  if (!validation.valid) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_IDP_CONFIG',
      detail: 'Cannot build SAML 2.0 AuthnRequest with an invalid IdP configuration.',
      configIssues: validation.issues,
    });
  }

  const trimmedRequestId = typeof requestId === 'string' ? requestId.trim() : '';
  if (
    trimmedRequestId.length === 0 ||
    trimmedRequestId.length > 256 ||
    ASCII_CONTROL_PATTERN.test(trimmedRequestId)
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_REQUEST_ID',
      detail: 'requestId must be a non-empty string (<= 256 chars) without ASCII control characters.',
    });
  }

  const issuedAtMs = parseStrictIsoTimestampMs(issuedAtIso);
  if (issuedAtMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ISSUED_AT',
      detail: `Invalid ISO-8601 issuedAtIso timestamp: ${issuedAtIso}.`,
    });
  }

  let validatedRelayState: string | undefined;
  if (relayState !== undefined) {
    if (
      typeof relayState !== 'string' ||
      relayState.length > 512 ||
      ASCII_CONTROL_PATTERN.test(relayState) ||
      UNSAFE_URI_SCHEME_PATTERN.test(relayState) ||
      relayState.trimStart().startsWith('//')
    ) {
      return Object.freeze({
        ok: false,
        errorCode: 'INVALID_RELAY_STATE',
        detail: 'relayState must be <= 512 chars without control characters, unsafe URI schemes, or protocol-relative redirects.',
      });
    }
    validatedRelayState = relayState;
  }

  const normalizedIssuedAtIso = new Date(issuedAtMs).toISOString();
  const norm = validation.normalizedConfig;

  const xml =
    `<samlp:AuthnRequest` +
    ` xmlns:samlp="${escapeXml(SAML2_PROTOCOL_NS)}"` +
    ` xmlns:saml="${escapeXml(SAML2_ASSERTION_NS)}"` +
    ` ID="${escapeXml(trimmedRequestId)}"` +
    ` Version="2.0"` +
    ` IssueInstant="${escapeXml(normalizedIssuedAtIso)}"` +
    ` Destination="${escapeXml(norm.ssoUrl)}"` +
    ` ProtocolBinding="${escapeXml(SAML2_BINDING_HTTP_POST)}"` +
    ` AssertionConsumerServiceURL="${escapeXml(norm.acsUrl)}">` +
    `<saml:Issuer>${escapeXml(norm.spEntityId)}</saml:Issuer>` +
    `<samlp:NameIDPolicy Format="${escapeXml(SAML2_NAMEID_EMAIL_FORMAT)}" AllowCreate="true"/>` +
    `</samlp:AuthnRequest>`;

  const samlRequestBase64 = encodeBase64Standard(utf8ToBytes(xml));
  const redirectTarget = new URL(norm.ssoUrl);
  redirectTarget.searchParams.set('SAMLRequest', samlRequestBase64);
  if (validatedRelayState !== undefined && validatedRelayState.length > 0) {
    redirectTarget.searchParams.set('RelayState', validatedRelayState);
  }

  return Object.freeze({
    ok: true,
    requestId: trimmedRequestId,
    issuedAtIso: normalizedIssuedAtIso,
    xml,
    samlRequestBase64,
    redirectUrl: redirectTarget.toString(),
    destinationUrl: norm.ssoUrl,
    ...(validatedRelayState !== undefined ? { relayState: validatedRelayState } : {}),
  });
}

function resolveSamlRoleFromGroups(
  groups: readonly string[],
  normalizedConfig: NormalizedSaml2IdpConfig,
): {
  readonly role: OrganizationMemberRole;
  readonly roleResolutionSource: 'explicit_group_mapping' | 'default_role_fallback';
  readonly matchedGroups: readonly string[];
} {
  // Use a Map backed by Object.entries so prototype keys (__proto__, constructor) can never match.
  const mapping = new Map<string, OrganizationMemberRole>(
    Object.entries(normalizedConfig.roleAttributeMapping),
  );

  const matchedGroups: string[] = [];
  const matchedRoles: OrganizationMemberRole[] = [];
  const seenGroups = new Set<string>();

  for (const rawGroup of groups) {
    if (typeof rawGroup !== 'string') {
      continue;
    }
    const trimmed = rawGroup.trim();
    if (trimmed.length === 0 || seenGroups.has(trimmed)) {
      continue;
    }
    const mapped = mapping.get(trimmed);
    if (mapped !== undefined) {
      seenGroups.add(trimmed);
      matchedGroups.push(trimmed);
      matchedRoles.push(mapped);
    }
  }

  if (matchedRoles.length === 0) {
    // Defense-in-depth: fallback never auto-promotes to owner.
    const defaultCandidate: string = normalizedConfig.defaultRole;
    const safeDefault: OrganizationMemberRole =
      defaultCandidate === 'owner' ? 'viewer' : normalizedConfig.defaultRole;
    return Object.freeze({
      role: safeDefault,
      roleResolutionSource: 'default_role_fallback',
      matchedGroups: Object.freeze([]),
    });
  }

  let selected: OrganizationMemberRole = matchedRoles[0] ?? normalizedConfig.defaultRole;
  for (let i = 1; i < matchedRoles.length; i += 1) {
    const candidate = matchedRoles[i];
    if (candidate === undefined) {
      continue;
    }
    const candidateRank = ROLE_PRIVILEGE_RANK[candidate];
    const selectedRank = ROLE_PRIVILEGE_RANK[selected];
    if (normalizedConfig.groupConflictStrategy === 'least_privilege') {
      if (candidateRank < selectedRank) {
        selected = candidate;
      }
    } else if (candidateRank > selectedRank) {
      selected = candidate;
    }
  }

  return Object.freeze({
    role: selected,
    roleResolutionSource: 'explicit_group_mapping',
    matchedGroups: Object.freeze(matchedGroups),
  });
}

/**
 * Verifies a parsed SAML 2.0 assertion against the enterprise IdP security
 * contract: mandatory XML signature verification, X.509 fingerprint pinning,
 * replay protection, strict issuer/audience/recipient matching, temporal window
 * `[notBefore - skew, notOnOrAfter + skew]`, corporate email domain allowlist,
 * and least-privilege group-to-role mapping.
 */
export async function verifySaml2AssertionContract(
  config: Saml2IdpConfig,
  assertion: ParsedSaml2Assertion,
  nowIso: string,
  seenAssertionIds: ReadonlySet<string>,
  signatureVerifier: SamlSignatureVerifierPort,
): Promise<VerifySaml2AssertionResult> {
  const configValidation = validateSaml2IdpConfig(config);
  if (!configValidation.valid) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_IDP_CONFIG',
      detail: 'SAML 2.0 IdP configuration failed validation.',
      configIssues: configValidation.issues,
    });
  }
  const norm = configValidation.normalizedConfig;

  const nowMs = parseStrictIsoTimestampMs(nowIso);
  if (nowMs === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_VERIFICATION_TIME',
      detail: `Invalid ISO-8601 nowIso timestamp: ${nowIso}.`,
    });
  }

  const assertionId = typeof assertion.assertionId === 'string' ? assertion.assertionId.trim() : '';
  const issuedAtMs = parseStrictIsoTimestampMs(assertion.issuedAtIso);
  const notBeforeMs = parseStrictIsoTimestampMs(assertion.notBeforeIso);
  const notOnOrAfterMs = parseStrictIsoTimestampMs(assertion.notOnOrAfterIso);

  if (
    assertionId.length === 0 ||
    issuedAtMs === null ||
    notBeforeMs === null ||
    notOnOrAfterMs === null ||
    notBeforeMs >= notOnOrAfterMs ||
    !Array.isArray(assertion.groups)
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_ASSERTION_FIELDS',
      detail: 'SAML assertion is missing required fields or has an inverted validity window.',
    });
  }

  // 1. Cryptographic XML signature & pinned X.509 fingerprint verification (fail-closed).
  const signedXml = typeof assertion.signedXml === 'string' ? assertion.signedXml.trim() : '';
  const signatureValueBase64 =
    typeof assertion.signatureValueBase64 === 'string' ? assertion.signatureValueBase64.trim() : '';
  const presentedFingerprint = normalizeSha256Fingerprint(assertion.signingCertFingerprintSha256);

  if (signedXml.length === 0 || signatureValueBase64.length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_INVALID',
      detail: 'Unsigned SAML 2.0 assertion rejected: signedXml and signatureValueBase64 are required.',
    });
  }

  if (
    presentedFingerprint === null ||
    !constantTimeAsciiEqual(presentedFingerprint, norm.x509CertFingerprintSha256)
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_INVALID',
      detail: 'Assertion signing X.509 SHA-256 fingerprint does not match pinned IdP configuration.',
    });
  }

  const rawVerifier: unknown = signatureVerifier;
  if (
    rawVerifier === null ||
    typeof rawVerifier !== 'object' ||
    typeof (rawVerifier as { readonly verifyXmlSignature?: unknown }).verifyXmlSignature !==
      'function'
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_INVALID',
      detail: 'A valid SamlSignatureVerifierPort implementation is required.',
    });
  }

  let sigValid = false;
  let sigDetail = 'XML digital signature verification returned false.';
  try {
    const rawOutcome: unknown = await signatureVerifier.verifyXmlSignature(
      Object.freeze({
        assertionId,
        signedXml,
        signatureValueBase64,
        expectedCertFingerprintSha256: norm.x509CertFingerprintSha256,
        presentedCertFingerprintSha256: presentedFingerprint,
        idpEntityId: norm.idpEntityId,
      }),
    );
    if (typeof rawOutcome === 'boolean') {
      sigValid = rawOutcome;
    } else if (typeof rawOutcome === 'object' && rawOutcome !== null) {
      const outcomeRec = rawOutcome as { readonly valid?: unknown; readonly detail?: unknown };
      sigValid = outcomeRec.valid === true;
      if (typeof outcomeRec.detail === 'string' && outcomeRec.detail.trim().length > 0) {
        sigDetail = outcomeRec.detail.trim();
      }
    }
  } catch (err: unknown) {
    sigValid = false;
    sigDetail =
      err instanceof Error
        ? `XML signature verifier threw an error: ${err.message}`
        : 'XML signature verifier threw a non-Error value.';
  }

  if (!sigValid) {
    return Object.freeze({
      ok: false,
      errorCode: 'SIGNATURE_INVALID',
      detail: sigDetail,
    });
  }

  // 2. Replay attack protection.
  if (seenAssertionIds.has(assertionId)) {
    return Object.freeze({
      ok: false,
      errorCode: 'ASSERTION_REPLAY_DETECTED',
      detail: `SAML assertion ${assertionId} was already processed (replay attack blocked).`,
    });
  }

  // 3. Strict Issuer, Audience, and Recipient verification.
  if (assertion.issuer !== norm.idpEntityId) {
    return Object.freeze({
      ok: false,
      errorCode: 'ISSUER_MISMATCH',
      detail: `Assertion issuer "${assertion.issuer}" does not match configured idpEntityId "${norm.idpEntityId}".`,
    });
  }

  if (assertion.audience !== norm.spEntityId) {
    return Object.freeze({
      ok: false,
      errorCode: 'AUDIENCE_MISMATCH',
      detail: `Assertion audience "${assertion.audience}" does not match configured spEntityId "${norm.spEntityId}".`,
    });
  }

  if (assertion.recipient !== norm.acsUrl) {
    return Object.freeze({
      ok: false,
      errorCode: 'RECIPIENT_MISMATCH',
      detail: `Assertion recipient "${assertion.recipient}" does not match configured acsUrl "${norm.acsUrl}".`,
    });
  }

  // 4. Temporal window enforcement: [notBefore - skew, notOnOrAfter + skew].
  const skewMs = norm.maxClockSkewSeconds * 1000;
  if (nowMs < notBeforeMs - skewMs) {
    return Object.freeze({
      ok: false,
      errorCode: 'ASSERTION_NOT_YET_VALID',
      detail: `Assertion is not yet valid at ${nowIso} (notBefore=${assertion.notBeforeIso}, skew=${norm.maxClockSkewSeconds}s).`,
    });
  }

  if (nowMs > notOnOrAfterMs + skewMs) {
    return Object.freeze({
      ok: false,
      errorCode: 'ASSERTION_EXPIRED',
      detail: `Assertion expired at ${assertion.notOnOrAfterIso} (now=${nowIso}, skew=${norm.maxClockSkewSeconds}s).`,
    });
  }

  // 5. Email validation & cross-tenant allowed domain enforcement.
  const normalizedEmail = normalizeAndValidateEmail(assertion.nameIdEmail);
  if (normalizedEmail === null) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_SUBJECT_EMAIL',
      detail: `SAML NameID email is invalid: ${String(assertion.nameIdEmail)}.`,
    });
  }

  const emailDomain = extractEmailDomain(normalizedEmail);
  if (emailDomain === null || !norm.allowedEmailDomains.includes(emailDomain)) {
    return Object.freeze({
      ok: false,
      errorCode: 'DOMAIN_NOT_ALLOWED',
      detail: `Email domain "${String(emailDomain)}" is outside tenant allowlist [${norm.allowedEmailDomains.join(', ')}].`,
    });
  }

  // 6. Least-privilege role resolution.
  const roleResolution = resolveSamlRoleFromGroups(assertion.groups, norm);
  const normalizedNowIso = new Date(nowMs).toISOString();
  const userHash = await computeSha256HexUtf8(`${norm.organizationId}:${normalizedEmail}`);
  const resolvedUserId =
    assertion.subjectUserId !== undefined && assertion.subjectUserId.trim().length > 0
      ? assertion.subjectUserId.trim()
      : `sso-${userHash.slice(0, 24)}`;

  const summary: VerifiedSaml2AssertionSummary = Object.freeze({
    assertionId,
    organizationId: norm.organizationId,
    userId: resolvedUserId,
    email: normalizedEmail,
    emailDomain,
    role: roleResolution.role,
    roleResolutionSource: roleResolution.roleResolutionSource,
    matchedGroups: roleResolution.matchedGroups,
    verifiedAtIso: normalizedNowIso,
    idpEntityId: norm.idpEntityId,
  });

  const membership: OrganizationMembershipRecord = Object.freeze({
    membershipId: `mem-${generateRandomHex(12)}`,
    organizationId: norm.organizationId,
    userId: resolvedUserId,
    email: normalizedEmail,
    role: roleResolution.role,
    joinedVia: 'sso_saml2',
    sourceSamlAssertionId: assertionId,
    grantedAtIso: normalizedNowIso,
    grantedByUserId: `idp:${norm.idpEntityId}`,
  });

  const session: AuthenticatedSession = Object.freeze({
    sessionId: `sess-sso-${generateRandomHex(12)}`,
    userId: resolvedUserId,
    email: normalizedEmail,
    mode: 'authenticated_sso_saml2',
    organizationId: norm.organizationId,
    role: roleResolution.role,
    requiresCard: false,
    localProjectsUnlimited: true,
    cloudSyncEnabled: true,
    createdAtIso: normalizedNowIso,
    migratedFromGuestId: null,
    openLocalProjectIds: Object.freeze([]),
    pendingCloudMigrationProjectIds: Object.freeze([]),
    capabilities: buildCapabilitiesForRole(roleResolution.role),
  });

  const updatedSeenAssertionIds = new Set<string>(seenAssertionIds);
  updatedSeenAssertionIds.add(assertionId);

  return Object.freeze({
    ok: true,
    assertion: summary,
    membership,
    session,
    updatedSeenAssertionIds,
  });
}
