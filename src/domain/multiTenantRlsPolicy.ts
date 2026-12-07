// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-058).

export const RLS_TENANT_GUC_NAME = 'app.current_org_id' as const;

export const TENANT_PROTECTED_TABLES = [
  'projects',
  'project_elements',
  'observations',
  'vault_documents',
  'seals',
  'licenses',
  'conditions',
  'audit_logs',
  'billing_credits',
  'field_invites',
] as const;

export type TenantProtectedTable = (typeof TENANT_PROTECTED_TABLES)[number];

export const ORGANIZATION_ROLES = [
  'owner',
  'admin',
  'engineer',
  'editor',
  'member',
  'field_operator',
  'auditor',
  'viewer',
] as const;

export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

export const RLS_SQL_OPERATIONS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] as const;

export type RlsSqlOperation = (typeof RLS_SQL_OPERATIONS)[number];

export type RowVisibility = 'private_org' | 'public_verified';

export type RlsAllowCode =
  | 'ALLOWED_TENANT_POLICY'
  | 'ALLOWED_PUBLIC_VERIFIED_SEAL';

export type RlsDenialCode =
  | 'BYPASS_PROHIBITED_IN_APP_CONTEXT'
  | 'UNKNOWN_PROTECTED_TABLE'
  | 'INVALID_OPERATION'
  | 'INVALID_ACTIVE_ORG_ID'
  | 'UNAUTHENTICATED_SESSION'
  | 'SESSION_ORG_MEMBERSHIP_MISMATCH'
  | 'INVALID_ORGANIZATION_ROLE'
  | 'IMMUTABLE_APPEND_ONLY_TABLE'
  | 'DELETE_PROHIBITED_BY_TABLE_POLICY'
  | 'INSUFFICIENT_ROLE_FOR_WRITE'
  | 'INSUFFICIENT_ROLE_FOR_DELETE'
  | 'MISSING_ROW_CONTEXT'
  | 'INVALID_ROW_ORG_ID'
  | 'CROSS_TENANT_SELECT_DENIED'
  | 'CROSS_TENANT_INSERT_DENIED'
  | 'CROSS_TENANT_UPDATE_SOURCE_DENIED'
  | 'CROSS_TENANT_REPARENTING_DENIED'
  | 'CROSS_TENANT_DELETE_DENIED';

export type RlsPolicyErrorCode =
  | 'INVALID_SQL_IDENTIFIER'
  | 'INVALID_GUC_SETTING_NAME'
  | 'EMPTY_TABLE_LIST'
  | 'UNKNOWN_PROTECTED_TABLE'
  | 'INVALID_ACTIVE_ORG_ID';

export class RlsPolicyError extends Error {
  readonly code: RlsPolicyErrorCode;

  constructor(code: RlsPolicyErrorCode, message: string) {
    super(message);
    this.name = 'RlsPolicyError';
    this.code = code;
  }
}

export interface TenantOperationPolicy {
  readonly operation: RlsSqlOperation;
  readonly allowed: boolean;
  readonly requiresActiveOrg: boolean;
  readonly requiresMembership: boolean;
  readonly allowedRoles: readonly OrganizationRole[];
  readonly allowPublicVerifiedSelect: boolean;
  readonly requiresWithCheck: boolean;
  readonly denialCodeIfBlocked?: RlsDenialCode;
}

export interface TenantTableRlsPolicy {
  readonly tableName: TenantProtectedTable;
  readonly schemaName: 'public';
  readonly tenantColumn: 'organization_id';
  readonly visibilityColumn?: 'visibility';
  readonly publicVerifiedValue?: 'public_verified';
  readonly immutableAppendOnly: boolean;
  readonly allowUpdate: boolean;
  readonly allowDelete: boolean;
  readonly allowPublicVerifiedSelect: boolean;
  readonly operations: Readonly<Record<RlsSqlOperation, TenantOperationPolicy>>;
  readonly description: string;
}

export interface GenerateRlsMigrationOptions {
  readonly schemaName?: string;
  readonly settingName?: string;
  readonly allowCustomTables?: boolean;
}

export type RlsSqlFindingCode =
  | 'MISSING_RLS_OR_FORCE'
  | 'PERMISSIVE_TRUE_POLICY'
  | 'UNSAFE_SECURITY_DEFINER'
  | 'MISSING_WITH_CHECK'
  | 'BYPASSRLS_GRANTED';

export type RlsAuditSeverity = 'critical' | 'high';

export interface RlsSqlAuditFinding {
  readonly code: RlsSqlFindingCode;
  readonly severity: RlsAuditSeverity;
  readonly tableName: string | null;
  readonly policyName: string | null;
  readonly line: number;
  readonly message: string;
  readonly excerpt: string;
}

export interface RlsTableAuditCoverage {
  readonly tableName: string;
  readonly rlsEnabled: boolean;
  readonly rlsForced: boolean;
  readonly policyCount: number;
  readonly operationsCovered: readonly RlsSqlOperation[];
}

export interface RlsSqlAuditReport {
  readonly passed: boolean;
  readonly criticalCount: number;
  readonly findings: readonly RlsSqlAuditFinding[];
  readonly checkedTables: readonly string[];
  readonly tableCoverage: Readonly<Record<string, RlsTableAuditCoverage>>;
  readonly statementsAnalyzed: number;
}

export interface RlsSessionContext {
  readonly userId: string | null;
  readonly activeOrgId: string | null;
  readonly memberOrgRoles: Readonly<Record<string, OrganizationRole>>;
  readonly isAnonymousPublic?: boolean;
  readonly bypassRequested?: boolean;
}

export interface RlsRowDescriptor {
  readonly rowId?: string;
  readonly organizationId: string | null | undefined;
  readonly visibility?: string | null;
}

export interface RlsOperationRequest {
  readonly table: TenantProtectedTable | string;
  readonly operation: RlsSqlOperation;
  readonly row?: RlsRowDescriptor;
  readonly existingRow?: RlsRowDescriptor;
  readonly newRow?: RlsRowDescriptor;
}

export interface RlsAccessDecision {
  readonly allowed: boolean;
  readonly code: RlsAllowCode | RlsDenialCode;
  readonly table: string;
  readonly operation: RlsSqlOperation;
  readonly effectiveOrgId: string | null;
  readonly effectiveRole: OrganizationRole | null;
  readonly policyApplied: string;
  readonly reason: string;
}

const READ_ALLOWED_ROLES: readonly OrganizationRole[] = [
  'owner',
  'admin',
  'engineer',
  'editor',
  'member',
  'field_operator',
  'auditor',
  'viewer',
];

const WRITE_ALLOWED_ROLES: readonly OrganizationRole[] = [
  'owner',
  'admin',
  'engineer',
  'editor',
  'member',
  'field_operator',
];

const DELETE_ALLOWED_ROLES: readonly OrganizationRole[] = ['owner', 'admin'];

const ALL_ROLES_SET = new Set<string>(ORGANIZATION_ROLES);
const WRITE_ROLES_SET = new Set<string>(WRITE_ALLOWED_ROLES);
const DELETE_ROLES_SET = new Set<string>(DELETE_ALLOWED_ROLES);
const OPERATIONS_SET = new Set<string>(RLS_SQL_OPERATIONS);
const PROTECTED_TABLES_SET = new Set<string>(TENANT_PROTECTED_TABLES);

