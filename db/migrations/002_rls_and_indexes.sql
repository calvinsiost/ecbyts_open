-- AGPL-3.0-only — Clean-room Strict RLS, Dual-Mode Supabase PG 16 / PGlite Bridge,
-- Blind-Review Firewall, Append-Only + BEFORE TRUNCATE Triggers, Sole-Owner LGPD Guard,
-- Private Storage Buckets, pg_cron Maintenance, and Strategic B-Tree/GIN Indexes (AT-139 + AT-149 + AT-151).
-- Idempotent: safe to re-execute in staging, CI dry-runs, and managed Supabase PG 16 rollouts.

-- ============================================================================
-- 1. Non-superuser roles (NOBYPASSRLS), default privilege revocation & private RLS bridge
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_app_user') THEN
    CREATE ROLE ecbyts_app_user NOLOGIN NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ecbyts_rt_reviewer') THEN
    CREATE ROLE ecbyts_rt_reviewer NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;

GRANT ecbyts_app_user TO CURRENT_USER;
GRANT ecbyts_rt_reviewer TO CURRENT_USER;

-- Neutralize default PUBLIC and Supabase anon/authenticated table privileges (including TRUNCATE)
-- and revoke default future privileges so new tables/views in schema public never inherit blanket grants.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ecbyts_app_user, ecbyts_rt_reviewer;
-- Global revoke is required in PostgreSQL 16 to neutralize the built-in PUBLIC EXECUTE default on future functions.
ALTER DEFAULT PRIVILEGES REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated';
    EXECUTE 'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM authenticated';
  END IF;
END
$$;

-- Isolated private schema for dual-mode RLS context helpers (zero auth schema dependency).
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO ecbyts_app_user, ecbyts_rt_reviewer;

CREATE OR REPLACE FUNCTION private.ecbyts_current_workspace_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN current_user = 'authenticated' THEN
      NULLIF(
        pg_catalog.btrim(
          (NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'workspace_id')
        ),
        ''
      )
    WHEN current_user IN ('ecbyts_app_user', 'ecbyts_rt_reviewer') THEN
      NULLIF(pg_catalog.btrim(pg_catalog.current_setting('app.current_workspace_id', true)), '')
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION private.ecbyts_actor_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN current_user = 'authenticated' THEN
      COALESCE(
        NULLIF(
          pg_catalog.btrim(
            (NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'actor_role')
          ),
          ''
        ),
        NULLIF(
          pg_catalog.btrim(
            (NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'role')
          ),
          ''
        ),
        NULLIF(
          pg_catalog.btrim(
            (NULLIF(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'profile_role')
          ),
          ''
        )
      )
    WHEN current_user = 'ecbyts_rt_reviewer' THEN
      'rt_reviewer'
    WHEN current_user = 'ecbyts_app_user' THEN
      NULLIF(pg_catalog.btrim(pg_catalog.current_setting('app.actor_role', true)), '')
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION private.ecbyts_current_workspace_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.ecbyts_actor_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.ecbyts_current_workspace_id() TO ecbyts_app_user, ecbyts_rt_reviewer;
GRANT EXECUTE ON FUNCTION private.ecbyts_actor_role() TO ecbyts_app_user, ecbyts_rt_reviewer;

GRANT USAGE ON SCHEMA public TO ecbyts_app_user;
GRANT USAGE ON SCHEMA public TO ecbyts_rt_reviewer;

-- Application role receives scoped DML WITHOUT TRUNCATE and WITHOUT UPDATE/DELETE on append-only ledgers.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.workspaces,
  public.workspace_memberships,
  public.twin_keys,
  public.twin_commits,
  public.twin_short_links,
  public.attestation_seals,
  public.licenses_entitlements,
  public.billing_orders,
  public.prize_bounties,
  public.prize_submissions_sealed,
  public.verified_ngos,
  public.prize_payout_ledger,
  public.gdpr_erasure_requests,
  public.rt_credentials,
  public.client_api_keys,
  public.nfse_dispatch_queue,
  public.field_collect_sessions,
  public.course_declarations
TO ecbyts_app_user;

-- audit_hash_chain and consent_ledger are strictly append-only (SELECT + INSERT only for app role).
GRANT SELECT, INSERT ON public.audit_hash_chain, public.consent_ledger TO ecbyts_app_user;

-- Blind RT reviewer can read bounties and sanitized submission columns only;
-- sealed identity columns AND originator_key_id are strictly revoked.
GRANT SELECT ON public.prize_bounties TO ecbyts_rt_reviewer;
GRANT SELECT (
  submission_id,
  workspace_id,
  bounty_id,
  blind_alias,
  deliverable_title,
  sanitized_payload_json,
  sanitized_artifact_sha256,
  l1_invariants_passed,
  rt_verdict,
  rt_verified_ecbt_cents,
  identity_revealed,
  submitted_at
) ON public.prize_submissions_sealed TO ecbyts_rt_reviewer;

REVOKE SELECT (
  sealed_author_id,
  sealed_author_ciphertext,
  sealed_connect_account_id,
  originator_key_id
) ON public.prize_submissions_sealed FROM ecbyts_rt_reviewer;

-- Sanitized blind review projection excluding all sealed identity attributes & originator_key_id
-- (security_invoker = true ensures caller RLS policies and column grants are always enforced).
CREATE OR REPLACE VIEW public.prize_submissions_rt_blind_view
WITH (security_invoker = true) AS
SELECT
  submission_id,
  workspace_id,
  bounty_id,
  blind_alias,
  deliverable_title,
  sanitized_payload_json,
  sanitized_artifact_sha256,
  l1_invariants_passed,
  rt_verdict,
  rt_verified_ecbt_cents,
  identity_revealed,
  submitted_at
FROM public.prize_submissions_sealed;

-- Explicitly strip all privileges on the newly created/replaced blind view BEFORE scoping SELECT grants
-- so Managed Supabase default privileges can never leak view access to PUBLIC or anon.
REVOKE ALL ON public.prize_submissions_rt_blind_view FROM PUBLIC;
REVOKE ALL ON public.prize_submissions_rt_blind_view FROM ecbyts_app_user, ecbyts_rt_reviewer;
GRANT SELECT ON public.prize_submissions_rt_blind_view TO ecbyts_app_user, ecbyts_rt_reviewer;

-- Strictly read-only privileges for Supabase managed `authenticated` role (when present) and zero access for `anon`:
-- ALL writes (INSERT/UPDATE/DELETE) MUST execute server-side via `ecbyts_app_user` / `service_role`.
-- NO INSERT/UPDATE/DELETE/TRUNCATE on ANY of the 20 tables for `authenticated`,
-- NO SELECT on sealed identity columns or originator_key_id.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON public.prize_submissions_rt_blind_view FROM anon';
    EXECUTE 'REVOKE ALL ON SCHEMA private FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON public.prize_submissions_rt_blind_view FROM authenticated';
    EXECUTE 'GRANT USAGE ON SCHEMA public TO authenticated';
    EXECUTE 'GRANT USAGE ON SCHEMA private TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION private.ecbyts_current_workspace_id() TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION private.ecbyts_actor_role() TO authenticated';

    EXECUTE 'GRANT SELECT ON
      public.workspaces,
      public.workspace_memberships,
      public.twin_keys,
      public.twin_commits,
      public.twin_short_links,
      public.attestation_seals,
      public.licenses_entitlements,
      public.billing_orders,
      public.prize_bounties,
      public.verified_ngos,
      public.prize_payout_ledger,
      public.audit_hash_chain,
      public.gdpr_erasure_requests,
      public.rt_credentials,
      public.consent_ledger,
      public.client_api_keys,
      public.nfse_dispatch_queue,
      public.field_collect_sessions,
      public.course_declarations
    TO authenticated';

    EXECUTE 'GRANT SELECT (
      submission_id,
      workspace_id,
      bounty_id,
      blind_alias,
      deliverable_title,
      sanitized_payload_json,
      sanitized_artifact_sha256,
      l1_invariants_passed,
      rt_verdict,
      rt_verified_ecbt_cents,
      identity_revealed,
      submitted_at
    ) ON public.prize_submissions_sealed TO authenticated';
    EXECUTE 'REVOKE SELECT (
      sealed_author_id,
      sealed_author_ciphertext,
      sealed_connect_account_id,
      originator_key_id
    ) ON public.prize_submissions_sealed FROM authenticated';
    EXECUTE 'GRANT SELECT ON public.prize_submissions_rt_blind_view TO authenticated';
  END IF;
