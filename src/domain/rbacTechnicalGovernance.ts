// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-059).

/**
 * Granular Organization & Project RBAC with strict Technical Responsibility (RT)
 * legal separation, last-owner protection, cross-tenant isolation, and an
 * immutable WebCrypto SHA-256 hash-chained governance audit trail.
 *
 * Compatible with both browser (Vite) and Node.js 22+ runtimes using solely
 * standard Web Crypto API (`globalThis.crypto.subtle`).
 */

export const GOVERNANCE_AUDIT_SCHEMA_VERSION = 'ecbt-governance-audit/1.0.0' as const;

export const GOVERNANCE_ROLES = [
  'owner',
  'admin',
  'technical_responsible',
  'analyst',
  'auditor',
  'viewer',
] as const;

export type GovernanceRole = (typeof GOVERNANCE_ROLES)[number];

export const GOVERNANCE_ACTIONS = [
  'project:read',
  'project:create',
  'project:edit_geometry',
  'project:edit_observations',
  'project:delete',
  'seal:draft_preview',
  'seal:issue_official',
  'seal:revoke',
  'condition:evidence_upload',
  'condition:mark_fulfilled',
  'vault:read',
  'vault:upload',
  'vault:delete',
  'org:manage_members',
  'org:manage_billing',
  'org:export_lgpd',
  'audit:read_log',
  'audit:export_log',
] as const;

export type GovernanceAction = (typeof GOVERNANCE_ACTIONS)[number];

/**
 * Organization-level sovereign actions that can never be escalated via a
 * single-project role override.
 */
export const ORG_SCOPED_ACTIONS: readonly GovernanceAction[] = [
  'org:manage_members',
  'org:manage_billing',
  'org:export_lgpd',
] as const;

const VIEWER_PERMISSIONS: readonly GovernanceAction[] = [
  'project:read',
  'vault:read',
  'seal:draft_preview',
] as const;

const AUDITOR_PERMISSIONS: readonly GovernanceAction[] = [
  ...VIEWER_PERMISSIONS,
  'audit:read_log',
  'audit:export_log',
] as const;

const ANALYST_PERMISSIONS: readonly GovernanceAction[] = [
  ...VIEWER_PERMISSIONS,
  'project:create',
  'project:edit_geometry',
  'project:edit_observations',
  'condition:evidence_upload',
  'vault:upload',
] as const;

const TECHNICAL_RESPONSIBLE_PERMISSIONS: readonly GovernanceAction[] = [
  ...ANALYST_PERMISSIONS,
  'seal:issue_official',
  'seal:revoke',
  'condition:mark_fulfilled',
  'audit:read_log',
] as const;

const ADMIN_PERMISSIONS: readonly GovernanceAction[] = [
  ...TECHNICAL_RESPONSIBLE_PERMISSIONS,
  'vault:delete',
  'org:manage_members',
  'audit:export_log',
] as const;

const OWNER_PERMISSIONS: readonly GovernanceAction[] = [
  ...ADMIN_PERMISSIONS,
  'project:delete',
  'org:manage_billing',
  'org:export_lgpd',
] as const;

export const ROLE_PERMISSION_MATRIX: Readonly<Record<GovernanceRole, readonly GovernanceAction[]>> =
  Object.freeze({
    viewer: Object.freeze([...VIEWER_PERMISSIONS]),
    auditor: Object.freeze([...AUDITOR_PERMISSIONS]),
    analyst: Object.freeze([...ANALYST_PERMISSIONS]),
    technical_responsible: Object.freeze([...TECHNICAL_RESPONSIBLE_PERMISSIONS]),
    admin: Object.freeze([...ADMIN_PERMISSIONS]),
    owner: Object.freeze([...OWNER_PERMISSIONS]),
  });

const ROLE_PERMISSION_SETS: Readonly<Record<GovernanceRole, ReadonlySet<GovernanceAction>>> = {
  viewer: new Set(VIEWER_PERMISSIONS),
  auditor: new Set(AUDITOR_PERMISSIONS),
  analyst: new Set(ANALYST_PERMISSIONS),
  technical_responsible: new Set(TECHNICAL_RESPONSIBLE_PERMISSIONS),
  admin: new Set(ADMIN_PERMISSIONS),
  owner: new Set(OWNER_PERMISSIONS),
};

const ORG_SCOPED_ACTION_SET: ReadonlySet<GovernanceAction> = new Set(ORG_SCOPED_ACTIONS);

const SHA256_LOWER_HEX_REGEX = /^[0-9a-f]{64}$/;
const ISO_TIMESTAMP_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export type RbacDecisionReasonCode =
  | 'AUTHORIZED'
  | 'CROSS_TENANT_DENIED'
  | 'ROLE_PERMISSION_DENIED'
  | 'RT_CREDENTIAL_REQUIRED'
  | 'RT_CREDENTIAL_EXPIRED'
  | 'INVALID_ROLE'
  | 'INVALID_ACTION'
  | 'INVALID_SUBJECT_OR_RESOURCE';

export interface ProjectRoleOverrideBinding {
  readonly projectId: string;
  readonly role: GovernanceRole;
}

export interface RbacSubject {
  readonly userId: string;
  readonly organizationId: string;
  readonly organizationRole: GovernanceRole;
  readonly hasActiveCouncilCredential: boolean;
  readonly councilRegistryCode?: string;
  readonly councilCredentialExpiresAtIso?: string;
  readonly projectRoleOverrides?: Readonly<Record<string, GovernanceRole>>;
  readonly projectRoleOverride?: ProjectRoleOverrideBinding;
}

