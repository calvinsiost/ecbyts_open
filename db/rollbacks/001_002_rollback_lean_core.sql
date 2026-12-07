-- AGPL-3.0-only — Safe Reversible Rollback Script matching 001 & 002 (AT-139 + AT-149 + AT-151).
-- Relocated outside db/migrations/ so forward migration runners never auto-execute rollback DDL.
-- Cleanly removes scheduled jobs, storage policy, views, triggers, policies, functions, private schema,
-- strategic indexes, and all 20 core tables using RESTRICT in exact reverse FK dependency order.
-- Fully idempotent even when executed multiple times consecutively.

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
  END IF;

  IF to_regclass('storage.objects') IS NOT NULL THEN
    DROP POLICY IF EXISTS ecbyts_storage_objects_workspace_isolation ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_immutable_legal_select ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_immutable_legal_insert ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_select ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_insert ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_update ON storage.objects;
    DROP POLICY IF EXISTS ecbyts_storage_workspace_uploads_delete ON storage.objects;
  END IF;
END
$$;

DROP VIEW IF EXISTS public.prize_submissions_rt_blind_view RESTRICT;

DO $$
BEGIN
  IF to_regclass('public.course_declarations') IS NOT NULL THEN
    DROP POLICY IF EXISTS course_declarations_authenticated_select ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_select_unified ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_insert ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_update ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_delete ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_public_verify ON public.course_declarations;
    DROP POLICY IF EXISTS course_declarations_tenant_isolation ON public.course_declarations;
  END IF;
  IF to_regclass('public.field_collect_sessions') IS NOT NULL THEN
    DROP POLICY IF EXISTS field_collect_sessions_authenticated_select ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_select_unified ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_insert ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_update ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_delete ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_anonymous_token_intake ON public.field_collect_sessions;
    DROP POLICY IF EXISTS field_collect_sessions_tenant_isolation ON public.field_collect_sessions;
  END IF;
  IF to_regclass('public.nfse_dispatch_queue') IS NOT NULL THEN
    DROP POLICY IF EXISTS nfse_dispatch_queue_authenticated_select ON public.nfse_dispatch_queue;
    DROP POLICY IF EXISTS nfse_dispatch_queue_tenant_isolation ON public.nfse_dispatch_queue;
  END IF;
  IF to_regclass('public.client_api_keys') IS NOT NULL THEN
    DROP POLICY IF EXISTS client_api_keys_authenticated_select ON public.client_api_keys;
    DROP POLICY IF EXISTS client_api_keys_tenant_isolation ON public.client_api_keys;
  END IF;
  IF to_regclass('public.consent_ledger') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_consent_ledger_no_truncate ON public.consent_ledger;
    DROP TRIGGER IF EXISTS trg_consent_ledger_append_only ON public.consent_ledger;
    DROP POLICY IF EXISTS consent_ledger_tenant_insert ON public.consent_ledger;
    DROP POLICY IF EXISTS consent_ledger_tenant_select ON public.consent_ledger;
  END IF;
  IF to_regclass('public.rt_credentials') IS NOT NULL THEN
    DROP POLICY IF EXISTS rt_credentials_authenticated_select ON public.rt_credentials;
    DROP POLICY IF EXISTS rt_credentials_tenant_isolation ON public.rt_credentials;
  END IF;
  IF to_regclass('public.audit_hash_chain') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_audit_hash_chain_no_truncate ON public.audit_hash_chain;
    DROP TRIGGER IF EXISTS trg_audit_hash_chain_append_only ON public.audit_hash_chain;
    DROP POLICY IF EXISTS audit_hash_chain_tenant_insert ON public.audit_hash_chain;
    DROP POLICY IF EXISTS audit_hash_chain_tenant_select ON public.audit_hash_chain;
  END IF;
  IF to_regclass('public.gdpr_erasure_requests') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_gdpr_erasure_sole_owner_guard ON public.gdpr_erasure_requests;
    DROP POLICY IF EXISTS gdpr_erasure_requests_authenticated_select ON public.gdpr_erasure_requests;
    DROP POLICY IF EXISTS gdpr_erasure_requests_tenant_isolation ON public.gdpr_erasure_requests;
  END IF;
  IF to_regclass('public.prize_payout_ledger') IS NOT NULL THEN
    DROP POLICY IF EXISTS prize_payout_ledger_authenticated_select ON public.prize_payout_ledger;
    DROP POLICY IF EXISTS prize_payout_ledger_tenant_isolation ON public.prize_payout_ledger;
  END IF;
  IF to_regclass('public.verified_ngos') IS NOT NULL THEN
    DROP POLICY IF EXISTS verified_ngos_admin_insert ON public.verified_ngos;
    DROP POLICY IF EXISTS verified_ngos_admin_update ON public.verified_ngos;
    DROP POLICY IF EXISTS verified_ngos_admin_delete ON public.verified_ngos;
    DROP POLICY IF EXISTS verified_ngos_platform_admin_write ON public.verified_ngos;
    DROP POLICY IF EXISTS verified_ngos_verified_catalog_read ON public.verified_ngos;
  END IF;
  IF to_regclass('public.prize_submissions_sealed') IS NOT NULL THEN
    DROP POLICY IF EXISTS prize_submissions_sealed_authenticated_sanitized_select ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_app_select ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_app_insert ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_app_update ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_app_delete ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_rt_select ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_rt_sanitized_projection ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_rt_blind_guard ON public.prize_submissions_sealed;
    DROP POLICY IF EXISTS prize_submissions_sealed_tenant_non_rt ON public.prize_submissions_sealed;
  END IF;
  IF to_regclass('public.prize_bounties') IS NOT NULL THEN
    DROP POLICY IF EXISTS prize_bounties_authenticated_select ON public.prize_bounties;
    DROP POLICY IF EXISTS prize_bounties_rt_read ON public.prize_bounties;
    DROP POLICY IF EXISTS prize_bounties_tenant_isolation ON public.prize_bounties;
  END IF;
  IF to_regclass('public.billing_orders') IS NOT NULL THEN
    DROP POLICY IF EXISTS billing_orders_authenticated_select ON public.billing_orders;
    DROP POLICY IF EXISTS billing_orders_tenant_isolation ON public.billing_orders;
  END IF;
  IF to_regclass('public.licenses_entitlements') IS NOT NULL THEN
    DROP POLICY IF EXISTS licenses_entitlements_authenticated_select ON public.licenses_entitlements;
    DROP POLICY IF EXISTS licenses_entitlements_tenant_isolation ON public.licenses_entitlements;
  END IF;
  IF to_regclass('public.attestation_seals') IS NOT NULL THEN
    DROP POLICY IF EXISTS attestation_seals_authenticated_select ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_select_unified ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_insert ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_update ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_delete ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_public_lookup ON public.attestation_seals;
    DROP POLICY IF EXISTS attestation_seals_tenant_isolation ON public.attestation_seals;
  END IF;
  IF to_regclass('public.twin_short_links') IS NOT NULL THEN
    DROP POLICY IF EXISTS twin_short_links_authenticated_select ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_select_unified ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_insert ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_update ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_delete ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_public_lookup ON public.twin_short_links;
    DROP POLICY IF EXISTS twin_short_links_tenant_isolation ON public.twin_short_links;
  END IF;
  IF to_regclass('public.twin_commits') IS NOT NULL THEN
    DROP POLICY IF EXISTS twin_commits_authenticated_select ON public.twin_commits;
    DROP POLICY IF EXISTS twin_commits_tenant_isolation ON public.twin_commits;
  END IF;
  IF to_regclass('public.twin_keys') IS NOT NULL THEN
    DROP POLICY IF EXISTS twin_keys_authenticated_select ON public.twin_keys;
    DROP POLICY IF EXISTS twin_keys_tenant_isolation ON public.twin_keys;
  END IF;
  IF to_regclass('public.workspace_memberships') IS NOT NULL THEN
    DROP POLICY IF EXISTS workspace_memberships_authenticated_select ON public.workspace_memberships;
    DROP POLICY IF EXISTS workspace_memberships_tenant_isolation ON public.workspace_memberships;
  END IF;
  IF to_regclass('public.workspaces') IS NOT NULL THEN
    DROP POLICY IF EXISTS workspaces_authenticated_select ON public.workspaces;
    DROP POLICY IF EXISTS workspaces_tenant_isolation ON public.workspaces;
  END IF;