END
$$;

-- ============================================================================
-- 2. Enable and FORCE Row-Level Security on ALL 20 Core Production Tables
-- ============================================================================

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces FORCE ROW LEVEL SECURITY;

ALTER TABLE public.workspace_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_memberships FORCE ROW LEVEL SECURITY;

ALTER TABLE public.twin_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.twin_keys FORCE ROW LEVEL SECURITY;

ALTER TABLE public.twin_commits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.twin_commits FORCE ROW LEVEL SECURITY;

ALTER TABLE public.twin_short_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.twin_short_links FORCE ROW LEVEL SECURITY;

ALTER TABLE public.attestation_seals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attestation_seals FORCE ROW LEVEL SECURITY;

ALTER TABLE public.licenses_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses_entitlements FORCE ROW LEVEL SECURITY;

ALTER TABLE public.billing_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_orders FORCE ROW LEVEL SECURITY;

ALTER TABLE public.prize_bounties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_bounties FORCE ROW LEVEL SECURITY;

ALTER TABLE public.prize_submissions_sealed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_submissions_sealed FORCE ROW LEVEL SECURITY;

ALTER TABLE public.verified_ngos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_ngos FORCE ROW LEVEL SECURITY;

ALTER TABLE public.prize_payout_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prize_payout_ledger FORCE ROW LEVEL SECURITY;

ALTER TABLE public.audit_hash_chain ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_hash_chain FORCE ROW LEVEL SECURITY;

ALTER TABLE public.gdpr_erasure_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gdpr_erasure_requests FORCE ROW LEVEL SECURITY;

ALTER TABLE public.rt_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rt_credentials FORCE ROW LEVEL SECURITY;

ALTER TABLE public.consent_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_ledger FORCE ROW LEVEL SECURITY;

ALTER TABLE public.client_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_api_keys FORCE ROW LEVEL SECURITY;

ALTER TABLE public.nfse_dispatch_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nfse_dispatch_queue FORCE ROW LEVEL SECURITY;

ALTER TABLE public.field_collect_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_collect_sessions FORCE ROW LEVEL SECURITY;

ALTER TABLE public.course_declarations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_declarations FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. Strict Fail-Closed Tenant Isolation & Blind Review RLS Policies (InitPlan Hoisted)
-- ============================================================================

DROP POLICY IF EXISTS workspaces_tenant_isolation ON public.workspaces;
CREATE POLICY workspaces_tenant_isolation
  ON public.workspaces
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS workspace_memberships_tenant_isolation ON public.workspace_memberships;
CREATE POLICY workspace_memberships_tenant_isolation
  ON public.workspace_memberships
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS twin_keys_tenant_isolation ON public.twin_keys;
CREATE POLICY twin_keys_tenant_isolation
  ON public.twin_keys
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS twin_commits_tenant_isolation ON public.twin_commits;
CREATE POLICY twin_commits_tenant_isolation
  ON public.twin_commits
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS twin_short_links_tenant_isolation ON public.twin_short_links;
DROP POLICY IF EXISTS twin_short_links_public_lookup ON public.twin_short_links;
DROP POLICY IF EXISTS twin_short_links_select_unified ON public.twin_short_links;
CREATE POLICY twin_short_links_select_unified
  ON public.twin_short_links
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    OR (
      visibility IN ('public_demo', 'public_verified')
      AND (SELECT pg_catalog.current_setting('app.public_short_link_lookup', true)) = 'on'
      AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
    )
  );