export interface RbacResource {
  readonly organizationId: string;
  readonly projectId?: string;
  readonly targetEntityId?: string;
  readonly projectRoleOverride?: GovernanceRole;
  readonly evaluatedAtIso?: string;
}

export type AuditOutcome = 'ALLOWED' | 'DENIED';

export interface RbacAuthorizationDecision {
  readonly allowed: boolean;
  readonly outcome: AuditOutcome;
  readonly reasonCode: RbacDecisionReasonCode;
  readonly organizationRole: GovernanceRole;
  readonly effectiveRole: GovernanceRole;
  readonly overrideApplied: boolean;
  readonly requiredCouncilCredential: boolean;
  readonly message: string;
}

export interface OrganizationMemberRecord {
  readonly userId: string;
  readonly organizationId: string;
  readonly role: GovernanceRole;
  readonly active?: boolean;
}

export interface MemberRoleModificationRequest {
  readonly actor: RbacSubject;
  readonly organizationId: string;
  readonly targetUserId: string;
  readonly newRole: GovernanceRole | null;
  readonly members: readonly OrganizationMemberRecord[];
}

export type MemberModificationReasonCode =
  | 'MODIFICATION_ALLOWED'
  | 'CROSS_TENANT_DENIED'
  | 'ROLE_PERMISSION_DENIED'
  | 'OWNER_ROLE_PRIVILEGE_REQUIRED'
  | 'TARGET_MEMBER_NOT_FOUND'
  | 'LAST_OWNER_PROTECTED'
  | 'INVALID_ROLE'
  | 'INVALID_SUBJECT_OR_RESOURCE';

export interface MemberRoleModificationDecision {
  readonly allowed: boolean;
  readonly outcome: AuditOutcome;
  readonly reasonCode: MemberModificationReasonCode;
  readonly activeOwnerCount: number;
  readonly targetCurrentRole: GovernanceRole | null;
  readonly requestedRole: GovernanceRole | null;
  readonly message: string;
}

export interface GovernanceAuditEvent {
  readonly seq: number;
  readonly eventId: string;
  readonly timestampIso: string;
  readonly organizationId: string;
  readonly projectId?: string;
  readonly actorUserId: string;
  readonly actorRole: GovernanceRole;
  readonly action: GovernanceAction;
  readonly outcome: AuditOutcome;
  readonly targetEntityId: string;
  readonly beforeDigestSha256?: string;
  readonly afterDigestSha256?: string;
  readonly reasonCode?: string;
  readonly prevEventSha256: string | null;
  readonly eventSha256: string;
}

export interface GovernanceAuditEventDraft {
  readonly eventId?: string;
  readonly timestampIso: string;
  readonly organizationId: string;
  readonly projectId?: string;
  readonly actorUserId: string;
  readonly actorRole: GovernanceRole;
  readonly action: GovernanceAction;
  readonly outcome: AuditOutcome;
  readonly targetEntityId: string;
  readonly beforeDigestSha256?: string;
  readonly afterDigestSha256?: string;
  readonly reasonCode?: string;
}

export interface AppendAuditEventResult {
  readonly event: GovernanceAuditEvent;
  readonly trail: readonly GovernanceAuditEvent[];
}

export type AuditChainFailureCode =
  | 'SEQUENCE_GAP'
  | 'BROKEN_CHAIN_LINK'
  | 'TAMPERED_EVENT_HASH'
  | 'DUPLICATE_EVENT_ID'
  | 'INVALID_TIMESTAMP';

export interface AuditChainFailure {
  readonly index: number;
  readonly seq: number;
  readonly eventId: string;
  readonly code: AuditChainFailureCode;
  readonly expected?: string;
  readonly actual?: string;
  readonly detail: string;
}

export interface AuditTrailVerificationOptions {
  readonly failFast?: boolean;
}

export interface AuditTrailVerificationResult {
  readonly intact: boolean;
  readonly checkedCount: number;
  readonly headSeq: number | null;
  readonly headSha256: string | null;
  readonly failureCode: AuditChainFailureCode | null;
  readonly failedAtIndex: number | null;
  readonly failures: readonly AuditChainFailure[];
}

export interface AuditTrailQueryFilter {
  readonly organizationId?: string;
  readonly projectId?: string;
  readonly actorUserId?: string;
  readonly actorRole?: GovernanceRole;
  readonly action?: GovernanceAction;
  readonly actions?: readonly GovernanceAction[];
  readonly outcome?: AuditOutcome;
  readonly targetEntityId?: string;
  readonly reasonCode?: string;
  readonly fromIso?: string;
  readonly toIso?: string;
  readonly limit?: number;
  readonly offset?: number;
  readonly order?: 'asc' | 'desc';
}

export interface AuditTrailSummary {
  readonly totalEvents: number;
  readonly allowedCount: number;
  readonly deniedCount: number;
  readonly firstTimestampIso: string | null;
  readonly lastTimestampIso: string | null;
  readonly countsByAction: Readonly<Partial<Record<GovernanceAction, number>>>;
  readonly countsByRole: Readonly<Partial<Record<GovernanceRole, number>>>;
}

