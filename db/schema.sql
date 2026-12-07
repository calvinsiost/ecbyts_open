-- AGPL-3.0-only — Clean-room PostgreSQL schema with FORCE ROW LEVEL SECURITY for ecbyts-zero (PGlite / PostgreSQL 16).

CREATE TABLE IF NOT EXISTS organizations (
  organization_id TEXT PRIMARY KEY CHECK (length(btrim(organization_id)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (length(btrim(slug)) > 0),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) > 0),
  tax_document TEXT,
  country_code TEXT NOT NULL DEFAULT 'BR' CHECK (char_length(country_code) = 2),
  active_plan TEXT NOT NULL DEFAULT 'starter' CHECK (
    active_plan IN ('starter', 'professional', 'enterprise')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO organizations (organization_id, slug, display_name)
VALUES ('org-local-default', 'local-default', 'Organização Local Padrão')
ON CONFLICT (organization_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS organization_members (
  member_id TEXT PRIMARY KEY CHECK (length(btrim(member_id)) > 0),
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
  member_email TEXT NOT NULL CHECK (position('@' in member_email) > 1),
  full_name TEXT NOT NULL CHECK (length(btrim(full_name)) > 0),
  profile_role TEXT NOT NULL CHECK (
    profile_role IN ('owner', 'admin', 'technical_lead', 'analyst', 'viewer')
  ),
  preferred_locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (length(btrim(preferred_locale)) >= 2),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (organization_id, member_email)
);

CREATE INDEX IF NOT EXISTS idx_organization_members_email
  ON organization_members (lower(member_email));

CREATE TABLE IF NOT EXISTS twin_projects (
  project_id TEXT PRIMARY KEY CHECK (length(btrim(project_id)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  owner_email TEXT CHECK (owner_email IS NULL OR position('@' in owner_email) > 1),
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  vertical TEXT NOT NULL CHECK (
    vertical IN (
      'contaminated_sites',
      'geotech_dams',
      'agro_carbon_mrv',
      'mining_aggregates',
      'occupational_ohs',
      'atmospheric_emissions'
    )
  ),
  crs_epsg INTEGER NOT NULL CHECK (crs_epsg > 0),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE twin_projects DROP CONSTRAINT IF EXISTS twin_projects_organization_id_fkey;
UPDATE twin_projects SET organization_id = 'org-local-default' WHERE organization_id IS NULL;
ALTER TABLE twin_projects ALTER COLUMN organization_id SET DEFAULT 'org-local-default';
ALTER TABLE twin_projects ALTER COLUMN organization_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_twin_projects_vertical_updated
  ON twin_projects (vertical, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_twin_projects_owner_email
  ON twin_projects (lower(owner_email));

CREATE INDEX IF NOT EXISTS idx_twin_projects_org_updated
  ON twin_projects (organization_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS project_revisions (
  revision_id TEXT PRIMARY KEY CHECK (length(btrim(revision_id)) > 0),
  project_id TEXT NOT NULL REFERENCES twin_projects(project_id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  actor_email TEXT CHECK (actor_email IS NULL OR position('@' in actor_email) > 1),
  snapshot_sha256 TEXT NOT NULL CHECK (snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_project_revisions_org_project_created
  ON project_revisions (organization_id, project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS self_declaration_seals (
  seal_id TEXT PRIMARY KEY CHECK (length(btrim(seal_id)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  partition_id TEXT NOT NULL CHECK (length(btrim(partition_id)) > 0),
  project_title TEXT NOT NULL CHECK (length(btrim(project_title)) > 0),
  claim_standard TEXT NOT NULL CHECK (claim_standard = 'ISO-14021-Self-Declared'),
  declarant_name TEXT NOT NULL CHECK (length(btrim(declarant_name)) > 0),
  technical_registry_code TEXT NOT NULL CHECK (length(btrim(technical_registry_code)) > 0),
  payload_sha256 TEXT NOT NULL UNIQUE CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  verification_path TEXT NOT NULL CHECK (length(btrim(verification_path)) > 0),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS organization_id TEXT NOT NULL DEFAULT 'org-local-default';
ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS technical_document_ref TEXT NOT NULL DEFAULT '';
ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS declaration_sha256 TEXT;
ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS revocation_reason TEXT;
ALTER TABLE self_declaration_seals
  ADD COLUMN IF NOT EXISTS superseded_by_seal_id TEXT;

CREATE INDEX IF NOT EXISTS idx_self_declaration_seals_partition
  ON self_declaration_seals (partition_id);

CREATE INDEX IF NOT EXISTS idx_self_declaration_seals_org_issued
  ON self_declaration_seals (organization_id, issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_self_declaration_seals_decl_sha256
  ON self_declaration_seals (declaration_sha256);

CREATE UNIQUE INDEX IF NOT EXISTS idx_self_declaration_seals_decl_sha256_uniq
  ON self_declaration_seals (declaration_sha256)
  WHERE declaration_sha256 IS NOT NULL;

CREATE TABLE IF NOT EXISTS credit_ledger_entries (
  entry_id TEXT PRIMARY KEY CHECK (length(btrim(entry_id)) > 0),
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id) ON DELETE RESTRICT,
  entry_kind TEXT NOT NULL CHECK (
    entry_kind IN ('topup', 'consumption', 'adjustment', 'refund')
  ),
  delta_credits INTEGER NOT NULL CHECK (delta_credits <> 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  operation_code TEXT NOT NULL CHECK (length(btrim(operation_code)) > 0),
  reference_id TEXT,
  actor_email TEXT CHECK (actor_email IS NULL OR position('@' in actor_email) > 1),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_org_recorded
  ON credit_ledger_entries (organization_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS course_progress (
  progress_id TEXT PRIMARY KEY CHECK (length(btrim(progress_id)) > 0),
  learner_email TEXT NOT NULL CHECK (position('@' in learner_email) > 1),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' REFERENCES organizations(organization_id) ON DELETE CASCADE,
  track_kind TEXT NOT NULL CHECK (track_kind IN ('course', 'guided_tour')),
  track_code TEXT NOT NULL CHECK (length(btrim(track_code)) > 0),
  completed_steps INTEGER NOT NULL DEFAULT 0 CHECK (completed_steps >= 0),
  total_steps INTEGER NOT NULL CHECK (total_steps > 0 AND completed_steps <= total_steps),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (learner_email, track_kind, track_code)
);

UPDATE course_progress SET organization_id = 'org-local-default' WHERE organization_id IS NULL;
ALTER TABLE course_progress ALTER COLUMN organization_id SET DEFAULT 'org-local-default';
ALTER TABLE course_progress ALTER COLUMN organization_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_course_progress_learner_email
  ON course_progress (lower(learner_email));

CREATE INDEX IF NOT EXISTS idx_course_progress_org
  ON course_progress (organization_id);

CREATE TABLE IF NOT EXISTS consulting_intakes (
  intake_id TEXT PRIMARY KEY CHECK (length(btrim(intake_id)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  requester_name TEXT NOT NULL CHECK (length(btrim(requester_name)) > 0),
  requester_email TEXT NOT NULL CHECK (position('@' in requester_email) > 1),
  organization_name TEXT NOT NULL CHECK (length(btrim(organization_name)) > 0),
  team_size TEXT NOT NULL CHECK (team_size IN ('1-10', '11-50', '51-250', '250+')),
  scope TEXT NOT NULL CHECK (
    scope IN (
      'corporate_ai_course',
      'digital_twin_rollout',
      'normative_modeling',
      'enterprise_integration'
    )
  ),
  verticals TEXT[] NOT NULL CHECK (
    cardinality(verticals) >= 1
    AND verticals <@ ARRAY[
      'contaminated_sites',
      'geotech_dams',
      'agro_carbon_mrv',
      'mining_aggregates',
      'occupational_ohs',
      'atmospheric_emissions'
    ]::TEXT[]
  ),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE consulting_intakes
  ADD COLUMN IF NOT EXISTS organization_id TEXT NOT NULL DEFAULT 'org-local-default';

CREATE INDEX IF NOT EXISTS idx_consulting_intakes_requester_email
  ON consulting_intakes (lower(requester_email));

CREATE INDEX IF NOT EXISTS idx_consulting_intakes_org_created
  ON consulting_intakes (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS lgpd_audit_log (
  audit_id TEXT PRIMARY KEY CHECK (length(btrim(audit_id)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  subject_email TEXT NOT NULL CHECK (position('@' in subject_email) > 1),
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'consent_granted',
      'consent_revoked',
      'data_exported',
      'erasure_requested',
      'erasure_completed'
    )
  ),
  legal_basis TEXT NOT NULL CHECK (
    legal_basis IN (
      'consent',
      'contract_execution',
      'legitimate_interest',
      'legal_obligation',
      'data_subject_right'
    )
  ),
  details JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE lgpd_audit_log
  ADD COLUMN IF NOT EXISTS organization_id TEXT NOT NULL DEFAULT 'org-local-default';

CREATE INDEX IF NOT EXISTS idx_lgpd_audit_log_subject_email
  ON lgpd_audit_log (lower(subject_email), recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_lgpd_audit_log_org_recorded
  ON lgpd_audit_log (organization_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS api_tokens (
  token_id TEXT PRIMARY KEY CHECK (length(btrim(token_id)) > 0),
  organization_id TEXT NOT NULL REFERENCES organizations(organization_id) ON DELETE CASCADE,
  owner_email TEXT NOT NULL CHECK (position('@' in owner_email) > 1),
  agent_id TEXT NOT NULL CHECK (length(btrim(agent_id)) > 0),
  granted_scopes TEXT[] NOT NULL CHECK (cardinality(granted_scopes) >= 1),
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_api_tokens_org_agent
  ON api_tokens (organization_id, agent_id);

CREATE TABLE IF NOT EXISTS mcp_idempotency_cache (
  cache_key TEXT PRIMARY KEY CHECK (length(btrim(cache_key)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  agent_id TEXT NOT NULL CHECK (length(btrim(agent_id)) > 0),
  status_code INTEGER NOT NULL CHECK (status_code >= 100 AND status_code <= 599),
  body_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mcp_idempotency_cache_org_created
  ON mcp_idempotency_cache (organization_id, created_at DESC);

-- Non-superuser application role subject to PostgreSQL FORCE ROW LEVEL SECURITY.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_app_user') THEN
    CREATE ROLE ecbyts_app_user NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

GRANT ecbyts_app_user TO CURRENT_USER;

GRANT USAGE ON SCHEMA public TO ecbyts_app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ecbyts_app_user;

-- Enable BOTH ENABLE ROW LEVEL SECURITY and FORCE ROW LEVEL SECURITY on every tenant-scoped table.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members FORCE ROW LEVEL SECURITY;

ALTER TABLE twin_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE twin_projects FORCE ROW LEVEL SECURITY;

ALTER TABLE project_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_revisions FORCE ROW LEVEL SECURITY;

ALTER TABLE self_declaration_seals ENABLE ROW LEVEL SECURITY;
ALTER TABLE self_declaration_seals FORCE ROW LEVEL SECURITY;

ALTER TABLE credit_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_ledger_entries FORCE ROW LEVEL SECURITY;

ALTER TABLE course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_progress FORCE ROW LEVEL SECURITY;

ALTER TABLE consulting_intakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE consulting_intakes FORCE ROW LEVEL SECURITY;

ALTER TABLE lgpd_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE lgpd_audit_log FORCE ROW LEVEL SECURITY;

ALTER TABLE api_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_tokens FORCE ROW LEVEL SECURITY;

ALTER TABLE mcp_idempotency_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_idempotency_cache FORCE ROW LEVEL SECURITY;

-- Fail-closed strict tenant isolation policies (unset or empty app.current_org_id yields 0 rows and rejects writes).
DROP POLICY IF EXISTS organizations_tenant_isolation ON organizations;
CREATE POLICY organizations_tenant_isolation
  ON organizations
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS organization_members_tenant_isolation ON organization_members;
CREATE POLICY organization_members_tenant_isolation
  ON organization_members
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS twin_projects_tenant_isolation ON twin_projects;
CREATE POLICY twin_projects_tenant_isolation
  ON twin_projects
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS project_revisions_tenant_isolation ON project_revisions;
CREATE POLICY project_revisions_tenant_isolation
  ON project_revisions
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS self_declaration_seals_tenant_isolation ON self_declaration_seals;
DROP POLICY IF EXISTS self_declaration_seals_public_lookup ON self_declaration_seals;
DROP POLICY IF EXISTS self_declaration_seals_select_unified ON self_declaration_seals;
CREATE POLICY self_declaration_seals_select_unified
  ON self_declaration_seals
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    OR (SELECT current_setting('app.public_seal_lookup', true)) = 'on'
  );

DROP POLICY IF EXISTS self_declaration_seals_insert ON self_declaration_seals;
CREATE POLICY self_declaration_seals_insert
  ON self_declaration_seals
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS self_declaration_seals_update ON self_declaration_seals;
CREATE POLICY self_declaration_seals_update
  ON self_declaration_seals
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS self_declaration_seals_delete ON self_declaration_seals;
CREATE POLICY self_declaration_seals_delete
  ON self_declaration_seals
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS credit_ledger_entries_tenant_isolation ON credit_ledger_entries;
CREATE POLICY credit_ledger_entries_tenant_isolation
  ON credit_ledger_entries
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS course_progress_tenant_isolation ON course_progress;
CREATE POLICY course_progress_tenant_isolation
  ON course_progress
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS consulting_intakes_tenant_isolation ON consulting_intakes;
CREATE POLICY consulting_intakes_tenant_isolation
  ON consulting_intakes
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS lgpd_audit_log_tenant_isolation ON lgpd_audit_log;
CREATE POLICY lgpd_audit_log_tenant_isolation
  ON lgpd_audit_log
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS api_tokens_tenant_isolation ON api_tokens;
CREATE POLICY api_tokens_tenant_isolation
  ON api_tokens
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS mcp_idempotency_cache_tenant_isolation ON mcp_idempotency_cache;
DROP POLICY IF EXISTS mcp_idempotency_cache_key_lookup ON mcp_idempotency_cache;
DROP POLICY IF EXISTS mcp_idempotency_cache_select_unified ON mcp_idempotency_cache;
CREATE POLICY mcp_idempotency_cache_select_unified
  ON mcp_idempotency_cache
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    OR (SELECT current_setting('app.idempotency_lookup', true)) = 'on'
  );

DROP POLICY IF EXISTS mcp_idempotency_cache_insert ON mcp_idempotency_cache;
CREATE POLICY mcp_idempotency_cache_insert
  ON mcp_idempotency_cache
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS mcp_idempotency_cache_update ON mcp_idempotency_cache;
CREATE POLICY mcp_idempotency_cache_update
  ON mcp_idempotency_cache
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''))
  WITH CHECK (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

DROP POLICY IF EXISTS mcp_idempotency_cache_delete ON mcp_idempotency_cache;
CREATE POLICY mcp_idempotency_cache_delete
  ON mcp_idempotency_cache
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (organization_id = NULLIF((SELECT current_setting('app.current_org_id', true)), ''));

-- Isolated Serverless Billing & Webhook Replay Schema (keeps public table count strictly unchanged).
CREATE SCHEMA IF NOT EXISTS ecbyts_billing_serverless;
GRANT USAGE ON SCHEMA ecbyts_billing_serverless TO ecbyts_app_user;

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.billing_orders_state (
  checkout_session_id TEXT PRIMARY KEY CHECK (length(btrim(checkout_session_id)) > 0),
  organization_id TEXT NOT NULL DEFAULT 'org-local-default' CHECK (length(btrim(organization_id)) > 0),
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) >= 8),
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'mercado_pago')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'refunded', 'chargeback_hold', 'failed')),
  order_json JSONB NOT NULL CHECK (jsonb_typeof(order_json) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.webhook_processed_events (
  dedupe_key TEXT PRIMARY KEY CHECK (length(btrim(dedupe_key)) > 0),
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'mercado_pago')),
  event_id TEXT NOT NULL CHECK (length(btrim(event_id)) > 0),
  status_code INTEGER NOT NULL CHECK (status_code >= 100 AND status_code <= 599),
  processing_state TEXT NOT NULL DEFAULT 'processed' CHECK (
    processing_state IN ('processing', 'processed', 'pending_reconciliation')
  ),
  payload_json JSONB NOT NULL CHECK (jsonb_typeof(payload_json) = 'object'),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.billing_side_effect_receipts (
  idempotency_key TEXT PRIMARY KEY CHECK (length(btrim(idempotency_key)) > 0),
  organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
  checkout_session_id TEXT NOT NULL CHECK (length(btrim(checkout_session_id)) > 0),
  invoice_or_payment_key TEXT NOT NULL CHECK (length(btrim(invoice_or_payment_key)) > 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_professional_profiles (
  organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
  email TEXT NOT NULL CHECK (length(btrim(email)) > 0),
  display_name TEXT NOT NULL DEFAULT '',
  role_id TEXT NOT NULL CHECK (role_id IN ('MODELER', 'DATA_MANAGER', 'RT', 'RL', 'AUDITOR')),
  council_scheme TEXT NOT NULL DEFAULT 'NONE' CHECK (council_scheme IN ('CREA', 'CRQ', 'CFT', 'CAU', 'CRBIO', 'NONE')),
  registry_code TEXT NOT NULL DEFAULT '',
  default_art_ref TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (organization_id, email)
);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_project_collaborators (
  invite_token_sha256 TEXT PRIMARY KEY CHECK (invite_token_sha256 ~ '^[0-9a-f]{64}$'),
  organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
  project_id TEXT NOT NULL CHECK (length(btrim(project_id)) > 0),
  project_title TEXT NOT NULL DEFAULT '',
  owner_email TEXT NOT NULL CHECK (length(btrim(owner_email)) > 0),
  invitee_email TEXT NOT NULL CHECK (length(btrim(invitee_email)) > 0),
  role_id TEXT NOT NULL CHECK (length(btrim(role_id)) > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  snapshot_json JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_bls_proj_collab_proj_org
  ON ecbyts_billing_serverless.serverless_project_collaborators (project_id, organization_id);

CREATE INDEX IF NOT EXISTS idx_bls_proj_collab_invitee
  ON ecbyts_billing_serverless.serverless_project_collaborators (lower(invitee_email), project_id);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_project_messages (
  organization_id TEXT NOT NULL CHECK (length(btrim(organization_id)) > 0),
  project_id TEXT NOT NULL CHECK (length(btrim(project_id)) > 0),
  message_id TEXT NOT NULL CHECK (length(btrim(message_id)) > 0),
  author_email TEXT NOT NULL CHECK (length(btrim(author_email)) > 0),
  message_json JSONB NOT NULL CHECK (jsonb_typeof(message_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (organization_id, project_id, message_id)
);

CREATE INDEX IF NOT EXISTS idx_bls_proj_msgs_proj_created
  ON ecbyts_billing_serverless.serverless_project_messages (organization_id, project_id, created_at ASC);

CREATE TABLE IF NOT EXISTS ecbyts_billing_serverless.serverless_telemetry_events (
  event_id TEXT PRIMARY KEY CHECK (length(btrim(event_id)) > 0),
  event_category TEXT NOT NULL CHECK (event_category IN ('client_js_error', 'api_5xx_error', 'paid_funnel_step')),
  surface_or_route TEXT NOT NULL CHECK (length(btrim(surface_or_route)) > 0),
  event_code TEXT NOT NULL CHECK (length(btrim(event_code)) > 0),
  http_status INTEGER NULL CHECK (http_status IS NULL OR (http_status >= 100 AND http_status <= 599)),
  utm_source TEXT NULL,
  build_hash TEXT NOT NULL DEFAULT '',
  sanitized_detail JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(sanitized_detail) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_bls_telemetry_cat_created
  ON ecbyts_billing_serverless.serverless_telemetry_events (event_category, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA ecbyts_billing_serverless TO ecbyts_app_user;

ALTER TABLE ecbyts_billing_serverless.billing_orders_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.billing_orders_state FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.webhook_processed_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.webhook_processed_events FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.billing_side_effect_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.billing_side_effect_receipts FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_professional_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_professional_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_project_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_project_collaborators FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_project_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_project_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_telemetry_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ecbyts_billing_serverless.serverless_telemetry_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bls_orders_access ON ecbyts_billing_serverless.billing_orders_state;
CREATE POLICY bls_orders_access
  ON ecbyts_billing_serverless.billing_orders_state
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (
    (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  )
  WITH CHECK (
    (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  );

DROP POLICY IF EXISTS bls_webhooks_access ON ecbyts_billing_serverless.webhook_processed_events;
CREATE POLICY bls_webhooks_access
  ON ecbyts_billing_serverless.webhook_processed_events
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING ((SELECT current_setting('app.reconciliation_worker', true)) = 'true')
  WITH CHECK ((SELECT current_setting('app.reconciliation_worker', true)) = 'true');

DROP POLICY IF EXISTS bls_side_effects_access ON ecbyts_billing_serverless.billing_side_effect_receipts;
CREATE POLICY bls_side_effects_access
  ON ecbyts_billing_serverless.billing_side_effect_receipts
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (
    (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  )
  WITH CHECK (
    (SELECT current_setting('app.reconciliation_worker', true)) = 'true'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  );

DROP POLICY IF EXISTS bls_prof_profiles_access ON ecbyts_billing_serverless.serverless_professional_profiles;
CREATE POLICY bls_prof_profiles_access
  ON ecbyts_billing_serverless.serverless_professional_profiles
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (
    organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  )
  WITH CHECK (
    organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  );

DROP POLICY IF EXISTS bls_proj_collaborators_access ON ecbyts_billing_serverless.serverless_project_collaborators;
CREATE POLICY bls_proj_collaborators_access
  ON ecbyts_billing_serverless.serverless_project_collaborators
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (
    (SELECT current_setting('app.collab_invite_lookup', true)) = 'on'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  )
  WITH CHECK (
    (SELECT current_setting('app.collab_invite_lookup', true)) = 'on'
    OR organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  );

DROP POLICY IF EXISTS bls_proj_messages_access ON ecbyts_billing_serverless.serverless_project_messages;
CREATE POLICY bls_proj_messages_access
  ON ecbyts_billing_serverless.serverless_project_messages
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (
    organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  )
  WITH CHECK (
    organization_id = COALESCE(
      NULLIF((SELECT current_setting('app.organization_id', true)), ''),
      NULLIF((SELECT current_setting('app.current_org_id', true)), '')
    )
  );

DROP POLICY IF EXISTS bls_telemetry_events_access ON ecbyts_billing_serverless.serverless_telemetry_events;
CREATE POLICY bls_telemetry_events_access
  ON ecbyts_billing_serverless.serverless_telemetry_events
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING ((SELECT current_setting('app.reconciliation_worker', true)) = 'true')
  WITH CHECK ((SELECT current_setting('app.reconciliation_worker', true)) = 'true');