DROP POLICY IF EXISTS twin_short_links_insert ON public.twin_short_links;
CREATE POLICY twin_short_links_insert
  ON public.twin_short_links
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS twin_short_links_update ON public.twin_short_links;
CREATE POLICY twin_short_links_update
  ON public.twin_short_links
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS twin_short_links_delete ON public.twin_short_links;
CREATE POLICY twin_short_links_delete
  ON public.twin_short_links
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS attestation_seals_tenant_isolation ON public.attestation_seals;
DROP POLICY IF EXISTS attestation_seals_public_lookup ON public.attestation_seals;
DROP POLICY IF EXISTS attestation_seals_select_unified ON public.attestation_seals;
CREATE POLICY attestation_seals_select_unified
  ON public.attestation_seals
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    OR (
      visibility = 'public_verified'
      AND (SELECT pg_catalog.current_setting('app.public_seal_lookup', true)) = 'on'
    )
  );

DROP POLICY IF EXISTS attestation_seals_insert ON public.attestation_seals;
CREATE POLICY attestation_seals_insert
  ON public.attestation_seals
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS attestation_seals_update ON public.attestation_seals;
CREATE POLICY attestation_seals_update
  ON public.attestation_seals
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS attestation_seals_delete ON public.attestation_seals;
CREATE POLICY attestation_seals_delete
  ON public.attestation_seals
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS licenses_entitlements_tenant_isolation ON public.licenses_entitlements;
CREATE POLICY licenses_entitlements_tenant_isolation
  ON public.licenses_entitlements
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS billing_orders_tenant_isolation ON public.billing_orders;
CREATE POLICY billing_orders_tenant_isolation
  ON public.billing_orders
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS prize_bounties_tenant_isolation ON public.prize_bounties;
CREATE POLICY prize_bounties_tenant_isolation
  ON public.prize_bounties
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS prize_bounties_rt_read ON public.prize_bounties;
CREATE POLICY prize_bounties_rt_read
  ON public.prize_bounties
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_rt_reviewer
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

-- Sealed Blind Submission Firewall (single unified SELECT policy per role -> 0 multiple_permissive_policies):
DROP POLICY IF EXISTS prize_submissions_sealed_tenant_non_rt ON public.prize_submissions_sealed;
DROP POLICY IF EXISTS prize_submissions_sealed_rt_blind_guard ON public.prize_submissions_sealed;
DROP POLICY IF EXISTS prize_submissions_sealed_rt_sanitized_projection ON public.prize_submissions_sealed;

DROP POLICY IF EXISTS prize_submissions_sealed_app_select ON public.prize_submissions_sealed;
CREATE POLICY prize_submissions_sealed_app_select
  ON public.prize_submissions_sealed
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND (
      COALESCE((SELECT private.ecbyts_actor_role()), '') <> 'rt_reviewer'
      OR (
        (SELECT private.ecbyts_actor_role()) = 'rt_reviewer'
        AND identity_revealed = TRUE
        AND EXISTS (
          SELECT 1
          FROM public.prize_bounties b
          WHERE b.bounty_id = prize_submissions_sealed.bounty_id
            AND b.workspace_id = prize_submissions_sealed.workspace_id
            AND b.review_locked = TRUE
        )
      )
    )
  );

DROP POLICY IF EXISTS prize_submissions_sealed_app_insert ON public.prize_submissions_sealed;
CREATE POLICY prize_submissions_sealed_app_insert
  ON public.prize_submissions_sealed
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND COALESCE((SELECT private.ecbyts_actor_role()), '') <> 'rt_reviewer'
  );

DROP POLICY IF EXISTS prize_submissions_sealed_app_update ON public.prize_submissions_sealed;
CREATE POLICY prize_submissions_sealed_app_update
  ON public.prize_submissions_sealed
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND COALESCE((SELECT private.ecbyts_actor_role()), '') <> 'rt_reviewer'
  )
  WITH CHECK (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND COALESCE((SELECT private.ecbyts_actor_role()), '') <> 'rt_reviewer'
  );

DROP POLICY IF EXISTS prize_submissions_sealed_app_delete ON public.prize_submissions_sealed;
CREATE POLICY prize_submissions_sealed_app_delete
  ON public.prize_submissions_sealed
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND COALESCE((SELECT private.ecbyts_actor_role()), '') <> 'rt_reviewer'
  );

DROP POLICY IF EXISTS prize_submissions_sealed_rt_select ON public.prize_submissions_sealed;
CREATE POLICY prize_submissions_sealed_rt_select
  ON public.prize_submissions_sealed
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_rt_reviewer
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    AND (
      (SELECT pg_catalog.current_setting('app.blind_review_projection', true)) = 'sanitized_only'
      OR (
        (SELECT private.ecbyts_actor_role()) = 'rt_reviewer'
        AND identity_revealed = TRUE
        AND EXISTS (
          SELECT 1
          FROM public.prize_bounties b
          WHERE b.bounty_id = prize_submissions_sealed.bounty_id
            AND b.workspace_id = prize_submissions_sealed.workspace_id
            AND b.review_locked = TRUE
        )
      )
    )
  );

DROP POLICY IF EXISTS verified_ngos_verified_catalog_read ON public.verified_ngos;
CREATE POLICY verified_ngos_verified_catalog_read
  ON public.verified_ngos
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    verification_status = 'verified'
    OR (SELECT private.ecbyts_actor_role()) = 'platform_admin'
  );

DROP POLICY IF EXISTS verified_ngos_platform_admin_write ON public.verified_ngos;
DROP POLICY IF EXISTS verified_ngos_admin_insert ON public.verified_ngos;
CREATE POLICY verified_ngos_admin_insert
  ON public.verified_ngos
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK ((SELECT private.ecbyts_actor_role()) = 'platform_admin');

DROP POLICY IF EXISTS verified_ngos_admin_update ON public.verified_ngos;
CREATE POLICY verified_ngos_admin_update
  ON public.verified_ngos
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING ((SELECT private.ecbyts_actor_role()) = 'platform_admin')
  WITH CHECK ((SELECT private.ecbyts_actor_role()) = 'platform_admin');