export interface EvaluateAndRecordInput {
  readonly existingTrail: readonly GovernanceAuditEvent[];
  readonly subject: RbacSubject;
  readonly action: GovernanceAction;
  readonly resource: RbacResource;
  readonly targetEntityId: string;
  readonly timestampIso: string;
  readonly eventId?: string;
  readonly beforeDigestSha256?: string;
  readonly afterDigestSha256?: string;
}

export interface EvaluateAndRecordResult {
  readonly decision: RbacAuthorizationDecision;
  readonly event: GovernanceAuditEvent;
  readonly trail: readonly GovernanceAuditEvent[];
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSha256LowerHex(value: unknown): value is string {
  return typeof value === 'string' && SHA256_LOWER_HEX_REGEX.test(value);
}

function daysInGregorianMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = ISO_TIMESTAMP_REGEX.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);

  if (month < 1 || month > 12) {
    return false;
  }
  if (day < 1 || day > daysInGregorianMonth(year, month)) {
    return false;
  }
  if (hour > 23 || minute > 59 || second > 59) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new Error('WebCrypto SubtleCrypto API is unavailable in this runtime.');
  }
  return subtle;
}

function utf8ToExactArrayBuffer(input: string): ArrayBuffer {
  const encoded = new TextEncoder().encode(input);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return copy.buffer;
}

function bytesToLowerHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

async function sha256HexWebCrypto(inputUtf8: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const buffer = await subtle.digest('SHA-256', utf8ToExactArrayBuffer(inputUtf8));
  return bytesToLowerHex(new Uint8Array(buffer));
}

function constantTimeEqualAscii(left: string, right: string): boolean {
  const maxLen = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;
  for (let i = 0; i < maxLen; i += 1) {
    const leftCode = i < left.length ? left.charCodeAt(i) : 0;
    const rightCode = i < right.length ? right.charCodeAt(i) : 0;
    diff |= leftCode ^ rightCode;
  }
  return diff === 0;
}

function canonicalizeJsonValue(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return 'null';
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJsonValue(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Readonly<Record<string, unknown>>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    const parts: string[] = [];
    for (const key of keys) {
      parts.push(`${JSON.stringify(key)}:${canonicalizeJsonValue(record[key])}`);
    }
    return `{${parts.join(',')}}`;
  }
  return 'null';
}

export function isGovernanceRole(value: unknown): value is GovernanceRole {
  if (typeof value !== 'string') {
    return false;
  }
  for (const role of GOVERNANCE_ROLES) {
    if (role === value) {
      return true;
    }
  }
  return false;
}

export function isGovernanceAction(value: unknown): value is GovernanceAction {
  if (typeof value !== 'string') {
    return false;
  }
  for (const action of GOVERNANCE_ACTIONS) {
    if (action === value) {
      return true;
    }
  }
  return false;
}

export function getRolePermissions(role: GovernanceRole): readonly GovernanceAction[] {
  return ROLE_PERMISSION_MATRIX[role];
}

function resolveProjectOverrideRole(
  subject: RbacSubject,
  resource: RbacResource,
): { readonly found: boolean; readonly role: unknown } {
  if (!isNonEmptyString(resource.projectId)) {
    return { found: false, role: undefined };
  }
  if (resource.projectRoleOverride !== undefined) {
    return { found: true, role: resource.projectRoleOverride };
  }
  if (subject.projectRoleOverrides !== undefined) {
    const mapped = subject.projectRoleOverrides[resource.projectId];
    if (mapped !== undefined) {
      return { found: true, role: mapped };
    }
  }
  if (
    subject.projectRoleOverride !== undefined &&
    subject.projectRoleOverride.projectId === resource.projectId
  ) {
    return { found: true, role: subject.projectRoleOverride.role };
  }
  return { found: false, role: undefined };
}

/**
 * Evaluates granular RBAC authorization with:
 * 1. Mandatory tenant isolation (`CROSS_TENANT_DENIED`), even for `owner`.
 * 2. Scoped per-project role override (never escalates organization-level actions).
 * 3. Strict legal separation between commercial administration and active
 *    professional council credentials for official ISO 14021 self-declaration issuance.
 */
