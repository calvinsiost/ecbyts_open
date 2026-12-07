// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-058).

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ORGANIZATION_ROLES,
  RLS_SQL_OPERATIONS,
  RLS_TENANT_GUC_NAME,
  RlsPolicyError,
  TENANT_PROTECTED_TABLES,
  TENANT_RLS_POLICY_CATALOG,
  auditRlsSqlSecurity,
  buildSetLocalOrgContextSql,
  evaluateRlsRowAccess,
  generateTenantRlsMigrationSql,
  getTenantTablePolicy,
  isSafePostgresIdentifier,
  isTenantProtectedTable,
  isValidOrganizationRole,
  isValidTenantOrgId,
} from '../../src/domain/multiTenantRlsPolicy.ts';
import type {
  OrganizationRole,
  RlsSessionContext,
  TenantProtectedTable,
} from '../../src/domain/multiTenantRlsPolicy.ts';

function makeOrgSession(
  userId: string,
  activeOrgId: string,
  role: OrganizationRole,
  extraMemberships: Readonly<Record<string, OrganizationRole>> = {},
): RlsSessionContext {
  return {
    userId,
    activeOrgId,
    memberOrgRoles: {
      ...extraMemberships,
      [activeOrgId]: role,
    },
  };
}

describe('AT-058 — Multi-Tenant PostgreSQL RLS Policy, DDL Auditor & Adversarial Isolation Suite', () => {
  const orgAOwner = makeOrgSession('user-a-owner', 'org-alpha', 'owner');
  const orgAAdmin = makeOrgSession('user-a-admin', 'org-alpha', 'admin');
  const orgAEngineer = makeOrgSession('user-a-eng', 'org-alpha', 'engineer');
  const orgAFieldOp = makeOrgSession('user-a-field', 'org-alpha', 'field_operator');
  const orgAAuditor = makeOrgSession('user-a-auditor', 'org-alpha', 'auditor');
  const orgAViewer = makeOrgSession('user-a-viewer', 'org-alpha', 'viewer');
  const orgBOwner = makeOrgSession('user-b-owner', 'org-beta', 'owner');

  const anonymousPublicSession: RlsSessionContext = {
    userId: null,
    activeOrgId: null,
    memberOrgRoles: {},
    isAnonymousPublic: true,
  };

  // =========================================================================
  // 1-9: Cross-tenant invasion attacks (Org A -> Org B) across all 10 tables
  // =========================================================================

  it('ADV-01: blocks cross-tenant SELECT from Org A to Org B on projects', () => {
    const decision = evaluateRlsRowAccess(orgAOwner, {
      table: 'projects',
      operation: 'SELECT',
      row: { rowId: 'proj-b-1', organizationId: 'org-beta' },
    });

    assert.equal(decision.allowed, false);
    assert.equal(decision.code, 'CROSS_TENANT_SELECT_DENIED');
    assert.equal(decision.effectiveOrgId, 'org-alpha');
  });

  it('ADV-02: blocks cross-tenant SELECT from Org A to Org B on project_elements and observations', () => {
    for (const table of ['project_elements', 'observations'] as const) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'SELECT',
        row: { rowId: `${table}-b-1`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false, `Expected DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_SELECT_DENIED');
    }
  });

  it('ADV-03: blocks cross-tenant SELECT from Org A to Org B on vault_documents, licenses, conditions and field_invites', () => {
    const sensitiveTables: readonly TenantProtectedTable[] = [
      'vault_documents',
      'licenses',
      'conditions',
      'field_invites',
    ];
    for (const table of sensitiveTables) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'SELECT',
        row: { rowId: `${table}-b-9`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false, `Expected cross-tenant SELECT DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_SELECT_DENIED');
    }
  });

  it('ADV-04: blocks cross-tenant SELECT from Org A to Org B on audit_logs and billing_credits', () => {
    for (const table of ['audit_logs', 'billing_credits'] as const) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'SELECT',
        row: { rowId: `${table}-b-2`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false);
      assert.equal(decision.code, 'CROSS_TENANT_SELECT_DENIED');
    }
  });

  it('ADV-05: blocks cross-tenant SELECT from Org A to Org B on private seals', () => {
    const privateSeal = evaluateRlsRowAccess(orgAOwner, {
      table: 'seals',
      operation: 'SELECT',
      row: {
        rowId: 'seal-b-private',
        organizationId: 'org-beta',
        visibility: 'private_org',
      },
    });
    assert.equal(privateSeal.allowed, false);
    assert.equal(privateSeal.code, 'CROSS_TENANT_SELECT_DENIED');

    const spoofedVisibility = evaluateRlsRowAccess(orgAOwner, {
      table: 'seals',
      operation: 'SELECT',
      row: {
        rowId: 'seal-b-spoofed',
        organizationId: 'org-beta',
        visibility: 'PUBLIC_VERIFIED',
      },
    });
    assert.equal(spoofedVisibility.allowed, false);
    assert.equal(spoofedVisibility.code, 'CROSS_TENANT_SELECT_DENIED');
  });

  it('ADV-06: blocks cross-tenant INSERT from Org A targeting Org B across all 10 protected tables', () => {
    for (const table of TENANT_PROTECTED_TABLES) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'INSERT',
        newRow: { rowId: `inject-${table}`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false, `Expected cross-tenant INSERT DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_INSERT_DENIED');
    }
  });

  it('ADV-07: blocks cross-tenant UPDATE from Org A trying to hijack an Org B row into Org A', () => {
    const mutableTables: readonly TenantProtectedTable[] = [
      'projects',
      'project_elements',
      'observations',
      'vault_documents',
      'seals',
      'licenses',
      'conditions',
      'field_invites',
    ];
    for (const table of mutableTables) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'UPDATE',
        existingRow: { rowId: `${table}-b-1`, organizationId: 'org-beta' },
        newRow: { rowId: `${table}-b-1`, organizationId: 'org-alpha' },
      });
      assert.equal(decision.allowed, false, `Expected cross-tenant UPDATE source DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_UPDATE_SOURCE_DENIED');
    }
  });

  it('ADV-08: blocks cross-tenant reparenting attack (UPDATE moving own Org A row to Org B)', () => {
    const mutableTables: readonly TenantProtectedTable[] = [
      'projects',
      'project_elements',
      'observations',
      'vault_documents',
      'seals',
      'licenses',
      'conditions',
      'field_invites',
    ];
    for (const table of mutableTables) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'UPDATE',
        existingRow: { rowId: `${table}-a-1`, organizationId: 'org-alpha' },
        newRow: { rowId: `${table}-a-1`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false, `Expected reparenting DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_REPARENTING_DENIED');
    }
  });

  it('ADV-09: blocks cross-tenant DELETE from Org A owner targeting Org B rows', () => {
    const deletableTables: readonly TenantProtectedTable[] = [
      'projects',
      'project_elements',
      'observations',
      'vault_documents',
      'licenses',
      'conditions',
      'field_invites',
    ];
    for (const table of deletableTables) {
      const decision = evaluateRlsRowAccess(orgAOwner, {
        table,
        operation: 'DELETE',
        existingRow: { rowId: `${table}-b-7`, organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false, `Expected cross-tenant DELETE DENY on ${table}`);
      assert.equal(decision.code, 'CROSS_TENANT_DELETE_DENIED');
    }
  });

  // =========================================================================
  // 10-18: Header spoofing, RBAC escalation, immutability, bypass & injection
  // =========================================================================

  it('ADV-10: blocks forged activeOrgId header when user is NOT a member of the target org', () => {
    const forgedSession: RlsSessionContext = {
      userId: 'user-a-owner',
      activeOrgId: 'org-beta',
      memberOrgRoles: { 'org-alpha': 'owner' },
    };

    for (const operation of RLS_SQL_OPERATIONS) {
      const decision = evaluateRlsRowAccess(forgedSession, {
        table: 'projects',
        operation,
        existingRow: { rowId: 'proj-b-1', organizationId: 'org-beta' },
        newRow: { rowId: 'proj-b-1', organizationId: 'org-beta' },
      });
      assert.equal(decision.allowed, false);
      assert.equal(decision.code, 'SESSION_ORG_MEMBERSHIP_MISMATCH');
    }
  });

  it('ADV-11: blocks prototype-property spoofing in activeOrgId (toString / constructor / valueOf)', () => {
    for (const protoOrg of ['toString', 'constructor', 'valueOf'] as const) {
      const spoofedSession: RlsSessionContext = {
        userId: 'attacker-1',
        activeOrgId: protoOrg,
        memberOrgRoles: { 'org-alpha': 'owner' },
      };
      const decision = evaluateRlsRowAccess(spoofedSession, {
        table: 'projects',
        operation: 'SELECT',
        row: { rowId: 'p1', organizationId: protoOrg },
      });
      assert.equal(decision.allowed, false);
      assert.equal(decision.code, 'SESSION_ORG_MEMBERSHIP_MISMATCH');
    }
  });

  it('ADV-12: blocks viewer role from INSERT, UPDATE and DELETE on own organization while allowing SELECT', () => {
    const readOwn = evaluateRlsRowAccess(orgAViewer, {
      table: 'projects',
      operation: 'SELECT',
      row: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(readOwn.allowed, true);
    assert.equal(readOwn.code, 'ALLOWED_TENANT_POLICY');

    const insertOwn = evaluateRlsRowAccess(orgAViewer, {
      table: 'projects',
      operation: 'INSERT',
      newRow: { rowId: 'proj-a-2', organizationId: 'org-alpha' },
    });
    assert.equal(insertOwn.allowed, false);
    assert.equal(insertOwn.code, 'INSUFFICIENT_ROLE_FOR_WRITE');

    const updateOwn = evaluateRlsRowAccess(orgAViewer, {
      table: 'projects',
      operation: 'UPDATE',
      existingRow: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
      newRow: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(updateOwn.allowed, false);
    assert.equal(updateOwn.code, 'INSUFFICIENT_ROLE_FOR_WRITE');

    const deleteOwn = evaluateRlsRowAccess(orgAViewer, {
      table: 'projects',
      operation: 'DELETE',
      existingRow: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(deleteOwn.allowed, false);
    assert.equal(deleteOwn.code, 'INSUFFICIENT_ROLE_FOR_DELETE');
  });

  it('ADV-13: blocks auditor role from INSERT, UPDATE and DELETE on own organization while allowing SELECT', () => {
    const readAudit = evaluateRlsRowAccess(orgAAuditor, {
      table: 'audit_logs',
      operation: 'SELECT',
      row: { rowId: 'log-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(readAudit.allowed, true);

    const insertObs = evaluateRlsRowAccess(orgAAuditor, {
      table: 'observations',
      operation: 'INSERT',
      newRow: { rowId: 'obs-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(insertObs.allowed, false);
    assert.equal(insertObs.code, 'INSUFFICIENT_ROLE_FOR_WRITE');

    const updateObs = evaluateRlsRowAccess(orgAAuditor, {
      table: 'observations',
      operation: 'UPDATE',
      existingRow: { rowId: 'obs-a-1', organizationId: 'org-alpha' },
      newRow: { rowId: 'obs-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(updateObs.allowed, false);
    assert.equal(updateObs.code, 'INSUFFICIENT_ROLE_FOR_WRITE');

    const deleteObs = evaluateRlsRowAccess(orgAAuditor, {
      table: 'observations',
      operation: 'DELETE',
      existingRow: { rowId: 'obs-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(deleteObs.allowed, false);
    assert.equal(deleteObs.code, 'INSUFFICIENT_ROLE_FOR_DELETE');
  });

  it('ADV-14: blocks non-owner/non-admin write roles (engineer, field_operator) from DELETE while allowing owner/admin', () => {
    for (const session of [orgAEngineer, orgAFieldOp]) {
      const writeDecision = evaluateRlsRowAccess(session, {
        table: 'observations',
        operation: 'INSERT',
        newRow: { rowId: 'obs-new', organizationId: 'org-alpha' },
      });
      assert.equal(writeDecision.allowed, true);

      const delDecision = evaluateRlsRowAccess(session, {
        table: 'observations',
        operation: 'DELETE',
        existingRow: { rowId: 'obs-new', organizationId: 'org-alpha' },
      });
      assert.equal(delDecision.allowed, false);
      assert.equal(delDecision.code, 'INSUFFICIENT_ROLE_FOR_DELETE');
    }

    for (const privileged of [orgAOwner, orgAAdmin]) {
      const delDecision = evaluateRlsRowAccess(privileged, {
        table: 'observations',
        operation: 'DELETE',
        existingRow: { rowId: 'obs-del', organizationId: 'org-alpha' },
      });
      assert.equal(delDecision.allowed, true);
      assert.equal(delDecision.code, 'ALLOWED_TENANT_POLICY');
    }
  });

  it('ADV-15: enforces strict append-only immutability on audit_logs (blocks UPDATE and DELETE even for own org owner)', () => {
    const selectLog = evaluateRlsRowAccess(orgAOwner, {
      table: 'audit_logs',
      operation: 'SELECT',
      row: { rowId: 'log-1', organizationId: 'org-alpha' },
    });
    assert.equal(selectLog.allowed, true);

    const insertLog = evaluateRlsRowAccess(orgAOwner, {
      table: 'audit_logs',
      operation: 'INSERT',
      newRow: { rowId: 'log-2', organizationId: 'org-alpha' },
    });
    assert.equal(insertLog.allowed, true);

    const updateLog = evaluateRlsRowAccess(orgAOwner, {
      table: 'audit_logs',
      operation: 'UPDATE',
      existingRow: { rowId: 'log-1', organizationId: 'org-alpha' },
      newRow: { rowId: 'log-1', organizationId: 'org-alpha' },
    });
    assert.equal(updateLog.allowed, false);
    assert.equal(updateLog.code, 'IMMUTABLE_APPEND_ONLY_TABLE');

    const deleteLog = evaluateRlsRowAccess(orgAOwner, {
      table: 'audit_logs',
      operation: 'DELETE',
      existingRow: { rowId: 'log-1', organizationId: 'org-alpha' },
    });
    assert.equal(deleteLog.allowed, false);
    assert.equal(deleteLog.code, 'IMMUTABLE_APPEND_ONLY_TABLE');
  });

  it('ADV-16: enforces strict append-only immutability on billing_credits (blocks UPDATE and DELETE even for owner/admin)', () => {
    const insertCredit = evaluateRlsRowAccess(orgAAdmin, {
      table: 'billing_credits',
      operation: 'INSERT',
      newRow: { rowId: 'cr-1', organizationId: 'org-alpha' },
    });
    assert.equal(insertCredit.allowed, true);

    const updateCredit = evaluateRlsRowAccess(orgAOwner, {
      table: 'billing_credits',
      operation: 'UPDATE',
      existingRow: { rowId: 'cr-1', organizationId: 'org-alpha' },
      newRow: { rowId: 'cr-1', organizationId: 'org-alpha' },
    });
    assert.equal(updateCredit.allowed, false);
    assert.equal(updateCredit.code, 'IMMUTABLE_APPEND_ONLY_TABLE');

    const deleteCredit = evaluateRlsRowAccess(orgAOwner, {
      table: 'billing_credits',
      operation: 'DELETE',
      existingRow: { rowId: 'cr-1', organizationId: 'org-alpha' },
    });
    assert.equal(deleteCredit.allowed, false);
    assert.equal(deleteCredit.code, 'IMMUTABLE_APPEND_ONLY_TABLE');
  });

  it('ADV-17: prohibits DELETE on seals even for own org owner while allowing own-org SELECT/INSERT/UPDATE', () => {
    const deleteOwnSeal = evaluateRlsRowAccess(orgAOwner, {
      table: 'seals',
      operation: 'DELETE',
      existingRow: {
        rowId: 'seal-a-1',
        organizationId: 'org-alpha',
        visibility: 'private_org',
      },
    });
    assert.equal(deleteOwnSeal.allowed, false);
    assert.equal(deleteOwnSeal.code, 'DELETE_PROHIBITED_BY_TABLE_POLICY');

    const updateOwnSeal = evaluateRlsRowAccess(orgAOwner, {
      table: 'seals',
      operation: 'UPDATE',
      existingRow: {
        rowId: 'seal-a-1',
        organizationId: 'org-alpha',
        visibility: 'private_org',
      },
      newRow: {
        rowId: 'seal-a-1',
        organizationId: 'org-alpha',
        visibility: 'public_verified',
      },
    });
    assert.equal(updateOwnSeal.allowed, true);
    assert.equal(updateOwnSeal.code, 'ALLOWED_TENANT_POLICY');
  });

  it('ADV-18: unconditionally rejects bypassRequested: true in application context (even on own org or public_verified seals)', () => {
    const bypassOwnOrg = evaluateRlsRowAccess(
      { ...orgAOwner, bypassRequested: true },
      {
        table: 'projects',
        operation: 'SELECT',
        row: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
      },
    );
    assert.equal(bypassOwnOrg.allowed, false);
    assert.equal(bypassOwnOrg.code, 'BYPASS_PROHIBITED_IN_APP_CONTEXT');

    const bypassPublicSeal = evaluateRlsRowAccess(
      { ...anonymousPublicSession, bypassRequested: true },
      {
        table: 'seals',
        operation: 'SELECT',
        row: {
          rowId: 'seal-pub-1',
          organizationId: 'org-beta',
          visibility: 'public_verified',
        },
      },
    );
    assert.equal(bypassPublicSeal.allowed, false);
    assert.equal(bypassPublicSeal.code, 'BYPASS_PROHIBITED_IN_APP_CONTEXT');
  });

  it('ADV-19: rejects SQL injection payloads and malformed values in activeOrgId and set_config helper', () => {
    const injectionPayloads = [
      "org-alpha' OR '1'='1",
      'org-alpha; DROP TABLE projects;',
      'org-alpha--comment',
      'org alpha',
      'org-alpha\nUNION SELECT * FROM seals',
      '',
      '   ',
    ];

    for (const payload of injectionPayloads) {
      assert.equal(isValidTenantOrgId(payload), false, `Payload should be invalid: ${payload}`);

      const decision = evaluateRlsRowAccess(
        {
          userId: 'user-a-owner',
          activeOrgId: payload,
          memberOrgRoles: { [payload]: 'owner', 'org-alpha': 'owner' },
        },
        {
          table: 'projects',
          operation: 'SELECT',
          row: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
        },
      );
      assert.equal(decision.allowed, false);
      assert.equal(decision.code, 'INVALID_ACTIVE_ORG_ID');

      assert.throws(
        () => buildSetLocalOrgContextSql(payload),
        (err: unknown) => err instanceof RlsPolicyError && err.code === 'INVALID_ACTIVE_ORG_ID',
      );
    }

    assert.equal(
      buildSetLocalOrgContextSql('org-alpha_01'),
      `SELECT set_config('${RLS_TENANT_GUC_NAME}', 'org-alpha_01', true);`,
    );
  });

  // =========================================================================
  // 20-22: Anonymous sessions, public_verified seals, unknown tables/rows
  // =========================================================================

  it('ADV-20: blocks anonymous public session from reading private projects, observations, vault_documents and private seals', () => {
    const projectWithSpoofedVisibility = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'projects',
      operation: 'SELECT',
      row: {
        rowId: 'proj-a-1',
        organizationId: 'org-alpha',
        visibility: 'public_verified',
      },
    });
    assert.equal(projectWithSpoofedVisibility.allowed, false);
    assert.equal(projectWithSpoofedVisibility.code, 'INVALID_ACTIVE_ORG_ID');

    const privateSeal = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'seals',
      operation: 'SELECT',
      row: {
        rowId: 'seal-a-priv',
        organizationId: 'org-alpha',
        visibility: 'private_org',
      },
    });
    assert.equal(privateSeal.allowed, false);
    assert.equal(privateSeal.code, 'INVALID_ACTIVE_ORG_ID');

    const anonVault = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'vault_documents',
      operation: 'SELECT',
      row: { rowId: 'doc-1', organizationId: 'org-alpha' },
    });
    assert.equal(anonVault.allowed, false);
  });

  it('ADV-21: permits SELECT on seals ONLY when visibility === public_verified for anonymous and cross-org verifiers, while blocking writes', () => {
    const anonPublicRead = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'seals',
      operation: 'SELECT',
      row: {
        rowId: 'seal-iso14021-pub',
        organizationId: 'org-beta',
        visibility: 'public_verified',
      },
    });
    assert.equal(anonPublicRead.allowed, true);
    assert.equal(anonPublicRead.code, 'ALLOWED_PUBLIC_VERIFIED_SEAL');

    const crossOrgPublicRead = evaluateRlsRowAccess(orgAViewer, {
      table: 'seals',
      operation: 'SELECT',
      row: {
        rowId: 'seal-iso14021-pub',
        organizationId: 'org-beta',
        visibility: 'public_verified',
      },
    });
    assert.equal(crossOrgPublicRead.allowed, true);
    assert.equal(crossOrgPublicRead.code, 'ALLOWED_PUBLIC_VERIFIED_SEAL');

    const anonInsertSeal = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'seals',
      operation: 'INSERT',
      newRow: {
        rowId: 'seal-fake',
        organizationId: 'org-beta',
        visibility: 'public_verified',
      },
    });
    assert.equal(anonInsertSeal.allowed, false);

    const anonUpdateSeal = evaluateRlsRowAccess(anonymousPublicSession, {
      table: 'seals',
      operation: 'UPDATE',
      existingRow: {
        rowId: 'seal-iso14021-pub',
        organizationId: 'org-beta',
        visibility: 'public_verified',
      },
      newRow: {
        rowId: 'seal-iso14021-pub',
        organizationId: 'org-beta',
        visibility: 'private_org',
      },
    });
    assert.equal(anonUpdateSeal.allowed, false);
  });

  it('ADV-22: fails closed on unknown/prototype table names, missing row context and corrupted roles', () => {
    const unknownTable = evaluateRlsRowAccess(orgAOwner, {
      table: 'unprotected_secret_table',
      operation: 'SELECT',
      row: { rowId: 'r1', organizationId: 'org-alpha' },
    });
    assert.equal(unknownTable.allowed, false);
    assert.equal(unknownTable.code, 'UNKNOWN_PROTECTED_TABLE');

    const protoTable = evaluateRlsRowAccess(orgAOwner, {
      table: '__proto__',
      operation: 'SELECT',
      row: { rowId: 'r1', organizationId: 'org-alpha' },
    });
    assert.equal(protoTable.allowed, false);
    assert.equal(protoTable.code, 'UNKNOWN_PROTECTED_TABLE');

    const missingNewRowUpdate = evaluateRlsRowAccess(orgAOwner, {
      table: 'projects',
      operation: 'UPDATE',
      existingRow: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(missingNewRowUpdate.allowed, false);
    assert.equal(missingNewRowUpdate.code, 'MISSING_ROW_CONTEXT');

    const badRoleSession: RlsSessionContext = {
      userId: 'user-corrupted',
      activeOrgId: 'org-alpha',
      memberOrgRoles: { 'org-alpha': 'superadmin' as unknown as OrganizationRole },
    };
    const badRoleDecision = evaluateRlsRowAccess(badRoleSession, {
      table: 'projects',
      operation: 'SELECT',
      row: { rowId: 'proj-a-1', organizationId: 'org-alpha' },
    });
    assert.equal(badRoleDecision.allowed, false);
    assert.equal(badRoleDecision.code, 'INVALID_ORGANIZATION_ROLE');
  });

  // =========================================================================
  // 23-29: Strict PostgreSQL DDL Generator & Static SQL Security Auditor
  // =========================================================================

  it('ADV-23: canonical generateTenantRlsMigrationSql() covers all 10 tables and passes auditRlsSqlSecurity with 0 findings', () => {
    const sql = generateTenantRlsMigrationSql();
    const report = auditRlsSqlSecurity(sql);

    assert.equal(report.passed, true);
    assert.equal(report.criticalCount, 0);
    assert.equal(report.findings.length, 0);
    assert.equal(report.checkedTables.length, TENANT_PROTECTED_TABLES.length);
    assert.ok(report.statementsAnalyzed >= TENANT_PROTECTED_TABLES.length * 10);

    for (const table of TENANT_PROTECTED_TABLES) {
      assert.equal(isTenantProtectedTable(table), true);
      const coverage = report.tableCoverage[table];
      assert.ok(coverage, `Missing coverage for ${table}`);
      assert.equal(coverage.rlsEnabled, true);
      assert.equal(coverage.rlsForced, true);
      assert.equal(coverage.policyCount, 4);
      assert.deepEqual(coverage.operationsCovered, ['SELECT', 'INSERT', 'UPDATE', 'DELETE']);
      assert.ok(sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`));
      assert.ok(sql.includes(`ALTER TABLE public.${table} FORCE ROW LEVEL SECURITY;`));
    }

    assert.ok(sql.includes("NULLIF(current_setting('app.current_org_id', true), '') IS NOT NULL"));
    assert.ok(sql.includes("OR visibility = 'public_verified'"));
    assert.ok(sql.includes('CREATE POLICY rls_audit_logs_update ON public.audit_logs\n  AS RESTRICTIVE\n  FOR UPDATE\n  USING (false)\n  WITH CHECK (false);'));
    assert.ok(sql.includes('CREATE POLICY rls_billing_credits_delete ON public.billing_credits\n  AS RESTRICTIVE\n  FOR DELETE\n  USING (false);'));
    assert.ok(sql.includes('CREATE POLICY rls_seals_delete ON public.seals\n  AS RESTRICTIVE\n  FOR DELETE\n  USING (false);'));
  });

  it('ADV-24: DDL generator rejects SQL-injection table names, reserved keywords, system tables and unsafe GUC names', () => {
    const maliciousIdentifiers = [
      'projects; DROP TABLE users;--',
      "projects' OR '1'='1",
      'public.projects',
      'Projects',
      'pg_shadow',
      'select',
      'bad-table-name',
      '',
      '123_starts_with_digit',
    ];

    for (const badName of maliciousIdentifiers) {
      assert.equal(isSafePostgresIdentifier(badName), false);
      assert.throws(
        () => generateTenantRlsMigrationSql([badName]),
        (err: unknown) => err instanceof RlsPolicyError && err.code === 'INVALID_SQL_IDENTIFIER',
      );
    }

    assert.throws(
      () => generateTenantRlsMigrationSql([]),
      (err: unknown) => err instanceof RlsPolicyError && err.code === 'EMPTY_TABLE_LIST',
    );

    assert.throws(
      () => generateTenantRlsMigrationSql(['projects'], { schemaName: 'public; DROP SCHEMA public;--' }),
      (err: unknown) => err instanceof RlsPolicyError && err.code === 'INVALID_SQL_IDENTIFIER',
    );

    assert.throws(
      () => generateTenantRlsMigrationSql(['projects'], { settingName: "app.org' OR true--" }),
      (err: unknown) => err instanceof RlsPolicyError && err.code === 'INVALID_GUC_SETTING_NAME',
    );

    assert.throws(
      () => generateTenantRlsMigrationSql(['custom_table'], { allowCustomTables: false }),
      (err: unknown) => err instanceof RlsPolicyError && err.code === 'UNKNOWN_PROTECTED_TABLE',
    );
  });

  it('ADV-25: static auditor flags MISSING_RLS_OR_FORCE when FORCE or ENABLE is absent, commented out, or later revoked', () => {
    const missingForceSql = `
      ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
      -- ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;
      /* ALTER TABLE public.observations ENABLE ROW LEVEL SECURITY; */
      ALTER TABLE public.observations FORCE ROW LEVEL SECURITY;
    `;
    const report1 = auditRlsSqlSecurity(missingForceSql, ['projects', 'observations']);
    assert.equal(report1.passed, false);
    const missingFindings = report1.findings.filter((f) => f.code === 'MISSING_RLS_OR_FORCE');
    assert.equal(missingFindings.length, 2);

    const revokedLaterSql = `
      ${generateTenantRlsMigrationSql(['projects'])}
      ALTER TABLE public.projects NO FORCE ROW LEVEL SECURITY;
    `;
    const report2 = auditRlsSqlSecurity(revokedLaterSql, ['projects']);
    assert.equal(report2.passed, false);
    assert.equal(report2.findings.some((f) => f.code === 'MISSING_RLS_OR_FORCE' && f.tableName === 'projects'), true);
    assert.equal(report2.tableCoverage['projects']?.rlsForced, false);
  });

  it('ADV-26: static auditor flags PERMISSIVE_TRUE_POLICY on USING (true), WITH CHECK (true), 1=1 and OR true bypasses', () => {
    const unsafeSql = `
      ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

      CREATE POLICY open_select ON public.projects FOR SELECT USING (/* hidden */ true);
      CREATE POLICY open_insert ON public.projects FOR INSERT WITH CHECK ((TRUE));
      CREATE POLICY open_update ON public.projects FOR UPDATE
        USING (organization_id = current_setting('app.current_org_id', true) OR 1 = 1)
        WITH CHECK (NOT FALSE);
    `;

    const report = auditRlsSqlSecurity(unsafeSql, ['projects']);
    assert.equal(report.passed, false);
    const permissiveFindings = report.findings.filter((f) => f.code === 'PERMISSIVE_TRUE_POLICY');
    assert.equal(permissiveFindings.length, 4);
  });

  it('ADV-27: static auditor flags MISSING_WITH_CHECK on INSERT, UPDATE and FOR ALL policies lacking WITH CHECK', () => {
    const missingWithCheckSql = `
      ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

      CREATE POLICY p_ins ON public.projects FOR INSERT;
      CREATE POLICY p_upd ON public.projects FOR UPDATE
        USING (organization_id = current_setting('app.current_org_id', true));
      CREATE POLICY p_all ON public.projects
        USING (organization_id = current_setting('app.current_org_id', true));
    `;

    const report = auditRlsSqlSecurity(missingWithCheckSql, ['projects']);
    assert.equal(report.passed, false);
    const withCheckFindings = report.findings.filter((f) => f.code === 'MISSING_WITH_CHECK');
    assert.equal(withCheckFindings.length, 3);
  });

  it('ADV-28: static auditor flags UNSAFE_SECURITY_DEFINER without safe SET search_path while allowing properly pinned routines', () => {
    const mixedFunctionsSql = `
      ${generateTenantRlsMigrationSql(['projects'])}

      CREATE OR REPLACE FUNCTION public.unsafe_no_path()
      RETURNS void
      LANGUAGE plpgsql
      SECURITY DEFINER
      AS $$
      BEGIN
        PERFORM 1;
      END;
      $$;

      CREATE FUNCTION public.unsafe_from_current()
      RETURNS int
      LANGUAGE sql
      SECURITY DEFINER
      SET search_path FROM CURRENT
      AS $$ SELECT 1; $$;

      CREATE FUNCTION public.unsafe_pg_temp_first()
      RETURNS int
      LANGUAGE sql
      SECURITY DEFINER
      SET search_path = pg_temp, public
      AS $$ SELECT 1; $$;

      CREATE FUNCTION public.safe_pinned_empty()
      RETURNS int
      LANGUAGE sql
      SECURITY DEFINER
      SET search_path = ''
      AS $$ SELECT 1; $$;

      CREATE FUNCTION public.safe_pinned_catalog()
      RETURNS int
      LANGUAGE sql
      SECURITY DEFINER
      SET search_path = pg_catalog, public
      AS $$ SELECT 1; $$;

      CREATE FUNCTION public.safe_invoker()
      RETURNS int
      LANGUAGE sql
      SECURITY INVOKER
      AS $$ SELECT 1; $$;
    `;

    const report = auditRlsSqlSecurity(mixedFunctionsSql, ['projects']);
    assert.equal(report.passed, false);
    const definerFindings = report.findings.filter((f) => f.code === 'UNSAFE_SECURITY_DEFINER');
    assert.equal(definerFindings.length, 3);
    assert.deepEqual(
      definerFindings.map((f) => f.policyName),
      ['public.unsafe_no_path', 'public.unsafe_from_current', 'public.unsafe_pg_temp_first'],
    );
  });

  it('ADV-29: static auditor flags BYPASSRLS_GRANTED on CREATE/ALTER ROLE while allowing NOBYPASSRLS and quoted literals', () => {
    const roleSql = `
      ${generateTenantRlsMigrationSql(['projects'])}

      CREATE ROLE ecbyts_app_safe WITH LOGIN NOBYPASSRLS;
      ALTER ROLE ecbyts_app_safe NOBYPASSRLS;
      CREATE ROLE ecbyts_app_danger WITH LOGIN BYPASSRLS;
      ALTER USER ecbyts_api_worker WITH BYPASSRLS;

      CREATE FUNCTION public.safe_doc_string()
      RETURNS text
      LANGUAGE sql
      SECURITY INVOKER
      AS $$ SELECT 'ALTER ROLE fake BYPASSRLS; USING (true)'; $$;
    `;

    const report = auditRlsSqlSecurity(roleSql, ['projects']);
    assert.equal(report.passed, false);
    const bypassFindings = report.findings.filter((f) => f.code === 'BYPASSRLS_GRANTED');
    assert.equal(bypassFindings.length, 2);
    assert.deepEqual(
      bypassFindings.map((f) => f.policyName),
      ['ecbyts_app_danger', 'ecbyts_api_worker'],
    );
  });

  // =========================================================================
  // 30: Legitimate multi-org isolation & catalog invariant verification
  // =========================================================================

  it('ADV-30: preserves legitimate own-org operations and multi-org context switching without cross-tenant bleed', () => {
    assert.equal(TENANT_PROTECTED_TABLES.length, 10);
    assert.equal(Object.keys(TENANT_RLS_POLICY_CATALOG).length, 10);
    assert.equal(ORGANIZATION_ROLES.every((r) => isValidOrganizationRole(r)), true);
    assert.equal(getTenantTablePolicy('audit_logs')?.immutableAppendOnly, true);
    assert.equal(getTenantTablePolicy('billing_credits')?.immutableAppendOnly, true);
    assert.equal(getTenantTablePolicy('seals')?.allowPublicVerifiedSelect, true);
    assert.equal(getTenantTablePolicy('seals')?.allowDelete, false);

    // Multi-org user acting strictly in Org A cannot read Org B until switching activeOrgId
    const multiOrgInA = makeOrgSession('user-multi', 'org-alpha', 'admin', {
      'org-beta': 'viewer',
    });
    const readBWhileInA = evaluateRlsRowAccess(multiOrgInA, {
      table: 'licenses',
      operation: 'SELECT',
      row: { rowId: 'lic-b-1', organizationId: 'org-beta' },
    });
    assert.equal(readBWhileInA.allowed, false);
    assert.equal(readBWhileInA.code, 'CROSS_TENANT_SELECT_DENIED');

    // After switching activeOrgId to Org B (where role is viewer), SELECT succeeds but INSERT is denied
    const multiOrgInB = makeOrgSession('user-multi', 'org-beta', 'viewer', {
      'org-alpha': 'admin',
    });
    const readBWhileInB = evaluateRlsRowAccess(multiOrgInB, {
      table: 'licenses',
      operation: 'SELECT',
      row: { rowId: 'lic-b-1', organizationId: 'org-beta' },
    });
    assert.equal(readBWhileInB.allowed, true);
    assert.equal(readBWhileInB.effectiveRole, 'viewer');

    const writeBAsViewer = evaluateRlsRowAccess(multiOrgInB, {
      table: 'licenses',
      operation: 'INSERT',
      newRow: { rowId: 'lic-b-2', organizationId: 'org-beta' },
    });
    assert.equal(writeBAsViewer.allowed, false);
    assert.equal(writeBAsViewer.code, 'INSUFFICIENT_ROLE_FOR_WRITE');

    // Org B owner full CRUD on own projects succeeds
    const bUpdateOwn = evaluateRlsRowAccess(orgBOwner, {
      table: 'projects',
      operation: 'UPDATE',
      existingRow: { rowId: 'proj-b-1', organizationId: 'org-beta' },
      newRow: { rowId: 'proj-b-1', organizationId: 'org-beta' },
    });
    assert.equal(bUpdateOwn.allowed, true);
    assert.equal(bUpdateOwn.code, 'ALLOWED_TENANT_POLICY');
  });
});