DROP POLICY IF EXISTS verified_ngos_admin_delete ON public.verified_ngos;
CREATE POLICY verified_ngos_admin_delete
  ON public.verified_ngos
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING ((SELECT private.ecbyts_actor_role()) = 'platform_admin');

DROP POLICY IF EXISTS prize_payout_ledger_tenant_isolation ON public.prize_payout_ledger;
CREATE POLICY prize_payout_ledger_tenant_isolation
  ON public.prize_payout_ledger
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

-- Append-only RLS policies for audit_hash_chain (SELECT and INSERT only).
DROP POLICY IF EXISTS audit_hash_chain_tenant_select ON public.audit_hash_chain;
CREATE POLICY audit_hash_chain_tenant_select
  ON public.audit_hash_chain
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS audit_hash_chain_tenant_insert ON public.audit_hash_chain;
CREATE POLICY audit_hash_chain_tenant_insert
  ON public.audit_hash_chain
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS gdpr_erasure_requests_tenant_isolation ON public.gdpr_erasure_requests;
CREATE POLICY gdpr_erasure_requests_tenant_isolation
  ON public.gdpr_erasure_requests
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS rt_credentials_tenant_isolation ON public.rt_credentials;
CREATE POLICY rt_credentials_tenant_isolation
  ON public.rt_credentials
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

-- Append-only RLS policies for consent_ledger (SELECT and INSERT only).
DROP POLICY IF EXISTS consent_ledger_tenant_select ON public.consent_ledger;
CREATE POLICY consent_ledger_tenant_select
  ON public.consent_ledger
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS consent_ledger_tenant_insert ON public.consent_ledger;
CREATE POLICY consent_ledger_tenant_insert
  ON public.consent_ledger
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS client_api_keys_tenant_isolation ON public.client_api_keys;
CREATE POLICY client_api_keys_tenant_isolation
  ON public.client_api_keys
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS nfse_dispatch_queue_tenant_isolation ON public.nfse_dispatch_queue;
CREATE POLICY nfse_dispatch_queue_tenant_isolation
  ON public.nfse_dispatch_queue
  AS PERMISSIVE
  FOR ALL
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS field_collect_sessions_tenant_isolation ON public.field_collect_sessions;
DROP POLICY IF EXISTS field_collect_sessions_anonymous_token_intake ON public.field_collect_sessions;
DROP POLICY IF EXISTS field_collect_sessions_select_unified ON public.field_collect_sessions;
CREATE POLICY field_collect_sessions_select_unified
  ON public.field_collect_sessions
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    OR (
      link_token_hash_sha256 = (SELECT NULLIF(pg_catalog.current_setting('app.field_collect_token_hash', true), ''))
      AND expires_at > CURRENT_TIMESTAMP
    )
  );

DROP POLICY IF EXISTS field_collect_sessions_insert ON public.field_collect_sessions;
CREATE POLICY field_collect_sessions_insert
  ON public.field_collect_sessions
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS field_collect_sessions_update ON public.field_collect_sessions;
CREATE POLICY field_collect_sessions_update
  ON public.field_collect_sessions
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS field_collect_sessions_delete ON public.field_collect_sessions;
CREATE POLICY field_collect_sessions_delete
  ON public.field_collect_sessions
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS course_declarations_tenant_isolation ON public.course_declarations;
DROP POLICY IF EXISTS course_declarations_public_verify ON public.course_declarations;
DROP POLICY IF EXISTS course_declarations_select_unified ON public.course_declarations;
CREATE POLICY course_declarations_select_unified
  ON public.course_declarations
  AS PERMISSIVE
  FOR SELECT
  TO ecbyts_app_user
  USING (
    workspace_id = (SELECT private.ecbyts_current_workspace_id())
    OR (
      visibility = 'public_verified'
      AND revoked_at IS NULL
      AND (SELECT pg_catalog.current_setting('app.public_course_verify', true)) = 'on'
    )
  );

DROP POLICY IF EXISTS course_declarations_insert ON public.course_declarations;
CREATE POLICY course_declarations_insert
  ON public.course_declarations
  AS PERMISSIVE
  FOR INSERT
  TO ecbyts_app_user
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS course_declarations_update ON public.course_declarations;
CREATE POLICY course_declarations_update
  ON public.course_declarations
  AS PERMISSIVE
  FOR UPDATE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
  WITH CHECK (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

DROP POLICY IF EXISTS course_declarations_delete ON public.course_declarations;
CREATE POLICY course_declarations_delete
  ON public.course_declarations
  AS PERMISSIVE
  FOR DELETE
  TO ecbyts_app_user
  USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()));