export function evaluateRbacAuthorization(
  subject: RbacSubject,
  action: GovernanceAction,
  resource: RbacResource,
): RbacAuthorizationDecision {
  const safeOrgRole: GovernanceRole = isGovernanceRole(subject.organizationRole)
    ? subject.organizationRole
    : 'viewer';
  const requiredCouncilCredential = action === 'seal:issue_official';

  if (
    !isNonEmptyString(subject.userId) ||
    !isNonEmptyString(subject.organizationId) ||
    !isNonEmptyString(resource.organizationId)
  ) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'INVALID_SUBJECT_OR_RESOURCE',
      organizationRole: safeOrgRole,
      effectiveRole: safeOrgRole,
      overrideApplied: false,
      requiredCouncilCredential,
      message: 'Subject userId/organizationId and resource organizationId must be non-empty.',
    };
  }

  if (!isGovernanceRole(subject.organizationRole)) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'INVALID_ROLE',
      organizationRole: safeOrgRole,
      effectiveRole: safeOrgRole,
      overrideApplied: false,
      requiredCouncilCredential,
      message: `Unrecognized organization role: ${String(subject.organizationRole)}.`,
    };
  }

  if (!isGovernanceAction(action)) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'INVALID_ACTION',
      organizationRole: subject.organizationRole,
      effectiveRole: subject.organizationRole,
      overrideApplied: false,
      requiredCouncilCredential: false,
      message: `Unrecognized governance action: ${String(action)}.`,
    };
  }

  // Invariant 1: Strict cross-tenant isolation before any role or override resolution.
  if (subject.organizationId !== resource.organizationId) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'CROSS_TENANT_DENIED',
      organizationRole: subject.organizationRole,
      effectiveRole: subject.organizationRole,
      overrideApplied: false,
      requiredCouncilCredential,
      message: `Cross-tenant access denied: subject organization "${subject.organizationId}" cannot access resource organization "${resource.organizationId}".`,
    };
  }

  // Invariant 2: Project role override applies only to non-org-sovereign actions.
  let effectiveRole: GovernanceRole = subject.organizationRole;
  let overrideApplied = false;

  if (!ORG_SCOPED_ACTION_SET.has(action)) {
    const resolvedOverride = resolveProjectOverrideRole(subject, resource);
    if (resolvedOverride.found) {
      if (!isGovernanceRole(resolvedOverride.role)) {
        return {
          allowed: false,
          outcome: 'DENIED',
          reasonCode: 'INVALID_ROLE',
          organizationRole: subject.organizationRole,
          effectiveRole: subject.organizationRole,
          overrideApplied: false,
          requiredCouncilCredential,
          message: `Unrecognized project role override: ${String(resolvedOverride.role)}.`,
        };
      }
      effectiveRole = resolvedOverride.role;
      overrideApplied = true;
    }
  }

  // Invariant 3: Canonical role-to-action matrix check.
  const allowedActions = ROLE_PERMISSION_SETS[effectiveRole];
  if (!allowedActions.has(action)) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'ROLE_PERMISSION_DENIED',
      organizationRole: subject.organizationRole,
      effectiveRole,
      overrideApplied,
      requiredCouncilCredential,
      message: `Role "${effectiveRole}" is not permitted to perform "${action}".`,
    };
  }

  // Invariant 4: Official ISO 14021 self-declaration issuance requires an active
  // professional council credential (ART/RRT/TRT — CREA/CRQ/CRBio/CAU), regardless
  // of whether the actor holds technical_responsible, admin, or owner role.
  if (action === 'seal:issue_official') {
    if (subject.hasActiveCouncilCredential !== true) {
      return {
        allowed: false,
        outcome: 'DENIED',
        reasonCode: 'RT_CREDENTIAL_REQUIRED',
        organizationRole: subject.organizationRole,
        effectiveRole,
        overrideApplied,
        requiredCouncilCredential: true,
        message: `Action "seal:issue_official" requires an active professional council credential (ART/CREA/CRQ/CRBio/CAU) for role "${effectiveRole}".`,
      };
    }

    if (subject.councilCredentialExpiresAtIso !== undefined) {
      if (!isValidIsoTimestamp(subject.councilCredentialExpiresAtIso)) {
        return {
          allowed: false,
          outcome: 'DENIED',
          reasonCode: 'RT_CREDENTIAL_REQUIRED',
          organizationRole: subject.organizationRole,
          effectiveRole,
          overrideApplied,
          requiredCouncilCredential: true,
          message: 'Professional council credential expiration timestamp is invalid.',
        };
      }
      if (
        resource.evaluatedAtIso !== undefined &&
        isValidIsoTimestamp(resource.evaluatedAtIso) &&
        Date.parse(subject.councilCredentialExpiresAtIso) < Date.parse(resource.evaluatedAtIso)
      ) {
        return {
          allowed: false,
          outcome: 'DENIED',
          reasonCode: 'RT_CREDENTIAL_EXPIRED',
          organizationRole: subject.organizationRole,
          effectiveRole,
          overrideApplied,
          requiredCouncilCredential: true,
          message: `Professional council credential expired at ${subject.councilCredentialExpiresAtIso}.`,
        };
      }
    }
  }

  return {
    allowed: true,
    outcome: 'ALLOWED',
    reasonCode: 'AUTHORIZED',
    organizationRole: subject.organizationRole,
    effectiveRole,
    overrideApplied,
    requiredCouncilCredential,
    message: `Authorized "${action}" under effective role "${effectiveRole}"${
      overrideApplied ? ' (project override)' : ''
    }.`,
  };
}

/**
 * Evaluates whether a member's organization role can be changed or removed,
 * strictly protecting tenant boundaries, owner-level privilege escalation,
 * and the last active `owner` invariant (`LAST_OWNER_PROTECTED`).
 */
