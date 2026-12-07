// AGPL-3.0-only — Clean-room HMAC-SHA256 authentication and scoped MCP token verification (AT-096).

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { MCP_PRIVILEGE_SCOPES, type McpPrivilegeScope } from '../src/domain/mcpServerRegistry.ts';

export const USER_ROLES = ['owner', 'admin', 'technical_lead', 'analyst', 'viewer'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SELF_ISSUABLE_ROLES = ['analyst', 'technical_lead', 'viewer', 'owner'] as const;
export type SelfIssuableRole = (typeof SELF_ISSUABLE_ROLES)[number];

export const PRODUCTION_SELF_ISSUABLE_ROLES = ['analyst', 'viewer'] as const;
export type ProductionSelfIssuableRole = (typeof PRODUCTION_SELF_ISSUABLE_ROLES)[number];

export const SESSION_COOKIE_NAME = 'ecbyts_session' as const;
export const CSRF_COOKIE_NAME = 'ecbyts_csrf' as const;

export const DEFAULT_ORGANIZATION_ID = 'org-local-default' as const;
export const DEFAULT_SESSION_TTL_SECONDS = 3600;
export const DEFAULT_MCP_TOKEN_TTL_SECONDS = 3600;

export interface UserSessionTokenPayload {
  readonly kind: 'user_session';
  readonly sub: string;
  readonly organizationId: string;
  readonly role: UserRole;
  readonly sid?: string;
  readonly fid?: string;
  readonly mfaVerifiedAtIso?: string;
  readonly issuedAtSec: number;
  readonly expiresAtSec: number;
}

export type SessionClaims = UserSessionTokenPayload;

export interface McpTokenPayload {
  readonly kind: 'mcp_token';
  readonly jti?: string;
  readonly agentId: string;
  readonly organizationId: string;
  readonly issuedByEmail: string;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly issuedAtSec: number;
  readonly expiresAtSec: number;
}

export type AuthTokenPayload = UserSessionTokenPayload | McpTokenPayload;

export type TokenVerificationFailureReason =
  | 'malformed_token'
  | 'invalid_signature'
  | 'invalid_payload'
  | 'token_expired';

export type TokenVerificationResult =
  | { readonly ok: true; readonly payload: AuthTokenPayload }
  | { readonly ok: false; readonly reason: TokenVerificationFailureReason };

const PROCESS_EPHEMERAL_SIGNING_KEY: Buffer = randomBytes(32);
const MIN_ENV_SECRET_LENGTH = 32;
const MAX_TOKEN_LENGTH = 8192;

const BASE64URL_SEGMENT_REGEX = /^[A-Za-z0-9_-]+$/;
const ORGANIZATION_ID_REGEX = /^[a-z0-9_-]{2,64}$/;
const EMAIL_BASIC_REGEX = /^[^\s@]+@[^\s@]+$/;
const AGENT_ID_REGEX = /^[A-Za-z0-9._:@/-]{2,128}$/;
const SESSION_OR_FAMILY_ID_REGEX = /^[A-Za-z0-9._:-]{4,128}$/;

const USER_ROLE_SET: ReadonlySet<string> = new Set(USER_ROLES);
const SELF_ISSUABLE_ROLE_SET: ReadonlySet<string> = new Set(SELF_ISSUABLE_ROLES);
const PRODUCTION_SELF_ISSUABLE_ROLE_SET: ReadonlySet<string> = new Set(
  PRODUCTION_SELF_ISSUABLE_ROLES,
);
const MCP_SCOPE_SET: ReadonlySet<string> = new Set(MCP_PRIVILEGE_SCOPES);

const FULL_MCP_SCOPES: readonly McpPrivilegeScope[] = Object.freeze([
  'read_only',
  'simulate_pure',
  'mutate_twin',
  'custody_sign',
]);

const ANALYST_MCP_SCOPES: readonly McpPrivilegeScope[] = Object.freeze([
  'read_only',
  'simulate_pure',
  'mutate_twin',
]);

const VIEWER_MCP_SCOPES: readonly McpPrivilegeScope[] = Object.freeze([
  'read_only',
  'simulate_pure',
]);

export function isProductionRuntimeEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return (env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
}

export function resolveSigningKey(secretOverride?: string): Buffer | string {
  if (secretOverride !== undefined) {
    if (secretOverride.length === 0) {
      throw new Error('Explicit signing secret override cannot be empty.');
    }
    return secretOverride;
  }
  const envSecret = (process.env['ECBYTS_AUTH_SECRET'] ?? '').trim();
  if (envSecret.length >= MIN_ENV_SECRET_LENGTH) {
    return envSecret;
  }
  if (isProductionRuntimeEnv(process.env)) {
    throw new Error(
      'ECBYTS_AUTH_SECRET must be configured with at least 32 characters in production.',
    );
  }
  return PROCESS_EPHEMERAL_SIGNING_KEY;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  return normalized.length >= 3 && normalized.length <= 254 && EMAIL_BASIC_REGEX.test(normalized);
}

export function isValidOrganizationId(raw: string): boolean {
  return ORGANIZATION_ID_REGEX.test(raw);
}

export function isValidAgentId(raw: string): boolean {
  return AGENT_ID_REGEX.test(raw);
}

export function isValidUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLE_SET.has(value);
}