-- Strictly read-only (FOR SELECT) tenant & blind-guard RLS policies for Supabase `authenticated` role.
-- ALL write policies (FOR ALL / FOR INSERT / FOR UPDATE / FOR DELETE) remain strictly scoped to
-- server-side `ecbyts_app_user` so JWT-bearing clients can never perform direct table DML.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'DROP POLICY IF EXISTS workspaces_authenticated_select ON public.workspaces';
    EXECUTE $pol$
      CREATE POLICY workspaces_authenticated_select
        ON public.workspaces
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS workspace_memberships_authenticated_select ON public.workspace_memberships';
    EXECUTE $pol$
      CREATE POLICY workspace_memberships_authenticated_select
        ON public.workspace_memberships
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS twin_keys_authenticated_select ON public.twin_keys';
    EXECUTE $pol$
      CREATE POLICY twin_keys_authenticated_select
        ON public.twin_keys
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS twin_commits_authenticated_select ON public.twin_commits';
    EXECUTE $pol$
      CREATE POLICY twin_commits_authenticated_select
        ON public.twin_commits
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS twin_short_links_authenticated_select ON public.twin_short_links';
    EXECUTE $pol$
      CREATE POLICY twin_short_links_authenticated_select
        ON public.twin_short_links
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS attestation_seals_authenticated_select ON public.attestation_seals';
    EXECUTE $pol$
      CREATE POLICY attestation_seals_authenticated_select
        ON public.attestation_seals
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS licenses_entitlements_authenticated_select ON public.licenses_entitlements';
    EXECUTE $pol$
      CREATE POLICY licenses_entitlements_authenticated_select
        ON public.licenses_entitlements
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS billing_orders_authenticated_select ON public.billing_orders';
    EXECUTE $pol$
      CREATE POLICY billing_orders_authenticated_select
        ON public.billing_orders
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS prize_bounties_authenticated_select ON public.prize_bounties';
    EXECUTE $pol$
      CREATE POLICY prize_bounties_authenticated_select
        ON public.prize_bounties
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    -- Restricted SELECT-only policy for authenticated on prize_submissions_sealed:
    -- combined with 12-safe-column GRANT SELECT (and REVOKE SELECT on the 4 sealed columns),
    -- authenticated can never access sealed author columns or perform DML.
    EXECUTE 'DROP POLICY IF EXISTS prize_submissions_sealed_authenticated_sanitized_select ON public.prize_submissions_sealed';
    EXECUTE $pol$
      CREATE POLICY prize_submissions_sealed_authenticated_sanitized_select
        ON public.prize_submissions_sealed
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (
          workspace_id = (SELECT private.ecbyts_current_workspace_id())
          AND (
            (
              (SELECT private.ecbyts_actor_role()) IS NOT NULL
              AND (SELECT private.ecbyts_actor_role()) <> 'rt_reviewer'
            )
            OR (
              (SELECT private.ecbyts_actor_role()) = 'rt_reviewer'
              AND identity_revealed = TRUE
              AND EXISTS (
                SELECT 1
                FROM public.prize_bounties b
                WHERE b.bounty_id = prize_submissions_sealed.bounty_id
                  AND b.workspace_id = prize_submissions_sealed.workspace_id
                  AND b.review_locked = TRUE
              )
            )
          )
        )
    $pol$;

    EXECUTE 'ALTER POLICY verified_ngos_verified_catalog_read ON public.verified_ngos TO ecbyts_app_user, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS prize_payout_ledger_authenticated_select ON public.prize_payout_ledger';
    EXECUTE $pol$
      CREATE POLICY prize_payout_ledger_authenticated_select
        ON public.prize_payout_ledger
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'ALTER POLICY audit_hash_chain_tenant_select ON public.audit_hash_chain TO ecbyts_app_user, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS gdpr_erasure_requests_authenticated_select ON public.gdpr_erasure_requests';
    EXECUTE $pol$
      CREATE POLICY gdpr_erasure_requests_authenticated_select
        ON public.gdpr_erasure_requests
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS rt_credentials_authenticated_select ON public.rt_credentials';
    EXECUTE $pol$
      CREATE POLICY rt_credentials_authenticated_select
        ON public.rt_credentials
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'ALTER POLICY consent_ledger_tenant_select ON public.consent_ledger TO ecbyts_app_user, authenticated';

    EXECUTE 'DROP POLICY IF EXISTS client_api_keys_authenticated_select ON public.client_api_keys';
    EXECUTE $pol$
      CREATE POLICY client_api_keys_authenticated_select
        ON public.client_api_keys
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS nfse_dispatch_queue_authenticated_select ON public.nfse_dispatch_queue';
    EXECUTE $pol$
      CREATE POLICY nfse_dispatch_queue_authenticated_select
        ON public.nfse_dispatch_queue
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS field_collect_sessions_authenticated_select ON public.field_collect_sessions';
    EXECUTE $pol$
      CREATE POLICY field_collect_sessions_authenticated_select
        ON public.field_collect_sessions
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;

    EXECUTE 'DROP POLICY IF EXISTS course_declarations_authenticated_select ON public.course_declarations';
    EXECUTE $pol$
      CREATE POLICY course_declarations_authenticated_select
        ON public.course_declarations
        AS PERMISSIVE
        FOR SELECT
        TO authenticated
        USING (workspace_id = (SELECT private.ecbyts_current_workspace_id()))
    $pol$;
  END IF;
END
$$;

-- ============================================================================
-- 4. Hardened Append-Only + BEFORE TRUNCATE Triggers & Sole-Owner LGPD Guard (SET search_path = '')
-- ============================================================================

CREATE OR REPLACE FUNCTION public.ecbyts_prevent_audit_chain_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'audit_hash_chain is strictly append-only; % operations are prohibited (use crypto-shredding for LGPD erasure).', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_hash_chain_append_only ON public.audit_hash_chain;
CREATE TRIGGER trg_audit_hash_chain_append_only
  BEFORE UPDATE OR DELETE ON public.audit_hash_chain
  FOR EACH ROW
  EXECUTE FUNCTION public.ecbyts_prevent_audit_chain_mutation();

DROP TRIGGER IF EXISTS trg_audit_hash_chain_no_truncate ON public.audit_hash_chain;
CREATE TRIGGER trg_audit_hash_chain_no_truncate
  BEFORE TRUNCATE ON public.audit_hash_chain
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.ecbyts_prevent_audit_chain_mutation();

CREATE OR REPLACE FUNCTION public.ecbyts_prevent_consent_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'consent_ledger is strictly append-only; % operations are prohibited (insert a new revoked decision row instead).', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_consent_ledger_append_only ON public.consent_ledger;
CREATE TRIGGER trg_consent_ledger_append_only
  BEFORE UPDATE OR DELETE ON public.consent_ledger
  FOR EACH ROW
  EXECUTE FUNCTION public.ecbyts_prevent_consent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_consent_ledger_no_truncate ON public.consent_ledger;
CREATE TRIGGER trg_consent_ledger_no_truncate
  BEFORE TRUNCATE ON public.consent_ledger
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.ecbyts_prevent_consent_ledger_mutation();

CREATE OR REPLACE FUNCTION public.ecbyts_guard_sole_owner_lgpd_erasure()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  ws_owner_count INTEGER;
  ws_primary_owner TEXT;
  normalized_subject TEXT;
  normalized_successor TEXT;