export function canModifyMemberRole(
  request: MemberRoleModificationRequest,
): MemberRoleModificationDecision {
  const { actor, organizationId, targetUserId, newRole, members } = request;

  if (
    !isNonEmptyString(organizationId) ||
    !isNonEmptyString(targetUserId) ||
    !isNonEmptyString(actor.userId) ||
    !isNonEmptyString(actor.organizationId)
  ) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'INVALID_SUBJECT_OR_RESOURCE',
      activeOwnerCount: 0,
      targetCurrentRole: null,
      requestedRole: newRole,
      message: 'Actor, organizationId, and targetUserId must be non-empty.',
    };
  }

  const orgMembers = members.filter((member) => member.organizationId === organizationId);
  let activeOwnerCount = 0;
  let targetMember: OrganizationMemberRecord | undefined;

  for (const member of orgMembers) {
    if (member.role === 'owner' && member.active !== false) {
      activeOwnerCount += 1;
    }
    if (member.userId === targetUserId) {
      targetMember = member;
    }
  }

  const targetCurrentRole: GovernanceRole | null = targetMember ? targetMember.role : null;

  if (actor.organizationId !== organizationId) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'CROSS_TENANT_DENIED',
      activeOwnerCount,
      targetCurrentRole,
      requestedRole: newRole,
      message: `Cross-tenant member modification denied for actor organization "${actor.organizationId}".`,
    };
  }

  const manageDecision = evaluateRbacAuthorization(actor, 'org:manage_members', {
    organizationId,
  });
  if (!manageDecision.allowed) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'ROLE_PERMISSION_DENIED',
      activeOwnerCount,
      targetCurrentRole,
      requestedRole: newRole,
      message: manageDecision.message,
    };
  }

  if (newRole !== null && !isGovernanceRole(newRole)) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'INVALID_ROLE',
      activeOwnerCount,
      targetCurrentRole,
      requestedRole: null,
      message: `Requested role "${String(newRole)}" is not a valid governance role.`,
    };
  }

  if (targetMember === undefined) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'TARGET_MEMBER_NOT_FOUND',
      activeOwnerCount,
      targetCurrentRole: null,
      requestedRole: newRole,
      message: `Target member "${targetUserId}" was not found in organization "${organizationId}".`,
    };
  }

  // Last-owner invariant: never allow demotion or removal of the sole active owner.
  const isDemotingOrRemovingActiveOwner =
    targetMember.role === 'owner' &&
    targetMember.active !== false &&
    newRole !== 'owner';

  if (isDemotingOrRemovingActiveOwner && activeOwnerCount <= 1) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'LAST_OWNER_PROTECTED',
      activeOwnerCount,
      targetCurrentRole: targetMember.role,
      requestedRole: newRole,
      message: `Cannot ${newRole === null ? 'remove' : 'demote'} the last active owner ("${targetUserId}") of organization "${organizationId}".`,
    };
  }

  // Only an existing owner may assign the owner role or modify another owner.
  if (
    actor.organizationRole !== 'owner' &&
    (targetMember.role === 'owner' || newRole === 'owner')
  ) {
    return {
      allowed: false,
      outcome: 'DENIED',
      reasonCode: 'OWNER_ROLE_PRIVILEGE_REQUIRED',
      activeOwnerCount,
      targetCurrentRole: targetMember.role,
      requestedRole: newRole,
      message: 'Only an organization owner may promote a member to owner or modify an existing owner.',
    };
  }

  return {
    allowed: true,
    outcome: 'ALLOWED',
    reasonCode: 'MODIFICATION_ALLOWED',
    activeOwnerCount,
    targetCurrentRole: targetMember.role,
    requestedRole: newRole,
    message:
      newRole === null
        ? `Allowed removal of member "${targetUserId}" (${targetMember.role}).`
        : `Allowed role change of member "${targetUserId}" from "${targetMember.role}" to "${newRole}".`,
  };
}

/**
 * Produces the canonical RFC-8785-style deterministic JSON string hashed to form
 * `GovernanceAuditEvent.eventSha256`.
 */
export function canonicalizeAuditEventPayload(
  event: Omit<GovernanceAuditEvent, 'eventSha256'>,
): string {
  const payload: Record<string, unknown> = {
    schemaVersion: GOVERNANCE_AUDIT_SCHEMA_VERSION,
    seq: event.seq,
    eventId: event.eventId,
    timestampIso: event.timestampIso,
    organizationId: event.organizationId,
    actorUserId: event.actorUserId,
    actorRole: event.actorRole,
    action: event.action,
    outcome: event.outcome,
    targetEntityId: event.targetEntityId,
    prevEventSha256: event.prevEventSha256,
  };

  if (event.projectId !== undefined) {
    payload['projectId'] = event.projectId;
  }
  if (event.beforeDigestSha256 !== undefined) {
    payload['beforeDigestSha256'] = event.beforeDigestSha256;
  }
  if (event.afterDigestSha256 !== undefined) {
    payload['afterDigestSha256'] = event.afterDigestSha256;
  }
  if (event.reasonCode !== undefined) {
    payload['reasonCode'] = event.reasonCode;
  }

  return canonicalizeJsonValue(payload);
}

/**
 * Computes the canonical lowercase SHA-256 hex digest of a governance audit event
 * via WebCrypto `globalThis.crypto.subtle.digest`.
 */
export async function computeAuditEventHash(
  event: Omit<GovernanceAuditEvent, 'eventSha256'>,
): Promise<string> {
  const canonical = canonicalizeAuditEventPayload(event);
  return sha256HexWebCrypto(canonical);
}