END
$$;

-- Drop trigger functions and isolated private RLS bridge functions + schema (RESTRICT proves zero dependents).
DROP FUNCTION IF EXISTS public.ecbyts_guard_sole_owner_lgpd_erasure() RESTRICT;
DROP FUNCTION IF EXISTS public.ecbyts_prevent_consent_ledger_mutation() RESTRICT;
DROP FUNCTION IF EXISTS public.ecbyts_prevent_audit_chain_mutation() RESTRICT;
DROP FUNCTION IF EXISTS private.ecbyts_actor_role() RESTRICT;
DROP FUNCTION IF EXISTS private.ecbyts_current_workspace_id() RESTRICT;
DROP SCHEMA IF EXISTS private RESTRICT;

-- Drop all strategic, FK, webhook, and partial unique indexes explicitly (idempotent).
DROP INDEX IF EXISTS public.idx_course_declarations_workspace_course;
DROP INDEX IF EXISTS public.idx_field_collect_sessions_reviewed_by_credential;
DROP INDEX IF EXISTS public.idx_field_collect_sessions_key_id;
DROP INDEX IF EXISTS public.idx_field_collect_sessions_workspace_review;
DROP INDEX IF EXISTS public.idx_nfse_dispatch_queue_order_active_uniq;
DROP INDEX IF EXISTS public.idx_nfse_dispatch_queue_order_id;
DROP INDEX IF EXISTS public.idx_nfse_dispatch_queue_workspace_status;
DROP INDEX IF EXISTS public.idx_client_api_keys_workspace_status;
DROP INDEX IF EXISTS public.idx_consent_ledger_workspace_subject;
DROP INDEX IF EXISTS public.idx_rt_credentials_workspace_status;
DROP INDEX IF EXISTS public.idx_gdpr_erasure_affected_tables_gin;
DROP INDEX IF EXISTS public.idx_gdpr_erasure_workspace_status;
DROP INDEX IF EXISTS public.idx_audit_hash_chain_shred_key;
DROP INDEX IF EXISTS public.idx_audit_hash_chain_workspace_recorded;
DROP INDEX IF EXISTS public.idx_prize_payout_ledger_stripe_transfer_uniq;
DROP INDEX IF EXISTS public.idx_prize_payout_ledger_transfer_group;
DROP INDEX IF EXISTS public.idx_prize_payout_ledger_ngo_id;
DROP INDEX IF EXISTS public.idx_prize_payout_ledger_bounty_role;
DROP INDEX IF EXISTS public.idx_prize_payout_ledger_workspace_bounty;
DROP INDEX IF EXISTS public.idx_verified_ngos_verified_kyc;
DROP INDEX IF EXISTS public.idx_prize_submissions_payload_gin;
DROP INDEX IF EXISTS public.idx_prize_submissions_originator_key;
DROP INDEX IF EXISTS public.idx_prize_submissions_bounty_verdict;
DROP INDEX IF EXISTS public.idx_prize_submissions_workspace_bounty;
DROP INDEX IF EXISTS public.idx_prize_bounties_workspace_status;
DROP INDEX IF EXISTS public.idx_billing_orders_fiscal_retention;
DROP INDEX IF EXISTS public.idx_billing_orders_provider_event_uniq;
DROP INDEX IF EXISTS public.idx_billing_orders_provider_payment;
DROP INDEX IF EXISTS public.idx_billing_orders_workspace_created;
DROP INDEX IF EXISTS public.idx_licenses_entitlements_workspace_status;
DROP INDEX IF EXISTS public.idx_attestation_seals_commit_id;
DROP INDEX IF EXISTS public.idx_attestation_seals_key_id;
DROP INDEX IF EXISTS public.idx_attestation_seals_workspace_issued;
DROP INDEX IF EXISTS public.idx_twin_short_links_target_commit;
DROP INDEX IF EXISTS public.idx_twin_short_links_key_id;
DROP INDEX IF EXISTS public.idx_twin_short_links_workspace_key;
DROP INDEX IF EXISTS public.idx_twin_commits_snapshot_gin;
DROP INDEX IF EXISTS public.idx_twin_commits_parent_commit;
DROP INDEX IF EXISTS public.idx_twin_commits_key_id;
DROP INDEX IF EXISTS public.idx_twin_commits_key_created;
DROP INDEX IF EXISTS public.idx_twin_keys_open_source_originator;
DROP INDEX IF EXISTS public.idx_twin_keys_workspace_updated;
DROP INDEX IF EXISTS public.idx_workspace_memberships_workspace_user;
DROP INDEX IF EXISTS public.idx_workspaces_mp_customer_uniq;
DROP INDEX IF EXISTS public.idx_workspaces_stripe_customer_uniq;

