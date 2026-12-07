-- AGPL-3.0-only — Clean-room Lean Production Core Schema for ecbyts-zero (AT-139 + AT-149 + AT-151 + AT-175).
-- Target: PostgreSQL 16 / Supabase Production & PGlite Dry-Run.
-- Design invariant: Strictly lean core (20 tables, strictly within the 20-table anti-bloat ceiling),
-- fully idempotent (CREATE TABLE IF NOT EXISTS), zero embedded PII, zero hardcoded secrets.

CREATE TABLE IF NOT EXISTS workspaces (
  workspace_id TEXT PRIMARY KEY CHECK (length(btrim(workspace_id)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  display_name TEXT NOT NULL CHECK (length(btrim(display_name)) > 0),
  tax_document_hash TEXT CHECK (tax_document_hash IS NULL OR tax_document_hash ~ '^[0-9a-f]{64}$'),
  country_code TEXT NOT NULL DEFAULT 'BR' CHECK (country_code ~ '^[A-Z]{2}$'),
  active_plan TEXT NOT NULL DEFAULT 'free_local' CHECK (
    active_plan IN ('free_local', 'pro_monthly', 'pro_annual', 'enterprise')
  ),
  primary_owner_pseudonym TEXT,
  active_owner_count INTEGER NOT NULL DEFAULT 1 CHECK (active_owner_count >= 1),
  stripe_customer_id TEXT,
  mp_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workspace_memberships (
  membership_id TEXT PRIMARY KEY CHECK (length(btrim(membership_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  auth_user_id TEXT NOT NULL CHECK (length(btrim(auth_user_id)) > 0),
  member_pseudonym TEXT NOT NULL CHECK (length(btrim(member_pseudonym)) > 0),
  member_role TEXT NOT NULL CHECK (
    member_role IN ('owner', 'admin', 'technical_responsible', 'analyst', 'auditor', 'viewer')
  ),
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'invited', 'suspended', 'revoked')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMPTZ,
  UNIQUE (workspace_id, auth_user_id)
);

CREATE TABLE IF NOT EXISTS twin_keys (
  key_id TEXT PRIMARY KEY CHECK (length(btrim(key_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  originator_account_id TEXT NOT NULL CHECK (length(btrim(originator_account_id)) > 0),
  key_slug TEXT NOT NULL UNIQUE CHECK (key_slug ~ '^[a-z0-9][a-z0-9._-]{1,96}$'),
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  vertical_code TEXT NOT NULL CHECK (length(btrim(vertical_code)) > 0),
  crs_epsg INTEGER NOT NULL DEFAULT 4674 CHECK (crs_epsg > 0),
  ecbt_format_version TEXT NOT NULL DEFAULT '2.0' CHECK (length(btrim(ecbt_format_version)) > 0),
  is_open_source BOOLEAN NOT NULL DEFAULT TRUE,
  open_source_license TEXT NOT NULL DEFAULT 'AGPL-3.0-only' CHECK (
    open_source_license IN ('AGPL-3.0-only', 'PROPRIETARY_COMMERCIAL')
  ),
  active_commit_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT twin_keys_license_consistency CHECK (
    (is_open_source = TRUE AND open_source_license = 'AGPL-3.0-only')
    OR (is_open_source = FALSE AND open_source_license = 'PROPRIETARY_COMMERCIAL')
  )
);

CREATE TABLE IF NOT EXISTS twin_commits (
  commit_id TEXT PRIMARY KEY CHECK (length(btrim(commit_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  key_id TEXT NOT NULL REFERENCES twin_keys(key_id) ON DELETE CASCADE,
  parent_commit_id TEXT REFERENCES twin_commits(commit_id) ON DELETE SET NULL,
  author_pseudonym TEXT NOT NULL CHECK (length(btrim(author_pseudonym)) > 0),
  payload_sha256 TEXT NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  payload_sha3_256 TEXT NOT NULL CHECK (payload_sha3_256 ~ '^[0-9a-f]{64}$'),
  l1_invariants_passed BOOLEAN NOT NULL DEFAULT FALSE,
  snapshot_json JSONB NOT NULL CHECK (jsonb_typeof(snapshot_json) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS twin_short_links (
  short_slug TEXT PRIMARY KEY CHECK (short_slug ~ '^[A-Za-z0-9_-]{4,64}$'),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  key_id TEXT NOT NULL REFERENCES twin_keys(key_id) ON DELETE CASCADE,
  target_commit_id TEXT REFERENCES twin_commits(commit_id) ON DELETE SET NULL,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (
    visibility IN ('private', 'public_demo', 'public_verified')
  ),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attestation_seals (
  seal_id TEXT PRIMARY KEY CHECK (length(btrim(seal_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  key_id TEXT NOT NULL REFERENCES twin_keys(key_id) ON DELETE RESTRICT,
  commit_id TEXT NOT NULL REFERENCES twin_commits(commit_id) ON DELETE RESTRICT,
  claim_standard TEXT NOT NULL DEFAULT 'ISO-14021-Self-Declared' CHECK (
    claim_standard = 'ISO-14021-Self-Declared'
  ),
  declarant_display_name TEXT NOT NULL CHECK (length(btrim(declarant_display_name)) > 0),
  technical_registry_code TEXT NOT NULL CHECK (length(btrim(technical_registry_code)) > 0),
  payload_sha256 TEXT NOT NULL UNIQUE CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  ed25519_signature_hex TEXT CHECK (
    ed25519_signature_hex IS NULL OR ed25519_signature_hex ~ '^[0-9a-f]{128}$'
  ),
  ed25519_public_key_hex TEXT CHECK (
    ed25519_public_key_hex IS NULL OR ed25519_public_key_hex ~ '^[0-9a-f]{64}$'
  ),
  signature_provenance TEXT NOT NULL DEFAULT 'native_ed25519' CHECK (
    signature_provenance IN ('native_ed25519', 'legacy_custody_countersigned')
  ),
  verification_path TEXT NOT NULL CHECK (length(btrim(verification_path)) > 0),
  visibility TEXT NOT NULL DEFAULT 'public_verified' CHECK (
    visibility IN ('private_workspace', 'public_verified')
  ),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS licenses_entitlements (
  entitlement_id TEXT PRIMARY KEY CHECK (length(btrim(entitlement_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  account_id TEXT NOT NULL CHECK (length(btrim(account_id)) > 0),
  sku_code TEXT NOT NULL CHECK (length(btrim(sku_code)) > 0),
  plan_tier TEXT NOT NULL CHECK (
    plan_tier IN ('free_local', 'pro', 'enterprise', 'addon_seal', 'addon_course')
  ),
  billing_interval TEXT NOT NULL CHECK (
    billing_interval IN ('none', 'monthly', 'annual', 'one_time', 'contract')
  ),
  status TEXT NOT NULL CHECK (
    status IN ('active', 'trialing', 'past_due', 'canceled', 'revoked_chargeback')
  ),
  cloud_projects_limit INTEGER CHECK (cloud_projects_limit IS NULL OR cloud_projects_limit >= 0),
  max_seats INTEGER CHECK (max_seats IS NULL OR max_seats >= 1),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS billing_orders (
  order_id TEXT PRIMARY KEY CHECK (length(btrim(order_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  buyer_account_pseudonym TEXT NOT NULL CHECK (length(btrim(buyer_account_pseudonym)) > 0),
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'mercado_pago')),
  provider_payment_id TEXT NOT NULL CHECK (length(btrim(provider_payment_id)) > 0),
  provider_event_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) >= 8),
  sku_code TEXT NOT NULL CHECK (length(btrim(sku_code)) > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('card', 'pix', 'boleto', 'invoice')),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency IN ('BRL', 'USD')),
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'failed', 'refunded', 'chargeback')),
  fiscal_retention_until TIMESTAMPTZ NOT NULL,
  anonymized_tax_hash TEXT CHECK (anonymized_tax_hash IS NULL OR anonymized_tax_hash ~ '^[0-9a-f]{64}$'),
  fiscal_anonymized BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS prize_bounties (
  bounty_id TEXT PRIMARY KEY CHECK (length(btrim(bounty_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
  scope_summary TEXT NOT NULL CHECK (length(btrim(scope_summary)) > 0),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
  gross_prize_cents BIGINT NOT NULL CHECK (gross_prize_cents > 0),
  modeler_share_bps INTEGER NOT NULL DEFAULT 8000 CHECK (modeler_share_bps = 8000),
  originator_share_bps INTEGER NOT NULL DEFAULT 1500 CHECK (originator_share_bps = 1500),
  ngo_share_bps INTEGER NOT NULL DEFAULT 500 CHECK (ngo_share_bps = 500),
  platform_fee_bps INTEGER NOT NULL DEFAULT 0 CHECK (platform_fee_bps = 0),
  status TEXT NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'in_blind_review', 'review_locked', 'settled', 'canceled')
  ),
  review_locked BOOLEAN NOT NULL DEFAULT FALSE,
  stripe_transfer_group TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  settled_at TIMESTAMPTZ,
  CONSTRAINT prize_bounties_exact_80155_split CHECK (
    modeler_share_bps + originator_share_bps + ngo_share_bps + platform_fee_bps = 10000
  )
);

CREATE TABLE IF NOT EXISTS prize_submissions_sealed (
  submission_id TEXT PRIMARY KEY CHECK (length(btrim(submission_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  bounty_id TEXT NOT NULL REFERENCES prize_bounties(bounty_id) ON DELETE CASCADE,
  blind_alias TEXT NOT NULL CHECK (length(btrim(blind_alias)) > 0),
  deliverable_title TEXT NOT NULL CHECK (length(btrim(deliverable_title)) > 0),
  sanitized_payload_json JSONB NOT NULL CHECK (jsonb_typeof(sanitized_payload_json) = 'object'),
  sanitized_artifact_sha256 TEXT NOT NULL CHECK (sanitized_artifact_sha256 ~ '^[0-9a-f]{64}$'),
  l1_invariants_passed BOOLEAN NOT NULL DEFAULT FALSE,
  sealed_author_id TEXT NOT NULL CHECK (length(btrim(sealed_author_id)) > 0),
  sealed_author_ciphertext TEXT NOT NULL CHECK (length(btrim(sealed_author_ciphertext)) > 0),
  sealed_connect_account_id TEXT CHECK (
    sealed_connect_account_id IS NULL OR sealed_connect_account_id ~ '^acct_[A-Za-z0-9]{8,}$'
  ),
  originator_key_id TEXT REFERENCES twin_keys(key_id) ON DELETE SET NULL,
  rt_verdict TEXT NOT NULL DEFAULT 'pending' CHECK (
    rt_verdict IN ('pending', 'approved_on_path', 'approved_supporting', 'rejected')
  ),
  rt_verified_ecbt_cents BIGINT CHECK (rt_verified_ecbt_cents IS NULL OR rt_verified_ecbt_cents >= 0),
  identity_revealed BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (bounty_id, blind_alias)
);

CREATE TABLE IF NOT EXISTS verified_ngos (
  ngo_id TEXT PRIMARY KEY CHECK (length(btrim(ngo_id)) > 0),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  legal_name TEXT NOT NULL CHECK (length(btrim(legal_name)) > 0),
  cnpj_hash TEXT NOT NULL UNIQUE CHECK (cnpj_hash ~ '^[0-9a-f]{64}$'),
  country_code TEXT NOT NULL DEFAULT 'BR' CHECK (country_code ~ '^[A-Z]{2}$'),
  stripe_connect_account_id TEXT NOT NULL CHECK (stripe_connect_account_id ~ '^acct_[A-Za-z0-9]{8,}$'),
  kyc_charges_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  kyc_payouts_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'suspended')
  ),
  open_source_repo_url TEXT NOT NULL CHECK (open_source_repo_url ~ '^https://'),
  verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS prize_payout_ledger (
  payout_id TEXT PRIMARY KEY CHECK (length(btrim(payout_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  bounty_id TEXT NOT NULL REFERENCES prize_bounties(bounty_id) ON DELETE RESTRICT,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('modeler', 'originator', 'ngo')),
  recipient_account_id TEXT NOT NULL CHECK (length(btrim(recipient_account_id)) > 0),
  ngo_id TEXT REFERENCES verified_ngos(ngo_id) ON DELETE RESTRICT,
  stripe_destination_account_id TEXT NOT NULL CHECK (
    stripe_destination_account_id ~ '^acct_[A-Za-z0-9]{8,}$'
  ),
  stripe_transfer_group TEXT NOT NULL CHECK (length(btrim(stripe_transfer_group)) > 0),
  stripe_transfer_id TEXT,
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) >= 8),
  currency TEXT NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
  amount_cents BIGINT NOT NULL CHECK (amount_cents > 0),
  application_fee_cents BIGINT NOT NULL DEFAULT 0 CHECK (application_fee_cents = 0),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (
    status IN ('planned', 'dispatched', 'paid', 'reversed', 'kyc_blocked')
  ),
  settlement_receipt_sha256 TEXT NOT NULL CHECK (settlement_receipt_sha256 ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT prize_payout_ngo_consistency CHECK (
    (recipient_role = 'ngo') = (ngo_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS audit_hash_chain (
  event_id TEXT PRIMARY KEY CHECK (length(btrim(event_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  sequence_no BIGINT NOT NULL CHECK (sequence_no >= 1),
  actor_pseudonym TEXT NOT NULL CHECK (length(btrim(actor_pseudonym)) > 0),
  event_type TEXT NOT NULL CHECK (length(btrim(event_type)) > 0),
  resource_table TEXT NOT NULL CHECK (length(btrim(resource_table)) > 0),
  resource_id TEXT NOT NULL CHECK (length(btrim(resource_id)) > 0),
  payload_digest_sha256 TEXT NOT NULL CHECK (payload_digest_sha256 ~ '^[0-9a-f]{64}$'),
  prev_entry_sha256 TEXT NOT NULL CHECK (prev_entry_sha256 ~ '^[0-9a-f]{64}$'),
  entry_sha256 TEXT NOT NULL UNIQUE CHECK (entry_sha256 ~ '^[0-9a-f]{64}$'),
  crypto_shred_key_id TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, sequence_no)
);

CREATE TABLE IF NOT EXISTS gdpr_erasure_requests (
  erasure_request_id TEXT PRIMARY KEY CHECK (length(btrim(erasure_request_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  subject_pseudonym TEXT NOT NULL CHECK (length(btrim(subject_pseudonym)) > 0),
  workspace_dissolution_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  successor_owner_pseudonym TEXT,
  legal_framework TEXT NOT NULL DEFAULT 'LGPD_ART18_GDPR_ART17' CHECK (
    legal_framework IN ('LGPD_ART18_GDPR_ART17', 'LGPD_ART18_VI_CTN_5Y_FISCAL_CARVEOUT')
  ),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'shredded_and_anonymized', 'verified_zero_residue')
  ),
  shredded_key_id TEXT NOT NULL CHECK (length(btrim(shredded_key_id)) > 0),
  fiscal_retention_until TIMESTAMPTZ NOT NULL,
  affected_tables TEXT[] NOT NULL CHECK (cardinality(affected_tables) >= 1),
  preserved_audit_chain_intact BOOLEAN NOT NULL DEFAULT TRUE,
  erasure_receipt_sha256 TEXT NOT NULL UNIQUE CHECK (erasure_receipt_sha256 ~ '^[0-9a-f]{64}$'),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMPTZ
);

-- ============================================================================
-- AT-149 + AT-151 Operational Deltas (20 <= 20 Total Production Ceiling)
-- ============================================================================

CREATE TABLE IF NOT EXISTS rt_credentials (
  credential_id TEXT PRIMARY KEY CHECK (length(btrim(credential_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  account_pseudonym TEXT NOT NULL CHECK (length(btrim(account_pseudonym)) > 0),
  council_type TEXT NOT NULL CHECK (
    council_type IN ('CREA', 'CRQ', 'CFT', 'CAU', 'CRBIO', 'CRMV', 'CRN')
  ),
  council_uf TEXT NOT NULL CHECK (council_uf ~ '^[A-Z]{2}$'),
  registry_number_hash TEXT NOT NULL CHECK (registry_number_hash ~ '^[0-9a-f]{64}$'),
  art_trt_rrt_reference TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'suspended', 'expired')
  ),
  human_judgment_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (workspace_id, council_type, council_uf, registry_number_hash),
  CONSTRAINT rt_credentials_verified_for_human_judgment CHECK (
    NOT human_judgment_eligible OR verification_status = 'verified'
  )
);

CREATE TABLE IF NOT EXISTS consent_ledger (
  consent_id TEXT PRIMARY KEY CHECK (length(btrim(consent_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  subject_pseudonym TEXT NOT NULL CHECK (length(btrim(subject_pseudonym)) > 0),
  consent_category TEXT NOT NULL CHECK (
    consent_category IN (
      'terms_of_service',
      'privacy_policy',
      'cookies_essential',
      'cookies_analytics',
      'marketing_ads',
      'dpa_enterprise'
    )
  ),
  policy_version TEXT NOT NULL CHECK (length(btrim(policy_version)) > 0),
  policy_digest_sha256 TEXT NOT NULL CHECK (policy_digest_sha256 ~ '^[0-9a-f]{64}$'),
  decision TEXT NOT NULL CHECK (decision IN ('granted', 'revoked')),
  ip_hash_sha256 TEXT NOT NULL CHECK (ip_hash_sha256 ~ '^[0-9a-f]{64}$'),
  user_agent_hash_sha256 TEXT NOT NULL CHECK (user_agent_hash_sha256 ~ '^[0-9a-f]{64}$'),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS client_api_keys (
  api_key_id TEXT PRIMARY KEY CHECK (length(btrim(api_key_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  owner_pseudonym TEXT NOT NULL CHECK (length(btrim(owner_pseudonym)) > 0),
  key_prefix TEXT NOT NULL CHECK (key_prefix ~ '^[a-z0-9_]{4,24}$'),
  key_hash_sha256 TEXT NOT NULL UNIQUE CHECK (key_hash_sha256 ~ '^[0-9a-f]{64}$'),
  allowed_scopes TEXT[] NOT NULL CHECK (cardinality(allowed_scopes) >= 1),
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'rotated', 'expired', 'revoked_manual', 'revoked_secret_scanning')
  ),
  revoked_reason TEXT,
  secret_scanner_provider TEXT CHECK (
    secret_scanner_provider IS NULL OR secret_scanner_provider IN ('gitlab', 'github', 'internal')
  ),
  last_used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS nfse_dispatch_queue (
  dispatch_id TEXT PRIMARY KEY CHECK (length(btrim(dispatch_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL REFERENCES billing_orders(order_id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(btrim(idempotency_key)) >= 8),
  revenue_category TEXT NOT NULL CHECK (
    revenue_category IN (
      'license_subscription',
      'iso14021_seal',
      'course_one_time',
      'marketplace_fee'
    )
  ),
  rps_series TEXT NOT NULL DEFAULT 'ECBT1' CHECK (length(btrim(rps_series)) > 0),
  rps_number BIGINT NOT NULL CHECK (rps_number > 0),
  gross_service_cents BIGINT NOT NULL CHECK (gross_service_cents > 0),
  iss_rate_bps INTEGER NOT NULL DEFAULT 200 CHECK (iss_rate_bps >= 0 AND iss_rate_bps <= 500),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'dispatched', 'authorized', 'rejected', 'dlq_manual_review')
  ),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1),
  nfse_protocol_number TEXT,
  fiscal_xml_sha256 TEXT CHECK (fiscal_xml_sha256 IS NULL OR fiscal_xml_sha256 ~ '^[0-9a-f]{64}$'),
  last_error_code TEXT,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (rps_series, rps_number)
);

CREATE TABLE IF NOT EXISTS field_collect_sessions (
  session_id TEXT PRIMARY KEY CHECK (length(btrim(session_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  key_id TEXT NOT NULL REFERENCES twin_keys(key_id) ON DELETE CASCADE,
  link_token_hash_sha256 TEXT NOT NULL UNIQUE CHECK (link_token_hash_sha256 ~ '^[0-9a-f]{64}$'),
  campaign_code TEXT NOT NULL CHECK (length(btrim(campaign_code)) > 0),
  collector_label TEXT NOT NULL CHECK (length(btrim(collector_label)) > 0),
  gps_lat_e6 INTEGER CHECK (gps_lat_e6 IS NULL OR (gps_lat_e6 >= -90000000 AND gps_lat_e6 <= 90000000)),
  gps_lon_e6 INTEGER CHECK (gps_lon_e6 IS NULL OR (gps_lon_e6 >= -180000000 AND gps_lon_e6 <= 180000000)),
  photo_evidence_sha256 TEXT CHECK (
    photo_evidence_sha256 IS NULL OR photo_evidence_sha256 ~ '^[0-9a-f]{64}$'
  ),
  measurements_json JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(measurements_json) = 'object'),
  rt_review_status TEXT NOT NULL DEFAULT 'awaiting_rt_review' CHECK (
    rt_review_status IN ('awaiting_rt_review', 'approved_by_rt', 'rejected_by_rt', 'expired_unsubmitted')
  ),
  reviewed_by_credential_id TEXT REFERENCES rt_credentials(credential_id) ON DELETE RESTRICT,
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT field_collect_approved_requires_rt_credential CHECK (
    rt_review_status <> 'approved_by_rt' OR reviewed_by_credential_id IS NOT NULL
  )
);

CREATE TABLE IF NOT EXISTS course_declarations (
  declaration_id TEXT PRIMARY KEY CHECK (length(btrim(declaration_id)) > 0),
  workspace_id TEXT NOT NULL REFERENCES workspaces(workspace_id) ON DELETE CASCADE,
  learner_pseudonym TEXT NOT NULL CHECK (length(btrim(learner_pseudonym)) > 0),
  course_sku_code TEXT NOT NULL CHECK (
    course_sku_code IN (
      'course_excel_ambiental',
      'course_python_geo',
      'course_bi_esg',
      'course_corporate_ai_consulting'
    )
  ),
  verification_code TEXT NOT NULL UNIQUE CHECK (verification_code ~ '^[A-Za-z0-9_-]{8,64}$'),
  completion_digest_sha256 TEXT NOT NULL UNIQUE CHECK (completion_digest_sha256 ~ '^[0-9a-f]{64}$'),
  workload_hours INTEGER NOT NULL CHECK (workload_hours > 0 AND workload_hours <= 500),
  visibility TEXT NOT NULL DEFAULT 'public_verified' CHECK (
    visibility IN ('private_workspace', 'public_verified')
  ),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMPTZ
);