function validateAuditEventDraft(draft: GovernanceAuditEventDraft): void {
  if (!isValidIsoTimestamp(draft.timestampIso)) {
    throw new RangeError(`Invalid ISO-8601 timestampIso: "${String(draft.timestampIso)}".`);
  }
  if (!isNonEmptyString(draft.organizationId)) {
    throw new RangeError('Governance audit event requires a non-empty organizationId.');
  }
  if (draft.projectId !== undefined && !isNonEmptyString(draft.projectId)) {
    throw new RangeError('Governance audit event projectId must be non-empty when provided.');
  }
  if (!isNonEmptyString(draft.actorUserId)) {
    throw new RangeError('Governance audit event requires a non-empty actorUserId.');
  }
  if (!isGovernanceRole(draft.actorRole)) {
    throw new RangeError(`Invalid governance actorRole: "${String(draft.actorRole)}".`);
  }
  if (!isGovernanceAction(draft.action)) {
    throw new RangeError(`Invalid governance action: "${String(draft.action)}".`);
  }
  if (draft.outcome !== 'ALLOWED' && draft.outcome !== 'DENIED') {
    throw new RangeError(`Invalid governance audit outcome: "${String(draft.outcome)}".`);
  }
  if (!isNonEmptyString(draft.targetEntityId)) {
    throw new RangeError('Governance audit event requires a non-empty targetEntityId.');
  }
  if (draft.eventId !== undefined && !isNonEmptyString(draft.eventId)) {
    throw new RangeError('Governance audit event eventId must be non-empty when provided.');
  }
  if (
    draft.beforeDigestSha256 !== undefined &&
    !isSha256LowerHex(draft.beforeDigestSha256)
  ) {
    throw new RangeError(
      'beforeDigestSha256 must be a 64-character lowercase hexadecimal SHA-256 string.',
    );
  }
  if (
    draft.afterDigestSha256 !== undefined &&
    !isSha256LowerHex(draft.afterDigestSha256)
  ) {
    throw new RangeError(
      'afterDigestSha256 must be a 64-character lowercase hexadecimal SHA-256 string.',
    );
  }
}

/**
 * Appends a new immutable hash-chained event to an existing governance audit trail.
 * Returns a new trail array without mutating `existingTrail`.
 */
export async function appendImmutableAuditEvent(
  existingTrail: readonly GovernanceAuditEvent[],
  draft: GovernanceAuditEventDraft,
): Promise<AppendAuditEventResult> {
  validateAuditEventDraft(draft);

  let seq = 0;
  let prevEventSha256: string | null = null;

  if (existingTrail.length > 0) {
    const tailEvent = existingTrail[existingTrail.length - 1];
    if (tailEvent === undefined) {
      throw new Error('Existing audit trail tail is unexpectedly undefined.');
    }
    if (tailEvent.seq !== existingTrail.length - 1) {
      throw new RangeError(
        `Cannot append to audit trail with sequence mismatch at tail: expected seq ${
          existingTrail.length - 1
        }, found ${tailEvent.seq}.`,
      );
    }
    if (!isSha256LowerHex(tailEvent.eventSha256)) {
      throw new RangeError('Cannot append to audit trail whose tail eventSha256 is invalid.');
    }
    seq = tailEvent.seq + 1;
    prevEventSha256 = tailEvent.eventSha256;
  }

  let eventId: string;
  if (draft.eventId !== undefined) {
    eventId = draft.eventId;
  } else {
    const idSeed = canonicalizeJsonValue({
      seq,
      prevEventSha256,
      timestampIso: draft.timestampIso,
      organizationId: draft.organizationId,
      projectId: draft.projectId,
      actorUserId: draft.actorUserId,
      action: draft.action,
      outcome: draft.outcome,
      targetEntityId: draft.targetEntityId,
    });
    const seedDigest = await sha256HexWebCrypto(idSeed);
    eventId = `gov-${String(seq).padStart(6, '0')}-${seedDigest.slice(0, 12)}`;
  }

  const baseEvent: Omit<GovernanceAuditEvent, 'eventSha256'> = {
    seq,
    eventId,
    timestampIso: draft.timestampIso,
    organizationId: draft.organizationId,
    ...(draft.projectId !== undefined ? { projectId: draft.projectId } : {}),
    actorUserId: draft.actorUserId,
    actorRole: draft.actorRole,
    action: draft.action,
    outcome: draft.outcome,
    targetEntityId: draft.targetEntityId,
    ...(draft.beforeDigestSha256 !== undefined
      ? { beforeDigestSha256: draft.beforeDigestSha256 }
      : {}),
    ...(draft.afterDigestSha256 !== undefined
      ? { afterDigestSha256: draft.afterDigestSha256 }
      : {}),
    ...(draft.reasonCode !== undefined ? { reasonCode: draft.reasonCode } : {}),
    prevEventSha256,
  };

  const eventSha256 = await computeAuditEventHash(baseEvent);
  const event: GovernanceAuditEvent = Object.freeze({
    ...baseEvent,
    eventSha256,
  });

  const nextTrail: readonly GovernanceAuditEvent[] = Object.freeze([...existingTrail, event]);
  return {
    event,
    trail: nextTrail,
  };
}

/**
 * Verifies the complete cryptographic and structural integrity of a governance
 * audit trail:
 * - Contiguous zero-based sequence `0..n-1` (`SEQUENCE_GAP`)
 * - Valid hash-chain linkage `prevEventSha256 === events[i - 1].eventSha256` and
 *   `prevEventSha256 === null` at genesis `seq = 0` (`BROKEN_CHAIN_LINK`)
 * - Recomputed canonical WebCrypto SHA-256 digest matching `eventSha256` (`TAMPERED_EVENT_HASH`)
 * - Unique `eventId` values and valid ISO-8601 timestamps
 */