const SAFE_PG_IDENTIFIER_RE = /^[a-z][a-z0-9_]{0,62}$/;
const SAFE_GUC_NAME_RE = /^[a-z][a-z0-9_]{0,30}\.[a-z][a-z0-9_]{0,30}$/;
const SAFE_ORG_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

const FORBIDDEN_SQL_IDENTIFIERS = new Set<string>([
  'all',
  'alter',
  'and',
  'as',
  'begin',
  'bypassrls',
  'check',
  'commit',
  'create',
  'current_role',
  'current_user',
  'default',
  'delete',
  'disable',
  'drop',
  'enable',
  'end',
  'false',
  'for',
  'force',
  'from',
  'function',
  'grant',
  'information_schema',
  'insert',
  'into',
  'not',
  'null',
  'on',
  'or',
  'pg_catalog',
  'pg_temp',
  'pg_toast',
  'policy',
  'procedure',
  'revoke',
  'role',
  'rollback',
  'schema',
  'security',
  'select',
  'session_user',
  'set',
  'table',
  'to',
  'true',
  'truncate',
  'union',
  'update',
  'user',
  'using',
  'where',
  'with',
]);

function createStandardTenantPolicy(
  tableName: TenantProtectedTable,
  description: string,
): TenantTableRlsPolicy {
  return {
    tableName,
    schemaName: 'public',
    tenantColumn: 'organization_id',
    immutableAppendOnly: false,
    allowUpdate: true,
    allowDelete: true,
    allowPublicVerifiedSelect: false,
    description,
    operations: {
      SELECT: {
        operation: 'SELECT',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: READ_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: false,
      },
      INSERT: {
        operation: 'INSERT',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: WRITE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
      },
      UPDATE: {
        operation: 'UPDATE',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: WRITE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
      },
      DELETE: {
        operation: 'DELETE',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: DELETE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: false,
      },
    },
  };
}

function createAppendOnlyTenantPolicy(
  tableName: TenantProtectedTable,
  description: string,
): TenantTableRlsPolicy {
  return {
    tableName,
    schemaName: 'public',
    tenantColumn: 'organization_id',
    immutableAppendOnly: true,
    allowUpdate: false,
    allowDelete: false,
    allowPublicVerifiedSelect: false,
    description,
    operations: {
      SELECT: {
        operation: 'SELECT',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: READ_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: false,
      },
      INSERT: {
        operation: 'INSERT',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: WRITE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
      },
      UPDATE: {
        operation: 'UPDATE',
        allowed: false,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: [],
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
        denialCodeIfBlocked: 'IMMUTABLE_APPEND_ONLY_TABLE',
      },
      DELETE: {
        operation: 'DELETE',
        allowed: false,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: [],
        allowPublicVerifiedSelect: false,
        requiresWithCheck: false,
        denialCodeIfBlocked: 'IMMUTABLE_APPEND_ONLY_TABLE',
      },
    },
  };
}

function createSealsTenantPolicy(): TenantTableRlsPolicy {
  return {
    tableName: 'seals',
    schemaName: 'public',
    tenantColumn: 'organization_id',
    visibilityColumn: 'visibility',
    publicVerifiedValue: 'public_verified',
    immutableAppendOnly: false,
    allowUpdate: true,
    allowDelete: false,
    allowPublicVerifiedSelect: true,
    description:
      'ISO 14021 first-party self-declaration seals: public SELECT strictly when visibility = public_verified; own-org writes only; DELETE prohibited.',
    operations: {
      SELECT: {
        operation: 'SELECT',
        allowed: true,
        requiresActiveOrg: false,
        requiresMembership: false,
        allowedRoles: READ_ALLOWED_ROLES,
        allowPublicVerifiedSelect: true,
        requiresWithCheck: false,
      },
      INSERT: {
        operation: 'INSERT',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: WRITE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
      },
      UPDATE: {
        operation: 'UPDATE',
        allowed: true,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: WRITE_ALLOWED_ROLES,
        allowPublicVerifiedSelect: false,
        requiresWithCheck: true,
      },
      DELETE: {
        operation: 'DELETE',
        allowed: false,
        requiresActiveOrg: true,
        requiresMembership: true,
        allowedRoles: [],
        allowPublicVerifiedSelect: false,
        requiresWithCheck: false,
        denialCodeIfBlocked: 'DELETE_PROHIBITED_BY_TABLE_POLICY',
      },
    },
  };
}

export const TENANT_RLS_POLICY_CATALOG: Readonly<
  Record<TenantProtectedTable, TenantTableRlsPolicy>
> = Object.freeze({
  projects: createStandardTenantPolicy(
    'projects',
    'Environmental and occupational digital twin project workspaces scoped strictly by organization_id.',
  ),
  project_elements: createStandardTenantPolicy(
    'project_elements',
    '3D twin elements (monitoring wells, strata, plumes, receptors) scoped strictly by organization_id.',
  ),
  observations: createStandardTenantPolicy(
    'observations',
    'Analytical campaign observations and GAC monitoring records scoped strictly by organization_id.',
  ),
  vault_documents: createStandardTenantPolicy(
    'vault_documents',
    'EDMS technical custody vault documents scoped strictly by organization_id.',
  ),
  seals: createSealsTenantPolicy(),
  licenses: createStandardTenantPolicy(
    'licenses',
    'Environmental licensing records (LP/LI/LO) scoped strictly by organization_id.',
  ),
  conditions: createStandardTenantPolicy(
    'conditions',
    'License condition compliance items scoped strictly by organization_id.',
  ),
  audit_logs: createAppendOnlyTenantPolicy(
    'audit_logs',
    'Tamper-evident append-only security and domain audit trail; UPDATE and DELETE prohibited for all roles.',
  ),
  billing_credits: createAppendOnlyTenantPolicy(
    'billing_credits',
    'Append-only credit ledger for organization usage accounting; UPDATE and DELETE prohibited for all roles.',
  ),
  field_invites: createStandardTenantPolicy(
    'field_invites',
    'Time-bounded field data collection invitations scoped strictly by organization_id.',
  ),
});

export function isTenantProtectedTable(table: string): table is TenantProtectedTable {
  return PROTECTED_TABLES_SET.has(table);
}

export function isValidOrganizationRole(role: unknown): role is OrganizationRole {
  return typeof role === 'string' && ALL_ROLES_SET.has(role);
}

export function isValidTenantOrgId(value: string | null | undefined): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  if (value.length === 0 || value.length > 128) {
    return false;
  }
  if (value.includes('--')) {
    return false;
  }
  return SAFE_ORG_ID_RE.test(value);
}

export function isSafePostgresIdentifier(identifier: string): boolean {
  if (typeof identifier !== 'string' || identifier.length === 0 || identifier.length > 63) {
    return false;
  }
  if (!SAFE_PG_IDENTIFIER_RE.test(identifier)) {
    return false;
  }
  if (identifier.startsWith('pg_')) {
    return false;
  }
  if (FORBIDDEN_SQL_IDENTIFIERS.has(identifier)) {
    return false;
  }
  return true;
}

function assertSafeSchemaIdentifier(schemaName: string): string {
  if (schemaName === 'public') {
    return schemaName;
  }
  if (!isSafePostgresIdentifier(schemaName)) {
    throw new RlsPolicyError(
      'INVALID_SQL_IDENTIFIER',
      `Invalid PostgreSQL schema identifier: "${schemaName}".`,
    );
  }
  return schemaName;
}