BEGIN
  SELECT active_owner_count, primary_owner_pseudonym
    INTO ws_owner_count, ws_primary_owner
  FROM public.workspaces
  WHERE workspace_id = NEW.workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOLE_OWNER_GUARD_WORKSPACE_NOT_FOUND: workspace "%" does not exist.', NEW.workspace_id
      USING ERRCODE = 'P0001';
  END IF;

  normalized_subject := pg_catalog.btrim(COALESCE(NEW.subject_pseudonym, ''));
  normalized_successor := NULLIF(pg_catalog.btrim(COALESCE(NEW.successor_owner_pseudonym, '')), '');

  IF normalized_successor IS NOT NULL AND normalized_successor = normalized_subject THEN
    RAISE EXCEPTION 'SOLE_OWNER_SELF_SUCCESSION_BLOCKED: successor_owner_pseudonym cannot match subject_pseudonym ("%").', normalized_subject
      USING ERRCODE = 'P0001';
  END IF;

  IF COALESCE(ws_owner_count, 1) <= 1
     AND (
       ws_primary_owner IS NULL
       OR pg_catalog.btrim(ws_primary_owner) = ''
       OR pg_catalog.btrim(ws_primary_owner) = normalized_subject
       OR EXISTS (
         SELECT 1
         FROM public.workspace_memberships wm
         WHERE wm.workspace_id = NEW.workspace_id
           AND pg_catalog.btrim(wm.member_pseudonym) = normalized_subject
           AND wm.member_role = 'owner'
           AND wm.status = 'active'
       )
     )
     AND NEW.workspace_dissolution_confirmed IS DISTINCT FROM TRUE
     AND normalized_successor IS NULL
  THEN
    RAISE EXCEPTION 'SOLE_OWNER_DELETION_BLOCKED: transfer workspace ownership to a distinct successor or explicitly confirm workspace dissolution before LGPD account erasure.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_gdpr_erasure_sole_owner_guard ON public.gdpr_erasure_requests;
CREATE TRIGGER trg_gdpr_erasure_sole_owner_guard
  BEFORE INSERT OR UPDATE ON public.gdpr_erasure_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.ecbyts_guard_sole_owner_lgpd_erasure();