export async function verifyAuditTrailChain(
  events: readonly GovernanceAuditEvent[],
  options?: AuditTrailVerificationOptions,
): Promise<AuditTrailVerificationResult> {
  const failFast = options?.failFast ?? true;

  if (events.length === 0) {
    return {
      intact: true,
      checkedCount: 0,
      headSeq: null,
      headSha256: null,
      failureCode: null,
      failedAtIndex: null,
      failures: [],
    };
  }

  const failures: AuditChainFailure[] = [];
  const seenEventIds = new Set<string>();
  let checkedCount = 0;

  for (let i = 0; i < events.length; i += 1) {
    const current = events[i];
    if (current === undefined) {
      continue;
    }
    checkedCount += 1;
    const failuresBeforeEvent = failures.length;

    // 1. Contiguous sequence check (0..n-1).
    if (!Number.isInteger(current.seq) || current.seq !== i) {
      failures.push({
        index: i,
        seq: current.seq,
        eventId: current.eventId,
        code: 'SEQUENCE_GAP',
        expected: String(i),
        actual: String(current.seq),
        detail: `Expected contiguous sequence ${i}, found ${String(current.seq)}.`,
      });
    }

    // 2. Hash-chain link check against previous event (or null for genesis).
    if (i === 0) {
      if (current.prevEventSha256 !== null) {
        failures.push({
          index: i,
          seq: current.seq,
          eventId: current.eventId,
          code: 'BROKEN_CHAIN_LINK',
          expected: 'null',
          actual: String(current.prevEventSha256),
          detail: 'Genesis event (index 0) must declare prevEventSha256 = null.',
        });
      }
    } else {
      const previous = events[i - 1];
      const expectedPrevHash = previous ? previous.eventSha256 : '';
      if (
        typeof current.prevEventSha256 !== 'string' ||
        !constantTimeEqualAscii(current.prevEventSha256, expectedPrevHash)
      ) {
        failures.push({
          index: i,
          seq: current.seq,
          eventId: current.eventId,
          code: 'BROKEN_CHAIN_LINK',
          expected: expectedPrevHash,
          actual: String(current.prevEventSha256),
          detail: `Event at index ${i} prevEventSha256 does not match previous eventSha256.`,
        });
      }
    }

    // 3. Canonical SHA-256 hash verification (detects any retroactive payload tampering).
    const eventWithoutHash: Omit<GovernanceAuditEvent, 'eventSha256'> = {
      seq: current.seq,
      eventId: current.eventId,
      timestampIso: current.timestampIso,
      organizationId: current.organizationId,
      ...(current.projectId !== undefined ? { projectId: current.projectId } : {}),
      actorUserId: current.actorUserId,
      actorRole: current.actorRole,
      action: current.action,
      outcome: current.outcome,
      targetEntityId: current.targetEntityId,
      ...(current.beforeDigestSha256 !== undefined
        ? { beforeDigestSha256: current.beforeDigestSha256 }
        : {}),
      ...(current.afterDigestSha256 !== undefined
        ? { afterDigestSha256: current.afterDigestSha256 }
        : {}),
      ...(current.reasonCode !== undefined ? { reasonCode: current.reasonCode } : {}),
      prevEventSha256: current.prevEventSha256,
    };

    const expectedHash = await computeAuditEventHash(eventWithoutHash);
    if (
      !isSha256LowerHex(current.eventSha256) ||
      !constantTimeEqualAscii(current.eventSha256, expectedHash)
    ) {
      failures.push({
        index: i,
        seq: current.seq,
        eventId: current.eventId,
        code: 'TAMPERED_EVENT_HASH',
        expected: expectedHash,
        actual: String(current.eventSha256),
        detail: `Recomputed canonical SHA-256 digest does not match recorded eventSha256 at index ${i}.`,
      });
    }

    // 4. Unique eventId check.
    if (seenEventIds.has(current.eventId)) {
      failures.push({
        index: i,
        seq: current.seq,
        eventId: current.eventId,
        code: 'DUPLICATE_EVENT_ID',
        actual: current.eventId,
        detail: `Duplicate eventId "${current.eventId}" detected at index ${i}.`,
      });
    } else {
      seenEventIds.add(current.eventId);
    }

    // 5. Timestamp syntax check.
    if (!isValidIsoTimestamp(current.timestampIso)) {
      failures.push({
        index: i,
        seq: current.seq,
        eventId: current.eventId,
        code: 'INVALID_TIMESTAMP',
        actual: String(current.timestampIso),
        detail: `Invalid ISO-8601 timestamp "${String(current.timestampIso)}" at index ${i}.`,
      });
    }

    if (failFast && failures.length > failuresBeforeEvent) {
      const firstFailure = failures[0];
      return {
        intact: false,
        checkedCount,
        headSeq: null,
        headSha256: null,
        failureCode: firstFailure ? firstFailure.code : null,
        failedAtIndex: firstFailure ? firstFailure.index : null,
        failures,
      };
    }
  }

  if (failures.length > 0) {
    const firstFailure = failures[0];
    return {
      intact: false,
      checkedCount,
      headSeq: null,
      headSha256: null,
      failureCode: firstFailure ? firstFailure.code : null,
      failedAtIndex: firstFailure ? firstFailure.index : null,
      failures,
    };
  }

  const headEvent = events[events.length - 1];
  return {
    intact: true,
    checkedCount,
    headSeq: headEvent ? headEvent.seq : null,
    headSha256: headEvent ? headEvent.eventSha256 : null,
    failureCode: null,
    failedAtIndex: null,
    failures: [],
  };
}

/**
 * Deterministically filters governance audit events by organization, project,
 * actor, role, action(s), outcome, target entity, reason code, and inclusive
 * UTC temporal window `[fromIso, toIso]`.
 */