function assertSafeTableIdentifier(tableName: string): string {
  if (tableName === 'public' || !isSafePostgresIdentifier(tableName)) {
    throw new RlsPolicyError(
      'INVALID_SQL_IDENTIFIER',
      `Invalid PostgreSQL table identifier: "${tableName}".`,
    );
  }
  return tableName;
}

function assertSafeGucSettingName(settingName: string): string {
  if (!SAFE_GUC_NAME_RE.test(settingName)) {
    throw new RlsPolicyError(
      'INVALID_GUC_SETTING_NAME',
      `Invalid PostgreSQL custom GUC setting name: "${settingName}".`,
    );
  }
  const parts = settingName.split('.');
  const prefix = parts[0];
  const suffix = parts[1];
  if (!prefix || !suffix || prefix.startsWith('pg_') || FORBIDDEN_SQL_IDENTIFIERS.has(suffix)) {
    throw new RlsPolicyError(
      'INVALID_GUC_SETTING_NAME',
      `Disallowed PostgreSQL custom GUC setting name: "${settingName}".`,
    );
  }
  return settingName;
}

export function getTenantTablePolicy(table: string): TenantTableRlsPolicy | null {
  if (!Object.prototype.hasOwnProperty.call(TENANT_RLS_POLICY_CATALOG, table)) {
    return null;
  }
  return TENANT_RLS_POLICY_CATALOG[table as TenantProtectedTable];
}

export function buildSetLocalOrgContextSql(
  orgId: string,
  settingName: string = RLS_TENANT_GUC_NAME,
): string {
  if (!isValidTenantOrgId(orgId)) {
    throw new RlsPolicyError(
      'INVALID_ACTIVE_ORG_ID',
      `Refusing to bind invalid or unsafe organization_id to RLS GUC: "${String(orgId)}".`,
    );
  }
  const safeSetting = assertSafeGucSettingName(settingName);
  return `SELECT set_config('${safeSetting}', '${orgId}', true);`;
}

function buildFailClosedTenantPredicate(settingName: string, tenantColumn: string): string {
  return [
    `NULLIF(current_setting('${settingName}', true), '') IS NOT NULL`,
    `AND ${tenantColumn} = current_setting('${settingName}', true)`,
  ].join('\n    ');
}