export function isSelfIssuableRole(value: unknown): value is SelfIssuableRole {
  return typeof value === 'string' && SELF_ISSUABLE_ROLE_SET.has(value);
}

export function isProductionSelfIssuableRole(value: unknown): value is ProductionSelfIssuableRole {
  return typeof value === 'string' && PRODUCTION_SELF_ISSUABLE_ROLE_SET.has(value);
}

export function isValidMcpPrivilegeScope(value: unknown): value is McpPrivilegeScope {
  return typeof value === 'string' && MCP_SCOPE_SET.has(value);
}

export function getAllowedMcpScopesForRole(role: UserRole): readonly McpPrivilegeScope[] {
  switch (role) {
    case 'owner':
    case 'admin':
    case 'technical_lead':
      return FULL_MCP_SCOPES;
    case 'analyst':
      return ANALYST_MCP_SCOPES;
    case 'viewer':
      return VIEWER_MCP_SCOPES;
  }
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function parseAndValidatePayload(parsed: unknown): AuthTokenPayload | null {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  const kind = record['kind'];
  const organizationId = record['organizationId'];
  const issuedAtSec = record['issuedAtSec'];
  const expiresAtSec = record['expiresAtSec'];

  if (
    typeof organizationId !== 'string' ||
    !isValidOrganizationId(organizationId) ||
    !isNonNegativeSafeInteger(issuedAtSec) ||
    !isNonNegativeSafeInteger(expiresAtSec) ||
    expiresAtSec <= issuedAtSec
  ) {
    return null;
  }

  if (kind === 'user_session') {
    const sub = record['sub'];
    const role = record['role'];
    const rawSid = record['sid'];
    const rawFid = record['fid'];
    const rawMfa = record['mfaVerifiedAtIso'];
    if (typeof sub !== 'string' || !isValidEmail(sub) || !isValidUserRole(role)) {
      return null;
    }
    if (
      rawSid !== undefined &&
      (typeof rawSid !== 'string' || !SESSION_OR_FAMILY_ID_REGEX.test(rawSid))
    ) {
      return null;
    }
    if (
      rawFid !== undefined &&
      (typeof rawFid !== 'string' || !SESSION_OR_FAMILY_ID_REGEX.test(rawFid))
    ) {
      return null;
    }
    if (
      rawMfa !== undefined &&
      (typeof rawMfa !== 'string' || rawMfa.length === 0 || rawMfa.length > 64 || !Number.isFinite(Date.parse(rawMfa)))
    ) {
      return null;
    }
    return {
      kind: 'user_session',
      sub: normalizeEmail(sub),
      organizationId,
      role,
      ...(rawSid !== undefined ? { sid: rawSid } : {}),
      ...(rawFid !== undefined ? { fid: rawFid } : {}),
      ...(rawMfa !== undefined ? { mfaVerifiedAtIso: rawMfa } : {}),
      issuedAtSec,
      expiresAtSec,
    };
  }

  if (kind === 'mcp_token') {
    const rawJti = record['jti'];
    const agentId = record['agentId'];
    const issuedByEmail = record['issuedByEmail'];
    const rawScopes = record['grantedScopes'];
    if (
      (rawJti !== undefined &&
        (typeof rawJti !== 'string' || !SESSION_OR_FAMILY_ID_REGEX.test(rawJti))) ||
      typeof agentId !== 'string' ||
      !isValidAgentId(agentId) ||
      typeof issuedByEmail !== 'string' ||
      !isValidEmail(issuedByEmail) ||
      !Array.isArray(rawScopes)
    ) {
      return null;
    }
    const grantedScopes: McpPrivilegeScope[] = [];
    const seen = new Set<McpPrivilegeScope>();
    for (const item of rawScopes) {
      if (!isValidMcpPrivilegeScope(item)) {
        return null;
      }
      if (!seen.has(item)) {
        seen.add(item);
        grantedScopes.push(item);
      }
    }
    return {
      kind: 'mcp_token',
      ...(rawJti !== undefined ? { jti: rawJti } : {}),
      agentId,
      organizationId,
      issuedByEmail: normalizeEmail(issuedByEmail),
      grantedScopes: Object.freeze(grantedScopes),
      issuedAtSec,
      expiresAtSec,
    };
  }

  return null;
}

export function issueSignedToken(payload: AuthTokenPayload, secretOverride?: string): string {
  const validated = parseAndValidatePayload(payload);
  if (validated === null) {
    throw new Error('Cannot sign invalid authentication token payload.');
  }
  const key = resolveSigningKey(secretOverride);
  const encodedPayload = Buffer.from(JSON.stringify(validated), 'utf8').toString('base64url');
  const signature = createHmac('sha256', key).update(encodedPayload, 'utf8').digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySignedToken(
  token: string,
  secretOverride?: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): TokenVerificationResult {
  if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, reason: 'malformed_token' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, reason: 'malformed_token' };
  }

  const encodedPayload = parts[0];
  const encodedSignature = parts[1];
  if (
    encodedPayload === undefined ||
    encodedSignature === undefined ||
    encodedPayload.length === 0 ||
    encodedSignature.length === 0 ||
    !BASE64URL_SEGMENT_REGEX.test(encodedPayload) ||
    !BASE64URL_SEGMENT_REGEX.test(encodedSignature)
  ) {
    return { ok: false, reason: 'malformed_token' };
  }

  if (secretOverride !== undefined && secretOverride.length === 0) {
    return { ok: false, reason: 'invalid_signature' };
  }

  const key = resolveSigningKey(secretOverride);
  const expectedSigBytes = createHmac('sha256', key).update(encodedPayload, 'utf8').digest();
  const providedSigBytes = Buffer.from(encodedSignature, 'base64url');

  if (
    providedSigBytes.length !== expectedSigBytes.length ||
    providedSigBytes.toString('base64url') !== encodedSignature ||
    !timingSafeEqual(providedSigBytes, expectedSigBytes)
  ) {
    return { ok: false, reason: 'invalid_signature' };
  }

  let parsedPayload: unknown;
  try {
    const decodedText = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    parsedPayload = JSON.parse(decodedText);
  } catch {
    return { ok: false, reason: 'invalid_payload' };
  }

  const validated = parseAndValidatePayload(parsedPayload);
  if (validated === null) {
    return { ok: false, reason: 'invalid_payload' };
  }

  if (!(validated.expiresAtSec > nowSec)) {
    return { ok: false, reason: 'token_expired' };
  }

  return { ok: true, payload: validated };
}