-- ============================================================================
-- 5. Strategic B-Tree, Partial Unique, FK, Webhook, Cron and GIN Indexes
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_stripe_customer_uniq
  ON public.workspaces (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_workspaces_mp_customer_uniq
  ON public.workspaces (mp_customer_id)
  WHERE mp_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_workspace_memberships_workspace_user
  ON public.workspace_memberships (workspace_id, auth_user_id, status);

CREATE INDEX IF NOT EXISTS idx_twin_keys_workspace_updated
  ON public.twin_keys (workspace_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_twin_keys_open_source_originator
  ON public.twin_keys (originator_account_id)
  WHERE is_open_source = TRUE;

CREATE INDEX IF NOT EXISTS idx_twin_commits_key_created
  ON public.twin_commits (workspace_id, key_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_twin_commits_key_id
  ON public.twin_commits (key_id);

CREATE INDEX IF NOT EXISTS idx_twin_commits_parent_commit
  ON public.twin_commits (parent_commit_id);

CREATE INDEX IF NOT EXISTS idx_twin_commits_snapshot_gin
  ON public.twin_commits USING GIN (snapshot_json jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_twin_short_links_workspace_key
  ON public.twin_short_links (workspace_id, key_id);

CREATE INDEX IF NOT EXISTS idx_twin_short_links_key_id
  ON public.twin_short_links (key_id);

CREATE INDEX IF NOT EXISTS idx_twin_short_links_target_commit
  ON public.twin_short_links (target_commit_id);

CREATE INDEX IF NOT EXISTS idx_attestation_seals_workspace_issued
  ON public.attestation_seals (workspace_id, issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_attestation_seals_key_id
  ON public.attestation_seals (key_id);

CREATE INDEX IF NOT EXISTS idx_attestation_seals_commit_id
  ON public.attestation_seals (commit_id);

CREATE INDEX IF NOT EXISTS idx_licenses_entitlements_workspace_status
  ON public.licenses_entitlements (workspace_id, status, sku_code);

CREATE INDEX IF NOT EXISTS idx_billing_orders_workspace_created
  ON public.billing_orders (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_orders_provider_payment
  ON public.billing_orders (provider, provider_payment_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_billing_orders_provider_event_uniq
  ON public.billing_orders (provider, provider_event_id)
  WHERE provider_event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_billing_orders_fiscal_retention
  ON public.billing_orders (fiscal_retention_until);

CREATE INDEX IF NOT EXISTS idx_prize_bounties_workspace_status
  ON public.prize_bounties (workspace_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_prize_submissions_workspace_bounty
  ON public.prize_submissions_sealed (workspace_id, bounty_id);

CREATE INDEX IF NOT EXISTS idx_prize_submissions_bounty_verdict
  ON public.prize_submissions_sealed (bounty_id, rt_verdict, identity_revealed);

CREATE INDEX IF NOT EXISTS idx_prize_submissions_originator_key
  ON public.prize_submissions_sealed (originator_key_id);

CREATE INDEX IF NOT EXISTS idx_prize_submissions_payload_gin
  ON public.prize_submissions_sealed USING GIN (sanitized_payload_json jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_verified_ngos_verified_kyc
  ON public.verified_ngos (verification_status, kyc_charges_enabled, kyc_payouts_enabled);

CREATE INDEX IF NOT EXISTS idx_prize_payout_ledger_workspace_bounty
  ON public.prize_payout_ledger (workspace_id, bounty_id);

CREATE INDEX IF NOT EXISTS idx_prize_payout_ledger_bounty_role
  ON public.prize_payout_ledger (bounty_id, recipient_role, status);

CREATE INDEX IF NOT EXISTS idx_prize_payout_ledger_ngo_id
  ON public.prize_payout_ledger (ngo_id);

CREATE INDEX IF NOT EXISTS idx_prize_payout_ledger_transfer_group
  ON public.prize_payout_ledger (stripe_transfer_group);

CREATE UNIQUE INDEX IF NOT EXISTS idx_prize_payout_ledger_stripe_transfer_uniq
  ON public.prize_payout_ledger (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_hash_chain_workspace_recorded
  ON public.audit_hash_chain (workspace_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_hash_chain_shred_key
  ON public.audit_hash_chain (crypto_shred_key_id)
  WHERE crypto_shred_key_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_gdpr_erasure_workspace_status
  ON public.gdpr_erasure_requests (workspace_id, status, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_gdpr_erasure_affected_tables_gin
  ON public.gdpr_erasure_requests USING GIN (affected_tables);

CREATE INDEX IF NOT EXISTS idx_rt_credentials_workspace_status
  ON public.rt_credentials (workspace_id, verification_status, human_judgment_eligible);

CREATE INDEX IF NOT EXISTS idx_consent_ledger_workspace_subject
  ON public.consent_ledger (workspace_id, subject_pseudonym, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_client_api_keys_workspace_status
  ON public.client_api_keys (workspace_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_nfse_dispatch_queue_workspace_status
  ON public.nfse_dispatch_queue (workspace_id, status, next_retry_at);

CREATE INDEX IF NOT EXISTS idx_nfse_dispatch_queue_order_id
  ON public.nfse_dispatch_queue (order_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_nfse_dispatch_queue_order_active_uniq
  ON public.nfse_dispatch_queue (order_id)
  WHERE status IN ('queued', 'dispatched', 'authorized');

CREATE INDEX IF NOT EXISTS idx_field_collect_sessions_workspace_review
  ON public.field_collect_sessions (workspace_id, rt_review_status, expires_at);

CREATE INDEX IF NOT EXISTS idx_field_collect_sessions_key_id
  ON public.field_collect_sessions (key_id);

CREATE INDEX IF NOT EXISTS idx_field_collect_sessions_reviewed_by_credential
  ON public.field_collect_sessions (reviewed_by_credential_id);

CREATE INDEX IF NOT EXISTS idx_course_declarations_workspace_course
  ON public.course_declarations (workspace_id, course_sku_code, issued_at DESC);

-- ============================================================================
-- 6. AT-149 + AT-151 Conditional Private Storage Buckets (7 Buckets + MIME Allowlists + RLS)
--    & 6 Idempotent pg_cron Jobs (Guarded so PGlite & Managed Supabase PG 16 both succeed)
-- ============================================================================

DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      (
        'twin-raw-evidence',
        'twin-raw-evidence',
        FALSE,
        524288000,
        ARRAY[
          'application/pdf',
          'text/csv',
          'application/json',
          'application/geo+json',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'image/tiff',
          'application/zip',
          'application/octet-stream'
        ]
      ),
      (
        'twin-attachments',
        'twin-attachments',
        FALSE,
        524288000,
        ARRAY[
          'application/pdf',
          'text/csv',
          'text/plain',
          'application/json',
          'application/geo+json',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/jpeg',
          'image/png',
          'image/webp',
          'image/tiff',
          'application/zip',
          'application/octet-stream'
        ]
      ),
      (
        'twin-snapshots-ecbt',
        'twin-snapshots-ecbt',
        FALSE,
        26214400,
        ARRAY['application/json', 'application/zip', 'application/octet-stream']
      ),
      (
        'field-collect-photos',
        'field-collect-photos',
        FALSE,
        15728640,
        ARRAY['image/jpeg', 'image/png', 'image/webp']
      ),
      (
        'attestation-seals-pdf',
        'attestation-seals-pdf',
        FALSE,
        10485760,
        ARRAY['application/pdf']
      ),
      (
        'nfse-fiscal-xml',
        'nfse-fiscal-xml',
        FALSE,
        5242880,
        ARRAY['application/xml', 'text/xml', 'application/pdf']
      ),
      (
        'prize-blind-artifacts',
        'prize-blind-artifacts',
        FALSE,
        52428800,
        ARRAY['application/json', 'application/pdf', 'text/csv', 'application/zip', 'application/octet-stream']
      ),
      (
        'course-declarations-pdf',
        'course-declarations-pdf',
        FALSE,
        5242880,
        ARRAY['application/pdf']
      )
    ON CONFLICT (id) DO UPDATE
      SET public = FALSE,
          file_size_limit = EXCLUDED.file_size_limit,
          allowed_mime_types = EXCLUDED.allowed_mime_types;
  END IF;

  IF to_regclass('storage.objects') IS NOT NULL THEN
    -- Remove legacy blanket FOR ALL policy (replaced by split immutable legal/fiscal vs workspace upload policies).
    DROP POLICY IF EXISTS ecbyts_storage_objects_workspace_isolation ON storage.objects;

    -- (a) Immutable legal/fiscal buckets:
    --     FOR SELECT ONLY for workspace members (ecbyts_app_user, authenticated);
    --     FOR INSERT ONLY for server-side ecbyts_app_user (NEVER authenticated);
    --     NO UPDATE and NO DELETE policies (immutable legal/fiscal retention).
    DROP POLICY IF EXISTS ecbyts_storage_immutable_legal_select ON storage.objects;
    CREATE POLICY ecbyts_storage_immutable_legal_select
      ON storage.objects
      AS PERMISSIVE
      FOR SELECT
      TO ecbyts_app_user
      USING (
        bucket_id IN (
          'nfse-fiscal-xml',
          'attestation-seals-pdf',
          'course-declarations-pdf',
          'prize-blind-artifacts'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
      );

    DROP POLICY IF EXISTS ecbyts_storage_immutable_legal_insert ON storage.objects;
    CREATE POLICY ecbyts_storage_immutable_legal_insert
      ON storage.objects
      AS PERMISSIVE
      FOR INSERT
      TO ecbyts_app_user
      WITH CHECK (
        bucket_id IN (
          'nfse-fiscal-xml',
          'attestation-seals-pdf',
          'course-declarations-pdf',
          'prize-blind-artifacts'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
      );

    -- (b) Workspace upload buckets:
    --     FOR SELECT for workspace members (ecbyts_app_user, authenticated);
    --     FOR INSERT / UPDATE / DELETE ONLY for writer roles with path-traversal guard.
    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_select ON storage.objects;
    CREATE POLICY ecbyts_storage_workspace_uploads_select
      ON storage.objects
      AS PERMISSIVE
      FOR SELECT
      TO ecbyts_app_user
      USING (
        bucket_id IN (
          'twin-raw-evidence',
          'twin-attachments',
          'twin-snapshots-ecbt',
          'field-collect-photos'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
      );

    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_insert ON storage.objects;
    CREATE POLICY ecbyts_storage_workspace_uploads_insert
      ON storage.objects
      AS PERMISSIVE
      FOR INSERT
      TO ecbyts_app_user
      WITH CHECK (
        bucket_id IN (
          'twin-raw-evidence',
          'twin-attachments',
          'twin-snapshots-ecbt',
          'field-collect-photos'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
        AND (SELECT private.ecbyts_actor_role()) IN ('owner', 'admin', 'technical_responsible', 'analyst')
      );

    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_update ON storage.objects;
    CREATE POLICY ecbyts_storage_workspace_uploads_update
      ON storage.objects
      AS PERMISSIVE
      FOR UPDATE
      TO ecbyts_app_user
      USING (
        bucket_id IN (
          'twin-raw-evidence',
          'twin-attachments',
          'twin-snapshots-ecbt',
          'field-collect-photos'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
        AND (SELECT private.ecbyts_actor_role()) IN ('owner', 'admin', 'technical_responsible', 'analyst')
      )
      WITH CHECK (
        bucket_id IN (
          'twin-raw-evidence',
          'twin-attachments',
          'twin-snapshots-ecbt',
          'field-collect-photos'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
        AND (SELECT private.ecbyts_actor_role()) IN ('owner', 'admin', 'technical_responsible', 'analyst')
      );

    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_delete ON storage.objects;
    CREATE POLICY ecbyts_storage_workspace_uploads_delete
      ON storage.objects
      AS PERMISSIVE
      FOR DELETE
      TO ecbyts_app_user
      USING (
        bucket_id IN (
          'twin-raw-evidence',
          'twin-attachments',
          'twin-snapshots-ecbt',
          'field-collect-photos'
        )
        AND name NOT LIKE '%..%'
        AND pg_catalog.strpos(name, pg_catalog.chr(92)) = 0
        AND pg_catalog.strpos(name, '/') > 1
        AND pg_catalog.length(pg_catalog.btrim(pg_catalog.substr(name, pg_catalog.strpos(name, '/') + 1))) > 0
        AND pg_catalog.split_part(name, '/', 1) = (SELECT private.ecbyts_current_workspace_id())
        AND (SELECT private.ecbyts_actor_role()) IN ('owner', 'admin', 'technical_responsible', 'analyst')
      );

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE 'ALTER POLICY ecbyts_storage_immutable_legal_select ON storage.objects TO ecbyts_app_user, authenticated';
      EXECUTE 'ALTER POLICY ecbyts_storage_workspace_uploads_select ON storage.objects TO ecbyts_app_user, authenticated';
      EXECUTE 'ALTER POLICY ecbyts_storage_workspace_uploads_insert ON storage.objects TO ecbyts_app_user, authenticated';
      EXECUTE 'ALTER POLICY ecbyts_storage_workspace_uploads_update ON storage.objects TO ecbyts_app_user, authenticated';
      EXECUTE 'ALTER POLICY ecbyts_storage_workspace_uploads_delete ON storage.objects TO ecbyts_app_user, authenticated';
    END IF;
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron')
     AND to_regclass('cron.job') IS NOT NULL
  THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN (
      'ecbyts_expire_short_links_hourly',
      'ecbyts_expire_field_collect_sessions',
      'ecbyts_nfse_dlq_watchdog',
      'ecbyts_rt_credentials_expiry_sweep',
      'ecbyts_api_keys_expiry_sweep',
      'ecbyts_fiscal_retention_audit_weekly'
    );

    PERFORM cron.schedule(
      'ecbyts_expire_short_links_hourly',
      '15 * * * *',
      'DELETE FROM public.twin_short_links WHERE visibility = ''private'' AND expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP;'
    );
    PERFORM cron.schedule(
      'ecbyts_expire_field_collect_sessions',
      '30 * * * *',
      'UPDATE public.field_collect_sessions SET rt_review_status = ''expired_unsubmitted'' WHERE submitted_at IS NULL AND rt_review_status = ''awaiting_rt_review'' AND expires_at < CURRENT_TIMESTAMP;'
    );
    PERFORM cron.schedule(
      'ecbyts_nfse_dlq_watchdog',
      '*/15 * * * *',
      'UPDATE public.nfse_dispatch_queue SET status = ''dlq_manual_review'', updated_at = CURRENT_TIMESTAMP WHERE status = ''rejected'' AND attempt_count >= max_attempts;'
    );
    PERFORM cron.schedule(
      'ecbyts_rt_credentials_expiry_sweep',
      '0 6 * * *',
      'UPDATE public.rt_credentials SET verification_status = ''expired'', human_judgment_eligible = FALSE, updated_at = CURRENT_TIMESTAMP WHERE verification_status = ''verified'' AND expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP;'
    );
    PERFORM cron.schedule(
      'ecbyts_api_keys_expiry_sweep',
      '0 5 * * *',
      'UPDATE public.client_api_keys SET status = ''expired'' WHERE status = ''active'' AND expires_at IS NOT NULL AND expires_at < CURRENT_TIMESTAMP;'
    );
    PERFORM cron.schedule(
      'ecbyts_fiscal_retention_audit_weekly',
      '0 4 * * 0',
      'SELECT count(*) FROM public.billing_orders WHERE fiscal_anonymized = TRUE AND fiscal_retention_until < CURRENT_TIMESTAMP;'
    );
  END IF;
END
$$;