-- Drop all 20 lean production core tables with RESTRICT in exact reverse FK dependency order.
DROP TABLE IF EXISTS public.course_declarations RESTRICT;
DROP TABLE IF EXISTS public.field_collect_sessions RESTRICT;
DROP TABLE IF EXISTS public.nfse_dispatch_queue RESTRICT;
DROP TABLE IF EXISTS public.client_api_keys RESTRICT;
DROP TABLE IF EXISTS public.consent_ledger RESTRICT;
DROP TABLE IF EXISTS public.rt_credentials RESTRICT;
DROP TABLE IF EXISTS public.gdpr_erasure_requests RESTRICT;
DROP TABLE IF EXISTS public.audit_hash_chain RESTRICT;
DROP TABLE IF EXISTS public.prize_payout_ledger RESTRICT;
DROP TABLE IF EXISTS public.verified_ngos RESTRICT;
DROP TABLE IF EXISTS public.prize_submissions_sealed RESTRICT;
DROP TABLE IF EXISTS public.prize_bounties RESTRICT;
DROP TABLE IF EXISTS public.billing_orders RESTRICT;
DROP TABLE IF EXISTS public.licenses_entitlements RESTRICT;
DROP TABLE IF EXISTS public.attestation_seals RESTRICT;
DROP TABLE IF EXISTS public.twin_short_links RESTRICT;
DROP TABLE IF EXISTS public.twin_commits RESTRICT;
DROP TABLE IF EXISTS public.twin_keys RESTRICT;
DROP TABLE IF EXISTS public.workspace_memberships RESTRICT;
DROP TABLE IF EXISTS public.workspaces RESTRICT;