export type AuthSource = 'bearer' | 'cookie';

export interface AuthenticatedRequestContext {
  readonly payload: AuthTokenPayload;
  readonly authSource: AuthSource;
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (header === null) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export function parseCookieHeader(cookieHeader: string | null): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  if (typeof cookieHeader !== 'string' || cookieHeader.trim().length === 0) {
    return out;
  }
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const name = pair.slice(0, eqIdx).trim();
    const value = pair.slice(eqIdx + 1).trim();
    if (name.length > 0 && !out.has(name)) {
      out.set(name, value);
    }
  }
  return out;
}

export function extractSessionCookieToken(
  request: Request,
  cookieName: string = SESSION_COOKIE_NAME,
): string | null {
  const cookies = parseCookieHeader(request.headers.get('cookie'));
  const raw = cookies.get(cookieName);
  return raw !== undefined && raw.length > 0 ? raw : null;
}

export function authenticateRequestWithSource(
  request: Request,
  secretOverride?: string,
): AuthenticatedRequestContext | null {
  const rawAuthHeader = request.headers.get('authorization');
  if (rawAuthHeader !== null) {
    const bearerToken = extractBearerToken(request);
    if (bearerToken === null) {
      return null;
    }
    const verified = verifySignedToken(bearerToken, secretOverride);
    return verified.ok ? { payload: verified.payload, authSource: 'bearer' } : null;
  }

  const cookieToken = extractSessionCookieToken(request);
  if (cookieToken === null) {
    return null;
  }
  const verified = verifySignedToken(cookieToken, secretOverride);
  return verified.ok ? { payload: verified.payload, authSource: 'cookie' } : null;
}