export function queryAuditEvents(
  events: readonly GovernanceAuditEvent[],
  filter?: AuditTrailQueryFilter,
): readonly GovernanceAuditEvent[] {
  if (filter === undefined) {
    return [...events];
  }

  let fromMs: number | undefined;
  let toMs: number | undefined;

  if (filter.fromIso !== undefined) {
    if (!isValidIsoTimestamp(filter.fromIso)) {
      throw new RangeError(`Invalid filter.fromIso timestamp: "${filter.fromIso}".`);
    }
    fromMs = Date.parse(filter.fromIso);
  }

  if (filter.toIso !== undefined) {
    if (!isValidIsoTimestamp(filter.toIso)) {
      throw new RangeError(`Invalid filter.toIso timestamp: "${filter.toIso}".`);
    }
    toMs = Date.parse(filter.toIso);
  }

  if (fromMs !== undefined && toMs !== undefined && fromMs > toMs) {
    return [];
  }

  const actionSet = filter.actions !== undefined ? new Set(filter.actions) : undefined;
  const matched: GovernanceAuditEvent[] = [];

  for (const event of events) {
    if (filter.organizationId !== undefined && event.organizationId !== filter.organizationId) {
      continue;
    }
    if (filter.projectId !== undefined && event.projectId !== filter.projectId) {
      continue;
    }
    if (filter.actorUserId !== undefined && event.actorUserId !== filter.actorUserId) {
      continue;
    }
    if (filter.actorRole !== undefined && event.actorRole !== filter.actorRole) {
      continue;
    }
    if (filter.action !== undefined && event.action !== filter.action) {
      continue;
    }
    if (actionSet !== undefined && !actionSet.has(event.action)) {
      continue;
    }
    if (filter.outcome !== undefined && event.outcome !== filter.outcome) {
      continue;
    }
    if (filter.targetEntityId !== undefined && event.targetEntityId !== filter.targetEntityId) {
      continue;
    }
    if (filter.reasonCode !== undefined && event.reasonCode !== filter.reasonCode) {
      continue;
    }
    if (fromMs !== undefined || toMs !== undefined) {
      const eventMs = Date.parse(event.timestampIso);
      if (!Number.isFinite(eventMs)) {
        continue;
      }
      if (fromMs !== undefined && eventMs < fromMs) {
        continue;
      }
      if (toMs !== undefined && eventMs > toMs) {
        continue;
      }
    }

    matched.push(event);
  }

  if (filter.order === 'desc') {
    matched.reverse();
  }

  const start =
    filter.offset !== undefined && Number.isFinite(filter.offset)
      ? Math.max(0, Math.floor(filter.offset))
      : 0;

  if (filter.limit !== undefined && Number.isFinite(filter.limit)) {
    const count = Math.max(0, Math.floor(filter.limit));
    return matched.slice(start, start + count);
  }

  return start > 0 ? matched.slice(start) : matched;
}

/**
 * Produces a deterministic compliance summary of an audit trail segment.
 */
export function summarizeAuditTrail(
  events: readonly GovernanceAuditEvent[],
): AuditTrailSummary {
  let allowedCount = 0;
  let deniedCount = 0;
  const countsByAction: Partial<Record<GovernanceAction, number>> = {};
  const countsByRole: Partial<Record<GovernanceRole, number>> = {};

  for (const event of events) {
    if (event.outcome === 'ALLOWED') {
      allowedCount += 1;
    } else {
      deniedCount += 1;
    }
    countsByAction[event.action] = (countsByAction[event.action] ?? 0) + 1;
    countsByRole[event.actorRole] = (countsByRole[event.actorRole] ?? 0) + 1;
  }

  const firstEvent = events[0];
  const lastEvent = events.length > 0 ? events[events.length - 1] : undefined;

  return {
    totalEvents: events.length,
    allowedCount,
    deniedCount,
    firstTimestampIso: firstEvent ? firstEvent.timestampIso : null,
    lastTimestampIso: lastEvent ? lastEvent.timestampIso : null,
    countsByAction,
    countsByRole,
  };
}

/**
 * Evaluates RBAC authorization for an action and atomically appends the
 * resulting `ALLOWED` or `DENIED` decision to the immutable audit trail.
 */
export async function evaluateAndRecordGovernanceAction(
  input: EvaluateAndRecordInput,
): Promise<EvaluateAndRecordResult> {
  const decision = evaluateRbacAuthorization(input.subject, input.action, input.resource);

  const draft: GovernanceAuditEventDraft = {
    ...(input.eventId !== undefined ? { eventId: input.eventId } : {}),
    timestampIso: input.timestampIso,
    organizationId: input.resource.organizationId,
    ...(input.resource.projectId !== undefined ? { projectId: input.resource.projectId } : {}),
    actorUserId: input.subject.userId,
    actorRole: decision.effectiveRole,
    action: input.action,
    outcome: decision.outcome,
    targetEntityId: input.targetEntityId,
    ...(input.beforeDigestSha256 !== undefined
      ? { beforeDigestSha256: input.beforeDigestSha256 }
      : {}),
    ...(input.afterDigestSha256 !== undefined
      ? { afterDigestSha256: input.afterDigestSha256 }
      : {}),
    reasonCode: decision.reasonCode,
  };

  const appended = await appendImmutableAuditEvent(input.existingTrail, draft);
  return {
    decision,
    event: appended.event,
    trail: appended.trail,
  };
}