export function generateTenantRlsMigrationSql(
  tables: readonly string[] = TENANT_PROTECTED_TABLES,
  options: GenerateRlsMigrationOptions = {},
): string {
  if (!Array.isArray(tables) || tables.length === 0) {
    throw new RlsPolicyError(
      'EMPTY_TABLE_LIST',
      'At least one protected table must be specified to generate RLS DDL.',
    );
  }

  const schemaName = assertSafeSchemaIdentifier(options.schemaName ?? 'public');
  const settingName = assertSafeGucSettingName(options.settingName ?? RLS_TENANT_GUC_NAME);
  const allowCustomTables = options.allowCustomTables ?? true;

  const validatedTables: string[] = [];
  const seen = new Set<string>();

  for (const rawTable of tables) {
    const safeTable = assertSafeTableIdentifier(rawTable);
    if (!allowCustomTables && !isTenantProtectedTable(safeTable)) {
      throw new RlsPolicyError(
        'UNKNOWN_PROTECTED_TABLE',
        `Table "${safeTable}" is not registered in TENANT_PROTECTED_TABLES.`,
      );
    }
    if (!seen.has(safeTable)) {
      seen.add(safeTable);
      validatedTables.push(safeTable);
    }
  }

  const lines: string[] = [
    '-- AGPL-3.0-only — PostgreSQL Multi-Tenant Row Level Security Migration (fail-closed)',
    `-- Tenant GUC: ${settingName}`,
    '-- Generated deterministically by ecbyts-zero (AT-058)',
    '',
    'BEGIN;',
    '',
  ];

  for (const tableName of validatedTables) {
    const policy = getTenantTablePolicy(tableName);
    const qualifiedTable = `${schemaName}.${tableName}`;
    const tenantColumn = policy ? policy.tenantColumn : 'organization_id';
    const tenantPredicate = buildFailClosedTenantPredicate(settingName, tenantColumn);
    const immutableAppendOnly = policy ? policy.immutableAppendOnly : false;
    const allowDelete = policy ? policy.allowDelete : true;
    const allowPublicVerifiedSelect = policy ? policy.allowPublicVerifiedSelect : false;
    const visibilityColumn = policy?.visibilityColumn ?? 'visibility';
    const publicVerifiedValue = policy?.publicVerifiedValue ?? 'public_verified';

    const tableAnnotations: string[] = [];
    if (immutableAppendOnly) {
      tableAnnotations.push('immutable append-only');
    }
    if (allowPublicVerifiedSelect) {
      tableAnnotations.push(`public SELECT only when ${visibilityColumn} = '${publicVerifiedValue}'`);
    }
    if (!allowDelete && !immutableAppendOnly) {
      tableAnnotations.push('DELETE prohibited');
    }

    const annotationSuffix =
      tableAnnotations.length > 0 ? ` (${tableAnnotations.join('; ')})` : '';

    lines.push(`-- Table: ${qualifiedTable}${annotationSuffix}`);
    lines.push(`ALTER TABLE ${qualifiedTable} ENABLE ROW LEVEL SECURITY;`);
    lines.push(`ALTER TABLE ${qualifiedTable} FORCE ROW LEVEL SECURITY;`);
    lines.push('');

    // SELECT policy
    const selectPolicyName = `rls_${tableName}_select`;
    lines.push(`DROP POLICY IF EXISTS ${selectPolicyName} ON ${qualifiedTable};`);
    if (allowPublicVerifiedSelect) {
      lines.push(`CREATE POLICY ${selectPolicyName} ON ${qualifiedTable}`);
      lines.push('  FOR SELECT');
      lines.push('  USING (');
      lines.push('    (');
      lines.push(`      NULLIF(current_setting('${settingName}', true), '') IS NOT NULL`);
      lines.push(`      AND ${tenantColumn} = current_setting('${settingName}', true)`);
      lines.push('    )');
      lines.push(`    OR ${visibilityColumn} = '${publicVerifiedValue}'`);
      lines.push('  );');
    } else {
      lines.push(`CREATE POLICY ${selectPolicyName} ON ${qualifiedTable}`);
      lines.push('  FOR SELECT');
      lines.push('  USING (');
      lines.push(`    ${tenantPredicate}`);
      lines.push('  );');
    }
    lines.push('');

    // INSERT policy (WITH CHECK mandatory)
    const insertPolicyName = `rls_${tableName}_insert`;
    lines.push(`DROP POLICY IF EXISTS ${insertPolicyName} ON ${qualifiedTable};`);
    lines.push(`CREATE POLICY ${insertPolicyName} ON ${qualifiedTable}`);
    lines.push('  FOR INSERT');
    lines.push('  WITH CHECK (');
    lines.push(`    ${tenantPredicate}`);
    lines.push('  );');
    lines.push('');

    // UPDATE policy (USING + WITH CHECK mandatory to block cross-tenant reparenting)
    const updatePolicyName = `rls_${tableName}_update`;
    lines.push(`DROP POLICY IF EXISTS ${updatePolicyName} ON ${qualifiedTable};`);
    if (immutableAppendOnly) {
      lines.push(`CREATE POLICY ${updatePolicyName} ON ${qualifiedTable}`);
      lines.push('  AS RESTRICTIVE');
      lines.push('  FOR UPDATE');
      lines.push('  USING (false)');
      lines.push('  WITH CHECK (false);');
    } else {
      lines.push(`CREATE POLICY ${updatePolicyName} ON ${qualifiedTable}`);
      lines.push('  FOR UPDATE');
      lines.push('  USING (');
      lines.push(`    ${tenantPredicate}`);
      lines.push('  )');
      lines.push('  WITH CHECK (');
      lines.push(`    ${tenantPredicate}`);
      lines.push('  );');
    }
    lines.push('');

    // DELETE policy
    const deletePolicyName = `rls_${tableName}_delete`;
    lines.push(`DROP POLICY IF EXISTS ${deletePolicyName} ON ${qualifiedTable};`);
    if (immutableAppendOnly || !allowDelete) {
      lines.push(`CREATE POLICY ${deletePolicyName} ON ${qualifiedTable}`);
      lines.push('  AS RESTRICTIVE');
      lines.push('  FOR DELETE');
      lines.push('  USING (false);');
    } else {
      lines.push(`CREATE POLICY ${deletePolicyName} ON ${qualifiedTable}`);
      lines.push('  FOR DELETE');
      lines.push('  USING (');
      lines.push(`    ${tenantPredicate}`);
      lines.push('  );');
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// Static SQL Security Auditor (comment-safe, dollar-quote-safe, paren-aware)
// ---------------------------------------------------------------------------

interface ParsedSqlStatement {
  readonly text: string;
  readonly startLine: number;
}

interface MutableTableAuditState {
  rlsEnabled: boolean;
  rlsForced: boolean;
  policyCount: number;
  operationsCovered: Set<RlsSqlOperation>;
}

function matchDollarQuoteTag(sql: string, index: number): string | null {
  if (sql[index] !== '$') {
    return null;
  }
  const rest = sql.slice(index);
  const match = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(rest);
  return match ? match[0] : null;
}

function stripSqlCommentsPreservingLines(sql: string): string {
  const out: string[] = [];
  let i = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let dollarTag: string | null = null;
  let blockCommentDepth = 0;

  while (i < sql.length) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (blockCommentDepth > 0) {
      if (ch === '/' && next === '*') {
        blockCommentDepth += 1;
        out.push('  ');
        i += 2;
        continue;
      }
      if (ch === '*' && next === '/') {
        blockCommentDepth -= 1;
        out.push('  ');
        i += 2;
        continue;
      }
      out.push(ch === '\n' ? '\n' : ' ');
      i += 1;
      continue;
    }

    if (dollarTag !== null) {
      if (sql.startsWith(dollarTag, i)) {
        out.push(dollarTag);
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      out.push(ch);
      i += 1;
      continue;
    }

    if (inSingleQuote) {
      out.push(ch);
      if (ch === "'" && next === "'") {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      out.push(ch);
      if (ch === '"' && next === '"') {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      i += 1;
      continue;
    }

    // Outside quotes and comments
    if (ch === '-' && next === '-') {
      out.push('  ');
      i += 2;
      while (i < sql.length && sql[i] !== '\n') {
        out.push(' ');
        i += 1;
      }
      continue;
    }

    if (ch === '/' && next === '*') {
      blockCommentDepth = 1;
      out.push('  ');
      i += 2;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      out.push(ch);
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      out.push(ch);
      i += 1;
      continue;
    }

    if (ch === '$') {
      const tag = matchDollarQuoteTag(sql, i);
      if (tag !== null) {
        dollarTag = tag;
        out.push(tag);
        i += tag.length;
        continue;
      }
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

function splitSqlStatements(strippedSql: string): ParsedSqlStatement[] {
  const statements: ParsedSqlStatement[] = [];
  let bufStart = 0;
  let line = 1;
  let stmtFirstNonWsLine: number | null = null;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let dollarTag: string | null = null;

  const flush = (endIndex: number): void => {
    const raw = strippedSql.slice(bufStart, endIndex).trim();
    if (raw.length > 0) {
      statements.push({
        text: raw,
        startLine: stmtFirstNonWsLine ?? line,
      });
    }
    bufStart = endIndex + 1;
    stmtFirstNonWsLine = null;
  };

  let i = 0;
  while (i < strippedSql.length) {
    const ch = strippedSql[i] ?? '';
    const next = strippedSql[i + 1] ?? '';

    if (stmtFirstNonWsLine === null && !/\s/.test(ch) && ch !== ';') {
      stmtFirstNonWsLine = line;
    }

    if (dollarTag !== null) {
      if (strippedSql.startsWith(dollarTag, i)) {
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      if (ch === '\n') {
        line += 1;
      }
      i += 1;
      continue;
    }

    if (inSingleQuote) {
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      } else if (ch === '\n') {
        line += 1;
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      if (ch === '"' && next === '"') {
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      } else if (ch === '\n') {
        line += 1;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '$') {
      const tag = matchDollarQuoteTag(strippedSql, i);
      if (tag !== null) {
        dollarTag = tag;
        i += tag.length;
        continue;
      }
    }

    if (ch === ';') {
      flush(i);
      i += 1;
      continue;
    }

    if (ch === '\n') {
      line += 1;
    }
    i += 1;
  }

  if (bufStart < strippedSql.length) {
    flush(strippedSql.length);
  }

  return statements;
}

function maskDollarQuotedLiterals(sql: string): string {
  const out: string[] = [];
  let i = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let dollarTag: string | null = null;

  while (i < sql.length) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (dollarTag !== null) {
      if (sql.startsWith(dollarTag, i)) {
        out.push(' $__BODY__$ ');
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      i += 1;
      continue;
    }

    if (inSingleQuote) {
      out.push(ch);
      if (ch === "'" && next === "'") {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      out.push(ch);
      if (ch === '"' && next === '"') {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      out.push(ch);
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      out.push(ch);
      i += 1;
      continue;
    }

    if (ch === '$') {
      const tag = matchDollarQuoteTag(sql, i);
      if (tag !== null) {
        dollarTag = tag;
        i += tag.length;
        continue;
      }
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

function maskSingleQuotedLiterals(sql: string): string {
  const out: string[] = [];
  let i = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  while (i < sql.length) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (inSingleQuote) {
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
        out.push("'__STR__'");
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      out.push(ch);
      if (ch === '"' && next === '"') {
        out.push(next);
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      out.push(ch);
      i += 1;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  return out.join('');
}

function unquoteSqlIdentifier(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return trimmed.slice(1, -1).replace(/""/g, '"');
  }
  return trimmed;
}

function normalizeTableReference(rawTableRef: string): string {
  const segments = rawTableRef
    .split('.')
    .map((segment) => unquoteSqlIdentifier(segment))
    .filter((segment) => segment.length > 0);
  const last = segments[segments.length - 1] ?? rawTableRef;
  return last.toLowerCase();
}

function isWordBoundaryChar(ch: string | undefined): boolean {
  if (ch === undefined) {
    return true;
  }
  return !/[A-Za-z0-9_$]/.test(ch);
}

function extractBalancedParentheses(
  sql: string,
  openParenIndex: number,
): { readonly inner: string; readonly closeIndex: number } | null {
  if (sql[openParenIndex] !== '(') {
    return null;
  }

  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = openParenIndex; i < sql.length; i += 1) {
    const ch = sql[i] ?? '';
    const next = sql[i + 1] ?? '';

    if (inSingleQuote) {
      if (ch === "'" && next === "'") {
        i += 1;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      continue;
    }

    if (inDoubleQuote) {
      if (ch === '"' && next === '"') {
        i += 1;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      continue;
    }

    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        return {
          inner: sql.slice(openParenIndex + 1, i),
          closeIndex: i,
        };
      }
    }
  }

  return null;
}

interface ExtractedPolicyClauses {
  readonly usingExpr: string | null;
  readonly withCheckExpr: string | null;
  readonly headerBeforeClauses: string;
}

function extractPolicyClauses(stmt: string): ExtractedPolicyClauses {
  let usingExpr: string | null = null;
  let withCheckExpr: string | null = null;
  let firstClauseIndex = stmt.length;

  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  let i = 0;
  while (i < stmt.length) {
    const ch = stmt[i] ?? '';
    const next = stmt[i + 1] ?? '';

    if (inSingleQuote) {
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      if (ch === '"' && next === '"') {
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '(') {
      depth += 1;
      i += 1;
      continue;
    }

    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      i += 1;
      continue;
    }

    if (depth === 0 && isWordBoundaryChar(stmt[i - 1])) {
      const rest = stmt.slice(i);

      const usingMatch = /^USING\s*(?=\()/i.exec(rest);
      if (usingMatch) {
        if (i < firstClauseIndex) {
          firstClauseIndex = i;
        }
        const openIdx = i + usingMatch[0].length;
        const extracted = extractBalancedParentheses(stmt, openIdx);
        if (extracted) {
          usingExpr = extracted.inner;
          i = extracted.closeIndex + 1;
          continue;
        }
      }

      const withCheckMatch = /^WITH\s+CHECK\s*(?=\()/i.exec(rest);
      if (withCheckMatch) {
        if (i < firstClauseIndex) {
          firstClauseIndex = i;
        }
        const openIdx = i + withCheckMatch[0].length;
        const extracted = extractBalancedParentheses(stmt, openIdx);
        if (extracted) {
          withCheckExpr = extracted.inner;
          i = extracted.closeIndex + 1;
          continue;
        }
      }
    }

    i += 1;
  }

  return {
    usingExpr,
    withCheckExpr,
    headerBeforeClauses: stmt.slice(0, firstClauseIndex),
  };
}

function stripOuterBalancedParens(expr: string): string {
  let current = expr.trim();
  while (current.startsWith('(') && current.endsWith(')')) {
    const extracted = extractBalancedParentheses(current, 0);
    if (!extracted || extracted.closeIndex !== current.length - 1) {
      break;
    }
    current = extracted.inner.trim();
  }
  return current;
}

function splitTopLevelLogicalOp(expr: string, operator: 'OR' | 'AND'): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  const opLen = operator.length;

  let i = 0;
  while (i < expr.length) {
    const ch = expr[i] ?? '';
    const next = expr[i + 1] ?? '';

    if (inSingleQuote) {
      if (ch === "'" && next === "'") {
        i += 2;
        continue;
      }
      if (ch === "'") {
        inSingleQuote = false;
      }
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      if (ch === '"' && next === '"') {
        i += 2;
        continue;
      }
      if (ch === '"') {
        inDoubleQuote = false;
      }
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      i += 1;
      continue;
    }

    if (ch === '(') {
      depth += 1;
      i += 1;
      continue;
    }

    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      i += 1;
      continue;
    }

    if (
      depth === 0 &&
      isWordBoundaryChar(expr[i - 1]) &&
      expr.slice(i, i + opLen).toUpperCase() === operator &&
      isWordBoundaryChar(expr[i + opLen])
    ) {
      parts.push(expr.slice(start, i).trim());
      i += opLen;
      start = i;
      continue;
    }

    i += 1;
  }

  parts.push(expr.slice(start).trim());
  return parts;
}

function isTriviallyFalseSqlPredicate(rawExpr: string): boolean {
  const expr = stripOuterBalancedParens(rawExpr).replace(/\s+/g, ' ').trim().toLowerCase();
  if (expr === 'false') {
    return true;
  }
  const eqNum = /^(\d+)\s*=\s*(\d+)$/.exec(expr);
  if (eqNum && eqNum[1] !== undefined && eqNum[2] !== undefined && eqNum[1] !== eqNum[2]) {
    return true;
  }
  return false;
}

function isTriviallyTrueSqlPredicate(rawExpr: string): boolean {
  const expr = stripOuterBalancedParens(rawExpr);
  if (expr.length === 0) {
    return false;
  }

  const orParts = splitTopLevelLogicalOp(expr, 'OR');
  if (orParts.length > 1) {
    return orParts.some((branch) => isTriviallyTrueSqlPredicate(branch));
  }

  const andParts = splitTopLevelLogicalOp(expr, 'AND');
  if (andParts.length > 1) {
    return andParts.every((branch) => isTriviallyTrueSqlPredicate(branch));
  }

  const normalized = expr.replace(/\s+/g, ' ').trim().toLowerCase();
  if (normalized === 'true') {
    return true;
  }

  if (normalized.startsWith('not ')) {
    const negated = normalized.slice(4).trim();
    if (isTriviallyFalseSqlPredicate(negated)) {
      return true;
    }
  }

  const tautologyEq = /^('(?:[^']|'')*'|\d+|[a-z_][a-z0-9_]*)\s*=\s*('(?:[^']|'')*'|\d+|[a-z_][a-z0-9_]*)$/.exec(
    normalized,
  );
  if (tautologyEq && tautologyEq[1] !== undefined && tautologyEq[1] === tautologyEq[2]) {
    return true;
  }

  const tautologyNeq = /^(\d+)\s*(?:<>|!=)\s*(\d+)$/.exec(normalized);
  if (tautologyNeq && tautologyNeq[1] !== undefined && tautologyNeq[1] !== tautologyNeq[2]) {
    return true;
  }

  return false;
}

function buildExcerpt(stmt: string): string {
  const compact = stmt.replace(/\s+/g, ' ').trim();
  return compact.length > 140 ? `${compact.slice(0, 137)}...` : compact;
}

function ensureTableAuditState(
  map: Map<string, MutableTableAuditState>,
  tableName: string,
): MutableTableAuditState {
  const existing = map.get(tableName);
  if (existing) {
    return existing;
  }
  const created: MutableTableAuditState = {
    rlsEnabled: false,
    rlsForced: false,
    policyCount: 0,
    operationsCovered: new Set<RlsSqlOperation>(),
  };
  map.set(tableName, created);
  return created;
}

function hasSafeSearchPathInSecurityDefiner(outerNoDollar: string): {
  readonly safe: boolean;
  readonly detail: string;
} {
  if (/\bSET\s+search_path\s+FROM\s+CURRENT\b/i.test(outerNoDollar)) {
    return {
      safe: false,
      detail: 'SECURITY DEFINER uses mutable "SET search_path FROM CURRENT".',
    };
  }

  const match =
    /\bSET\s+search_path\s*(?:=|TO)\s*([^;]+?)(?=\s+(?:SET|AS|LANGUAGE|IMMUTABLE|STABLE|VOLATILE|STRICT|RETURNS|COST|ROWS|PARALLEL|SECURITY|CALLED|LEAKPROOF|NOT|WINDOW|BEGIN|END)\b|$)/i.exec(
      outerNoDollar,
    );

  if (!match || match[1] === undefined) {
    return {
      safe: false,
      detail: 'SECURITY DEFINER routine is missing an explicit "SET search_path = ..." clause.',
    };
  }

  const rawValue = match[1].trim();
  if (rawValue === "''" || rawValue === '""') {
    return { safe: true, detail: 'Empty search_path pinned.' };
  }

  const entries = rawValue
    .split(',')
    .map((entry) => entry.trim().replace(/^['"]|['"]$/g, '').toLowerCase())
    .filter((entry) => entry.length > 0);

  const firstEntry = entries[0];
  if (!firstEntry) {
    return { safe: true, detail: 'Empty search_path pinned.' };
  }

  if (firstEntry === 'pg_temp' || firstEntry === 'default') {
    return {
      safe: false,
      detail: `SECURITY DEFINER pins unsafe first search_path entry "${firstEntry}".`,
    };
  }

  return { safe: true, detail: `Pinned search_path (${entries.join(', ')}).` };
}

export function auditRlsSqlSecurity(
  sqlText: string,
  requiredTables: readonly string[] = TENANT_PROTECTED_TABLES,
): RlsSqlAuditReport {
  const normalizedRequired = requiredTables.map((t) => normalizeTableReference(t));
  const tableStates = new Map<string, MutableTableAuditState>();
  for (const tbl of normalizedRequired) {
    ensureTableAuditState(tableStates, tbl);
  }

  const findings: RlsSqlAuditFinding[] = [];
  const strippedSql = stripSqlCommentsPreservingLines(typeof sqlText === 'string' ? sqlText : '');
  const statements = splitSqlStatements(strippedSql);

  for (const stmt of statements) {
    const outerNoDollar = maskDollarQuotedLiterals(stmt.text);
    const outerNoStrings = maskSingleQuotedLiterals(outerNoDollar);

    // 1. ALTER TABLE ... ENABLE/DISABLE/FORCE/NO FORCE ROW LEVEL SECURITY
    const alterTableMatch =
      /^\s*ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?((?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)(?:\s*\.\s*(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*))?)/i.exec(
        outerNoStrings,
      );
    if (alterTableMatch && alterTableMatch[1] !== undefined) {
      const tableName = normalizeTableReference(alterTableMatch[1]);
      const state = ensureTableAuditState(tableStates, tableName);
      const rlsDirectiveRe = /\b(NO\s+FORCE|FORCE|ENABLE|DISABLE)\s+ROW\s+LEVEL\s+SECURITY\b/gi;
      let directiveMatch = rlsDirectiveRe.exec(outerNoStrings);
      while (directiveMatch !== null) {
        const keyword = (directiveMatch[1] ?? '').replace(/\s+/g, ' ').toUpperCase();
        if (keyword === 'ENABLE') {
          state.rlsEnabled = true;
        } else if (keyword === 'DISABLE') {
          state.rlsEnabled = false;
        } else if (keyword === 'FORCE') {
          state.rlsForced = true;
        } else if (keyword === 'NO FORCE') {
          state.rlsForced = false;
        }
        directiveMatch = rlsDirectiveRe.exec(outerNoStrings);
      }
      continue;
    }

    // 2. CREATE POLICY ...
    const createPolicyMatch =
      /^\s*CREATE\s+POLICY\s+("(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)\s+ON\s+((?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)(?:\s*\.\s*(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*))?)/i.exec(
        stmt.text,
      );
    if (createPolicyMatch && createPolicyMatch[1] !== undefined && createPolicyMatch[2] !== undefined) {
      const policyName = unquoteSqlIdentifier(createPolicyMatch[1]);
      const tableName = normalizeTableReference(createPolicyMatch[2]);
      const state = ensureTableAuditState(tableStates, tableName);
      const clauses = extractPolicyClauses(stmt.text);
      const headerUpper = clauses.headerBeforeClauses.toUpperCase();

      const isRestrictive = /\bAS\s+RESTRICTIVE\b/.test(headerUpper);
      const forMatch = /\bFOR\s+(ALL|SELECT|INSERT|UPDATE|DELETE)\b/.exec(headerUpper);
      const targetCommand = (forMatch?.[1] ?? 'ALL') as RlsSqlOperation | 'ALL';

      state.policyCount += 1;
      if (targetCommand === 'ALL') {
        for (const op of RLS_SQL_OPERATIONS) {
          state.operationsCovered.add(op);
        }
      } else {
        state.operationsCovered.add(targetCommand);
      }

      // Check MISSING_WITH_CHECK for INSERT / UPDATE / ALL
      if (
        (targetCommand === 'INSERT' || targetCommand === 'UPDATE' || targetCommand === 'ALL') &&
        clauses.withCheckExpr === null
      ) {
        findings.push({
          code: 'MISSING_WITH_CHECK',
          severity: 'critical',
          tableName,
          policyName,
          line: stmt.startLine,
          message: `Policy "${policyName}" on "${tableName}" for ${targetCommand} is missing an explicit WITH CHECK clause.`,
          excerpt: buildExcerpt(stmt.text),
        });
      }

      // Check PERMISSIVE_TRUE_POLICY
      if (!isRestrictive) {
        if (clauses.usingExpr !== null && isTriviallyTrueSqlPredicate(clauses.usingExpr)) {
          findings.push({
            code: 'PERMISSIVE_TRUE_POLICY',
            severity: 'critical',
            tableName,
            policyName,
            line: stmt.startLine,
            message: `Permissive policy "${policyName}" on "${tableName}" uses a trivially true USING predicate.`,
            excerpt: buildExcerpt(stmt.text),
          });
        }
        if (clauses.withCheckExpr !== null && isTriviallyTrueSqlPredicate(clauses.withCheckExpr)) {
          findings.push({
            code: 'PERMISSIVE_TRUE_POLICY',
            severity: 'critical',
            tableName,
            policyName,
            line: stmt.startLine,
            message: `Permissive policy "${policyName}" on "${tableName}" uses a trivially true WITH CHECK predicate.`,
            excerpt: buildExcerpt(stmt.text),
          });
        }
      }
      continue;
    }

    // 3. CREATE / ALTER FUNCTION or PROCEDURE with SECURITY DEFINER
    if (
      /^\s*(?:CREATE(?:\s+OR\s+REPLACE)?|ALTER)\s+(?:FUNCTION|PROCEDURE)\b/i.test(outerNoStrings) &&
      /\bSECURITY\s+DEFINER\b/i.test(outerNoStrings)
    ) {
      const searchPathVerdict = hasSafeSearchPathInSecurityDefiner(outerNoDollar);
      if (!searchPathVerdict.safe) {
        const fnMatch =
          /^\s*(?:CREATE(?:\s+OR\s+REPLACE)?|ALTER)\s+(?:FUNCTION|PROCEDURE)\s+((?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)(?:\s*\.\s*(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*))?)/i.exec(
            outerNoStrings,
          );
        const fnName = fnMatch?.[1] ? unquoteSqlIdentifier(fnMatch[1]) : null;
        findings.push({
          code: 'UNSAFE_SECURITY_DEFINER',
          severity: 'critical',
          tableName: null,
          policyName: fnName,
          line: stmt.startLine,
          message: searchPathVerdict.detail,
          excerpt: buildExcerpt(stmt.text),
        });
      }
      continue;
    }

    // 4. CREATE / ALTER ROLE or USER granting BYPASSRLS
    if (
      /^\s*(?:CREATE|ALTER)\s+(?:ROLE|USER)\b/i.test(outerNoStrings) &&
      /\bBYPASSRLS\b/i.test(outerNoStrings)
    ) {
      const roleMatch =
        /^\s*(?:CREATE|ALTER)\s+(?:ROLE|USER)\s+("(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)/i.exec(
          outerNoStrings,
        );
      const roleName = roleMatch?.[1] ? unquoteSqlIdentifier(roleMatch[1]) : 'unknown_role';
      findings.push({
        code: 'BYPASSRLS_GRANTED',
        severity: 'critical',
        tableName: null,
        policyName: roleName,
        line: stmt.startLine,
        message: `Role "${roleName}" is granted BYPASSRLS, which defeats PostgreSQL Row Level Security enforcement.`,
        excerpt: buildExcerpt(stmt.text),
      });
    }
  }

  // 5. Verify every required table has BOTH ENABLE and FORCE ROW LEVEL SECURITY
  const tableCoverage: Record<string, RlsTableAuditCoverage> = {};

  for (const tbl of normalizedRequired) {
    const state = ensureTableAuditState(tableStates, tbl);
    tableCoverage[tbl] = {
      tableName: tbl,
      rlsEnabled: state.rlsEnabled,
      rlsForced: state.rlsForced,
      policyCount: state.policyCount,
      operationsCovered: RLS_SQL_OPERATIONS.filter((op) => state.operationsCovered.has(op)),
    };

    if (!state.rlsEnabled || !state.rlsForced) {
      const missingClauses: string[] = [];
      if (!state.rlsEnabled) {
        missingClauses.push('ENABLE ROW LEVEL SECURITY');
      }
      if (!state.rlsForced) {
        missingClauses.push('FORCE ROW LEVEL SECURITY');
      }
      findings.push({
        code: 'MISSING_RLS_OR_FORCE',
        severity: 'critical',
        tableName: tbl,
        policyName: null,
        line: 1,
        message: `Protected table "${tbl}" is missing: ${missingClauses.join(' and ')}.`,
        excerpt: `ALTER TABLE public.${tbl} ${missingClauses.join(', ')};`,
      });
    }
  }

  const criticalCount = findings.filter((f) => f.severity === 'critical').length;

  return {
    passed: findings.length === 0,
    criticalCount,
    findings,
    checkedTables: normalizedRequired,
    tableCoverage,
    statementsAnalyzed: statements.length,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Fail-Closed RLS Access Evaluator
// ---------------------------------------------------------------------------

function denyDecision(
  code: RlsDenialCode,
  table: string,
  operation: RlsSqlOperation,
  effectiveOrgId: string | null,
  effectiveRole: OrganizationRole | null,
  policyApplied: string,
  reason: string,
): RlsAccessDecision {
  return {
    allowed: false,
    code,
    table,
    operation,
    effectiveOrgId,
    effectiveRole,
    policyApplied,
    reason,
  };
}

function allowDecision(
  code: RlsAllowCode,
  table: string,
  operation: RlsSqlOperation,
  effectiveOrgId: string | null,
  effectiveRole: OrganizationRole | null,
  policyApplied: string,
  reason: string,
): RlsAccessDecision {
  return {
    allowed: true,
    code,
    table,
    operation,
    effectiveOrgId,
    effectiveRole,
    policyApplied,
    reason,
  };
}

export function evaluateRlsRowAccess(
  session: RlsSessionContext,
  query: RlsOperationRequest,
): RlsAccessDecision {
  const safeOp: RlsSqlOperation = OPERATIONS_SET.has(query.operation)
    ? query.operation
    : 'SELECT';
  const tableName = typeof query.table === 'string' ? query.table : '';

  // 1. Absolute prohibition of application-level RLS bypass
  if (session.bypassRequested === true) {
    return denyDecision(
      'BYPASS_PROHIBITED_IN_APP_CONTEXT',
      tableName,
      safeOp,
      null,
      null,
      'global.no_app_bypass',
      'RLS bypass is unconditionally prohibited in application contexts.',
    );
  }

  // 2. Validate operation and canonical protected table (prototype-pollution safe)
  if (!OPERATIONS_SET.has(query.operation)) {
    return denyDecision(
      'INVALID_OPERATION',
      tableName,
      safeOp,
      null,
      null,
      'global.valid_operation',
      `Unsupported SQL operation "${String(query.operation)}".`,
    );
  }

  const tablePolicy = getTenantTablePolicy(tableName);
  if (tablePolicy === null) {
    return denyDecision(
      'UNKNOWN_PROTECTED_TABLE',
      tableName,
      query.operation,
      null,
      null,
      'global.protected_table_catalog',
      `Table "${tableName}" is not registered in TENANT_PROTECTED_TABLES (fail-closed).`,
    );
  }

  const policyLabel = `rls_${tablePolicy.tableName}_${query.operation.toLowerCase()}`;
  const rawActiveOrg = session.activeOrgId;

  // 3. Strictly scoped anonymous public verification exception:
  //    ONLY SELECT on `seals` when row.visibility === 'public_verified' and activeOrgId is absent/empty.
  if (rawActiveOrg === null || rawActiveOrg === '') {
    if (query.operation === 'SELECT' && tablePolicy.allowPublicVerifiedSelect) {
      const targetRow = query.row ?? query.existingRow;
      if (!targetRow) {
        return denyDecision(
          'MISSING_ROW_CONTEXT',
          tablePolicy.tableName,
          query.operation,
          null,
          null,
          policyLabel,
          'Target row context is required to evaluate RLS SELECT access.',
        );
      }
      if (
        query.row &&
        query.existingRow &&
        query.row.organizationId !== query.existingRow.organizationId
      ) {
        return denyDecision(
          'MISSING_ROW_CONTEXT',
          tablePolicy.tableName,
          query.operation,
          null,
          null,
          policyLabel,
          'Conflicting row and existingRow descriptors provided for SELECT.',
        );
      }
      if (!isValidTenantOrgId(targetRow.organizationId)) {
        return denyDecision(
          'INVALID_ROW_ORG_ID',
          tablePolicy.tableName,
          query.operation,
          null,
          null,
          policyLabel,
          'Target seal row lacks a valid organizationId.',
        );
      }
      if (targetRow.visibility === tablePolicy.publicVerifiedValue) {
        return allowDecision(
          'ALLOWED_PUBLIC_VERIFIED_SEAL',
          tablePolicy.tableName,
          query.operation,
          null,
          null,
          policyLabel,
          'Public SELECT allowed strictly because seals.visibility === "public_verified".',
        );
      }
    }

    return denyDecision(
      'INVALID_ACTIVE_ORG_ID',
      tablePolicy.tableName,
      query.operation,
      null,
      null,
      policyLabel,
      'Missing or empty activeOrgId in session context (fail-closed).',
    );
  }

  // 4. Reject non-empty malformed / suspicious activeOrgId immediately (anti-SQL-injection)
  if (!isValidTenantOrgId(rawActiveOrg)) {
    return denyDecision(
      'INVALID_ACTIVE_ORG_ID',
      tablePolicy.tableName,
      query.operation,
      null,
      null,
      policyLabel,
      'Session activeOrgId failed strict identifier validation (possible injection or malformed tenant context).',
    );
  }

  const activeOrgId: string = rawActiveOrg;

  // 5. Reject anonymous sessions on any authenticated tenant operation
  if (
    session.isAnonymousPublic === true ||
    typeof session.userId !== 'string' ||
    session.userId.trim().length === 0
  ) {
    return denyDecision(
      'UNAUTHENTICATED_SESSION',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      null,
      policyLabel,
      'Authenticated userId is required for organization-scoped RLS operations.',
    );
  }

  // 6. Verify membership in activeOrgId (blocks forged app.current_org_id headers & prototype keys)
  const rolesMap = session.memberOrgRoles;
  if (
    rolesMap === null ||
    typeof rolesMap !== 'object' ||
    !Object.prototype.hasOwnProperty.call(rolesMap, activeOrgId)
  ) {
    return denyDecision(
      'SESSION_ORG_MEMBERSHIP_MISMATCH',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      null,
      policyLabel,
      `User "${session.userId}" is not a verified member of activeOrgId "${activeOrgId}".`,
    );
  }

  const effectiveRole: unknown = rolesMap[activeOrgId];
  if (!isValidOrganizationRole(effectiveRole)) {
    return denyDecision(
      'INVALID_ORGANIZATION_ROLE',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      null,
      policyLabel,
      `Unrecognized organization role for activeOrgId "${activeOrgId}".`,
    );
  }

  // 7. Table-level immutability and delete prohibition rules
  if (tablePolicy.immutableAppendOnly && (query.operation === 'UPDATE' || query.operation === 'DELETE')) {
    return denyDecision(
      'IMMUTABLE_APPEND_ONLY_TABLE',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `Table "${tablePolicy.tableName}" is immutable append-only; ${query.operation} is prohibited for all roles.`,
    );
  }

  if (query.operation === 'DELETE' && !tablePolicy.allowDelete) {
    return denyDecision(
      'DELETE_PROHIBITED_BY_TABLE_POLICY',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `DELETE is prohibited on "${tablePolicy.tableName}" by table retention policy.`,
    );
  }

  // 8. Role-based operation enforcement
  if (
    (query.operation === 'INSERT' || query.operation === 'UPDATE') &&
    !WRITE_ROLES_SET.has(effectiveRole)
  ) {
    return denyDecision(
      'INSUFFICIENT_ROLE_FOR_WRITE',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `Role "${effectiveRole}" is read-only and cannot perform ${query.operation} on "${tablePolicy.tableName}".`,
    );
  }

  if (query.operation === 'DELETE' && !DELETE_ROLES_SET.has(effectiveRole)) {
    return denyDecision(
      'INSUFFICIENT_ROLE_FOR_DELETE',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `Role "${effectiveRole}" cannot DELETE from "${tablePolicy.tableName}"; owner or admin required.`,
    );
  }

  // 9. Row-level tenant ownership & anti-reparenting enforcement
  if (query.operation === 'SELECT') {
    const targetRow = query.row ?? query.existingRow;
    if (!targetRow) {
      return denyDecision(
        'MISSING_ROW_CONTEXT',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'SELECT evaluation requires a target row descriptor.',
      );
    }
    if (
      query.row &&
      query.existingRow &&
      query.row.organizationId !== query.existingRow.organizationId
    ) {
      return denyDecision(
        'MISSING_ROW_CONTEXT',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'Conflicting row and existingRow descriptors provided for SELECT.',
      );
    }
    if (!isValidTenantOrgId(targetRow.organizationId)) {
      return denyDecision(
        'INVALID_ROW_ORG_ID',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'Target row has missing or malformed organizationId.',
      );
    }
    if (targetRow.organizationId === activeOrgId) {
      return allowDecision(
        'ALLOWED_TENANT_POLICY',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        `SELECT permitted: row belongs to active organization "${activeOrgId}".`,
      );
    }
    if (
      tablePolicy.allowPublicVerifiedSelect &&
      targetRow.visibility === tablePolicy.publicVerifiedValue
    ) {
      return allowDecision(
        'ALLOWED_PUBLIC_VERIFIED_SEAL',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'SELECT permitted via public_verified ISO 14021 self-declaration visibility exception.',
      );
    }
    return denyDecision(
      'CROSS_TENANT_SELECT_DENIED',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `Cross-tenant SELECT blocked: activeOrgId "${activeOrgId}" cannot read row owned by "${targetRow.organizationId}".`,
    );
  }

  if (query.operation === 'INSERT') {
    const targetRow = query.newRow ?? query.row;
    if (!targetRow) {
      return denyDecision(
        'MISSING_ROW_CONTEXT',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'INSERT evaluation requires newRow descriptor for WITH CHECK verification.',
      );
    }
    if (!isValidTenantOrgId(targetRow.organizationId)) {
      return denyDecision(
        'INVALID_ROW_ORG_ID',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'INSERT newRow has missing or malformed organizationId.',
      );
    }
    if (targetRow.organizationId !== activeOrgId) {
      return denyDecision(
        'CROSS_TENANT_INSERT_DENIED',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        `Cross-tenant INSERT blocked by WITH CHECK: activeOrgId "${activeOrgId}" cannot insert row for "${targetRow.organizationId}".`,
      );
    }
    return allowDecision(
      'ALLOWED_TENANT_POLICY',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `INSERT permitted: newRow.organizationId matches active organization "${activeOrgId}".`,
    );
  }

  if (query.operation === 'UPDATE') {
    const existingRow = query.existingRow ?? query.row;
    const newRow = query.newRow;
    if (!existingRow || !newRow) {
      return denyDecision(
        'MISSING_ROW_CONTEXT',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'UPDATE evaluation requires both existingRow (USING) and newRow (WITH CHECK) descriptors.',
      );
    }
    if (!isValidTenantOrgId(existingRow.organizationId) || !isValidTenantOrgId(newRow.organizationId)) {
      return denyDecision(
        'INVALID_ROW_ORG_ID',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        'UPDATE existingRow or newRow has missing or malformed organizationId.',
      );
    }
    if (existingRow.organizationId !== activeOrgId) {
      return denyDecision(
        'CROSS_TENANT_UPDATE_SOURCE_DENIED',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        `Cross-tenant UPDATE blocked by USING: activeOrgId "${activeOrgId}" cannot modify row owned by "${existingRow.organizationId}".`,
      );
    }
    if (newRow.organizationId !== activeOrgId) {
      return denyDecision(
        'CROSS_TENANT_REPARENTING_DENIED',
        tablePolicy.tableName,
        query.operation,
        activeOrgId,
        effectiveRole,
        policyLabel,
        `Cross-tenant reparenting blocked by WITH CHECK: cannot move row from "${activeOrgId}" to "${newRow.organizationId}".`,
      );
    }
    return allowDecision(
      'ALLOWED_TENANT_POLICY',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `UPDATE permitted: existingRow and newRow remain scoped to "${activeOrgId}".`,
    );
  }

  // DELETE
  const targetRow = query.existingRow ?? query.row;
  if (!targetRow) {
    return denyDecision(
      'MISSING_ROW_CONTEXT',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      'DELETE evaluation requires existingRow descriptor.',
    );
  }
  if (!isValidTenantOrgId(targetRow.organizationId)) {
    return denyDecision(
      'INVALID_ROW_ORG_ID',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      'DELETE existingRow has missing or malformed organizationId.',
    );
  }
  if (targetRow.organizationId !== activeOrgId) {
    return denyDecision(
      'CROSS_TENANT_DELETE_DENIED',
      tablePolicy.tableName,
      query.operation,
      activeOrgId,
      effectiveRole,
      policyLabel,
      `Cross-tenant DELETE blocked: activeOrgId "${activeOrgId}" cannot delete row owned by "${targetRow.organizationId}".`,
    );
  }
  return allowDecision(
    'ALLOWED_TENANT_POLICY',
    tablePolicy.tableName,
    query.operation,
    activeOrgId,
    effectiveRole,
    policyLabel,
    `DELETE permitted: owner/admin deleting row owned by "${activeOrgId}".`,
  );
}