export function authenticateRequest(request: Request, secretOverride?: string): AuthTokenPayload | null {
  return authenticateRequestWithSource(request, secretOverride)?.payload ?? null;
}

export type SupabaseJwtVerificationResult =
  | {
      readonly ok: true;
      readonly email: string;
      readonly sub: string;
      readonly appMetadata?: Readonly<Record<string, unknown>>;
    }
  | { readonly ok: false };

export function verifySupabaseHs256Jwt(
  token: string,
  jwtSecret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): SupabaseJwtVerificationResult {
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    typeof jwtSecret !== 'string' ||
    jwtSecret.length < MIN_ENV_SECRET_LENGTH
  ) {
    return { ok: false };
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false };
  }
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (
    headerSeg === undefined ||
    payloadSeg === undefined ||
    sigSeg === undefined ||
    !BASE64URL_SEGMENT_REGEX.test(headerSeg) ||
    !BASE64URL_SEGMENT_REGEX.test(payloadSeg) ||
    !BASE64URL_SEGMENT_REGEX.test(sigSeg)
  ) {
    return { ok: false };
  }

  let parsedHeader: unknown;
  try {
    parsedHeader = JSON.parse(Buffer.from(headerSeg, 'base64url').toString('utf8'));
  } catch {
    return { ok: false };
  }
  if (
    typeof parsedHeader !== 'object' ||
    parsedHeader === null ||
    (parsedHeader as Record<string, unknown>)['alg'] !== 'HS256'
  ) {
    return { ok: false };
  }

  const signingInput = `${headerSeg}.${payloadSeg}`;
  const expectedSig = createHmac('sha256', jwtSecret).update(signingInput, 'utf8').digest();
  const providedSig = Buffer.from(sigSeg, 'base64url');
  if (
    providedSig.length !== expectedSig.length ||
    providedSig.toString('base64url') !== sigSeg ||
    !timingSafeEqual(providedSig, expectedSig)
  ) {
    return { ok: false };
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(Buffer.from(payloadSeg, 'base64url').toString('utf8'));
  } catch {
    return { ok: false };
  }
  if (typeof parsedPayload !== 'object' || parsedPayload === null || Array.isArray(parsedPayload)) {
    return { ok: false };
  }
  const claims = parsedPayload as Record<string, unknown>;
  const exp = claims['exp'];
  const email = claims['email'];
  const sub = claims['sub'];
  if (
    typeof exp !== 'number' ||
    !Number.isFinite(exp) ||
    !(exp > nowSec) ||
    typeof email !== 'string' ||
    !isValidEmail(email) ||
    typeof sub !== 'string' ||
    sub.trim().length === 0
  ) {
    return { ok: false };
  }
  const rawAppMetadata = claims['app_metadata'];
  const appMetadata =
    typeof rawAppMetadata === 'object' &&
    rawAppMetadata !== null &&
    !Array.isArray(rawAppMetadata)
      ? (rawAppMetadata as Readonly<Record<string, unknown>>)
      : undefined;
  return {
    ok: true,
    email: normalizeEmail(email),
    sub: sub.trim(),
    ...(appMetadata !== undefined ? { appMetadata } : {}),
  };
}
