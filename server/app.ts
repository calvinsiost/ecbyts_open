// AGPL-3.0-only — Pure Web-Standard HTTP router for ecbyts-zero local backend (AT-090, AT-093, AT-096, AT-150).

import {
  createHash,
  createHmac,
  createPublicKey,
  randomBytes,
  timingSafeEqual,
  verify as cryptoVerify,
  type JsonWebKey,
} from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ProjectRaciMatrix,
  RtTechnicalDecisionRecord,
  SelfDeclarationSeal,
  TwinProjectSnapshot,
  VerticalDomainId,
} from '../src/contracts/types.ts';
import type {
  ConsultingIntakeInput,
  PersistedProfessionalProfile,
  PersistedProjectCollaborationMessage,
  PersistedProjectCollaboratorInvite,
  PersistedServerShortLinkRecord,
  PersistedServerlessBillingOrder,
  ProfessionalCouncilScheme,
  ProfessionalProfileRoleId,
  ZeroDatabase,
} from './database.ts';
import {
  CSRF_COOKIE_NAME,
  DEFAULT_MCP_TOKEN_TTL_SECONDS,
  DEFAULT_ORGANIZATION_ID,
  DEFAULT_SESSION_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  authenticateRequestWithSource,
  extractBearerToken,
  extractSessionCookieToken,
  getAllowedMcpScopesForRole,
  isAllowedOAuthRedirectUri,
  isProductionRuntimeEnv,
  isProductionSelfIssuableRole,
  isSelfIssuableRole,
  isValidAgentId,
  isValidEmail,
  isValidMcpPrivilegeScope,
  isValidOrganizationId,
  isValidUserRole,
  issueOAuthEnvelopeToken,
  issueSignedToken,
  normalizeEmail,
  parseCookieHeader,
  resolveSigningKey,
  verifyOAuthEnvelopeToken,
  verifyPkceS256,
  verifySignedToken,
  verifySupabaseHs256Jwt,
  type McpTokenPayload,
  type UserRole,
  type UserSessionTokenPayload,
} from './auth.ts';
import { RECOMMENDED_SECURITY_HEADERS } from '../src/domain/releaseSecurityAuditGate.ts';
import { canonicalSnapshotDigest, evaluatePhysicalInvariantsL1 } from '../src/domain/index.ts';
import { hasSyntheticDemoContamination } from '../src/domain/universalCartridgeRuntime.ts';
import {
  SUPPORTED_PUBLIC_LOCALES,
  generateLlmsTxt,
  generateSitemapXml,
  generateWellKnownAgentCardJson,
  normalizeOpenGraphFooterLogoSpacing,
  renderPublicPageOpenGraphSvg,
  type PublicLocale,
} from '../src/domain/publicSurfacesSeoRouter.ts';
import { renderLandingPageHtml } from '../src/domain/landingPageEngine.ts';
import {
  CONAMA_CETESB_SUBSTANCES_CATALOG,
  renderFreeEnvironmentalToolHtml,
  renderFreeEnvironmentalToolsHubHtml,
  resolveFreeEnvironmentalToolRoute,
} from '../src/domain/freeEnvironmentalToolsEngine.ts';
import {
  FORMAL_LEAN4_KERNEL_VERSION,
  FORMAL_LEAN4_MODULE_ATTESTATIONS,
} from '../src/domain/formalLean4Attestations.ts';
import {
  FREE_VERIFICATION_LIBRARIES_CATALOG,
  buildFreeLibraryDownloadPayload,
} from '../src/domain/freeVerificationLibrariesCatalog.ts';
import {
  probeLean4RuntimeStatus,
  verifyLean4SourceWithRealKernel,
} from './lean4KernelRunner.ts';
import { SHOWCASE_CASES_CATALOG } from '../src/domain/showcaseCasesAndSystemicLens.ts';
import { FIRST_AI_LESSON, FIRST_AI_VIDEO_EMBED, matchesPublicAiLessonLink } from '../src/domain/publicAiTrainingLesson.ts';
import { renderFaqPageHtml } from '../src/domain/faqAndGlossaryEngine.ts';
import {
  buildOpenApi31Spec,
  generateLlmsFullTxt,
  generateStarterTemplate,
  renderApiDocsHtml,
  renderDocsHubHtml,
  renderReferencesHtml,
  type StarterTemplateKind,
} from '../src/domain/docsThreeLayersEngine.ts';
import {
  ECBT_LEAN4_OBJECTIVE_PRESETS,
  compileEcbtKeyToLean4Objective,
  type EcbtLean4CandidateProposal,
  type RlRtObjectiveMandateInput,
} from '../src/domain/ecbtToLean4ObjectiveEngine.ts';
import {
  computeDynamicComplexitySealQuote,
  type RaciStakeholderId,
} from '../src/domain/raciAndRtDecisionGovernanceEngine.ts';
import { DEFAULT_CONTAMINATED_SITES_PRESET } from '../src/domain/bootDefaultPreset.ts';
import { blindSpotPublication, checkBlindSpotAvailability, historicalViewerCsp } from './historicalBlindSpot.ts';
import {
  PROMETHEUS_LOCAL_APP_COEP_HEADER,
  PROMETHEUS_LOCAL_APP_COOP_HEADER,
  applyPrometheusLocalAppCsp,
  isPrometheusLocalAppRoute,
} from '../src/domain/prometheusLocalRuntimeEngine.ts';
import {
  renderNotFoundPageHtml,
  renderHistoricalModelNotice,
  resolveCommercialOrLegalPage,
} from '../src/domain/commercialAndLegalPagesEngine.ts';
import {
  CLICK_ATTRIBUTION_SESSION_KEY,
  CONSENT_BANNER_CSS,
  CONSENT_BANNER_HTML,
  CONSENT_MODE_V2_STORAGE_KEY,
  DEFAULT_GOOGLE_ADS_TAG_ID,
  buildGoogleAdsInlineInitJs,
  buildGoogleAdsSpaStaticHeadJs,
  buildLocalizedConsentBannerHtml,
  buildSurgicalHtmlContentSecurityPolicy,
  injectGoogleAdsHeadTags,
} from '../src/domain/googleAdsConsentAndSeoEngine.ts';
import {
  ADVERTISING_CONSENT_POLICY_VERSION,
  INDEXNOW_KEY_PATH,
  INDEXNOW_PUBLIC_KEY,
  dispatchOpenAiCapiServerEvent,
  extractRawOpprefFromQueryString,
  sanitizeStrictOpprefToken,
  type AdvertisingConsentDecision,
} from '../src/domain/openaiAdsCapiEngine.ts';
import {
  ALL_NEWS_ARTICLES_CATALOG,
  renderNewsArticleHtml,
  renderNewsIndexHtml,
  resolveLegacyNewsRedirectPath,
  resolveOpenGraphCardSvg,
} from '../src/domain/newsBlogAndOpenGraphEngine.ts';
import {
  admitNewsArticleCandidate,
  type NewsArticleAdversarialAudit,
  type NewsArticleClaimTarget,
} from '../src/domain/newsAdversarialClaimGate.ts';
import {
  isValidRtReviewerRegistryCode,
  sanitizeAndBlindSubmission,
  settleBlindPrizePool,
  type RawModelerSubmissionInput,
  type RtBlindReviewDecision,
  type SealedModelerIdentityRecord,
  type ServicePrizeRequest,
} from '../src/domain/blindPrizePoolMonetizationEngine.ts';
import {
  generateExcelAddinManifestXml,
  generateExcelCustomFunctionsJson,
} from '../src/domain/excelAddinAndCliEngine.ts';
import {
  calculateProRataAdjustmentCents,
  planSelfServiceCancellation,
} from '../src/domain/revenueFiscalLiveAdapters.ts';
import {
  DEFAULT_EDGE_WAF_POLICIES,
  buildPublicStatusPageSnapshot,
} from '../src/domain/edgeReliabilityAndSecurityOps.ts';
import {
  TECHNICAL_RESPONSIBILITY_BOUNDARY_PT_BR,
  buildSanitizedInAppSupportTicket,
  generatePwaWebManifestJson,
} from '../src/domain/fieldPwaSupportAndLegalShield.ts';
import {
  HOMOLOGATION_CORE_JOURNEY_CATALOG,
} from '../src/domain/drDrillAndHomologationRunner.ts';
import {
  DEFAULT_MCP_CALLER_SCOPES,
  ECBYTS_MCP_TOOLS_CATALOG,
  MCP_PRIVILEGE_SCOPES,
  createEcbytsMcpServer,
  type McpPrivilegeScope,
} from '../src/domain/mcpServerRegistry.ts';
import { VERTICAL_PRESETS } from '../src/domain/sampleProjects.ts';
import {
  SHORT_LINK_MAX_BRANCH_LENGTH,
  SHORT_LINK_MAX_TAG_LENGTH,
  SHORT_LINK_MAX_TITLE_LENGTH,
  buildShareQrSpec,
  computeNgoProportionalWeights,
  createExplicitDevDemoNgoFixtures,
  createShortLinkStore,
  registerShortLinkInStore,
  resolveShortLinkFromStore,
  type EnvironmentalNgoProfile,
} from '../src/domain/ngoSponsorshipAndShortLinkEngine.ts';
import {
  CANONICAL_BILLING_SKUS,
  buildStripeConnect80155Transfers,
  planAndExecuteGdprErasure,
  type GdprUserPiiRecord,
} from '../src/domain/stripeConnectSplitAndGdprEngine.ts';
import {
  verifyMercadoPagoWebhookSignature,
  verifyStripeWebhookSignature,
} from '../src/domain/paymentsWebhookIdempotency.ts';
import {
  ALLOWED_CLIENT_ERROR_CODE_SET,
  classifyZeroPiiErrorCode,
  normalizeUtmSourceToken,
  normalizeZeroPiiTelemetryStepOrFriction,
  sanitizeAnonJourneyId,
  sanitizeTelemetryBuildHash,
  sanitizeTelemetryRoutePath,
  sanitizeTelemetryTargetToken,
  sanitizeViewportBucket,
  sanitizeZeroPiiClientErrorCode,
  sanitizeZeroPiiTelemetryText,
  summarizeOperationalTelemetry,
  type PersistedServerlessTelemetryEvent,
  type ZeroPiiClientErrorCode,
} from '../src/domain/zeroPiiTelemetryAndFunnelEngine.ts';
import {
  convertLegacySupabaseModelToTwinSnapshot,
  shouldImportLegacySnapshot,
  type LegacySupabaseModelRow,
} from '../src/domain/legacySupabaseModelImport.ts';
import {
  AUTH_MAX_JSON_BODY_BYTES,
  DEFAULT_MAX_JSON_BODY_BYTES,
  GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
  GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR,
  MIN_PASSWORD_LENGTH,
  buildHardenedSessionCookieHeader,
  buildLogoutClearCookieHeader,
  createAuthSessionRegistry,
  createLoginRateLimitStore,
  evaluateLoginRateLimit,
  evaluateProductionSecurityPosture,
  generateCsrfToken,
  hashPasswordWebCrypto,
  issueRotatingSessionPair,
  listActiveUserSessions,
  parsePbkdf2PasswordHash,
  recordLoginAttempt,
  revokeSingleSession,
  rotateRefreshToken,
  validateOriginAndCsrf,
  validatePasswordStrength,
  validateRequestBodySizeBytes,
  verifyPasswordWebCrypto,
  type AuthSessionRecord,
  type AuthSessionRegistry,
  type AuthSessionRole,
} from '../src/domain/ecbytsAuthLoginAndHardeningEngine.ts';
import {
  buildOtpAuthUri,
  encodeBase32,
  evaluateStepUp2faRequirement,
  verifyTotpCode,
} from '../src/domain/twoFactorAuthStepUpEngine.ts';
import {
  handleEcbtSmallChatRequest,
  handleEcbtSmallHealthRequest,
} from './ecbtSmallBridge.ts';
import {
  dispatchTransactionalEmail,
  isTransactionalEmailConfigured,
} from './transactionalEmail.ts';
import { validateCnpj, validateCpf } from '../src/domain/nfseFiscalFatorR.ts';

type ScopedDatabase = ZeroDatabase & {
  saveProject(snapshot: TwinProjectSnapshot, ownerEmail?: string, organizationId?: string): Promise<void>;
  listProjects(organizationId?: string): Promise<readonly TwinProjectSnapshot[]>;
  getProject(projectId: string, organizationId?: string): Promise<TwinProjectSnapshot | null>;
  saveSeal(
    seal: SelfDeclarationSeal,
    organizationId?: string,
  ): Promise<void | { readonly saved: boolean; readonly conflictCrossTenant: boolean }>;
  createConsultingIntake(input: ConsultingIntakeInput, organizationId?: string): Promise<{ intakeId: string }>;
  exportSubjectData(email: string, organizationId?: string): Promise<{
    subjectEmail: string;
    exportedAtIso: string;
    consultingIntakes: readonly Record<string, unknown>[];
    auditEvents: readonly Record<string, unknown>[];
  }>;
  getMcpIdempotencyReply?(
    cacheKey: string,
    organizationId?: string,
  ): Promise<{ status: number; bodyText: string } | null>;
  saveMcpIdempotencyReply?(
    cacheKey: string,
    agentId: string,
    status: number,
    bodyText: string,
    organizationId?: string,
  ): Promise<void>;
  queryAsTenantForTest?<T = Record<string, unknown>>(
    organizationId: string | null,
    sql: string,
    params?: unknown[],
  ): Promise<readonly T[]>;
};

const PUBLIC_DEMO_MCP_ORG_ID = 'public-demo' as const;
const MAX_TENANT_MCP_SERVERS = 256;
const TENANT_MCP_SERVERS = new Map<string, ReturnType<typeof createEcbytsMcpServer>>();
const PRESET_PROJECT_IDS: ReadonlySet<string> = new Set(
  Object.values(VERTICAL_PRESETS).map((snap) => snap.projectId),
);

function getOrCreateTenantMcpServer(
  organizationId: string,
): ReturnType<typeof createEcbytsMcpServer> {
  const key = organizationId.trim().length > 0 ? organizationId.trim() : PUBLIC_DEMO_MCP_ORG_ID;
  const existing = TENANT_MCP_SERVERS.get(key);
  if (existing !== undefined) {
    return existing;
  }
  if (TENANT_MCP_SERVERS.size >= MAX_TENANT_MCP_SERVERS) {
    for (const candidateKey of TENANT_MCP_SERVERS.keys()) {
      if (candidateKey !== PUBLIC_DEMO_MCP_ORG_ID) {
        TENANT_MCP_SERVERS.delete(candidateKey);
        break;
      }
    }
  }
  const created = createEcbytsMcpServer();
  TENANT_MCP_SERVERS.set(key, created);
  return created;
}

async function resolveTenantMcpServerForOrg(
  organizationId: string,
  scopedDb: ScopedDatabase | undefined,
): Promise<{
  readonly server: ReturnType<typeof createEcbytsMcpServer>;
  readonly dbProjectIds: ReadonlySet<string>;
}> {
  const cleanOrg = organizationId.trim();
  if (cleanOrg.length === 0 || cleanOrg === PUBLIC_DEMO_MCP_ORG_ID) {
    return {
      server: getOrCreateTenantMcpServer(PUBLIC_DEMO_MCP_ORG_ID),
      dbProjectIds: new Set<string>(),
    };
  }
  if (typeof scopedDb?.listProjects !== 'function') {
    return {
      server: getOrCreateTenantMcpServer(cleanOrg),
      dbProjectIds: new Set<string>(),
    };
  }
  const dbProjects = await scopedDb.listProjects(cleanOrg);
  if (dbProjects.length === 0) {
    return {
      server: getOrCreateTenantMcpServer(cleanOrg),
      dbProjectIds: new Set<string>(),
    };
  }

  const dbProjectIds = new Set<string>(dbProjects.map((p) => p.projectId));
  const existing = TENANT_MCP_SERVERS.get(cleanOrg);
  const mergedSnapshots: Record<string, TwinProjectSnapshot> = {};

  // 1) Custom tenant DB projects first so snapshotsByProjectId includes them without
  //    hijacking canonical projectIdByVertical preset resolution for generic vertical queries.
  for (const proj of dbProjects) {
    if (!PRESET_PROJECT_IDS.has(proj.projectId)) {
      mergedSnapshots[proj.projectId] = proj;
    }
  }
  // 2) Canonical presets (preserving vertical -> preset mapping).
  for (const [k, snap] of Object.entries(VERTICAL_PRESETS)) {
    mergedSnapshots[k] = snap;
  }
  // 3) Preserve any in-memory-only tenant mutations not yet stored in DB.
  if (existing !== undefined) {
    for (const pid of existing.listTwinProjectIds()) {
      if (!dbProjectIds.has(pid)) {
        const snap = existing.getTwinSnapshot(pid);
        if (snap !== undefined) {
          mergedSnapshots[pid] = snap;
        }
      }
    }
  }
  // 4) DB projects whose projectId matches a preset always override static presets.
  for (const proj of dbProjects) {
    if (PRESET_PROJECT_IDS.has(proj.projectId)) {
      mergedSnapshots[proj.projectId] = proj;
    }
  }

  const hydrated = createEcbytsMcpServer({ initialSnapshots: mergedSnapshots });
  if (!TENANT_MCP_SERVERS.has(cleanOrg) && TENANT_MCP_SERVERS.size >= MAX_TENANT_MCP_SERVERS) {
    for (const candidateKey of TENANT_MCP_SERVERS.keys()) {
      if (candidateKey !== PUBLIC_DEMO_MCP_ORG_ID) {
        TENANT_MCP_SERVERS.delete(candidateKey);
        break;
      }
    }
  }
  TENANT_MCP_SERVERS.set(cleanOrg, hydrated);
  return { server: hydrated, dbProjectIds };
}

function deriveMcpTokenKey(payload: McpTokenPayload, rawToken: string): string {
  if (typeof payload.jti === 'string' && payload.jti.trim().length > 0) {
    return payload.jti.trim();
  }
  return `sha_${createHash('sha256').update(rawToken, 'utf8').digest('hex').slice(0, 32)}`;
}

const MCP_IDEMPOTENCY_MAX_ENTRIES = 256;

interface CachedMcpIdempotentReply {
  readonly status: number;
  readonly bodyText: string;
}

interface RegisteredLocalAccount {
  readonly email: string;
  readonly accountId?: string;
  readonly organizationId: string;
  readonly role: UserRole;
  readonly passwordHash: string;
  readonly createdAtIso: string;
  readonly mfaSecretBase32?: string;
  readonly mfaLastAcceptedStep?: number;
}

interface ServerMfaEnrollmentRecord {
  readonly email: string;
  readonly organizationId: string;
  readonly mfaSecretBase32: string;
  readonly mfaLastAcceptedStep?: number;
}

const MAX_SERVER_USER_ACCOUNTS = 10_000;
const REGISTER_RATE_WINDOW_MS = 60_000;
const REGISTER_RATE_MAX_REQUESTS = 10;
const MAX_RATE_LIMIT_MAP_ENTRIES = 10_000;
const PRO_MONTHLY_ENTITLEMENT_TTL_MS = 32 * 86_400_000;
const PRO_ANNUAL_ENTITLEMENT_TTL_MS = 370 * 86_400_000;
const REFRESH_HASH_DOMAIN_PREFIX = 'ecbt-zero.refresh-token.sha256/1.0.0:';

const MCP_IDEMPOTENCY_CACHE = new Map<string, CachedMcpIdempotentReply>();
const SERVER_SHORT_LINK_STORE = createShortLinkStore({
  maxEntries: 10_000,
  serverSalt: process.env['ECBYTS_SHORT_LINK_SALT']?.trim() || randomBytes(16).toString('hex'),
});
const SHORT_LINK_MAX_BODY_BYTES = 16 * 1024;
const SHORT_LINK_RATE_WINDOW_MS = 60_000;
const SHORT_LINK_RATE_MAX_REQUESTS = 20;
const SERVER_SHORT_LINK_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();

const SERVER_LOGIN_RATE_LIMIT_STORE = createLoginRateLimitStore();
const SERVER_REGISTER_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();
const SERVER_PASSWORD_RESET_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();
const PASSWORD_RESET_RATE_WINDOW_MS = 60_000;
const PASSWORD_RESET_RATE_MAX_REQUESTS = 10;
const SERVER_LEAN4_COMPILE_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();
const LEAN4_COMPILE_RATE_WINDOW_MS = 60_000;
const LEAN4_COMPILE_RATE_MAX_REQUESTS = 30;
const SERVER_LEAN4_VERIFY_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();
const LEAN4_VERIFY_RATE_WINDOW_MS = 60_000;
const LEAN4_VERIFY_RATE_MAX_REQUESTS = 10;
const SERVER_FREE_LIBRARY_DOWNLOAD_RATE_MAP = new Map<string, { count: number; windowStartMs: number }>();
const FREE_LIBRARY_DOWNLOAD_RATE_WINDOW_MS = 60_000;
const FREE_LIBRARY_DOWNLOAD_RATE_MAX_REQUESTS = 30;
const ALLOWED_FREE_LIBRARY_FORMATS: ReadonlySet<string> = new Set(['json', 'csv', 'lean']);
const PINNED_R2_WASM_ORIGIN = 'https://pub-25f75f4db0d848d1b25668f72272a4b8.r2.dev' as const;
const PINNED_R2_WASM_BIN_BASE = `${PINNED_R2_WASM_ORIGIN}/lean4-wasm/v1` as const;

interface ServerBillingOrderState {
  readonly checkoutSessionId: string;
  readonly provider: 'stripe' | 'mercado_pago';
  readonly environmentMode: 'homolog' | 'production' | 'local_sandbox';
  readonly itemCode: string;
  readonly category: 'plan' | 'course' | 'seal' | 'community_support';
  readonly labelPtBr: string;
  readonly amountCents: number;
  readonly currency: 'BRL' | 'USD' | 'EUR';
  readonly customerEmail: string;
  readonly authenticatedBuyerEmail?: string | null;
  readonly guestCheckout?: boolean;
  readonly paidAtIso?: string | null;
  readonly organizationId: string;
  readonly idempotencyKey: string;
  readonly checkoutUrl: string | null;
  readonly status: 'pending' | 'paid' | 'refunded' | 'chargeback_hold' | 'failed';
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly lastWebhookEventId: string | null;
  readonly taxDocument?: string | null;
  readonly taxDocumentType?: 'CPF' | 'CNPJ' | null;
  readonly utm?: Readonly<Record<string, string>> | null;
  readonly consumedSealSha256?: string | null;
  readonly paymentMode?: 'subscription' | 'pix_one_time' | 'card_one_time';
  readonly stripeSubscriptionId?: string | null;
  readonly stripeCustomerId?: string | null;
  readonly subscriptionStatus?: 'active' | 'past_due' | 'canceled' | 'ended';
  readonly subscriptionCanceledAtIso?: string | null;
  readonly lastPaidInvoiceId?: string | null;
  readonly paidInvoiceIds?: readonly string[];
  readonly partialRefundCents?: number;
  readonly recipientHandle?: string | null;
  readonly supportNote?: string | null;
}

interface PendingWebhookReconciliationRecord {
  readonly dedupeKey: string;
  readonly provider: 'stripe' | 'mercado_pago';
  readonly eventId: string;
  readonly eventTypeOrAction: string;
  readonly sessionIdOrPreferenceId: string;
  readonly clientRefOrExternalRef: string;
  readonly stripeSubscriptionId: string;
  readonly stripeCustomerId: string;
  readonly stripeInvoiceId: string;
  readonly billingReason: string;
  readonly customerEmail: string;
  readonly candidateStatus: ServerBillingOrderState['status'];
  readonly allowSubscriptionRevokeFromPaid: boolean;
  readonly amountCents: number | null;
  readonly currencyUpper: string;
  readonly liveMode: boolean | null;
  readonly backfilledTax: {
    readonly taxDocument: string;
    readonly taxDocumentType: 'CPF' | 'CNPJ';
  } | null;
  readonly reconciliationStatus: 'unmatched_order_pending';
  readonly receivedAtIso: string;
}

interface ServerMcpTokenRecord {
  readonly jti: string;
  readonly agentId: string;
  readonly organizationId: string;
  readonly issuedByEmail: string;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly issuedAtIso: string;
  readonly expiresAtIso: string;
  revokedAtIso: string | null;
  revokedReason: string | null;
}

export interface ServerRuntimeMemoryState {
  readonly userAccounts: Map<string, RegisteredLocalAccount>;
  readonly mfaEnrollments: Map<string, ServerMfaEnrollmentRecord>;
  readonly passwordResetTokens: Map<
    string,
    {
      readonly email: string;
      readonly organizationId: string;
      readonly expiresAtMs: number;
      consumed: boolean;
    }
  >;
  readonly sessionRegistry: AuthSessionRegistry;
  readonly billingOrdersMap: Map<string, ServerBillingOrderState>;
  readonly billingByExternalRefMap: Map<string, string>;
  readonly billingBySubscriptionIdMap: Map<string, string>;
  readonly webhookProcessedEvents: Map<
    string,
    { readonly status: number; readonly payload: Record<string, unknown> }
  >;
  readonly webhookInFlightClaims: Map<string, number>;
  readonly webhookPendingReconciliations: Map<string, PendingWebhookReconciliationRecord>;
  readonly claimedSideEffectKeys: Set<string>;
  lastValidTelemetryMeasuredAtIso: string | null;
  readonly professionalProfiles: Map<string, PersistedProfessionalProfile>;
  readonly projectInvitesByHash: Map<string, PersistedProjectCollaboratorInvite>;
  readonly projectMessagesByProjectId: Map<string, PersistedProjectCollaborationMessage[]>;
  readonly revokedMcpTokenKeys: Set<string>;
  readonly mcpTokensByKey: Map<string, ServerMcpTokenRecord>;
}

export function createIsolatedServerRuntimeState(): ServerRuntimeMemoryState {
  return {
    userAccounts: new Map<string, RegisteredLocalAccount>(),
    mfaEnrollments: new Map<string, ServerMfaEnrollmentRecord>(),
    passwordResetTokens: new Map(),
    sessionRegistry: createAuthSessionRegistry(),
    billingOrdersMap: new Map<string, ServerBillingOrderState>(),
    billingByExternalRefMap: new Map<string, string>(),
    billingBySubscriptionIdMap: new Map<string, string>(),
    webhookProcessedEvents: new Map<
      string,
      { readonly status: number; readonly payload: Record<string, unknown> }
    >(),
    webhookInFlightClaims: new Map<string, number>(),
    webhookPendingReconciliations: new Map<string, PendingWebhookReconciliationRecord>(),
    claimedSideEffectKeys: new Set<string>(),
    lastValidTelemetryMeasuredAtIso: null,
    professionalProfiles: new Map<string, PersistedProfessionalProfile>(),
    projectInvitesByHash: new Map<string, PersistedProjectCollaboratorInvite>(),
    projectMessagesByProjectId: new Map<string, PersistedProjectCollaborationMessage[]>(),
    revokedMcpTokenKeys: new Set<string>(),
    mcpTokensByKey: new Map<string, ServerMcpTokenRecord>(),
  };
}

function upsertMemUserAccountLru(
  userAccounts: Map<string, RegisteredLocalAccount>,
  account: RegisteredLocalAccount,
): void {
  const key = normalizeEmail(account.email);
  if (userAccounts.has(key)) {
    userAccounts.delete(key);
  } else if (userAccounts.size >= MAX_SERVER_USER_ACCOUNTS) {
    const oldestKey = userAccounts.keys().next().value;
    if (oldestKey !== undefined) {
      userAccounts.delete(oldestKey);
    }
  }
  userAccounts.set(key, account);
}

function enforceRateLimitStoreBounds(): void {
  while (SERVER_LOGIN_RATE_LIMIT_STORE.byIp.size > MAX_RATE_LIMIT_MAP_ENTRIES) {
    const oldest = SERVER_LOGIN_RATE_LIMIT_STORE.byIp.keys().next().value;
    if (oldest === undefined) break;
    SERVER_LOGIN_RATE_LIMIT_STORE.byIp.delete(oldest);
  }
  while (SERVER_LOGIN_RATE_LIMIT_STORE.byAccount.size > MAX_RATE_LIMIT_MAP_ENTRIES) {
    const oldest = SERVER_LOGIN_RATE_LIMIT_STORE.byAccount.keys().next().value;
    if (oldest === undefined) break;
    SERVER_LOGIN_RATE_LIMIT_STORE.byAccount.delete(oldest);
  }
}

const DEFAULT_SERVER_MEMORY_STATE = createIsolatedServerRuntimeState();
const MAX_BILLING_LEDGER_ENTRIES = 10_000;

async function saveServerBillingOrder(
  order: ServerBillingOrderState,
  db: ZeroDatabase | undefined,
  memState: ServerRuntimeMemoryState,
  options?: { readonly throwOnDbError?: boolean; readonly skipPendingReconciliation?: boolean },
): Promise<void> {
  if (
    !memState.billingOrdersMap.has(order.checkoutSessionId) &&
    memState.billingOrdersMap.size >= MAX_BILLING_LEDGER_ENTRIES
  ) {
    const oldest = memState.billingOrdersMap.keys().next().value;
    if (oldest !== undefined) {
      memState.billingOrdersMap.delete(oldest);
    }
  }
  const previousInMem = memState.billingOrdersMap.get(order.checkoutSessionId);
  const frozen = Object.freeze(order);
  memState.billingOrdersMap.set(order.checkoutSessionId, frozen);
  memState.billingByExternalRefMap.set(order.idempotencyKey, order.checkoutSessionId);
  if (typeof order.stripeSubscriptionId === 'string' && order.stripeSubscriptionId.trim().length > 0) {
    memState.billingBySubscriptionIdMap.set(order.stripeSubscriptionId.trim(), order.checkoutSessionId);
  }
  if (db !== undefined && typeof db.saveServerlessBillingOrder === 'function') {
    if (options?.throwOnDbError === true) {
      try {
        await db.saveServerlessBillingOrder(frozen);
      } catch (err) {
        if (previousInMem !== undefined) {
          memState.billingOrdersMap.set(order.checkoutSessionId, previousInMem);
        } else {
          memState.billingOrdersMap.delete(order.checkoutSessionId);
        }
        throw err;
      }
    } else {
      await db.saveServerlessBillingOrder(frozen).catch(() => undefined);
    }
  }
  if (options?.skipPendingReconciliation !== true && db !== undefined) {
    await reconcilePendingWebhooksForOrder(frozen, db, memState).catch(() => undefined);
  }
}

function resolveMonotonicBillingStatus(
  currentStatus: ServerBillingOrderState['status'],
  candidateStatus: ServerBillingOrderState['status'],
  options?: { readonly allowSubscriptionRevokeFromPaid?: boolean },
): ServerBillingOrderState['status'] {
  if (currentStatus === 'chargeback_hold') {
    return 'chargeback_hold';
  }
  if (currentStatus === 'refunded') {
    return candidateStatus === 'chargeback_hold' ? 'chargeback_hold' : 'refunded';
  }
  if (currentStatus === 'paid') {
    if (candidateStatus === 'refunded' || candidateStatus === 'chargeback_hold') {
      return candidateStatus;
    }
    if (candidateStatus === 'failed' && options?.allowSubscriptionRevokeFromPaid === true) {
      return 'failed';
    }
    return 'paid';
  }
  return candidateStatus;
}

async function resolveBillingOrderCrossInstance(
  db: ZeroDatabase,
  sessionIdOrEmpty: string,
  externalRefOrEmpty = '',
  memState: ServerRuntimeMemoryState = DEFAULT_SERVER_MEMORY_STATE,
): Promise<ServerBillingOrderState | null> {
  const cleanId = sessionIdOrEmpty.trim();
  const cleanRef = externalRefOrEmpty.trim();
  if (typeof db?.findServerlessBillingOrder === 'function') {
    const fromDb = await db.findServerlessBillingOrder(cleanId, cleanRef).catch(() => null);
    if (fromDb !== null) {
      const frozen = Object.freeze(fromDb as ServerBillingOrderState);
      memState.billingOrdersMap.set(frozen.checkoutSessionId, frozen);
      memState.billingByExternalRefMap.set(frozen.idempotencyKey, frozen.checkoutSessionId);
      if (typeof frozen.stripeSubscriptionId === 'string' && frozen.stripeSubscriptionId.trim().length > 0) {
        memState.billingBySubscriptionIdMap.set(frozen.stripeSubscriptionId.trim(), frozen.checkoutSessionId);
      }
      return frozen;
    }
  }
  if (cleanId.length > 0) {
    const inMem = memState.billingOrdersMap.get(cleanId);
    if (inMem !== undefined) return inMem;
  }
  if (cleanRef.length > 0) {
    const mappedId = memState.billingByExternalRefMap.get(cleanRef);
    if (mappedId !== undefined) {
      const inMem = memState.billingOrdersMap.get(mappedId);
      if (inMem !== undefined) return inMem;
    }
  }
  return null;
}

async function resolveBillingOrderBySubscriptionId(
  db: ZeroDatabase,
  subscriptionId: string,
  customerEmailOrEmpty = '',
  memState: ServerRuntimeMemoryState = DEFAULT_SERVER_MEMORY_STATE,
): Promise<ServerBillingOrderState | null> {
  const cleanSub = subscriptionId.trim();
  if (cleanSub.length === 0) {
    return null;
  }
  if (typeof db?.findServerlessBillingOrderBySubscriptionId === 'function') {
    const fromDb = await db.findServerlessBillingOrderBySubscriptionId(cleanSub).catch(() => null);
    if (fromDb !== null) {
      const frozen = Object.freeze(fromDb as ServerBillingOrderState);
      memState.billingOrdersMap.set(frozen.checkoutSessionId, frozen);
      memState.billingByExternalRefMap.set(frozen.idempotencyKey, frozen.checkoutSessionId);
      memState.billingBySubscriptionIdMap.set(cleanSub, frozen.checkoutSessionId);
      return frozen;
    }
  }
  const mappedId = memState.billingBySubscriptionIdMap.get(cleanSub);
  if (mappedId !== undefined) {
    const cached = memState.billingOrdersMap.get(mappedId);
    if (cached !== undefined) return cached;
  }
  for (const order of memState.billingOrdersMap.values()) {
    if (order.stripeSubscriptionId === cleanSub) {
      memState.billingBySubscriptionIdMap.set(cleanSub, order.checkoutSessionId);
      return order;
    }
  }
  if (typeof db?.findServerlessBillingOrderBySubscriptionId === 'function') {
    const bySub = await db.findServerlessBillingOrderBySubscriptionId(cleanSub).catch(() => null);
    if (bySub !== null) {
      const frozen = Object.freeze(bySub as ServerBillingOrderState);
      memState.billingOrdersMap.set(frozen.checkoutSessionId, frozen);
      memState.billingByExternalRefMap.set(frozen.idempotencyKey, frozen.checkoutSessionId);
      memState.billingBySubscriptionIdMap.set(cleanSub, frozen.checkoutSessionId);
      return frozen;
    }
  }
  const cleanEmail = customerEmailOrEmpty.trim().toLowerCase();
  if (cleanEmail.length > 0 && typeof db?.listPaidServerlessOrdersByBuyerEmail === 'function') {
    const candidates = await db.listPaidServerlessOrdersByBuyerEmail(cleanEmail).catch(() => []);
    for (const rawCandidate of candidates) {
      const candidate = rawCandidate as ServerBillingOrderState;
      if (candidate.stripeSubscriptionId === cleanSub) {
        const frozen = Object.freeze(candidate);
        memState.billingOrdersMap.set(frozen.checkoutSessionId, frozen);
        memState.billingByExternalRefMap.set(frozen.idempotencyKey, frozen.checkoutSessionId);
        memState.billingBySubscriptionIdMap.set(cleanSub, frozen.checkoutSessionId);
        return frozen;
      }
    }
  }
  return null;
}

export function isBillingOrderEntitlementActiveForSession(
  order: ServerBillingOrderState,
  sessionEmail: string,
  sessionOrgId: string,
  nowMs: number = Date.now(),
): boolean {
  if (order.status !== 'paid') {
    return false;
  }
  if (order.subscriptionStatus === 'canceled' || order.subscriptionStatus === 'ended') {
    return false;
  }
  if (order.guestCheckout === true) {
    return false;
  }
  const normalizedBuyer = normalizeEmail(order.authenticatedBuyerEmail ?? '');
  const normalizedCaller = normalizeEmail(sessionEmail);
  if (normalizedBuyer.length === 0 || normalizedBuyer !== normalizedCaller) {
    return false;
  }
  if (
    !order.organizationId ||
    order.organizationId === 'default' ||
    order.organizationId !== sessionOrgId
  ) {
    return false;
  }
  const referenceIso = order.paidAtIso ?? order.updatedAtIso ?? order.createdAtIso;
  const paidMs = Date.parse(referenceIso);
  if (!Number.isFinite(paidMs)) {
    return false;
  }
  if (order.itemCode === 'pro_monthly') {
    return nowMs - paidMs <= PRO_MONTHLY_ENTITLEMENT_TTL_MS;
  }
  if (order.itemCode === 'pro_annual') {
    return nowMs - paidMs <= PRO_ANNUAL_ENTITLEMENT_TTL_MS;
  }
  return true;
}

export function clearInMemoryBillingCachesForTest(): void {
  DEFAULT_SERVER_MEMORY_STATE.billingOrdersMap.clear();
  DEFAULT_SERVER_MEMORY_STATE.billingByExternalRefMap.clear();
  DEFAULT_SERVER_MEMORY_STATE.billingBySubscriptionIdMap.clear();
  DEFAULT_SERVER_MEMORY_STATE.webhookProcessedEvents.clear();
  SERVER_SHORT_LINK_RATE_MAP.clear();
}

export function clearInMemoryServerlessCachesForTest(): void {
  clearInMemoryBillingCachesForTest();
  DEFAULT_SERVER_MEMORY_STATE.userAccounts.clear();
  DEFAULT_SERVER_MEMORY_STATE.mfaEnrollments.clear();
  DEFAULT_SERVER_MEMORY_STATE.professionalProfiles.clear();
  DEFAULT_SERVER_MEMORY_STATE.projectInvitesByHash.clear();
  DEFAULT_SERVER_MEMORY_STATE.projectMessagesByProjectId.clear();
  DEFAULT_SERVER_MEMORY_STATE.sessionRegistry.sessionsById.clear();
  DEFAULT_SERVER_MEMORY_STATE.sessionRegistry.sessionIdByRefreshHash.clear();
  DEFAULT_SERVER_MEMORY_STATE.sessionRegistry.sessionIdsByFamilyId.clear();
  DEFAULT_SERVER_MEMORY_STATE.sessionRegistry.sessionIdsByUserId.clear();
  SERVER_REGISTER_RATE_MAP.clear();
  SERVER_PASSWORD_RESET_RATE_MAP.clear();
  SERVER_LEAN4_COMPILE_RATE_MAP.clear();
  SERVER_LEAN4_VERIFY_RATE_MAP.clear();
  SERVER_FREE_LIBRARY_DOWNLOAD_RATE_MAP.clear();
  IN_MEMORY_ADVERTISING_CONSENT_MAP.clear();
  SUPABASE_SETTINGS_CACHE.clear();
  SUPABASE_SETTINGS_INFLIGHT.clear();
}

const ALLOWED_PROFESSIONAL_ROLE_IDS: ReadonlySet<ProfessionalProfileRoleId> = new Set([
  'MODELER',
  'RT',
  'RL',
  'AUDITOR',
]);

const ALLOWED_PROFESSIONAL_COUNCIL_SCHEMES: ReadonlySet<ProfessionalCouncilScheme> = new Set([
  'CREA',
  'CRQ',
  'CFT',
  'CAU',
  'CRBIO',
  'NONE',
]);

const ALLOWED_COLLABORATION_ROLES: ReadonlySet<string> = new Set([
  'MODELER',
  'EDITOR',
  'DATA_MANAGER',
  'VIEWER',
  'RT',
  'RL',
  'AUDITOR',
  'FIELD_LAB',
  'EXTERNAL_AUTHORITY',
]);

const GOVERNANCE_WRITE_COLLAB_ROLES: ReadonlySet<string> = new Set([
  'MODELER',
  'EDITOR',
  'DATA_MANAGER',
  'RT',
  'RL',
]);

function authedSessionOrViewerAllowsRlRt(
  sessionRole: string,
  boundProf: PersistedProfessionalProfile | null,
): boolean {
  if (sessionRole === 'viewer') return false;
  if (boundProf !== null && boundProf.roleId === 'AUDITOR') return false;
  return true;
}

async function listActivePaidTenantOrdersForSession(
  session: UserSessionTokenPayload,
  db: ZeroDatabase | undefined,
  memState: ServerRuntimeMemoryState,
): Promise<readonly ServerBillingOrderState[]> {
  const buyerEmail = normalizeEmail(session.sub);
  const nowMs = Date.now();
  const dbOrders: readonly ServerBillingOrderState[] =
    typeof db?.listPaidServerlessOrdersForTenantAccount === 'function'
      ? await db
          .listPaidServerlessOrdersForTenantAccount(session.organizationId, buyerEmail)
          .catch(() => [])
      : [];
  const dbSeenOrderIds = new Set<string>(dbOrders.map((o) => o.checkoutSessionId));
  const byId = new Map<string, ServerBillingOrderState>();
  for (const order of dbOrders) {
    if (isBillingOrderEntitlementActiveForSession(order, buyerEmail, session.organizationId, nowMs)) {
      byId.set(order.checkoutSessionId, order);
    }
  }
  for (const memOrder of memState.billingOrdersMap.values()) {
    if (isBillingOrderEntitlementActiveForSession(memOrder, buyerEmail, session.organizationId, nowMs)) {
      const existing = byId.get(memOrder.checkoutSessionId);
      // Never resurrect a DB-persisted order that was deactivated (e.g., subscriptionStatus='canceled')
      if (existing === undefined && dbSeenOrderIds.has(memOrder.checkoutSessionId)) {
        continue;
      }
      if (
        existing === undefined ||
        (memOrder.consumedSealSha256 && !existing.consumedSealSha256)
      ) {
        byId.set(memOrder.checkoutSessionId, memOrder);
      }
    }
  }
  return [...byId.values()];
}

async function resolveSessionCommercialEntitlements(
  session: UserSessionTokenPayload,
  db: ZeroDatabase | undefined,
  memState: ServerRuntimeMemoryState,
): Promise<{
  readonly orgActivePlan: 'starter' | 'professional' | 'enterprise';
  readonly activeOrders: readonly ServerBillingOrderState[];
  readonly unlockedSkus: ReadonlySet<string>;
  readonly hasActiveProOrEnterprise: boolean;
  readonly hasSealOrProEntitlement: boolean;
}> {
  const orgActivePlan =
    typeof db?.getOrganizationActivePlan === 'function'
      ? await db.getOrganizationActivePlan(session.organizationId).catch(() => 'starter' as const)
      : 'starter';
  const activeOrders = await listActivePaidTenantOrdersForSession(session, db, memState);
  const unlocked = new Set<string>();
  for (const order of activeOrders) {
    unlocked.add(order.itemCode);
  }
  const hasActiveProOrEnterprise =
    orgActivePlan === 'enterprise' ||
    orgActivePlan === 'professional' ||
    unlocked.has('pro_monthly') ||
    unlocked.has('pro_annual');
  const hasSealOrProEntitlement = hasActiveProOrEnterprise || unlocked.has('iso14021_seal');
  return {
    orgActivePlan,
    activeOrders,
    unlockedSkus: unlocked,
    hasActiveProOrEnterprise,
    hasSealOrProEntitlement,
  };
}

async function checkOrgNewProjectQuotaAsync(
  organizationId: string,
  sessionForEntitlements: UserSessionTokenPayload | null,
  db: ZeroDatabase | undefined,
  scopedDb: ScopedDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<Response | null> {
  let maxCloudProjects = 3;
  if (sessionForEntitlements !== null && sessionForEntitlements.organizationId === organizationId) {
    const entitlements = await resolveSessionCommercialEntitlements(
      sessionForEntitlements,
      db,
      memState,
    );
    maxCloudProjects =
      entitlements.orgActivePlan === 'enterprise'
        ? Number.POSITIVE_INFINITY
        : entitlements.hasActiveProOrEnterprise
          ? 50
          : 3;
  } else {
    const orgActivePlan =
      typeof db?.getOrganizationActivePlan === 'function'
        ? await db.getOrganizationActivePlan(organizationId).catch(() => 'starter' as const)
        : 'starter';
    maxCloudProjects =
      orgActivePlan === 'enterprise'
        ? Number.POSITIVE_INFINITY
        : orgActivePlan === 'professional'
          ? 50
          : 3;
  }
  if (!Number.isFinite(maxCloudProjects)) {
    return null;
  }
  const existingCount =
    typeof db?.countOrganizationProjects === 'function'
      ? await db.countOrganizationProjects(organizationId)
      : (await scopedDb.listProjects(organizationId)).length;
  if (existingCount >= maxCloudProjects) {
    return jsonResponse(
      {
        ok: false,
        error: 'project_quota_exceeded',
        currentCount: existingCount,
        maxAllowed: maxCloudProjects,
        messagePtBr:
          maxCloudProjects <= 3
            ? 'Limite de 3 projetos sincronizados na nuvem do plano Free atingido. Exporte localmente (.ecbt) ou assine o Plano Pro para até 50 projetos em nuvem.'
            : `Limite de ${maxCloudProjects} projetos sincronizados na nuvem do Plano Pro atingido. Consulte o Plano Enterprise para volume ilimitado.`,
      },
      402,
    );
  }
  return null;
}

type CheckoutSessionItemCode =
  | 'pro_monthly'
  | 'pro_annual'
  | 'iso14021_seal'
  | 'community_coffee_pix'
  | 'community_coffee_card'
  | 'community_coffee_support';

interface CheckoutSessionCatalogEntry {
  readonly itemCode: CheckoutSessionItemCode;
  readonly amountCents: number;
  readonly formattedAmountBrl: string;
  readonly labelPtBr: string;
  readonly category: 'plan' | 'seal' | 'community_support';
}

export const COMMUNITY_SUPPORT_CURRENCY_ISO = 'BRL' as const;
export const COMMUNITY_SUPPORT_PIX_MIN_BRL_CENTS = 50 as const; // Piso R$ 0,50 via Pix em BRL (zero ambiguidade com US$ 0.50)
export const COMMUNITY_SUPPORT_CARD_MIN_BRL_CENTS = 300 as const; // Piso R$ 3,00 via Cartão em BRL

const COMMUNITY_SUPPORT_AMOUNT_CENTS_ALLOWLIST: ReadonlySet<number> = new Set<number>([
  COMMUNITY_SUPPORT_PIX_MIN_BRL_CENTS,
  100,
  COMMUNITY_SUPPORT_CARD_MIN_BRL_CENTS,
  500,
  1000,
]);

const COMMUNITY_RECIPIENT_HANDLE_RE = /^@?[A-Za-z0-9._-]{2,40}$/;

function isCommunitySupportItemCode(itemCode: string): boolean {
  return (
    itemCode === 'community_coffee_pix' ||
    itemCode === 'community_coffee_card' ||
    itemCode === 'community_coffee_support'
  );
}

function formatBrlCentsLabel(amountCents: number): string {
  return `R$ ${(amountCents / 100).toFixed(2).replace('.', ',')}`;
}

function sanitizeCommunityRecipientHandle(raw: unknown): string {
  if (typeof raw !== 'string') {
    return 'comunidade-ecbyts';
  }
  const trimmed = raw.trim();
  if (!COMMUNITY_RECIPIENT_HANDLE_RE.test(trimmed)) {
    return 'comunidade-ecbyts';
  }
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  return withoutAt.length >= 2 && withoutAt.length <= 40 ? withoutAt : 'comunidade-ecbyts';
}

function sanitizeCommunitySupportNote(raw: unknown): string {
  if (typeof raw !== 'string') {
    return 'Apoio comunitário Ecbyts';
  }
  const cleaned = raw
    .replace(/[<>&"\x00-\x1f\x7f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : 'Apoio comunitário Ecbyts';
}

const CHECKOUT_SESSION_ITEM_CATALOG: Readonly<Record<string, CheckoutSessionCatalogEntry>> =
  Object.freeze({
    pro_monthly: Object.freeze({
      itemCode: 'pro_monthly',
      amountCents: 4900,
      formattedAmountBrl: 'R$ 49,00/mês',
      labelPtBr: 'Plano Pro Mensal',
      category: 'plan',
    }),
    pro_annual: Object.freeze({
      itemCode: 'pro_annual',
      amountCents: 49000,
      formattedAmountBrl: 'R$ 490,00/ano',
      labelPtBr: 'Plano Pro Anual (2 meses grátis)',
      category: 'plan',
    }),
    iso14021_seal: Object.freeze({
      itemCode: 'iso14021_seal',
      amountCents: 2500,
      formattedAmountBrl: 'R$ 25,00',
      labelPtBr: 'Registro Público de Autodeclaração Ambiental ISO 14021',
      category: 'seal',
    }),
    community_coffee_pix: Object.freeze({
      itemCode: 'community_coffee_pix',
      amountCents: 50,
      formattedAmountBrl: 'R$ 0,50',
      labelPtBr: 'Apoio Comunitário Ecbyts (Café via Pix)',
      category: 'community_support',
    }),
    community_coffee_card: Object.freeze({
      itemCode: 'community_coffee_card',
      amountCents: 300,
      formattedAmountBrl: 'R$ 3,00',
      labelPtBr: 'Apoio Comunitário Ecbyts (Café via Cartão)',
      category: 'community_support',
    }),
    community_coffee_support: Object.freeze({
      itemCode: 'community_coffee_support',
      amountCents: 50,
      formattedAmountBrl: 'R$ 0,50',
      labelPtBr: 'Apoio Comunitário Ecbyts (Café Comunitário)',
      category: 'community_support',
    }),
  });

const UTM_ATTRIBUTE_ALIASES: readonly (readonly [string, readonly string[]])[] = Object.freeze([
  ['utmSource', ['utmSource', 'utm_source']],
  ['utmMedium', ['utmMedium', 'utm_medium']],
  ['utmCampaign', ['utmCampaign', 'utm_campaign']],
  ['utmContent', ['utmContent', 'utm_content']],
  ['utmTerm', ['utmTerm', 'utm_term']],
  ['gclid', ['gclid']],
  ['oppref', ['oppref']],
  ['adsConsent', ['adsConsent', 'advertisingConsent']],
]);

function sanitizeCheckoutAttributionRecord(
  rawUtm: unknown,
): Readonly<Record<string, string>> | null {
  if (typeof rawUtm !== 'object' || rawUtm === null || Array.isArray(rawUtm)) {
    return null;
  }
  const src = rawUtm as Record<string, unknown>;
  const cleaned: Record<string, string> = {};
  for (const [canonicalKey, aliases] of UTM_ATTRIBUTE_ALIASES) {
    for (const alias of aliases) {
      const val = src[alias];
      if (typeof val === 'string') {
        if (canonicalKey === 'oppref') {
          const strictOp = sanitizeStrictOpprefToken(val);
          if (strictOp !== null) {
            cleaned[canonicalKey] = strictOp;
            break;
          }
          continue;
        }
        if (canonicalKey === 'adsConsent') {
          const normC = val.trim().toLowerCase();
          if (normC === 'granted' || normC === 'revoked') {
            cleaned[canonicalKey] = normC;
            break;
          }
          continue;
        }
        const trimmed = val.replace(/[\r\n\0]/g, '').trim().slice(0, 120);
        if (trimmed.length > 0) {
          cleaned[canonicalKey] = trimmed;
          break;
        }
      }
    }
  }
  return Object.keys(cleaned).length > 0 ? Object.freeze(cleaned) : null;
}

function extractIncomingUrlUtmParams(url: URL): Readonly<Record<string, string>> | null {
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid'] as const;
  const out: Record<string, string> = {};
  for (const key of keys) {
    const val = url.searchParams.get(key);
    if (typeof val === 'string') {
      const cleaned = val.replace(/[\r\n\0]/g, '').trim().slice(0, 120);
      if (cleaned.length > 0) {
        out[key] = cleaned;
      }
    }
  }
  const strictOppref = extractRawOpprefFromQueryString(url.search);
  if (strictOppref !== null) {
    out['oppref'] = strictOppref;
  }
  return Object.keys(out).length > 0 ? Object.freeze(out) : null;
}

const IN_MEMORY_ADVERTISING_CONSENT_MAP = new Map<
  string,
  {
    readonly marketingAds: AdvertisingConsentDecision;
    readonly cookiesAnalytics: AdvertisingConsentDecision;
    readonly policyVersion: string;
    readonly recordedAtIso: string;
  }
>();

function hashZeroPiiHex64(domainPrefix: string, rawValue: string): string {
  return createHash('sha256').update(`${domainPrefix}:${rawValue}`, 'utf8').digest('hex');
}

async function recordServerAdvertisingConsent(params: {
  readonly workspaceId: string;
  readonly subjectIdentifier: string;
  readonly decision: AdvertisingConsentDecision;
  readonly policyVersion?: string;
  readonly request: Request;
  readonly db: ZeroDatabase | undefined;
}): Promise<{
  readonly consentIds: readonly string[];
  readonly policyVersion: string;
  readonly recordedAtIso: string;
  readonly persistedInDb: boolean;
}> {
  const policyVersion =
    typeof params.policyVersion === 'string' && params.policyVersion.trim().length > 0
      ? params.policyVersion.trim().slice(0, 80)
      : ADVERTISING_CONSENT_POLICY_VERSION;
  const subjectPseudonym = `sub_${hashZeroPiiHex64('ecbyts-consent-subject-v1', params.subjectIdentifier.trim().toLowerCase())}`;
  const policyDigestSha256 = hashZeroPiiHex64('ecbyts-consent-policy-v1', policyVersion);
  const ipHashSha256 = hashZeroPiiHex64('ecbyts-consent-ip-v1', extractTrustedClientIp(params.request));
  const userAgentHashSha256 = hashZeroPiiHex64(
    'ecbyts-consent-ua-v1',
    (params.request.headers.get('user-agent') ?? 'unknown').slice(0, 256),
  );
  const nowIso = new Date().toISOString();

  IN_MEMORY_ADVERTISING_CONSENT_MAP.set(params.workspaceId, {
    marketingAds: params.decision,
    cookiesAnalytics: params.decision,
    policyVersion,
    recordedAtIso: nowIso,
  });

  if (params.db !== undefined && typeof params.db.recordAdvertisingConsentDecision === 'function') {
    const res = await params.db.recordAdvertisingConsentDecision({
      workspaceId: params.workspaceId,
      subjectPseudonym,
      decision: params.decision,
      policyVersion,
      policyDigestSha256,
      ipHashSha256,
      userAgentHashSha256,
    });
    return {
      consentIds: res.consentIds,
      policyVersion,
      recordedAtIso: res.recordedAtIso,
      persistedInDb: true,
    };
  }

  return {
    consentIds: Object.freeze([`cns_${globalThis.crypto.randomUUID()}`]),
    policyVersion,
    recordedAtIso: nowIso,
    persistedInDb: false,
  };
}

async function resolveServerAdvertisingConsent(
  workspaceId: string,
  subjectEmail: string | undefined,
  db: ZeroDatabase | undefined,
): Promise<{
  readonly marketingAds: AdvertisingConsentDecision;
  readonly cookiesAnalytics: AdvertisingConsentDecision;
  readonly policyVersion: string;
  readonly recordedAtIso: string | null;
}> {
  if (db !== undefined && typeof db.getAdvertisingConsentStatus === 'function') {
    const subjectPseudonym =
      typeof subjectEmail === 'string' && subjectEmail.trim().length > 0
        ? `sub_${hashZeroPiiHex64('ecbyts-consent-subject-v1', subjectEmail.trim().toLowerCase())}`
        : undefined;
    const status = await db
      .getAdvertisingConsentStatus({
        workspaceId,
        ...(subjectPseudonym ? { subjectPseudonym } : {}),
      })
      .catch(() => null);
    if (status !== null && status.recordedAtIso !== null) {
      return {
        marketingAds: status.marketingAds,
        cookiesAnalytics: status.cookiesAnalytics,
        policyVersion: status.policyVersion ?? ADVERTISING_CONSENT_POLICY_VERSION,
        recordedAtIso: status.recordedAtIso,
      };
    }
  }
  const inMem = IN_MEMORY_ADVERTISING_CONSENT_MAP.get(workspaceId);
  if (inMem !== undefined) {
    return inMem;
  }
  return {
    marketingAds: 'revoked',
    cookiesAnalytics: 'revoked',
    policyVersion: ADVERTISING_CONSENT_POLICY_VERSION,
    recordedAtIso: null,
  };
}

const LEGAL_TERMS_POLICY_VERSION = 'legal-v2026.11-terms+lgpd';

const IN_MEMORY_LEGAL_CONSENT_MAP = new Map<
  string,
  {
    readonly termsOfService: 'granted' | 'revoked';
    readonly privacyPolicy: 'granted' | 'revoked';
    readonly accepted: boolean;
    readonly policyVersion: string;
    readonly recordedAtIso: string;
  }
>();

async function recordServerLegalTermsConsent(params: {
  readonly workspaceId: string;
  readonly subjectIdentifier: string;
  readonly decision: 'granted' | 'revoked';
  readonly policyVersion?: string;
  readonly request: Request;
  readonly db: ZeroDatabase | undefined;
}): Promise<{
  readonly consentIds: readonly string[];
  readonly policyVersion: string;
  readonly recordedAtIso: string;
  readonly persistedInDb: boolean;
}> {
  const policyVersion =
    typeof params.policyVersion === 'string' && params.policyVersion.trim().length > 0
      ? params.policyVersion.trim().slice(0, 80)
      : LEGAL_TERMS_POLICY_VERSION;
  const subjectPseudonym = `sub_${hashZeroPiiHex64('ecbyts-consent-subject-v1', params.subjectIdentifier.trim().toLowerCase())}`;
  const policyDigestSha256 = hashZeroPiiHex64('ecbyts-legal-policy-v1', policyVersion);
  const ipHashSha256 = hashZeroPiiHex64(
    'ecbyts-consent-ip-v1',
    extractTrustedClientIp(params.request),
  );
  const userAgentHashSha256 = hashZeroPiiHex64(
    'ecbyts-consent-ua-v1',
    (params.request.headers.get('user-agent') ?? 'unknown').slice(0, 256),
  );
  const nowIso = new Date().toISOString();
  const memKey = `${params.workspaceId}::${params.subjectIdentifier.trim().toLowerCase()}`;
  IN_MEMORY_LEGAL_CONSENT_MAP.set(memKey, {
    termsOfService: params.decision,
    privacyPolicy: params.decision,
    accepted: params.decision === 'granted',
    policyVersion,
    recordedAtIso: nowIso,
  });

  if (params.db !== undefined && typeof params.db.recordLegalTermsConsentDecision === 'function') {
    const res = await params.db.recordLegalTermsConsentDecision({
      workspaceId: params.workspaceId,
      subjectPseudonym,
      decision: params.decision,
      policyVersion,
      policyDigestSha256,
      ipHashSha256,
      userAgentHashSha256,
    });
    return {
      consentIds: res.consentIds,
      policyVersion,
      recordedAtIso: res.recordedAtIso,
      persistedInDb: true,
    };
  }

  return {
    consentIds: Object.freeze([`cns_${globalThis.crypto.randomUUID()}`]),
    policyVersion,
    recordedAtIso: nowIso,
    persistedInDb: false,
  };
}

async function resolveServerLegalTermsConsent(
  workspaceId: string,
  subjectEmail: string | undefined,
  db: ZeroDatabase | undefined,
): Promise<{
  readonly termsOfService: 'granted' | 'revoked';
  readonly privacyPolicy: 'granted' | 'revoked';
  readonly accepted: boolean;
  readonly policyVersion: string;
  readonly recordedAtIso: string | null;
}> {
  if (
    workspaceId &&
    workspaceId !== 'default' &&
    db !== undefined &&
    typeof db.getLegalTermsConsentStatus === 'function'
  ) {
    const subjectPseudonym =
      typeof subjectEmail === 'string' && subjectEmail.trim().length > 0
        ? `sub_${hashZeroPiiHex64('ecbyts-consent-subject-v1', subjectEmail.trim().toLowerCase())}`
        : undefined;
    const status = await db
      .getLegalTermsConsentStatus({
        workspaceId,
        ...(subjectPseudonym ? { subjectPseudonym } : {}),
      })
      .catch(() => null);
    if (status !== null && status.recordedAtIso !== null) {
      return {
        termsOfService: status.termsOfService,
        privacyPolicy: status.privacyPolicy,
        accepted: status.accepted,
        policyVersion: status.policyVersion ?? LEGAL_TERMS_POLICY_VERSION,
        recordedAtIso: status.recordedAtIso,
      };
    }
  }
  const memKey = `${workspaceId}::${(subjectEmail ?? '').trim().toLowerCase()}`;
  const inMem = IN_MEMORY_LEGAL_CONSENT_MAP.get(memKey);
  if (inMem !== undefined) {
    return inMem;
  }
  return {
    termsOfService: 'revoked',
    privacyPolicy: 'revoked',
    accepted: false,
    policyVersion: LEGAL_TERMS_POLICY_VERSION,
    recordedAtIso: null,
  };
}

function resolveOpsAlertEmail(): string {
  const configured = (process.env['ECBYTS_OPS_ALERT_EMAIL'] ?? '').trim();
  return configured.length >= 5 && configured.includes('@') ? configured : 'contato@ecbyts.com';
}

function parseValidatedBrazilTaxDoc(
  rawDoc: unknown,
): { readonly taxDocument: string; readonly taxDocumentType: 'CPF' | 'CNPJ' } | null {
  if (typeof rawDoc !== 'string') {
    return null;
  }
  const digits = rawDoc.replace(/\D+/g, '');
  if (digits.length === 11) {
    const cpfRes = validateCpf(digits);
    return cpfRes.valid ? { taxDocument: cpfRes.normalized, taxDocumentType: 'CPF' } : null;
  }
  if (digits.length === 14) {
    const cnpjRes = validateCnpj(digits);
    return cnpjRes.valid ? { taxDocument: cnpjRes.normalized, taxDocumentType: 'CNPJ' } : null;
  }
  return null;
}

function matchesInternalProbeTokenConstantTime(request: Request): boolean {
  const expected = (process.env['ECBYTS_INTERNAL_PROBE_TOKEN'] ?? '').trim();
  if (expected.length < 16 || expected.startsWith('<REQUIRED_')) {
    return false;
  }
  const headerProbe = (request.headers.get('x-ecbyts-internal-probe-token') ?? '').trim();
  const bearerProbe = extractBearerToken(request) ?? '';
  const provided = headerProbe.length > 0 ? headerProbe : bearerProbe;
  if (provided.length === 0) {
    return false;
  }
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest();
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  return provided.length === expected.length && timingSafeEqual(providedDigest, expectedDigest);
}

async function isAuthorizedOperationalDiagnosticCaller(
  request: Request,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<boolean> {
  const isNodeEnvProd = (process.env['NODE_ENV'] ?? '').trim().toLowerCase() === 'production';
  if (!isNodeEnvProd) {
    return true;
  }
  if (matchesInternalProbeTokenConstantTime(request)) {
    return true;
  }
  const callerSession = await requireUserSessionAsync(request, db, memState);
  return (
    callerSession !== null &&
    (callerSession.role === 'owner' || callerSession.role === 'admin')
  );
}

async function runBillingOrderPaidTransitionSideEffects(
  paidOrder: ServerBillingOrderState,
  db: ZeroDatabase,
  options?: {
    readonly fiscalUnitKey?: string;
    readonly invoiceOrPaymentKey?: string;
    readonly stripeInvoiceId?: string | null;
    readonly billingReason?: string | null;
    readonly billingPeriodStartIso?: string | null;
    readonly billingPeriodEndIso?: string | null;
    readonly invoiceAmountCents?: number | null;
    readonly isRenewal?: boolean;
    readonly isSubscriptionRenewal?: boolean;
    readonly stripeEventId?: string | null;
    readonly memState?: ServerRuntimeMemoryState;
  },
): Promise<boolean> {
  const isRenewal = options?.isRenewal === true || options?.isSubscriptionRenewal === true;
  const cleanStripeInvoiceId =
    typeof options?.stripeInvoiceId === 'string' && options.stripeInvoiceId.trim().length > 0
      ? options.stripeInvoiceId.trim()
      : null;
  const cleanInvoiceOrPaymentKey =
    (options?.invoiceOrPaymentKey ?? '').trim() ||
    (isRenewal && cleanStripeInvoiceId !== null ? cleanStripeInvoiceId : 'initial');
  const sideEffectIdempotencyKey = `paid_side_effects:${paidOrder.checkoutSessionId}:${cleanInvoiceOrPaymentKey}`;
  const targetMem = options?.memState ?? DEFAULT_SERVER_MEMORY_STATE;
  if (targetMem.claimedSideEffectKeys.has(sideEffectIdempotencyKey)) {
    return false;
  }
  const nowIso = paidOrder.paidAtIso ?? new Date().toISOString();
  if (typeof db?.claimServerlessSideEffectOnce === 'function') {
    const wonClaim = await db.claimServerlessSideEffectOnce({
      idempotencyKey: sideEffectIdempotencyKey,
      organizationId: paidOrder.organizationId || 'org-local-default',
      checkoutSessionId: paidOrder.checkoutSessionId,
      invoiceOrPaymentKey: cleanInvoiceOrPaymentKey,
      recordedAtIso: nowIso,
    });
    if (!wonClaim) {
      targetMem.claimedSideEffectKeys.add(sideEffectIdempotencyKey);
      return false;
    }
  }
  if (targetMem.claimedSideEffectKeys.size >= MAX_BILLING_LEDGER_ENTRIES) {
    const oldest = targetMem.claimedSideEffectKeys.values().next().value;
    if (oldest !== undefined) targetMem.claimedSideEffectKeys.delete(oldest);
  }
  targetMem.claimedSideEffectKeys.add(sideEffectIdempotencyKey);

  const buyerEmail = normalizeEmail(paidOrder.authenticatedBuyerEmail ?? paidOrder.customerEmail);
  const opsEmail = resolveOpsAlertEmail();
  const effectiveFiscalUnitKey =
    typeof options?.fiscalUnitKey === 'string' && options.fiscalUnitKey.trim().length > 0
      ? options.fiscalUnitKey.trim()
      : isRenewal && cleanStripeInvoiceId !== null
        ? `${paidOrder.checkoutSessionId}::inv:${cleanStripeInvoiceId}`
        : paidOrder.checkoutSessionId;
  const effectiveAmountCents =
    typeof options?.invoiceAmountCents === 'number' &&
    Number.isFinite(options.invoiceAmountCents) &&
    options.invoiceAmountCents > 0
      ? Math.round(options.invoiceAmountCents)
      : paidOrder.amountCents;
  const formattedOrderMoney =
    paidOrder.currency === 'USD'
      ? `$${(effectiveAmountCents / 100).toFixed(2)} USD`
      : paidOrder.currency === 'EUR'
        ? `€${(effectiveAmountCents / 100).toFixed(2)} EUR`
        : `R$ ${(effectiveAmountCents / 100).toFixed(2).replace('.', ',')}`;
  const accessUrl = 'https://ecbyts.com/app';
  const resolvedTax =
    paidOrder.taxDocument && paidOrder.taxDocumentType
      ? { taxDocument: paidOrder.taxDocument, taxDocumentType: paidOrder.taxDocumentType }
      : parseValidatedBrazilTaxDoc(paidOrder.taxDocument);

  if (
    isValidEmail(buyerEmail) &&
    !buyerEmail.endsWith('.local') &&
    !buyerEmail.endsWith('.invalid')
  ) {
    const isForeignOrder = paidOrder.currency !== 'BRL';
    await dispatchTransactionalEmail({
      to: buyerEmail,
      subject: isForeignOrder
        ? isRenewal
          ? `Ecbyts · Renewal confirmed: ${paidOrder.labelPtBr}`
          : `Ecbyts · Payment confirmed: ${paidOrder.labelPtBr}`
        : isRenewal
          ? `Ecbyts · Renovação confirmada: ${paidOrder.labelPtBr}`
          : `Ecbyts · Pagamento confirmado: ${paidOrder.labelPtBr}`,
      textBody: isForeignOrder
        ? `Hello,\n\nYour ${isRenewal ? 'subscription renewal' : 'payment'} for "${paidOrder.labelPtBr}" (${formattedOrderMoney}) has been confirmed.\n` +
          `Order reference: ${paidOrder.checkoutSessionId}\n` +
          (options?.stripeInvoiceId ? `Invoice ID: ${options.stripeInvoiceId}\n` : '') +
          `Immediate Studio access: ${accessUrl}\n` +
          `Refund policy: https://ecbyts.com/en-US/pricing\n\n` +
          `Best regards,\nEcbyts`
        : `Olá,\n\nSeu ${isRenewal ? 'ciclo de renovação' : 'pagamento'} para "${paidOrder.labelPtBr}" (${formattedOrderMoney}) foi confirmado com sucesso.\n` +
          `Protocolo do pedido: ${paidOrder.checkoutSessionId}\n` +
          (options?.stripeInvoiceId ? `Fatura fiscal: ${options.stripeInvoiceId}\n` : '') +
          `Acesso imediato liberado em: ${accessUrl}\n` +
          `Direito de arrependimento CDC Art. 49 (7 dias): https://ecbyts.com/politica-de-reembolso\n\n` +
          `Atenciosamente,\nEcbyts`,
    }).catch(() => null);
  }

  await dispatchTransactionalEmail({
    to: opsEmail,
    subject: isRenewal
      ? `[Ecbyts Ops] Renovação confirmada (${paidOrder.provider} · ${paidOrder.currency}) · ${paidOrder.itemCode}`
      : `[Ecbyts Ops] Venda confirmada (${paidOrder.provider} · ${paidOrder.currency}) · ${paidOrder.itemCode}`,
    textBody:
      `${isRenewal ? 'Renovação recorrente confirmada' : 'Nova venda confirmada'}:\n` +
      `- Pedido: ${paidOrder.checkoutSessionId}\n` +
      `- Unidade fiscal: ${effectiveFiscalUnitKey}\n` +
      (options?.stripeInvoiceId ? `- Fatura Stripe: ${options.stripeInvoiceId}\n` : '') +
      `- Provedor: ${paidOrder.provider} (${paidOrder.environmentMode})\n` +
      `- Item: ${paidOrder.itemCode} (${paidOrder.labelPtBr})\n` +
      `- Valor: ${formattedOrderMoney}\n` +
      `- Comprador: ${buyerEmail}\n` +
      `- Documento fiscal: ${resolvedTax !== null ? `${resolvedTax.taxDocumentType} informado (QUEUED_FOR_DISPATCH)` : 'pendente (PENDING_TAX_DOC)'}\n` +
      `- Horário ISO: ${nowIso}\n`,
  }).catch(() => null);

  if (paidOrder.currency === 'BRL' && typeof db?.enqueueServerlessNfseDraft === 'function') {
    await db.enqueueServerlessNfseDraft({
      draftId: `nfse_${randomBytes(8).toString('hex')}`,
      checkoutSessionId: effectiveFiscalUnitKey,
      organizationId: paidOrder.organizationId || 'org-local-default',
      customerEmail: buyerEmail || 'visitante-local@ecbyts.local',
      taxDocument: resolvedTax !== null ? resolvedTax.taxDocument : '',
      taxDocumentType: resolvedTax !== null ? resolvedTax.taxDocumentType : 'CPF',
      itemCode: paidOrder.itemCode,
      amountCents: effectiveAmountCents,
      currency: 'BRL',
      status: resolvedTax !== null ? 'QUEUED_FOR_DISPATCH' : 'PENDING_TAX_DOC',
      payloadJson: {
        provider: paidOrder.provider,
        labelPtBr: paidOrder.labelPtBr,
        paidAtIso: nowIso,
        parentCheckoutSessionId: paidOrder.checkoutSessionId,
        ...(cleanStripeInvoiceId !== null ? { stripeInvoiceId: cleanStripeInvoiceId } : {}),
        sideEffectIdempotencyKey,
        taxDocMissingAtWebhook: resolvedTax === null,
        utm: paidOrder.utm ?? null,
        fiscalUnitKind: isRenewal ? 'subscription_renewal' : 'initial_checkout',
        orderCheckoutSessionId: paidOrder.checkoutSessionId,
        stripeInvoiceId: options?.stripeInvoiceId ?? null,
        billingReason: options?.billingReason ?? null,
        billingPeriodStartIso: options?.billingPeriodStartIso ?? null,
        billingPeriodEndIso: options?.billingPeriodEndIso ?? null,
        ...(options?.stripeEventId ? { stripeEventId: options.stripeEventId } : {}),
      },
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    });
  }

  const explicitOrderConsent = paidOrder.utm?.['adsConsent'];
  let paidMarketingConsent: AdvertisingConsentDecision =
    explicitOrderConsent === 'granted' ? 'granted' : 'revoked';
  if (
    explicitOrderConsent !== 'granted' &&
    explicitOrderConsent !== 'revoked' &&
    paidOrder.organizationId &&
    paidOrder.organizationId !== 'default'
  ) {
    const ledgerConsent = await resolveServerAdvertisingConsent(
      paidOrder.organizationId,
      buyerEmail,
      db,
    );
    paidMarketingConsent = ledgerConsent.marketingAds;
  }

  if (!isRenewal && paidOrder.category !== 'community_support') {
    await dispatchOpenAiCapiServerEvent(
      {
        eventName: 'subscription_created',
        marketingConsent: paidMarketingConsent,
        planId: paidOrder.itemCode,
        amountCents: effectiveAmountCents,
        transactionId: effectiveFiscalUnitKey,
        oppref: paidOrder.utm?.['oppref'] ?? null,
      },
      { env: process.env },
    ).catch(() => null);
  }
  return true;
}

async function acquireWebhookEventReservation(
  dedupeKey: string,
  provider: 'stripe' | 'mercado_pago',
  eventId: string,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<
  | { readonly kind: 'claimed' }
  | { readonly kind: 'in_progress' }
  | { readonly kind: 'replay'; readonly status: number; readonly payload: Record<string, unknown> }
> {
  const nowMs = Date.now();
  const memReplay = memState.webhookProcessedEvents.get(dedupeKey);
  if (memReplay !== undefined) {
    return { kind: 'replay', status: memReplay.status, payload: memReplay.payload };
  }
  const existingFlightAt = memState.webhookInFlightClaims.get(dedupeKey);
  if (existingFlightAt !== undefined && nowMs - existingFlightAt < 90_000) {
    return { kind: 'in_progress' };
  }
  memState.webhookInFlightClaims.set(dedupeKey, nowMs);
  if (typeof db?.claimServerlessWebhookEvent === 'function') {
    try {
      const dbClaim = await db.claimServerlessWebhookEvent(
        dedupeKey,
        provider,
        eventId,
        new Date(nowMs).toISOString(),
      );
      if (dbClaim.outcome === 'replay') {
        memState.webhookInFlightClaims.delete(dedupeKey);
        memState.webhookProcessedEvents.set(dedupeKey, {
          status: dbClaim.status,
          payload: dbClaim.payload,
        });
        return { kind: 'replay', status: dbClaim.status, payload: dbClaim.payload };
      }
      if (dbClaim.outcome === 'in_progress') {
        memState.webhookInFlightClaims.delete(dedupeKey);
        return { kind: 'in_progress' };
      }
    } catch (err) {
      memState.webhookInFlightClaims.delete(dedupeKey);
      throw err;
    }
  } else if (typeof db?.getServerlessWebhookReplay === 'function') {
    const dbReplay = await db.getServerlessWebhookReplay(dedupeKey).catch(() => null);
    if (dbReplay !== null) {
      memState.webhookInFlightClaims.delete(dedupeKey);
      return { kind: 'replay', status: dbReplay.status, payload: dbReplay.payload };
    }
  }
  return { kind: 'claimed' };
}

async function releaseWebhookEventReservation(
  dedupeKey: string,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<void> {
  memState.webhookInFlightClaims.delete(dedupeKey);
  if (typeof db?.releaseServerlessWebhookClaim === 'function') {
    await db.releaseServerlessWebhookClaim(dedupeKey).catch(() => undefined);
  }
}

async function savePendingWebhookReconciliation(
  record: PendingWebhookReconciliationRecord,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<void> {
  memState.webhookInFlightClaims.delete(record.dedupeKey);
  memState.webhookProcessedEvents.delete(record.dedupeKey);
  if (memState.webhookPendingReconciliations.size >= MAX_BILLING_LEDGER_ENTRIES) {
    const oldest = memState.webhookPendingReconciliations.keys().next().value;
    if (oldest !== undefined) memState.webhookPendingReconciliations.delete(oldest);
  }
  memState.webhookPendingReconciliations.set(record.dedupeKey, Object.freeze(record));
  if (typeof db?.saveServerlessPendingWebhookReconciliation === 'function') {
    await db
      .saveServerlessPendingWebhookReconciliation(
        record.dedupeKey,
        record.provider,
        record.eventId,
        record as unknown as Record<string, unknown>,
        record.receivedAtIso,
      )
      .catch(() => undefined);
  }
}

async function reconcilePendingWebhooksForOrder(
  initialOrder: ServerBillingOrderState,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<ServerBillingOrderState> {
  const candidatesByKey = new Map<string, PendingWebhookReconciliationRecord>();
  for (const [k, v] of memState.webhookPendingReconciliations.entries()) {
    candidatesByKey.set(k, v);
  }
  if (typeof db?.listPendingServerlessWebhookReconciliations === 'function') {
    const dbPending = await db.listPendingServerlessWebhookReconciliations().catch(() => []);
    for (const row of dbPending) {
      if (!candidatesByKey.has(row.dedupeKey) && typeof row.payload === 'object' && row.payload !== null) {
        const p = row.payload as Partial<PendingWebhookReconciliationRecord>;
        if (p.reconciliationStatus === 'unmatched_order_pending') {
          candidatesByKey.set(row.dedupeKey, {
            dedupeKey: row.dedupeKey,
            provider: row.provider,
            eventId: row.eventId,
            eventTypeOrAction: String(p.eventTypeOrAction ?? ''),
            sessionIdOrPreferenceId: String(p.sessionIdOrPreferenceId ?? ''),
            clientRefOrExternalRef: String(p.clientRefOrExternalRef ?? ''),
            stripeSubscriptionId: String(p.stripeSubscriptionId ?? ''),
            stripeCustomerId: String(p.stripeCustomerId ?? ''),
            stripeInvoiceId: String(p.stripeInvoiceId ?? ''),
            billingReason: String(p.billingReason ?? ''),
            customerEmail: String(p.customerEmail ?? ''),
            candidateStatus: (p.candidateStatus as ServerBillingOrderState['status']) ?? 'pending',
            allowSubscriptionRevokeFromPaid: Boolean(p.allowSubscriptionRevokeFromPaid),
            amountCents: typeof p.amountCents === 'number' ? p.amountCents : null,
            currencyUpper: String(p.currencyUpper ?? ''),
            liveMode: typeof p.liveMode === 'boolean' ? p.liveMode : null,
            backfilledTax: p.backfilledTax ?? null,
            reconciliationStatus: 'unmatched_order_pending',
            receivedAtIso: String(p.receivedAtIso ?? row.processedAtIso),
          });
        }
      }
    }
  }
  if (candidatesByKey.size === 0) {
    return initialOrder;
  }

  let workingOrder = initialOrder;
  for (const pending of candidatesByKey.values()) {
    if (pending.provider !== workingOrder.provider) continue;
    const matchesSession =
      pending.sessionIdOrPreferenceId.length > 0 &&
      pending.sessionIdOrPreferenceId === workingOrder.checkoutSessionId;
    const matchesRef =
      pending.clientRefOrExternalRef.length > 0 &&
      pending.clientRefOrExternalRef === workingOrder.idempotencyKey;
    const matchesSub =
      pending.stripeSubscriptionId.length > 0 &&
      typeof workingOrder.stripeSubscriptionId === 'string' &&
      pending.stripeSubscriptionId === workingOrder.stripeSubscriptionId;
    if (!matchesSession && !matchesRef && !matchesSub) {
      continue;
    }
    if (
      pending.liveMode !== null &&
      workingOrder.environmentMode !== 'local_sandbox' &&
      pending.liveMode !== (workingOrder.environmentMode === 'production')
    ) {
      continue;
    }
    if (pending.candidateStatus === 'paid') {
      if (
        pending.currencyUpper !== workingOrder.currency.toUpperCase() ||
        pending.amountCents === null ||
        pending.amountCents !== workingOrder.amountCents
      ) {
        continue;
      }
    }
    const nextStatus = resolveMonotonicBillingStatus(
      workingOrder.status,
      pending.candidateStatus,
      { allowSubscriptionRevokeFromPaid: pending.allowSubscriptionRevokeFromPaid },
    );
    const reconNowIso = new Date().toISOString();
    const isRenewalInvoice =
      workingOrder.status === 'paid' &&
      nextStatus === 'paid' &&
      pending.stripeInvoiceId.length > 0 &&
      pending.stripeInvoiceId !== (workingOrder.lastPaidInvoiceId ?? '') &&
      pending.billingReason !== 'subscription_create';
    const nextPaidAtIso =
      nextStatus === 'paid'
        ? isRenewalInvoice
          ? reconNowIso
          : (workingOrder.paidAtIso ?? reconNowIso)
        : (workingOrder.paidAtIso ?? null);
    const updatedOrder: ServerBillingOrderState = {
      ...workingOrder,
      status: nextStatus,
      paidAtIso: nextPaidAtIso,
      updatedAtIso: reconNowIso,
      lastWebhookEventId: pending.eventId,
      ...(pending.stripeSubscriptionId.length > 0
        ? { stripeSubscriptionId: pending.stripeSubscriptionId }
        : {}),
      ...(pending.stripeCustomerId.length > 0
        ? { stripeCustomerId: pending.stripeCustomerId }
        : {}),
      ...(nextStatus === 'paid' && pending.stripeInvoiceId.length > 0
        ? { lastPaidInvoiceId: pending.stripeInvoiceId }
        : {}),
      ...(!workingOrder.taxDocument && pending.backfilledTax !== null
        ? {
            taxDocument: pending.backfilledTax.taxDocument,
            taxDocumentType: pending.backfilledTax.taxDocumentType,
          }
        : {}),
    };
    await saveServerBillingOrder(updatedOrder, db, memState, {
      throwOnDbError: true,
      skipPendingReconciliation: true,
    });
    if ((workingOrder.status !== 'paid' && nextStatus === 'paid') || isRenewalInvoice) {
      await runBillingOrderPaidTransitionSideEffects(updatedOrder, db, {
        invoiceOrPaymentKey: isRenewalInvoice ? pending.stripeInvoiceId : 'initial',
        stripeInvoiceId: pending.stripeInvoiceId || null,
        isSubscriptionRenewal: isRenewalInvoice,
        memState,
      });
    } else if (
      (nextStatus === 'refunded' || nextStatus === 'chargeback_hold') &&
      typeof db?.cancelServerlessNfseDraftsByCheckoutSession === 'function'
    ) {
      await db.cancelServerlessNfseDraftsByCheckoutSession(
        workingOrder.checkoutSessionId,
        `${pending.provider}:${pending.eventTypeOrAction}`,
        pending.stripeInvoiceId || undefined,
      );
    }
    workingOrder = updatedOrder;
    memState.webhookPendingReconciliations.delete(pending.dedupeKey);
    const replayPayload: Record<string, unknown> = {
      ok: true,
      provider: pending.provider,
      eventId: pending.eventId,
      matchedOrderId: workingOrder.checkoutSessionId,
      reconciledOrderStatus: nextStatus,
      reconciliationStatus: 'reconciled_on_order_arrival',
    };
    memState.webhookProcessedEvents.set(pending.dedupeKey, {
      status: 200,
      payload: replayPayload,
    });
    if (typeof db?.saveServerlessWebhookReplay === 'function') {
      await db.saveServerlessWebhookReplay(
        pending.dedupeKey,
        pending.provider,
        pending.eventId,
        200,
        replayPayload,
      );
    }
  }
  return workingOrder;
}
const TRUSTED_IP_LITERAL_REGEX = /^[0-9a-fA-F:.]{3,45}$/;

const PUBLIC_FONTS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'fonts',
);
const PUBLIC_ASSETS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'assets',
);
const PUBLIC_ICONS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'public',
  'icons',
);
const ALLOWED_PUBLIC_FONT_FILES = new Set<string>([
  'Outfit-Regular.ttf',
  'Outfit-Medium.ttf',
  'Outfit-SemiBold.ttf',
  'Outfit-Bold.ttf',
]);
const ALLOWED_PUBLIC_ICON_FILES: Readonly<Record<string, string>> = Object.freeze({
  'ecbyts-192.png': 'image/png',
  'ecbyts-512.png': 'image/png',
  'ecbyts-maskable-512.png': 'image/png',
  'ecbyts-icon.svg': 'image/svg+xml; charset=utf-8',
  'shortcut-field-collect-192.png': 'image/png',
  'shortcut-studio-3d-192.png': 'image/png',
});
const PUBLIC_FONT_CACHE = new Map<string, ArrayBuffer>();
const PUBLIC_STATIC_MEDIA_CACHE = new Map<string, ArrayBuffer>();

const RETIRED_STANDALONE_COURSE_PATHS = new Set<string>([
  '/curso-excel',
  '/curso-python',
  '/curso-bi',
  '/curso-excel.html',
  '/curso-python.html',
  '/curso-bi.html',
]);

const DEAD_JUNK_410_PATH_RE =
  /^\/(?:wp-admin|wp-login\.php|xmlrpc\.php|wp-content|wp-includes|cgi-bin)(?:\/|$)|\.(?:php|aspx?)$/i;

const LOCALE_PRESERVING_ALIAS_PATHS = new Set<string>([
  '/home',
  '/cursos',
  '/premios',
  '/verify',
  '/privacidade',
  '/termos',
]);

const INDEXABLE_PUBLIC_LOCALES = new Set<PublicLocale>(['pt-BR', 'en-US', 'es-ES', 'ar-SA']);

const LEGACY_HTML_301_MAP: Readonly<Record<string, string>> = Object.freeze({
  '/index.html': '/',
  '/landing.html': '/landing',
  '/home': '/',
  '/home.html': '/',
  '/pricing.html': '/pricing',
  '/plano-pro.html': '/plano-pro',
  '/courses.html': '/courses',
  '/cursos': '/courses',
  '/cursos.html': '/courses',
  '/cursos/ia-corporativo': '/courses',
  '/library.html': '/library',
  '/marketplace.html': '/marketplace',
  '/prize.html': '/prize',
  '/premios': '/prize',
  '/premios.html': '/prize',
  '/faq.html': '/faq',
  '/duvidas': '/faq',
  '/duvidas.html': '/faq',
  '/news.html': '/news',
  '/news/index.html': '/news',
  '/docs.html': '/docs',
  '/api-docs.html': '/api-docs',
  '/references.html': '/references',
  '/verify': '/verify-stamp',
  '/verify.html': '/verify-stamp',
  '/verify-stamp.html': '/verify-stamp',
  '/consultoria.html': '/consultoria',
  '/contato.html': '/contato',
  '/privacy.html': '/privacy',
  '/privacidade': '/privacy',
  '/privacidade.html': '/privacy',
  '/terms.html': '/terms',
  '/termos': '/terms',
  '/termos.html': '/terms',
  '/politica-de-reembolso.html': '/politica-de-reembolso',
  '/contrato-de-compra.html': '/contrato-de-compra',
  '/docs/mcp': '/api-docs',
  '/docs/custody': '/docs',
  '/docs/solvers': '/docs',
  '/orgaos-ambientais': '/verify-stamp',
  '/tours': '/library',
  '/comunidade': '/news',
  '/seguranca': '/privacy',
  '/suporte': '/contato',
  '/field-collect': '/docs',
});

export function resolveVerifiedNgosForRuntime(
  env: Readonly<Record<string, string | undefined>> = process.env,
): {
  readonly profiles: readonly EnvironmentalNgoProfile[];
  readonly mode: 'production_registry' | 'dev_demo_seed';
} {
  const isProd = isProductionRuntimeEnv(env);
  if (!isProd && env['ECBYTS_ENABLE_DEMO_NGO_SEED'] === '1') {
    return Object.freeze({
      profiles: createExplicitDevDemoNgoFixtures({ allowDevDemoSeed: true }),
      mode: 'dev_demo_seed',
    });
  }
  return Object.freeze({
    profiles: Object.freeze([]),
    mode: 'production_registry',
  });
}

const ALLOWED_SCOPES = new Set([
  'corporate_ai_course',
  'digital_twin_rollout',
  'normative_modeling',
  'enterprise_integration',
]);

const ALLOWED_SIZES = new Set(['1-10', '11-50', '51-250', '250+']);

const ALLOWED_VERTICALS = new Set<VerticalDomainId>([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
]);

export function withSecurityHeaders(
  headers: Readonly<Record<string, string>>,
): Record<string, string> {
  return {
    ...RECOMMENDED_SECURITY_HEADERS,
    ...headers,
  };
}

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders?: Readonly<Record<string, string>>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: withSecurityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    }),
  });
}

function jsonResponseWithCookies(
  payload: unknown,
  status: number,
  setCookies: readonly string[],
  extraHeaders?: Readonly<Record<string, string>>,
): Response {
  const headers = new Headers(
    withSecurityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    }),
  );
  for (const cookie of setCookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(JSON.stringify(payload), {
    status,
    headers,
  });
}

function buildCsrfReadableCookieHeader(
  value: string,
  maxAgeSec: number,
  secure: boolean,
): string {
  const segments: string[] = [
    `${CSRF_COOKIE_NAME}=${value}`,
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (secure) {
    segments.push('Secure');
  }
  segments.push('SameSite=Lax');
  segments.push('Path=/');
  return segments.join('; ');
}

function buildClearCsrfCookieHeader(secure: boolean): string {
  const segments: string[] = [`${CSRF_COOKIE_NAME}=`, 'Max-Age=0'];
  if (secure) {
    segments.push('Secure');
  }
  segments.push('SameSite=Lax');
  segments.push('Path=/');
  return segments.join('; ');
}

type BoundedJsonReadResult =
  | { readonly ok: true; readonly data: Record<string, unknown> }
  | { readonly ok: false; readonly status: 400 | 413; readonly error: string };

async function readBoundedJsonObject(
  request: Request,
  maxBytes: number = DEFAULT_MAX_JSON_BODY_BYTES,
): Promise<BoundedJsonReadResult> {
  const rawContentLength = request.headers.get('content-length');
  if (rawContentLength !== null && rawContentLength.trim().length > 0) {
    const declaredLen = Number(rawContentLength);
    const headerCheck = validateRequestBodySizeBytes(declaredLen, maxBytes);
    if (!headerCheck.ok) {
      return {
        ok: false,
        status: headerCheck.httpStatus,
        error: headerCheck.errorCode,
      };
    }
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'invalid_json_body' };
  }

  const realByteLen = Buffer.byteLength(bodyText, 'utf8');
  const realCheck = validateRequestBodySizeBytes(realByteLen, maxBytes);
  if (!realCheck.ok) {
    return {
      ok: false,
      status: realCheck.httpStatus,
      error: realCheck.errorCode,
    };
  }

  try {
    const parsed: unknown = JSON.parse(bodyText);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'invalid_json_body' };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: 'invalid_json_body' };
  }
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const res = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
  return res.ok ? res.data : null;
}

function safeDecodePathSegment(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function extractTrustedClientIp(request: Request): string {
  // On Vercel Serverless, x-real-ip is set directly by Vercel's edge proxy and cannot be spoofed by clients.
  if (process.env['VERCEL'] === '1') {
    const vercelIp = request.headers.get('x-real-ip')?.trim() ?? '';
    if (TRUSTED_IP_LITERAL_REGEX.test(vercelIp)) {
      return vercelIp;
    }
  }

  const trustCfProxy =
    process.env['ECBYTS_TRUST_CF_PROXY'] === '1' ||
    process.env['ECBYTS_TRUST_PROXY'] === 'true' ||
    process.env['ECBYTS_TRUST_PROXY'] === '1';

  if (trustCfProxy) {
    const cfIp = request.headers.get('cf-connecting-ip')?.trim() ?? '';
    if (TRUSTED_IP_LITERAL_REGEX.test(cfIp)) {
      return cfIp;
    }
  }

  // Socket IP injected strictly by server/index.ts after stripping client headers.
  // Never blindly read leftmost X-Forwarded-For (spoofable by attackers).
  const socketIp = request.headers.get('x-ecbyts-socket-ip')?.trim() ?? '';
  if (TRUSTED_IP_LITERAL_REGEX.test(socketIp)) {
    return socketIp;
  }

  return '127.0.0.1';
}

interface SupabaseAuthBridgeConfig {
  readonly url: string;
  readonly anonKey: string;
  readonly isLegacy: boolean;
}

function parseSingleSupabaseBridge(
  rawUrlInput: string | undefined,
  rawAnonInput: string | undefined,
  isLegacy: boolean,
): SupabaseAuthBridgeConfig | null {
  const rawUrl = (rawUrlInput ?? '').trim().replace(/\/+$/, '');
  const rawAnon = (rawAnonInput ?? '').trim();
  if (rawUrl.length === 0 || rawAnon.length < 16 || rawUrl.startsWith('<') || rawAnon.startsWith('<')) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol !== 'https:' &&
      parsed.hostname !== '127.0.0.1' &&
      parsed.hostname !== 'localhost'
    ) {
      return null;
    }
    return {
      url: `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, ''),
      anonKey: rawAnon,
      isLegacy,
    };
  } catch {
    return null;
  }
}

function resolveSupabaseAuthBridges(
  env: Readonly<Record<string, string | undefined>> = process.env,
): readonly SupabaseAuthBridgeConfig[] {
  const legacyCfg = parseSingleSupabaseBridge(
    env['LEGACY_SUPABASE_URL'] ?? env['ECBYTS_LEGACY_SUPABASE_URL'],
    env['LEGACY_SUPABASE_ANON_KEY'] ??
      env['LEGACY_SUPABASE_PUBLISHABLE_KEY'] ??
      env['ECBYTS_LEGACY_SUPABASE_ANON_KEY'],
    true,
  );
  const primaryCfg = parseSingleSupabaseBridge(
    env['SUPABASE_URL'] ?? env['NEXT_PUBLIC_SUPABASE_URL'],
    env['SUPABASE_ANON_KEY'] ??
      env['SUPABASE_PUBLISHABLE_KEY'] ??
      env['NEXT_PUBLIC_SUPABASE_ANON_KEY'],
    false,
  );
  const list: SupabaseAuthBridgeConfig[] = [];
  if (legacyCfg !== null) {
    list.push(legacyCfg);
  }
  if (primaryCfg !== null && !list.some((item) => item.url === primaryCfg.url)) {
    list.push(primaryCfg);
  }
  return list;
}

function resolveSupabasePublicAuthConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): SupabaseAuthBridgeConfig | null {
  const bridges = resolveSupabaseAuthBridges(env);
  return bridges.find((b) => !b.isLegacy) ?? bridges[0] ?? null;
}

function resolveNativeGoogleOAuthConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): { readonly clientId: string; readonly clientSecret: string } | null {
  const clientId = (env['GOOGLE_CLIENT_ID'] ?? env['ECBYTS_GOOGLE_CLIENT_ID'] ?? '').trim();
  const clientSecret = (
    env['GOOGLE_CLIENT_SECRET'] ??
    env['ECBYTS_GOOGLE_CLIENT_SECRET'] ??
    ''
  ).trim();
  if (
    clientId.length < 12 ||
    clientSecret.length < 12 ||
    clientId.startsWith('<') ||
    clientSecret.startsWith('<')
  ) {
    return null;
  }
  return { clientId, clientSecret };
}

interface AuxShortTokenPayload {
  readonly kind: 'magic_link' | 'oauth_pkce_google' | 'mfa_pending_oauth';
  readonly sub?: string;
  readonly orgId?: string;
  readonly role?: UserRole;
  readonly jti: string;
  readonly codeVerifier?: string;
  readonly nonce?: string;
  readonly returnTo?: string;
  readonly anonJourneyId?: string;
  readonly viewportBucket?: string;
  readonly termsVersionAccepted?: string;
  readonly iat: number;
  readonly exp: number;
}

const OAUTH_PKCE_COOKIE_NAME = 'ecbyts_oauth_pkce' as const;
const CONSUMED_MAGIC_LINK_JTIS = new Set<string>();
const RECENT_SIGNUP_COMPLETE_JOURNEYS = new Map<string, number>();

function markSignupCompleteJourneyRecorded(anonJourneyId: string | null, nowMs = Date.now()): void {
  if (!anonJourneyId) return;
  if (RECENT_SIGNUP_COMPLETE_JOURNEYS.size >= 1024) {
    const oldest = RECENT_SIGNUP_COMPLETE_JOURNEYS.keys().next().value;
    if (oldest !== undefined) RECENT_SIGNUP_COMPLETE_JOURNEYS.delete(oldest);
  }
  RECENT_SIGNUP_COMPLETE_JOURNEYS.set(anonJourneyId, nowMs + 60_000);
}

function wasSignupCompleteJourneyRecordedRecently(
  anonJourneyId: string | null,
  nowMs = Date.now(),
): boolean {
  if (!anonJourneyId) return false;
  const expiresAt = RECENT_SIGNUP_COMPLETE_JOURNEYS.get(anonJourneyId);
  if (expiresAt === undefined) return false;
  if (expiresAt <= nowMs) {
    RECENT_SIGNUP_COMPLETE_JOURNEYS.delete(anonJourneyId);
    return false;
  }
  return true;
}
const GOOGLE_JWKS_CACHE: {
  expiresAtMs: number;
  keys: readonly (JsonWebKey & { readonly kid?: string; readonly alg?: string })[];
} = { expiresAtMs: 0, keys: [] };

export function sanitizeRelativeReturnPath(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 1024 ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return '/app';
  }
  try {
    const parsed = new URL(trimmed, 'https://ecbyts.local');
    if (
      parsed.origin !== 'https://ecbyts.local' ||
      !parsed.pathname.startsWith('/') ||
      parsed.pathname.includes('//') ||
      !/^\/[A-Za-z0-9/_.-]{0,200}$/.test(parsed.pathname)
    ) {
      return '/app';
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return '/app';
  }
}

async function verifyGoogleOidcIdToken(input: {
  readonly idToken: string;
  readonly expectedClientId: string;
  readonly expectedNonce: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
}): Promise<{ readonly ok: true; readonly email: string; readonly sub: string } | { readonly ok: false }> {
  const parts = input.idToken.split('.');
  if (parts.length !== 3) {
    return { ok: false };
  }
  const [hdrB64, pldB64, sigB64] = parts as [string, string, string];
  let header: { readonly alg?: string; readonly kid?: string };
  let payload: {
    readonly iss?: string;
    readonly aud?: string;
    readonly sub?: string;
    readonly email?: string;
    readonly email_verified?: boolean;
    readonly nonce?: string;
    readonly exp?: number;
  };
  try {
    header = JSON.parse(Buffer.from(hdrB64, 'base64url').toString('utf8')) as typeof header;
    payload = JSON.parse(Buffer.from(pldB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    return { ok: false };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string' ||
    header.kid.length === 0 ||
    (payload.iss !== 'https://accounts.google.com' && payload.iss !== 'accounts.google.com') ||
    payload.aud !== input.expectedClientId ||
    payload.email_verified !== true ||
    typeof payload.email !== 'string' ||
    !isValidEmail(payload.email) ||
    typeof payload.sub !== 'string' ||
    payload.sub.length < 4 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.nonce !== 'string'
  ) {
    return { ok: false };
  }
  const nonceA = Buffer.from(payload.nonce, 'utf8');
  const nonceB = Buffer.from(input.expectedNonce, 'utf8');
  if (nonceA.length !== nonceB.length || !timingSafeEqual(nonceA, nonceB)) {
    return { ok: false };
  }

  const env = input.env ?? process.env;
  const jwksUrl =
    (!isProductionRuntimeEnv(env) ? env['GOOGLE_JWKS_ENDPOINT_OVERRIDE']?.trim() : undefined) ||
    'https://www.googleapis.com/oauth2/v3/certs';
  const nowMs = Date.now();
  let keys = GOOGLE_JWKS_CACHE.keys;
  if (GOOGLE_JWKS_CACHE.expiresAtMs <= nowMs || !keys.some((k) => k.kid === header.kid)) {
    try {
      const jwksRes = await fetch(jwksUrl, { signal: AbortSignal.timeout(5000) });
      if (!jwksRes.ok) {
        return { ok: false };
      }
      const jwksBody = (await jwksRes.json()) as {
        readonly keys?: readonly (JsonWebKey & { readonly kid?: string; readonly alg?: string })[];
      };
      keys = Array.isArray(jwksBody.keys) ? jwksBody.keys : [];
      GOOGLE_JWKS_CACHE.keys = keys;
      GOOGLE_JWKS_CACHE.expiresAtMs = nowMs + 3_600_000;
    } catch {
      return { ok: false };
    }
  }
  const matchedJwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (matchedJwk === undefined) {
    return { ok: false };
  }
  try {
    const pubKey = createPublicKey({ key: matchedJwk, format: 'jwk' });
    const sigValid = cryptoVerify(
      'RSA-SHA256',
      Buffer.from(`${hdrB64}.${pldB64}`, 'utf8'),
      pubKey,
      Buffer.from(sigB64, 'base64url'),
    );
    if (!sigValid) {
      return { ok: false };
    }
  } catch {
    return { ok: false };
  }
  return { ok: true, email: normalizeEmail(payload.email), sub: payload.sub };
}
interface SupabaseProviderCapabilitiesSnapshot {
  readonly expiresAtMs: number;
  readonly oauthProviders: readonly ('google' | 'github' | 'microsoft')[];
  readonly emailOtpEnabled: boolean;
  readonly passkeyEnabled: boolean;
}

const SUPABASE_SETTINGS_CACHE = new Map<string, SupabaseProviderCapabilitiesSnapshot>();
const SUPABASE_SETTINGS_INFLIGHT = new Map<
  string,
  Promise<{
    readonly oauthProviders: readonly ('google' | 'github' | 'microsoft')[];
    readonly emailOtpEnabled: boolean;
    readonly passkeyEnabled: boolean;
  }>
>();

function signShortAuxToken(payload: AuxShortTokenPayload): string {
  const bodyB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = createHmac('sha256', resolveSigningKey())
    .update(`ecbyts_aux_v1.${bodyB64}`, 'utf8')
    .digest('base64url');
  return `${bodyB64}.${sigB64}`;
}

function verifyShortAuxToken(
  rawToken: string,
  expectedKind: AuxShortTokenPayload['kind'],
  nowSec = Math.floor(Date.now() / 1000),
): AuxShortTokenPayload | null {
  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0 || dotIdx !== rawToken.lastIndexOf('.') || rawToken.length > 4096) {
    return null;
  }
  const bodyB64 = rawToken.slice(0, dotIdx);
  const sigB64 = rawToken.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', resolveSigningKey())
    .update(`ecbyts_aux_v1.${bodyB64}`, 'utf8')
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length || !timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as Partial<AuxShortTokenPayload>;
    if (
      parsed.kind !== expectedKind ||
      typeof parsed.jti !== 'string' ||
      parsed.jti.length < 8 ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowSec
    ) {
      return null;
    }
    return parsed as AuxShortTokenPayload;
  } catch {
    return null;
  }
}

async function discoverSupabaseProviderCapabilities(
  cfg: SupabaseAuthBridgeConfig,
): Promise<{
  readonly oauthProviders: readonly ('google' | 'github' | 'microsoft')[];
  readonly emailOtpEnabled: boolean;
  readonly passkeyEnabled: boolean;
}> {
  const nowMs = Date.now();
  const cached = SUPABASE_SETTINGS_CACHE.get(cfg.url);
  if (cached !== undefined && cached.expiresAtMs > nowMs) {
    return cached;
  }
  const existingInflight = SUPABASE_SETTINGS_INFLIGHT.get(cfg.url);
  if (existingInflight !== undefined) {
    return existingInflight;
  }
  const isLoopbackMock =
    cfg.url.startsWith('http://127.0.0.1:') || cfg.url.startsWith('http://localhost:');
  const failureTtlMs = isLoopbackMock ? 2_000 : 60_000;
  const loader = (async () => {
    try {
      const res = await fetch(`${cfg.url}/auth/v1/settings`, {
        method: 'GET',
        headers: { apikey: cfg.anonKey },
        signal: AbortSignal.timeout(3000),
      });
      if (res.status === 404 && isLoopbackMock) {
        const mockSnap: SupabaseProviderCapabilitiesSnapshot = {
          expiresAtMs: Date.now() + 5_000,
          oauthProviders: ['google', 'github', 'microsoft'] as const,
          emailOtpEnabled: true,
          passkeyEnabled: false,
        };
        SUPABASE_SETTINGS_CACHE.set(cfg.url, mockSnap);
        return mockSnap;
      }
      if (!res.ok) {
        const failSnap: SupabaseProviderCapabilitiesSnapshot = {
          expiresAtMs: Date.now() + failureTtlMs,
          oauthProviders: [],
          emailOtpEnabled: false,
          passkeyEnabled: false,
        };
        SUPABASE_SETTINGS_CACHE.set(cfg.url, failSnap);
        return failSnap;
      }
      const body = (await res.json()) as {
        readonly external?: Readonly<Record<string, unknown>>;
        readonly passkeys_enabled?: unknown;
      };
      const ext = body.external ?? {};
      const oauth: ('google' | 'github' | 'microsoft')[] = [];
      if (ext['google'] === true) oauth.push('google');
      if (ext['github'] === true) oauth.push('github');
      if (ext['azure'] === true) oauth.push('microsoft');
      const snap: SupabaseProviderCapabilitiesSnapshot = {
        expiresAtMs: Date.now() + 60_000,
        oauthProviders: oauth,
        emailOtpEnabled: ext['email'] !== false,
        passkeyEnabled: body.passkeys_enabled === true,
      };
      SUPABASE_SETTINGS_CACHE.set(cfg.url, snap);
      return snap;
    } catch {
      const errSnap: SupabaseProviderCapabilitiesSnapshot = {
        expiresAtMs: Date.now() + failureTtlMs,
        oauthProviders: [],
        emailOtpEnabled: false,
        passkeyEnabled: false,
      };
      SUPABASE_SETTINGS_CACHE.set(cfg.url, errSnap);
      return errSnap;
    } finally {
      SUPABASE_SETTINGS_INFLIGHT.delete(cfg.url);
    }
  })();
  SUPABASE_SETTINGS_INFLIGHT.set(cfg.url, loader);
  return loader;
}

async function authenticateLegacyAccountViaSupabaseGoTrue(
  normalizedEmail: string,
  rawPassword: string,
  requestedOrgId: string | null,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<
  | { readonly ok: true; readonly organizationId: string; readonly role: UserRole }
  | { readonly ok: false; readonly crossTenantForbidden?: boolean }
> {
  const bridges = resolveSupabaseAuthBridges(env);
  if (bridges.length === 0 || rawPassword.length === 0) {
    return { ok: false };
  }
  for (const cfg of bridges) {
    try {
      const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.anonKey,
        },
        body: JSON.stringify({ email: normalizedEmail, password: rawPassword }),
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        continue;
      }
      const body = (await res.json()) as {
        readonly user?: {
          readonly id?: string;
          readonly email?: string;
          readonly app_metadata?: Record<string, unknown>;
        };
      };
      const supaEmail = typeof body.user?.email === 'string' ? normalizeEmail(body.user.email) : '';
      const supaId = typeof body.user?.id === 'string' ? body.user.id.trim() : '';
      if (supaEmail !== normalizedEmail || supaId.length < 8) {
        continue;
      }
      const appMeta = body.user?.app_metadata ?? {};
      const metaOrg =
        typeof appMeta['workspace_id'] === 'string'
          ? appMeta['workspace_id'].trim().toLowerCase()
          : typeof appMeta['organization_id'] === 'string'
            ? appMeta['organization_id'].trim().toLowerCase()
            : '';
      const fallbackPersonalOrg = `org-supa-${supaId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 16)}`;
      const resolvedOrg =
        metaOrg.length > 0 && isValidOrganizationId(metaOrg) ? metaOrg : fallbackPersonalOrg;
      if (requestedOrgId !== null && requestedOrgId !== resolvedOrg) {
        return { ok: false, crossTenantForbidden: true };
      }
      const rawMetaRole =
        typeof appMeta['actor_role'] === 'string'
          ? appMeta['actor_role'].trim()
          : typeof appMeta['role'] === 'string'
            ? appMeta['role'].trim()
            : typeof appMeta['profile_role'] === 'string'
              ? appMeta['profile_role'].trim()
              : '';
      const candidateRole: UserRole = isValidUserRole(rawMetaRole) ? rawMetaRole : 'analyst';
      const role: UserRole =
        isProductionRuntimeEnv(env) && !isProductionSelfIssuableRole(candidateRole)
          ? 'analyst'
          : candidateRole;
      return { ok: true, organizationId: resolvedOrg, role };
    } catch {
      // Try next bridge if configured
    }
  }
  return { ok: false };
}

function computeRefreshTokenSha256Hex(refreshToken: string): string {
  return createHash('sha256')
    .update(`${REFRESH_HASH_DOMAIN_PREFIX}${refreshToken}`, 'utf8')
    .digest('hex');
}

function hydratePersistedSessionIntoRegistry(
  registry: AuthSessionRegistry,
  persisted: {
    readonly sessionId: string;
    readonly familyId: string;
    readonly email: string;
    readonly organizationId: string;
    readonly role: string;
    readonly refreshTokenHash: string;
    readonly deviceLabel: string;
    readonly ipHint: string;
    readonly createdAtIso: string;
    readonly lastSeenIso: string;
    readonly expiresAtIso: string;
    readonly familyAbsoluteExpiresAtIso: string;
    readonly rotatedAtIso: string | null;
    readonly revokedAtIso: string | null;
    readonly revokedReason: string | null;
    readonly mfaVerifiedAtIso: string | null;
  },
): void {
  const role: AuthSessionRole = isValidUserRole(persisted.role) ? persisted.role : 'analyst';
  const normalizedEmail = normalizeEmail(persisted.email);
  const record: AuthSessionRecord = Object.freeze({
    sessionId: persisted.sessionId,
    familyId: persisted.familyId,
    userId: normalizedEmail,
    email: normalizedEmail,
    organizationId: persisted.organizationId,
    role,
    deviceLabel: persisted.deviceLabel,
    ipHint: persisted.ipHint,
    createdAtIso: persisted.createdAtIso,
    lastSeenIso: persisted.lastSeenIso,
    expiresAtIso: persisted.expiresAtIso,
    familyAbsoluteExpiresAtIso: persisted.familyAbsoluteExpiresAtIso,
    refreshTokenHash: persisted.refreshTokenHash,
    rotatedAtIso: persisted.rotatedAtIso,
    revokedAtIso: persisted.revokedAtIso,
    revokedReason:
      persisted.revokedReason === 'user_single_logout' ||
      persisted.revokedReason === 'user_revoke_all_devices' ||
      persisted.revokedReason === 'refresh_token_reuse_detected'
        ? persisted.revokedReason
        : persisted.revokedAtIso !== null
          ? 'user_single_logout'
          : null,
    mfaVerifiedAtIso: persisted.mfaVerifiedAtIso,
  });
  registry.sessionsById.set(record.sessionId, record);
  if (record.refreshTokenHash.length > 0) {
    registry.sessionIdByRefreshHash.set(record.refreshTokenHash, record.sessionId);
  }
  let famBucket = registry.sessionIdsByFamilyId.get(record.familyId);
  if (famBucket === undefined) {
    famBucket = new Set<string>();
    registry.sessionIdsByFamilyId.set(record.familyId, famBucket);
  }
  famBucket.add(record.sessionId);
  let userBucket = registry.sessionIdsByUserId.get(record.userId);
  if (userBucket === undefined) {
    userBucket = new Set<string>();
    registry.sessionIdsByUserId.set(record.userId, userBucket);
  }
  userBucket.add(record.sessionId);
}

async function isUserSessionActiveAsync(
  payload: UserSessionTokenPayload,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<boolean> {
  if (payload.sid === undefined) {
    return !isProductionRuntimeEnv(process.env);
  }
  const hasDbSessionLookup = typeof db?.isServerlessSessionActive === 'function';
  const record = memState.sessionRegistry.sessionsById.get(payload.sid);
  if (record !== undefined) {
    if (record.revokedAtIso !== null) {
      return false;
    }
    if (record.userId !== payload.sub || record.organizationId !== payload.organizationId) {
      return false;
    }
    if (payload.fid !== undefined && record.familyId !== payload.fid) {
      return false;
    }
    const familyAbsMs = Date.parse(record.familyAbsoluteExpiresAtIso);
    if (!Number.isFinite(familyAbsMs) || familyAbsMs <= Date.now()) {
      return false;
    }
    if (hasDbSessionLookup) {
      const dbCheck = await db
        .isServerlessSessionActive(payload.sid, payload.sub, payload.organizationId, payload.fid)
        .catch(() => ({ active: false, mfaVerifiedAtIso: null }));
      if (!dbCheck.active) {
        revokeSingleSession(memState.sessionRegistry, payload.sid, new Date().toISOString());
        return false;
      }
    }
    return true;
  }

  if (hasDbSessionLookup) {
    const dbCheck = await db
      .isServerlessSessionActive(payload.sid, payload.sub, payload.organizationId, payload.fid)
      .catch(() => ({ active: false, mfaVerifiedAtIso: null }));
    return dbCheck.active;
  }

  return false;
}

function mfaEnrollmentKey(email: string, organizationId: string): string {
  return `${organizationId}::${normalizeEmail(email)}`;
}

async function persistOrResolvePasswordlessAccountAsync(params: {
  readonly email: string;
  readonly defaultOrganizationId: string;
  readonly defaultRole: UserRole;
  readonly termsVersionAccepted?: string;
  readonly surfaceOrRoute: string;
  readonly telemetryHttpStatus: number;
  readonly telemetryTarget: string;
  readonly anonJourneyId?: string | null;
  readonly viewportBucket?: string;
  readonly utmSource?: string | null;
  readonly request: Request;
  readonly db: ZeroDatabase;
  readonly memState: ServerRuntimeMemoryState;
}): Promise<
  | {
      readonly ok: true;
      readonly created: boolean;
      readonly account: RegisteredLocalAccount;
      readonly legalTermsReceipt: {
        readonly consentIds: readonly string[];
        readonly policyVersion: string;
        readonly recordedAtIso: string;
      } | null;
    }
  | { readonly ok: false; readonly status: 503 }
> {
  const normalized = normalizeEmail(params.email);
  const isDurableDb =
    (params.db as { readonly isDurable?: boolean } | undefined)?.isDurable !== false &&
    typeof params.db?.createServerlessUserAccount === 'function';
  const buildHash = resolveAppBuildHash().slice(0, 40);
  const cleanJourney = sanitizeAnonJourneyId(params.anonJourneyId);
  const cleanVp = sanitizeViewportBucket(params.viewportBucket);

  const emitAuthEvent = async (
    eventCode: 'signup_complete' | 'login_complete',
    roleValue: UserRole,
  ): Promise<void> => {
    await emitZeroPiiTelemetryEvent(params.db, {
      eventCategory: 'paid_funnel_step',
      surfaceOrRoute: sanitizeServerTelemetryRoute(params.surfaceOrRoute),
      eventCode,
      httpStatus: params.telemetryHttpStatus,
      utmSource: params.utmSource ?? null,
      buildHash,
      sanitizedDetail: {
        role: String(roleValue),
        target: params.telemetryTarget,
        ...(cleanJourney !== null ? { anonJourneyId: cleanJourney } : {}),
        ...(cleanVp !== 'unknown' ? { viewportBucket: cleanVp } : {}),
      },
    }).catch(() => undefined);
    if (eventCode === 'signup_complete') {
      markSignupCompleteJourneyRecorded(cleanJourney);
    }
  };

  const memExisting = params.memState.userAccounts.get(normalized);
  if (memExisting !== undefined) {
    await emitAuthEvent('login_complete', memExisting.role);
    return {
      ok: true,
      created: false,
      account: memExisting,
      legalTermsReceipt: null,
    };
  }

  if (typeof params.db?.findServerlessUserAccount === 'function') {
    let fromDb: Awaited<ReturnType<ZeroDatabase['findServerlessUserAccount']>>;
    try {
      fromDb = await params.db.findServerlessUserAccount(normalized);
    } catch {
      if (isDurableDb) {
        return { ok: false, status: 503 };
      }
      fromDb = null;
    }
    if (fromDb !== null) {
      const resolvedRole: UserRole = isValidUserRole(fromDb.role) ? fromDb.role : 'analyst';
      const hydrated: RegisteredLocalAccount = {
        email: normalizeEmail(fromDb.email),
        accountId: fromDb.accountId,
        organizationId: fromDb.organizationId,
        role: resolvedRole,
        passwordHash: fromDb.passwordHash,
        createdAtIso: fromDb.createdAtIso,
      };
      upsertMemUserAccountLru(params.memState.userAccounts, hydrated);
      await emitAuthEvent('login_complete', resolvedRole);
      return {
        ok: true,
        created: false,
        account: hydrated,
        legalTermsReceipt: null,
      };
    }
  }

  const randomHash = await hashPasswordWebCrypto(randomBytes(24).toString('base64url') + 'Aa1!');
  const randomSalt = parsePbkdf2PasswordHash(randomHash)?.saltHexLower ?? '';
  const candidateAccountId = `acct_${randomBytes(8).toString('hex')}`;
  const createdAtIso = new Date().toISOString();

  if (typeof params.db?.createServerlessUserAccount === 'function') {
    let dbCreateRes: Awaited<ReturnType<ZeroDatabase['createServerlessUserAccount']>>;
    try {
      dbCreateRes = await params.db.createServerlessUserAccount({
        email: normalized,
        accountId: candidateAccountId,
        organizationId: params.defaultOrganizationId,
        passwordSalt: randomSalt,
        passwordHash: randomHash,
        role: params.defaultRole,
        createdAtIso,
      });
    } catch {
      return { ok: false, status: 503 };
    }

    if (!dbCreateRes.created) {
      const existingDbRow = dbCreateRes.account;
      const existingRole: UserRole =
        existingDbRow && isValidUserRole(existingDbRow.role)
          ? existingDbRow.role
          : params.defaultRole;
      const existingAccount: RegisteredLocalAccount = {
        email: normalized,
        accountId: existingDbRow?.accountId ?? candidateAccountId,
        organizationId: existingDbRow?.organizationId ?? params.defaultOrganizationId,
        role: existingRole,
        passwordHash: existingDbRow?.passwordHash ?? randomHash,
        createdAtIso: existingDbRow?.createdAtIso ?? createdAtIso,
      };
      upsertMemUserAccountLru(params.memState.userAccounts, existingAccount);
      await emitAuthEvent('login_complete', existingRole);
      return {
        ok: true,
        created: false,
        account: existingAccount,
        legalTermsReceipt: null,
      };
    }
  }

  const createdAccount: RegisteredLocalAccount = {
    email: normalized,
    accountId: candidateAccountId,
    organizationId: params.defaultOrganizationId,
    role: params.defaultRole,
    passwordHash: randomHash,
    createdAtIso,
  };
  upsertMemUserAccountLru(params.memState.userAccounts, createdAccount);

  const policyVersion =
    typeof params.termsVersionAccepted === 'string' &&
    params.termsVersionAccepted.trim().length > 0
      ? params.termsVersionAccepted.trim().slice(0, 80)
      : LEGAL_TERMS_POLICY_VERSION;
  const legalTermsReceipt =
    params.defaultOrganizationId && params.defaultOrganizationId !== 'default'
      ? await recordServerLegalTermsConsent({
          workspaceId: params.defaultOrganizationId,
          subjectIdentifier: normalized,
          decision: 'granted',
          policyVersion,
          request: params.request,
          db: params.db,
        }).catch(() => null)
      : null;

  await emitAuthEvent('signup_complete', params.defaultRole);
  return {
    ok: true,
    created: true,
    account: createdAccount,
    legalTermsReceipt,
  };
}

async function resolveRegisteredAccountAsync(
  email: string,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<RegisteredLocalAccount | null> {
  const normalized = normalizeEmail(email);
  const localAcct = memState.userAccounts.get(normalized);
  if (localAcct !== undefined) {
    return localAcct;
  }
  if (typeof db?.findServerlessUserAccount === 'function') {
    const fromDb = await db.findServerlessUserAccount(normalized).catch(() => null);
    if (fromDb !== null) {
      const resolvedRole: UserRole = isValidUserRole(fromDb.role) ? fromDb.role : 'analyst';
      const hydrated: RegisteredLocalAccount = {
        email: normalizeEmail(fromDb.email),
        accountId: fromDb.accountId,
        organizationId: fromDb.organizationId,
        role: resolvedRole,
        passwordHash: fromDb.passwordHash,
        createdAtIso: fromDb.createdAtIso,
      };
      upsertMemUserAccountLru(memState.userAccounts, hydrated);
      return hydrated;
    }
  }
  return null;
}

async function getServerUserMfaStateAsync(
  email: string,
  organizationId: string,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<{ readonly mfaSecretBase32: string; readonly mfaLastAcceptedStep?: number } | null> {
  const normalized = normalizeEmail(email);
  const acct = memState.userAccounts.get(normalized);
  if (
    acct !== undefined &&
    acct.organizationId === organizationId &&
    typeof acct.mfaSecretBase32 === 'string' &&
    acct.mfaSecretBase32.length > 0
  ) {
    return {
      mfaSecretBase32: acct.mfaSecretBase32,
      ...(acct.mfaLastAcceptedStep !== undefined
        ? { mfaLastAcceptedStep: acct.mfaLastAcceptedStep }
        : {}),
    };
  }
  const enrolled = memState.mfaEnrollments.get(mfaEnrollmentKey(normalized, organizationId));
  if (enrolled !== undefined && enrolled.mfaSecretBase32.length > 0) {
    return {
      mfaSecretBase32: enrolled.mfaSecretBase32,
      ...(enrolled.mfaLastAcceptedStep !== undefined
        ? { mfaLastAcceptedStep: enrolled.mfaLastAcceptedStep }
        : {}),
    };
  }
  if (typeof db?.getServerlessMfaEnrollment === 'function') {
    const fromDb = await db
      .getServerlessMfaEnrollment(normalized, organizationId)
      .catch(() => null);
    if (fromDb !== null && fromDb.mfaSecretBase32.length > 0) {
      memState.mfaEnrollments.set(mfaEnrollmentKey(normalized, organizationId), {
        email: normalized,
        organizationId,
        mfaSecretBase32: fromDb.mfaSecretBase32,
        ...(fromDb.mfaLastAcceptedStep !== undefined
          ? { mfaLastAcceptedStep: fromDb.mfaLastAcceptedStep }
          : {}),
      });
      return {
        mfaSecretBase32: fromDb.mfaSecretBase32,
        ...(fromDb.mfaLastAcceptedStep !== undefined
          ? { mfaLastAcceptedStep: fromDb.mfaLastAcceptedStep }
          : {}),
      };
    }
  }
  return null;
}

async function setServerUserMfaStateAsync(
  email: string,
  organizationId: string,
  state: { readonly mfaSecretBase32: string; readonly mfaLastAcceptedStep?: number },
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<void> {
  const normalized = normalizeEmail(email);
  const acct = memState.userAccounts.get(normalized);
  if (acct !== undefined && acct.organizationId === organizationId) {
    memState.userAccounts.set(normalized, {
      email: acct.email,
      ...(acct.accountId !== undefined ? { accountId: acct.accountId } : {}),
      organizationId: acct.organizationId,
      role: acct.role,
      passwordHash: acct.passwordHash,
      createdAtIso: acct.createdAtIso,
      mfaSecretBase32: state.mfaSecretBase32,
      ...(state.mfaLastAcceptedStep !== undefined
        ? { mfaLastAcceptedStep: state.mfaLastAcceptedStep }
        : {}),
    });
  }
  memState.mfaEnrollments.set(mfaEnrollmentKey(normalized, organizationId), {
    email: normalized,
    organizationId,
    mfaSecretBase32: state.mfaSecretBase32,
    ...(state.mfaLastAcceptedStep !== undefined
      ? { mfaLastAcceptedStep: state.mfaLastAcceptedStep }
      : {}),
  });
  if (typeof db?.saveServerlessMfaEnrollment === 'function') {
    await db
      .saveServerlessMfaEnrollment({
        email: normalized,
        organizationId,
        mfaSecretBase32: state.mfaSecretBase32,
        ...(state.mfaLastAcceptedStep !== undefined
          ? { mfaLastAcceptedStep: state.mfaLastAcceptedStep }
          : {}),
      })
      .catch(() => undefined);
  }
}

async function resolveServerStepUpStateAsync(
  session: UserSessionTokenPayload,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<{
  readonly userHas2faEnabled: boolean;
  readonly stepUpVerifiedAtIso: string | null;
}> {
  const mfaState = await getServerUserMfaStateAsync(
    session.sub,
    session.organizationId,
    db,
    memState,
  );
  const registryRecord =
    session.sid !== undefined
      ? memState.sessionRegistry.sessionsById.get(session.sid)
      : undefined;
  let registryMfa =
    registryRecord !== undefined &&
    registryRecord.organizationId === session.organizationId &&
    registryRecord.email === session.sub
      ? registryRecord.mfaVerifiedAtIso
      : null;
  if (
    registryMfa === null &&
    session.sid !== undefined &&
    typeof db?.isServerlessSessionActive === 'function'
  ) {
    const dbCheck = await db
      .isServerlessSessionActive(session.sid, session.sub, session.organizationId, session.fid)
      .catch(() => ({ active: false, mfaVerifiedAtIso: null }));
    if (dbCheck.active && dbCheck.mfaVerifiedAtIso !== null) {
      registryMfa = dbCheck.mfaVerifiedAtIso;
    }
  }
  const tokenMfa = session.mfaVerifiedAtIso ?? null;
  let stepUpVerifiedAtIso: string | null = registryMfa ?? tokenMfa;
  if (registryMfa !== null && tokenMfa !== null) {
    const regMs = Date.parse(registryMfa);
    const tokMs = Date.parse(tokenMfa);
    if (Number.isFinite(tokMs) && (!Number.isFinite(regMs) || tokMs > regMs)) {
      stepUpVerifiedAtIso = tokenMfa;
    }
  }
  const userHas2faEnabled = Boolean(mfaState?.mfaSecretBase32 || stepUpVerifiedAtIso);
  return { userHas2faEnabled, stepUpVerifiedAtIso };
}

function checkRegisterRateLimit(
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  const normalizedIp = ipKey.trim().toLowerCase() || '127.0.0.1';
  const existing = SERVER_REGISTER_RATE_MAP.get(normalizedIp);
  if (existing === undefined || nowMs - existing.windowStartMs >= REGISTER_RATE_WINDOW_MS) {
    if (SERVER_REGISTER_RATE_MAP.size >= MAX_RATE_LIMIT_MAP_ENTRIES) {
      const oldestKey = SERVER_REGISTER_RATE_MAP.keys().next().value;
      if (oldestKey !== undefined) {
        SERVER_REGISTER_RATE_MAP.delete(oldestKey);
      }
    }
    SERVER_REGISTER_RATE_MAP.set(normalizedIp, { count: 1, windowStartMs: nowMs });
    return { allowed: true };
  }
  if (existing.count >= REGISTER_RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.windowStartMs + REGISTER_RATE_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true };
}

function checkPasswordResetRateLimit(
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  const normalizedIp = ipKey.trim().toLowerCase() || '127.0.0.1';
  const existing = SERVER_PASSWORD_RESET_RATE_MAP.get(normalizedIp);
  if (existing === undefined || nowMs - existing.windowStartMs >= PASSWORD_RESET_RATE_WINDOW_MS) {
    if (SERVER_PASSWORD_RESET_RATE_MAP.size >= MAX_RATE_LIMIT_MAP_ENTRIES) {
      const oldestKey = SERVER_PASSWORD_RESET_RATE_MAP.keys().next().value;
      if (oldestKey !== undefined) {
        SERVER_PASSWORD_RESET_RATE_MAP.delete(oldestKey);
      }
    }
    SERVER_PASSWORD_RESET_RATE_MAP.set(normalizedIp, { count: 1, windowStartMs: nowMs });
    return { allowed: true };
  }
  if (existing.count >= PASSWORD_RESET_RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.windowStartMs + PASSWORD_RESET_RATE_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true };
}

function checkLean4CompileRateLimit(
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  const normalizedIp = ipKey.trim().toLowerCase() || '127.0.0.1';
  const existing = SERVER_LEAN4_COMPILE_RATE_MAP.get(normalizedIp);
  if (existing === undefined || nowMs - existing.windowStartMs >= LEAN4_COMPILE_RATE_WINDOW_MS) {
    if (SERVER_LEAN4_COMPILE_RATE_MAP.size >= MAX_RATE_LIMIT_MAP_ENTRIES) {
      const oldestKey = SERVER_LEAN4_COMPILE_RATE_MAP.keys().next().value;
      if (oldestKey !== undefined) {
        SERVER_LEAN4_COMPILE_RATE_MAP.delete(oldestKey);
      }
    }
    SERVER_LEAN4_COMPILE_RATE_MAP.set(normalizedIp, { count: 1, windowStartMs: nowMs });
    return { allowed: true };
  }
  if (existing.count >= LEAN4_COMPILE_RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.windowStartMs + LEAN4_COMPILE_RATE_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true };
}

function checkBoundedWindowRateLimit(
  map: Map<string, { count: number; windowStartMs: number }>,
  windowMs: number,
  maxRequests: number,
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  const normalizedIp = ipKey.trim().toLowerCase() || '127.0.0.1';
  const existing = map.get(normalizedIp);
  if (existing === undefined || nowMs - existing.windowStartMs >= windowMs) {
    if (map.size >= MAX_RATE_LIMIT_MAP_ENTRIES) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) {
        map.delete(oldestKey);
      }
    }
    map.set(normalizedIp, { count: 1, windowStartMs: nowMs });
    return { allowed: true };
  }
  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.windowStartMs + windowMs - nowMs) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true };
}

function checkLean4VerifyRateLimit(
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  return checkBoundedWindowRateLimit(
    SERVER_LEAN4_VERIFY_RATE_MAP,
    LEAN4_VERIFY_RATE_WINDOW_MS,
    LEAN4_VERIFY_RATE_MAX_REQUESTS,
    ipKey,
    nowMs,
  );
}

function checkFreeLibraryDownloadRateLimit(
  ipKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  return checkBoundedWindowRateLimit(
    SERVER_FREE_LIBRARY_DOWNLOAD_RATE_MAP,
    FREE_LIBRARY_DOWNLOAD_RATE_WINDOW_MS,
    FREE_LIBRARY_DOWNLOAD_RATE_MAX_REQUESTS,
    ipKey,
    nowMs,
  );
}

export interface DistBuildMeta {
  readonly buildHash: string;
  readonly version: string;
}

export function readDistBuildMeta(distMetaPath?: string): DistBuildMeta | null {
  const candidates: readonly string[] =
    typeof distMetaPath === 'string' && distMetaPath.trim().length > 0
      ? [path.resolve(distMetaPath)]
      : [
          path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'build-meta.json'),
          path.resolve(process.cwd(), 'dist', 'build-meta.json'),
        ];

  for (const candidatePath of candidates) {
    if (!existsSync(candidatePath)) {
      continue;
    }
    try {
      const raw = readFileSync(candidatePath, 'utf8');
      const parsed = JSON.parse(raw) as { buildHash?: unknown; version?: unknown };
      if (typeof parsed.buildHash !== 'string') {
        continue;
      }
      const cleanedHash = parsed.buildHash.replace(/[\r\n\0"'<>]/g, '').trim();
      if (cleanedHash.length === 0) {
        continue;
      }
      const cleanedVersion =
        typeof parsed.version === 'string'
          ? parsed.version.replace(/[\r\n\0"'<>]/g, '').trim()
          : '';
      return Object.freeze({
        buildHash: cleanedHash,
        version: cleanedVersion,
      });
    } catch {
      // Ignore malformed/unreadable build-meta and fall through safely.
    }
  }
  return null;
}

export function resolveAppBuildHash(
  env: Readonly<Record<string, string | undefined>> = process.env,
  options?: { readonly distMetaPath?: string; readonly ignoreDistMeta?: boolean },
): string {
  if (options?.ignoreDistMeta !== true) {
    const distMeta = readDistBuildMeta(options?.distMetaPath);
    if (distMeta !== null && distMeta.buildHash.length > 0) {
      return distMeta.buildHash;
    }
  }
  const candidates: readonly (string | undefined)[] = [
    env['ECBYTS_BUILD_HASH'],
    env['VERCEL_GIT_COMMIT_SHA'],
    env['GITHUB_SHA'],
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const cleaned = candidate.replace(/[\r\n\0"'<>]/g, '').trim();
      if (cleaned.length > 0) {
        return cleaned;
      }
    }
  }
  return 'dev-local';
}

function parseStrictHttpsOrigin(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (trimmed.length === 0 || /[\s;'"<>\\]/.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.length === 0 ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.search !== '' ||
      parsed.hash !== '' ||
      (parsed.pathname !== '/' && parsed.pathname !== '')
    ) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function parseStrictWasmBinBase(raw: string | undefined): {
  readonly valid: boolean;
  readonly binBase: string;
  readonly origin: string | null;
} {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (trimmed === '/lean-wasm') {
    return { valid: true, binBase: '/lean-wasm', origin: null };
  }
  if (trimmed.length === 0 || trimmed.includes('..') || /[\s;'"<>\\]/.test(trimmed)) {
    return { valid: false, binBase: '/lean-wasm', origin: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.length === 0 ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.search !== '' ||
      parsed.hash !== ''
    ) {
      return { valid: false, binBase: '/lean-wasm', origin: null };
    }
    return {
      valid: true,
      binBase: parsed.href.replace(/\/+$/, ''),
      origin: parsed.origin,
    };
  } catch {
    return { valid: false, binBase: '/lean-wasm', origin: null };
  }
}

function hasLocalLean4WasmBinaries(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  const dirsToCheck: string[] = [];
  const explicitDir = (env['ECBYTS_LEAN4_WASM_LOCAL_DIR'] ?? '').trim();
  if (explicitDir.length > 0) {
    dirsToCheck.push(explicitDir);
  }
  const repoRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  dirsToCheck.push(path.join(repoRootDir, 'dist', 'lean-wasm'));
  for (const dir of dirsToCheck) {
    if (existsSync(path.join(dir, 'lean.wasm')) || existsSync(path.join(dir, 'lean.wasm.gz'))) {
      return true;
    }
  }
  return false;
}

function resolveLean4WasmRuntimeConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): {
  readonly wasmBinBase: string;
  readonly wasmCdnOrigin: string | null;
  readonly wasmAvailable: boolean;
  readonly wasmAssetVersion: string;
} {
  const localPresent = hasLocalLean4WasmBinaries(env);
  const rawBinBase = (env['ECBYTS_LEAN4_WASM_BIN_BASE'] ?? '').trim();
  let wasmBinBase: string;
  let derivedOrigin: string | null;

  if (rawBinBase.length > 0) {
    const parsed = parseStrictWasmBinBase(rawBinBase);
    wasmBinBase = parsed.valid ? parsed.binBase : '/lean-wasm';
    derivedOrigin = parsed.valid ? parsed.origin : null;
  } else if (localPresent) {
    wasmBinBase = '/lean-wasm';
    derivedOrigin = null;
  } else {
    wasmBinBase = PINNED_R2_WASM_BIN_BASE;
    derivedOrigin = PINNED_R2_WASM_ORIGIN;
  }

  const overrideOrigin = parseStrictHttpsOrigin(env['ECBYTS_LEAN4_WASM_CDN_ORIGIN']);
  const wasmCdnOrigin = overrideOrigin ?? derivedOrigin;
  const wasmAvailable = derivedOrigin !== null || localPresent;

  const rawVer = (env['ECBYTS_LEAN4_WASM_VERSION'] ?? '').trim();
  const candidateVer = rawVer.length > 0 ? rawVer : resolveAppBuildHash(env);
  const wasmAssetVersion = candidateVer.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 32);

  return {
    wasmBinBase,
    wasmCdnOrigin,
    wasmAvailable,
    wasmAssetVersion,
  };
}

async function requireUserSessionAsync(
  request: Request,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<UserSessionTokenPayload | null> {
  const authCtx = authenticateRequestWithSource(request);
  if (authCtx === null || authCtx.payload.kind !== 'user_session') {
    return null;
  }
  if (!(await isUserSessionActiveAsync(authCtx.payload, db, memState))) {
    return null;
  }
  return authCtx.payload;
}

function revokeUserOrgSessionsLocal(
  registry: AuthSessionRegistry,
  userId: string,
  organizationId: string,
  nowIso: string,
): number {
  const normalizedUser = normalizeEmail(userId);
  const userSessions = registry.sessionIdsByUserId.get(normalizedUser);
  if (userSessions === undefined) {
    return 0;
  }
  let revokedCount = 0;
  for (const sid of userSessions) {
    const existing = registry.sessionsById.get(sid);
    if (
      existing !== undefined &&
      existing.email === normalizedUser &&
      existing.organizationId === organizationId &&
      existing.revokedAtIso === null
    ) {
      const res = revokeSingleSession(registry, sid, nowIso);
      if (res.revoked) {
        revokedCount += 1;
      }
    }
  }
  return revokedCount;
}

function checkShortLinkRateLimit(
  callerKey: string,
  nowMs: number,
): { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSec: number } {
  const existing = SERVER_SHORT_LINK_RATE_MAP.get(callerKey);
  if (existing === undefined || nowMs - existing.windowStartMs >= SHORT_LINK_RATE_WINDOW_MS) {
    if (SERVER_SHORT_LINK_RATE_MAP.size >= MAX_RATE_LIMIT_MAP_ENTRIES) {
      const oldestKey = SERVER_SHORT_LINK_RATE_MAP.keys().next().value;
      if (oldestKey !== undefined) {
        SERVER_SHORT_LINK_RATE_MAP.delete(oldestKey);
      }
    }
    SERVER_SHORT_LINK_RATE_MAP.set(callerKey, { count: 1, windowStartMs: nowMs });
    return { allowed: true };
  }
  if (existing.count >= SHORT_LINK_RATE_MAX_REQUESTS) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.windowStartMs + SHORT_LINK_RATE_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true };
}

const OAUTH_MCP_ALLOWED_CORS_ORIGINS: ReadonlySet<string> = new Set([
  'https://claude.ai',
  'https://claude.com',
  'https://chatgpt.com',
]);

const OAUTH_DCR_CLIENT_PREFIX = 'ecbt_dcr_' as const;
const OAUTH_CSRF_TTL_SECONDS = 600;
const OAUTH_AUTH_CODE_TTL_SECONDS = 120;
const OAUTH_REFRESH_TOKEN_TTL_SECONDS = 30 * 86_400;
const OAUTH_CODE_CHALLENGE_S256_REGEX = /^[A-Za-z0-9_-]{43,128}$/;
const OAUTH_MAX_STATE_LENGTH = 512;
const OAUTH_MAX_CLIENT_NAME_LENGTH = 120;
const OAUTH_MAX_REDIRECT_URIS = 8;

const OAUTH_DEFAULT_SCOPES: readonly McpPrivilegeScope[] = Object.freeze([
  'read_only',
  'simulate_pure',
]);

const OAUTH_SCOPE_LABELS_PT_BR: Readonly<Record<McpPrivilegeScope, string>> = Object.freeze({
  read_only: 'Leitura de projetos, catálogos normativos e consultas técnicas (somente leitura)',
  simulate_pure: 'Execução de simulações e cálculos determinísticos sem alterar dados salvos',
  mutate_twin: 'Criação e atualização de elementos nos projetos do seu espaço de trabalho',
  custody_sign: 'Emissão e verificação de envelopes de custódia técnica e autodeclarações',
});

interface OAuthRegisteredClientPayload {
  readonly clientName: string;
  readonly redirectUris: readonly string[];
  readonly issuedAtSec: number;
}

interface OAuthConsentCsrfPayload {
  readonly sub: string;
  readonly organizationId: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly scopes: readonly McpPrivilegeScope[];
  readonly issuedAtSec: number;
  readonly expiresAtSec: number;
}

interface OAuthAuthorizationCodePayload {
  readonly jti: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly codeChallenge: string;
  readonly sub: string;
  readonly organizationId: string;
  readonly role: UserRole;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly issuedAtSec: number;
  readonly expiresAtSec: number;
}

interface OAuthRefreshTokenPayload {
  readonly jti: string;
  readonly clientId: string;
  readonly agentId: string;
  readonly sub: string;
  readonly organizationId: string;
  readonly role: UserRole;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly issuedAtSec: number;
  readonly expiresAtSec: number;
}

function buildOAuthMcpCorsHeaders(
  request: Request,
  options: { readonly allowWildcard: boolean; readonly methods: string },
): Record<string, string> {
  const rawOrigin = (request.headers.get('origin') ?? '').trim();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': options.methods,
    'Access-Control-Allow-Headers':
      'Authorization, Content-Type, Accept, Idempotency-Key, MCP-Protocol-Version, Mcp-Session-Id',
    'Access-Control-Expose-Headers':
      'WWW-Authenticate, Mcp-Session-Id, Idempotency-Key, X-Idempotency-Replay',
    'Access-Control-Max-Age': '600',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  };
  if (rawOrigin.length > 0 && OAUTH_MCP_ALLOWED_CORS_ORIGINS.has(rawOrigin)) {
    headers['Access-Control-Allow-Origin'] = rawOrigin;
    headers['Vary'] = 'Origin';
  } else if (options.allowWildcard) {
    headers['Access-Control-Allow-Origin'] = '*';
  }
  return headers;
}

function escapeOAuthHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function readOAuthRequestParams(
  request: Request,
  maxBytes: number,
): Promise<
  | { readonly ok: true; readonly params: Readonly<Record<string, string>> }
  | { readonly ok: false; readonly status: number; readonly error: string }
> {
  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'invalid_request' };
  }
  const sizeCheck = validateRequestBodySizeBytes(Buffer.byteLength(bodyText, 'utf8'), maxBytes);
  if (!sizeCheck.ok) {
    return { ok: false, status: sizeCheck.httpStatus, error: sizeCheck.errorCode };
  }
  const contentType = (request.headers.get('content-type') ?? '').toLowerCase();
  const trimmed = bodyText.trim();
  const isJson =
    contentType.includes('application/json') ||
    (!contentType.includes('application/x-www-form-urlencoded') && trimmed.startsWith('{'));

  const out: Record<string, string> = {};
  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      return { ok: false, status: 400, error: 'invalid_request' };
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'invalid_request' };
    }
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof val === 'string') {
        out[key] = val;
      } else if (typeof val === 'number' || typeof val === 'boolean') {
        out[key] = String(val);
      }
    }
    return { ok: true, params: out };
  }

  const formParams = new URLSearchParams(bodyText);
  formParams.forEach((value, key) => {
    if (!(key in out)) {
      out[key] = value;
    }
  });
  return { ok: true, params: out };
}

function parseAndVerifyRegisteredOAuthClient(
  clientId: string,
  serviceOrigin: string,
): OAuthRegisteredClientPayload | null {
  if (typeof clientId !== 'string' || !clientId.startsWith(OAUTH_DCR_CLIENT_PREFIX)) {
    return null;
  }
  const signedPart = clientId.slice(OAUTH_DCR_CLIENT_PREFIX.length);
  const verified = verifyOAuthEnvelopeToken<OAuthRegisteredClientPayload>('oauth_client', signedPart);
  if (!verified.ok) {
    return null;
  }
  const payload = verified.payload;
  if (
    typeof payload.clientName !== 'string' ||
    payload.clientName.trim().length === 0 ||
    payload.clientName.length > OAUTH_MAX_CLIENT_NAME_LENGTH ||
    !Array.isArray(payload.redirectUris) ||
    payload.redirectUris.length === 0 ||
    payload.redirectUris.length > OAUTH_MAX_REDIRECT_URIS
  ) {
    return null;
  }
  for (const uri of payload.redirectUris) {
    if (typeof uri !== 'string' || !isAllowedOAuthRedirectUri(uri, serviceOrigin)) {
      return null;
    }
  }
  return payload;
}

function parseRequestedOAuthScopes(
  rawScope: string,
):
  | { readonly ok: true; readonly scopes: readonly McpPrivilegeScope[] }
  | { readonly ok: false; readonly invalidScope: string } {
  const trimmed = rawScope.trim();
  if (trimmed.length === 0) {
    return { ok: true, scopes: OAUTH_DEFAULT_SCOPES };
  }
  const scopes: McpPrivilegeScope[] = [];
  const seen = new Set<McpPrivilegeScope>();
  for (const token of trimmed.split(/\s+/)) {
    if (token.length === 0) {
      continue;
    }
    if (!isValidMcpPrivilegeScope(token)) {
      return { ok: false, invalidScope: token };
    }
    if (!seen.has(token)) {
      seen.add(token);
      scopes.push(token);
    }
  }
  return { ok: true, scopes: scopes.length > 0 ? scopes : OAUTH_DEFAULT_SCOPES };
}

function clampOAuthScopesForRole(
  requestedScopes: readonly McpPrivilegeScope[],
  role: UserRole,
): readonly McpPrivilegeScope[] {
  const allowedSet = new Set<McpPrivilegeScope>(getAllowedMcpScopesForRole(role));
  const clamped = requestedScopes.filter((scope) => allowedSet.has(scope));
  return clamped.length > 0 ? Object.freeze(clamped) : Object.freeze(['read_only' as const]);
}

function deriveOAuthAgentId(clientName: string): string {
  const slug = clientName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const candidate = `oauth:${slug.length > 0 ? slug : 'mcp-client'}`;
  return isValidAgentId(candidate) ? candidate : 'oauth:mcp-client';
}

function buildOAuthConsentPageHtml(params: {
  readonly nonce: string;
  readonly clientName: string;
  readonly redirectUri: string;
  readonly redirectHost: string;
  readonly userEmail: string;
  readonly organizationId: string;
  readonly grantedScopes: readonly McpPrivilegeScope[];
  readonly clientId: string;
  readonly codeChallenge: string;
  readonly state: string;
  readonly csrfToken: string;
}): string {
  const scopeListHtml = params.grantedScopes
    .map((scope) => {
      const description = OAUTH_SCOPE_LABELS_PT_BR[scope];
      return `<li><strong><code>${escapeOAuthHtmlText(scope)}</code></strong> — ${escapeOAuthHtmlText(description)}</li>`;
    })
    .join('');

  return [
    '<!DOCTYPE html>',
    '<html lang="pt-BR">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <title>Autorizar acesso MCP — Ecbyts</title>',
    `  <style nonce="${escapeOAuthHtmlText(params.nonce)}">`,
    '    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b1220;color:#e5edf7}',
    '    .card{width:100%;max-width:560px;background:#111b2e;border:1px solid #233352;border-radius:14px;padding:28px;box-shadow:0 18px 48px rgba(0,0,0,.35)}',
    '    h1{margin:0 0 8px;font-size:1.35rem;color:#f8fafc}p{margin:0 0 14px;line-height:1.5;color:#cbd5e1;font-size:.95rem}',
    '    .meta{background:#0b1324;border:1px solid #1e2d4a;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:.9rem}',
    '    .meta div{margin:6px 0}.label{color:#94a3b8;font-weight:600}',
    '    ul{margin:10px 0 20px;padding-left:20px;line-height:1.55;font-size:.92rem}li{margin:6px 0}',
    '    code{background:#1b2942;color:#7dd3fc;padding:2px 6px;border-radius:5px;font-size:.86rem}',
    '    .actions{display:flex;gap:12px;margin-top:20px}',
    '    button{flex:1;padding:12px 16px;border-radius:9px;font-size:.95rem;font-weight:600;cursor:pointer;border:1px solid transparent}',
    '    .approve{background:#10b981;color:#052e16}.approve:hover{background:#34d399}',
    '    .deny{background:#1e293b;color:#f8fafc;border-color:#334155}.deny:hover{background:#334155}',
    '  </style>',
    '</head>',
    '<body>',
    '  <main class="card">',
    '    <h1>Autorizar acesso via OAuth 2.1 (MCP)</h1>',
    `    <p>O aplicativo <strong>${escapeOAuthHtmlText(params.clientName)}</strong> solicita permissão para acessar sua conta Ecbyts por meio do servidor MCP.</p>`,
    '    <section class="meta" aria-label="Detalhes da solicitação">',
    `      <div><span class="label">Aplicativo:</span> ${escapeOAuthHtmlText(params.clientName)}</div>`,
    `      <div><span class="label">Destino do redirecionamento:</span> <code>${escapeOAuthHtmlText(params.redirectHost)}</code></div>`,
    `      <div><span class="label">Conta autenticada:</span> ${escapeOAuthHtmlText(params.userEmail)}</div>`,
    `      <div><span class="label">Organização:</span> <code>${escapeOAuthHtmlText(params.organizationId)}</code></div>`,
    '    </section>',
    '    <p><strong>Permissões concedidas nesta sessão:</strong></p>',
    `    <ul>${scopeListHtml}</ul>`,
    '    <form method="POST" action="/oauth/authorize">',
    '      <input type="hidden" name="response_type" value="code" />',
    '      <input type="hidden" name="code_challenge_method" value="S256" />',
    `      <input type="hidden" name="client_id" value="${escapeOAuthHtmlText(params.clientId)}" />`,
    `      <input type="hidden" name="redirect_uri" value="${escapeOAuthHtmlText(params.redirectUri)}" />`,
    `      <input type="hidden" name="code_challenge" value="${escapeOAuthHtmlText(params.codeChallenge)}" />`,
    `      <input type="hidden" name="state" value="${escapeOAuthHtmlText(params.state)}" />`,
    `      <input type="hidden" name="scope" value="${escapeOAuthHtmlText(params.grantedScopes.join(' '))}" />`,
    `      <input type="hidden" name="csrf_token" value="${escapeOAuthHtmlText(params.csrfToken)}" />`,
    '      <div class="actions">',
    '        <button type="submit" name="decision" value="approve" class="approve">Autorizar acesso</button>',
    '        <button type="submit" name="decision" value="deny" class="deny">Negar</button>',
    '      </div>',
    '    </form>',
    '  </main>',
    '</body>',
    '</html>',
  ].join('\n');
}

function unauthorizedMcpTokenResponse(
  origin: string,
  pathname: string,
  rawBearer?: string | null,
  extraHeaders?: Readonly<Record<string, string>>,
): Response {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const resourceSuffix = pathname === '/mcp' ? '/mcp' : '/api/mcp';
  const resourceMetadataUrl = `${normalizedOrigin}/.well-known/oauth-protected-resource${resourceSuffix}`;
  const wwwAuthenticate = `Bearer realm="ecbyts-mcp", resource_metadata="${resourceMetadataUrl}"`;

  if (typeof rawBearer === 'string' && rawBearer.startsWith('ecb_live_')) {
    return jsonResponse(
      {
        ok: false,
        error: 'legacy_ecb_live_key_retired',
        message:
          'Legacy ecb_live_* keys are retired in ecbyts-zero. Authenticate via OAuth 2.1 at /mcp or mint a scoped token at POST /api/auth/mcp-token.',
        oauth_protected_resource: resourceMetadataUrl,
      },
      401,
      {
        'WWW-Authenticate': wwwAuthenticate,
        ...extraHeaders,
      },
    );
  }

  return jsonResponse(
    {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32001,
        message: 'Invalid or expired Bearer token',
        data: {
          errorCode: 'UNAUTHORIZED_MCP_TOKEN',
          resource_metadata: resourceMetadataUrl,
        },
      },
    },
    401,
    {
      'WWW-Authenticate': wwwAuthenticate,
      ...extraHeaders,
    },
  );
}

async function handleMcpJsonRpcPost(
  request: Request,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
  scopedDb: ScopedDatabase,
  origin: string,
  pathname: string,
  options: { readonly requireAuth: boolean },
): Promise<Response> {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const corsHeaders = buildOAuthMcpCorsHeaders(request, {
    allowWildcard: false,
    methods: 'POST, OPTIONS',
  });
  const rawAuthHeader = request.headers.get('authorization');
  let effectiveScopes: readonly McpPrivilegeScope[] = DEFAULT_MCP_CALLER_SCOPES;
  let agentId = 'anonymous-readonly-agent';
  let actorEmail: string | undefined;
  let organizationId: string = PUBLIC_DEMO_MCP_ORG_ID;

  if (rawAuthHeader === null && options.requireAuth) {
    const resourceMetadataUrl = `${normalizedOrigin}/.well-known/oauth-protected-resource/mcp`;
    return jsonResponse(
      {
        ok: false,
        error: 'unauthorized_mcp_oauth_required',
        resource_metadata: resourceMetadataUrl,
      },
      401,
      {
        'WWW-Authenticate': `Bearer realm="ecbyts-mcp", resource_metadata="${resourceMetadataUrl}"`,
        ...corsHeaders,
      },
    );
  }

  if (rawAuthHeader !== null) {
    const bearerToken = extractBearerToken(request);
    if (bearerToken === null) {
      return unauthorizedMcpTokenResponse(
        normalizedOrigin,
        pathname,
        rawAuthHeader.trim(),
        corsHeaders,
      );
    }
    if (bearerToken.startsWith('ecb_live_')) {
      return unauthorizedMcpTokenResponse(normalizedOrigin, pathname, bearerToken, corsHeaders);
    }
    const verified = verifySignedToken(bearerToken);
    if (!verified.ok) {
      return unauthorizedMcpTokenResponse(normalizedOrigin, pathname, bearerToken, corsHeaders);
    }
    if (verified.payload.kind === 'mcp_token') {
      const tokenKey = deriveMcpTokenKey(verified.payload, bearerToken);
      if (memState.revokedMcpTokenKeys.has(tokenKey)) {
        return unauthorizedMcpTokenResponse(normalizedOrigin, pathname, bearerToken, corsHeaders);
      }
      if (typeof db?.isServerlessMcpTokenRevoked === 'function') {
        const isRevokedInDb = await db
          .isServerlessMcpTokenRevoked(tokenKey)
          .catch(() => false);
        if (isRevokedInDb) {
          memState.revokedMcpTokenKeys.add(tokenKey);
          return unauthorizedMcpTokenResponse(normalizedOrigin, pathname, bearerToken, corsHeaders);
        }
      }
      effectiveScopes = verified.payload.grantedScopes;
      agentId = verified.payload.agentId;
      actorEmail = verified.payload.issuedByEmail;
      organizationId = verified.payload.organizationId;
    } else {
      if (!(await isUserSessionActiveAsync(verified.payload, db, memState))) {
        return unauthorizedMcpTokenResponse(normalizedOrigin, pathname, bearerToken, corsHeaders);
      }
      effectiveScopes = getAllowedMcpScopesForRole(verified.payload.role);
      agentId = verified.payload.sub;
      actorEmail = verified.payload.sub;
      organizationId = verified.payload.organizationId;
    }
  }

  let payload: unknown;
  try {
    const bodyText = await request.text();
    const sizeCheck = validateRequestBodySizeBytes(
      Buffer.byteLength(bodyText, 'utf8'),
      DEFAULT_MAX_JSON_BODY_BYTES,
    );
    if (!sizeCheck.ok) {
      return jsonResponse({ ok: false, error: sizeCheck.errorCode }, sizeCheck.httpStatus, corsHeaders);
    }
    payload = JSON.parse(bodyText);
  } catch {
    return jsonResponse(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      400,
      corsHeaders,
    );
  }

  const rawIdempotencyKey = request.headers.get('idempotency-key')?.trim() ?? '';
  if (rawIdempotencyKey.length > 256) {
    return jsonResponse(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32600,
          message: 'Invalid Idempotency-Key header: maximum length is 256 characters.',
          data: { errorCode: 'INVALID_IDEMPOTENCY_KEY' },
        },
      },
      400,
      corsHeaders,
    );
  }

  const idempotencyCacheKey =
    rawIdempotencyKey.length > 0
      ? `${organizationId}::${agentId}::${effectiveScopes.join(',')}::${rawIdempotencyKey}`
      : null;

  if (idempotencyCacheKey !== null) {
    const cached =
      typeof scopedDb?.getMcpIdempotencyReply === 'function'
        ? await scopedDb.getMcpIdempotencyReply(idempotencyCacheKey, organizationId)
        : (MCP_IDEMPOTENCY_CACHE.get(idempotencyCacheKey) ?? null);
    if (cached !== null) {
      return new Response(cached.bodyText, {
        status: cached.status,
        headers: withSecurityHeaders({
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'Idempotency-Key': rawIdempotencyKey,
          'X-Idempotency-Replay': 'true',
          ...corsHeaders,
        }),
      });
    }
  }

  const { server: tenantMcpServer, dbProjectIds } = await resolveTenantMcpServerForOrg(
    organizationId,
    scopedDb,
  );
  const beforeDigests = new Map<string, string>();
  if (
    organizationId !== PUBLIC_DEMO_MCP_ORG_ID &&
    dbProjectIds.size > 0 &&
    effectiveScopes.includes('mutate_twin')
  ) {
    for (const pid of dbProjectIds) {
      const snap = tenantMcpServer.getTwinSnapshot(pid);
      if (snap !== undefined) {
        beforeDigests.set(pid, JSON.stringify(snap));
      }
    }
  }
  const rpcReply = await tenantMcpServer.handleRequest(payload, {
    agentId,
    grantedScopes: effectiveScopes,
  });
  if (beforeDigests.size > 0 && typeof scopedDb?.saveProject === 'function') {
    for (const [pid, beforeJson] of beforeDigests.entries()) {
      const afterSnap = tenantMcpServer.getTwinSnapshot(pid);
      if (afterSnap !== undefined && JSON.stringify(afterSnap) !== beforeJson) {
        await scopedDb.saveProject(afterSnap, actorEmail ?? agentId, organizationId);
      }
    }
  }
  const bodyText = JSON.stringify(rpcReply);

  if (idempotencyCacheKey !== null) {
    if (typeof scopedDb?.saveMcpIdempotencyReply === 'function') {
      await scopedDb.saveMcpIdempotencyReply(
        idempotencyCacheKey,
        agentId,
        200,
        bodyText,
        organizationId,
      );
    } else {
      storeIdempotentReply(idempotencyCacheKey, { status: 200, bodyText });
    }
    return new Response(bodyText, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Idempotency-Key': rawIdempotencyKey,
        'X-Idempotency-Replay': 'false',
        ...corsHeaders,
      }),
    });
  }

  return new Response(bodyText, {
    status: 200,
    headers: withSecurityHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    }),
  });
}

function buildEcbtV2JsonSchema(origin: string): Readonly<Record<string, unknown>> {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `${normalizedOrigin}/.well-known/ecbt-v2.schema.json`,
    title: 'ecbyts-zero .ecbt v2 Multi-Digest Custody Envelope',
    description:
      'Deterministic RFC 8785 JCS canonicalized custody envelope with dual SHA-256 and FIPS 202 SHA3-256 digests and Layer-1 physical invariant checks.',
    type: 'object',
    additionalProperties: false,
    required: [
      'containerSchema',
      'canonicalization',
      'digests',
      'invariantsL1',
      'logicalShadowCells',
    ],
    properties: {
      containerSchema: {
        type: 'string',
        const: 'ecbt.container/2.0.0',
        description: 'Fixed schema identifier for .ecbt v2 custody envelopes.',
      },
      canonicalization: {
        type: 'string',
        const: 'rfc8785-jcs',
        description: 'JSON Canonicalization Scheme (RFC 8785).',
      },
      digests: {
        type: 'object',
        additionalProperties: false,
        required: ['sha-256', 'sha3-256'],
        properties: {
          'sha-256': {
            type: 'string',
            pattern: '^[0-9a-f]{64}$',
            description: 'Lowercase 64-hex SHA-256 digest of the canonical snapshot payload.',
          },
          'sha3-256': {
            type: 'string',
            pattern: '^[0-9a-f]{64}$',
            description: 'Lowercase 64-hex FIPS 202 SHA3-256 digest of the canonical snapshot payload.',
          },
        },
      },
      invariantsL1: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['code', 'title', 'verdict', 'checkedCount', 'violationCount', 'summary'],
          properties: {
            code: {
              type: 'string',
              enum: ['INV-DIM-001', 'INV-CRS-002', 'INV-ND-003', 'INV-HYD-004', 'INV-KRIG-006'],
            },
            title: { type: 'string', minLength: 1 },
            verdict: {
              type: 'string',
              enum: ['passed', 'violated', 'logical_shadow_masked'],
            },
            checkedCount: { type: 'integer', minimum: 0 },
            violationCount: { type: 'integer', minimum: 0 },
            summary: { type: 'string', minLength: 1 },
          },
        },
      },
      logicalShadowCells: {
        type: 'integer',
        minimum: 0,
        description: 'Count of spatial grid cells masked as Logical Shadow Zone without sampling support.',
      },
    },
  };
}

function storeIdempotentReply(cacheKey: string, reply: CachedMcpIdempotentReply): void {
  if (MCP_IDEMPOTENCY_CACHE.size >= MCP_IDEMPOTENCY_MAX_ENTRIES) {
    const oldestKey = MCP_IDEMPOTENCY_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      MCP_IDEMPOTENCY_CACHE.delete(oldestKey);
    }
  }
  MCP_IDEMPOTENCY_CACHE.set(cacheKey, reply);
}

const LOCAL_LGPD_CONSENT_BANNER_JS = [
  `self.ecbytsSetConsentV2=function(granted){var b=Boolean(granted);var s=b?'granted':'denied';try{if(self.localStorage){self.localStorage.setItem('${CONSENT_MODE_V2_STORAGE_KEY}',s);}if(!b){if(self.sessionStorage){self.sessionStorage.removeItem('${CLICK_ATTRIBUTION_SESSION_KEY}');self.sessionStorage.removeItem('ecbyts_zero_utm_v1');}if(typeof document!=='undefined'){document.cookie='ecbyts_utm=; Max-Age=0; Path=/; SameSite=Lax';}}}catch(e){}try{var bn=document.getElementById('ecbyts-consent-banner');if(bn){bn.hidden=true;}}catch(e){}try{if(typeof fetch==='function'){var hdr={'Content-Type':'application/json'};var ck=(typeof document!=='undefined'&&document.cookie)||'';var m=/(?:^|;\\s*)ecbyts_csrf=([^;]+)/.exec(ck);if(m&&m[1]){hdr['x-csrf-token']=decodeURIComponent(m[1]);}fetch('/api/consent/advertising',{method:'POST',credentials:'same-origin',headers:hdr,body:JSON.stringify({decision:b?'granted':'revoked',policyVersion:'${ADVERTISING_CONSENT_POLICY_VERSION}'})}).catch(function(){});}}catch(e){}};`,
  `(function(){var show=function(){try{var saved=self.localStorage?self.localStorage.getItem('${CONSENT_MODE_V2_STORAGE_KEY}'):null;var b=document.getElementById('ecbyts-consent-banner');if(b&&saved!=='granted'&&saved!=='denied'){b.hidden=false;}}catch(e){}};if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',show);}else{show();}document.addEventListener('click',function(ev){var t=ev&&ev.target&&ev.target.closest?ev.target.closest('[data-ecbyts-consent-action]'):null;if(!t){return;}var ca=t.getAttribute('data-ecbyts-consent-action');if(ca==='accept'||ca==='essential'){self.ecbytsSetConsentV2(ca==='accept');var b=document.getElementById('ecbyts-consent-banner');if(b){b.hidden=true;}}});})();`,
].join('');

const LAZY_TRUSTED_STYLE_DIGESTS = new Set<string>([
  createHash('sha256').update(CONSENT_BANNER_CSS, 'utf8').digest('base64'),
]);
const LAZY_TRUSTED_SCRIPT_DIGESTS = new Set<string>([
  createHash('sha256').update(buildGoogleAdsInlineInitJs(DEFAULT_GOOGLE_ADS_TAG_ID), 'utf8').digest('base64'),
  createHash('sha256').update(buildGoogleAdsSpaStaticHeadJs(DEFAULT_GOOGLE_ADS_TAG_ID), 'utf8').digest('base64'),
  createHash('sha256').update(LOCAL_LGPD_CONSENT_BANNER_JS, 'utf8').digest('base64'),
]);
const LAZY_LOADED_SSR_DIGEST_GROUPS = new Set<string>();

function registerTrustedTemplateDigests(templateHtml: string): void {
  const styleRe = /<style>([\s\S]*?)<\/style>/g;
  let mStyle = styleRe.exec(templateHtml);
  while (mStyle !== null) {
    const css = mStyle[1] ?? '';
    LAZY_TRUSTED_STYLE_DIGESTS.add(createHash('sha256').update(css, 'utf8').digest('base64'));
    mStyle = styleRe.exec(templateHtml);
  }

  const scriptRe = /<script>([\s\S]*?)<\/script>/g;
  let mScript = scriptRe.exec(templateHtml);
  while (mScript !== null) {
    const js = mScript[1] ?? '';
    if (js.trim().length > 0) {
      LAZY_TRUSTED_SCRIPT_DIGESTS.add(createHash('sha256').update(js, 'utf8').digest('base64'));
    }
    mScript = scriptRe.exec(templateHtml);
  }
}

function resolveSsrDigestGroupKey(html: string): string | null {
  const surfaceMatch = /\bdata-ecbyts-surface="([^"]+)"/.exec(html);
  if (surfaceMatch === null) {
    return null;
  }
  const surface = (surfaceMatch[1] ?? '').trim();
  if (surface === 'home') return 'landing';
  if (surface === 'faq') return 'faq';
  if (
    surface === 'docs' ||
    surface === 'api_docs' ||
    surface === 'references' ||
    surface === 'docs_hub' ||
    surface === 'docs_references' ||
    surface === 'docs_api' ||
    surface.startsWith('docs_')
  ) {
    return 'docs';
  }
  if (surface === 'news' || surface.startsWith('news_')) return 'news';
  if (surface === 'consultoria') return 'consultoria';
  if (surface === 'verify_stamp') return 'verify_stamp';
  if (surface === 'library' || surface === 'marketplace') return 'library';
  if (surface === 'prize') return 'prize';
  if (surface === 'free_tools_hub' || surface.startsWith('free_tool_')) return 'free_tools';
  return 'commercial_shared';
}

function ensureLazySsrDigestGroup(groupKey: string | null): void {
  if (groupKey === null || LAZY_LOADED_SSR_DIGEST_GROUPS.has(groupKey)) {
    return;
  }
  const fixedOrigin = 'https://ecbyts.com';
  switch (groupKey) {
    case 'landing':
      registerTrustedTemplateDigests(renderLandingPageHtml({ origin: fixedOrigin, locale: 'pt-BR' }));
      break;
    case 'faq':
      registerTrustedTemplateDigests(renderFaqPageHtml({ origin: fixedOrigin, locale: 'pt-BR' }));
      break;
    case 'docs':
      registerTrustedTemplateDigests(renderDocsHubHtml(fixedOrigin, 'pt-BR'));
      registerTrustedTemplateDigests(renderReferencesHtml(fixedOrigin, 'pt-BR'));
      registerTrustedTemplateDigests(renderApiDocsHtml(fixedOrigin, 'pt-BR'));
      break;
    case 'news':
      registerTrustedTemplateDigests(renderNewsIndexHtml(fixedOrigin, 'pt-BR'));
      break;
    case 'consultoria':
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/consultoria', { origin: fixedOrigin }).html);
      break;
    case 'verify_stamp':
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/verify-stamp', { origin: fixedOrigin }).html);
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/verify-stamp', { origin: fixedOrigin, locale: 'en-US' }).html);
      break;
    case 'library':
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/library', { origin: fixedOrigin }).html);
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/marketplace', { origin: fixedOrigin }).html);
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/marketplace', { origin: fixedOrigin, locale: 'en-US' }).html);
      break;
    case 'prize':
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/prize', { origin: fixedOrigin }).html);
      break;
    case 'free_tools':
      registerTrustedTemplateDigests(renderFreeEnvironmentalToolsHubHtml({ origin: fixedOrigin }));
      registerTrustedTemplateDigests(renderFreeEnvironmentalToolHtml('conama_420_cetesb', { origin: fixedOrigin }));
      registerTrustedTemplateDigests(renderFreeEnvironmentalToolHtml('inventario_gee_iso_14064', { origin: fixedOrigin }));
      registerTrustedTemplateDigests(renderFreeEnvironmentalToolHtml('verificador_lean4', { origin: fixedOrigin }));
      break;
    default:
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/pricing', { origin: fixedOrigin }).html);
      registerTrustedTemplateDigests(resolveCommercialOrLegalPage('/pricing', { origin: fixedOrigin, locale: 'en-US' }).html);
      break;
  }
  LAZY_LOADED_SSR_DIGEST_GROUPS.add(groupKey);
}

/**
 * Hardened CSP builder (AT-150 / BE2-02): NEVER scrapes arbitrary `<script>` tags to whitelist injected payloads.
 * Lazily computes trusted `<style>` and `<script>` SHA-256 digests per surface (0 cold-start multi-page pre-render)
 * and emits per-invocation CSPRNG nonces + SHA-256 digests on trusted SSR blocks.
 */
export function applyTrustedHtmlCsp(
  html: string,
  options?: { readonly includeGoogleTagDomains?: boolean },
): {
  readonly html: string;
  readonly csp: string;
  readonly nonce: string;
} {
  ensureLazySsrDigestGroup(resolveSsrDigestGroupKey(html));
  const nonce = randomBytes(16).toString('base64');
  const matchedStyleDigests: string[] = [];
  const matchedScriptDigests: string[] = [];
  let hasTrustedExternalGoogleTag = false;

  let transformedHtml = html.replace(
    /<style>([\s\S]*?)<\/style>/g,
    (fullMatch: string, cssBody: string) => {
      const digest = createHash('sha256').update(cssBody, 'utf8').digest('base64');
      if (!LAZY_TRUSTED_STYLE_DIGESTS.has(digest)) {
        return fullMatch;
      }
      matchedStyleDigests.push(`'sha256-${digest}'`);
      return `<style nonce="${nonce}">${cssBody}</style>`;
    },
  );

  transformedHtml = transformedHtml.replace(
    /<script>([\s\S]*?)<\/script>/g,
    (fullMatch: string, jsBody: string) => {
      const digest = createHash('sha256').update(jsBody, 'utf8').digest('base64');
      if (!LAZY_TRUSTED_SCRIPT_DIGESTS.has(digest)) {
        return fullMatch;
      }
      matchedScriptDigests.push(`'sha256-${digest}'`);
      return `<script nonce="${nonce}">${jsBody}</script>`;
    },
  );

  transformedHtml = transformedHtml.replace(
    /<script async src="(https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=AW-[0-9]{6,16})"><\/script>/g,
    (_fullMatch: string, gtagSrc: string) => {
      hasTrustedExternalGoogleTag = true;
      return `<script async src="${gtagSrc}" nonce="${nonce}"></script>`;
    },
  );

  if (
    matchedStyleDigests.length === 0 &&
    matchedScriptDigests.length === 0 &&
    !hasTrustedExternalGoogleTag &&
    options?.includeGoogleTagDomains !== true
  ) {
    const strictFallbackCsp =
      RECOMMENDED_SECURITY_HEADERS['Content-Security-Policy'] ??
      "default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'";
    return {
      html: transformedHtml,
      csp: strictFallbackCsp,
      nonce,
    };
  }

  const csp = buildSurgicalHtmlContentSecurityPolicy({
    nonce,
    styleSha256Tokens: matchedStyleDigests,
    scriptSha256Tokens: matchedScriptDigests,
    includeGoogleTagDomains: options?.includeGoogleTagDomains ?? true,
  });

  return {
    html: transformedHtml,
    csp,
    nonce,
  };
}

/**
 * Injects Google Tag + LGPD Consent Mode v2 banner on public domains, and falls back to the
 * pure zero-external-tag LGPD consent banner on localhost / suppressed origins so `/` and `/app`
 * always present the LGPD choice bar under strict nonce/SHA-256 CSP (`unsafeInlineScript=false`).
 */
export function injectGoogleAdsAndLgpdBannerForHtml(
  html: string,
  options?: {
    readonly origin?: string | null;
    readonly env?: Readonly<Record<string, string | undefined>>;
  },
): { readonly html: string; readonly tagId: string | null; readonly inlineScriptBody: string | null } {
  const adsInjected = injectGoogleAdsHeadTags(html, {
    ...(options?.origin !== undefined ? { origin: options.origin } : {}),
    ...(options?.env !== undefined ? { env: options.env } : {}),
  });
  if (adsInjected.inlineScriptBody !== null) {
    LAZY_TRUSTED_SCRIPT_DIGESTS.add(
      createHash('sha256').update(adsInjected.inlineScriptBody, 'utf8').digest('base64'),
    );
    return adsInjected;
  }
  if (adsInjected.tagId !== null || adsInjected.html.includes('id="ecbyts-consent-banner"')) {
    return adsInjected;
  }
  const headCloseIdx = adsInjected.html.indexOf('</head>');
  const bodyCloseIdx = adsInjected.html.lastIndexOf('</body>');
  if (headCloseIdx < 0 || bodyCloseIdx < 0) {
    return adsInjected;
  }
  const headInjection = `<style>${CONSENT_BANNER_CSS}</style><script>${LOCAL_LGPD_CONSENT_BANNER_JS}</script>`;
  const withHead = `${adsInjected.html.slice(0, headCloseIdx)}${headInjection}${adsInjected.html.slice(headCloseIdx)}`;
  const nextBodyCloseIdx = withHead.lastIndexOf('</body>');
  const nextHtml =
    nextBodyCloseIdx >= 0
      ? `${withHead.slice(0, nextBodyCloseIdx)}${buildLocalizedConsentBannerHtml(withHead)}${withHead.slice(nextBodyCloseIdx)}`
      : withHead;
  return {
    html: nextHtml,
    tagId: null,
    inlineScriptBody: LOCAL_LGPD_CONSENT_BANNER_JS,
  };
}

const PUBLIC_SSR_EDGE_CACHE_CONTROL =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' as const;

async function htmlResponse(
  html: string,
  status = 200,
  options?: {
    readonly request?: Request;
    readonly url?: URL;
    readonly db?: ZeroDatabase;
    readonly cacheControlOverride?: string;
  },
): Promise<Response> {
  const req = options?.request;
  const reqUrl = options?.url;
  const effectiveOrigin =
    reqUrl?.origin ?? (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim();
  const normalizedSsrPath = extractPublicLocalePrefix(reqUrl?.pathname ?? '').strippedPathname.replace(/\/$/, '');
  const isLean4LivePage = normalizedSsrPath.toLowerCase() === '/ferramentas/verificador-lean4';

  const activeBuildHash = resolveAppBuildHash();
  const htmlWithSyncedBuildHash =
    activeBuildHash !== 'dev-local'
      ? /<meta\s+name="ecbyts-build-hash"\s+content="[^"]*"\s*\/>/i.test(html)
        ? html.replace(
            /<meta\s+name="ecbyts-build-hash"\s+content="[^"]*"\s*\/>/i,
            `<meta name="ecbyts-build-hash" content="${activeBuildHash}" />`,
          )
        : html.replace(
            /<\/head>/i,
            `  <meta name="ecbyts-build-hash" content="${activeBuildHash}" />\n</head>`,
          )
      : html;
  const htmlToSecure = isLean4LivePage
    ? htmlWithSyncedBuildHash
    : injectGoogleAdsAndLgpdBannerForHtml(htmlWithSyncedBuildHash, {
        origin: effectiveOrigin,
        env: process.env,
      }).html;
  const hasSessionCookie = req !== undefined && extractSessionCookieToken(req) !== null;
  const incomingUtm = reqUrl !== undefined ? extractIncomingUrlUtmParams(reqUrl) : null;
  const ssrUtmSourceForFunnel =
    incomingUtm !== null && req?.method.toUpperCase() === 'GET'
      ? normalizeUtmSourceToken(incomingUtm['utm_source'] ?? incomingUtm['utmSource'])
      : null;
  const htmlMarkedForSsrVisit =
    ssrUtmSourceForFunnel !== null && status === 200
      ? htmlToSecure.replace(/<html\b/i, '<html data-ecbyts-ssr-visit="1"')
      : htmlToSecure;
  const secured = applyTrustedHtmlCsp(htmlMarkedForSsrVisit, {
    includeGoogleTagDomains: !isLean4LivePage,
  });
  // Keep public SSR responses CDN-cacheable even on ?utm_* / ?gclid=* clicks and never emit
  // pre-consent Set-Cookie: ecbyts_utm=... headers on SSR GET responses (LGPD + Edge cache hit).
  // Never CDN-cache the interactive Lean 4 WASM page so every visit receives a fresh CSPRNG nonce.
  const canPublicEdgeCache =
    status === 200 &&
    !hasSessionCookie &&
    !isLean4LivePage &&
    (req === undefined || req.method.toUpperCase() === 'GET' || req.method.toUpperCase() === 'HEAD');

  let csp = applyPrometheusLocalAppCsp(
    reqUrl?.pathname ?? '',
    historicalViewerCsp(reqUrl?.pathname ?? '', secured.csp),
  );
  if (normalizedSsrPath === FIRST_AI_LESSON.path) {
    // Permit just this embed URL in this lesson's iframe. All other SSR pages retain their frame sources.
    csp = csp.replace(/(^|;\s*)(frame-src\s+[^;]+)/, (_m, a: string, b: string) => `${a}${b} ${FIRST_AI_VIDEO_EMBED}`);
  }
  if (isLean4LivePage) {
    // Surgical WebAssembly + cross-origin isolation exclusively for /ferramentas/verificador-lean4
    if (!csp.includes("'wasm-unsafe-eval'")) {
      csp = csp.replace(/(^|;\s*)(script-src\s+[^;]+)/, (_m, a: string, b: string) => `${a}${b} 'wasm-unsafe-eval'`);
    }
    if (!/(^|;\s*)worker-src\s+/.test(csp)) {
      csp = `${csp}; worker-src 'self' blob:`;
    }
    const wasmCfg = resolveLean4WasmRuntimeConfig(process.env);
    const validatedOrigin = wasmCfg.wasmCdnOrigin;
    if (validatedOrigin !== null && !csp.includes(validatedOrigin)) {
      csp = csp.replace(/(^|;\s*)(connect-src\s+[^;]+)/, (_m, a: string, b: string) => `${a}${b} ${validatedOrigin}`);
    }
  }
  const isPrometheusAppSurface = isPrometheusLocalAppRoute(reqUrl?.pathname ?? '');
  const baseHeaders = withSecurityHeaders({
    'Content-Type': 'text/html; charset=utf-8',
    'X-Ecbyts-Build-Hash': activeBuildHash,
    'Cache-Control':
      options?.cacheControlOverride ??
      (canPublicEdgeCache ? PUBLIC_SSR_EDGE_CACHE_CONTROL : 'private, no-store'),
    Vary: 'Accept-Encoding',
    'Content-Security-Policy': csp,
    ...(isLean4LivePage
      ? {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp',
        }
      : isPrometheusAppSurface
        ? {
            'Cross-Origin-Opener-Policy': PROMETHEUS_LOCAL_APP_COOP_HEADER,
            'Cross-Origin-Embedder-Policy': PROMETHEUS_LOCAL_APP_COEP_HEADER,
          }
        : {}),
  });

  if (incomingUtm !== null && ssrUtmSourceForFunnel !== null && req !== undefined) {
    const sanitizedSsrRoute = sanitizeServerTelemetryRoute(reqUrl?.pathname ?? '/');
    if (!wasVisitRecentlyRecorded(req, sanitizedSsrRoute, ssrUtmSourceForFunnel, null)) {
      markSsrVisitRecorded(req, sanitizedSsrRoute, ssrUtmSourceForFunnel);
      await emitZeroPiiTelemetryEvent(options?.db, {
        eventCategory: 'paid_funnel_step',
        surfaceOrRoute: sanitizedSsrRoute,
        eventCode: 'visit',
        httpStatus: status,
        utmSource: ssrUtmSourceForFunnel,
        buildHash: sanitizeTelemetryBuildHash(activeBuildHash),
        sanitizedDetail: {
          utmMedium: normalizeUtmSourceToken(incomingUtm['utm_medium'] ?? '') ?? '',
          utmCampaign: normalizeUtmSourceToken(incomingUtm['utm_campaign'] ?? '') ?? '',
        },
      }).catch(() => undefined);
    }
  }

  return new Response(secured.html, {
    status,
    headers: baseHeaders,
  });
}

export function buildAllowedOriginsList(urlOrigin: string): readonly string[] {
  const allowed = new Set<string>([
    urlOrigin,
    'https://ecbyts.com',
    'https://www.ecbyts.com',
  ]);
  const publicOrigin = process.env['ECBYTS_PUBLIC_ORIGIN']?.trim();
  if (publicOrigin !== undefined && publicOrigin.length > 0) {
    allowed.add(publicOrigin);
  }
  if (!isProductionRuntimeEnv(process.env)) {
    try {
      const parsed = new URL(urlOrigin);
      const hostname = parsed.hostname.toLowerCase();
      if (hostname === '127.0.0.1' || hostname === 'localhost') {
        allowed.add('http://127.0.0.1:4173');
        allowed.add('http://localhost:4173');
        allowed.add('http://127.0.0.1:4170');
        allowed.add('http://localhost:4170');
      }
    } catch {
      // Ignore malformed urlOrigin
    }
  }
  return [...allowed];
}

const SUPPORTED_PUBLIC_LOCALE_BY_LOWER: ReadonlyMap<string, PublicLocale> = new Map(
  SUPPORTED_PUBLIC_LOCALES.map((loc) => [loc.toLowerCase(), loc]),
);

function resolveRequestedPublicLocale(url: URL): PublicLocale {
  const raw = url.searchParams.get('lang')?.trim() ?? '';
  const canonical = SUPPORTED_PUBLIC_LOCALE_BY_LOWER.get(raw.toLowerCase());
  if (canonical !== undefined) {
    return canonical;
  }
  return 'pt-BR';
}

function extractPublicLocalePrefix(rawPathname: string): {
  readonly pathLocale?: PublicLocale;
  readonly strippedPathname: string;
} {
  const match = /^\/([a-z]{2}-[a-z]{2})(\/.*)?$/i.exec(rawPathname);
  if (match === null) {
    return { strippedPathname: rawPathname };
  }
  const matchedLocale = SUPPORTED_PUBLIC_LOCALE_BY_LOWER.get((match[1] ?? '').toLowerCase());
  if (matchedLocale === undefined) {
    return { strippedPathname: rawPathname };
  }
  const tail = match[2] && match[2].length > 0 ? match[2] : '/';
  return {
    pathLocale: matchedLocale,
    strippedPathname: tail,
  };
}

const REPO_LICENSE_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'LICENSE');
let CACHED_AGPL_LICENSE_TEXT: string | null = null;

function getAgplLicenseText(): string {
  if (CACHED_AGPL_LICENSE_TEXT === null) {
    try {
      CACHED_AGPL_LICENSE_TEXT = readFileSync(REPO_LICENSE_PATH, 'utf8');
    } catch {
      CACHED_AGPL_LICENSE_TEXT =
        'GNU AFFERO GENERAL PUBLIC LICENSE Version 3, 19 November 2007 — https://www.gnu.org/licenses/agpl-3.0.txt\n';
    }
  }
  return CACHED_AGPL_LICENSE_TEXT;
}

function buildPublicAdsCatalogCsv(origin: string): string {
  const base = origin.replace(/\/+$/, '') || 'https://ecbyts.com';
  const pricingImg = `${base}/og/page/pricing.svg`;
  const refund = `${base}/politica-de-reembolso`;
  const rows: readonly (readonly string[])[] = [
    [
      'item_id',
      'title',
      'description',
      'url',
      'brand',
      'image_url',
      'price',
      'availability',
      'seller_name',
      'seller_url',
      'return_policy',
      'target_countries',
      'store_country',
      'is_eligible_search',
      'is_eligible_checkout',
      'is_ads_eligible',
    ],
    [
      'iso14021_seal',
      'Ecbyts · Registro Público de Autodeclaração Ambiental ISO 14021',
      'Registro público verificável com QR Code e duplo hash SHA-256 para Autodeclaração Ambiental ISO 14021 (1ª parte) no Gêmeo Digital 3D (a partir de R$ 25,00 conforme complexidade; Modelador isento).',
      `${base}/verify-stamp`,
      'Ecbyts',
      pricingImg,
      '25.00 BRL',
      'in_stock',
      'Ecbyts',
      `${base}/`,
      refund,
      '["BR"]',
      'BR',
      'true',
      'false',
      'true',
    ],
    [
      'pro_monthly',
      'Ecbyts · Plano Pro (Assinatura Mensal)',
      'Assinatura mensal do Plano Pro Ecbyts com sincronização em nuvem, vínculos verificados RT/RL/Auditor e emissão de Selo QR.',
      `${base}/pricing`,
      'Ecbyts',
      pricingImg,
      '49.00 BRL',
      'in_stock',
      'Ecbyts',
      `${base}/`,
      refund,
      '["BR"]',
      'BR',
      'true',
      'false',
      'true',
    ],
    [
      'pro_annual',
      'Ecbyts · Plano Pro Anual (12 meses)',
      'Assinatura anual do Plano Pro Ecbyts com 2 meses grátis, sincronização em nuvem e governança completa de modelos 3D.',
      `${base}/pricing`,
      'Ecbyts',
      pricingImg,
      '490.00 BRL',
      'in_stock',
      'Ecbyts',
      `${base}/`,
      refund,
      '["BR"]',
      'BR',
      'true',
      'false',
      'true',
    ],
  ];
  const csvEscape = (cell: string): string =>
    /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n') + '\n';
}

function buildPublicRobotsTxt(origin: string): string {
  const baseOrigin = origin.replace(/\/+$/, '') || 'https://ecbyts.com';
  const agents = [
    '*',
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'PerplexityBot',
    'Googlebot',
    'Google-Extended',
    'LinkedInBot',
  ];
  const sections = agents.map(
    (ua) => `User-agent: ${ua}\nAllow: /\nDisallow: /api/`,
  );
  return `${sections.join('\n\n')}\n\nSitemap: ${baseOrigin}/sitemap.xml\n`;
}

const RECENT_TELEMETRY_MEMORY_RING: PersistedServerlessTelemetryEvent[] = [];
const RECENT_TELEMETRY_RING_MAX = 200;
const RECENT_SSR_VISIT_FINGERPRINTS = new Map<string, number>();
const RECENT_JOURNEY_VISIT_KEYS = new Map<string, number>();

export function sanitizeServerTelemetryRoute(rawRoute: unknown): string {
  const base = sanitizeTelemetryRoutePath(rawRoute);
  if (base === '/') return '/';
  const normalized = base
    .replace(/^\/p\/[^/]+(?:\/.*)?$/i, '/p/:id')
    .replace(/^\/m\/[^/]+(?:\/.*)?$/i, '/m/:code')
    .replace(/^\/k\/[^/]+(?:\/.*)?$/i, '/k/:code')
    .replace(/^\/verify-stamp\/[^/]+(?:\/.*)?$/i, '/verify-stamp/:hash')
    .replace(/^\/verify\/[^/]+(?:\/.*)?$/i, '/verify/:hash')
    .replace(/^\/projects\/[^/]+(?:\/.*)?$/i, '/projects/:id')
    .replace(/^\/channels\/[^/]+(?:\/.*)?$/i, '/channels/:slug')
    .replace(/^\/app\/[^/]+(?:\/.*)?$/i, '/app/:subroute')
    .replace(
      /^\/api\/projects\/(?!invites\/accept$)[^/]+(\/(?:invites|collaborators|collaboration))?(?:\/.*)?$/i,
      (_m, suffix?: string) => `/api/projects/:id${suffix ?? ''}`,
    )
    .replace(/^\/api\/seals\/[^/]+(\/revoke)?(?:\/.*)?$/i, (_m, suffix?: string) => `/api/seals/:id${suffix ?? ''}`)
    .replace(/^\/api\/short-links\/[^/]+(?:\/.*)?$/i, '/api/short-links/:code')
    .replace(/^\/api\/billing\/orders\/[^/]+(?:\/.*)?$/i, '/api/billing/orders/:id')
    .replace(/^\/news\/[^/]+(?:\/.*)?$/i, '/news/:slug');
  return normalized.slice(0, 120) || '/';
}

function computeSsrVisitDedupeFingerprint(
  request: Request,
  sanitizedRoute: string,
  utmSource: string | null,
): string {
  const ip = extractTrustedClientIp(request);
  const ua = (request.headers.get('user-agent') ?? 'unknown').slice(0, 180);
  return hashZeroPiiHex64(
    'ecbyts-ssr-visit-dedupe-v1',
    `${ip}|${ua}|${sanitizedRoute}|${utmSource ?? 'direct_or_organic'}`,
  );
}

function markSsrVisitRecorded(
  request: Request,
  sanitizedRoute: string,
  utmSource: string | null,
  nowMs = Date.now(),
): void {
  if (RECENT_SSR_VISIT_FINGERPRINTS.size >= 2048) {
    const oldest = RECENT_SSR_VISIT_FINGERPRINTS.keys().next().value;
    if (oldest !== undefined) RECENT_SSR_VISIT_FINGERPRINTS.delete(oldest);
  }
  const fp = computeSsrVisitDedupeFingerprint(request, sanitizedRoute, utmSource);
  RECENT_SSR_VISIT_FINGERPRINTS.set(fp, nowMs + 20_000);
}

function wasVisitRecentlyRecorded(
  request: Request,
  sanitizedRoute: string,
  utmSource: string | null,
  anonJourneyId: string | null,
  nowMs = Date.now(),
): boolean {
  const fp = computeSsrVisitDedupeFingerprint(request, sanitizedRoute, utmSource);
  const ssrExp = RECENT_SSR_VISIT_FINGERPRINTS.get(fp);
  if (ssrExp !== undefined) {
    if (ssrExp > nowMs) {
      return true;
    }
    RECENT_SSR_VISIT_FINGERPRINTS.delete(fp);
  }
  if (anonJourneyId !== null) {
    const jKey = `${anonJourneyId}::${sanitizedRoute}`;
    const jExp = RECENT_JOURNEY_VISIT_KEYS.get(jKey);
    if (jExp !== undefined) {
      if (jExp > nowMs) {
        return true;
      }
      RECENT_JOURNEY_VISIT_KEYS.delete(jKey);
    }
  }
  return false;
}

function markClientJourneyVisitRecorded(
  sanitizedRoute: string,
  anonJourneyId: string | null,
  nowMs = Date.now(),
): void {
  if (anonJourneyId === null) return;
  if (RECENT_JOURNEY_VISIT_KEYS.size >= 2048) {
    const oldest = RECENT_JOURNEY_VISIT_KEYS.keys().next().value;
    if (oldest !== undefined) RECENT_JOURNEY_VISIT_KEYS.delete(oldest);
  }
  RECENT_JOURNEY_VISIT_KEYS.set(`${anonJourneyId}::${sanitizedRoute}`, nowMs + 30_000);
}

function extractUtmSourceFromCookieHeader(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const cookies = parseCookieHeader(cookieHeader);
  const rawUtm = cookies.get('ecbyts_utm');
  if (!rawUtm) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(rawUtm)) as Record<string, unknown>;
    return normalizeUtmSourceToken(parsed['utm_source'] ?? parsed['utmSource']);
  } catch {
    return null;
  }
}

async function emitZeroPiiTelemetryEvent(
  db: ZeroDatabase | undefined,
  event: Omit<PersistedServerlessTelemetryEvent, 'eventId' | 'createdAtIso'>,
): Promise<PersistedServerlessTelemetryEvent> {
  const fullEvent: PersistedServerlessTelemetryEvent = Object.freeze({
    eventId: `tel_${randomBytes(10).toString('hex')}`,
    createdAtIso: new Date().toISOString(),
    ...event,
  });
  RECENT_TELEMETRY_MEMORY_RING.unshift(fullEvent);
  if (RECENT_TELEMETRY_MEMORY_RING.length > RECENT_TELEMETRY_RING_MAX) {
    RECENT_TELEMETRY_MEMORY_RING.length = RECENT_TELEMETRY_RING_MAX;
  }
  if (typeof db?.saveServerlessTelemetryEvent === 'function') {
    await db.saveServerlessTelemetryEvent(fullEvent).catch(() => undefined);
  }
  return fullEvent;
}

function commercialWhatsAppNumber(): string | null {
  const digits = (process.env['ECBYTS_WHATSAPP_NUMBER'] ?? '').replace(/\D+/g, '');
  return /^\d{10,15}$/.test(digits) ? digits : null;
}

export async function handleApiRequest(
  request: Request,
  db: ZeroDatabase,
  runtimeState: ServerRuntimeMemoryState = DEFAULT_SERVER_MEMORY_STATE,
): Promise<Response> {
  const url = new URL(request.url);
  const rawMethodUpper = request.method.toUpperCase();
  const isPublicHeadProbe =
    rawMethodUpper === 'HEAD' &&
    (!url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/api/health') ||
      url.pathname === '/api/status');
  try {
    if (isPublicHeadProbe) {
      const getRes = await handleApiRequestCore(
        new Request(request.url, { method: 'GET', headers: request.headers }),
        db,
        runtimeState,
      );
      return new Response(null, { status: getRes.status, headers: getRes.headers });
    }
    const res = await handleApiRequestCore(request, db, runtimeState);
    if (res.status >= 500 && !url.pathname.startsWith('/api/telemetry/')) {
      void emitZeroPiiTelemetryEvent(db, {
        eventCategory: 'api_5xx_error',
        surfaceOrRoute: sanitizeServerTelemetryRoute(url.pathname),
        eventCode: `http_${res.status}`,
        httpStatus: res.status,
        utmSource: extractUtmSourceFromCookieHeader(request.headers.get('cookie')),
        buildHash: (process.env['ECBYTS_BUILD_HASH'] ?? '').trim().slice(0, 40),
        sanitizedDetail: { method: rawMethodUpper, status: res.status },
      });
    }
    return res;
  } catch (unhandledErr) {
    const errMsg =
      unhandledErr instanceof Error ? unhandledErr.message : String(unhandledErr ?? 'internal_error');
    if (!url.pathname.startsWith('/api/telemetry/')) {
      void emitZeroPiiTelemetryEvent(db, {
        eventCategory: 'api_5xx_error',
        surfaceOrRoute: sanitizeServerTelemetryRoute(url.pathname),
        eventCode: 'unhandled_server_exception',
        httpStatus: 500,
        utmSource: extractUtmSourceFromCookieHeader(request.headers.get('cookie')),
        buildHash: (process.env['ECBYTS_BUILD_HASH'] ?? '').trim().slice(0, 40),
        sanitizedDetail: {
          method: rawMethodUpper,
          message: sanitizeZeroPiiTelemetryText(errMsg, 180),
        },
      });
    }
    return jsonResponse({ ok: false, error: 'internal_server_error' }, 500);
  }
}

async function handleApiRequestCore(
  request: Request,
  db: ZeroDatabase,
  memState: ServerRuntimeMemoryState,
): Promise<Response> {
  const scopedDb = db as ScopedDatabase;
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();
  const requestedLocale = resolveRequestedPublicLocale(url);
  const { pathLocale, strippedPathname } = extractPublicLocalePrefix(pathname);
  const hasExplicitLangQuery = (url.searchParams.get('lang')?.trim() ?? '').length > 0;
  const effectivePublicLocale: PublicLocale = hasExplicitLangQuery
    ? requestedLocale
    : (pathLocale ?? 'pt-BR');

  if (method === 'GET') {
    const shortLocaleMatch = /^\/(en|de|fr|es|it)(\/.*)?$/i.exec(pathname);
    if (shortLocaleMatch !== null) {
      const tail = shortLocaleMatch[2] ?? '';
      const tailLower = tail.toLowerCase();
      const isFerramentasTail =
        tailLower === '/ferramentas' || tailLower.startsWith('/ferramentas/');
      const shortMap: Readonly<Record<string, string>> = {
        en: 'en-US',
        de: 'de-DE',
        fr: 'fr-FR',
        es: 'es-ES',
        it: 'it-IT',
      };
      const targetLocalePrefix = shortMap[(shortLocaleMatch[1] ?? '').toLowerCase()];
      if (targetLocalePrefix && !isFerramentasTail) {
        const cleanQuery = url.search || '';
        return new Response(null, {
          status: 301,
          headers: withSecurityHeaders({
            Location: `/${targetLocalePrefix}${tail}${cleanQuery}`,
            'Cache-Control': 'public, max-age=3600',
          }),
        });
      }
    }
    const item = blindSpotPublication;
    const isDownload = strippedPathname === item.path + '/arquivo';
    const isSceneAccess = strippedPathname === item.path + '/cena/acesso';
    if (isDownload || isSceneAccess || strippedPathname === item.path || strippedPathname === item.path + '/') {
      const status = await checkBlindSpotAvailability();
      if (isSceneAccess) {
        return status === 200
          ? jsonResponse({ contentUrl: item.contentUrl }, 200)
          : jsonResponse({ error: status === 404 ? 'publicacao_indisponivel' : 'origem_nao_confirmada' }, status);
      }
      if (isDownload && status === 200) {
        return new Response(null, {
          status: 302,
          headers: withSecurityHeaders({ Location: item.contentUrl, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }),
        });
      }
      return htmlResponse(renderHistoricalModelNotice(url.origin, effectivePublicLocale, item, status), status, {
        request, url, cacheControlOverride: 'no-store',
      });
    }
  }

  if (
    method === 'OPTIONS' &&
    (pathname === '/mcp' ||
      pathname === '/api/mcp' ||
      pathname.startsWith('/.well-known/oauth-') ||
      pathname.startsWith('/oauth/'))
  ) {
    const isDiscovery = pathname.startsWith('/.well-known/oauth-');
    const allowedMethods = isDiscovery
      ? 'GET, HEAD, OPTIONS'
      : pathname === '/oauth/authorize'
        ? 'GET, POST, OPTIONS'
        : 'POST, OPTIONS';
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: isDiscovery,
      methods: allowedMethods,
    });
    return new Response(null, {
      status: 204,
      headers: withSecurityHeaders({
        'Cache-Control': 'no-store',
        ...corsHeaders,
      }),
    });
  }

  if (method === 'GET' && (pathname === '/mcp' || pathname === '/api/mcp')) {
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: false,
      methods: 'POST, OPTIONS',
    });
    return jsonResponse(
      {
        ok: false,
        error: 'method_not_allowed',
        message: 'MCP Streamable HTTP endpoint accepts POST JSON-RPC 2.0 requests only.',
      },
      405,
      {
        Allow: 'POST, OPTIONS',
        ...corsHeaders,
      },
    );
  }

  if (method === 'POST' && pathname === '/mcp') {
    return handleMcpJsonRpcPost(request, db, memState, scopedDb, url.origin, pathname, {
      requireAuth: true,
    });
  }

  if (
    method === 'GET' &&
    (pathname === '/.well-known/oauth-protected-resource' ||
      pathname === '/.well-known/oauth-protected-resource/mcp' ||
      pathname === '/.well-known/oauth-protected-resource/api/mcp')
  ) {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const resourcePath =
      pathname === '/.well-known/oauth-protected-resource/api/mcp' ? '/api/mcp' : '/mcp';
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: true,
      methods: 'GET, HEAD, OPTIONS',
    });
    const varyHeader =
      corsHeaders['Vary'] !== undefined ? `${corsHeaders['Vary']}, Accept-Encoding` : 'Accept-Encoding';
    return jsonResponse(
      {
        resource: `${normalizedOrigin}${resourcePath}`,
        authorization_servers: [normalizedOrigin],
        bearer_methods_supported: ['header'],
        scopes_supported: [...MCP_PRIVILEGE_SCOPES],
        resource_name: 'Ecbyts MCP Server',
        resource_documentation: `${normalizedOrigin}/docs#solvers-e-dados`,
      },
      200,
      {
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        ...corsHeaders,
        Vary: varyHeader,
      },
    );
  }

  if (method === 'GET' && pathname === '/.well-known/oauth-authorization-server') {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: true,
      methods: 'GET, HEAD, OPTIONS',
    });
    const varyHeader =
      corsHeaders['Vary'] !== undefined ? `${corsHeaders['Vary']}, Accept-Encoding` : 'Accept-Encoding';
    return jsonResponse(
      {
        issuer: normalizedOrigin,
        authorization_endpoint: `${normalizedOrigin}/oauth/authorize`,
        token_endpoint: `${normalizedOrigin}/oauth/token`,
        registration_endpoint: `${normalizedOrigin}/oauth/register`,
        revocation_endpoint: `${normalizedOrigin}/api/auth/mcp-token/revoke`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
        code_challenge_methods_supported: ['S256'],
        scopes_supported: [...MCP_PRIVILEGE_SCOPES],
      },
      200,
      {
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        ...corsHeaders,
        Vary: varyHeader,
      },
    );
  }

  if (method === 'POST' && pathname === '/oauth/register') {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: false,
      methods: 'POST, OPTIONS',
    });
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        { error: 'invalid_client_metadata', error_description: bodyRes.error },
        bodyRes.status,
        corsHeaders,
      );
    }
    const raw = bodyRes.data;
    const rawRedirectUris = raw['redirect_uris'];
    if (
      !Array.isArray(rawRedirectUris) ||
      rawRedirectUris.length === 0 ||
      rawRedirectUris.length > OAUTH_MAX_REDIRECT_URIS
    ) {
      return jsonResponse(
        {
          error: 'invalid_redirect_uri',
          error_description: 'redirect_uris must be a non-empty array with at most 8 allowed URIs.',
        },
        400,
        corsHeaders,
      );
    }
    const validatedRedirectUris: string[] = [];
    const seenUris = new Set<string>();
    for (const candidate of rawRedirectUris) {
      if (typeof candidate !== 'string' || !isAllowedOAuthRedirectUri(candidate, normalizedOrigin)) {
        return jsonResponse(
          {
            error: 'invalid_redirect_uri',
            error_description:
              'One or more redirect_uris are not permitted by the Ecbyts OAuth 2.1 allowlist.',
          },
          400,
          corsHeaders,
        );
      }
      if (!seenUris.has(candidate)) {
        seenUris.add(candidate);
        validatedRedirectUris.push(candidate);
      }
    }

    const rawClientName = raw['client_name'];
    if (
      rawClientName !== undefined &&
      (typeof rawClientName !== 'string' || rawClientName.trim().length > OAUTH_MAX_CLIENT_NAME_LENGTH)
    ) {
      return jsonResponse(
        {
          error: 'invalid_client_metadata',
          error_description: 'client_name must be a string up to 120 characters.',
        },
        400,
        corsHeaders,
      );
    }
    const clientName =
      typeof rawClientName === 'string' && rawClientName.trim().length > 0
        ? rawClientName.trim()
        : 'MCP Client';

    const rawGrantTypes = raw['grant_types'];
    if (rawGrantTypes !== undefined) {
      const allowedGrants = new Set(['authorization_code', 'refresh_token']);
      if (
        !Array.isArray(rawGrantTypes) ||
        rawGrantTypes.length === 0 ||
        !rawGrantTypes.every((g) => typeof g === 'string' && allowedGrants.has(g))
      ) {
        return jsonResponse(
          {
            error: 'invalid_client_metadata',
            error_description: 'Supported grant_types are authorization_code and refresh_token.',
          },
          400,
          corsHeaders,
        );
      }
    }

    const rawResponseTypes = raw['response_types'];
    if (rawResponseTypes !== undefined) {
      if (
        !Array.isArray(rawResponseTypes) ||
        rawResponseTypes.length === 0 ||
        !rawResponseTypes.every((r) => r === 'code')
      ) {
        return jsonResponse(
          {
            error: 'invalid_client_metadata',
            error_description: 'Only response_type "code" is supported.',
          },
          400,
          corsHeaders,
        );
      }
    }

    const rawAuthMethod = raw['token_endpoint_auth_method'];
    if (
      rawAuthMethod !== undefined &&
      rawAuthMethod !== 'none' &&
      rawAuthMethod !== 'client_secret_post'
    ) {
      return jsonResponse(
        {
          error: 'invalid_client_metadata',
          error_description: 'Unsupported token_endpoint_auth_method.',
        },
        400,
        corsHeaders,
      );
    }

    const issuedAtSec = Math.floor(Date.now() / 1000);
    const signedClient = issueOAuthEnvelopeToken<OAuthRegisteredClientPayload>('oauth_client', {
      clientName,
      redirectUris: validatedRedirectUris,
      issuedAtSec,
    });
    const clientId = `${OAUTH_DCR_CLIENT_PREFIX}${signedClient}`;
    return jsonResponse(
      {
        client_id: clientId,
        client_name: clientName,
        redirect_uris: validatedRedirectUris,
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        client_id_issued_at: issuedAtSec,
      },
      201,
      {
        'Cache-Control': 'no-store',
        ...corsHeaders,
      },
    );
  }

  if (method === 'GET' && pathname === '/oauth/authorize') {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const responseType = (url.searchParams.get('response_type') ?? '').trim();
    const clientId = (url.searchParams.get('client_id') ?? '').trim();
    const redirectUri = (url.searchParams.get('redirect_uri') ?? '').trim();
    const codeChallenge = (url.searchParams.get('code_challenge') ?? '').trim();
    const codeChallengeMethod = (url.searchParams.get('code_challenge_method') ?? '').trim();
    const state = url.searchParams.get('state') ?? '';
    const rawScope = url.searchParams.get('scope') ?? '';

    const client = parseAndVerifyRegisteredOAuthClient(clientId, normalizedOrigin);
    if (client === null) {
      return jsonResponse(
        { error: 'invalid_client', error_description: 'Unknown or invalid client_id.' },
        400,
      );
    }
    if (
      redirectUri.length === 0 ||
      !isAllowedOAuthRedirectUri(redirectUri, normalizedOrigin) ||
      !client.redirectUris.includes(redirectUri)
    ) {
      return jsonResponse(
        {
          error: 'invalid_redirect_uri',
          error_description: 'redirect_uri does not match registered client allowlist.',
        },
        400,
      );
    }
    if (responseType !== 'code') {
      return jsonResponse(
        {
          error: 'unsupported_response_type',
          error_description: 'Only response_type=code is supported.',
        },
        400,
      );
    }
    if (codeChallengeMethod !== 'S256' || !OAUTH_CODE_CHALLENGE_S256_REGEX.test(codeChallenge)) {
      return jsonResponse(
        {
          error: 'invalid_request',
          error_description:
            'PKCE S256 is mandatory: provide code_challenge_method=S256 and a valid 43-128 char base64url code_challenge.',
        },
        400,
      );
    }
    if (state.length > OAUTH_MAX_STATE_LENGTH) {
      return jsonResponse(
        { error: 'invalid_request', error_description: 'state parameter exceeds 512 characters.' },
        400,
      );
    }
    const parsedScopes = parseRequestedOAuthScopes(rawScope);
    if (!parsedScopes.ok) {
      return jsonResponse(
        {
          error: 'invalid_scope',
          error_description: `Unsupported scope requested: ${parsedScopes.invalidScope}`,
        },
        400,
      );
    }

    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      const returnTo = `${url.pathname}${url.search}`;
      return new Response(null, {
        status: 302,
        headers: withSecurityHeaders({
          Location: `/app?auth=login&returnTo=${encodeURIComponent(returnTo)}`,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        }),
      });
    }

    const grantedScopes = clampOAuthScopesForRole(parsedScopes.scopes, session.role);
    const issuedAtSec = Math.floor(Date.now() / 1000);
    const csrfToken = issueOAuthEnvelopeToken<OAuthConsentCsrfPayload>('oauth_csrf', {
      sub: session.sub,
      organizationId: session.organizationId,
      clientId,
      redirectUri,
      codeChallenge,
      scopes: grantedScopes,
      issuedAtSec,
      expiresAtSec: issuedAtSec + OAUTH_CSRF_TTL_SECONDS,
    });
    const styleNonce = randomBytes(16).toString('base64');
    const redirectHost = new URL(redirectUri).host;
    const html = buildOAuthConsentPageHtml({
      nonce: styleNonce,
      clientName: client.clientName,
      redirectUri,
      redirectHost,
      userEmail: session.sub,
      organizationId: session.organizationId,
      grantedScopes,
      clientId,
      codeChallenge,
      state,
      csrfToken,
    });
    return new Response(html, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': `default-src 'self'; script-src 'none'; style-src 'nonce-${styleNonce}'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`,
      }),
    });
  }

  if (method === 'POST' && pathname === '/oauth/authorize') {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ error: 'unauthorized' }, 401);
    }

    const bodyRes = await readOAuthRequestParams(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ error: bodyRes.error }, bodyRes.status);
    }
    const params = bodyRes.params;
    const responseType = (params['response_type'] ?? '').trim();
    const clientId = (params['client_id'] ?? '').trim();
    const redirectUri = (params['redirect_uri'] ?? '').trim();
    const codeChallenge = (params['code_challenge'] ?? '').trim();
    const codeChallengeMethod = (params['code_challenge_method'] ?? '').trim();
    const state = params['state'] ?? '';
    const rawScope = params['scope'] ?? '';
    const decision = (params['decision'] ?? '').trim().toLowerCase();
    const rawCsrfToken = (
      params['csrf_token'] ??
      params['oauth_csrf'] ??
      params['csrf'] ??
      ''
    ).trim();

    if (responseType.length > 0 && responseType !== 'code') {
      return jsonResponse(
        {
          error: 'unsupported_response_type',
          error_description: 'Only response_type=code is supported.',
        },
        400,
      );
    }
    if (codeChallengeMethod.length > 0 && codeChallengeMethod !== 'S256') {
      return jsonResponse(
        {
          error: 'invalid_request',
          error_description: 'PKCE code_challenge_method=S256 is mandatory.',
        },
        400,
      );
    }

    const client = parseAndVerifyRegisteredOAuthClient(clientId, normalizedOrigin);
    if (client === null) {
      return jsonResponse(
        { error: 'invalid_client', error_description: 'Unknown or invalid client_id.' },
        400,
      );
    }
    if (
      redirectUri.length === 0 ||
      !isAllowedOAuthRedirectUri(redirectUri, normalizedOrigin) ||
      !client.redirectUris.includes(redirectUri)
    ) {
      return jsonResponse(
        {
          error: 'invalid_redirect_uri',
          error_description: 'redirect_uri does not match registered client allowlist.',
        },
        400,
      );
    }
    if (!OAUTH_CODE_CHALLENGE_S256_REGEX.test(codeChallenge)) {
      return jsonResponse(
        {
          error: 'invalid_request',
          error_description: 'Valid PKCE S256 code_challenge is required.',
        },
        400,
      );
    }
    if (state.length > OAUTH_MAX_STATE_LENGTH) {
      return jsonResponse(
        { error: 'invalid_request', error_description: 'state parameter exceeds 512 characters.' },
        400,
      );
    }

    const verifiedCsrf = verifyOAuthEnvelopeToken<OAuthConsentCsrfPayload>(
      'oauth_csrf',
      rawCsrfToken,
    );
    if (
      !verifiedCsrf.ok ||
      verifiedCsrf.payload.sub !== session.sub ||
      verifiedCsrf.payload.organizationId !== session.organizationId ||
      verifiedCsrf.payload.clientId !== clientId ||
      verifiedCsrf.payload.redirectUri !== redirectUri ||
      verifiedCsrf.payload.codeChallenge !== codeChallenge ||
      !Array.isArray(verifiedCsrf.payload.scopes)
    ) {
      return jsonResponse(
        {
          error: 'invalid_csrf',
          error_description: 'Consent CSRF token is missing, invalid, mismatched, or expired.',
        },
        403,
      );
    }

    if (decision !== 'approve') {
      const denyUrl = new URL(redirectUri);
      denyUrl.searchParams.set('error', 'access_denied');
      if (state.length > 0) {
        denyUrl.searchParams.set('state', state);
      }
      return new Response(null, {
        status: 302,
        headers: withSecurityHeaders({
          Location: denyUrl.toString(),
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        }),
      });
    }

    const csrfAllowedScopes = new Set<McpPrivilegeScope>(
      verifiedCsrf.payload.scopes.filter((s): s is McpPrivilegeScope => isValidMcpPrivilegeScope(s)),
    );
    let candidateScopes: readonly McpPrivilegeScope[] = Array.from(csrfAllowedScopes);
    if (rawScope.trim().length > 0) {
      const parsedScopes = parseRequestedOAuthScopes(rawScope);
      if (!parsedScopes.ok) {
        return jsonResponse(
          {
            error: 'invalid_scope',
            error_description: `Unsupported scope requested: ${parsedScopes.invalidScope}`,
          },
          400,
        );
      }
      candidateScopes = parsedScopes.scopes.filter((s) => csrfAllowedScopes.has(s));
    }
    const grantedScopes = clampOAuthScopesForRole(candidateScopes, session.role);

    const issuedAtSec = Math.floor(Date.now() / 1000);
    const codeJti = `ocode-${randomBytes(12).toString('hex')}`;
    const authCode = issueOAuthEnvelopeToken<OAuthAuthorizationCodePayload>('oauth_code', {
      jti: codeJti,
      clientId,
      redirectUri,
      codeChallenge,
      sub: session.sub,
      organizationId: session.organizationId,
      role: session.role,
      grantedScopes,
      issuedAtSec,
      expiresAtSec: issuedAtSec + OAUTH_AUTH_CODE_TTL_SECONDS,
    });

    const approveUrl = new URL(redirectUri);
    approveUrl.searchParams.set('code', authCode);
    if (state.length > 0) {
      approveUrl.searchParams.set('state', state);
    }
    return new Response(null, {
      status: 302,
      headers: withSecurityHeaders({
        Location: approveUrl.toString(),
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      }),
    });
  }

  if (method === 'POST' && pathname === '/oauth/token') {
    const normalizedOrigin = url.origin.replace(/\/+$/, '');
    const corsHeaders = buildOAuthMcpCorsHeaders(request, {
      allowWildcard: false,
      methods: 'POST, OPTIONS',
    });
    const tokenHeaders: Readonly<Record<string, string>> = {
      'Cache-Control': 'no-store',
      Pragma: 'no-cache',
      ...corsHeaders,
    };
    const tokenError = (error: string, description: string, status = 400): Response =>
      jsonResponse({ error, error_description: description }, status, tokenHeaders);

    const bodyRes = await readOAuthRequestParams(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return tokenError('invalid_request', bodyRes.error, bodyRes.status);
    }
    const params = bodyRes.params;
    const grantType = (params['grant_type'] ?? '').trim();

    if (grantType === 'authorization_code') {
      const code = (params['code'] ?? '').trim();
      const redirectUri = (params['redirect_uri'] ?? '').trim();
      const clientId = (params['client_id'] ?? '').trim();
      const codeVerifier = (params['code_verifier'] ?? '').trim();

      if (
        code.length === 0 ||
        redirectUri.length === 0 ||
        clientId.length === 0 ||
        codeVerifier.length === 0
      ) {
        return tokenError(
          'invalid_request',
          'code, redirect_uri, client_id, and code_verifier are required.',
        );
      }

      const verifiedCode = verifyOAuthEnvelopeToken<OAuthAuthorizationCodePayload>(
        'oauth_code',
        code,
      );
      if (!verifiedCode.ok) {
        return tokenError('invalid_grant', 'Authorization code is invalid or expired.');
      }
      const codePayload = verifiedCode.payload;
      if (
        typeof codePayload.jti !== 'string' ||
        !codePayload.jti.startsWith('ocode-') ||
        typeof codePayload.sub !== 'string' ||
        !isValidEmail(codePayload.sub) ||
        typeof codePayload.organizationId !== 'string' ||
        !isValidOrganizationId(codePayload.organizationId) ||
        !isValidUserRole(codePayload.role) ||
        !Array.isArray(codePayload.grantedScopes)
      ) {
        return tokenError('invalid_grant', 'Malformed authorization code payload.');
      }
      if (codePayload.clientId !== clientId || codePayload.redirectUri !== redirectUri) {
        return tokenError('invalid_grant', 'client_id or redirect_uri mismatch.');
      }
      const client = parseAndVerifyRegisteredOAuthClient(clientId, normalizedOrigin);
      if (client === null || !client.redirectUris.includes(redirectUri)) {
        return tokenError('invalid_client', 'Client registration is invalid.');
      }
      if (!verifyPkceS256(codeVerifier, codePayload.codeChallenge)) {
        return tokenError('invalid_grant', 'PKCE S256 verification failed.');
      }

      const codeKey = codePayload.jti;
      if (memState.revokedMcpTokenKeys.has(codeKey)) {
        return tokenError('invalid_grant', 'Authorization code already used.');
      }
      if (typeof db?.isServerlessMcpTokenRevoked === 'function') {
        const alreadyConsumedInDb = await db
          .isServerlessMcpTokenRevoked(codeKey)
          .catch(() => false);
        if (alreadyConsumedInDb) {
          memState.revokedMcpTokenKeys.add(codeKey);
          return tokenError('invalid_grant', 'Authorization code already used.');
        }
      }
      if (typeof db?.consumeServerlessOneTimeToken === 'function') {
        const codeDigest = createHash('sha256')
          .update(`oauth_code:${codeKey}`, 'utf8')
          .digest('hex');
        const consumedAtomically = await db
          .consumeServerlessOneTimeToken(
            codeDigest,
            'oauth_pkce',
            new Date(codePayload.expiresAtSec * 1000).toISOString(),
          )
          .catch(() => true);
        if (!consumedAtomically) {
          memState.revokedMcpTokenKeys.add(codeKey);
          return tokenError('invalid_grant', 'Authorization code already used.');
        }
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const nowIso = new Date(nowSec * 1000).toISOString();
      const codeExpiresAtIso = new Date(codePayload.expiresAtSec * 1000).toISOString();
      memState.revokedMcpTokenKeys.add(codeKey);
      if (typeof db?.saveServerlessUserSession === 'function') {
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${codeKey}`,
            familyId: `oauth_code:${codePayload.organizationId}`,
            email: normalizeEmail(codePayload.sub),
            organizationId: codePayload.organizationId,
            role: codePayload.role,
            refreshTokenHash: '',
            deviceLabel: 'OAuth 2.1 Authorization Code (Consumed)',
            ipHint: 'oauth',
            createdAtIso: new Date(codePayload.issuedAtSec * 1000).toISOString(),
            lastSeenIso: nowIso,
            expiresAtIso: codeExpiresAtIso,
            familyAbsoluteExpiresAtIso: codeExpiresAtIso,
            rotatedAtIso: null,
            revokedAtIso: nowIso,
            revokedReason: 'oauth_code_consumed',
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
      }

      const grantedScopes = clampOAuthScopesForRole(
        codePayload.grantedScopes.filter((s): s is McpPrivilegeScope =>
          isValidMcpPrivilegeScope(s),
        ),
        codePayload.role,
      );
      const agentId = deriveOAuthAgentId(client.clientName);
      const accessJti = `mcp-${randomBytes(12).toString('hex')}`;
      const accessExpiresAtSec = nowSec + DEFAULT_MCP_TOKEN_TTL_SECONDS;
      const accessExpiresAtIso = new Date(accessExpiresAtSec * 1000).toISOString();
      const accessPayload: McpTokenPayload = {
        kind: 'mcp_token',
        jti: accessJti,
        agentId,
        organizationId: codePayload.organizationId,
        issuedByEmail: normalizeEmail(codePayload.sub),
        grantedScopes,
        issuedAtSec: nowSec,
        expiresAtSec: accessExpiresAtSec,
      };
      const accessToken = issueSignedToken(accessPayload);

      memState.mcpTokensByKey.set(accessJti, {
        jti: accessJti,
        agentId,
        organizationId: codePayload.organizationId,
        issuedByEmail: normalizeEmail(codePayload.sub),
        grantedScopes,
        issuedAtIso: nowIso,
        expiresAtIso: accessExpiresAtIso,
        revokedAtIso: null,
        revokedReason: null,
      });

      const refreshJti = `mcpr-${randomBytes(12).toString('hex')}`;
      const refreshExpiresAtSec = nowSec + OAUTH_REFRESH_TOKEN_TTL_SECONDS;
      const refreshExpiresAtIso = new Date(refreshExpiresAtSec * 1000).toISOString();
      const refreshToken = issueOAuthEnvelopeToken<OAuthRefreshTokenPayload>('oauth_refresh', {
        jti: refreshJti,
        clientId,
        agentId,
        sub: normalizeEmail(codePayload.sub),
        organizationId: codePayload.organizationId,
        role: codePayload.role,
        grantedScopes,
        issuedAtSec: nowSec,
        expiresAtSec: refreshExpiresAtSec,
      });

      if (typeof db?.saveServerlessUserSession === 'function') {
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${accessJti}`,
            familyId: `mcp_agent:${agentId}`,
            email: normalizeEmail(codePayload.sub),
            organizationId: codePayload.organizationId,
            role: codePayload.role,
            refreshTokenHash: '',
            deviceLabel: `MCP Agent: ${agentId}`,
            ipHint: 'oauth',
            createdAtIso: nowIso,
            lastSeenIso: nowIso,
            expiresAtIso: accessExpiresAtIso,
            familyAbsoluteExpiresAtIso: accessExpiresAtIso,
            rotatedAtIso: null,
            revokedAtIso: null,
            revokedReason: null,
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${refreshJti}`,
            familyId: `mcp_agent:${agentId}`,
            email: normalizeEmail(codePayload.sub),
            organizationId: codePayload.organizationId,
            role: codePayload.role,
            refreshTokenHash: '',
            deviceLabel: `OAuth Refresh: ${agentId}`,
            ipHint: 'oauth',
            createdAtIso: nowIso,
            lastSeenIso: nowIso,
            expiresAtIso: refreshExpiresAtIso,
            familyAbsoluteExpiresAtIso: refreshExpiresAtIso,
            rotatedAtIso: null,
            revokedAtIso: null,
            revokedReason: null,
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
      }

      return jsonResponse(
        {
          access_token: accessToken,
          token_type: 'Bearer',
          expires_in: DEFAULT_MCP_TOKEN_TTL_SECONDS,
          scope: grantedScopes.join(' '),
          refresh_token: refreshToken,
        },
        200,
        tokenHeaders,
      );
    }

    if (grantType === 'refresh_token') {
      const rawRefreshToken = (params['refresh_token'] ?? '').trim();
      const requestedClientId = (params['client_id'] ?? '').trim();
      const rawScope = params['scope'] ?? '';

      if (rawRefreshToken.length === 0) {
        return tokenError('invalid_request', 'refresh_token is required.');
      }
      const verifiedRefresh = verifyOAuthEnvelopeToken<OAuthRefreshTokenPayload>(
        'oauth_refresh',
        rawRefreshToken,
      );
      if (!verifiedRefresh.ok) {
        return tokenError('invalid_grant', 'Refresh token is invalid or expired.');
      }
      const refreshPayload = verifiedRefresh.payload;
      if (
        typeof refreshPayload.jti !== 'string' ||
        !refreshPayload.jti.startsWith('mcpr-') ||
        typeof refreshPayload.sub !== 'string' ||
        !isValidEmail(refreshPayload.sub) ||
        typeof refreshPayload.organizationId !== 'string' ||
        !isValidOrganizationId(refreshPayload.organizationId) ||
        !isValidUserRole(refreshPayload.role) ||
        !Array.isArray(refreshPayload.grantedScopes)
      ) {
        return tokenError('invalid_grant', 'Malformed refresh token payload.');
      }
      if (requestedClientId.length > 0 && requestedClientId !== refreshPayload.clientId) {
        return tokenError('invalid_grant', 'client_id does not match refresh token.');
      }

      const oldRefreshKey = refreshPayload.jti;
      if (memState.revokedMcpTokenKeys.has(oldRefreshKey)) {
        return tokenError('invalid_grant', 'Refresh token rotated or revoked.');
      }
      if (typeof db?.isServerlessMcpTokenRevoked === 'function') {
        const isRevokedInDb = await db
          .isServerlessMcpTokenRevoked(oldRefreshKey)
          .catch(() => false);
        if (isRevokedInDb) {
          memState.revokedMcpTokenKeys.add(oldRefreshKey);
          return tokenError('invalid_grant', 'Refresh token rotated or revoked.');
        }
      }
      if (typeof db?.consumeServerlessOneTimeToken === 'function') {
        const refreshDigest = createHash('sha256')
          .update(`oauth_refresh:${oldRefreshKey}`, 'utf8')
          .digest('hex');
        const consumedAtomically = await db
          .consumeServerlessOneTimeToken(
            refreshDigest,
            'oauth_pkce',
            new Date(refreshPayload.expiresAtSec * 1000).toISOString(),
          )
          .catch(() => true);
        if (!consumedAtomically) {
          memState.revokedMcpTokenKeys.add(oldRefreshKey);
          return tokenError('invalid_grant', 'Refresh token rotated or revoked.');
        }
      }

      const originalScopes = refreshPayload.grantedScopes.filter((s): s is McpPrivilegeScope =>
        isValidMcpPrivilegeScope(s),
      );
      const originalScopeSet = new Set<McpPrivilegeScope>(originalScopes);
      let candidateScopes: readonly McpPrivilegeScope[] = originalScopes;
      if (rawScope.trim().length > 0) {
        const parsedScopes = parseRequestedOAuthScopes(rawScope);
        if (!parsedScopes.ok || !parsedScopes.scopes.every((s) => originalScopeSet.has(s))) {
          return tokenError(
            'invalid_scope',
            'Requested refresh scope exceeds originally granted scopes.',
          );
        }
        candidateScopes = parsedScopes.scopes;
      }
      const effectiveScopes = clampOAuthScopesForRole(candidateScopes, refreshPayload.role);

      const nowSec = Math.floor(Date.now() / 1000);
      const nowIso = new Date(nowSec * 1000).toISOString();
      const oldRefreshExpIso = new Date(refreshPayload.expiresAtSec * 1000).toISOString();
      memState.revokedMcpTokenKeys.add(oldRefreshKey);

      if (typeof db?.revokeServerlessMcpToken === 'function') {
        await db
          .revokeServerlessMcpToken({
            jtiKey: oldRefreshKey,
            organizationId: refreshPayload.organizationId,
            email: normalizeEmail(refreshPayload.sub),
            role: refreshPayload.role,
            agentId: refreshPayload.agentId,
            reason: 'oauth_refresh_rotated',
            expiresAtIso: oldRefreshExpIso,
          })
          .catch(() => undefined);
      } else if (typeof db?.saveServerlessUserSession === 'function') {
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${oldRefreshKey}`,
            familyId: `mcp_agent:${refreshPayload.agentId}`,
            email: normalizeEmail(refreshPayload.sub),
            organizationId: refreshPayload.organizationId,
            role: refreshPayload.role,
            refreshTokenHash: '',
            deviceLabel: `OAuth Refresh: ${refreshPayload.agentId}`,
            ipHint: 'oauth',
            createdAtIso: new Date(refreshPayload.issuedAtSec * 1000).toISOString(),
            lastSeenIso: nowIso,
            expiresAtIso: oldRefreshExpIso,
            familyAbsoluteExpiresAtIso: oldRefreshExpIso,
            rotatedAtIso: nowIso,
            revokedAtIso: nowIso,
            revokedReason: 'oauth_refresh_rotated',
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
      }

      const agentId = isValidAgentId(refreshPayload.agentId)
        ? refreshPayload.agentId
        : 'oauth:mcp-client';
      const newAccessJti = `mcp-${randomBytes(12).toString('hex')}`;
      const newAccessExpiresAtSec = nowSec + DEFAULT_MCP_TOKEN_TTL_SECONDS;
      const newAccessExpiresAtIso = new Date(newAccessExpiresAtSec * 1000).toISOString();
      const newAccessToken = issueSignedToken({
        kind: 'mcp_token',
        jti: newAccessJti,
        agentId,
        organizationId: refreshPayload.organizationId,
        issuedByEmail: normalizeEmail(refreshPayload.sub),
        grantedScopes: effectiveScopes,
        issuedAtSec: nowSec,
        expiresAtSec: newAccessExpiresAtSec,
      });

      memState.mcpTokensByKey.set(newAccessJti, {
        jti: newAccessJti,
        agentId,
        organizationId: refreshPayload.organizationId,
        issuedByEmail: normalizeEmail(refreshPayload.sub),
        grantedScopes: effectiveScopes,
        issuedAtIso: nowIso,
        expiresAtIso: newAccessExpiresAtIso,
        revokedAtIso: null,
        revokedReason: null,
      });

      const newRefreshJti = `mcpr-${randomBytes(12).toString('hex')}`;
      const newRefreshExpiresAtSec = nowSec + OAUTH_REFRESH_TOKEN_TTL_SECONDS;
      const newRefreshExpiresAtIso = new Date(newRefreshExpiresAtSec * 1000).toISOString();
      const newRefreshToken = issueOAuthEnvelopeToken<OAuthRefreshTokenPayload>('oauth_refresh', {
        jti: newRefreshJti,
        clientId: refreshPayload.clientId,
        agentId,
        sub: normalizeEmail(refreshPayload.sub),
        organizationId: refreshPayload.organizationId,
        role: refreshPayload.role,
        grantedScopes: effectiveScopes,
        issuedAtSec: nowSec,
        expiresAtSec: newRefreshExpiresAtSec,
      });

      if (typeof db?.saveServerlessUserSession === 'function') {
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${newAccessJti}`,
            familyId: `mcp_agent:${agentId}`,
            email: normalizeEmail(refreshPayload.sub),
            organizationId: refreshPayload.organizationId,
            role: refreshPayload.role,
            refreshTokenHash: '',
            deviceLabel: `MCP Agent: ${agentId}`,
            ipHint: 'oauth',
            createdAtIso: nowIso,
            lastSeenIso: nowIso,
            expiresAtIso: newAccessExpiresAtIso,
            familyAbsoluteExpiresAtIso: newAccessExpiresAtIso,
            rotatedAtIso: null,
            revokedAtIso: null,
            revokedReason: null,
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
        await db
          .saveServerlessUserSession({
            sessionId: `mcp_tok:${newRefreshJti}`,
            familyId: `mcp_agent:${agentId}`,
            email: normalizeEmail(refreshPayload.sub),
            organizationId: refreshPayload.organizationId,
            role: refreshPayload.role,
            refreshTokenHash: '',
            deviceLabel: `OAuth Refresh: ${agentId}`,
            ipHint: 'oauth',
            createdAtIso: nowIso,
            lastSeenIso: nowIso,
            expiresAtIso: newRefreshExpiresAtIso,
            familyAbsoluteExpiresAtIso: newRefreshExpiresAtIso,
            rotatedAtIso: null,
            revokedAtIso: null,
            revokedReason: null,
            mfaVerifiedAtIso: null,
          })
          .catch(() => undefined);
      }

      return jsonResponse(
        {
          access_token: newAccessToken,
          token_type: 'Bearer',
          expires_in: DEFAULT_MCP_TOKEN_TTL_SECONDS,
          scope: effectiveScopes.join(' '),
          refresh_token: newRefreshToken,
        },
        200,
        tokenHeaders,
      );
    }

    return tokenError(
      'unsupported_grant_type',
      'Supported grant_types are authorization_code and refresh_token.',
    );
  }

  if (method === 'GET' && pathname === '/robots.txt') {
    return new Response(buildPublicRobotsTxt(url.origin), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && (pathname === '/LICENSE' || pathname === '/license')) {
    return new Response(getAgplLicenseText(), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && pathname === '/ads/catalog.csv') {
    return new Response(buildPublicAdsCatalogCsv(url.origin), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if ((method === 'GET' || method === 'HEAD') && pathname === INDEXNOW_KEY_PATH) {
    return new Response(method === 'HEAD' ? null : INDEXNOW_PUBLIC_KEY, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      }),
    });
  }

  // Enforce Origin/Sec-Fetch-Site + Double-Submit CSRF on ALL cookie-authenticated mutating /api/* calls.
  // Pure Bearer-authenticated API/CLI calls without session cookie bypass CSRF cleanly.
  const isMutatingApiCall =
    pathname.startsWith('/api/') &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    method !== 'OPTIONS';
  if (
    isMutatingApiCall &&
    pathname !== '/api/auth/session' &&
    pathname !== '/api/auth/register' &&
    pathname !== '/api/auth/magic-link' &&
    pathname !== '/api/auth/magic-link/verify' &&
    pathname !== '/api/auth/supabase-exchange' &&
    pathname !== '/api/webhooks/stripe' &&
    pathname !== '/api/webhooks/mercadopago' &&
    pathname !== '/api/telemetry/client-error' &&
    pathname !== '/api/telemetry/funnel-event' &&
    pathname !== '/api/formal/lean4/verify' &&
    extractBearerToken(request) === null &&
    extractSessionCookieToken(request) !== null
  ) {
    const cookies = parseCookieHeader(request.headers.get('cookie'));
    const allowedOrigins = buildAllowedOriginsList(url.origin);
    const rawOriginHeader = request.headers.get('origin');
    const normalizedReqOrigin = rawOriginHeader?.trim().toLowerCase() ?? '';
    const isDevLoopbackAllowedOrigin =
      !isProductionRuntimeEnv(process.env) &&
      normalizedReqOrigin.length > 0 &&
      (normalizedReqOrigin.startsWith('http://127.0.0.1:') ||
        normalizedReqOrigin.startsWith('http://localhost:')) &&
      allowedOrigins.some((item) => item.toLowerCase() === normalizedReqOrigin);
    const csrfResult = validateOriginAndCsrf({
      method,
      originHeader: rawOriginHeader,
      secFetchSiteHeader: isDevLoopbackAllowedOrigin
        ? 'same-site'
        : request.headers.get('sec-fetch-site'),
      allowedOrigins,
      csrfCookieToken: cookies.get(CSRF_COOKIE_NAME) ?? null,
      csrfHeaderToken:
        request.headers.get('x-csrf-token') ?? request.headers.get('x-xsrf-token') ?? null,
    });
    if (!csrfResult.ok) {
      return jsonResponse(
        {
          ok: false,
          error: csrfResult.errorCode,
          detail: csrfResult.detail,
        },
        403,
      );
    }
  }

  if (method === 'GET' && pathname === '/llms.txt') {
    return new Response(generateLlmsTxt(url.origin), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && pathname === '/llms-full.txt') {
    return new Response(generateLlmsFullTxt(url.origin), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && (pathname === '/.well-known/openapi.json' || pathname === '/openapi.json')) {
    return jsonResponse(buildOpenApi31Spec(url.origin), 200, {
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      Vary: 'Accept-Encoding',
    });
  }

  if (method === 'GET' && pathname === '/manifest.webmanifest') {
    return new Response(JSON.stringify(generatePwaWebManifestJson(url.origin)), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'application/manifest+json; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && pathname === '/api/status') {
    const measuredAtIso = new Date().toISOString();
    let dbOk = false;
    let dbLatencyMs: number | null = null;
    let dbMeasuredAtIso = measuredAtIso;
    if (typeof db?.ping === 'function') {
      const probe = await db.ping();
      dbOk = probe.ok;
      dbLatencyMs = probe.latencyMs;
      dbMeasuredAtIso = probe.measuredAtIso;
    }
    const statusSnapshot = buildPublicStatusPageSnapshot([
      {
        serviceId: 'api-pglite-rls',
        labelPtBr:
          db?.backendMode === 'cloud_postgres'
            ? 'API & Banco PostgreSQL Cloud RLS'
            : 'API & Banco PostgreSQL RLS',
        ok: dbOk,
        latencyMs: dbLatencyMs ?? -1,
        checkedAtIso: dbMeasuredAtIso,
        critical: true,
      },
    ]);
    const unprobedServices = [
      {
        serviceId: 'mcp-agent-gateway',
        labelPtBr: 'Servidor MCP',
        status: 'unknown' as const,
        ok: null,
        latencyMs: null,
        measuredAtIso: null,
      },
      {
        serviceId: 'public-ssr-seo',
        labelPtBr: 'Paginas Publicas, Docs & /news',
        status: 'unknown' as const,
        ok: null,
        latencyMs: null,
        measuredAtIso: null,
      },
      {
        serviceId: 'dr-homologation',
        labelPtBr: 'Homologacao & DR Drill',
        status: 'unknown' as const,
        ok: null,
        latencyMs: null,
        measuredAtIso: null,
      },
    ];
    const statusBuildHash = resolveAppBuildHash();
    return jsonResponse(
      {
        ok: dbOk,
        buildHash: statusBuildHash,
        measuredAtIso: dbMeasuredAtIso,
        status: statusSnapshot,
        unprobedServices,
        wafProtectedRoutes: Object.keys(DEFAULT_EDGE_WAF_POLICIES).length,
        homologationCoreJourneys: Object.keys(HOMOLOGATION_CORE_JOURNEY_CATALOG).length,
      },
      200,
      { 'X-Ecbyts-Build-Hash': statusBuildHash },
    );
  }

  if (method === 'GET' && pathname === '/api/legal/technical-boundary') {
    return jsonResponse({
      ok: true,
      technicalResponsibilityBoundaryPtBr: TECHNICAL_RESPONSIBILITY_BOUNDARY_PT_BR,
    });
  }

  if ((method === 'GET' || method === 'HEAD') && pathname === '/api/contact/whatsapp') {
    const rawWa = commercialWhatsAppNumber();
    const textParam =
      (url.searchParams.get('text') ?? '').trim().slice(0, 240) ||
      'Olá! Gostaria de falar com a engenharia da Ecbyts sobre Gêmeo Digital 3D e Consultoria Técnica.';
    const targetUrl =
      rawWa !== null
        ? `https://wa.me/${rawWa}?text=${encodeURIComponent(textParam)}`
        : `${url.origin}/consultoria#intake-name`;
    return new Response(null, {
      status: 302,
      headers: withSecurityHeaders({
        Location: targetUrl,
        'Cache-Control': 'no-store',
      }),
    });
  }

  if (method === 'POST' && pathname === '/api/news/validate-candidate') {
    const raw = await readJsonObject(request);
    if (raw === null || typeof raw['article'] !== 'object' || raw['article'] === null) {
      return jsonResponse({ ok: false, error: 'invalid_news_candidate_payload' }, 400);
    }
    const candidate = raw['article'] as NewsArticleClaimTarget;
    const audit =
      typeof raw['audit'] === 'object' && raw['audit'] !== null
        ? (raw['audit'] as NewsArticleAdversarialAudit)
        : undefined;
    const decision = admitNewsArticleCandidate(candidate, audit);
    return jsonResponse(
      {
        ok: decision.accepted,
        accepted: decision.accepted,
        report: decision.report,
      },
      decision.accepted ? 200 : 422,
    );
  }

  if (method === 'POST' && pathname === '/api/prize/simulate-settlement') {
    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse({ ok: false, error: 'invalid_prize_payload' }, 400);
    }
    if (raw['mode'] === 'blind_check') {
      const submission = raw['submission'] as RawModelerSubmissionInput | undefined;
      const projectBlindSalt =
        typeof raw['projectBlindSalt'] === 'string' && raw['projectBlindSalt'].trim().length > 0
          ? raw['projectBlindSalt']
          : 'ecbyts-blind-preview-salt';
      if (!submission || typeof submission !== 'object') {
        return jsonResponse({ ok: false, error: 'missing_submission' }, 400);
      }
      const checked = await sanitizeAndBlindSubmission(submission, projectBlindSalt);
      if (!checked.ok) {
        return jsonResponse(
          { ok: false, errorCode: checked.errorCode, reasons: checked.reasons },
          422,
        );
      }
      return jsonResponse({
        ok: true,
        rtBlindPacket: checked.rtBlindPacket,
        strippedFields: checked.strippedFields,
      });
    }

    const reqObj = raw['request'] as ServicePrizeRequest | undefined;
    const sealed = raw['sealedIdentities'] as readonly SealedModelerIdentityRecord[] | undefined;
    const decisions = raw['rtDecisions'] as readonly RtBlindReviewDecision[] | undefined;
    if (!reqObj || !Array.isArray(sealed) || !Array.isArray(decisions)) {
      return jsonResponse({ ok: false, error: 'invalid_prize_settlement_payload' }, 400);
    }
    try {
      const ledger = await settleBlindPrizePool(reqObj, sealed, decisions);
      return jsonResponse({ ok: true, ledger }, 200);
    } catch {
      return jsonResponse(
        {
          ok: false,
          error: 'prize_settlement_rejected',
        },
        422,
      );
    }
  }

  if (method === 'POST' && pathname === '/api/telemetry/client-error') {
    const rate = checkShortLinkRateLimit(
      `client_err:${extractTrustedClientIp(request)}`,
      Date.now(),
    );
    if (!rate.allowed) {
      return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
    }
    const bodyRes = await readBoundedJsonObject(request, 4096);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const rawKind = typeof raw['kind'] === 'string' ? raw['kind'].trim().toLowerCase() : '';
    const baseEventCode: ZeroPiiClientErrorCode =
      rawKind === 'unhandled_rejection'
        ? 'unhandled_rejection'
        : rawKind === 'resize_observer_suppressed'
          ? 'resize_observer_suppressed'
          : ALLOWED_CLIENT_ERROR_CODE_SET.has(rawKind)
            ? sanitizeZeroPiiClientErrorCode(rawKind)
            : 'window_error';
    // Finding #9: Enforce closed allowlist classification at ingestion boundary - arbitrary free text is NEVER stored.
    const classifiedErrorCode = classifyZeroPiiErrorCode(
      raw['errorCode'] ?? raw['message'] ?? rawKind,
      baseEventCode,
    );
    const route = sanitizeTelemetryRoutePath(raw['route'] ?? '/app');
    const line =
      typeof raw['line'] === 'number' && Number.isFinite(raw['line']) && raw['line'] >= 0
        ? Math.floor(raw['line'])
        : null;
    const anonJourneyId = sanitizeAnonJourneyId(raw['anonJourneyId']);
    const viewportBucket = sanitizeViewportBucket(raw['viewportBucket']);
    const buildHash = sanitizeTelemetryBuildHash(
      raw['buildHash'] ?? process.env['ECBYTS_BUILD_HASH'] ?? '',
    );
    const utmSource =
      normalizeUtmSourceToken(raw['utm_source'] ?? raw['utmSource']) ??
      extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
    const recorded = await emitZeroPiiTelemetryEvent(db, {
      eventCategory: 'client_js_error',
      surfaceOrRoute: route,
      eventCode: baseEventCode,
      httpStatus: null,
      utmSource,
      buildHash,
      sanitizedDetail: {
        errorCode: classifiedErrorCode,
        message: classifiedErrorCode,
        ...(line !== null ? { line } : {}),
        ...(anonJourneyId !== null ? { anonJourneyId } : {}),
        ...(viewportBucket !== 'unknown' ? { viewportBucket } : {}),
      },
    });
    return jsonResponse({ ok: true, eventId: recorded.eventId }, 202);
  }

  if (method === 'POST' && pathname === '/api/telemetry/funnel-event') {
    const rate = checkShortLinkRateLimit(
      `funnel_ev:${extractTrustedClientIp(request)}`,
      Date.now(),
    );
    if (!rate.allowed) {
      return jsonResponse({ ok: false, error: 'rate_limited' }, 429);
    }
    const bodyRes = await readBoundedJsonObject(request, 4096);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const step = normalizeZeroPiiTelemetryStepOrFriction(raw['step']);
    if (step === null) {
      return jsonResponse({ ok: false, error: 'invalid_funnel_step' }, 400);
    }
    const route = sanitizeServerTelemetryRoute(raw['route'] ?? '/app');
    const utmSource =
      normalizeUtmSourceToken(raw['utm_source'] ?? raw['utmSource']) ??
      extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
    const anonJourneyId = sanitizeAnonJourneyId(raw['anonJourneyId']);
    const viewportBucket = sanitizeViewportBucket(raw['viewportBucket']);
    const targetToken = sanitizeTelemetryTargetToken(raw['target']);
    const rawHttpStatus =
      typeof raw['httpStatus'] === 'number' &&
      Number.isFinite(raw['httpStatus']) &&
      raw['httpStatus'] >= 100 &&
      raw['httpStatus'] <= 599
        ? Math.floor(raw['httpStatus'])
        : null;
    const buildHash = sanitizeTelemetryBuildHash(
      raw['buildHash'] ?? process.env['ECBYTS_BUILD_HASH'] ?? '',
    );
    const eventCategory =
      step === 'api_5xx'
        ? 'api_5xx_error'
        : step === 'resize_observer_suppressed'
          ? 'client_js_error'
          : 'paid_funnel_step';
    if (step === 'visit' && wasVisitRecentlyRecorded(request, route, utmSource, anonJourneyId)) {
      return jsonResponse(
        { ok: true, deduplicated: true, step, utmSource },
        202,
      );
    }
    if (step === 'signup_complete' && wasSignupCompleteJourneyRecordedRecently(anonJourneyId)) {
      return jsonResponse(
        { ok: true, deduplicated: true, step, utmSource },
        202,
      );
    }
    const recorded = await emitZeroPiiTelemetryEvent(db, {
      eventCategory,
      surfaceOrRoute: route,
      eventCode: step,
      httpStatus: step === 'api_5xx' || step === 'form_error' ? rawHttpStatus : null,
      utmSource,
      buildHash,
      sanitizedDetail: {
        utmMedium: normalizeUtmSourceToken(raw['utm_medium'] ?? raw['utmMedium'] ?? '') ?? '',
        utmCampaign: normalizeUtmSourceToken(raw['utm_campaign'] ?? raw['utmCampaign'] ?? '') ?? '',
        ...(anonJourneyId !== null ? { anonJourneyId } : {}),
        ...(viewportBucket !== 'unknown' ? { viewportBucket } : {}),
        ...(targetToken.length > 0 ? { target: targetToken } : {}),
      },
    });
    if (step === 'visit') {
      markClientJourneyVisitRecorded(route, anonJourneyId);
    }
    if (step === 'signup_complete') {
      markSignupCompleteJourneyRecorded(anonJourneyId);
    }
    return jsonResponse(
      { ok: true, eventId: recorded.eventId, step, utmSource },
      202,
    );
  }

  if (method === 'GET' && pathname === '/api/telemetry/operational-summary') {
    if (!(await isAuthorizedOperationalDiagnosticCaller(request, db, memState))) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const rawHours = Number(url.searchParams.get('hours') ?? '');
    const rawSince = (url.searchParams.get('since') ?? '').trim();
    const sinceIso =
      rawSince.length > 0 && Number.isFinite(Date.parse(rawSince))
        ? new Date(Date.parse(rawSince)).toISOString()
        : Number.isFinite(rawHours) && rawHours > 0
          ? new Date(Date.now() - Math.min(rawHours, 24 * 365) * 3_600_000).toISOString()
          : undefined;

    const hasDbTelemetry =
      typeof db?.listServerlessTelemetryEvents === 'function' ||
      typeof db?.countServerlessTelemetrySummary === 'function';
    if (hasDbTelemetry) {
      try {
        const recentDbEvents =
          typeof db.listServerlessTelemetryEvents === 'function'
            ? await db.listServerlessTelemetryEvents(60)
            : [];
        const baseRecentSummary = summarizeOperationalTelemetry(recentDbEvents);
        if (typeof db.countServerlessTelemetrySummary === 'function') {
          const fullWindow = await db.countServerlessTelemetrySummary(sinceIso);
          let clientJsErrorsCount = 0;
          let api5xxErrorsCount = 0;
          let paidFunnelEventsCount = 0;
          const frictionMutable: Record<string, number> = {
            ...baseRecentSummary.frictionCounts,
          };
          for (const k of Object.keys(frictionMutable)) {
            frictionMutable[k] = 0;
          }
          const mutableBySource = new Map<
            string,
            {
              visits: number;
              demoOpens: number;
              signupStarts: number;
              signupCompletes: number;
              firstTwinProjects: number;
              checkoutStarts: number;
              checkoutPaid: number;
            }
          >();
          for (const row of fullWindow.rows) {
            if (row.eventCategory === 'client_js_error') {
              clientJsErrorsCount += row.count;
              frictionMutable['clientJsErrors'] = (frictionMutable['clientJsErrors'] ?? 0) + row.count;
              if (row.eventCode === 'resize_observer_suppressed') {
                frictionMutable['resizeObserverSuppressed'] =
                  (frictionMutable['resizeObserverSuppressed'] ?? 0) + row.count;
                frictionMutable['resize_observer_suppressed'] =
                  (frictionMutable['resize_observer_suppressed'] ?? 0) + row.count;
              }
              continue;
            }
            if (row.eventCategory === 'api_5xx_error') {
              api5xxErrorsCount += row.count;
              frictionMutable['api5xxErrors'] = (frictionMutable['api5xxErrors'] ?? 0) + row.count;
              frictionMutable['api_5xx'] = (frictionMutable['api_5xx'] ?? 0) + row.count;
              continue;
            }
            if (row.eventCode in frictionMutable) {
              frictionMutable[row.eventCode] = (frictionMutable[row.eventCode] ?? 0) + row.count;
            }
            if (row.eventCode === 'form_error') {
              frictionMutable['formErrors'] = (frictionMutable['formErrors'] ?? 0) + row.count;
              continue;
            }
            if (row.eventCode === 'empty_search_result') {
              frictionMutable['emptySearchResults'] =
                (frictionMutable['emptySearchResults'] ?? 0) + row.count;
              continue;
            }
            if (row.eventCode === 'cta_dead_click') {
              frictionMutable['ctaDeadClicks'] =
                (frictionMutable['ctaDeadClicks'] ?? 0) + row.count;
              continue;
            }
            if (row.eventCode === 'rage_click') {
              frictionMutable['rageClicks'] = (frictionMutable['rageClicks'] ?? 0) + row.count;
              continue;
            }
            if (
              row.eventCode === 'oauth_click' ||
              row.eventCode === 'magic_link_requested' ||
              row.eventCode === 'auth_abandon'
            ) {
              continue;
            }
            paidFunnelEventsCount += row.count;
            const sourceKey =
              typeof row.utmSource === 'string' && row.utmSource.trim().length > 0
                ? row.utmSource.trim().toLowerCase()
                : 'direct_or_organic';
            let bucket = mutableBySource.get(sourceKey);
            if (bucket === undefined) {
              bucket = {
                visits: 0,
                demoOpens: 0,
                signupStarts: 0,
                signupCompletes: 0,
                firstTwinProjects: 0,
                checkoutStarts: 0,
                checkoutPaid: 0,
              };
              mutableBySource.set(sourceKey, bucket);
            }
            if (row.eventCode === 'visit') bucket.visits += row.count;
            else if (row.eventCode === 'open_demo') bucket.demoOpens += row.count;
            else if (row.eventCode === 'signup_start') bucket.signupStarts += row.count;
            else if (row.eventCode === 'signup_complete') bucket.signupCompletes += row.count;
            else if (row.eventCode === 'first_twin_project') bucket.firstTwinProjects += row.count;
            else if (row.eventCode === 'checkout_start') bucket.checkoutStarts += row.count;
            else if (row.eventCode === 'checkout_paid') bucket.checkoutPaid += row.count;
          }
          type FullWindowFunnelSourceBucket = {
            readonly utmSource: string;
            readonly visit: number;
            readonly signup_start: number;
            readonly signup_complete: number;
            readonly first_twin_project: number;
            readonly visits: number;
            readonly demoOpens: number;
            readonly signupCompletes: number;
            readonly firstTwinProjects: number;
            readonly checkoutStarts: number;
            readonly checkoutPaid: number;
            readonly conversionPaidPerVisitPct: number;
          };
          const sortedSourceEntries = [...mutableBySource.entries()].sort((a, b) =>
            a[0].localeCompare(b[0]),
          );
          const funnelByUtmSource: FullWindowFunnelSourceBucket[] = [];
          const funnelByUtmSourceMap: Record<string, FullWindowFunnelSourceBucket> = {};
          for (const [key, b] of sortedSourceEntries) {
            const denom = Math.max(1, b.visits);
            const conversionPaidPerVisitPct =
              b.visits > 0 ? Math.round((b.checkoutPaid / denom) * 10000) / 100 : 0;
            const entry = Object.freeze({
              utmSource: key,
              visit: b.visits,
              signup_start: b.signupStarts,
              signup_complete: b.signupCompletes,
              first_twin_project: b.firstTwinProjects,
              visits: b.visits,
              demoOpens: b.demoOpens,
              signupCompletes: b.signupCompletes,
              firstTwinProjects: b.firstTwinProjects,
              checkoutStarts: b.checkoutStarts,
              checkoutPaid: b.checkoutPaid,
              conversionPaidPerVisitPct,
            });
            funnelByUtmSource.push(entry);
            funnelByUtmSourceMap[key] = entry;
          }
          const measuredNowIso = new Date().toISOString();
          memState.lastValidTelemetryMeasuredAtIso = measuredNowIso;
          return jsonResponse({
            ok: true,
            zeroPiiEnforced: true,
            lastValidMeasuredAtIso: measuredNowIso,
            summary: {
              ...baseRecentSummary,
              generatedAtIso: measuredNowIso,
              totalEventsInspected: fullWindow.totalEventsCount,
              clientJsErrorsCount,
              api5xxErrorsCount,
              paidFunnelEventsCount,
              funnelByUtmSource: Object.freeze(funnelByUtmSource),
              funnelByUtmSourceMap: Object.freeze(funnelByUtmSourceMap),
              frictionCounts: Object.freeze(
                frictionMutable,
              ) as unknown as typeof baseRecentSummary.frictionCounts,
            },
          });
        }
        const measuredNowIso = new Date().toISOString();
        memState.lastValidTelemetryMeasuredAtIso = measuredNowIso;
        return jsonResponse({
          ok: true,
          zeroPiiEnforced: true,
          lastValidMeasuredAtIso: measuredNowIso,
          summary: baseRecentSummary,
        });
      } catch {
        return jsonResponse(
          {
            ok: false,
            error: 'telemetry_read_failed',
            lastValidMeasuredAtIso: memState.lastValidTelemetryMeasuredAtIso,
            messagePtBr:
              'Leitura da telemetria operacional indisponível no momento (falha de banco de dados).',
          },
          503,
        );
      }
    }

    const memSorted = [...RECENT_TELEMETRY_MEMORY_RING].sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso),
    );
    const summary = summarizeOperationalTelemetry(memSorted);
    const measuredNowIso = new Date().toISOString();
    memState.lastValidTelemetryMeasuredAtIso = measuredNowIso;
    return jsonResponse({
      ok: true,
      zeroPiiEnforced: true,
      lastValidMeasuredAtIso: measuredNowIso,
      summary,
    });
  }

  if (method === 'POST' && pathname === '/api/support/report') {
    const supportRate = checkShortLinkRateLimit(
      `support_report:${extractTrustedClientIp(request)}`,
      Date.now(),
    );
    if (!supportRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: supportRate.retryAfterSec,
          messagePtBr: 'Muitos relatos de suporte seguidos. Aguarde alguns instantes.',
        },
        429,
        { 'Retry-After': String(supportRate.retryAfterSec) },
      );
    }
    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse({ ok: false, error: 'invalid_support_ticket' }, 400);
    }
    const summary = typeof raw['summary'] === 'string' ? raw['summary'].trim() : '';
    const details = typeof raw['details'] === 'string' ? raw['details'].trim() : '';
    if (summary.length < 4 || details.length < 4) {
      return jsonResponse({ ok: false, error: 'invalid_support_ticket' }, 400);
    }
    const optionalSession = await requireUserSessionAsync(request, db, memState);
    const ticket = await buildSanitizedInAppSupportTicket({
      summary,
      details,
      activeRoute: typeof raw['activeRoute'] === 'string' ? raw['activeRoute'] : '/',
      activeSectorId: typeof raw['activeSectorId'] === 'string' ? raw['activeSectorId'] : 'custom_any_sector',
      buildHash: typeof raw['buildHash'] === 'string' ? raw['buildHash'] : 'ecbyts-zero-local',
      consoleErrorCount: typeof raw['consoleErrorCount'] === 'number' ? raw['consoleErrorCount'] : 0,
      locale: typeof raw['locale'] === 'string' ? raw['locale'] : 'pt-BR',
      submittedAtIso: new Date().toISOString(),
    });
    if (typeof db?.saveServerlessSupportTicket === 'function') {
      await db
        .saveServerlessSupportTicket({
          ticketId: ticket.ticketId,
          organizationId: optionalSession?.organizationId ?? 'default',
          requesterEmail: optionalSession ? normalizeEmail(optionalSession.sub) : null,
          summary: ticket.sanitizedPayload.summary,
          activeRoute: ticket.sanitizedPayload.activeRoute,
          activeSectorId: ticket.sanitizedPayload.activeSectorId ?? 'custom_any_sector',
          buildHash: ticket.sanitizedPayload.buildHash,
          locale: ticket.sanitizedPayload.locale,
          ticketJson: ticket as unknown as Record<string, unknown>,
          createdAtIso: ticket.sanitizedPayload.submittedAtIso,
        })
        .catch(() => undefined);
    }
    await dispatchTransactionalEmail({
      to: resolveOpsAlertEmail(),
      subject: `[Ecbyts Suporte] Novo relato ${ticket.ticketId} (${ticket.sanitizedPayload.activeRoute})`,
      textBody:
        `Novo ticket sanitizado de suporte registrado:\n` +
        `- Protocolo: ${ticket.ticketId}\n` +
        `- Rota: ${ticket.sanitizedPayload.activeRoute}\n` +
        `- Resumo: ${ticket.sanitizedPayload.summary}\n` +
        `- Detalhes (LGPD redigido): ${ticket.sanitizedPayload.details}\n` +
        `- Build: ${ticket.sanitizedPayload.buildHash}\n` +
        `- Recibo SHA-256: ${ticket.receiptSha256}\n`,
    }).catch(() => null);
    return jsonResponse({ ok: true, ticket }, 201);
  }

  if (method === 'POST' && pathname === '/api/billing/pro-rata-preview') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse({ ok: false, error: 'invalid_billing_preview' }, 400);
    }
    const currentPlanMonthlyCents = Number(raw['currentPlanMonthlyCents'] ?? 0);
    const targetPlanMonthlyCents = Number(raw['targetPlanMonthlyCents'] ?? 0);
    const totalCycleDays = Number(raw['totalCycleDays'] ?? 30);
    const remainingDays = Number(raw['remainingDays'] ?? 15);
    const adjustment = calculateProRataAdjustmentCents({
      currentPlanMonthlyCents,
      targetPlanMonthlyCents,
      totalCycleDays,
      remainingDays,
    });
    const cancelSample = planSelfServiceCancellation({
      subscriptionId: `sub-${session.organizationId}`,
      purchasedAtIso: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      requestedAtIso: new Date().toISOString(),
      currentPeriodEndIso: new Date(Date.now() + 27 * 86_400_000).toISOString(),
      immediateRequested: false,
    });
    return jsonResponse({ ok: true, adjustment, cancellationPolicyPreview: cancelSample });
  }

  if (method === 'GET' && pathname === '/excel-addin/manifest.xml') {
    return new Response(generateExcelAddinManifestXml(url.origin), {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && pathname === '/excel-addin/functions.json') {
    return jsonResponse(generateExcelCustomFunctionsJson(), 200, {
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      Vary: 'Accept-Encoding',
    });
  }

  if (method === 'GET' && pathname.startsWith('/docs/templates/')) {
    const rawKind = pathname.slice('/docs/templates/'.length).replace(/\.(csv|geojson|json|ecbt)$/i, '');
    if (rawKind === 'lims_csv' || rawKind === 'geojson_wells' || rawKind === 'ecbt_minimal') {
      const tpl = generateStarterTemplate(rawKind as StarterTemplateKind);
      const normalizedContentType = tpl.mimeType.toLowerCase().includes('charset=')
        ? tpl.mimeType
        : `${tpl.mimeType}; charset=utf-8`;
      return new Response(tpl.content, {
        status: 200,
        headers: withSecurityHeaders({
          'Content-Type': normalizedContentType,
          'Content-Disposition': `attachment; filename="${tpl.filename}"`,
          'Cache-Control': 'public, max-age=300, s-maxage=300',
          Vary: 'Accept-Encoding',
        }),
      });
    }
    return jsonResponse({ ok: false, error: 'template_not_found' }, 404);
  }

  if (method === 'GET' && pathname.startsWith('/fonts/')) {
    const fontFile = pathname.slice('/fonts/'.length);
    if (!ALLOWED_PUBLIC_FONT_FILES.has(fontFile)) {
      return jsonResponse({ ok: false, error: 'font_not_found' }, 404);
    }
    let fontBuffer = PUBLIC_FONT_CACHE.get(fontFile);
    if (fontBuffer === undefined) {
      try {
        const rawBuf = readFileSync(path.join(PUBLIC_FONTS_DIR, fontFile));
        fontBuffer = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
        PUBLIC_FONT_CACHE.set(fontFile, fontBuffer);
      } catch {
        return jsonResponse({ ok: false, error: 'font_not_found' }, 404);
      }
    }
    return new Response(fontBuffer, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'font/ttf',
        'Cache-Control': 'public, max-age=31536000, immutable',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (
    method === 'GET' &&
    (pathname === '/assets/ecbyts-home-og.png' ||
      pathname === '/assets/hero-3d-pluma.png' ||
      pathname === '/assets/ecbyts-og-default.png')
  ) {
    const assetFile = pathname.slice('/assets/'.length);
    const cacheKey = `assets/${assetFile}`;
    let mediaBuffer = PUBLIC_STATIC_MEDIA_CACHE.get(cacheKey);
    if (mediaBuffer === undefined) {
      try {
        const rawBuf = readFileSync(path.join(PUBLIC_ASSETS_DIR, assetFile));
        mediaBuffer = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
        PUBLIC_STATIC_MEDIA_CACHE.set(cacheKey, mediaBuffer);
      } catch {
        return jsonResponse({ ok: false, error: 'og_asset_not_found' }, 404);
      }
    }
    return new Response(mediaBuffer, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && pathname.startsWith('/icons/')) {
    const iconFile = pathname.slice('/icons/'.length);
    const iconMime = ALLOWED_PUBLIC_ICON_FILES[iconFile];
    if (iconMime === undefined) {
      return jsonResponse({ ok: false, error: 'icon_not_found' }, 404);
    }
    const cacheKey = `icons/${iconFile}`;
    let iconBuffer = PUBLIC_STATIC_MEDIA_CACHE.get(cacheKey);
    if (iconBuffer === undefined) {
      try {
        const rawBuf = readFileSync(path.join(PUBLIC_ICONS_DIR, iconFile));
        iconBuffer = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
        PUBLIC_STATIC_MEDIA_CACHE.set(cacheKey, iconBuffer);
      } catch {
        return jsonResponse({ ok: false, error: 'icon_not_found' }, 404);
      }
    }
    return new Response(iconBuffer, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': iconMime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        Vary: 'Accept-Encoding',
      }),
    });
  }

  if (method === 'GET' && (pathname === '/og/docs_hub.png' || pathname === '/og/docs_references.png' || pathname === '/og/docs_api.png')) {
    return new Response(null, {
      status: 301,
      headers: withSecurityHeaders({
        Location: '/assets/ecbyts-og-default.png',
        'Cache-Control': 'public, max-age=86400',
      }),
    });
  }

  if (method === 'GET' && pathname.startsWith('/og/') && pathname.endsWith('.svg')) {
    const rest = pathname.slice('/og/'.length, -'.svg'.length);
    const slashIdx = rest.indexOf('/');
    let resolvedSvg: string | null = null;
    if (slashIdx > 0) {
      const ogKind = safeDecodePathSegment(rest.slice(0, slashIdx));
      const ogSlug = safeDecodePathSegment(rest.slice(slashIdx + 1));
      if (ogKind === null || ogSlug === null) {
        return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
      }
      resolvedSvg =
        ogKind.trim().toLowerCase() === 'page'
          ? renderPublicPageOpenGraphSvg(ogSlug)
          : resolveOpenGraphCardSvg(ogKind, ogSlug, url.searchParams.get('lang') ?? undefined);
    } else if (rest.length > 0) {
      const singleSlug = safeDecodePathSegment(rest);
      if (singleSlug === null) {
        return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
      }
      resolvedSvg = renderPublicPageOpenGraphSvg(singleSlug);
    }
    if (resolvedSvg !== null) {
      const normalizedSvg = normalizeOpenGraphFooterLogoSpacing(resolvedSvg);
      return new Response(normalizedSvg, {
        status: 200,
        headers: withSecurityHeaders({
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
          Vary: 'Accept-Encoding',
          'Content-Security-Policy': "default-src 'none'; sandbox",
        }),
      });
    }
    return jsonResponse({ ok: false, error: 'og_card_not_found' }, 404);
  }

  const hasAppDeepLinkQuery =
    url.searchParams.has('invite') ||
    url.searchParams.has('case') ||
    url.searchParams.has('model') ||
    url.searchParams.has('tab') ||
    url.searchParams.has('view') ||
    url.searchParams.has('checkout') ||
    url.searchParams.has('resetToken') ||
    url.searchParams.has('tour') ||
    url.searchParams.has('calc_sub');

  if (
    method === 'GET' &&
    pathLocale !== undefined &&
    (strippedPathname === '/app' || strippedPathname === '/app/')
  ) {
    const appParams = new URLSearchParams(url.searchParams);
    if (INDEXABLE_PUBLIC_LOCALES.has(pathLocale) && !appParams.has('lang')) {
      appParams.set('lang', pathLocale);
    }
    const qs = appParams.toString();
    return new Response(null, {
      status: 301,
      headers: withSecurityHeaders({
        Location: qs.length > 0 ? `/app?${qs}` : '/app',
        'Cache-Control': 'public, max-age=3600',
      }),
    });
  }

  if (
    method === 'GET' &&
    pathLocale === undefined &&
    (strippedPathname === '/app' || strippedPathname === '/app/' || strippedPathname.startsWith('/app/'))
  ) {
    const repoRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const distAppPath = path.join(repoRootDir, 'dist', 'app.html');
    const sourceAppPath = existsSync(distAppPath)
      ? distAppPath
      : path.join(repoRootDir, 'index.html');
    const rawAppHtml = readFileSync(sourceAppPath, 'utf8');
    const activeBuildHash = resolveAppBuildHash();
    const stampedAppHtml =
      activeBuildHash !== 'dev-local'
        ? rawAppHtml.replace(
            /<meta\s+name="ecbyts-build-hash"\s+content="[^"]*"\s*\/>/i,
            `<meta name="ecbyts-build-hash" content="${activeBuildHash}" />`,
          )
        : rawAppHtml;
    return htmlResponse(stampedAppHtml, 200, {
      request,
      url,
      db,
      cacheControlOverride: 'no-cache',
    });
  }

  if (
    method === 'GET' &&
    (strippedPathname === '/duvidas' || strippedPathname === '/duvidas/')
  ) {
    const locPrefix = pathLocale !== undefined && pathLocale !== 'pt-BR' ? `/${pathLocale}` : '';
    const searchSuffix = url.search || '';
    return new Response(null, {
      status: 301,
      headers: withSecurityHeaders({
        Location: `${locPrefix}/faq${searchSuffix}`,
        'Cache-Control': 'public, max-age=3600',
      }),
    });
  }

  if (method === 'GET' && (strippedPathname === '/faq' || strippedPathname === '/faq/')) {
    const q = url.searchParams.get('q')?.trim() || undefined;
    return htmlResponse(
      renderFaqPageHtml({
        origin: url.origin,
        locale: effectivePublicLocale,
        ...(q !== undefined ? { filterQuery: q } : {}),
      }),
      200,
      { request, url, db },
    );
  }

  if (method === 'GET' && (strippedPathname === '/' || strippedPathname === '/landing') &&
      matchesPublicAiLessonLink(url.searchParams)) {
    const next = new URLSearchParams();
    for (const [name, value] of url.searchParams) {
      if (name === 'lang' || name === 'gclid' || name.startsWith('utm_')) next.append(name, value);
    }
    const query = next.toString();
    const path = (pathLocale ? '/' + pathLocale : '') + FIRST_AI_LESSON.path;
    return new Response(null, { status: 302, headers: withSecurityHeaders({
      Location: path + (query ? '?' + query : ''), 'Cache-Control': 'no-store',
    }) });
  }

  if (
    method === 'GET' &&
    hasAppDeepLinkQuery &&
    (strippedPathname === '/' ||
      strippedPathname === '/landing' ||
      strippedPathname === '/landing/' ||
      strippedPathname === '/home' ||
      strippedPathname === '/home/')
  ) {
    return new Response(null, {
      status: 302,
      headers: withSecurityHeaders({
        Location: `/app${url.search}`,
        'Cache-Control': 'no-store',
      }),
    });
  }

  if (
    method === 'GET' &&
    (strippedPathname === '/' ||
      strippedPathname === '/landing' ||
      strippedPathname === '/landing/')
  ) {
    const incomingUtm = extractIncomingUrlUtmParams(url);
    return htmlResponse(
      renderLandingPageHtml({
        origin: url.origin,
        locale: effectivePublicLocale,
        ...(incomingUtm !== null ? { utmParams: incomingUtm } : {}),
      }),
      200,
      { request, url, db },
    );
  }

  const shortLocaleToolMatch = /^\/(?:en|de|fr|es|it|ar|pt)(\/ferramentas(?:\/.*)?)$/i.exec(pathname);
  const candidateToolPathname = shortLocaleToolMatch ? shortLocaleToolMatch[1]! : strippedPathname;

  if (
    method === 'GET' &&
    (candidateToolPathname.toLowerCase() === '/ferramentas' ||
      candidateToolPathname.toLowerCase().startsWith('/ferramentas/'))
  ) {
    const incomingUtm = extractIncomingUrlUtmParams(url);
    const resolvedTool = resolveFreeEnvironmentalToolRoute(candidateToolPathname, {
      origin: url.origin,
      ...(incomingUtm !== null ? { utmParams: incomingUtm } : {}),
    });
    if (resolvedTool !== null) {
      const canonicalToolPath = new URL(resolvedTool.canonicalUrl).pathname;
      if (pathname !== canonicalToolPath) {
        return new Response(null, {
          status: 301,
          headers: withSecurityHeaders({
            Location: `${canonicalToolPath}${url.search}`,
            'Cache-Control': 'public, max-age=3600',
          }),
        });
      }
      const cleanToolHtml = resolvedTool.html.replace(
        /\s*<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/gi,
        (fullTag, rawHreflang: string, rawHref: string) => {
          const langLower = rawHreflang.trim().toLowerCase();
          if (langLower !== 'pt-br' && langLower !== 'x-default') {
            return '';
          }
          try {
            const parsedHref = new URL(rawHref, url.origin);
            if (parsedHref.pathname !== canonicalToolPath) {
              return '';
            }
          } catch {
            return '';
          }
          return fullTag;
        },
      );
      return htmlResponse(cleanToolHtml, resolvedTool.status, { request, url, db });
    }
  }

  if (method === 'GET' && (strippedPathname === '/docs' || strippedPathname === '/docs/')) {
    const q = url.searchParams.get('q')?.trim() || undefined;
    return htmlResponse(
      renderDocsHubHtml(url.origin, effectivePublicLocale, q !== undefined ? { filterQuery: q } : undefined),
      200,
      { request, url, db },
    );
  }

  if (method === 'GET' && (strippedPathname === '/references' || strippedPathname === '/references/')) {
    const q = url.searchParams.get('q')?.trim() || undefined;
    return htmlResponse(
      renderReferencesHtml(url.origin, effectivePublicLocale, q !== undefined ? { filterQuery: q } : undefined),
      200,
      { request, url, db },
    );
  }

  if (method === 'GET' && (strippedPathname === '/api-docs' || strippedPathname === '/api-docs/')) {
    const q = url.searchParams.get('q')?.trim() || undefined;
    return htmlResponse(
      renderApiDocsHtml(url.origin, effectivePublicLocale, q !== undefined ? { filterQuery: q } : undefined),
      200,
      { request, url, db },
    );
  }

  if (method === 'GET' && (strippedPathname === '/news' || strippedPathname === '/news/')) {
    const tag = url.searchParams.get('tag')?.trim() || undefined;
    return htmlResponse(renderNewsIndexHtml(url.origin, effectivePublicLocale, tag), 200, {
      request,
      url,
      db,
    });
  }

  if (method === 'GET' && strippedPathname.startsWith('/news/')) {
    const decodedSlug = safeDecodePathSegment(strippedPathname.slice('/news/'.length));
    if (decodedSlug === null) {
      return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
    }
    const slug = decodedSlug.replace(/\/+$/, '');
    const articleHtml = renderNewsArticleHtml(slug, url.origin, effectivePublicLocale);
    if (articleHtml !== null) {
      return htmlResponse(articleHtml, 200, { request, url, db });
    }
    const legacyNewsTarget = resolveLegacyNewsRedirectPath(slug, pathLocale);
    if (legacyNewsTarget !== null) {
      const searchSuffix = url.search || '';
      return new Response(null, {
        status: 301,
        headers: withSecurityHeaders({
          Location: `${legacyNewsTarget}${searchSuffix}`,
          'Cache-Control': 'public, max-age=3600',
        }),
      });
    }
    return htmlResponse(renderNotFoundPageHtml(pathname, url.origin, effectivePublicLocale), 404, {
      request,
      url,
      db,
    });
  }

  if (method === 'GET') {
    const normalizedStrippedLower =
      strippedPathname.length > 1
        ? strippedPathname.replace(/\/+$/, '').toLowerCase()
        : strippedPathname.toLowerCase();
    const normalizedPathnameLower =
      pathname.length > 1 ? pathname.replace(/\/+$/, '').toLowerCase() : pathname.toLowerCase();
    if (
      RETIRED_STANDALONE_COURSE_PATHS.has(normalizedStrippedLower) ||
      DEAD_JUNK_410_PATH_RE.test(normalizedStrippedLower) ||
      DEAD_JUNK_410_PATH_RE.test(normalizedPathnameLower)
    ) {
      return htmlResponse(
        renderNotFoundPageHtml(pathname, url.origin, effectivePublicLocale),
        410,
        {
          request,
          url,
          db,
          cacheControlOverride: 'public, max-age=3600, s-maxage=86400',
        },
      );
    }
    const legacyTarget =
      LEGACY_HTML_301_MAP[normalizedPathnameLower] ??
      LEGACY_HTML_301_MAP[normalizedStrippedLower];
    if (legacyTarget !== undefined) {
      const preserveLocalePrefix =
        pathLocale !== undefined &&
        pathLocale !== 'pt-BR' &&
        INDEXABLE_PUBLIC_LOCALES.has(pathLocale) &&
        LOCALE_PRESERVING_ALIAS_PATHS.has(normalizedStrippedLower);
      const effectiveTarget = preserveLocalePrefix
        ? `/${pathLocale}${legacyTarget === '/' ? '' : legacyTarget}`
        : legacyTarget;
      const searchSuffix = url.search || '';
      const targetHasQuery = effectiveTarget.includes('?');
      const mergedLocation =
        searchSuffix.length > 1 && targetHasQuery
          ? `${effectiveTarget}&${searchSuffix.slice(1)}`
          : `${effectiveTarget}${searchSuffix}`;
      return new Response(null, {
        status: 301,
        headers: withSecurityHeaders({
          Location: mergedLocation,
          'Cache-Control': 'public, max-age=3600',
        }),
      });
    }
  }

  if (method === 'GET' && pathname.startsWith('/k/')) {
    const decodedCode = safeDecodePathSegment(pathname.slice('/k/'.length));
    if (decodedCode === null) {
      return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
    }
    const code = decodedCode.replace(/\/+$/, '');
    const dbShort: PersistedServerShortLinkRecord | null =
      typeof db?.getServerShortLinkByCode === 'function'
        ? await db.getServerShortLinkByCode(code).catch(() => null)
        : null;
    const memResolved = resolveShortLinkFromStore(
      SERVER_SHORT_LINK_STORE,
      code,
      new Date().toISOString(),
    );
    const activeRecord =
      dbShort !== null
        ? {
            code: dbShort.code,
            shortPath: `/k/${dbShort.code}`,
            snapshotSha256: dbShort.snapshotSha256,
            branch: dbShort.branch,
            ...(dbShort.tag ? { tag: dbShort.tag } : {}),
            scope: dbShort.scope,
            createdAtIso: dbShort.createdAtIso,
            ...(dbShort.expiresAtIso ? { expiresAtIso: dbShort.expiresAtIso } : {}),
            revoked: dbShort.revoked,
            title: dbShort.title,
            recordDigestSha256: dbShort.recordDigestSha256,
          }
        : typeof db?.getServerShortLinkByCode !== 'function' && memResolved.ok
          ? memResolved.record
          : null;

    if (activeRecord === null) {
      return jsonResponse(
        {
          ok: false,
          error: !memResolved.ok && memResolved.reason ? memResolved.reason : 'short_link_not_found',
        },
        404,
      );
    }
    const resolvedProjectId = dbShort?.projectId ?? null;
    const accept = request.headers.get('accept') ?? '';
    if (accept.includes('application/json')) {
      return jsonResponse({
        ok: true,
        record: activeRecord,
        ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
        ...(dbShort?.snapshot ? { snapshot: dbShort.snapshot } : {}),
        qrSpec: buildShareQrSpec(activeRecord, { origin: url.origin }),
      });
    }
    const appRedirect = `/app?shortLink=${encodeURIComponent(activeRecord.code)}&sha=${encodeURIComponent(activeRecord.snapshotSha256)}${resolvedProjectId ? `&project=${encodeURIComponent(resolvedProjectId)}` : ''}`;
    return new Response(null, {
      status: 302,
      headers: withSecurityHeaders({
        Location: appRedirect,
        'Cache-Control': 'no-store',
      }),
    });
  }

  if (pathname.startsWith('/api/short-links/')) {
    const rawRest = pathname.slice('/api/short-links/'.length);
    const isRevokeSuffix = rawRest.endsWith('/revoke');
    const codeSegment = isRevokeSuffix ? rawRest.slice(0, -'/revoke'.length) : rawRest;
    const code = safeDecodePathSegment(codeSegment);
    if (code === null || code.trim().length === 0 || code.includes('/')) {
      return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
    }
    const cleanCode = code.trim();

    if (method === 'GET' && !isRevokeSuffix) {
      const dbShort: PersistedServerShortLinkRecord | null =
        typeof db?.getServerShortLinkByCode === 'function'
          ? await db.getServerShortLinkByCode(cleanCode).catch(() => null)
          : null;
      const memResolved = resolveShortLinkFromStore(
        SERVER_SHORT_LINK_STORE,
        cleanCode,
        new Date().toISOString(),
      );
      const activeRecord =
        dbShort !== null
          ? {
              code: dbShort.code,
              shortPath: `/k/${dbShort.code}`,
              snapshotSha256: dbShort.snapshotSha256,
              branch: dbShort.branch,
              ...(dbShort.tag ? { tag: dbShort.tag } : {}),
              scope: dbShort.scope,
              createdAtIso: dbShort.createdAtIso,
              ...(dbShort.expiresAtIso ? { expiresAtIso: dbShort.expiresAtIso } : {}),
              revoked: dbShort.revoked,
              title: dbShort.title,
              recordDigestSha256: dbShort.recordDigestSha256,
            }
          : typeof db?.getServerShortLinkByCode !== 'function' && memResolved.ok
            ? memResolved.record
            : null;
      if (activeRecord === null) {
        return jsonResponse(
          {
            ok: false,
            error: 'short_link_not_found',
            messagePtBr: 'Link curto não encontrado, expirado ou revogado pelo titular.',
          },
          404,
        );
      }
      return jsonResponse({
        ok: true,
        record: activeRecord,
        projectId: dbShort?.projectId ?? dbShort?.snapshot?.projectId ?? null,
        snapshot: dbShort?.snapshot ?? null,
        qrSpec: buildShareQrSpec(activeRecord, { origin: url.origin }),
      });
    }

    if ((method === 'POST' && isRevokeSuffix) || (method === 'DELETE' && !isRevokeSuffix)) {
      const session = await requireUserSessionAsync(request, db, memState);
      if (session === null) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      if (session.role === 'viewer') {
        return jsonResponse({ ok: false, error: 'forbidden_viewer_role' }, 403);
      }
      const dbRevoked =
        typeof db?.revokeServerShortLink === 'function'
          ? await db.revokeServerShortLink(cleanCode, session.organizationId).catch(() => false)
          : false;
      const memEntry = SERVER_SHORT_LINK_STORE.byCode.get(cleanCode);
      let memRevoked = false;
      if (memEntry !== undefined) {
        SERVER_SHORT_LINK_STORE.byCode.set(cleanCode, { ...memEntry, revoked: true });
        memRevoked = typeof db?.revokeServerShortLink !== 'function';
      }
      if (!dbRevoked && !memRevoked) {
        return jsonResponse(
          {
            ok: false,
            error: 'short_link_not_found',
            messagePtBr: 'Link curto não encontrado nesta organização ou já revogado.',
          },
          404,
        );
      }
      return jsonResponse({
        ok: true,
        code: cleanCode,
        revoked: true,
        messagePtBr: 'Link curto revogado com sucesso. Novos acessos públicos foram bloqueados.',
      });
    }
  }

  if (method === 'POST' && pathname === '/api/short-links') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const clientIp = extractTrustedClientIp(request);
    const rateRes = checkShortLinkRateLimit(`${session.organizationId}::${session.sub}::${clientIp}`, Date.now());
    if (!rateRes.allowed) {
      return jsonResponse(
        { ok: false, error: 'rate_limited', retryAfterSec: rateRes.retryAfterSec },
        429,
        { 'Retry-After': String(rateRes.retryAfterSec) },
      );
    }
    const bodyRes = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    if (typeof raw['snapshotSha256'] !== 'string') {
      return jsonResponse({ ok: false, error: 'invalid_short_link_payload' }, 400);
    }
    const snapshotSha256 = raw['snapshotSha256'].trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(snapshotSha256)) {
      return jsonResponse({ ok: false, error: 'invalid_snapshot_sha256' }, 400);
    }
    const rawTitle = typeof raw['title'] === 'string' ? raw['title'].trim() : '';
    const rawBranch = typeof raw['branch'] === 'string' ? raw['branch'].trim() : 'main';
    const rawTag = typeof raw['tag'] === 'string' ? raw['tag'].trim() : '';
    const rawProjectId = typeof raw['projectId'] === 'string' ? raw['projectId'].trim().slice(0, 120) : '';
    if (
      rawTitle.length > SHORT_LINK_MAX_TITLE_LENGTH ||
      rawBranch.length > SHORT_LINK_MAX_BRANCH_LENGTH ||
      rawTag.length > SHORT_LINK_MAX_TAG_LENGTH
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'short_link_field_too_long',
          maxTitleLength: SHORT_LINK_MAX_TITLE_LENGTH,
          maxBranchLength: SHORT_LINK_MAX_BRANCH_LENGTH,
          maxTagLength: SHORT_LINK_MAX_TAG_LENGTH,
        },
        400,
      );
    }
    let linkedSnapshot: TwinProjectSnapshot | null = null;
    if (
      typeof raw['snapshot'] === 'object' &&
      raw['snapshot'] !== null &&
      !Array.isArray(raw['snapshot'])
    ) {
      const cand = raw['snapshot'] as Partial<TwinProjectSnapshot>;
      if (cand.projectId && cand.title && cand.vertical && ALLOWED_VERTICALS.has(cand.vertical)) {
        linkedSnapshot = cand as TwinProjectSnapshot;
      }
    }
    const resolvedProjectId = rawProjectId || linkedSnapshot?.projectId || null;
    if (linkedSnapshot === null && resolvedProjectId !== null) {
      linkedSnapshot = await scopedDb
        .getProject(resolvedProjectId, session.organizationId)
        .catch(() => null);
    }

    const title = rawTitle.length > 0 ? rawTitle : linkedSnapshot?.title ?? 'Chave .ecbt';
    const branch = rawBranch.length > 0 ? rawBranch : 'main';
    const record = await registerShortLinkInStore(SERVER_SHORT_LINK_STORE, {
      snapshotSha256,
      title,
      branch,
      ...(rawTag.length > 0 ? { tag: rawTag } : {}),
      createdAtIso: new Date().toISOString(),
    });
    if (typeof db?.saveServerShortLink === 'function') {
      await db
        .saveServerShortLink({
          code: record.code,
          organizationId: session.organizationId,
          ownerEmail: session.sub,
          projectId: resolvedProjectId,
          snapshotSha256: record.snapshotSha256,
          title: record.title ?? title,
          branch: record.branch ?? branch,
          ...(record.tag ? { tag: record.tag } : {}),
          scope: record.scope,
          createdAtIso: record.createdAtIso,
          ...(record.expiresAtIso ? { expiresAtIso: record.expiresAtIso } : {}),
          recordDigestSha256: record.recordDigestSha256,
          snapshot: linkedSnapshot,
        })
        .catch(() => null);
    }
    return jsonResponse(
      {
        ok: true,
        record,
        ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
        qrSpec: buildShareQrSpec(record, { origin: url.origin }),
      },
      201,
    );
  }

  if (method === 'GET' && pathname === '/api/ngos') {
    const isProd = isProductionRuntimeEnv(process.env);
    const resolvedNgos = resolveVerifiedNgosForRuntime(process.env);
    const weighting = computeNgoProportionalWeights(resolvedNgos.profiles, {
      rejectDemoFixtures: isProd,
      rejectPlaceholderAttestations: isProd,
    });
    return jsonResponse({
      ok: true,
      registryMode: resolvedNgos.mode,
      prizeNgoPoolPct: 5,
      ecbytsPlatformFeePct: 0,
      humanJudgmentRequiredForEnvOrHumanImpact: true,
      weighting,
    });
  }

  if (method === 'GET' && pathname === '/api/ai/ecbt-small/health') {
    return handleEcbtSmallHealthRequest(process.env);
  }

  if (method === 'POST' && pathname === '/api/ai/ecbt-small/chat') {
    return handleEcbtSmallChatRequest(request, process.env);
  }

  if (method === 'GET' && pathname === '/api/billing/catalog') {
    return jsonResponse({
      ok: true,
      skus: CANONICAL_BILLING_SKUS,
      supportedProviders: ['stripe', 'mercado_pago'],
    });
  }

  if (method === 'GET' && pathname === '/api/billing/homolog-readiness') {
    if (!(await isAuthorizedOperationalDiagnosticCaller(request, db, memState))) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const rawMode = (process.env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase();
    const isProdEnv = isProductionRuntimeEnv(process.env);
    const activeBillingMode: 'homolog' | 'production' | 'local_sandbox' =
      rawMode === 'homolog' ? 'homolog' : isProdEnv ? 'production' : 'local_sandbox';
    const stripeTestCandidate = (
      process.env['STRIPE_SECRET_KEY_TEST'] ??
      process.env['STRIPE_SECRET_KEY'] ??
      ''
    ).trim();
    const mpTestCandidate = (
      process.env['MERCADO_PAGO_ACCESS_TOKEN_TEST'] ??
      process.env['MERCADOPAGO_ACCESS_TOKEN_TEST'] ??
      ''
    ).trim();
    const mpProdCandidate = (
      process.env['MERCADO_PAGO_ACCESS_TOKEN_PROD'] ??
      process.env['MERCADO_PAGO_ACCESS_TOKEN'] ??
      ''
    ).trim();
    const stripeWhSec = (process.env['STRIPE_WEBHOOK_SECRET'] ?? '').trim();
    const mpWhSec = (
      process.env['MP_WEBHOOK_SECRET'] ??
      process.env['MERCADO_PAGO_WEBHOOK_SECRET'] ??
      process.env['MERCADOPAGO_WEBHOOK_SECRET'] ??
      ''
    ).trim();

    return jsonResponse({
      ok: true,
      activeBillingMode,
      supportedProviders: ['stripe', 'mercado_pago'],
      stripeHomologReady:
        (stripeTestCandidate.startsWith('sk_test_') ||
          stripeTestCandidate.startsWith('rk_test_')) &&
        stripeTestCandidate.length >= 24,
      mercadoPagoHomologReady:
        mpTestCandidate.length >= 24 &&
        !mpTestCandidate.startsWith('<REQUIRED_') &&
        (mpProdCandidate.length === 0 || mpTestCandidate !== mpProdCandidate),
      stripeWebhookReady: stripeWhSec.length >= 16 && !stripeWhSec.startsWith('<REQUIRED_'),
      mercadoPagoWebhookReady: mpWhSec.length >= 16 && !mpWhSec.startsWith('<REQUIRED_'),
      transactionalEmailReady: isTransactionalEmailConfigured(process.env),
      databaseBackendMode: db.backendMode ?? 'local_pglite',
      skusCount: Object.keys(CHECKOUT_SESSION_ITEM_CATALOG).length,
    });
  }

  if (method === 'GET' && pathname === '/api/consent/advertising') {
    const callerSession = await requireUserSessionAsync(request, db, memState);
    if (
      callerSession === null ||
      !callerSession.organizationId ||
      callerSession.organizationId === 'default'
    ) {
      return jsonResponse({
        ok: true,
        authenticated: false,
        marketingAds: 'revoked',
        cookiesAnalytics: 'revoked',
        policyVersion: ADVERTISING_CONSENT_POLICY_VERSION,
        recordedAtIso: null,
      });
    }
    const status = await resolveServerAdvertisingConsent(
      callerSession.organizationId,
      callerSession.sub,
      db,
    );
    return jsonResponse({
      ok: true,
      authenticated: true,
      workspaceId: callerSession.organizationId,
      marketingAds: status.marketingAds,
      cookiesAnalytics: status.cookiesAnalytics,
      policyVersion: status.policyVersion,
      recordedAtIso: status.recordedAtIso,
    });
  }

  if (method === 'POST' && pathname === '/api/consent/advertising') {
    const bodyRes = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const rawDecision = String(bodyRes.data['decision'] ?? '').trim().toLowerCase();
    const decision: AdvertisingConsentDecision | null =
      rawDecision === 'granted'
        ? 'granted'
        : rawDecision === 'revoked' || rawDecision === 'denied'
          ? 'revoked'
          : null;
    if (decision === null) {
      return jsonResponse({ ok: false, error: 'invalid_consent_decision' }, 400);
    }
    const rawPolicyVersion =
      typeof bodyRes.data['policyVersion'] === 'string'
        ? bodyRes.data['policyVersion'].trim()
        : ADVERTISING_CONSENT_POLICY_VERSION;
    const clearUtmCookieHeader =
      decision === 'revoked'
        ? { 'Set-Cookie': 'ecbyts_utm=; Max-Age=0; Path=/; SameSite=Lax' }
        : undefined;

    const callerSession = await requireUserSessionAsync(request, db, memState);
    if (
      callerSession === null ||
      !callerSession.organizationId ||
      callerSession.organizationId === 'default'
    ) {
      return jsonResponse(
        {
          ok: true,
          persistedInLedger: false,
          mode: 'local_until_authenticated',
          decision,
          policyVersion: rawPolicyVersion || ADVERTISING_CONSENT_POLICY_VERSION,
        },
        200,
        clearUtmCookieHeader,
      );
    }

    const saved = await recordServerAdvertisingConsent({
      workspaceId: callerSession.organizationId,
      subjectIdentifier: callerSession.sub,
      decision,
      policyVersion: rawPolicyVersion,
      request,
      db,
    });
    return jsonResponse(
      {
        ok: true,
        persistedInLedger: true,
        persistedInDb: saved.persistedInDb,
        workspaceId: callerSession.organizationId,
        decision,
        policyVersion: saved.policyVersion,
        consentIds: saved.consentIds,
        recordedAtIso: saved.recordedAtIso,
      },
      200,
      clearUtmCookieHeader,
    );
  }

  if (method === 'GET' && pathname === '/api/billing/checkout-confirmation') {
    const rawSessionId = (
      url.searchParams.get('session_id') ??
      url.searchParams.get('tx') ??
      url.searchParams.get('order_id') ??
      ''
    ).trim();
    if (!/^[A-Za-z0-9._:-]{4,128}$/.test(rawSessionId)) {
      return jsonResponse({ ok: false, error: 'invalid_session_id' }, 400);
    }
    let order = await resolveBillingOrderCrossInstance(db, rawSessionId, rawSessionId, memState);
    if (order !== null && order.status === 'pending' && rawSessionId.startsWith('cs_')) {
      const rawBillingModeEnv = (process.env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase();
      const isHomologOrder = rawBillingModeEnv === 'homolog' || order.environmentMode === 'homolog';
      const stripeSecret = (
        isHomologOrder
          ? (process.env['STRIPE_SECRET_KEY_TEST'] ?? process.env['STRIPE_SECRET_KEY'] ?? '')
          : (process.env['STRIPE_SECRET_KEY_PROD'] ?? process.env['STRIPE_SECRET_KEY'] ?? '')
      ).trim();
      const hasValidStripeKey =
        stripeSecret.length >= 24 &&
        !stripeSecret.startsWith('<REQUIRED_') &&
        (!isHomologOrder || stripeSecret.startsWith('sk_test_') || stripeSecret.startsWith('rk_test_'));
      if (hasValidStripeKey) {
        const stripeApiBase = (process.env['ECBYTS_STRIPE_API_BASE_URL'] ?? 'https://api.stripe.com')
          .trim()
          .replace(/\/+$/, '');
        try {
          const stripeCheckRes = await fetch(
            `${stripeApiBase}/v1/checkout/sessions/${encodeURIComponent(rawSessionId)}`,
            {
              method: 'GET',
              headers: { Authorization: `Bearer ${stripeSecret}` },
              signal: AbortSignal.timeout(5000),
            },
          );
          if (stripeCheckRes.ok) {
            const stripeObj = (await stripeCheckRes.json()) as Record<string, unknown>;
            const stripePaidStatus =
              typeof stripeObj['payment_status'] === 'string'
                ? stripeObj['payment_status'].trim().toLowerCase()
                : '';
            const stripeCurrency =
              typeof stripeObj['currency'] === 'string'
                ? stripeObj['currency'].trim().toLowerCase()
                : '';
            const stripeAmount =
              typeof stripeObj['amount_total'] === 'number' && Number.isFinite(stripeObj['amount_total'])
                ? Math.round(stripeObj['amount_total'])
                : null;
            const stripeSubId =
              typeof stripeObj['subscription'] === 'string'
                ? stripeObj['subscription'].trim()
                : typeof stripeObj['subscription'] === 'object' &&
                    stripeObj['subscription'] !== null &&
                    typeof (stripeObj['subscription'] as Record<string, unknown>)['id'] === 'string'
                  ? ((stripeObj['subscription'] as Record<string, unknown>)['id'] as string).trim()
                  : '';
            const stripeCustId =
              typeof stripeObj['customer'] === 'string'
                ? stripeObj['customer'].trim()
                : typeof stripeObj['customer'] === 'object' &&
                    stripeObj['customer'] !== null &&
                    typeof (stripeObj['customer'] as Record<string, unknown>)['id'] === 'string'
                  ? ((stripeObj['customer'] as Record<string, unknown>)['id'] as string).trim()
                  : '';
            if (
              stripeObj['id'] === rawSessionId &&
              stripePaidStatus === 'paid' &&
              stripeCurrency === order.currency.toLowerCase() &&
              stripeAmount !== null &&
              stripeAmount === order.amountCents
            ) {
              const confirmNowIso = new Date().toISOString();
              const confirmedOrder: ServerBillingOrderState = {
                ...order,
                status: 'paid',
                paidAtIso: order.paidAtIso ?? confirmNowIso,
                updatedAtIso: confirmNowIso,
                ...(stripeSubId.length > 0 ? { stripeSubscriptionId: stripeSubId } : {}),
                ...(stripeCustId.length > 0 ? { stripeCustomerId: stripeCustId } : {}),
              };
              await saveServerBillingOrder(confirmedOrder, db, memState, { throwOnDbError: true });
              await runBillingOrderPaidTransitionSideEffects(confirmedOrder, db, {
                invoiceOrPaymentKey: 'initial',
                memState,
              }).catch(() => undefined);
              order = confirmedOrder;
            }
          }
        } catch {
          // Fall back cleanly to DB status if Stripe lookup times out or is unreachable
        }
      }
    }
    const finalOrder = order;
    const isConfirmedPaid =
      finalOrder !== null && finalOrder.status === 'paid' && finalOrder.amountCents > 0;
    return jsonResponse({
      ok: true,
      confirmed: isConfirmedPaid,
      transactionId: finalOrder?.checkoutSessionId ?? rawSessionId,
      amountCents: isConfirmedPaid && finalOrder !== null ? finalOrder.amountCents : 0,
      currency: finalOrder?.currency ?? 'BRL',
      planId: isConfirmedPaid && finalOrder !== null ? finalOrder.itemCode : null,
    });
  }

  if (method === 'GET' && pathname.startsWith('/api/billing/orders/')) {
    const orderId = decodeURIComponent(pathname.slice('/api/billing/orders/'.length)).trim();
    const order = await resolveBillingOrderCrossInstance(db, orderId, '', memState);
    if (order === null) {
      return jsonResponse({ ok: false, error: 'billing_order_not_found' }, 404);
    }
    const callerSession = await requireUserSessionAsync(request, db, memState);
    const providedKey = (url.searchParams.get('idempotencyKey') ?? '').trim();
    const authorizedByKey = providedKey.length >= 16 && providedKey === order.idempotencyKey;
    const authorizedBySession =
      callerSession !== null &&
      order.guestCheckout !== true &&
      callerSession.organizationId === order.organizationId &&
      (callerSession.sub === (order.authenticatedBuyerEmail ?? order.customerEmail) ||
        callerSession.role === 'owner' ||
        callerSession.role === 'admin');
    if (!authorizedByKey && !authorizedBySession) {
      return jsonResponse({ ok: false, error: 'unauthorized_order_lookup' }, 403);
    }
    return jsonResponse({ ok: true, order });
  }

  if (method === 'POST' && pathname === '/api/billing/checkout-session') {
    const checkoutRate = checkShortLinkRateLimit(
      `billing_checkout:${extractTrustedClientIp(request)}`,
      Date.now(),
    );
    if (!checkoutRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: checkoutRate.retryAfterSec,
          messagePtBr: 'Muitas tentativas seguidas de contratação. Aguarde alguns segundos.',
        },
        429,
        { 'Retry-After': String(checkoutRate.retryAfterSec) },
      );
    }

    const bodyRes = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: bodyRes.error,
          messagePtBr: 'Corpo da requisição de contratação inválido.',
        },
        bodyRes.status,
      );
    }
    const raw = bodyRes.data;
    const rawItemCode = typeof raw['itemCode'] === 'string' ? raw['itemCode'].trim() : '';
    const itemCode =
      rawItemCode === 'iso14021_seal_registration' ? 'iso14021_seal' : rawItemCode;
    const baseItemSpec = CHECKOUT_SESSION_ITEM_CATALOG[itemCode];
    if (baseItemSpec === undefined) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_checkout_item_code',
          messagePtBr: 'Código de plano ou selo inválido para contratação.',
        },
        400,
      );
    }

    const rawCurrency =
      typeof raw['currency'] === 'string' ? raw['currency'].trim().toUpperCase() : 'BRL';
    const checkoutCurrency: 'BRL' | 'USD' | 'EUR' =
      rawCurrency === 'USD' || rawCurrency === 'EUR' ? rawCurrency : 'BRL';

    const rawActorRole =
      typeof raw['actorRole'] === 'string' ? raw['actorRole'].trim().toUpperCase() : '';
    if (baseItemSpec.itemCode === 'iso14021_seal' && rawActorRole === 'MODELER') {
      const zeroLabel =
        checkoutCurrency === 'USD'
          ? '$0.00 (Modeler Exempt)'
          : checkoutCurrency === 'EUR'
            ? '€0.00 (Modeler Exempt)'
            : 'R$ 0,00 (Modelador Isento)';
      return jsonResponse(
        {
          ok: true,
          exemptModeler: true,
          currency: checkoutCurrency,
          amountCents: 0,
          formattedAmountBrl: zeroLabel,
          itemCode: 'iso14021_seal',
          summaryPtBr:
            checkoutCurrency === 'BRL'
              ? 'Modeladores técnicos são isentos de cobrança de selo na plataforma Ecbyts.'
              : 'Technical modelers are exempt from ISO 14021 seal issuance fees on Ecbyts.',
          messagePtBr:
            checkoutCurrency === 'BRL'
              ? 'Modeladores técnicos são isentos de cobrança de selo na plataforma Ecbyts.'
              : 'Technical modelers are exempt from ISO 14021 seal issuance fees on Ecbyts.',
        },
        200,
      );
    }

    const intlAmountOverrideCents =
      checkoutCurrency === 'BRL'
        ? baseItemSpec.amountCents
        : baseItemSpec.itemCode === 'pro_monthly'
          ? 1500
          : baseItemSpec.itemCode === 'pro_annual'
            ? 15000
            : 700;
    const intlLabelOverride =
      checkoutCurrency === 'BRL'
        ? baseItemSpec.labelPtBr
        : baseItemSpec.itemCode === 'pro_monthly'
          ? 'Ecbyts Pro Monthly (US/EU)'
          : baseItemSpec.itemCode === 'pro_annual'
            ? 'Ecbyts Pro Annual (2 Months Free · US/EU)'
            : 'Ecbyts ISO 14021 Public Environmental Self-Declaration Seal';
    const intlFormattedOverride =
      checkoutCurrency === 'BRL'
        ? baseItemSpec.formattedAmountBrl
        : `${checkoutCurrency === 'EUR' ? '€' : '$'}${(intlAmountOverrideCents / 100).toFixed(2)}${baseItemSpec.itemCode === 'pro_monthly' ? '/mo' : baseItemSpec.itemCode === 'pro_annual' ? '/yr' : ''}`;

    let itemSpec: CheckoutSessionCatalogEntry = {
      ...baseItemSpec,
      amountCents: intlAmountOverrideCents,
      formattedAmountBrl: intlFormattedOverride,
      labelPtBr: intlLabelOverride,
    };
    let sealComplexityMeta: {
      readonly complexityMultiplier: number;
      readonly complexityMultiplierBps: number;
      readonly complexityTierLabelPtBr: string;
      readonly netUsefulSignalBits: number;
    } | null = null;

    if (baseItemSpec.itemCode === 'iso14021_seal' && raw['snapshot'] !== undefined) {
      if (
        typeof raw['snapshot'] !== 'object' ||
        raw['snapshot'] === null ||
        Array.isArray(raw['snapshot'])
      ) {
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_checkout_snapshot',
            messagePtBr: 'Snapshot inválido para cálculo da complexidade do selo.',
          },
          400,
        );
      }
      const snapObj = raw['snapshot'] as Record<string, unknown>;
      if (!Array.isArray(snapObj['elements']) && typeof snapObj['projectId'] !== 'string') {
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_checkout_snapshot',
            messagePtBr: 'Estrutura de snapshot inválida para cálculo da complexidade do selo.',
          },
          400,
        );
      }
      const quoteActorRole: RaciStakeholderId =
        rawActorRole === 'RL' || rawActorRole === 'AUDITOR' || rawActorRole === 'RT'
          ? rawActorRole
          : 'RT';
      const quote = computeDynamicComplexitySealQuote({
        snapshot: raw['snapshot'] as TwinProjectSnapshot,
        actorRole: quoteActorRole,
        baseUnitCents: itemSpec.amountCents,
        currencyCode: checkoutCurrency,
      });
      const dynamicFormatted =
        checkoutCurrency === 'BRL'
          ? quote.formattedAmountPtBr
          : `${checkoutCurrency === 'EUR' ? '€' : '$'}${(quote.finalAmountCents / 100).toFixed(2)}`;
      itemSpec = {
        ...itemSpec,
        amountCents: quote.finalAmountCents,
        formattedAmountBrl: dynamicFormatted,
      };
      sealComplexityMeta = {
        complexityMultiplier: quote.complexityMultiplierBps / 10000,
        complexityMultiplierBps: quote.complexityMultiplierBps,
        complexityTierLabelPtBr: quote.complexityTierLabelPtBr,
        netUsefulSignalBits: quote.netUsefulSignalBits,
      };
    }

    const rawProvider =
      typeof raw['provider'] === 'string' ? raw['provider'].trim().toLowerCase() : 'stripe';
    if (rawProvider !== 'stripe' && rawProvider !== 'mercado_pago') {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_billing_provider',
          messagePtBr: 'Provedor de pagamento inválido. Escolha Stripe ou Mercado Pago.',
        },
        400,
      );
    }
    const rawPaymentMode =
      typeof raw['paymentMode'] === 'string' ? raw['paymentMode'].trim().toLowerCase() : '';
    if (
      rawPaymentMode.length > 0 &&
      rawPaymentMode !== 'subscription' &&
      rawPaymentMode !== 'pix_one_time' &&
      rawPaymentMode !== 'card_one_time'
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_payment_mode',
          messagePtBr:
            'Modo de pagamento inválido. Escolha assinatura recorrente ou pagamento avulso (Pix, Cartão ou Boleto).',
        },
        400,
      );
    }
    if (itemSpec.category === 'community_support' && rawPaymentMode === 'subscription') {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_payment_mode',
          messagePtBr:
            'Apoio comunitário é sempre pagamento avulso (Pix ou Cartão), nunca assinatura recorrente.',
        },
        400,
      );
    }

    const optionalSession = await requireUserSessionAsync(request, db, memState);
    const rawBillingModeEnv = (process.env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase();
    const isProductionRuntime =
      isProductionRuntimeEnv(process.env) &&
      rawBillingModeEnv !== 'homolog';
    const isHomologRuntime = rawBillingModeEnv === 'homolog';

    const mpProdSecret = (
      process.env['MERCADO_PAGO_ACCESS_TOKEN_PROD'] ??
      process.env['MERCADOPAGO_ACCESS_TOKEN_PROD'] ??
      process.env['MERCADO_PAGO_ACCESS_TOKEN'] ??
      ''
    ).trim();
    const mpTestSecret = (
      process.env['MERCADO_PAGO_ACCESS_TOKEN_TEST'] ??
      process.env['MERCADOPAGO_ACCESS_TOKEN_TEST'] ??
      ''
    ).trim();
    const mpAccessToken = isHomologRuntime ? mpTestSecret : mpProdSecret;
    const hasConfiguredMpToken =
      mpAccessToken.length >= 24 && !mpAccessToken.startsWith('<REQUIRED_');
    const pixProviderOverride = (process.env['ECBYTS_PIX_PROVIDER'] ?? '').trim().toLowerCase();
    const shouldOverrideMpToStripe =
      rawProvider === 'mercado_pago' &&
      pixProviderOverride === 'stripe' &&
      !(rawPaymentMode === 'pix_one_time' && hasConfiguredMpToken);
    const provider: 'stripe' | 'mercado_pago' = shouldOverrideMpToStripe ? 'stripe' : rawProvider;

    const paymentMode: 'subscription' | 'pix_one_time' | 'card_one_time' =
      itemSpec.category === 'community_support'
        ? itemSpec.itemCode === 'community_coffee_pix'
          ? 'pix_one_time'
          : itemSpec.itemCode === 'community_coffee_card'
            ? rawPaymentMode === 'pix_one_time'
              ? 'pix_one_time'
              : 'card_one_time'
            : provider === 'mercado_pago' || rawPaymentMode === 'pix_one_time'
              ? 'pix_one_time'
              : 'card_one_time'
        : rawPaymentMode === 'pix_one_time'
          ? 'pix_one_time'
          : rawPaymentMode === 'card_one_time'
            ? 'card_one_time'
            : itemSpec.category === 'plan'
              ? 'subscription'
              : 'pix_one_time';

    if (
      (itemSpec.category === 'community_support' || provider === 'mercado_pago') &&
      typeof raw['currency'] === 'string' &&
      raw['currency'].trim().length > 0 &&
      raw['currency'].trim().toUpperCase() !== COMMUNITY_SUPPORT_CURRENCY_ISO
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_billing_currency',
          messagePtBr:
            'Moeda inválida: pagamentos e apoios comunitários operam exclusivamente em Reais (BRL — piso R$ 0,50 via Pix ou R$ 3,00 via Cartão, sem cobrança em USD).',
        },
        400,
      );
    }

    let communityRecipientHandle: string | null = null;
    let communitySupportNote: string | null = null;
    if (itemSpec.category === 'community_support') {
      const isPixFloor = paymentMode === 'pix_one_time';
      const minCommunityAmountCents = isPixFloor
        ? COMMUNITY_SUPPORT_PIX_MIN_BRL_CENTS
        : COMMUNITY_SUPPORT_CARD_MIN_BRL_CENTS;
      let resolvedAmountCents: number = minCommunityAmountCents;
      if (raw['amountCents'] !== undefined) {
        const candidateAmount = raw['amountCents'];
        if (
          typeof candidateAmount !== 'number' ||
          !Number.isInteger(candidateAmount) ||
          !COMMUNITY_SUPPORT_AMOUNT_CENTS_ALLOWLIST.has(candidateAmount)
        ) {
          return jsonResponse(
            {
              ok: false,
              error: 'invalid_community_support_amount',
              messagePtBr:
                'Valor de apoio em BRL inválido. Valores permitidos em Reais (BRL): R$ 0,50 (Pix), R$ 1,00 (Pix), R$ 3,00 (Pix/Cartão), R$ 5,00 ou R$ 10,00.',
            },
            400,
          );
        }
        resolvedAmountCents = Math.max(minCommunityAmountCents, candidateAmount);
      }
      communityRecipientHandle = sanitizeCommunityRecipientHandle(raw['recipientHandle']);
      communitySupportNote = sanitizeCommunitySupportNote(raw['supportNote']);
      itemSpec = {
        ...itemSpec,
        amountCents: resolvedAmountCents,
        formattedAmountBrl: formatBrlCentsLabel(resolvedAmountCents),
        labelPtBr: `Apoio Comunitário Ecbyts (Café para @${communityRecipientHandle})`,
      };
    }

    if (isProductionRuntime && optionalSession === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'authentication_required',
          messagePtBr: 'Entre na sua conta Ecbyts antes de iniciar a contratação em produção.',
        },
        401,
      );
    }

    const rawTaxDocument =
      typeof raw['taxDocument'] === 'string' ? raw['taxDocument'].trim() : '';
    let validatedTaxDoc: string | null = null;
    let validatedTaxDocType: 'CPF' | 'CNPJ' | null = null;
    if (rawTaxDocument.length > 0) {
      const taxDigits = rawTaxDocument.replace(/\D/g, '');
      const taxCheck =
        taxDigits.length > 11 ? validateCnpj(rawTaxDocument) : validateCpf(rawTaxDocument);
      if (!taxCheck.valid) {
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_tax_document',
            messagePtBr:
              'CPF ou CNPJ inválido. Confira os dígitos informados ou deixe o campo opcional em branco.',
          },
          400,
        );
      }
      validatedTaxDoc = taxCheck.normalized;
      validatedTaxDocType = taxCheck.documentType;
    }
    const sanitizedUtm = sanitizeCheckoutAttributionRecord(raw['utm']);

    const authenticatedBuyerEmail =
      optionalSession !== null ? normalizeEmail(optionalSession.sub) : null;
    const isGuestCheckout = optionalSession === null;
    const rawCustomerEmail =
      authenticatedBuyerEmail !== null
        ? authenticatedBuyerEmail
        : typeof raw['customerEmail'] === 'string' && raw['customerEmail'].trim().length > 0
          ? normalizeEmail(raw['customerEmail'])
          : 'visitante-local@ecbyts.local';
    const resolvedOrderOrgId = optionalSession?.organizationId ?? 'default';
    const explicitClientSeed =
      typeof raw['idempotencySeed'] === 'string'
        ? raw['idempotencySeed'].replace(/[\r\n\0]/g, '').trim().slice(0, 128)
        : '';
    const clientSeed =
      explicitClientSeed.length > 0 ? explicitClientSeed : randomBytes(12).toString('hex');
    const effectiveOrderCurrency: 'BRL' | 'USD' | 'EUR' =
      provider === 'mercado_pago' ? 'BRL' : checkoutCurrency;
    const idempotencyKey = createHash('sha256')
      .update(
        `${provider}::${paymentMode}::${effectiveOrderCurrency}::${optionalSession?.organizationId ?? 'local'}::${rawCustomerEmail}::${itemSpec.itemCode}::${itemSpec.amountCents}::${communityRecipientHandle ?? ''}::${clientSeed}`,
        'utf8',
      )
      .digest('hex');

    if (explicitClientSeed.length > 0) {
      const existingPendingOrder = await resolveBillingOrderCrossInstance(
        db,
        '',
        idempotencyKey,
        memState,
      );
      const existingAgeMs =
        existingPendingOrder !== null ? Date.now() - Date.parse(existingPendingOrder.createdAtIso) : Number.POSITIVE_INFINITY;
      if (
        existingPendingOrder !== null &&
        existingPendingOrder.status === 'pending' &&
        existingPendingOrder.provider === provider &&
        existingPendingOrder.currency === effectiveOrderCurrency &&
        existingPendingOrder.itemCode === itemSpec.itemCode &&
        existingPendingOrder.amountCents === itemSpec.amountCents &&
        existingAgeMs >= 0 &&
        existingAgeMs < 15 * 60_000 &&
        (!isHomologRuntime && !isProductionRuntime ? true : existingPendingOrder.checkoutUrl !== null)
      ) {
        const reusedSummary =
          existingPendingOrder.provider === 'mercado_pago'
            ? `Preferência Mercado Pago reutilizada com idempotência para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${existingPendingOrder.checkoutSessionId}.`
            : `Sessão oficial Stripe reutilizada com idempotência para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${existingPendingOrder.checkoutSessionId}.`;
        return jsonResponse(
          {
            ok: true,
            idempotentReuse: true,
            provider: existingPendingOrder.provider,
            paymentMode: existingPendingOrder.paymentMode ?? paymentMode,
            livemode: existingPendingOrder.environmentMode === 'production',
            checkoutSessionId: existingPendingOrder.checkoutSessionId,
            ...(existingPendingOrder.checkoutUrl !== null
              ? { checkoutUrl: existingPendingOrder.checkoutUrl }
              : {}),
            idempotencyKey: existingPendingOrder.idempotencyKey,
            itemCode: existingPendingOrder.itemCode,
            category: existingPendingOrder.category,
            labelPtBr: existingPendingOrder.labelPtBr,
            amountCents: existingPendingOrder.amountCents,
            formattedAmountBrl: itemSpec.formattedAmountBrl,
            ...(sealComplexityMeta !== null ? sealComplexityMeta : {}),
            ...(existingPendingOrder.recipientHandle
              ? { recipientHandle: existingPendingOrder.recipientHandle }
              : {}),
            ...(existingPendingOrder.supportNote
              ? { supportNote: existingPendingOrder.supportNote }
              : {}),
            currency: existingPendingOrder.currency,
            mode:
              existingPendingOrder.environmentMode === 'local_sandbox'
                ? 'local_sandbox_receipt'
                : existingPendingOrder.provider === 'mercado_pago'
                  ? existingPendingOrder.environmentMode === 'homolog'
                    ? 'mercadopago_homolog_preference'
                    : 'mercadopago_live_preference'
                  : existingPendingOrder.environmentMode === 'homolog'
                    ? 'stripe_homolog_session'
                    : 'stripe_live_session',
            summaryPtBr: reusedSummary,
            messagePtBr: reusedSummary,
            createdAtIso: existingPendingOrder.createdAtIso,
          },
          200,
        );
      }
    }

    const publicOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim() ||
      (isHomologRuntime ? url.origin : 'https://ecbyts.com');
    const nowIso = new Date().toISOString();
    const stripeApiBase = (process.env['ECBYTS_STRIPE_API_BASE_URL'] ?? 'https://api.stripe.com')
      .trim()
      .replace(/\/+$/, '');
    const mpApiBase = (process.env['ECBYTS_MP_API_BASE_URL'] ?? 'https://api.mercadopago.com')
      .trim()
      .replace(/\/+$/, '');

    if (isHomologRuntime || isProductionRuntime) {
      const envTag = isHomologRuntime ? 'homolog' : 'production';

      if (provider === 'stripe') {
        const stripeSecret = (
          isHomologRuntime
            ? (process.env['STRIPE_SECRET_KEY_TEST'] ?? process.env['STRIPE_SECRET_KEY'] ?? '')
            : (process.env['STRIPE_SECRET_KEY_PROD'] ?? process.env['STRIPE_SECRET_KEY'] ?? '')
        ).trim();
        const hasConfiguredStripeKey =
          stripeSecret.length >= 24 && !stripeSecret.startsWith('<REQUIRED_');
        if (!hasConfiguredStripeKey) {
          return jsonResponse(
            {
              ok: false,
              error: 'billing_gateway_not_configured',
              messagePtBr: `Chave Stripe (${envTag}) ainda não configurada pelo administrador.`,
            },
            503,
          );
        }
        if (
          isHomologRuntime &&
          !stripeSecret.startsWith('sk_test_') &&
          !stripeSecret.startsWith('rk_test_')
        ) {
          return jsonResponse(
            {
              ok: false,
              error: 'homolog_forbids_live_stripe_key',
              messagePtBr:
                'Bloqueio de segurança: modo homologação aceita exclusivamente chave de teste Stripe (sk_test_ ou rk_test_).',
            },
            400,
          );
        }

        // Omit payment_method_types for standard SKUs so Stripe Dynamic Payment Methods automatically offer
        // Pix + Boleto + Card in BRL (payment mode — including Plan Pro pix_one_time 30d/1y!)
        // and Card + Boleto (subscription mode) under PJ ECBYTS LTDA.
        // Exception: for community_support Pix micro-charges (e.g., R$ 0,50 = 50 cents BRL), force
        // payment_method_types[0]=pix so Stripe accepts 50 cents BRL without tripping Card's US$ 0,50 floor.
        // Enable tax_id_collection so Stripe collects CPF/CNPJ natively on checkout for automatic NFS-e queue.
        const rawReqLocale =
          typeof raw['locale'] === 'string' ? raw['locale'].trim() : '';
        const refererHeader = request.headers.get('referer') ?? '';
        const refererEuMatch = /\/(de-DE|fr-FR|es-ES|it-IT)(?:\/|$|\?)/i.exec(refererHeader);
        const bodyEuMatch = /^(de-DE|fr-FR|es-ES|it-IT)$/i.exec(rawReqLocale);
        const resolvedEuLocalePrefix =
          SUPPORTED_PUBLIC_LOCALE_BY_LOWER.get(
            (bodyEuMatch?.[1] ?? refererEuMatch?.[1] ?? 'de-DE').toLowerCase(),
          ) ?? 'de-DE';
        const cancelRoute =
          checkoutCurrency === 'BRL'
            ? '/pricing'
            : checkoutCurrency === 'EUR'
              ? `/${resolvedEuLocalePrefix}/pricing`
              : '/en-US/pricing';
        const isStripeSubscriptionMode =
          itemSpec.category === 'plan' && paymentMode === 'subscription';
        const forceStripePixOnly =
          checkoutCurrency === 'BRL' &&
          itemSpec.category === 'community_support' &&
          (itemSpec.itemCode === 'community_coffee_pix' || paymentMode === 'pix_one_time');
        const stripeProductName =
          itemSpec.category === 'plan' && paymentMode === 'pix_one_time'
            ? `${itemSpec.labelPtBr} (${itemSpec.itemCode === 'pro_annual' ? '12 meses avulso · Pix/Cartão/Boleto' : '30 dias avulso · Pix/Cartão/Boleto'})`
            : itemSpec.labelPtBr;
        const stripeCancelUrl =
          itemSpec.category === 'community_support'
            ? `${publicOrigin}/app?view=account&checkout=cancelled&provider=stripe&item=${encodeURIComponent(itemSpec.itemCode)}`
            : `${publicOrigin}${cancelRoute}?checkout=cancelled`;
        const formBody = new URLSearchParams({
          mode: isStripeSubscriptionMode ? 'subscription' : 'payment',
          ...(forceStripePixOnly ? { 'payment_method_types[0]': 'pix' } : {}),
          success_url: `${publicOrigin}/app?checkout=success&provider=stripe&item=${encodeURIComponent(itemSpec.itemCode)}&currency=${checkoutCurrency}&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: stripeCancelUrl,
          customer_email: rawCustomerEmail,
          client_reference_id: idempotencyKey,
          'tax_id_collection[enabled]': 'true',
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': checkoutCurrency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': String(itemSpec.amountCents),
          'line_items[0][price_data][product_data][name]': stripeProductName,
          ...(isStripeSubscriptionMode
            ? {
                'line_items[0][price_data][recurring][interval]':
                  itemSpec.itemCode === 'pro_annual' ? 'year' : 'month',
              }
            : {}),
          'metadata[item_code]': itemSpec.itemCode,
          'metadata[currency]': checkoutCurrency,
          'metadata[payment_mode]': paymentMode,
          'metadata[environment]': envTag,
          'metadata[idempotency_key]': idempotencyKey,
          'metadata[organization_id]': resolvedOrderOrgId,
          ...(communityRecipientHandle !== null
            ? { 'metadata[recipient_handle]': communityRecipientHandle }
            : {}),
          ...(communitySupportNote !== null
            ? { 'metadata[support_note]': communitySupportNote }
            : {}),
          ...(validatedTaxDoc !== null ? { 'metadata[tax_document]': validatedTaxDoc } : {}),
          ...(sanitizedUtm?.['utmSource']
            ? { 'metadata[utm_source]': sanitizedUtm['utmSource'] }
            : {}),
          ...(sanitizedUtm?.['utmMedium']
            ? { 'metadata[utm_medium]': sanitizedUtm['utmMedium'] }
            : {}),
          ...(sanitizedUtm?.['utmCampaign']
            ? { 'metadata[utm_campaign]': sanitizedUtm['utmCampaign'] }
            : {}),
          ...(sanitizedUtm?.['gclid']
            ? { 'metadata[gclid]': sanitizedUtm['gclid'] }
            : {}),
          ...(sanitizedUtm?.['oppref']
            ? { 'metadata[oppref]': sanitizedUtm['oppref'] }
            : {}),
          ...(isStripeSubscriptionMode
            ? { 'subscription_data[metadata][idempotency_key]': idempotencyKey }
            : { 'payment_intent_data[metadata][idempotency_key]': idempotencyKey }),
        });

        let stripeRes: Response;
        try {
          stripeRes = await fetch(`${stripeApiBase}/v1/checkout/sessions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeSecret}`,
              'Content-Type': 'application/x-www-form-urlencoded',
              'Idempotency-Key': idempotencyKey,
            },
            body: formBody.toString(),
            signal: AbortSignal.timeout(10_000),
          });
        } catch {
          return jsonResponse(
            {
              ok: false,
              error: 'billing_gateway_unreachable',
              messagePtBr: 'Não foi possível contatar a API da Stripe neste instante.',
            },
            502,
          );
        }

        if (!stripeRes.ok) {
          return jsonResponse(
            {
              ok: false,
              error: 'billing_gateway_rejected',
              gatewayStatus: stripeRes.status,
              messagePtBr: 'A Stripe recusou a criação da sessão de checkout.',
            },
            502,
          );
        }

        const stripeJson = (await stripeRes.json()) as {
          readonly id?: string;
          readonly url?: string;
          readonly livemode?: boolean;
        };
        const stripeSessionId =
          typeof stripeJson.id === 'string' && stripeJson.id.trim().length > 0
            ? stripeJson.id.trim()
            : null;
        if (stripeSessionId === null) {
          return jsonResponse(
            {
              ok: false,
              error: 'billing_gateway_invalid_response',
              messagePtBr: 'Resposta inválida da API Stripe.',
            },
            502,
          );
        }
        const checkoutUrl = typeof stripeJson.url === 'string' ? stripeJson.url : null;
        try {
          await saveServerBillingOrder(
            {
              checkoutSessionId: stripeSessionId,
              provider: 'stripe',
              paymentMode,
              environmentMode: isHomologRuntime ? 'homolog' : 'production',
              itemCode: itemSpec.itemCode,
              category: itemSpec.category,
              labelPtBr: itemSpec.labelPtBr,
              amountCents: itemSpec.amountCents,
              currency: checkoutCurrency,
              customerEmail: rawCustomerEmail,
              authenticatedBuyerEmail,
              guestCheckout: isGuestCheckout,
              paidAtIso: null,
              organizationId: resolvedOrderOrgId,
              idempotencyKey,
              checkoutUrl,
              status: 'pending',
              createdAtIso: nowIso,
              updatedAtIso: nowIso,
              lastWebhookEventId: null,
              taxDocument: validatedTaxDoc,
              taxDocumentType: validatedTaxDocType,
              utm: sanitizedUtm,
              ...(communityRecipientHandle !== null
                ? { recipientHandle: communityRecipientHandle }
                : {}),
              ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
            },
            db,
            memState,
            { throwOnDbError: true },
          );
        } catch (persistErr: unknown) {
          const errCode =
            typeof persistErr === 'object' &&
            persistErr !== null &&
            typeof (persistErr as { code?: unknown }).code === 'string'
              ? (persistErr as { code: string }).code
              : 'UNKNOWN';
          const errMsg =
            persistErr instanceof Error
              ? persistErr.message.replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED_DB_URL]').slice(0, 180)
              : 'non_error_throw';
          console.error(
            JSON.stringify({
              level: 'error',
              component: 'billing_order_persist',
              provider: 'stripe',
              envTag,
              code: errCode,
              msg: errMsg,
            }),
          );
          return jsonResponse(
            {
              ok: false,
              error: 'billing_order_persistence_failed',
              messagePtBr:
                'Não foi possível registrar seu pedido no banco antes do pagamento. Tente novamente em instantes.',
            },
            503,
          );
        }

        const modeLabel = isHomologRuntime ? 'stripe_homolog_session' : 'stripe_live_session';
        const stripeSummaryPtBr = isHomologRuntime
          ? `Sessão Stripe Homologação (modo teste) criada para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${stripeSessionId}.`
          : `Sessão oficial Stripe criada para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${stripeSessionId}.`;
        return jsonResponse(
          {
            ok: true,
            provider: 'stripe',
            paymentMode,
            livemode: Boolean(stripeJson.livemode),
            checkoutSessionId: stripeSessionId,
            ...(checkoutUrl !== null ? { checkoutUrl } : {}),
            idempotencyKey,
            itemCode: itemSpec.itemCode,
            category: itemSpec.category,
            labelPtBr: itemSpec.labelPtBr,
            amountCents: itemSpec.amountCents,
            formattedAmountBrl: itemSpec.formattedAmountBrl,
            ...(sealComplexityMeta !== null ? sealComplexityMeta : {}),
            ...(communityRecipientHandle !== null
              ? { recipientHandle: communityRecipientHandle }
              : {}),
            ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
            currency: checkoutCurrency,
            mode: modeLabel,
            summaryPtBr: stripeSummaryPtBr,
            messagePtBr: stripeSummaryPtBr,
            createdAtIso: nowIso,
          },
          200,
        );
      }

      // provider === 'mercado_pago'
      if (!hasConfiguredMpToken) {
        return jsonResponse(
          {
            ok: false,
            error: 'billing_gateway_not_configured',
            messagePtBr: `Token Mercado Pago (${envTag}) ainda não configurado pelo administrador.`,
          },
          503,
        );
      }
      if (isHomologRuntime && mpProdSecret.length > 0 && mpAccessToken === mpProdSecret) {
        return jsonResponse(
          {
            ok: false,
            error: 'homolog_forbids_live_mercadopago_token',
            messagePtBr:
              'Bloqueio de segurança: modo homologação proíbe uso do token de produção do Mercado Pago.',
          },
          400,
        );
      }

      const unitPriceBrl = Number((itemSpec.amountCents / 100).toFixed(2));
      const isLoopbackOrigin =
        /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(publicOrigin);
      const mpCallbackOrigin = isLoopbackOrigin ? 'https://ecbyts.com' : publicOrigin;
      const mpFailureUrl =
        itemSpec.category === 'community_support'
          ? `${mpCallbackOrigin}/app?view=account&checkout=cancelled&provider=mercado_pago&item=${encodeURIComponent(itemSpec.itemCode)}`
          : `${mpCallbackOrigin}/pricing?checkout=cancelled`;
      const mpPreferenceBody = {
        items: [
          {
            id: itemSpec.itemCode,
            title:
              itemSpec.category === 'community_support'
                ? itemSpec.labelPtBr
                : `Ecbyts · ${itemSpec.labelPtBr}`,
            description:
              itemSpec.category === 'community_support' && communitySupportNote !== null
                ? `${communitySupportNote} (${envTag})`
                : `${itemSpec.labelPtBr} (${envTag})`,
            category_id: 'services',
            quantity: 1,
            currency_id: 'BRL',
            unit_price: unitPriceBrl,
          },
        ],
        payer: {
          email: rawCustomerEmail.endsWith('.local') || rawCustomerEmail.endsWith('.demo')
            ? 'comprador.homolog@ecbyts.com'
            : rawCustomerEmail,
        },
        external_reference: idempotencyKey,
        statement_descriptor: 'ECBYTS',
        back_urls: {
          success: `${mpCallbackOrigin}/app?checkout=success&provider=mercado_pago&item=${encodeURIComponent(itemSpec.itemCode)}&tx=${encodeURIComponent(idempotencyKey)}`,
          pending: `${mpCallbackOrigin}/app?checkout=pending&provider=mercado_pago&item=${encodeURIComponent(itemSpec.itemCode)}`,
          failure: mpFailureUrl,
        },
        auto_return: 'approved',
        notification_url: `${mpCallbackOrigin}/api/webhooks/mercadopago`,
        metadata: {
          item_code: itemSpec.itemCode,
          payment_mode: paymentMode,
          environment: envTag,
          idempotency_key: idempotencyKey,
          organization_id: optionalSession?.organizationId ?? 'default',
          ...(communityRecipientHandle !== null
            ? { recipient_handle: communityRecipientHandle }
            : {}),
          ...(communitySupportNote !== null ? { support_note: communitySupportNote } : {}),
          ...(validatedTaxDoc !== null ? { tax_document: validatedTaxDoc } : {}),
          ...(sanitizedUtm?.['utmSource'] ? { utm_source: sanitizedUtm['utmSource'] } : {}),
          ...(sanitizedUtm?.['utmMedium'] ? { utm_medium: sanitizedUtm['utmMedium'] } : {}),
          ...(sanitizedUtm?.['utmCampaign'] ? { utm_campaign: sanitizedUtm['utmCampaign'] } : {}),
          ...(sanitizedUtm?.['gclid'] ? { gclid: sanitizedUtm['gclid'] } : {}),
          ...(sanitizedUtm?.['oppref'] ? { oppref: sanitizedUtm['oppref'] } : {}),
        },
      };

      let mpRes: Response;
      try {
        mpRes = await fetch(`${mpApiBase}/checkout/preferences`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${mpAccessToken}`,
            'Content-Type': 'application/json',
            'X-Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(mpPreferenceBody),
          signal: AbortSignal.timeout(10_000),
        });
      } catch {
        return jsonResponse(
          {
            ok: false,
            error: 'billing_gateway_unreachable',
            messagePtBr: 'Não foi possível contatar a API do Mercado Pago neste instante.',
          },
          502,
        );
      }

      if (!mpRes.ok) {
        return jsonResponse(
          {
            ok: false,
            error: 'billing_gateway_rejected',
            gatewayStatus: mpRes.status,
            messagePtBr: 'O Mercado Pago recusou a criação da preferência de checkout.',
          },
          502,
        );
      }

      const mpJson = (await mpRes.json()) as {
        readonly id?: string;
        readonly init_point?: string;
        readonly sandbox_init_point?: string;
      };
      const mpPrefId =
        typeof mpJson.id === 'string' && mpJson.id.trim().length > 0 ? mpJson.id.trim() : null;
      if (mpPrefId === null) {
        return jsonResponse(
          {
            ok: false,
            error: 'billing_gateway_invalid_response',
            messagePtBr: 'Resposta inválida da API do Mercado Pago.',
          },
          502,
        );
      }

      const sandboxUrl =
        typeof mpJson.sandbox_init_point === 'string' ? mpJson.sandbox_init_point : null;
      const prodInitUrl = typeof mpJson.init_point === 'string' ? mpJson.init_point : null;
      const checkoutUrl = isHomologRuntime
        ? (sandboxUrl ?? prodInitUrl)
        : (prodInitUrl ?? sandboxUrl);

      try {
        await saveServerBillingOrder(
          {
            checkoutSessionId: mpPrefId,
            provider: 'mercado_pago',
            paymentMode,
            environmentMode: isHomologRuntime ? 'homolog' : 'production',
            itemCode: itemSpec.itemCode,
            category: itemSpec.category,
            labelPtBr: itemSpec.labelPtBr,
            amountCents: itemSpec.amountCents,
            currency: 'BRL',
            customerEmail: rawCustomerEmail,
            authenticatedBuyerEmail,
            guestCheckout: isGuestCheckout,
            paidAtIso: null,
            organizationId: resolvedOrderOrgId,
            idempotencyKey,
            checkoutUrl,
            status: 'pending',
            createdAtIso: nowIso,
            updatedAtIso: nowIso,
            lastWebhookEventId: null,
            taxDocument: validatedTaxDoc,
            taxDocumentType: validatedTaxDocType,
            utm: sanitizedUtm,
            ...(communityRecipientHandle !== null
              ? { recipientHandle: communityRecipientHandle }
              : {}),
            ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
          },
          db,
          memState,
          { throwOnDbError: true },
        );
      } catch (persistErr: unknown) {
        const errCode =
          typeof persistErr === 'object' &&
          persistErr !== null &&
          typeof (persistErr as { code?: unknown }).code === 'string'
            ? (persistErr as { code: string }).code
            : 'UNKNOWN';
        const errMsg =
          persistErr instanceof Error
            ? persistErr.message.replace(/postgres(?:ql)?:\/\/\S+/gi, '[REDACTED_DB_URL]').slice(0, 180)
            : 'non_error_throw';
        console.error(
          JSON.stringify({
            level: 'error',
            component: 'billing_order_persist',
            provider: 'mercado_pago',
            envTag,
            code: errCode,
            msg: errMsg,
          }),
        );
        return jsonResponse(
          {
            ok: false,
            error: 'billing_order_persistence_failed',
            messagePtBr:
              'Não foi possível registrar seu pedido no banco antes do pagamento. Tente novamente em instantes.',
          },
          503,
        );
      }

      const mpModeLabel = isHomologRuntime
        ? 'mercadopago_homolog_preference'
        : 'mercadopago_live_preference';
      const mpSummaryPtBr = isHomologRuntime
        ? `Preferência Mercado Pago Sandbox (PIX, Boleto e Cartão) criada para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${mpPrefId}.`
        : `Preferência oficial Mercado Pago criada para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${mpPrefId}.`;

      return jsonResponse(
        {
          ok: true,
          provider: 'mercado_pago',
          paymentMode,
          livemode: !isHomologRuntime,
          checkoutSessionId: mpPrefId,
          ...(checkoutUrl !== null ? { checkoutUrl } : {}),
          ...(sandboxUrl !== null ? { sandboxInitPoint: sandboxUrl } : {}),
          ...(prodInitUrl !== null ? { initPoint: prodInitUrl } : {}),
          idempotencyKey,
          itemCode: itemSpec.itemCode,
          category: itemSpec.category,
          labelPtBr: itemSpec.labelPtBr,
          amountCents: itemSpec.amountCents,
          formattedAmountBrl: itemSpec.formattedAmountBrl,
          ...(sealComplexityMeta !== null ? sealComplexityMeta : {}),
          ...(communityRecipientHandle !== null
            ? { recipientHandle: communityRecipientHandle }
            : {}),
          ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
          currency: 'BRL',
          mode: mpModeLabel,
          summaryPtBr: mpSummaryPtBr,
          messagePtBr: mpSummaryPtBr,
          createdAtIso: nowIso,
        },
        200,
      );
    }

    const checkoutSessionId = `chk_${randomBytes(12).toString('hex')}`;
    const mode = 'local_sandbox_receipt';
    const providerPtBr = provider === 'mercado_pago' ? 'Mercado Pago' : 'Stripe';
    const summaryPtBr = `Recibo de simulação local (${providerPtBr}) registrado para ${itemSpec.labelPtBr} (${itemSpec.formattedAmountBrl}) · protocolo ${checkoutSessionId}.`;
    await saveServerBillingOrder(
      {
        checkoutSessionId,
        provider,
        paymentMode,
        environmentMode: 'local_sandbox',
        itemCode: itemSpec.itemCode,
        category: itemSpec.category,
        labelPtBr: itemSpec.labelPtBr,
        amountCents: itemSpec.amountCents,
        currency: effectiveOrderCurrency,
        customerEmail: rawCustomerEmail,
        authenticatedBuyerEmail,
        guestCheckout: isGuestCheckout,
        paidAtIso: null,
        organizationId: resolvedOrderOrgId,
        idempotencyKey,
        checkoutUrl: null,
        status: 'pending',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
        lastWebhookEventId: null,
        taxDocument: validatedTaxDoc,
        taxDocumentType: validatedTaxDocType,
        utm: sanitizedUtm,
        ...(communityRecipientHandle !== null
          ? { recipientHandle: communityRecipientHandle }
          : {}),
        ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
      },
      db,
      memState,
    );

    return jsonResponse(
      {
        ok: true,
        provider,
        paymentMode,
        checkoutSessionId,
        idempotencyKey,
        itemCode: itemSpec.itemCode,
        category: itemSpec.category,
        labelPtBr: itemSpec.labelPtBr,
        amountCents: itemSpec.amountCents,
        formattedAmountBrl: itemSpec.formattedAmountBrl,
        ...(sealComplexityMeta !== null ? sealComplexityMeta : {}),
        ...(communityRecipientHandle !== null
          ? { recipientHandle: communityRecipientHandle }
          : {}),
        ...(communitySupportNote !== null ? { supportNote: communitySupportNote } : {}),
        currency: effectiveOrderCurrency,
        mode,
        summaryPtBr,
        messagePtBr: summaryPtBr,
        createdAtIso: nowIso,
      },
      200,
    );
  }

  if (method === 'POST' && pathname === '/api/webhooks/stripe') {
    const stripeWhSecret = (process.env['STRIPE_WEBHOOK_SECRET'] ?? '').trim();
    if (stripeWhSecret.length < 16 || stripeWhSecret.startsWith('<REQUIRED_')) {
      return jsonResponse({ ok: false, error: 'webhook_secret_not_configured' }, 503);
    }
    const sigHeader = (request.headers.get('stripe-signature') ?? '').trim();
    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_webhook_body' }, 400);
    }
    if (Buffer.byteLength(rawBody, 'utf8') > DEFAULT_MAX_JSON_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'payload_too_large' }, 413);
    }

    const nowEpochSec = Math.floor(Date.now() / 1000);
    const verified = await verifyStripeWebhookSignature(
      rawBody,
      sigHeader,
      stripeWhSecret,
      nowEpochSec,
    );
    if (!verified.ok) {
      return jsonResponse(
        { ok: false, error: verified.code, message: verified.message },
        verified.code === 'SIGNATURE_MISMATCH' || verified.code === 'TIMESTAMP_OUT_OF_TOLERANCE'
          ? 401
          : 400,
      );
    }

    let parsedEvent: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return jsonResponse({ ok: false, error: 'invalid_event_object' }, 400);
      }
      parsedEvent = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_json_body' }, 400);
    }

    const eventId = typeof parsedEvent['id'] === 'string' ? parsedEvent['id'].trim() : '';
    const eventType = typeof parsedEvent['type'] === 'string' ? parsedEvent['type'].trim() : '';
    if (eventId.length === 0 || eventType.length === 0) {
      return jsonResponse({ ok: false, error: 'missing_stripe_event_fields' }, 400);
    }

    const dedupeKey = `stripe:${eventId}`;
    let claimResult: Awaited<ReturnType<typeof acquireWebhookEventReservation>>;
    try {
      claimResult = await acquireWebhookEventReservation(dedupeKey, 'stripe', eventId, db, memState);
    } catch {
      return jsonResponse({ ok: false, error: 'webhook_persistence_failed' }, 503);
    }
    if (claimResult.kind === 'replay') {
      return jsonResponse(claimResult.payload, claimResult.status, {
        'X-Idempotency-Replay': 'true',
      });
    }
    if (claimResult.kind === 'in_progress') {
      return jsonResponse(
        { ok: false, error: 'webhook_event_in_progress', provider: 'stripe', eventId },
        409,
      );
    }

    let keepReservationSettled = false;
    try {
      const dataObj =
        typeof parsedEvent['data'] === 'object' &&
        parsedEvent['data'] !== null &&
        typeof (parsedEvent['data'] as Record<string, unknown>)['object'] === 'object' &&
        (parsedEvent['data'] as Record<string, unknown>)['object'] !== null
          ? ((parsedEvent['data'] as Record<string, unknown>)['object'] as Record<string, unknown>)
          : {};
      const readRec = (val: unknown): Record<string, unknown> | null =>
        typeof val === 'object' && val !== null && !Array.isArray(val)
          ? (val as Record<string, unknown>)
          : null;
      const readStripeId = (val: unknown): string => {
        if (typeof val === 'string') return val.trim();
        const obj = readRec(val);
        return typeof obj?.['id'] === 'string' ? obj['id'].trim() : '';
      };
      const metaObj = readRec(dataObj['metadata']) ?? {};
      const subDetailsObj = readRec(dataObj['subscription_details']);
      const subDetailsMeta = readRec(subDetailsObj?.['metadata']);
      const parentObj = readRec(dataObj['parent']);
      const parentSubDetailsObj = readRec(parentObj?.['subscription_details']);
      const parentSubDetailsMeta = readRec(parentSubDetailsObj?.['metadata']);
      const linesObj = readRec(dataObj['lines']);
      const linesDataArr = Array.isArray(linesObj?.['data']) ? linesObj['data'] : [];
      const firstLineObj = readRec(linesDataArr[0]);
      const firstLineMeta = readRec(firstLineObj?.['metadata']);

      const isSubscriptionObjectEvent =
        dataObj['object'] === 'subscription' || eventType.startsWith('customer.subscription.');
      const sessionId =
        (typeof dataObj['checkout_session_id'] === 'string' && dataObj['checkout_session_id'].trim()) ||
        (typeof metaObj['checkout_session_id'] === 'string' && metaObj['checkout_session_id'].trim()) ||
        (!isSubscriptionObjectEvent &&
        eventType !== 'invoice.paid' &&
        eventType !== 'invoice.payment_failed' &&
        dataObj['object'] !== 'invoice' &&
        typeof dataObj['id'] === 'string'
          ? dataObj['id'].trim()
          : '');
      const clientRef =
        (typeof dataObj['client_reference_id'] === 'string' && dataObj['client_reference_id'].trim()) ||
        (typeof metaObj['idempotency_key'] === 'string' && metaObj['idempotency_key'].trim()) ||
        (typeof subDetailsMeta?.['idempotency_key'] === 'string' &&
          subDetailsMeta['idempotency_key'].trim()) ||
        (typeof parentSubDetailsMeta?.['idempotency_key'] === 'string' &&
          parentSubDetailsMeta['idempotency_key'].trim()) ||
        (typeof firstLineMeta?.['idempotency_key'] === 'string' &&
          firstLineMeta['idempotency_key'].trim()) ||
        '';
      const resolvedStripeSubscriptionId =
        (isSubscriptionObjectEvent ? readStripeId(dataObj['id']) : '') ||
        readStripeId(dataObj['subscription']) ||
        readStripeId(parentSubDetailsObj?.['subscription']) ||
        readStripeId(firstLineObj?.['subscription']);
      const resolvedStripeCustomerId = readStripeId(dataObj['customer']);
      const stripeInvoiceId =
        eventType === 'invoice.paid' ||
        eventType === 'invoice.payment_failed' ||
        dataObj['object'] === 'invoice'
          ? readStripeId(dataObj['id']) || null
          : readStripeId(dataObj['invoice']) || null;
      const billingReason =
        typeof dataObj['billing_reason'] === 'string' && dataObj['billing_reason'].trim().length > 0
          ? dataObj['billing_reason'].trim().toLowerCase()
          : null;
      const unixSecToIso = (val: unknown): string | null => {
        if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return null;
        return new Date(Math.round(val) * 1000).toISOString();
      };
      const firstLinePeriod = readRec(firstLineObj?.['period']);
      const billingPeriodStartIso =
        unixSecToIso(dataObj['period_start']) ??
        unixSecToIso(firstLinePeriod?.['start']) ??
        null;
      const billingPeriodEndIso =
        unixSecToIso(dataObj['period_end']) ??
        unixSecToIso(firstLinePeriod?.['end']) ??
        null;
      const invoiceCustomerDetails = readRec(dataObj['customer_details']);
      const invoiceCustomerEmail =
        (typeof dataObj['customer_email'] === 'string' && dataObj['customer_email'].trim()) ||
        (typeof invoiceCustomerDetails?.['email'] === 'string' &&
          invoiceCustomerDetails['email'].trim()) ||
        '';

      const isPaidCandidateEvent =
        eventType === 'checkout.session.completed' ||
        eventType === 'checkout.session.async_payment_succeeded' ||
        eventType === 'invoice.paid';
      const sessionPaymentStatus =
        (eventType === 'checkout.session.completed' ||
          eventType === 'checkout.session.async_payment_succeeded') &&
        typeof dataObj['payment_status'] === 'string'
          ? dataObj['payment_status'].trim().toLowerCase()
          : '';
      const isConfirmedPaidEvent =
        isPaidCandidateEvent &&
        (sessionPaymentStatus.length === 0 || sessionPaymentStatus === 'paid');

      const rawCurrency =
        typeof dataObj['currency'] === 'string' ? dataObj['currency'].trim().toLowerCase() : '';
      const rawStripeAmount =
        typeof dataObj['amount_total'] === 'number' && Number.isFinite(dataObj['amount_total'])
          ? Math.round(dataObj['amount_total'])
          : typeof dataObj['amount_paid'] === 'number' && Number.isFinite(dataObj['amount_paid'])
            ? Math.round(dataObj['amount_paid'])
            : null;
      const allowedStripeCurrencies = new Set(['brl', 'usd', 'eur']);
      if (isConfirmedPaidEvent) {
        if (rawCurrency.length === 0 || rawStripeAmount === null) {
          return jsonResponse({ ok: false, error: 'webhook_missing_financial_fields' }, 400);
        }
        if (!allowedStripeCurrencies.has(rawCurrency)) {
          return jsonResponse({ ok: false, error: 'webhook_currency_mismatch' }, 400);
        }
      } else if (
        isPaidCandidateEvent &&
        rawCurrency.length > 0 &&
        !allowedStripeCurrencies.has(rawCurrency)
      ) {
        return jsonResponse({ ok: false, error: 'webhook_currency_mismatch' }, 400);
      }

      let stripeBackfilledTax: {
        readonly taxDocument: string;
        readonly taxDocumentType: 'CPF' | 'CNPJ';
      } | null = null;
      const taxIds = Array.isArray(invoiceCustomerDetails?.['tax_ids'])
        ? (invoiceCustomerDetails['tax_ids'] as readonly unknown[])
        : [];
      for (const taxEntry of taxIds) {
        if (typeof taxEntry === 'object' && taxEntry !== null) {
          const candidate = parseValidatedBrazilTaxDoc(
            (taxEntry as Record<string, unknown>)['value'],
          );
          if (candidate !== null) {
            stripeBackfilledTax = candidate;
            break;
          }
        }
      }
      if (stripeBackfilledTax === null) {
        stripeBackfilledTax = parseValidatedBrazilTaxDoc(metaObj['tax_document']);
      }

      let currentOrder = await resolveBillingOrderCrossInstance(db, sessionId, clientRef, memState);
      if (currentOrder === null && resolvedStripeSubscriptionId.length > 0) {
        currentOrder = await resolveBillingOrderBySubscriptionId(
          db,
          resolvedStripeSubscriptionId,
          invoiceCustomerEmail,
          memState,
        );
      }
      const matchedOrderId = currentOrder !== null ? currentOrder.checkoutSessionId : null;

      const isReconcilableOrderWebhook =
        isPaidCandidateEvent ||
        eventType === 'charge.refunded' ||
        eventType === 'charge.dispute.created' ||
        eventType === 'payment_intent.payment_failed' ||
        eventType === 'invoice.payment_failed' ||
        eventType === 'checkout.session.async_payment_failed' ||
        eventType === 'checkout.session.expired';
      if (matchedOrderId === null && isReconcilableOrderWebhook) {
        console.warn(
          JSON.stringify({
            level: 'warn',
            component: 'stripe_webhook',
            event: 'unmatched_critical_payment_order',
            eventId,
            eventType,
            hasSessionId: sessionId.length > 0,
            hasClientRef: clientRef.length > 0,
            hasSubscriptionId: resolvedStripeSubscriptionId.length > 0,
          }),
        );
        const pendingCandidateStatus: ServerBillingOrderState['status'] = isConfirmedPaidEvent
          ? 'paid'
          : eventType === 'charge.refunded'
            ? 'refunded'
            : eventType === 'charge.dispute.created'
              ? 'chargeback_hold'
              : eventType === 'payment_intent.payment_failed' ||
                  eventType === 'invoice.payment_failed' ||
                  eventType === 'checkout.session.async_payment_failed' ||
                  eventType === 'checkout.session.expired'
                ? 'failed'
                : 'pending';
        await savePendingWebhookReconciliation(
          {
            dedupeKey,
            provider: 'stripe',
            eventId,
            eventTypeOrAction: eventType,
            sessionIdOrPreferenceId: sessionId,
            clientRefOrExternalRef: clientRef,
            stripeSubscriptionId: resolvedStripeSubscriptionId,
            stripeCustomerId: resolvedStripeCustomerId,
            stripeInvoiceId: stripeInvoiceId ?? '',
            billingReason: billingReason ?? '',
            customerEmail: invoiceCustomerEmail,
            candidateStatus: pendingCandidateStatus,
            allowSubscriptionRevokeFromPaid: eventType === 'invoice.payment_failed',
            amountCents: rawStripeAmount,
            currencyUpper: rawCurrency.toUpperCase(),
            liveMode: typeof parsedEvent['livemode'] === 'boolean' ? parsedEvent['livemode'] : null,
            backfilledTax: stripeBackfilledTax,
            reconciliationStatus: 'unmatched_order_pending',
            receivedAtIso: new Date().toISOString(),
          },
          db,
          memState,
        );
        keepReservationSettled = true;
        return jsonResponse(
          {
            ok: false,
            error: 'billing_order_not_matched',
            status: 'pending_reconciliation',
            reconciliationStatus: 'unmatched_order_pending',
            provider: 'stripe',
            eventId,
            eventType,
            matchedOrderId: null,
            reconciledOrderStatus: null,
            verifiedSkewSec: verified.skewSec,
          },
          409,
        );
      }

      let reconciledOrderStatus: ServerBillingOrderState['status'] | null = null;
      let reconciledSubscriptionStatus: ServerBillingOrderState['subscriptionStatus'] | null = null;
      if (currentOrder !== null) {
        if (
          typeof parsedEvent['livemode'] === 'boolean' &&
          currentOrder.environmentMode !== 'local_sandbox' &&
          parsedEvent['livemode'] !== (currentOrder.environmentMode === 'production')
        ) {
          return jsonResponse({ ok: false, error: 'webhook_livemode_mismatch' }, 400);
        }

        const priorPaidInvoiceIds = Array.isArray(currentOrder.paidInvoiceIds)
          ? currentOrder.paidInvoiceIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0,
            )
          : [];
        const hasPriorPaidSettlement =
          currentOrder.status === 'paid' ||
          Boolean(currentOrder.paidAtIso) ||
          priorPaidInvoiceIds.length > 0;
        const isRenewalInvoiceCandidate =
          eventType === 'invoice.paid' &&
          hasPriorPaidSettlement &&
          billingReason !== 'subscription_create';

        if (isPaidCandidateEvent) {
          const expectedOrderCurrency = currentOrder.currency.trim().toLowerCase();
          if (rawCurrency.length > 0 && rawCurrency !== expectedOrderCurrency) {
            return jsonResponse({ ok: false, error: 'webhook_currency_mismatch' }, 400);
          }
          if (rawStripeAmount !== null && Number.isFinite(rawStripeAmount)) {
            if (isRenewalInvoiceCandidate) {
              if (Math.round(rawStripeAmount) <= 0) {
                return jsonResponse({ ok: false, error: 'webhook_amount_mismatch' }, 400);
              }
            } else if (Math.round(rawStripeAmount) !== currentOrder.amountCents) {
              return jsonResponse({ ok: false, error: 'webhook_amount_mismatch' }, 400);
            }
          }
        }

        const invoiceAmountCents =
          eventType === 'invoice.paid' &&
          typeof dataObj['amount_paid'] === 'number' &&
          Number.isFinite(dataObj['amount_paid']) &&
          dataObj['amount_paid'] > 0
            ? Math.round(dataObj['amount_paid'])
            : currentOrder.amountCents;

        const rawAmountRefunded =
          typeof dataObj['amount_refunded'] === 'number' && Number.isFinite(dataObj['amount_refunded'])
            ? Math.round(dataObj['amount_refunded'])
            : null;
        const rawChargeAmount =
          typeof dataObj['amount'] === 'number' && Number.isFinite(dataObj['amount'])
            ? Math.round(dataObj['amount'])
            : null;
        const isPartialRefund =
          eventType === 'charge.refunded' &&
          rawAmountRefunded !== null &&
          rawChargeAmount !== null &&
          rawChargeAmount > 0 &&
          rawAmountRefunded > 0 &&
          rawAmountRefunded < rawChargeAmount;
        const isFullRefund = eventType === 'charge.refunded' && !isPartialRefund;
        const isSubscriptionEndedNoRefund = eventType === 'customer.subscription.deleted';

        // Finding #7: customer.subscription.deleted ends recurring entitlement WITHOUT falsifying a refund!
        const candidateStatus: ServerBillingOrderState['status'] = isConfirmedPaidEvent
          ? 'paid'
          : isFullRefund
            ? 'refunded'
            : eventType === 'charge.dispute.created'
              ? 'chargeback_hold'
              : eventType === 'payment_intent.payment_failed' ||
                  eventType === 'invoice.payment_failed' ||
                  eventType === 'checkout.session.async_payment_failed' ||
                  eventType === 'checkout.session.expired'
                ? 'failed'
                : isSubscriptionEndedNoRefund
                  ? currentOrder.status === 'pending'
                    ? 'failed'
                    : currentOrder.status
                  : currentOrder.status;

        const nextStatus = resolveMonotonicBillingStatus(currentOrder.status, candidateStatus, {
          allowSubscriptionRevokeFromPaid:
            eventType === 'invoice.payment_failed' && currentOrder.category === 'plan',
        });
        reconciledOrderStatus = nextStatus;
        const eventNowIso = new Date().toISOString();

        const isInitialPaidTransition = !hasPriorPaidSettlement && nextStatus === 'paid';
        const isSubsequentInvoicePaid =
          eventType === 'invoice.paid' && nextStatus === 'paid' && hasPriorPaidSettlement;
        const isCompanionInitialInvoice =
          isSubsequentInvoicePaid &&
          billingReason === 'subscription_create' &&
          (!stripeInvoiceId ||
            !currentOrder.lastPaidInvoiceId ||
            currentOrder.lastPaidInvoiceId === stripeInvoiceId ||
            priorPaidInvoiceIds.includes(stripeInvoiceId));
        const isAlreadyRecordedRenewalInvoice =
          stripeInvoiceId !== null &&
          (priorPaidInvoiceIds.includes(stripeInvoiceId) ||
            currentOrder.lastPaidInvoiceId === stripeInvoiceId);
        const isGenuineRenewal =
          isSubsequentInvoicePaid &&
          !isCompanionInitialInvoice &&
          !isAlreadyRecordedRenewalInvoice &&
          (billingReason === 'subscription_cycle' ||
            billingReason === 'subscription_update' ||
            billingReason === 'manual' ||
            (billingReason !== 'subscription_create' && stripeInvoiceId !== null));

        const nextPaidAtIso =
          nextStatus === 'paid'
            ? isGenuineRenewal
              ? eventNowIso
              : (currentOrder.paidAtIso ?? eventNowIso)
            : (currentOrder.paidAtIso ?? null);

        const nextStripeSubId =
          resolvedStripeSubscriptionId.length > 0
            ? resolvedStripeSubscriptionId
            : (currentOrder.stripeSubscriptionId ?? null);
        const nextStripeCustId =
          resolvedStripeCustomerId.length > 0
            ? resolvedStripeCustomerId
            : (currentOrder.stripeCustomerId ?? null);
        const nextSubscriptionStatus: ServerBillingOrderState['subscriptionStatus'] | undefined =
          isSubscriptionEndedNoRefund
            ? 'canceled'
            : eventType === 'invoice.payment_failed'
              ? 'past_due'
              : isConfirmedPaidEvent &&
                  (currentOrder.category === 'plan' ||
                    currentOrder.paymentMode === 'subscription' ||
                    nextStripeSubId !== null)
                ? 'active'
                : currentOrder.subscriptionStatus;
        const nextSubscriptionCanceledAtIso = isSubscriptionEndedNoRefund
          ? (currentOrder.subscriptionCanceledAtIso ?? eventNowIso)
          : (currentOrder.subscriptionCanceledAtIso ?? null);
        reconciledSubscriptionStatus = nextSubscriptionStatus ?? null;

        const nextPaidInvoiceIdsSet = new Set<string>(priorPaidInvoiceIds);
        let nextLastPaidInvoiceId = currentOrder.lastPaidInvoiceId ?? null;
        if (isInitialPaidTransition && stripeInvoiceId !== null) {
          nextPaidInvoiceIdsSet.add(stripeInvoiceId);
          nextLastPaidInvoiceId = stripeInvoiceId;
        } else if (isCompanionInitialInvoice && stripeInvoiceId !== null) {
          nextPaidInvoiceIdsSet.add(stripeInvoiceId);
          if (!nextLastPaidInvoiceId) {
            nextLastPaidInvoiceId = stripeInvoiceId;
          }
        } else if (isGenuineRenewal) {
          const renewalToken = stripeInvoiceId ?? eventId;
          nextPaidInvoiceIdsSet.add(renewalToken);
          nextLastPaidInvoiceId = renewalToken;
        }
        const nextPaidInvoiceIds = [...nextPaidInvoiceIdsSet];
        const nextPartialRefundCents = isPartialRefund
          ? Math.max(currentOrder.partialRefundCents ?? 0, rawAmountRefunded ?? 0)
          : currentOrder.partialRefundCents;

        const updatedStripeOrder: ServerBillingOrderState = {
          ...currentOrder,
          status: nextStatus,
          paidAtIso: nextPaidAtIso,
          updatedAtIso: eventNowIso,
          lastWebhookEventId: eventId,
          ...(nextStripeSubId !== null ? { stripeSubscriptionId: nextStripeSubId } : {}),
          ...(nextStripeCustId !== null ? { stripeCustomerId: nextStripeCustId } : {}),
          ...(nextSubscriptionStatus !== undefined ? { subscriptionStatus: nextSubscriptionStatus } : {}),
          ...(nextSubscriptionCanceledAtIso !== null
            ? { subscriptionCanceledAtIso: nextSubscriptionCanceledAtIso }
            : {}),
          ...(nextLastPaidInvoiceId !== null ? { lastPaidInvoiceId: nextLastPaidInvoiceId } : {}),
          ...(nextPaidInvoiceIds.length > 0 ? { paidInvoiceIds: nextPaidInvoiceIds } : {}),
          ...(nextPartialRefundCents !== undefined ? { partialRefundCents: nextPartialRefundCents } : {}),
          ...(!currentOrder.taxDocument && stripeBackfilledTax !== null
            ? {
                taxDocument: stripeBackfilledTax.taxDocument,
                taxDocumentType: stripeBackfilledTax.taxDocumentType,
              }
            : {}),
        };
        try {
          if (isGenuineRenewal) {
            const renewalFiscalKey = `${currentOrder.checkoutSessionId}::inv:${stripeInvoiceId || eventId}`;
            await runBillingOrderPaidTransitionSideEffects(updatedStripeOrder, db, {
              fiscalUnitKey: renewalFiscalKey,
              invoiceOrPaymentKey: stripeInvoiceId || eventId,
              stripeInvoiceId,
              billingReason,
              billingPeriodStartIso,
              billingPeriodEndIso,
              invoiceAmountCents,
              isRenewal: true,
              isSubscriptionRenewal: true,
              stripeEventId: eventId,
              memState,
            });
            await saveServerBillingOrder(updatedStripeOrder, db, memState, {
              throwOnDbError: true,
              skipPendingReconciliation: true,
            });
          } else {
            await saveServerBillingOrder(updatedStripeOrder, db, memState, {
              throwOnDbError: true,
              skipPendingReconciliation: true,
            });
            if (isInitialPaidTransition) {
              await runBillingOrderPaidTransitionSideEffects(updatedStripeOrder, db, {
                fiscalUnitKey: updatedStripeOrder.checkoutSessionId,
                invoiceOrPaymentKey: 'initial',
                stripeInvoiceId,
                billingReason,
                billingPeriodStartIso,
                billingPeriodEndIso,
                invoiceAmountCents,
                isRenewal: false,
                isSubscriptionRenewal: false,
                stripeEventId: eventId,
                memState,
              });
            } else if (
              !isSubscriptionEndedNoRefund &&
              (isFullRefund || eventType === 'charge.dispute.created') &&
              (nextStatus === 'refunded' || nextStatus === 'chargeback_hold') &&
              typeof db?.cancelServerlessNfseDraftsByCheckoutSession === 'function'
            ) {
              if (stripeInvoiceId !== null) {
                const cancelledByInv = await db.cancelServerlessNfseDraftsByCheckoutSession(
                  currentOrder.checkoutSessionId,
                  `stripe:${eventType}`,
                  stripeInvoiceId,
                );
                if (cancelledByInv === 0) {
                  await db.cancelServerlessNfseDraftsByCheckoutSession(
                    currentOrder.checkoutSessionId,
                    `stripe:${eventType}`,
                  );
                }
              } else {
                await db.cancelServerlessNfseDraftsByCheckoutSession(
                  currentOrder.checkoutSessionId,
                  `stripe:${eventType}`,
                );
              }
            }
          }
        } catch {
          return jsonResponse({ ok: false, error: 'webhook_persistence_failed' }, 500);
        }
      }

      const responsePayload: Record<string, unknown> = {
        ok: true,
        provider: 'stripe',
        eventId,
        eventType,
        matchedOrderId,
        reconciledOrderStatus,
        ...(reconciledSubscriptionStatus !== null
          ? { subscriptionStatus: reconciledSubscriptionStatus }
          : {}),
        verifiedSkewSec: verified.skewSec,
      };
      if (memState.webhookProcessedEvents.size >= MAX_BILLING_LEDGER_ENTRIES) {
        const oldest = memState.webhookProcessedEvents.keys().next().value;
        if (oldest !== undefined) memState.webhookProcessedEvents.delete(oldest);
      }
      memState.webhookProcessedEvents.set(dedupeKey, { status: 200, payload: responsePayload });
      memState.webhookInFlightClaims.delete(dedupeKey);
      if (typeof db.saveServerlessWebhookReplay === 'function') {
        await db.saveServerlessWebhookReplay(dedupeKey, 'stripe', eventId, 200, responsePayload);
      }
      keepReservationSettled = true;
      return jsonResponse(responsePayload, 200);
    } finally {
      if (!keepReservationSettled) {
        await releaseWebhookEventReservation(dedupeKey, db, memState);
      } else {
        memState.webhookInFlightClaims.delete(dedupeKey);
      }
    }
  }

  if (method === 'POST' && pathname === '/api/webhooks/mercadopago') {
    const mpWhSecret = (
      process.env['MP_WEBHOOK_SECRET'] ??
      process.env['MERCADO_PAGO_WEBHOOK_SECRET'] ??
      process.env['MERCADOPAGO_WEBHOOK_SECRET'] ??
      ''
    ).trim();
    if (mpWhSecret.length < 16 || mpWhSecret.startsWith('<REQUIRED_')) {
      return jsonResponse({ ok: false, error: 'webhook_secret_not_configured' }, 503);
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_webhook_body' }, 400);
    }
    if (Buffer.byteLength(rawBody, 'utf8') > DEFAULT_MAX_JSON_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'payload_too_large' }, 413);
    }

    let parsedBody: Record<string, unknown>;
    try {
      const parsed = JSON.parse(rawBody) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return jsonResponse({ ok: false, error: 'invalid_event_object' }, 400);
      }
      parsedBody = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_json_body' }, 400);
    }

    const queryDataId = (url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '').trim();
    const bodyDataObj =
      typeof parsedBody['data'] === 'object' && parsedBody['data'] !== null
        ? (parsedBody['data'] as Record<string, unknown>)
        : {};
    const bodyDataId =
      typeof bodyDataObj['id'] === 'string' || typeof bodyDataObj['id'] === 'number'
        ? String(bodyDataObj['id']).trim()
        : '';
    const resolvedDataId = queryDataId || bodyDataId;
    const requestIdHeader = (request.headers.get('x-request-id') ?? '').trim();
    const xSigHeader = (request.headers.get('x-signature') ?? '').trim();

    const nowEpochSec = Math.floor(Date.now() / 1000);
    const verified = await verifyMercadoPagoWebhookSignature(
      {
        dataId: resolvedDataId,
        requestId: requestIdHeader,
        xSignatureHeader: xSigHeader,
      },
      mpWhSecret,
      nowEpochSec,
    );
    if (!verified.ok) {
      return jsonResponse(
        { ok: false, error: verified.code, message: verified.message },
        verified.code === 'SIGNATURE_MISMATCH' || verified.code === 'TIMESTAMP_OUT_OF_TOLERANCE'
          ? 401
          : 400,
      );
    }

    const eventId =
      typeof parsedBody['id'] === 'string' || typeof parsedBody['id'] === 'number'
        ? String(parsedBody['id']).trim()
        : `${resolvedDataId}:${requestIdHeader}`;
    const action = typeof parsedBody['action'] === 'string' ? parsedBody['action'].trim() : 'payment.updated';
    const dedupeKey = `mercado_pago:${eventId}`;
    let mpClaimResult: Awaited<ReturnType<typeof acquireWebhookEventReservation>>;
    try {
      mpClaimResult = await acquireWebhookEventReservation(
        dedupeKey,
        'mercado_pago',
        eventId,
        db,
        memState,
      );
    } catch {
      return jsonResponse({ ok: false, error: 'webhook_persistence_failed' }, 503);
    }
    if (mpClaimResult.kind === 'replay') {
      return jsonResponse(mpClaimResult.payload, mpClaimResult.status, {
        'X-Idempotency-Replay': 'true',
      });
    }
    if (mpClaimResult.kind === 'in_progress') {
      return jsonResponse(
        { ok: false, error: 'webhook_event_in_progress', provider: 'mercado_pago', eventId },
        409,
      );
    }

    let mpKeepReservationSettled = false;
    try {
      const isHomologMode =
        (process.env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase() === 'homolog';
      const mpLookupToken = isHomologMode
        ? process.env['MERCADO_PAGO_ACCESS_TOKEN_TEST']?.trim() ||
          process.env['MERCADOPAGO_ACCESS_TOKEN_TEST']?.trim() ||
          ''
        : process.env['MERCADO_PAGO_ACCESS_TOKEN_PROD']?.trim() ||
          process.env['MERCADOPAGO_ACCESS_TOKEN_PROD']?.trim() ||
          process.env['MERCADO_PAGO_ACCESS_TOKEN']?.trim() ||
          '';
      const hasConfiguredMpLookupToken =
        mpLookupToken.length >= 16 && !mpLookupToken.startsWith('<REQUIRED_');

      let externalRef = '';
      let preferenceId = '';
      let paymentStatusRaw = 'pending';
      let mpTransactionAmount: number | null = null;
      let mpCurrencyId = '';
      let mpLiveMode: boolean | null = null;
      let mpPayerTaxCandidateRaw: unknown = undefined;

      if (hasConfiguredMpLookupToken && resolvedDataId.length > 0) {
        const mpApiBase = (process.env['ECBYTS_MP_API_BASE_URL'] ?? 'https://api.mercadopago.com')
          .trim()
          .replace(/\/+$/, '');
        let lookupRes: Response;
        try {
          lookupRes = await fetch(
            `${mpApiBase}/v1/payments/${encodeURIComponent(resolvedDataId)}`,
            {
              method: 'GET',
              headers: {
                Authorization: `Bearer ${mpLookupToken}`,
                Accept: 'application/json',
              },
              signal: AbortSignal.timeout(8000),
            },
          );
        } catch {
          return jsonResponse(
            {
              ok: false,
              error: 'mp_payment_lookup_failed',
              message: 'Upstream Mercado Pago payment lookup timed out or failed.',
            },
            502,
          );
        }

        if (!lookupRes.ok) {
          return jsonResponse(
            {
              ok: false,
              error: 'mp_payment_lookup_failed',
              gatewayStatus: lookupRes.status,
            },
            502,
          );
        }

        let mpPaymentJson: Record<string, unknown>;
        try {
          const parsedMp = (await lookupRes.json()) as unknown;
          if (typeof parsedMp !== 'object' || parsedMp === null || Array.isArray(parsedMp)) {
            return jsonResponse({ ok: false, error: 'mp_payment_lookup_failed' }, 502);
          }
          mpPaymentJson = parsedMp as Record<string, unknown>;
        } catch {
          return jsonResponse({ ok: false, error: 'mp_payment_lookup_failed' }, 502);
        }

        const mpMetadata =
          typeof mpPaymentJson['metadata'] === 'object' && mpPaymentJson['metadata'] !== null
            ? (mpPaymentJson['metadata'] as Record<string, unknown>)
            : {};
        const mpOrderObj =
          typeof mpPaymentJson['order'] === 'object' && mpPaymentJson['order'] !== null
            ? (mpPaymentJson['order'] as Record<string, unknown>)
            : {};
        const mpPayerObj =
          typeof mpPaymentJson['payer'] === 'object' && mpPaymentJson['payer'] !== null
            ? (mpPaymentJson['payer'] as Record<string, unknown>)
            : {};
        const mpPayerIdentObj =
          typeof mpPayerObj['identification'] === 'object' && mpPayerObj['identification'] !== null
            ? (mpPayerObj['identification'] as Record<string, unknown>)
            : {};
        mpPayerTaxCandidateRaw =
          mpPayerIdentObj['number'] ?? mpMetadata['tax_document'] ?? undefined;

        paymentStatusRaw =
          typeof mpPaymentJson['status'] === 'string' && mpPaymentJson['status'].trim().length > 0
            ? mpPaymentJson['status'].trim().toLowerCase()
            : 'pending';
        if (
          typeof mpPaymentJson['transaction_amount'] === 'number' &&
          Number.isFinite(mpPaymentJson['transaction_amount'])
        ) {
          mpTransactionAmount = mpPaymentJson['transaction_amount'];
        }
        if (typeof mpPaymentJson['currency_id'] === 'string') {
          mpCurrencyId = mpPaymentJson['currency_id'].trim();
        }
        if (typeof mpPaymentJson['live_mode'] === 'boolean') {
          mpLiveMode = mpPaymentJson['live_mode'];
        }
        externalRef =
          (typeof mpPaymentJson['external_reference'] === 'string' &&
            mpPaymentJson['external_reference'].trim()) ||
          (typeof mpMetadata['idempotency_key'] === 'string' &&
            mpMetadata['idempotency_key'].trim()) ||
          '';
        preferenceId =
          (typeof mpPaymentJson['preference_id'] === 'string' &&
            mpPaymentJson['preference_id'].trim()) ||
          (typeof mpMetadata['checkout_session_id'] === 'string' &&
            mpMetadata['checkout_session_id'].trim()) ||
          (typeof mpMetadata['preference_id'] === 'string' &&
            mpMetadata['preference_id'].trim()) ||
          (typeof mpOrderObj['id'] === 'string' || typeof mpOrderObj['id'] === 'number'
            ? String(mpOrderObj['id']).trim()
            : '');
      } else if (isProductionRuntimeEnv(process.env)) {
        return jsonResponse(
          {
            ok: false,
            error: 'mp_access_token_not_configured',
            message: 'Authoritative Mercado Pago token required in production runtime.',
          },
          503,
        );
      } else {
        const parsedPayerObj =
          typeof parsedBody['payer'] === 'object' && parsedBody['payer'] !== null
            ? (parsedBody['payer'] as Record<string, unknown>)
            : {};
        const parsedPayerIdent =
          typeof parsedPayerObj['identification'] === 'object' &&
          parsedPayerObj['identification'] !== null
            ? (parsedPayerObj['identification'] as Record<string, unknown>)
            : {};
        mpPayerTaxCandidateRaw = parsedPayerIdent['number'];
        externalRef =
          typeof parsedBody['external_reference'] === 'string'
            ? parsedBody['external_reference'].trim()
            : '';
        preferenceId =
          typeof parsedBody['preference_id'] === 'string' ? parsedBody['preference_id'].trim() : '';
        paymentStatusRaw =
          typeof parsedBody['payment_status'] === 'string' &&
          parsedBody['payment_status'].trim().length > 0
            ? parsedBody['payment_status'].trim().toLowerCase()
            : 'pending';
        if (
          typeof parsedBody['transaction_amount'] === 'number' &&
          Number.isFinite(parsedBody['transaction_amount'])
        ) {
          mpTransactionAmount = parsedBody['transaction_amount'];
        }
        if (typeof parsedBody['currency_id'] === 'string') {
          mpCurrencyId = parsedBody['currency_id'].trim();
        }
        if (typeof parsedBody['live_mode'] === 'boolean') {
          mpLiveMode = parsedBody['live_mode'];
        }
      }

      if (paymentStatusRaw === 'approved') {
        if (mpCurrencyId.length === 0 || mpTransactionAmount === null) {
          return jsonResponse({ ok: false, error: 'webhook_missing_financial_fields' }, 400);
        }
        if (mpCurrencyId.toUpperCase() !== 'BRL') {
          return jsonResponse({ ok: false, error: 'webhook_currency_mismatch' }, 400);
        }
      }

      const mpBackfilledTaxCandidate = parseValidatedBrazilTaxDoc(mpPayerTaxCandidateRaw);
      const currentOrder = await resolveBillingOrderCrossInstance(
        db,
        preferenceId,
        externalRef,
        memState,
      );
      const matchedOrderId = currentOrder !== null ? currentOrder.checkoutSessionId : null;

      if (matchedOrderId === null) {
        const mpPendingStatus: ServerBillingOrderState['status'] =
          paymentStatusRaw === 'approved'
            ? 'paid'
            : paymentStatusRaw === 'refunded'
              ? 'refunded'
              : paymentStatusRaw === 'charged_back'
                ? 'chargeback_hold'
                : paymentStatusRaw === 'rejected' || paymentStatusRaw === 'cancelled'
                  ? 'failed'
                  : 'pending';
        await savePendingWebhookReconciliation(
          {
            dedupeKey,
            provider: 'mercado_pago',
            eventId,
            eventTypeOrAction: `${action}:${paymentStatusRaw}`,
            sessionIdOrPreferenceId: preferenceId,
            clientRefOrExternalRef: externalRef,
            stripeSubscriptionId: '',
            stripeCustomerId: '',
            stripeInvoiceId: '',
            billingReason: '',
            customerEmail: '',
            candidateStatus: mpPendingStatus,
            allowSubscriptionRevokeFromPaid: false,
            amountCents:
              mpTransactionAmount !== null ? Math.round(mpTransactionAmount * 100) : null,
            currencyUpper: mpCurrencyId.toUpperCase(),
            liveMode: mpLiveMode,
            backfilledTax: mpBackfilledTaxCandidate,
            reconciliationStatus: 'unmatched_order_pending',
            receivedAtIso: new Date().toISOString(),
          },
          db,
          memState,
        );
        mpKeepReservationSettled = true;
        return jsonResponse(
          {
            ok: false,
            error: 'billing_order_not_matched',
            status: 'pending_reconciliation',
            reconciliationStatus: 'unmatched_order_pending',
            provider: 'mercado_pago',
            eventId,
            dataId: resolvedDataId,
            action,
            matchedOrderId: null,
            reconciledOrderStatus: null,
            verifiedSkewSec: verified.skewSec,
          },
          409,
        );
      }

      let reconciledOrderStatus: ServerBillingOrderState['status'] | null = null;
      if (currentOrder !== null) {
        if (
          mpLiveMode !== null &&
          currentOrder.environmentMode !== 'local_sandbox' &&
          mpLiveMode !== (currentOrder.environmentMode === 'production')
        ) {
          return jsonResponse({ ok: false, error: 'webhook_livemode_mismatch' }, 400);
        }
        if (paymentStatusRaw === 'approved') {
          if (
            mpTransactionAmount !== null &&
            Math.round(mpTransactionAmount * 100) !== currentOrder.amountCents
          ) {
            return jsonResponse({ ok: false, error: 'webhook_amount_mismatch' }, 400);
          }
        }

        const candidateStatus: ServerBillingOrderState['status'] =
          paymentStatusRaw === 'approved'
            ? 'paid'
            : paymentStatusRaw === 'refunded'
              ? 'refunded'
              : paymentStatusRaw === 'charged_back'
                ? 'chargeback_hold'
                : paymentStatusRaw === 'rejected' || paymentStatusRaw === 'cancelled'
                  ? 'failed'
                  : currentOrder.status;
        const nextStatus = resolveMonotonicBillingStatus(currentOrder.status, candidateStatus);
        reconciledOrderStatus = nextStatus;
        const eventNowIso = new Date().toISOString();
        const nextPaidAtIso =
          nextStatus === 'paid' ? (currentOrder.paidAtIso ?? eventNowIso) : currentOrder.paidAtIso ?? null;
        const mpBackfilledTax = !currentOrder.taxDocument ? mpBackfilledTaxCandidate : null;
        const updatedMpOrder: ServerBillingOrderState = {
          ...currentOrder,
          status: nextStatus,
          paidAtIso: nextPaidAtIso,
          updatedAtIso: eventNowIso,
          lastWebhookEventId: eventId,
          ...(mpBackfilledTax !== null
            ? {
                taxDocument: mpBackfilledTax.taxDocument,
                taxDocumentType: mpBackfilledTax.taxDocumentType,
              }
            : {}),
        };
        try {
          await saveServerBillingOrder(updatedMpOrder, db, memState, {
            throwOnDbError: true,
            skipPendingReconciliation: true,
          });
          if (currentOrder.status !== 'paid' && nextStatus === 'paid') {
            await runBillingOrderPaidTransitionSideEffects(updatedMpOrder, db, {
              invoiceOrPaymentKey: 'initial',
              memState,
            });
          } else if (
            (nextStatus === 'refunded' || nextStatus === 'chargeback_hold') &&
            typeof db?.cancelServerlessNfseDraftsByCheckoutSession === 'function'
          ) {
            await db.cancelServerlessNfseDraftsByCheckoutSession(
              currentOrder.checkoutSessionId,
              `mercado_pago:${paymentStatusRaw}`,
            );
          }
        } catch {
          return jsonResponse({ ok: false, error: 'webhook_persistence_failed' }, 500);
        }
      }

      const responsePayload: Record<string, unknown> = {
        ok: true,
        provider: 'mercado_pago',
        eventId,
        dataId: resolvedDataId,
        action,
        matchedOrderId,
        reconciledOrderStatus,
        verifiedSkewSec: verified.skewSec,
      };
      if (memState.webhookProcessedEvents.size >= MAX_BILLING_LEDGER_ENTRIES) {
        const oldest = memState.webhookProcessedEvents.keys().next().value;
        if (oldest !== undefined) memState.webhookProcessedEvents.delete(oldest);
      }
      memState.webhookProcessedEvents.set(dedupeKey, { status: 200, payload: responsePayload });
      memState.webhookInFlightClaims.delete(dedupeKey);
      if (typeof db.saveServerlessWebhookReplay === 'function') {
        await db.saveServerlessWebhookReplay(dedupeKey, 'mercado_pago', eventId, 200, responsePayload);
      }
      mpKeepReservationSettled = true;
      return jsonResponse(responsePayload, 200);
    } finally {
      if (!mpKeepReservationSettled) {
        await releaseWebhookEventReservation(dedupeKey, db, memState);
      } else {
        memState.webhookInFlightClaims.delete(dedupeKey);
      }
    }
  }

  if (method === 'GET' && pathname === '/api/billing/entitlements') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const buyerEmail = normalizeEmail(session.sub);
    const nowMs = Date.now();
    const candidateOrders: readonly ServerBillingOrderState[] =
      typeof db?.listPaidServerlessOrdersForTenantAccount === 'function'
        ? await db.listPaidServerlessOrdersForTenantAccount(session.organizationId, buyerEmail)
        : [...memState.billingOrdersMap.values()];
    const unlockedSkus = new Set<string>();
    const communitySupportOrders: ServerBillingOrderState[] = [];
    for (const order of candidateOrders) {
      if (isBillingOrderEntitlementActiveForSession(order, buyerEmail, session.organizationId, nowMs)) {
        unlockedSkus.add(order.itemCode);
        if (order.category === 'community_support' || isCommunitySupportItemCode(order.itemCode)) {
          communitySupportOrders.push(order);
        }
      }
    }
    const hasActivePro = unlockedSkus.has('pro_monthly') || unlockedSkus.has('pro_annual');
    const communitySupportsTotalCents = communitySupportOrders.reduce(
      (sum, o) => sum + (Number.isFinite(o.amountCents) ? o.amountCents : 0),
      0,
    );
    const recentCommunitySupports = communitySupportOrders
      .slice()
      .sort((a, b) => {
        const ta = Date.parse(a.paidAtIso ?? a.updatedAtIso ?? a.createdAtIso) || 0;
        const tb = Date.parse(b.paidAtIso ?? b.updatedAtIso ?? b.createdAtIso) || 0;
        return tb - ta;
      })
      .slice(0, 10)
      .map((o) => ({
        itemCode: o.itemCode,
        amountCents: o.amountCents,
        recipientHandle: o.recipientHandle ?? 'comunidade-ecbyts',
        provider: o.provider,
        paidAtIso: o.paidAtIso ?? o.updatedAtIso ?? o.createdAtIso,
      }));
    return jsonResponse({
      ok: true,
      email: buyerEmail,
      organizationId: session.organizationId,
      hasActivePro,
      unlockedItemCodes: [...unlockedSkus],
      communitySupportsCount: communitySupportOrders.length,
      communitySupportsTotalCents,
      recentCommunitySupports,
    });
  }

  if (method === 'POST' && pathname === '/api/billing/customer-portal') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const isHomologMode =
      (process.env['ECBYTS_BILLING_MODE'] ?? '').trim().toLowerCase() === 'homolog';
    const stripeSecret = isHomologMode
      ? process.env['STRIPE_SECRET_KEY_TEST']?.trim() ||
        process.env['STRIPE_SECRET_KEY']?.trim() ||
        ''
      : process.env['STRIPE_SECRET_KEY_PROD']?.trim() ||
        process.env['STRIPE_SECRET_KEY']?.trim() ||
        '';
    if (stripeSecret.length < 24 || stripeSecret.startsWith('<REQUIRED_')) {
      return jsonResponse(
        {
          ok: false,
          error: 'billing_portal_not_configured',
          messagePtBr: 'Portal de assinatura Stripe ainda não configurado neste ambiente.',
        },
        503,
      );
    }
    const stripeApiBase = (process.env['ECBYTS_STRIPE_API_BASE_URL'] ?? 'https://api.stripe.com')
      .trim()
      .replace(/\/+$/, '');
    const buyerEmail = normalizeEmail(session.sub);

    let customerLookupRes: Response;
    try {
      customerLookupRes = await fetch(
        `${stripeApiBase}/v1/customers?email=${encodeURIComponent(buyerEmail)}&limit=1`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${stripeSecret}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        },
      );
    } catch {
      return jsonResponse(
        {
          ok: false,
          error: 'billing_portal_upstream_unreachable',
          messagePtBr: 'Não foi possível consultar o portal de assinaturas neste instante.',
        },
        502,
      );
    }
    if (!customerLookupRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: 'billing_portal_lookup_failed',
          gatewayStatus: customerLookupRes.status,
        },
        502,
      );
    }
    const customerJson = (await customerLookupRes.json().catch(() => ({}))) as {
      readonly data?: readonly { readonly id?: string }[];
    };
    const stripeCustomerId = customerJson.data?.[0]?.id?.trim() ?? '';
    if (stripeCustomerId.length === 0) {
      return jsonResponse(
        {
          ok: false,
          error: 'stripe_customer_not_found',
          messagePtBr: 'Nenhuma assinatura Stripe ativa foi encontrada para o e-mail desta conta.',
        },
        404,
      );
    }

    const portalReturnOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim() || 'https://ecbyts.com';
    const portalForm = new URLSearchParams({
      customer: stripeCustomerId,
      return_url: `${portalReturnOrigin.replace(/\/+$/, '')}/app?view=account`,
    });

    let portalRes: Response;
    try {
      portalRes = await fetch(`${stripeApiBase}/v1/billing_portal/sessions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: portalForm.toString(),
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return jsonResponse({ ok: false, error: 'billing_portal_upstream_unreachable' }, 502);
    }
    if (!portalRes.ok) {
      return jsonResponse(
        { ok: false, error: 'billing_portal_session_failed', gatewayStatus: portalRes.status },
        502,
      );
    }
    const portalJson = (await portalRes.json().catch(() => ({}))) as { readonly url?: string };
    const portalUrl = typeof portalJson.url === 'string' ? portalJson.url.trim() : '';
    if (portalUrl.length === 0) {
      return jsonResponse({ ok: false, error: 'billing_portal_invalid_response' }, 502);
    }
    return jsonResponse({ ok: true, portalUrl });
  }

  if (method === 'GET' && pathname === '/api/formal/lean4/status') {
    const status = await probeLean4RuntimeStatus();
    const wasmCfg = resolveLean4WasmRuntimeConfig(process.env);
    return jsonResponse(
      {
        ok: true,
        ...status,
        attestedKernelVersion: FORMAL_LEAN4_KERNEL_VERSION,
        wasmBinBase: wasmCfg.wasmBinBase,
        wasmAvailable: wasmCfg.wasmAvailable,
        wasmAssetVersion: wasmCfg.wasmAssetVersion,
        attestedModules: FORMAL_LEAN4_MODULE_ATTESTATIONS.map((m) => ({
          id: m.id,
          fileName: m.fileName,
          formalPath: m.formalPath,
          titlePtBr: m.titlePtBr,
          sourceSha256: m.sourceSha256,
          theoremCount: m.theoremCount,
          verdict: m.verdict,
          leanVersion: m.leanVersion,
        })),
      },
      200,
      { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' },
    );
  }

  if (method === 'POST' && pathname === '/api/formal/lean4/verify') {
    // Pure stateless verification endpoint (exempt from cookie CSRF double-submit),
    // protected by strict JSON Content-Type, same-origin Origin/Sec-Fetch-Site checks,
    // and dedicated 10 req/min per-IP rate limiting.
    const rawContentType = (request.headers.get('content-type') ?? '').trim().toLowerCase();
    const contentMime = (rawContentType.split(';', 1)[0] ?? '').trim();
    if (contentMime !== 'application/json') {
      return jsonResponse(
        {
          ok: false,
          error: 'unsupported_media_type',
          detail: 'Content-Type application/json é obrigatório em /api/formal/lean4/verify.',
        },
        415,
        { 'Cache-Control': 'no-store' },
      );
    }

    const secFetchSite = (request.headers.get('sec-fetch-site') ?? '').trim().toLowerCase();
    if (secFetchSite.length > 0 && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site' && secFetchSite !== 'none') {
      return jsonResponse(
        {
          ok: false,
          error: 'csrf_cross_site_blocked',
          detail: 'Requisição cross-site não permitida em /api/formal/lean4/verify.',
        },
        403,
        { 'Cache-Control': 'no-store' },
      );
    }

    const rawOriginHeader = (request.headers.get('origin') ?? '').trim();
    if (rawOriginHeader.length > 0) {
      const allowedOrigins = buildAllowedOriginsList(url.origin);
      const originAllowed = allowedOrigins.some((o) => o.toLowerCase() === rawOriginHeader.toLowerCase());
      if (!originAllowed) {
        return jsonResponse(
          {
            ok: false,
            error: 'csrf_origin_mismatch',
            detail: 'Cabeçalho Origin não autorizado em /api/formal/lean4/verify.',
          },
          403,
          { 'Cache-Control': 'no-store' },
        );
      }
    }

    const clientIpHint = extractTrustedClientIp(request);
    const verifyRate = checkLean4VerifyRateLimit(clientIpHint, Date.now());
    if (!verifyRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: verifyRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(verifyRate.retryAfterSec) },
      );
    }
    const bodyRes = await readBoundedJsonObject(request, 64 * 1024);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const source = typeof bodyRes.data['source'] === 'string' ? bodyRes.data['source'] : '';
    const result = await verifyLean4SourceWithRealKernel(source);
    return jsonResponse(result, 200, { 'Cache-Control': 'no-store' });
  }

  if (method === 'GET' && pathname === '/api/marketplace/free-libraries') {
    return jsonResponse(
      {
        ok: true,
        license: 'AGPL-3.0-only',
        libraries: FREE_VERIFICATION_LIBRARIES_CATALOG,
      },
      200,
      { 'Cache-Control': 'public, max-age=300' },
    );
  }

  if (method === 'GET' && pathname.startsWith('/api/marketplace/free-libraries/') && pathname.endsWith('/download')) {
    const clientIpHint = extractTrustedClientIp(request);
    const dlRate = checkFreeLibraryDownloadRateLimit(clientIpHint, Date.now());
    if (!dlRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: dlRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(dlRate.retryAfterSec) },
      );
    }
    const libId = pathname
      .slice('/api/marketplace/free-libraries/'.length, -'/download'.length)
      .trim()
      .toLowerCase();
    const rawFmt = url.searchParams.get('format');
    const fmt = rawFmt === null ? 'json' : rawFmt.trim().toLowerCase();
    if (!ALLOWED_FREE_LIBRARY_FORMATS.has(fmt)) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_format',
          allowedFormats: ['json', 'csv', 'lean'],
        },
        400,
        { 'Cache-Control': 'no-store' },
      );
    }
    const payload = buildFreeLibraryDownloadPayload(
      libId,
      fmt,
      CONAMA_CETESB_SUBSTANCES_CATALOG as unknown as readonly Record<string, unknown>[],
    );
    if (payload === null) {
      return jsonResponse({ ok: false, error: 'free_library_not_found' }, 404);
    }
    const sha = createHash('sha256').update(payload.body, 'utf8').digest('hex');
    return new Response(payload.body, {
      status: 200,
      headers: withSecurityHeaders({
        'Content-Type': payload.contentType,
        'Content-Disposition': `attachment; filename="${payload.fileName}"`,
        'Cache-Control': 'public, max-age=300',
        'X-Ecbyts-Sha256': sha,
      }),
    });
  }

  if (method === 'POST' && pathname === '/api/lean4/compile-ecbt') {
    const clientIpHint = extractTrustedClientIp(request);
    const compileRate = checkLean4CompileRateLimit(clientIpHint, Date.now());
    if (!compileRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: compileRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(compileRate.retryAfterSec) },
      );
    }
    const bodyRes = await readBoundedJsonObject(request, 256 * 1024);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const rawSnapshot = raw['snapshot'];
    const rawMandate = raw['mandate'];
    if (
      typeof rawSnapshot !== 'object' ||
      rawSnapshot === null ||
      Array.isArray(rawSnapshot) ||
      typeof rawMandate !== 'object' ||
      rawMandate === null ||
      Array.isArray(rawMandate)
    ) {
      return jsonResponse({ ok: false, error: 'invalid_lean4_compile_payload' }, 400);
    }
    try {
      const leanCallerSession = await requireUserSessionAsync(request, db, memState);
      const rawBaselineOverride =
        typeof raw['baselineOverrideValue'] === 'number' &&
        Number.isFinite(raw['baselineOverrideValue'])
          ? raw['baselineOverrideValue']
          : undefined;
      let isAuthorizedRtOrRlCaller = false;
      if (leanCallerSession !== null) {
        if (
          leanCallerSession.role === 'owner' ||
          leanCallerSession.role === 'admin' ||
          leanCallerSession.role === 'technical_lead'
        ) {
          isAuthorizedRtOrRlCaller = true;
        } else {
          const callerEmail = normalizeEmail(leanCallerSession.sub);
          const prof =
            typeof db?.getProfessionalProfile === 'function'
              ? await db
                  .getProfessionalProfile(callerEmail, leanCallerSession.organizationId)
                  .catch(() => null)
              : (memState.professionalProfiles.get(
                  `${leanCallerSession.organizationId}::${callerEmail}`,
                ) ?? null);
          if (prof !== null && (prof.roleId === 'RT' || prof.roleId === 'RL')) {
            isAuthorizedRtOrRlCaller = true;
          }
        }
      }
      const mandateObj = rawMandate as Record<string, unknown>;
      const matchedPreset =
        rawBaselineOverride !== undefined
          ? ECBT_LEAN4_OBJECTIVE_PRESETS.find(
              (preset) =>
                preset.defaultMandate.objectiveId === mandateObj['objectiveId'] &&
                preset.defaultMandate.targetParameter === mandateObj['targetParameter'] &&
                preset.defaultBaselineOverride === rawBaselineOverride,
            )
          : undefined;
      const isCanonicalPresetBaseline = matchedPreset !== undefined;
      const rawTargetParam =
        typeof mandateObj['targetParameter'] === 'string'
          ? mandateObj['targetParameter'].trim().toLowerCase()
          : '';
      const rawObservations = Array.isArray((rawSnapshot as Record<string, unknown>)['observations'])
        ? ((rawSnapshot as Record<string, unknown>)['observations'] as readonly unknown[])
        : [];
      const matchingTargetObsCount =
        rawTargetParam.length === 0
          ? 0
          : rawObservations.filter((obs) => {
              if (typeof obs !== 'object' || obs === null) return false;
              const sub = String(
                (obs as Record<string, unknown>)['substanceKey'] ?? '',
              )
                .trim()
                .toLowerCase();
              return (
                sub.length > 0 &&
                (rawTargetParam === 'all' ||
                  rawTargetParam === '*' ||
                  sub === rawTargetParam ||
                  sub.includes(rawTargetParam) ||
                  rawTargetParam.includes(sub))
              );
            }).length;
      const rawCandidate =
        typeof raw['proposedCandidate'] === 'object' &&
        raw['proposedCandidate'] !== null &&
        !Array.isArray(raw['proposedCandidate'])
          ? (raw['proposedCandidate'] as EcbtLean4CandidateProposal)
          : undefined;
      const isUnmodifiedBuiltInShowcaseDemo =
        matchedPreset !== undefined &&
        rawCandidate !== undefined &&
        rawCandidate.proposalId === matchedPreset.defaultCandidateProposal.proposalId &&
        rawCandidate.residualMetricValue === matchedPreset.defaultCandidateProposal.residualMetricValue &&
        rawCandidate.estimatedCostMinorUnits ===
          matchedPreset.defaultCandidateProposal.estimatedCostMinorUnits &&
        (rawSnapshot as Record<string, unknown>)['projectId'] ===
          DEFAULT_CONTAMINATED_SITES_PRESET.projectId &&
        (await canonicalSnapshotDigest(rawSnapshot as TwinProjectSnapshot).catch(() => '')) ===
          (await canonicalSnapshotDigest(DEFAULT_CONTAMINATED_SITES_PRESET).catch(() => 'none'));
      const baselineOverride =
        isAuthorizedRtOrRlCaller ||
        (isCanonicalPresetBaseline &&
          (matchingTargetObsCount === 0 || isUnmodifiedBuiltInShowcaseDemo))
          ? rawBaselineOverride
          : undefined;
      const namespaceName =
        typeof raw['namespaceName'] === 'string' ? raw['namespaceName'] : undefined;
      const bundle = await compileEcbtKeyToLean4Objective({
        snapshot: rawSnapshot as TwinProjectSnapshot,
        mandate: rawMandate as RlRtObjectiveMandateInput,
        ...(namespaceName !== undefined ? { namespaceName } : {}),
        ...(baselineOverride !== undefined ? { baselineOverrideValue: baselineOverride } : {}),
        ...(rawCandidate !== undefined ? { proposedCandidate: rawCandidate } : {}),
      });
      return jsonResponse({ ok: true, bundle }, 200);
    } catch {
      return jsonResponse(
        {
          ok: false,
          error: 'lean4_compile_rejected',
        },
        400,
      );
    }
  }

  if (method === 'POST' && pathname === '/api/prize/stripe-split-preview') {
    if (isProductionRuntimeEnv(process.env)) {
      return jsonResponse({ ok: false, error: 'demo_preview_disabled_in_production' }, 403);
    }
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const raw = await readJsonObject(request);
    const grossCents = typeof raw?.['grossPrizeCents'] === 'number' ? Math.round(raw['grossPrizeCents']) : 5_000_000;
    const preview = await buildStripeConnect80155Transfers({
      bountyId: typeof raw?.['bountyId'] === 'string' ? raw['bountyId'] : 'preview-bounty',
      workspaceId: session.organizationId,
      currency: 'BRL',
      grossAmountCents: grossCents,
      settlementReceiptSha256: '9f84b2c1d7e05a3641f2c8d9e7a03b5c6d1e8f2a4b9c7d3e5f0a1b2c3d4e5f60',
      modelers: [
        {
          recipientId: 'demo-modeler-a',
          displayName: 'Demo Data Modeler A [DEV/TEST]',
          connectAccountId: 'acct_demo_modeler_a',
          weight: 100,
          kyc: { chargesEnabled: true, payoutsEnabled: true },
        },
      ],
      keyOriginators: [
        {
          recipientId: 'demo-oss-key-originator',
          displayName: 'Demo Autor Chave Open-Source [DEV/TEST]',
          connectAccountId: 'acct_demo_oss_key',
          weight: 100,
          kyc: { chargesEnabled: true, payoutsEnabled: true },
        },
      ],
      environmentalNgos: [
        {
          recipientId: 'demo-ngo-open-watersheds',
          displayName: 'Demo Open Watersheds Collective [DEV/TEST]',
          connectAccountId: 'acct_demo_ngo',
          weight: 100,
          kyc: { chargesEnabled: true, payoutsEnabled: true },
        },
      ],
    });
    return jsonResponse({
      ok: preview.ok,
      humanJudgmentRequiredForEnvOrHumanImpact: true,
      mode: 'dry_run_preview_zero_live_transfer',
      preview,
    });
  }

  if (method === 'GET' && !pathname.startsWith('/api/') && !pathname.startsWith('/.well-known/')) {
    const basePublicPath = pathLocale !== undefined ? strippedPathname : pathname;
    const normalizedPublicPath = basePublicPath.toLowerCase().endsWith('.html')
      ? basePublicPath.slice(0, -'.html'.length) || '/'
      : basePublicPath;
    const sealHash =
      url.searchParams.get('hash')?.trim() ||
      url.searchParams.get('sha256')?.trim() ||
      url.searchParams.get('s')?.trim() ||
      undefined;
    const resolvedPublic = resolveCommercialOrLegalPage(normalizedPublicPath, {
      origin: url.origin,
      commercialWhatsAppAvailable: commercialWhatsAppNumber() !== null,
      ...(hasExplicitLangQuery || pathLocale !== undefined ? { locale: effectivePublicLocale } : {}),
      ...(sealHash !== undefined ? { sealHash } : {}),
    });
    if (resolvedPublic.matched || strippedPathname === '/404') {
      return htmlResponse(resolvedPublic.html, resolvedPublic.status, { request, url, db });
    }
  }

  if (method === 'GET' && pathname === '/.well-known/agent-card.json') {
    return jsonResponse(generateWellKnownAgentCardJson(url.origin), 200, {
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      Vary: 'Accept-Encoding',
    });
  }

  if (method === 'GET' && pathname === '/.well-known/ecbt-v2.schema.json') {
    return jsonResponse(buildEcbtV2JsonSchema(url.origin), 200, {
      'Cache-Control': 'public, max-age=300, s-maxage=300',
      Vary: 'Accept-Encoding',
    });
  }

  if (method === 'GET' && pathname === '/sitemap.xml') {
    const showcaseSitemapEntries = SHOWCASE_CASES_CATALOG.map((entry) => ({
      path: `/m/${entry.caseId.replace(/_/g, '-')}`,
      changefreq: 'monthly' as const,
      priority: 0.7,
    }));
    return new Response(
      generateSitemapXml(url.origin, {
        lastmodIso: '2026-12-02',
        includeFaq: true,
        excludePaths: [
          '/cursos/ia-corporativo',
          '/tours',
          '/comunidade',
          '/seguranca',
          '/suporte',
          '/docs/solvers',
          '/docs/custody',
          '/docs/mcp',
          '/orgaos-ambientais',
          '/cursos',
          '/privacidade',
          '/termos',
        ],
        additionalEntries: [
          { path: '/library', changefreq: 'weekly', priority: 0.9, includeHreflang: true },
          { path: '/prize', changefreq: 'weekly', priority: 0.8, includeHreflang: true },
          { path: '/courses', changefreq: 'weekly', priority: 0.8, includeHreflang: true },
          { path: '/courses/ia/aula-1', changefreq: 'monthly', priority: 0.8, includeHreflang: true },
          { path: '/references', changefreq: 'monthly', priority: 0.8, includeHreflang: true },
          { path: '/api-docs', changefreq: 'weekly', priority: 0.8, includeHreflang: true },
          { path: '/contato', changefreq: 'monthly', priority: 0.7, includeHreflang: true },
          { path: '/plano-pro', changefreq: 'weekly', priority: 0.8, includeHreflang: true },
          { path: '/privacy', changefreq: 'monthly', priority: 0.4, includeHreflang: true },
          { path: '/terms', changefreq: 'monthly', priority: 0.4, includeHreflang: true },
          { path: '/politica-de-reembolso', changefreq: 'monthly', priority: 0.4 },
          { path: '/contrato-de-compra', changefreq: 'monthly', priority: 0.4 },
          ...showcaseSitemapEntries,
        ],
        newsArticles: ALL_NEWS_ARTICLES_CATALOG,
      }),
      {
        status: 200,
        headers: withSecurityHeaders({
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300, s-maxage=300',
          Vary: 'Accept-Encoding',
        }),
      },
    );
  }

  if (method === 'GET' && pathname === '/api/health/agent-readiness') {
    const origin = url.origin.replace(/\/+$/, '');
    const publicDemoMcp = getOrCreateTenantMcpServer(PUBLIC_DEMO_MCP_ORG_ID);
    return jsonResponse({
      ok: true,
      schemaVersion: 'ecbyts.agent-readiness/1.0.0',
      protocolVersion: publicDemoMcp.protocolVersion,
      serverName: publicDemoMcp.serverInfo.name,
      endpoints: {
        llmsTxt: `${origin}/llms.txt`,
        agentCard: `${origin}/.well-known/agent-card.json`,
        ecbtV2Schema: `${origin}/.well-known/ecbt-v2.schema.json`,
        sitemapXml: `${origin}/sitemap.xml`,
        mcp: `${origin}/api/mcp`,
        mcpOAuthConnector: `${origin}/mcp`,
        oauthProtectedResource: `${origin}/.well-known/oauth-protected-resource`,
        oauthAuthorizationServer: `${origin}/.well-known/oauth-authorization-server`,
      },
      oauthProtectedResourceUrl: `${origin}/.well-known/oauth-protected-resource`,
      oauthAuthorizationServerUrl: `${origin}/.well-known/oauth-authorization-server`,
      mcpOAuthConnectorUrl: '/mcp',
      mcpToolCount: ECBYTS_MCP_TOOLS_CATALOG.length,
      leastPrivilegeEnforced: true,
      signedTokenAuthRequiredForElevatedScopes: true,
      idempotencyKeySupported: true,
      idempotencyCacheMaxEntries: MCP_IDEMPOTENCY_MAX_ENTRIES,
      defaultGrantedScopes: DEFAULT_MCP_CALLER_SCOPES,
      supportedScopes: MCP_PRIVILEGE_SCOPES,
      iso14021SelfDeclarationMode: 'first_party_only',
      humanJudgmentRequiredForEnvOrHumanImpact: true,
    });
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const ipLoginLockEval = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: 'register',
      nowMs,
    });
    if (!ipLoginLockEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: ipLoginLockEval.retryAfterSeconds,
        },
        429,
        { 'Retry-After': String(ipLoginLockEval.retryAfterSeconds) },
      );
    }
    const registerRate = checkRegisterRateLimit(clientIpHint, nowMs);
    if (!registerRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: registerRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(registerRate.retryAfterSec) },
      );
    }

    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const isProdEnv = isProductionRuntimeEnv(process.env);
    const rawRole = raw['role'] === undefined ? 'analyst' : raw['role'];

    if (isProdEnv) {
      const posture = evaluateProductionSecurityPosture({
        nodeEnv: 'production',
        authSecretLength: (process.env['ECBYTS_AUTH_SECRET'] ?? '').trim().length,
        selfIssuableRoles: typeof rawRole === 'string' ? [rawRole] : ['analyst'],
        supabaseUrlConfigured: Boolean(process.env['SUPABASE_URL']),
        turnstileConfigured: Boolean(process.env['TURNSTILE_SECRET_KEY']),
      });
      if (!posture.ok) {
        const isRoleViolationOnly =
          posture.blockingViolations.length === 1 &&
          posture.blockingViolations[0] === 'PRODUCTION_PRIVILEGED_ROLE_SELF_ISSUABLE';
        return jsonResponse(
          {
            ok: false,
            error: isRoleViolationOnly
              ? 'forbidden_privileged_role_self_issuance'
              : 'production_auth_hardening_violation',
            violations: posture.blockingViolations,
          },
          isRoleViolationOnly ? 403 : 503,
        );
      }
    }

    const normalizedEmail = normalizeEmail(typeof raw['email'] === 'string' ? raw['email'] : '');
    const password = typeof raw['password'] === 'string' ? raw['password'] : '';
    const isCheckoutExpress = raw['checkoutExpress'] === true;
    if (!isValidEmail(normalizedEmail)) {
      return jsonResponse({ ok: false, error: 'invalid_session_email' }, 400);
    }
    // NIST SP 800-63B SSOT validator shared identically by standard and express signup (zero duplicated rules).
    const strength = validatePasswordStrength(password, normalizedEmail);
    if (!strength.valid) {
      return jsonResponse(
        {
          ok: false,
          error: 'weak_password',
          violations: strength.violations,
          messagesPtBr: strength.messagesPtBr,
          ...(isCheckoutExpress ? { checkoutExpress: true } : {}),
        },
        400,
      );
    }

    // C-02: NEVER allow unauthenticated callers to self-enroll into an arbitrary organizationId.
    const rawOrg = raw['organizationId'];
    if (rawOrg !== undefined) {
      if (typeof rawOrg !== 'string') {
        return jsonResponse({ ok: false, error: 'invalid_organization_id' }, 400);
      }
      if (rawOrg.trim().length > 0) {
        return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_enrollment' }, 403);
      }
    }
    const organizationId = `org-${randomBytes(8).toString('hex')}`;

    if (isProdEnv) {
      if (!isProductionSelfIssuableRole(rawRole)) {
        return jsonResponse(
          { ok: false, error: 'forbidden_privileged_role_self_issuance' },
          403,
        );
      }
    } else if (!isSelfIssuableRole(rawRole)) {
      return jsonResponse({ ok: false, error: 'invalid_session_role' }, 400);
    }

    const existingAccount = await resolveRegisteredAccountAsync(normalizedEmail, db, memState);
    if (existingAccount !== null) {
      return jsonResponse({ ok: false, error: 'account_already_exists' }, 409);
    }

    const passwordHash = await hashPasswordWebCrypto(password);
    const parsedHash = parsePbkdf2PasswordHash(passwordHash);
    const passwordSalt = parsedHash?.saltHexLower ?? '';
    const accountId = `acct_${randomBytes(8).toString('hex')}`;
    const createdAtIso = new Date().toISOString();

    if (typeof db?.createServerlessUserAccount === 'function') {
      const dbResult = await db.createServerlessUserAccount({
        email: normalizedEmail,
        accountId,
        organizationId,
        passwordSalt,
        passwordHash,
        role: rawRole,
        createdAtIso,
      });
      if (!dbResult.created) {
        return jsonResponse({ ok: false, error: 'account_already_exists' }, 409);
      }
    }

    upsertMemUserAccountLru(memState.userAccounts, {
      email: normalizedEmail,
      accountId,
      organizationId,
      role: rawRole,
      passwordHash,
      createdAtIso,
    });

    const rawDisplayName =
      typeof raw['displayName'] === 'string'
        ? raw['displayName'].replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120)
        : '';
    if (rawDisplayName.length >= 2) {
      const initialProfile: PersistedProfessionalProfile = {
        organizationId,
        email: normalizedEmail,
        displayName: rawDisplayName,
        roleId: 'MODELER',
        councilScheme: 'NONE',
        registryCode: '',
        defaultArtRef: '',
        updatedAtIso: createdAtIso,
      };
      const profKey = `${organizationId}::${normalizedEmail}`;
      memState.professionalProfiles.set(profKey, initialProfile);
      if (typeof db?.saveProfessionalProfile === 'function') {
        const persistedProf = await db.saveProfessionalProfile(initialProfile).catch(() => null);
        if (persistedProf !== null) {
          memState.professionalProfiles.set(profKey, persistedProf);
        }
      }
    }

    const acceptedLegalTerms =
      raw['acceptedTermsAndHumanJudgment'] === true ||
      String(raw['legalTermsConsent'] ?? '').trim().toLowerCase() === 'granted';
    const rawRegTermsVersion =
      typeof raw['termsVersionAccepted'] === 'string' && raw['termsVersionAccepted'].trim().length > 0
        ? raw['termsVersionAccepted'].trim().slice(0, 80)
        : undefined;
    let legalTermsReceipt: {
      readonly consentIds: readonly string[];
      readonly policyVersion: string;
      readonly recordedAtIso: string;
    } | null = null;
    if (acceptedLegalTerms && organizationId && organizationId !== 'default') {
      legalTermsReceipt = await recordServerLegalTermsConsent({
        workspaceId: organizationId,
        subjectIdentifier: normalizedEmail,
        decision: 'granted',
        ...(rawRegTermsVersion !== undefined ? { policyVersion: rawRegTermsVersion } : {}),
        request,
        db,
      }).catch(() => null);
    }

    const regUtmObj =
      typeof raw['utm'] === 'object' && raw['utm'] !== null
        ? (raw['utm'] as Record<string, unknown>)
        : null;
    const regUtmSource =
      normalizeUtmSourceToken(
        raw['utm_source'] ?? raw['utmSource'] ?? regUtmObj?.['utm_source'] ?? regUtmObj?.['utmSource'],
      ) ?? extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
    const regAnonJourneyId = sanitizeAnonJourneyId(raw['anonJourneyId']);
    const regViewportBucket = sanitizeViewportBucket(raw['viewportBucket']);
    const regBuildHash = sanitizeTelemetryBuildHash(
      raw['buildHash'] ?? process.env['ECBYTS_BUILD_HASH'] ?? '',
    );
    await emitZeroPiiTelemetryEvent(db, {
      eventCategory: 'paid_funnel_step',
      surfaceOrRoute: '/api/auth/register',
      eventCode: 'signup_complete',
      httpStatus: 201,
      utmSource: regUtmSource,
      buildHash: regBuildHash,
      sanitizedDetail: {
        role: String(rawRole),
        target: isCheckoutExpress ? 'auth:email_express' : 'auth:email',
        ...(regAnonJourneyId !== null ? { anonJourneyId: regAnonJourneyId } : {}),
        ...(regViewportBucket !== 'unknown' ? { viewportBucket: regViewportBucket } : {}),
      },
    });
    markSignupCompleteJourneyRecorded(regAnonJourneyId);

    const rawRegConsent = String(
      raw['advertisingConsent'] ??
        regUtmObj?.['adsConsent'] ??
        regUtmObj?.['advertisingConsent'] ??
        request.headers.get('x-ecbyts-ads-consent') ??
        '',
    )
      .trim()
      .toLowerCase();
    const resolvedRegConsent: AdvertisingConsentDecision | null =
      rawRegConsent === 'granted'
        ? 'granted'
        : rawRegConsent === 'revoked' || rawRegConsent === 'denied'
          ? 'revoked'
          : null;
    if (resolvedRegConsent !== null && organizationId && organizationId !== 'default') {
      await recordServerAdvertisingConsent({
        workspaceId: organizationId,
        subjectIdentifier: normalizedEmail,
        decision: resolvedRegConsent,
        request,
        db,
      }).catch(() => null);
    }
    if (resolvedRegConsent === 'granted') {
      const regOppref = sanitizeStrictOpprefToken(
        typeof raw['oppref'] === 'string'
          ? raw['oppref']
          : typeof regUtmObj?.['oppref'] === 'string'
            ? regUtmObj['oppref']
            : null,
      );
      await dispatchOpenAiCapiServerEvent(
        {
          eventName: 'registration_completed',
          marketingConsent: 'granted',
          oppref: regOppref,
        },
        { env: process.env },
      ).catch(() => null);
    }

    const regIssuedAtSec = Math.floor(Date.now() / 1000);
    const regExpiresAtSec = regIssuedAtSec + DEFAULT_SESSION_TTL_SECONDS;
    const regExpiresAtIso = new Date(regExpiresAtSec * 1000).toISOString();
    const regIssuedPair = await issueRotatingSessionPair(memState.sessionRegistry, {
      userId: normalizedEmail,
      email: normalizedEmail,
      organizationId,
      role: rawRole,
      deviceLabel: (request.headers.get('user-agent') ?? 'Navegador').slice(0, 80),
      ipHint: clientIpHint,
      nowIso: createdAtIso,
      mfaVerifiedAtIso: null,
    });
    if (typeof db?.saveServerlessUserSession === 'function') {
      await db.saveServerlessUserSession({
        sessionId: regIssuedPair.session.sessionId,
        familyId: regIssuedPair.session.familyId,
        email: regIssuedPair.session.email,
        organizationId: regIssuedPair.session.organizationId,
        role: regIssuedPair.session.role,
        refreshTokenHash: regIssuedPair.session.refreshTokenHash,
        deviceLabel: regIssuedPair.session.deviceLabel,
        ipHint: regIssuedPair.session.ipHint,
        createdAtIso: regIssuedPair.session.createdAtIso,
        lastSeenIso: regIssuedPair.session.lastSeenIso,
        expiresAtIso: regIssuedPair.session.expiresAtIso,
        familyAbsoluteExpiresAtIso: regIssuedPair.session.familyAbsoluteExpiresAtIso,
        rotatedAtIso: regIssuedPair.session.rotatedAtIso,
        revokedAtIso: regIssuedPair.session.revokedAtIso,
        revokedReason: regIssuedPair.session.revokedReason,
        mfaVerifiedAtIso: regIssuedPair.session.mfaVerifiedAtIso,
      });
    }
    const regToken = issueSignedToken({
      kind: 'user_session',
      sub: normalizedEmail,
      organizationId,
      role: rawRole,
      sid: regIssuedPair.session.sessionId,
      fid: regIssuedPair.session.familyId,
      issuedAtSec: regIssuedAtSec,
      expiresAtSec: regExpiresAtSec,
    });
    const regCsrfToken = generateCsrfToken(32);
    const isSecureRegCookie =
      url.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https' ||
      isProdEnv;
    const regSessionCookie = buildHardenedSessionCookieHeader({
      name: SESSION_COOKIE_NAME,
      value: regToken,
      maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
      sameSite: 'Lax',
      secure: isSecureRegCookie,
    });
    const regCsrfCookie = buildCsrfReadableCookieHeader(
      regCsrfToken,
      DEFAULT_SESSION_TTL_SECONDS,
      isSecureRegCookie,
    );

    return jsonResponseWithCookies(
      {
        ok: true,
        authenticated: true,
        token: regToken,
        refreshToken: regIssuedPair.refreshToken,
        csrfToken: regCsrfToken,
        tokenType: 'Bearer',
        session: {
          sessionId: regIssuedPair.session.sessionId,
          familyId: regIssuedPair.session.familyId,
          email: normalizedEmail,
          organizationId,
          role: rawRole,
          ...(rawDisplayName.length >= 2 ? { displayName: rawDisplayName } : {}),
          legalTermsAccepted: acceptedLegalTerms,
          expiresAtIso: regExpiresAtIso,
        },
        account: {
          accountId,
          email: normalizedEmail,
          organizationId,
          role: rawRole,
          ...(rawDisplayName.length >= 2 ? { displayName: rawDisplayName } : {}),
          legalTermsAccepted: acceptedLegalTerms,
          ...(legalTermsReceipt !== null
            ? {
                legalConsentIds: legalTermsReceipt.consentIds,
                legalPolicyVersion: legalTermsReceipt.policyVersion,
              }
            : {}),
          createdAtIso,
        },
      },
      201,
      [regSessionCookie, regCsrfCookie],
    );
  }

  if (method === 'POST' && pathname === '/api/auth/password-reset-request') {
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const resetRate = checkPasswordResetRateLimit(clientIpHint, nowMs);
    if (!resetRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          messagePtBr: 'Muitas solicitações de recuperação seguidas. Aguarde antes de tentar novamente.',
          retryAfterSec: resetRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(resetRate.retryAfterSec) },
      );
    }

    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: bodyRes.error,
          messagePtBr: 'Informe um endereço de e-mail válido para solicitar a recuperação.',
        },
        bodyRes.status,
      );
    }

    const rawEmail = typeof bodyRes.data['email'] === 'string' ? bodyRes.data['email'] : '';
    const normalizedEmail = normalizeEmail(rawEmail);
    if (!isValidEmail(normalizedEmail)) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_email',
          messagePtBr: 'Informe um endereço de e-mail válido para solicitar a recuperação.',
        },
        400,
      );
    }

    const receiptId = `rst_${randomBytes(8).toString('hex')}`;
    const resetToken = randomBytes(24).toString('base64url');
    const tokenSha256 = createHash('sha256').update(resetToken, 'utf8').digest('hex');
    const expiresAtMs = nowMs + 15 * 60_000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();
    const existingAcct = await resolveRegisteredAccountAsync(normalizedEmail, db, memState);
    if (existingAcct !== null) {
      if (memState.passwordResetTokens.size >= 4096) {
        const oldestResetKey = memState.passwordResetTokens.keys().next().value;
        if (oldestResetKey !== undefined) {
          memState.passwordResetTokens.delete(oldestResetKey);
        }
      }
      memState.passwordResetTokens.set(tokenSha256, {
        email: normalizedEmail,
        organizationId: existingAcct.organizationId,
        expiresAtMs,
        consumed: false,
      });
      if (typeof db?.saveServerlessPasswordResetToken === 'function') {
        await db.saveServerlessPasswordResetToken({
          tokenSha256,
          email: normalizedEmail,
          organizationId: existingAcct.organizationId,
          expiresAtIso,
        });
      }

      const publicOrigin =
        (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim() || url.origin || 'https://ecbyts.com';
      const resetLink = `${publicOrigin.replace(/\/+$/, '')}/app?resetReceipt=${encodeURIComponent(receiptId)}&resetToken=${encodeURIComponent(resetToken)}`;
      await dispatchTransactionalEmail({
        to: normalizedEmail,
        subject: 'Ecbyts · Recuperação de senha solicitada',
        textBody:
          `Recebemos uma solicitação de recuperação de senha para sua conta Ecbyts (protocolo ${receiptId}).\n\n` +
          `Utilize o link temporário abaixo (válido por 15 minutos) para concluir a redefinição:\n${resetLink}\n\n` +
          `Se você não solicitou esta alteração, ignore esta mensagem com segurança.\n\nECBYTS LTDA`,
      }).catch(() => undefined);
    }

    return jsonResponse(
      {
        ok: true,
        receiptId,
        messagePtBr: GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR,
      },
      200,
    );
  }

  if (method === 'POST' && pathname === '/api/auth/password-reset-confirm') {
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const confirmRate = checkPasswordResetRateLimit(`confirm:${clientIpHint}`, nowMs);
    if (!confirmRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          messagePtBr: 'Muitas tentativas seguidas. Aguarde antes de tentar novamente.',
          retryAfterSec: confirmRate.retryAfterSec,
        },
        429,
        { 'Retry-After': String(confirmRate.retryAfterSec) },
      );
    }

    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        {
          ok: false,
          error: bodyRes.error,
          messagePtBr: 'Solicitação inválida para redefinição de senha.',
        },
        bodyRes.status,
      );
    }

    const rawResetToken =
      typeof bodyRes.data['resetToken'] === 'string' ? bodyRes.data['resetToken'].trim() : '';
    const newPassword =
      typeof bodyRes.data['newPassword'] === 'string' ? bodyRes.data['newPassword'] : '';
    if (rawResetToken.length < 16 || rawResetToken.length > 256) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_or_expired_reset_token',
          messagePtBr: 'O link de recuperação é inválido ou expirou. Solicite um novo link.',
        },
        400,
      );
    }

    const preliminaryStrength = validatePasswordStrength(newPassword);
    if (!preliminaryStrength.valid) {
      return jsonResponse(
        {
          ok: false,
          error: 'weak_password',
          violations: preliminaryStrength.violations,
          messagesPtBr: preliminaryStrength.messagesPtBr,
          messagePtBr:
            preliminaryStrength.messagesPtBr[0] ??
            `Escolha uma senha com no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`,
        },
        400,
      );
    }

    const tokenSha256 = createHash('sha256').update(rawResetToken, 'utf8').digest('hex');
    let consumedTarget: { readonly email: string; readonly organizationId: string } | null = null;
    if (typeof db?.consumeServerlessPasswordResetToken === 'function') {
      consumedTarget = await db.consumeServerlessPasswordResetToken(tokenSha256);
    }
    const memEntry = memState.passwordResetTokens.get(tokenSha256);
    if (consumedTarget !== null) {
      if (memEntry !== undefined) {
        memEntry.consumed = true;
      }
    } else if (
      typeof db?.consumeServerlessPasswordResetToken !== 'function' &&
      memEntry !== undefined &&
      !memEntry.consumed &&
      memEntry.expiresAtMs > nowMs
    ) {
      memEntry.consumed = true;
      consumedTarget = {
        email: memEntry.email,
        organizationId: memEntry.organizationId,
      };
    }

    if (consumedTarget === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_or_expired_reset_token',
          messagePtBr: 'O link de recuperação é inválido, já foi utilizado ou expirou. Solicite um novo link.',
        },
        401,
      );
    }

    const emailStrength = validatePasswordStrength(newPassword, consumedTarget.email);
    if (!emailStrength.valid) {
      return jsonResponse(
        {
          ok: false,
          error: 'weak_password',
          violations: emailStrength.violations,
          messagesPtBr: emailStrength.messagesPtBr,
          messagePtBr:
            emailStrength.messagesPtBr[0] ??
            'A nova senha não pode conter seu endereço de e-mail.',
        },
        400,
      );
    }

    const newPasswordHash = await hashPasswordWebCrypto(newPassword);
    const newPasswordSalt = parsePbkdf2PasswordHash(newPasswordHash)?.saltHexLower ?? '';
    const existingAcct = await resolveRegisteredAccountAsync(consumedTarget.email, db, memState);
    const targetOrgId = existingAcct?.organizationId ?? consumedTarget.organizationId;

    if (typeof db?.updateServerlessUserAccountPassword === 'function') {
      await db.updateServerlessUserAccountPassword(
        consumedTarget.email,
        targetOrgId,
        newPasswordSalt,
        newPasswordHash,
      );
    }
    if (existingAcct !== null) {
      upsertMemUserAccountLru(memState.userAccounts, {
        ...existingAcct,
        passwordHash: newPasswordHash,
      });
    }

    const nowIso = new Date(nowMs).toISOString();
    const localRevoked = revokeUserOrgSessionsLocal(
      memState.sessionRegistry,
      consumedTarget.email,
      targetOrgId,
      nowIso,
    );
    const dbRevoked =
      typeof db?.revokeServerlessUserOrgSessions === 'function'
        ? await db.revokeServerlessUserOrgSessions(
            consumedTarget.email,
            targetOrgId,
            'user_revoke_all_devices',
          )
        : 0;

    return jsonResponse(
      {
        ok: true,
        email: consumedTarget.email,
        revokedSessionCount: Math.max(localRevoked, dbRevoked),
        messagePtBr: 'Senha redefinida com sucesso. Faça login com sua nova senha.',
      },
      200,
    );
  }

  if (method === 'POST' && pathname === '/api/auth/session') {
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        { ok: false, error: bodyRes.status === 413 ? bodyRes.error : 'invalid_session_request' },
        bodyRes.status,
      );
    }
    const raw = bodyRes.data;

    const rawEmail = typeof raw['email'] === 'string' ? raw['email'] : '';
    const normalizedEmail = normalizeEmail(rawEmail);
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const rateEval = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: normalizedEmail || 'anonymous',
      nowMs,
    });
    if (!rateEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          messagePtBr: `Muitas tentativas seguidas. Aguarde ${rateEval.retryAfterSeconds}s antes de tentar novamente.`,
          retryAfterSec: rateEval.retryAfterSeconds,
        },
        429,
        { 'Retry-After': String(rateEval.retryAfterSeconds) },
      );
    }

    if (!isValidEmail(normalizedEmail)) {
      recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
        ipKey: clientIpHint,
        accountKey: normalizedEmail || 'anonymous',
        succeeded: false,
        nowMs,
      });
      return jsonResponse({ ok: false, error: 'invalid_session_email' }, 400);
    }

    const isProdEnv = isProductionRuntimeEnv(process.env);
    const rawRoleInput = raw['role'];
    if (isProdEnv) {
      const posture = evaluateProductionSecurityPosture({
        nodeEnv: 'production',
        authSecretLength: (process.env['ECBYTS_AUTH_SECRET'] ?? '').trim().length,
        selfIssuableRoles: typeof rawRoleInput === 'string' ? [rawRoleInput] : ['analyst'],
        supabaseUrlConfigured: Boolean(process.env['SUPABASE_URL']),
        turnstileConfigured: Boolean(process.env['TURNSTILE_SECRET_KEY']),
      });
      if (!posture.ok) {
        const isRoleViolationOnly =
          posture.blockingViolations.length === 1 &&
          posture.blockingViolations[0] === 'PRODUCTION_PRIVILEGED_ROLE_SELF_ISSUABLE';
        return jsonResponse(
          {
            ok: false,
            error: isRoleViolationOnly
              ? 'forbidden_privileged_role_self_issuance'
              : 'production_auth_hardening_violation',
            violations: posture.blockingViolations,
          },
          isRoleViolationOnly ? 403 : 503,
        );
      }
      if (rawRoleInput !== undefined && !isProductionSelfIssuableRole(rawRoleInput)) {
        return jsonResponse(
          { ok: false, error: 'forbidden_privileged_role_self_issuance' },
          403,
        );
      }
    }

    let organizationId: string = DEFAULT_ORGANIZATION_ID;
    let requestedOrgId: string | null = null;
    const rawOrg = raw['organizationId'];
    if (rawOrg !== undefined) {
      if (typeof rawOrg !== 'string') {
        return jsonResponse({ ok: false, error: 'invalid_organization_id' }, 400);
      }
      const trimmedOrg = rawOrg.trim().toLowerCase();
      if (trimmedOrg.length > 0) {
        if (!isValidOrganizationId(trimmedOrg)) {
          return jsonResponse({ ok: false, error: 'invalid_organization_id' }, 400);
        }
        requestedOrgId = trimmedOrg;
        organizationId = trimmedOrg;
      }
    }

    const rawPassword = typeof raw['password'] === 'string' ? raw['password'] : undefined;
    const registeredAccount = await resolveRegisteredAccountAsync(normalizedEmail, db, memState);
    let resolvedRole: UserRole =
      rawRoleInput === undefined
        ? (registeredAccount?.role ?? 'analyst')
        : isValidUserRole(rawRoleInput)
          ? rawRoleInput
          : 'analyst';

    if (isProdEnv) {
      // Production fail-closed: NEVER mint passwordless sessions.
      // Requires either verified password against registered account OR verified Bearer/Supabase JWT.
      let authenticatedProd = false;

      if (rawPassword !== undefined && rawPassword.length > 0 && registeredAccount !== undefined && registeredAccount !== null) {
        const passwordOk = await verifyPasswordWebCrypto(rawPassword, registeredAccount.passwordHash);
        if (passwordOk) {
          if (requestedOrgId !== null && requestedOrgId !== registeredAccount.organizationId) {
            recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
              ipKey: clientIpHint,
              accountKey: normalizedEmail,
              succeeded: false,
              nowMs,
            });
            return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_jwt' }, 403);
          }
          authenticatedProd = true;
          organizationId = registeredAccount.organizationId;
          resolvedRole = registeredAccount.role;
        }
      }
      if (!authenticatedProd && rawPassword !== undefined && rawPassword.length > 0) {
        const legacyRes = await authenticateLegacyAccountViaSupabaseGoTrue(
          normalizedEmail,
          rawPassword,
          requestedOrgId,
          process.env,
        );
        if (legacyRes.ok) {
          authenticatedProd = true;
          organizationId = legacyRes.organizationId;
          resolvedRole = legacyRes.role;
          const migratedHash = await hashPasswordWebCrypto(rawPassword);
          const migratedSalt = parsePbkdf2PasswordHash(migratedHash)?.saltHexLower ?? '';
          if (registeredAccount === null) {
            const migratedId = `acct_${randomBytes(8).toString('hex')}`;
            const migratedAtIso = new Date(nowMs).toISOString();
            if (typeof db?.createServerlessUserAccount === 'function') {
              await db
                .createServerlessUserAccount({
                  email: normalizedEmail,
                  accountId: migratedId,
                  organizationId,
                  passwordSalt: migratedSalt,
                  passwordHash: migratedHash,
                  role: resolvedRole,
                  createdAtIso: migratedAtIso,
                })
                .catch(() => undefined);
            }
            upsertMemUserAccountLru(memState.userAccounts, {
              email: normalizedEmail,
              accountId: migratedId,
              organizationId,
              role: resolvedRole,
              passwordHash: migratedHash,
              createdAtIso: migratedAtIso,
            });
          } else {
            organizationId = registeredAccount.organizationId;
            if (typeof db?.updateServerlessUserAccountPassword === 'function') {
              await db
                .updateServerlessUserAccountPassword(
                  normalizedEmail,
                  registeredAccount.organizationId,
                  migratedSalt,
                  migratedHash,
                )
                .catch(() => false);
            }
            upsertMemUserAccountLru(memState.userAccounts, {
              ...registeredAccount,
              passwordHash: migratedHash,
            });
          }
        } else if (legacyRes.crossTenantForbidden) {
          recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
            ipKey: clientIpHint,
            accountKey: normalizedEmail,
            succeeded: false,
            nowMs,
          });
          return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_jwt' }, 403);
        }
      }
      if (!authenticatedProd && (rawPassword === undefined || rawPassword.length === 0)) {
        const bearerToken = extractBearerToken(request);
        if (bearerToken !== null) {
          const supabaseSecret = process.env['SUPABASE_JWT_SECRET'] ?? '';
          const supabaseVerified =
            supabaseSecret.length >= 32
              ? verifySupabaseHs256Jwt(bearerToken, supabaseSecret)
              : ({ ok: false } as const);
          if (supabaseVerified.ok && supabaseVerified.email === normalizedEmail) {
            // C-02: derive organizationId & role strictly from verified JWT app_metadata or organization_members.
            const rawMetaOrg =
              typeof supabaseVerified.appMetadata?.['workspace_id'] === 'string'
                ? supabaseVerified.appMetadata['workspace_id'].trim().toLowerCase()
                : typeof supabaseVerified.appMetadata?.['organization_id'] === 'string'
                  ? supabaseVerified.appMetadata['organization_id'].trim().toLowerCase()
                  : '';
            const rawMetaRole =
              typeof supabaseVerified.appMetadata?.['actor_role'] === 'string'
                ? supabaseVerified.appMetadata['actor_role'].trim()
                : typeof supabaseVerified.appMetadata?.['role'] === 'string'
                  ? supabaseVerified.appMetadata['role'].trim()
                  : typeof supabaseVerified.appMetadata?.['profile_role'] === 'string'
                    ? supabaseVerified.appMetadata['profile_role'].trim()
                    : '';

            let verifiedOrgId: string | null = null;
            let verifiedRole: UserRole | null = null;
            if (rawMetaOrg.length > 0 && isValidOrganizationId(rawMetaOrg)) {
              verifiedOrgId = rawMetaOrg;
              verifiedRole = isValidUserRole(rawMetaRole) ? rawMetaRole : 'analyst';
            } else if (
              requestedOrgId !== null &&
              typeof scopedDb?.queryAsTenantForTest === 'function'
            ) {
              const memberships = await scopedDb.queryAsTenantForTest<{ profile_role: string }>(
                requestedOrgId,
                `SELECT profile_role FROM organization_members WHERE lower(member_email) = $1 LIMIT 1`,
                [normalizedEmail],
              );
              const memberRow = memberships[0];
              if (memberRow !== undefined) {
                verifiedOrgId = requestedOrgId;
                verifiedRole = isValidUserRole(memberRow.profile_role)
                  ? memberRow.profile_role
                  : 'analyst';
              }
            }

            if (
              verifiedOrgId === null ||
              (requestedOrgId !== null && requestedOrgId !== verifiedOrgId)
            ) {
              recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
                ipKey: clientIpHint,
                accountKey: normalizedEmail,
                succeeded: false,
                nowMs,
              });
              return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_jwt' }, 403);
            }

            authenticatedProd = true;
            organizationId = verifiedOrgId;
            resolvedRole = verifiedRole ?? 'analyst';
          } else {
            const signedVerified = verifySignedToken(bearerToken);
            if (
              signedVerified.ok &&
              signedVerified.payload.kind === 'user_session' &&
              signedVerified.payload.sub === normalizedEmail &&
              (await isUserSessionActiveAsync(signedVerified.payload, db, memState))
            ) {
              if (
                requestedOrgId !== null &&
                requestedOrgId !== signedVerified.payload.organizationId
              ) {
                recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
                  ipKey: clientIpHint,
                  accountKey: normalizedEmail,
                  succeeded: false,
                  nowMs,
                });
                return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_jwt' }, 403);
              }
              authenticatedProd = true;
              organizationId = signedVerified.payload.organizationId;
              resolvedRole = signedVerified.payload.role;
            }
          }
        }
      }

      if (!authenticatedProd) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: normalizedEmail,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_credentials',
            messagePtBr: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
          },
          401,
        );
      }
    } else {
      // Non-production/dev mode: validate role ceiling AND verify password whenever password is supplied
      // or account was explicitly registered with a password.
      const requestedRole = rawRoleInput === undefined ? 'analyst' : rawRoleInput;
      if (!isSelfIssuableRole(requestedRole)) {
        return jsonResponse({ ok: false, error: 'invalid_session_role' }, 400);
      }
      if (rawPassword !== undefined || registeredAccount !== null) {
        const passwordValid =
          rawPassword !== undefined &&
          registeredAccount !== null &&
          (await verifyPasswordWebCrypto(rawPassword, registeredAccount.passwordHash));
        if (passwordValid && registeredAccount !== null) {
          organizationId = registeredAccount.organizationId;
          resolvedRole = registeredAccount.role;
        } else {
          const legacyDevRes =
            rawPassword !== undefined && rawPassword.length > 0
              ? await authenticateLegacyAccountViaSupabaseGoTrue(
                  normalizedEmail,
                  rawPassword,
                  requestedOrgId,
                  process.env,
                )
              : ({ ok: false } as const);
          if (legacyDevRes.ok) {
            organizationId = legacyDevRes.organizationId;
            resolvedRole = legacyDevRes.role;
          } else {
            recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
              ipKey: clientIpHint,
              accountKey: normalizedEmail,
              succeeded: false,
              nowMs,
            });
            return jsonResponse(
              {
                ok: false,
                error: 'invalid_credentials',
                messagePtBr: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
              },
              401,
            );
          }
        }
      } else {
        resolvedRole = requestedRole;
      }
    }

    // C-01(d): When MFA is enrolled on the account, require & verify server-side RFC 6238 TOTP.
    let mfaVerifiedAtIso: string | null = null;
    const enrolledMfa = await getServerUserMfaStateAsync(normalizedEmail, organizationId, db, memState);
    if (enrolledMfa !== null) {
      const rawTotpCode = typeof raw['totpCode'] === 'string' ? raw['totpCode'].trim() : '';
      if (rawTotpCode.length === 0) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: normalizedEmail,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            mfaRequired: true,
            error: 'mfa_totp_required',
            messagePtBr:
              'Sua conta possui verificação em 2 etapas (2FA) ativa. Digite o código de 6 dígitos do aplicativo autenticador.',
          },
          401,
        );
      }
      const totpCheck = await verifyTotpCode({
        secretBase32: enrolledMfa.mfaSecretBase32,
        code: rawTotpCode,
        timestampMs: nowMs,
        lastAcceptedStep: enrolledMfa.mfaLastAcceptedStep ?? null,
      });
      if (!totpCheck.valid) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: normalizedEmail,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            error:
              totpCheck.reason === 'REPLAYED_TIME_STEP' ? 'totp_replayed' : 'invalid_credentials',
            messagePtBr: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
          },
          401,
        );
      }
      await setServerUserMfaStateAsync(
        normalizedEmail,
        organizationId,
        {
          mfaSecretBase32: enrolledMfa.mfaSecretBase32,
          ...(totpCheck.nextLastAcceptedStep !== null
            ? { mfaLastAcceptedStep: totpCheck.nextLastAcceptedStep }
            : {}),
        },
        db,
        memState,
      );
      mfaVerifiedAtIso = new Date(nowMs).toISOString();
    }

    const issuedAtSec = Math.floor(Date.now() / 1000);
    const expiresAtSec = issuedAtSec + DEFAULT_SESSION_TTL_SECONDS;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const issuedPair = await issueRotatingSessionPair(memState.sessionRegistry, {
      userId: normalizedEmail,
      email: normalizedEmail,
      organizationId,
      role: resolvedRole,
      deviceLabel: (request.headers.get('user-agent') ?? 'Navegador').slice(0, 80),
      ipHint: clientIpHint,
      nowIso: new Date(nowMs).toISOString(),
      mfaVerifiedAtIso,
    });
    if (typeof db?.saveServerlessUserSession === 'function') {
      await db.saveServerlessUserSession({
        sessionId: issuedPair.session.sessionId,
        familyId: issuedPair.session.familyId,
        email: issuedPair.session.email,
        organizationId: issuedPair.session.organizationId,
        role: issuedPair.session.role,
        refreshTokenHash: issuedPair.session.refreshTokenHash,
        deviceLabel: issuedPair.session.deviceLabel,
        ipHint: issuedPair.session.ipHint,
        createdAtIso: issuedPair.session.createdAtIso,
        lastSeenIso: issuedPair.session.lastSeenIso,
        expiresAtIso: issuedPair.session.expiresAtIso,
        familyAbsoluteExpiresAtIso: issuedPair.session.familyAbsoluteExpiresAtIso,
        rotatedAtIso: issuedPair.session.rotatedAtIso,
        revokedAtIso: issuedPair.session.revokedAtIso,
        revokedReason: issuedPair.session.revokedReason,
        mfaVerifiedAtIso: issuedPair.session.mfaVerifiedAtIso,
      });
    }
    const payload: UserSessionTokenPayload = {
      kind: 'user_session',
      sub: normalizedEmail,
      organizationId,
      role: resolvedRole,
      sid: issuedPair.session.sessionId,
      fid: issuedPair.session.familyId,
      ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
      issuedAtSec,
      expiresAtSec,
    };
    const token = issueSignedToken(payload);
    const csrfToken = generateCsrfToken(32);
    recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: normalizedEmail,
      succeeded: true,
      nowMs,
    });
    const isSecureCookie = url.protocol === 'https:' || isProdEnv;
    const sessionCookie = buildHardenedSessionCookieHeader({
      name: SESSION_COOKIE_NAME,
      value: token,
      maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
      sameSite: 'Lax',
      secure: isSecureCookie,
    });
    const csrfCookie = buildCsrfReadableCookieHeader(
      csrfToken,
      DEFAULT_SESSION_TTL_SECONDS,
      isSecureCookie,
    );

    const loginProfKey = `${organizationId}::${normalizedEmail}`;
    const loginProf =
      (typeof db?.getProfessionalProfile === 'function'
        ? await db.getProfessionalProfile(normalizedEmail, organizationId).catch(() => null)
        : null) ?? memState.professionalProfiles.get(loginProfKey) ?? null;
    const loginLegalConsent = await resolveServerLegalTermsConsent(
      organizationId,
      normalizedEmail,
      db,
    );

    return jsonResponseWithCookies(
      {
        ok: true,
        token,
        refreshToken: issuedPair.refreshToken,
        csrfToken,
        tokenType: 'Bearer',
        session: {
          sessionId: issuedPair.session.sessionId,
          familyId: issuedPair.session.familyId,
          email: normalizedEmail,
          organizationId,
          role: resolvedRole,
          ...(loginProf?.displayName ? { displayName: loginProf.displayName } : {}),
          legalTermsAccepted: loginLegalConsent.accepted,
          ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
          expiresAtIso,
        },
      },
      201,
      [sessionCookie, csrfCookie],
    );
  }

  if (method === 'POST' && pathname === '/api/auth/mfa/enroll') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const mfaEnrollKey = `mfa-enroll:${session.organizationId}:${session.sub}`;
    const rateEval = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: mfaEnrollKey,
      nowMs,
    });
    if (!rateEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: rateEval.retryAfterSeconds,
        },
        429,
        { 'Retry-After': String(rateEval.retryAfterSeconds) },
      );
    }
    const existingMfa = await getServerUserMfaStateAsync(
      session.sub,
      session.organizationId,
      db,
      memState,
    );
    if (existingMfa !== null) {
      const stepUpState = await resolveServerStepUpStateAsync(session, db, memState);
      const rotationGate = evaluateStepUp2faRequirement({
        action: 'lgpd_account_delete',
        userHas2faEnabled: true,
        ...(stepUpState.stepUpVerifiedAtIso !== undefined
          ? { stepUpVerifiedAtIso: stepUpState.stepUpVerifiedAtIso }
          : {}),
        nowIso: new Date(nowMs).toISOString(),
      });
      if (!rotationGate.allowed) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: mfaEnrollKey,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            error: 'mfa_already_enrolled_step_up_required',
            reasonCode: rotationGate.errorCode,
          },
          409,
        );
      }
    }

    const registeredAccount = await resolveRegisteredAccountAsync(session.sub, db, memState);
    if (registeredAccount !== null && registeredAccount.passwordHash.length > 0) {
      const enrollBody = await readJsonObject(request);
      const suppliedPassword =
        typeof enrollBody?.['password'] === 'string'
          ? enrollBody['password']
          : typeof enrollBody?.['currentPassword'] === 'string'
            ? enrollBody['currentPassword']
            : '';
      const passwordVerified =
        suppliedPassword.length > 0 &&
        (await verifyPasswordWebCrypto(suppliedPassword, registeredAccount.passwordHash));
      if (!passwordVerified) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: mfaEnrollKey,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            error: 'password_verification_required',
            messagePtBr: 'Confirme sua senha atual para ativar ou alterar o segundo fator (2FA).',
          },
          401,
        );
      }
    }

    const key = mfaEnrollmentKey(session.sub, session.organizationId);
    if (
      !memState.mfaEnrollments.has(key) &&
      memState.mfaEnrollments.size >= MAX_SERVER_USER_ACCOUNTS
    ) {
      return jsonResponse({ ok: false, error: 'mfa_capacity_reached' }, 503);
    }
    const secretBase32 = encodeBase32(new Uint8Array(randomBytes(20)));
    const otpauthUri = buildOtpAuthUri({
      accountName: session.sub,
      secretBase32,
    });
    await setServerUserMfaStateAsync(
      session.sub,
      session.organizationId,
      {
        mfaSecretBase32: secretBase32,
        ...(existingMfa?.mfaLastAcceptedStep !== undefined
          ? { mfaLastAcceptedStep: existingMfa.mfaLastAcceptedStep }
          : {}),
      },
      db,
      memState,
    );
    recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: mfaEnrollKey,
      succeeded: true,
      nowMs,
    });
    return jsonResponse(
      {
        ok: true,
        secretBase32,
        otpauthUri,
      },
      200,
    );
  }

  if (method === 'POST' && pathname === '/api/auth/step-up') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    const mfaAccountKey = `mfa:${session.organizationId}:${session.sub}`;
    const rateEval = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: mfaAccountKey,
      nowMs,
    });
    if (!rateEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: rateEval.retryAfterSeconds,
        },
        429,
        { 'Retry-After': String(rateEval.retryAfterSeconds) },
      );
    }

    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const totpCode = typeof raw['totpCode'] === 'string' ? raw['totpCode'].trim() : '';

    const enrolledMfa = await getServerUserMfaStateAsync(
      session.sub,
      session.organizationId,
      db,
      memState,
    );
    if (enrolledMfa === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'ENROLL_2FA_FIRST',
          messagePtBr:
            'Ative primeiro a autenticação em 2 fatores (app autenticador) antes de confirmar o Step-Up 2FA.',
        },
        403,
      );
    }

    const totpCheck = await verifyTotpCode({
      secretBase32: enrolledMfa.mfaSecretBase32,
      code: totpCode,
      timestampMs: nowMs,
      lastAcceptedStep: enrolledMfa.mfaLastAcceptedStep ?? null,
    });
    if (!totpCheck.valid) {
      recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
        ipKey: clientIpHint,
        accountKey: mfaAccountKey,
        succeeded: false,
        nowMs,
      });
      return jsonResponse(
        {
          ok: false,
          error: totpCheck.reason === 'REPLAYED_TIME_STEP' ? 'TOTP_REPLAYED' : 'INVALID_TOTP_CODE',
          messagePtBr: 'Código 2FA inválido ou já utilizado. Gere um novo código no aplicativo autenticador.',
        },
        401,
      );
    }

    await setServerUserMfaStateAsync(
      session.sub,
      session.organizationId,
      {
        mfaSecretBase32: enrolledMfa.mfaSecretBase32,
        ...(totpCheck.nextLastAcceptedStep !== null
          ? { mfaLastAcceptedStep: totpCheck.nextLastAcceptedStep }
          : {}),
      },
      db,
      memState,
    );
    recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: mfaAccountKey,
      succeeded: true,
      nowMs,
    });

    const nowIso = new Date(nowMs).toISOString();
    if (session.sid !== undefined) {
      const existingRecord = memState.sessionRegistry.sessionsById.get(session.sid);
      if (
        existingRecord !== undefined &&
        existingRecord.organizationId === session.organizationId &&
        existingRecord.email === session.sub &&
        existingRecord.revokedAtIso === null
      ) {
        const updatedRecord = Object.freeze({
          ...existingRecord,
          lastSeenIso: nowIso,
          mfaVerifiedAtIso: nowIso,
        });
        memState.sessionRegistry.sessionsById.set(session.sid, updatedRecord);
        if (typeof db?.saveServerlessUserSession === 'function') {
          await db.saveServerlessUserSession(updatedRecord).catch(() => undefined);
        }
      }
    }

    const issuedAtSec = Math.floor(nowMs / 1000);
    const expiresAtSec = issuedAtSec + DEFAULT_SESSION_TTL_SECONDS;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const refreshedPayload: UserSessionTokenPayload = {
      kind: 'user_session',
      sub: session.sub,
      organizationId: session.organizationId,
      role: session.role,
      ...(session.sid !== undefined ? { sid: session.sid } : {}),
      ...(session.fid !== undefined ? { fid: session.fid } : {}),
      mfaVerifiedAtIso: nowIso,
      issuedAtSec,
      expiresAtSec,
    };
    const refreshedToken = issueSignedToken(refreshedPayload);
    const isSecureCookie = url.protocol === 'https:' || isProductionRuntimeEnv(process.env);
    const sessionCookie = buildHardenedSessionCookieHeader({
      name: SESSION_COOKIE_NAME,
      value: refreshedToken,
      maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
      sameSite: 'Lax',
      secure: isSecureCookie,
    });
    const currentCookies = parseCookieHeader(request.headers.get('cookie'));
    const existingCsrf = currentCookies.get(CSRF_COOKIE_NAME);
    const csrfTokenValue =
      typeof existingCsrf === 'string' && existingCsrf.trim().length >= 16
        ? existingCsrf.trim()
        : randomBytes(24).toString('hex');
    const csrfCookie = buildCsrfReadableCookieHeader(
      csrfTokenValue,
      DEFAULT_SESSION_TTL_SECONDS,
      isSecureCookie,
    );

    return jsonResponseWithCookies(
      {
        ok: true,
        token: refreshedToken,
        csrfToken: csrfTokenValue,
        tokenType: 'Bearer',
        mfaVerifiedAtIso: nowIso,
        session: {
          ...(session.sid !== undefined ? { sessionId: session.sid } : {}),
          ...(session.fid !== undefined ? { familyId: session.fid } : {}),
          email: session.sub,
          organizationId: session.organizationId,
          role: session.role,
          mfaVerifiedAtIso: nowIso,
          expiresAtIso,
        },
      },
      200,
      [sessionCookie, csrfCookie],
    );
  }

  if (method === 'POST' && pathname === '/api/auth/refresh') {
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse(
        { ok: false, error: bodyRes.status === 413 ? bodyRes.error : 'missing_refresh_token' },
        bodyRes.status,
      );
    }
    const raw = bodyRes.data;
    const refreshToken = typeof raw['refreshToken'] === 'string' ? raw['refreshToken'].trim() : '';
    if (!refreshToken) {
      return jsonResponse({ ok: false, error: 'missing_refresh_token' }, 400);
    }
    const isProdEnv = isProductionRuntimeEnv(process.env);
    const isSecureCookie = url.protocol === 'https:' || isProdEnv;
    const refreshHash = computeRefreshTokenSha256Hex(refreshToken);
    if (
      !memState.sessionRegistry.sessionIdByRefreshHash.has(refreshHash) &&
      typeof db?.findServerlessUserSessionByRefreshHash === 'function'
    ) {
      const dbSess = await db.findServerlessUserSessionByRefreshHash(refreshHash).catch(() => null);
      if (dbSess !== null) {
        hydratePersistedSessionIntoRegistry(memState.sessionRegistry, dbSess);
        if (typeof db.listServerlessSessionsByFamily === 'function') {
          const famList = await db
            .listServerlessSessionsByFamily(dbSess.familyId)
            .catch(() => []);
          for (const item of famList) {
            hydratePersistedSessionIntoRegistry(memState.sessionRegistry, item);
          }
        }
      }
    }
    const rotated = await rotateRefreshToken(memState.sessionRegistry, {
      refreshToken,
      nowIso: new Date().toISOString(),
      ipHint: extractTrustedClientIp(request),
    });
    if (!rotated.ok) {
      if (
        rotated.errorCode === 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED' &&
        rotated.familyId !== undefined &&
        typeof db?.revokeServerlessSessionFamily === 'function'
      ) {
        await db
          .revokeServerlessSessionFamily(rotated.familyId, 'refresh_token_reuse_detected')
          .catch(() => 0);
      }
      return jsonResponseWithCookies(
        { ok: false, error: rotated.errorCode },
        401,
        rotated.errorCode === 'REFRESH_TOKEN_REUSE_DETECTED_FAMILY_REVOKED'
          ? [
              buildLogoutClearCookieHeader(SESSION_COOKIE_NAME, { secure: isSecureCookie }),
              buildClearCsrfCookieHeader(isSecureCookie),
            ]
          : [],
      );
    }
    if (typeof db?.saveServerlessUserSession === 'function') {
      const prevRec = memState.sessionRegistry.sessionsById.get(rotated.previousSessionId);
      if (prevRec !== undefined) {
        await db.saveServerlessUserSession(prevRec).catch(() => undefined);
      }
      await db.saveServerlessUserSession(rotated.session).catch(() => undefined);
    }
    const rotatedRole: UserRole = isValidUserRole(rotated.session.role)
      ? rotated.session.role
      : 'analyst';
    const issuedAtSec = Math.floor(Date.now() / 1000);
    const expiresAtSec = issuedAtSec + DEFAULT_SESSION_TTL_SECONDS;
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();
    const freshToken = issueSignedToken({
      kind: 'user_session',
      sub: rotated.session.email,
      organizationId: rotated.session.organizationId,
      role: rotatedRole,
      sid: rotated.session.sessionId,
      fid: rotated.session.familyId,
      ...(rotated.session.mfaVerifiedAtIso !== null
        ? { mfaVerifiedAtIso: rotated.session.mfaVerifiedAtIso }
        : {}),
      issuedAtSec,
      expiresAtSec,
    });
    const csrfToken = generateCsrfToken(32);
    const sessionCookie = buildHardenedSessionCookieHeader({
      name: SESSION_COOKIE_NAME,
      value: freshToken,
      maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
      sameSite: 'Lax',
      secure: isSecureCookie,
    });
    const csrfCookie = buildCsrfReadableCookieHeader(
      csrfToken,
      DEFAULT_SESSION_TTL_SECONDS,
      isSecureCookie,
    );
    return jsonResponseWithCookies(
      {
        ok: true,
        token: freshToken,
        tokenType: 'Bearer',
        refreshToken: rotated.refreshToken,
        csrfToken,
        sessionId: rotated.session.sessionId,
        familyId: rotated.session.familyId,
        session: {
          sessionId: rotated.session.sessionId,
          familyId: rotated.session.familyId,
          email: rotated.session.email,
          organizationId: rotated.session.organizationId,
          role: rotatedRole,
          ...(rotated.session.mfaVerifiedAtIso !== null
            ? { mfaVerifiedAtIso: rotated.session.mfaVerifiedAtIso }
            : {}),
          expiresAtIso,
        },
      },
      200,
      [sessionCookie, csrfCookie],
    );
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const session = await requireUserSessionAsync(request, db, memState);
    const raw = await readJsonObject(request);
    const sessionId = typeof raw?.['sessionId'] === 'string' ? raw['sessionId'].trim() : '';
    const isSecureCookie = url.protocol === 'https:' || isProductionRuntimeEnv(process.env);
    const nowIso = new Date().toISOString();
    if (session !== null) {
      if (sessionId) {
        const target = memState.sessionRegistry.sessionsById.get(sessionId);
        if (
          target !== undefined &&
          (target.userId !== session.sub || target.organizationId !== session.organizationId)
        ) {
          return jsonResponse({ ok: false, error: 'forbidden_session_idor' }, 403);
        }
        if (typeof db?.revokeServerlessSessionById === 'function') {
          const dbRevoke = await db.revokeServerlessSessionById(
            sessionId,
            session.sub,
            session.organizationId,
            'user_single_logout',
          );
          if (dbRevoke.forbiddenIdor) {
            return jsonResponse({ ok: false, error: 'forbidden_session_idor' }, 403);
          }
        }
        if (target !== undefined) {
          revokeSingleSession(memState.sessionRegistry, sessionId, nowIso);
        }
      } else {
        revokeUserOrgSessionsLocal(
          memState.sessionRegistry,
          session.sub,
          session.organizationId,
          nowIso,
        );
        if (typeof db?.revokeServerlessUserOrgSessions === 'function') {
          await db.revokeServerlessUserOrgSessions(
            session.sub,
            session.organizationId,
            'user_revoke_all_devices',
          );
        }
      }
    }
    return jsonResponseWithCookies(
      { ok: true, loggedOut: true },
      200,
      [
        buildLogoutClearCookieHeader(SESSION_COOKIE_NAME, { secure: isSecureCookie }),
        buildClearCsrfCookieHeader(isSecureCookie),
      ],
    );
  }

  if (pathname === '/api/auth/sessions') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    if (method === 'GET') {
      if (typeof db?.listActiveServerlessUserSessions === 'function') {
        const dbActive = await db
          .listActiveServerlessUserSessions(session.sub, session.organizationId)
          .catch(() => []);
        for (const item of dbActive) {
          hydratePersistedSessionIntoRegistry(memState.sessionRegistry, item);
        }
      }
      const sessions = listActiveUserSessions(
        memState.sessionRegistry,
        session.sub,
        new Date().toISOString(),
      ).filter((item) => item.organizationId === session.organizationId);
      return jsonResponse({ ok: true, sessions });
    }
    if (method === 'DELETE') {
      const targetId = url.searchParams.get('sessionId')?.trim() ?? '';
      const nowIso = new Date().toISOString();
      if (targetId) {
        const target = memState.sessionRegistry.sessionsById.get(targetId);
        if (target !== undefined) {
          if (target.userId !== session.sub || target.organizationId !== session.organizationId) {
            return jsonResponse({ ok: false, error: 'forbidden_session_idor' }, 403);
          }
          const res = revokeSingleSession(memState.sessionRegistry, targetId, nowIso);
          if (typeof db?.revokeServerlessSessionById === 'function') {
            await db.revokeServerlessSessionById(
              targetId,
              session.sub,
              session.organizationId,
              'user_single_logout',
            );
          }
          return jsonResponse({ ok: true, revoked: res.revoked });
        }
        if (typeof db?.revokeServerlessSessionById === 'function') {
          const dbRevoke = await db.revokeServerlessSessionById(
            targetId,
            session.sub,
            session.organizationId,
            'user_single_logout',
          );
          if (!dbRevoke.found) {
            return jsonResponse({ ok: false, error: 'session_not_found' }, 404);
          }
          if (dbRevoke.forbiddenIdor) {
            return jsonResponse({ ok: false, error: 'forbidden_session_idor' }, 403);
          }
          return jsonResponse({ ok: true, revoked: dbRevoke.revoked });
        }
        return jsonResponse({ ok: false, error: 'session_not_found' }, 404);
      }
      const localCount = revokeUserOrgSessionsLocal(
        memState.sessionRegistry,
        session.sub,
        session.organizationId,
        nowIso,
      );
      const dbCount =
        typeof db?.revokeServerlessUserOrgSessions === 'function'
          ? await db.revokeServerlessUserOrgSessions(
              session.sub,
              session.organizationId,
              'user_revoke_all_devices',
            )
          : 0;
      return jsonResponse({ ok: true, revokedCount: Math.max(localCount, dbCount) });
    }
  }

  if (method === 'GET' && pathname === '/api/health/security-posture') {
    if (!(await isAuthorizedOperationalDiagnosticCaller(request, db, memState))) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const isProdEnv = isProductionRuntimeEnv(process.env);
    const posture = evaluateProductionSecurityPosture({
      nodeEnv: isProdEnv ? 'production' : 'development',
      authSecretLength: (process.env['ECBYTS_AUTH_SECRET'] ?? '').trim().length,
      selfIssuableRoles: isProdEnv ? ['analyst', 'viewer'] : ['analyst', 'technical_lead', 'viewer', 'owner'],
      supabaseUrlConfigured: Boolean(process.env['SUPABASE_URL']),
      turnstileConfigured: Boolean(process.env['TURNSTILE_SECRET_KEY']),
    });
    const authSecretStrong =
      !posture.blockingViolations.includes('PRODUCTION_AUTH_SECRET_TOO_SHORT') &&
      !posture.advisoryWarnings.includes('DEV_EPHEMERAL_SECRET_ACTIVE');
    return jsonResponse({
      ok: true,
      productionMode: posture.environment === 'production',
      authSecretStrong,
      posture,
      humanJudgmentRequiredForEnvOrHumanImpact: true,
      twoFactorStepUpSupported: true,
    });
  }

  if (method === 'GET' && pathname === '/api/auth/providers') {
    const bridges = resolveSupabaseAuthBridges(process.env);
    const googleNative = resolveNativeGoogleOAuthConfig(process.env);
    const oauthSet = new Set<'google' | 'github' | 'microsoft'>();
    if (googleNative !== null) {
      oauthSet.add('google');
    }
    const bridgeCapsPromises = bridges.map((cfg) => discoverSupabaseProviderCapabilities(cfg));
    const bridgeCapsList =
      googleNative !== null && bridgeCapsPromises.length > 0
        ? await Promise.race([
            Promise.all(bridgeCapsPromises),
            new Promise<
              readonly {
                readonly oauthProviders: readonly ('google' | 'github' | 'microsoft')[];
                readonly emailOtpEnabled: boolean;
                readonly passkeyEnabled: boolean;
              }[]
            >((resolve) => {
              const timer = setTimeout(() => resolve([]), 650);
              if (typeof timer === 'object' && timer !== null && 'unref' in timer && typeof timer.unref === 'function') {
                timer.unref();
              }
            }),
          ])
        : await Promise.all(bridgeCapsPromises);
    let anyEmailOtp = false;
    let anyPasskey = false;
    for (const caps of bridgeCapsList) {
      for (const p of caps.oauthProviders) oauthSet.add(p);
      if (caps.emailOtpEnabled) anyEmailOtp = true;
      if (caps.passkeyEnabled) anyPasskey = true;
    }
    const oauthProviders = (['google', 'github', 'microsoft'] as const).filter((p) =>
      oauthSet.has(p),
    );
    const magicLinkEnabled =
      isTransactionalEmailConfigured(process.env) || anyEmailOtp;
    return jsonResponse({
      ok: true,
      cloudAuthProvidersEnabled: oauthProviders.length > 0 || magicLinkEnabled,
      magicLinkEnabled,
      passkeyEnabled: anyPasskey,
      legacyAccountBridgeEnabled: bridges.length > 0,
      oauthProviders,
    });
  }

  if (method === 'GET' && pathname === '/api/auth/oauth/start') {
    const bridges = resolveSupabaseAuthBridges(process.env);
    const googleNative = resolveNativeGoogleOAuthConfig(process.env);
    const rawProv = (url.searchParams.get('provider') ?? '').trim().toLowerCase();
    const safeReturnTo = sanitizeRelativeReturnPath(url.searchParams.get('returnTo'));
    const pubOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim().replace(/\/+$/, '') || url.origin;

    if (rawProv === 'google' && googleNative !== null) {
      const codeVerifier = randomBytes(32).toString('base64url');
      const codeChallenge = createHash('sha256')
        .update(codeVerifier, 'utf8')
        .digest('base64url');
      const stateJti = randomBytes(16).toString('hex');
      const nonce = randomBytes(16).toString('hex');
      const nowSec = Math.floor(Date.now() / 1000);
      const pkceAnonJourneyId = sanitizeAnonJourneyId(url.searchParams.get('journey'));
      const pkceViewportBucket = sanitizeViewportBucket(url.searchParams.get('vp'));
      const pkceTermsVersion = (url.searchParams.get('termsVersionAccepted') ?? '')
        .replace(/[\r\n\0]/g, '')
        .trim()
        .slice(0, 80);
      const signedPkce = signShortAuxToken({
        kind: 'oauth_pkce_google',
        jti: stateJti,
        codeVerifier,
        nonce,
        returnTo: safeReturnTo,
        ...(pkceAnonJourneyId !== null ? { anonJourneyId: pkceAnonJourneyId } : {}),
        ...(pkceViewportBucket !== 'unknown' ? { viewportBucket: pkceViewportBucket } : {}),
        ...(pkceTermsVersion.length > 0 ? { termsVersionAccepted: pkceTermsVersion } : {}),
        iat: nowSec,
        exp: nowSec + 600,
      });
      const isHttps =
        url.protocol === 'https:' ||
        request.headers.get('x-forwarded-proto') === 'https' ||
        isProductionRuntimeEnv(process.env);
      const pkceCookie = buildHardenedSessionCookieHeader({
        name: OAUTH_PKCE_COOKIE_NAME,
        value: signedPkce,
        maxAgeSec: 600,
        sameSite: 'Lax',
        secure: isHttps,
      });
      const redirectUri = `${pubOrigin}/api/auth/oauth/google/callback`;
      const authParams = new URLSearchParams({
        client_id: googleNative.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state: stateJti,
        nonce,
        prompt: 'select_account',
      });
      const googleAuthEndpoint =
        (!isProductionRuntimeEnv(process.env)
          ? process.env['GOOGLE_AUTH_ENDPOINT_OVERRIDE']?.trim()
          : undefined) || 'https://accounts.google.com/o/oauth2/v2/auth';
      return new Response(null, {
        status: 302,
        headers: withSecurityHeaders({
          Location: `${googleAuthEndpoint}?${authParams.toString()}`,
          'Set-Cookie': pkceCookie,
          'Cache-Control': 'no-store',
        }),
      });
    }

    const supaProvider =
      rawProv === 'google'
        ? 'google'
        : rawProv === 'github'
          ? 'github'
          : rawProv === 'microsoft'
            ? 'azure'
            : null;
    if (supaProvider === null) {
      return jsonResponse({ ok: false, error: 'unsupported_oauth_provider' }, 400);
    }
    if (bridges.length === 0) {
      return jsonResponse(
        {
          ok: false,
          error: 'cloud_auth_not_configured',
          messagePtBr:
            'Login social aguarda ativação do provedor OAuth no ambiente de produção.',
        },
        503,
      );
    }
    const normalizedProv = rawProv as 'google' | 'github' | 'microsoft';
    // Prefer primary bridge if it enables the provider, else fall back to configured secondary/legacy bridge
    const orderedBridges = [
      ...bridges.filter((b) => !b.isLegacy),
      ...bridges.filter((b) => b.isLegacy),
    ];
    let targetSupaCfg: SupabaseAuthBridgeConfig | null = null;
    for (const candidate of orderedBridges) {
      const caps = await discoverSupabaseProviderCapabilities(candidate);
      if (caps.oauthProviders.includes(normalizedProv)) {
        targetSupaCfg = candidate;
        break;
      }
    }
    if (targetSupaCfg === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'oauth_provider_disabled',
          messagePtBr: `O provedor ${rawProv.toUpperCase()} ainda não está habilitado neste servidor.`,
        },
        503,
      );
    }
    const redirectTo = `${pubOrigin}${safeReturnTo}`;
    const targetAuthUrl = `${targetSupaCfg.url}/auth/v1/authorize?provider=${encodeURIComponent(supaProvider)}&redirect_to=${encodeURIComponent(redirectTo)}`;
    return new Response(null, {
      status: 302,
      headers: withSecurityHeaders({
        Location: targetAuthUrl,
        'Cache-Control': 'no-store',
      }),
    });
  }

  if (method === 'GET' && pathname === '/api/auth/oauth/google/callback') {
    const pubOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim().replace(/\/+$/, '') || url.origin;
    const isHttpsCb =
      url.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https' ||
      isProductionRuntimeEnv(process.env);
    const clearPkceCb = buildLogoutClearCookieHeader(OAUTH_PKCE_COOKIE_NAME, { secure: isHttpsCb });
    const redirectOauthError = (
      authErrorCode: 'oauth_cancelled' | 'oauth_failed',
      returnToPath?: string | null,
    ): Response => {
      const targetUrl = new URL(sanitizeRelativeReturnPath(returnToPath), pubOrigin);
      targetUrl.searchParams.set('auth_error', authErrorCode);
      const errHeaders = new Headers(
        withSecurityHeaders({
          Location: targetUrl.toString(),
          'Cache-Control': 'no-store',
        }),
      );
      errHeaders.append('Set-Cookie', clearPkceCb);
      return new Response(null, { status: 302, headers: errHeaders });
    };

    const googleNative = resolveNativeGoogleOAuthConfig(process.env);
    if (googleNative === null) {
      return redirectOauthError('oauth_failed');
    }
    const cookies = parseCookieHeader(request.headers.get('cookie'));
    const pkceCookieRaw = cookies.get(OAUTH_PKCE_COOKIE_NAME) ?? '';
    const verifiedPkce =
      pkceCookieRaw.length > 0 ? verifyShortAuxToken(pkceCookieRaw, 'oauth_pkce_google') : null;
    const googleErrorParam = (url.searchParams.get('error') ?? '').trim().toLowerCase();
    if (googleErrorParam.length > 0) {
      return redirectOauthError(
        googleErrorParam === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed',
        verifiedPkce?.returnTo,
      );
    }
    const code = (url.searchParams.get('code') ?? '').trim();
    const stateParam = (url.searchParams.get('state') ?? '').trim();
    if (
      code.length < 4 ||
      verifiedPkce === null ||
      typeof verifiedPkce.codeVerifier !== 'string' ||
      typeof verifiedPkce.nonce !== 'string'
    ) {
      return redirectOauthError('oauth_failed', verifiedPkce?.returnTo);
    }
    const stateA = Buffer.from(stateParam, 'utf8');
    const stateB = Buffer.from(verifiedPkce.jti, 'utf8');
    if (stateA.length !== stateB.length || !timingSafeEqual(stateA, stateB)) {
      return redirectOauthError('oauth_failed', verifiedPkce.returnTo);
    }

    const redirectUri = `${pubOrigin}/api/auth/oauth/google/callback`;
    const tokenEndpoint =
      (!isProductionRuntimeEnv(process.env)
        ? process.env['GOOGLE_TOKEN_ENDPOINT_OVERRIDE']?.trim()
        : undefined) || 'https://oauth2.googleapis.com/token';
    try {
      const tokenRes = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: googleNative.clientId,
          client_secret: googleNative.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: verifiedPkce.codeVerifier,
        }).toString(),
        signal: AbortSignal.timeout(6000),
      });
      if (!tokenRes.ok) {
        return redirectOauthError('oauth_failed', verifiedPkce.returnTo);
      }
      const tokenBody = (await tokenRes.json()) as { readonly id_token?: string };
      if (typeof tokenBody.id_token !== 'string' || tokenBody.id_token.length < 32) {
        return redirectOauthError('oauth_failed', verifiedPkce.returnTo);
      }
      const oidcCheck = await verifyGoogleOidcIdToken({
        idToken: tokenBody.id_token,
        expectedClientId: googleNative.clientId,
        expectedNonce: verifiedPkce.nonce,
        env: process.env,
      });
      if (!oidcCheck.ok) {
        return redirectOauthError('oauth_failed', verifiedPkce.returnTo);
      }

      const defaultGoogleOrgId = `org-ggl-${createHash('sha256').update(oidcCheck.sub, 'utf8').digest('hex').slice(0, 14)}`;
      const oauthJourneyId = sanitizeAnonJourneyId(verifiedPkce.anonJourneyId);
      const oauthViewportBucket = sanitizeViewportBucket(verifiedPkce.viewportBucket);
      const oauthUtmSource = extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
      const acctResolution = await persistOrResolvePasswordlessAccountAsync({
        email: oidcCheck.email,
        defaultOrganizationId: defaultGoogleOrgId,
        defaultRole: 'analyst',
        ...(verifiedPkce.termsVersionAccepted !== undefined
          ? { termsVersionAccepted: verifiedPkce.termsVersionAccepted }
          : {}),
        surfaceOrRoute: '/api/auth/oauth/google/callback',
        telemetryHttpStatus: 302,
        telemetryTarget: 'auth:oauth_google',
        anonJourneyId: oauthJourneyId,
        viewportBucket: oauthViewportBucket,
        utmSource: oauthUtmSource,
        request,
        db,
        memState,
      });
      if (!acctResolution.ok) {
        return jsonResponse(
          {
            ok: false,
            error: 'account_persistence_unavailable',
            messagePtBr:
              'Serviço de persistência de contas temporariamente indisponível. Tente novamente em instantes.',
          },
          503,
        );
      }
      const orgId = acctResolution.account.organizationId;
      const role: UserRole = acctResolution.account.role;
      const isNewOauthAccount = acctResolution.created;

      const nowMs = Date.now();
      const nowSec = Math.floor(nowMs / 1000);
      const nowIso = new Date(nowMs).toISOString();
      const isHttps = isHttpsCb;
      const clearPkce = clearPkceCb;

      const enrolledOauthMfa = await getServerUserMfaStateAsync(oidcCheck.email, orgId, db, memState);
      if (enrolledOauthMfa !== null) {
        const mfaPendingToken = signShortAuxToken({
          kind: 'mfa_pending_oauth',
          sub: oidcCheck.email,
          orgId,
          role,
          jti: randomBytes(16).toString('hex'),
          iat: nowSec,
          exp: nowSec + 300,
        });
        const mfaDestUrl = new URL(sanitizeRelativeReturnPath(verifiedPkce.returnTo), pubOrigin);
        mfaDestUrl.searchParams.set('mfaRequired', '1');
        mfaDestUrl.searchParams.set('mfaPendingToken', mfaPendingToken);
        const mfaHeaders = new Headers(
          withSecurityHeaders({
            Location: mfaDestUrl.toString(),
            'Cache-Control': 'no-store',
          }),
        );
        mfaHeaders.append('Set-Cookie', clearPkce);
        return new Response(null, { status: 302, headers: mfaHeaders });
      }

      const pair = await issueRotatingSessionPair(memState.sessionRegistry, {
        userId: oidcCheck.email,
        email: oidcCheck.email,
        organizationId: orgId,
        role,
        deviceLabel: 'Google OAuth 2.0 (PKCE)',
        ipHint: extractTrustedClientIp(request),
        nowIso,
        mfaVerifiedAtIso: null,
      });
      if (typeof db?.saveServerlessUserSession === 'function') {
        await db.saveServerlessUserSession({
          sessionId: pair.session.sessionId,
          familyId: pair.session.familyId,
          email: pair.session.email,
          organizationId: pair.session.organizationId,
          role: pair.session.role,
          refreshTokenHash: pair.session.refreshTokenHash,
          deviceLabel: pair.session.deviceLabel,
          ipHint: pair.session.ipHint,
          createdAtIso: pair.session.createdAtIso,
          lastSeenIso: pair.session.lastSeenIso,
          expiresAtIso: pair.session.expiresAtIso,
          familyAbsoluteExpiresAtIso: pair.session.familyAbsoluteExpiresAtIso,
          rotatedAtIso: pair.session.rotatedAtIso,
          revokedAtIso: pair.session.revokedAtIso,
          revokedReason: pair.session.revokedReason,
          mfaVerifiedAtIso: pair.session.mfaVerifiedAtIso,
        });
      }
      const signedToken = issueSignedToken({
        kind: 'user_session',
        sub: oidcCheck.email,
        organizationId: orgId,
        role,
        sid: pair.session.sessionId,
        fid: pair.session.familyId,
        issuedAtSec: nowSec,
        expiresAtSec: nowSec + DEFAULT_SESSION_TTL_SECONDS,
      });
      const csrfToken = generateCsrfToken(32);
      const safeDestUrl = new URL(sanitizeRelativeReturnPath(verifiedPkce.returnTo), pubOrigin);
      if (isNewOauthAccount) {
        safeDestUrl.searchParams.set('auth_signup', 'google');
      }
      const safeDest = safeDestUrl.toString();
      const headers = new Headers(
        withSecurityHeaders({
          Location: safeDest,
          'Cache-Control': 'no-store',
        }),
      );
      headers.append(
        'Set-Cookie',
        buildHardenedSessionCookieHeader({
          name: SESSION_COOKIE_NAME,
          value: signedToken,
          maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
          sameSite: 'Lax',
          secure: isHttps,
        }),
      );
      headers.append(
        'Set-Cookie',
        buildCsrfReadableCookieHeader(csrfToken, DEFAULT_SESSION_TTL_SECONDS, isHttps),
      );
      headers.append('Set-Cookie', clearPkce);
      return new Response(null, { status: 302, headers });
    } catch {
      return redirectOauthError('oauth_failed', verifiedPkce.returnTo);
    }
  }

  if (method === 'POST' && pathname === '/api/auth/magic-link') {
    const clientIpHint = extractTrustedClientIp(request);
    const magicRateIpKey = `magic_req_ip:${clientIpHint}`;
    const nowMs = Date.now();
    const raw = await readJsonObject(request);
    const emailRaw = typeof raw?.['email'] === 'string' ? normalizeEmail(raw['email']) : '';
    if (!isValidEmail(emailRaw)) {
      return jsonResponse({ ok: false, error: 'invalid_email' }, 400);
    }
    enforceRateLimitStoreBounds();
    const rateEval = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: magicRateIpKey,
      accountKey: `magic:${emailRaw}`,
      nowMs,
    });
    if (!rateEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: rateEval.retryAfterSeconds,
          messagePtBr: 'Muitas solicitações seguidas. Aguarde antes de pedir outro Link Mágico.',
        },
        429,
        { 'Retry-After': String(rateEval.retryAfterSeconds) },
      );
    }
    recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: magicRateIpKey,
      accountKey: `magic:${emailRaw}`,
      succeeded: false,
      nowMs,
    });

    const pubOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim().replace(/\/+$/, '') || url.origin;
    const rawMagicReturnTo =
      typeof raw?.['returnTo'] === 'string' ? sanitizeRelativeReturnPath(raw['returnTo']) : '/app';
    const safeMagicReturnTo = rawMagicReturnTo.startsWith('/app') ? rawMagicReturnTo : '/app';
    const magicTermsVersion =
      typeof raw?.['termsVersionAccepted'] === 'string'
        ? raw['termsVersionAccepted'].replace(/[\r\n\0]/g, '').trim().slice(0, 80)
        : '';
    if (isTransactionalEmailConfigured(process.env)) {
      const nowSec = Math.floor(nowMs / 1000);
      const jti = randomBytes(16).toString('hex');
      const magicToken = signShortAuxToken({
        kind: 'magic_link',
        sub: emailRaw,
        jti,
        ...(magicTermsVersion.length > 0 ? { termsVersionAccepted: magicTermsVersion } : {}),
        iat: nowSec,
        exp: nowSec + 900,
      });
      const verifyDestUrl = new URL(safeMagicReturnTo, pubOrigin);
      verifyDestUrl.searchParams.set('magicToken', magicToken);
      const verifyUrl = verifyDestUrl.toString();
      const sendRes = await dispatchTransactionalEmail({
        to: emailRaw,
        subject: 'Ecbyts · Seu Link Mágico de acesso único',
        textBody:
          `Olá!\n\n` +
          `Clique no link abaixo e confirme no botão da tela para entrar na sua conta Ecbyts (uso único, válido por 15 minutos):\n` +
          `${verifyUrl}\n\n` +
          `Se você não solicitou este acesso, ignore esta mensagem com segurança.\n\nECBYTS LTDA`,
      });
      if (!sendRes.ok) {
        return jsonResponse(
          {
            ok: false,
            error: 'magic_link_dispatch_failed',
            messagePtBr:
              'Não foi possível enviar o Link Mágico agora. Tente novamente em instantes ou entre com e-mail e senha.',
          },
          502,
        );
      }
      return jsonResponse({
        ok: true,
        mode: 'resend_magic_link',
        messagePtBr:
          'Solicitação processada: se o endereço for válido, você receberá o Link Mágico em instantes.',
      });
    }

    const supaCfg = resolveSupabasePublicAuthConfig(process.env);
    if (supaCfg === null) {
      return jsonResponse({ ok: false, error: 'cloud_auth_not_configured' }, 503);
    }
    let otpResp: Response;
    try {
      otpResp = await fetch(`${supaCfg.url}/auth/v1/otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supaCfg.anonKey,
        },
        body: JSON.stringify({
          email: emailRaw,
          create_user: true,
          email_redirect_to: new URL(safeMagicReturnTo, pubOrigin).toString(),
        }),
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      return jsonResponse(
        {
          ok: false,
          error: 'magic_link_dispatch_failed',
          messagePtBr:
            'Não foi possível enviar o Link Mágico agora. Tente novamente em instantes ou entre com e-mail e senha.',
        },
        502,
      );
    }
    if (!otpResp.ok) {
      return jsonResponse(
        {
          ok: false,
          error: 'magic_link_dispatch_failed',
          messagePtBr:
            'Não foi possível enviar o Link Mágico agora. Tente novamente em instantes ou entre com e-mail e senha.',
        },
        502,
      );
    }
    return jsonResponse({
      ok: true,
      mode: 'supabase_otp',
      messagePtBr:
        'Solicitação processada: se o endereço for válido, você receberá o Link Mágico em instantes.',
    });
  }

  if (method === 'POST' && pathname === '/api/auth/magic-link/verify') {
    const clientIpHint = extractTrustedClientIp(request);
    const nowMs = Date.now();
    enforceRateLimitStoreBounds();
    const ipLock = evaluateLoginRateLimit(SERVER_LOGIN_RATE_LIMIT_STORE, {
      ipKey: clientIpHint,
      accountKey: 'magic_verify',
      nowMs,
    });
    if (!ipLock.allowed) {
      return jsonResponse(
        { ok: false, error: 'rate_limited', retryAfterSec: ipLock.retryAfterSeconds },
        429,
        { 'Retry-After': String(ipLock.retryAfterSeconds) },
      );
    }
    const raw = await readJsonObject(request);
    const magicToken = typeof raw?.['magicToken'] === 'string' ? raw['magicToken'].trim() : '';
    const mfaPendingToken =
      typeof raw?.['mfaPendingToken'] === 'string' ? raw['mfaPendingToken'].trim() : '';
    const rawTotpCode = typeof raw?.['totpCode'] === 'string' ? raw['totpCode'].trim() : '';

    const verified =
      magicToken.length >= 24
        ? verifyShortAuxToken(magicToken, 'magic_link')
        : mfaPendingToken.length >= 24
          ? verifyShortAuxToken(mfaPendingToken, 'mfa_pending_oauth')
          : null;
    if (verified === null || typeof verified.sub !== 'string' || !isValidEmail(verified.sub)) {
      recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
        ipKey: clientIpHint,
        accountKey: 'magic_verify',
        succeeded: false,
        nowMs,
      });
      return jsonResponse({ ok: false, error: 'invalid_or_expired_magic_link' }, 401);
    }

    const jtiHashHex = createHash('sha256').update(verified.jti, 'utf8').digest('hex');
    const jtiDedupeKey = `magic_link_jti:${jtiHashHex}`;
    if (CONSUMED_MAGIC_LINK_JTIS.has(jtiDedupeKey)) {
      recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
        ipKey: clientIpHint,
        accountKey: 'magic_verify',
        succeeded: false,
        nowMs,
      });
      return jsonResponse({ ok: false, error: 'magic_link_already_consumed' }, 401);
    }

    const verifiedEmail = normalizeEmail(verified.sub);
    const existingAcct = await resolveRegisteredAccountAsync(verifiedEmail, db, memState);
    const orgId =
      existingAcct?.organizationId ??
      verified.orgId ??
      `org-ml-${createHash('sha256').update(verifiedEmail, 'utf8').digest('hex').slice(0, 14)}`;
    const role: UserRole = existingAcct?.role ?? verified.role ?? 'analyst';

    // BE1-02: Enforce 2FA BEFORE consuming the one-time token so users can supply their 6-digit TOTP.
    let mfaVerifiedAtIso: string | null = null;
    const enrolledMagicMfa = await getServerUserMfaStateAsync(verifiedEmail, orgId, db, memState);
    if (enrolledMagicMfa !== null) {
      if (rawTotpCode.length === 0) {
        return jsonResponse(
          {
            ok: false,
            mfaRequired: true,
            error: 'mfa_totp_required',
            email: verifiedEmail,
            messagePtBr:
              'Sua conta possui proteção 2FA ativa. Informe o código de 6 dígitos do aplicativo autenticador para concluir o acesso.',
          },
          401,
        );
      }
      const totpCheck = await verifyTotpCode({
        secretBase32: enrolledMagicMfa.mfaSecretBase32,
        code: rawTotpCode,
        timestampMs: nowMs,
        lastAcceptedStep: enrolledMagicMfa.mfaLastAcceptedStep ?? null,
      });
      if (!totpCheck.valid) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: verifiedEmail,
          succeeded: false,
          nowMs,
        });
        return jsonResponse(
          {
            ok: false,
            mfaRequired: true,
            error: totpCheck.reason === 'REPLAYED_TIME_STEP' ? 'totp_replayed' : 'invalid_credentials',
            messagePtBr: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
          },
          401,
        );
      }
      await setServerUserMfaStateAsync(
        verifiedEmail,
        orgId,
        {
          mfaSecretBase32: enrolledMagicMfa.mfaSecretBase32,
          ...(totpCheck.nextLastAcceptedStep !== null
            ? { mfaLastAcceptedStep: totpCheck.nextLastAcceptedStep }
            : {}),
        },
        db,
        memState,
      );
      mfaVerifiedAtIso = new Date(nowMs).toISOString();
    }

    if (typeof db?.consumeServerlessOneTimeToken === 'function') {
      let atomicClaimed: boolean;
      try {
        atomicClaimed = await db.consumeServerlessOneTimeToken(
          jtiHashHex,
          'magic_link',
          new Date(verified.exp * 1000).toISOString(),
        );
      } catch {
        return jsonResponse(
          {
            ok: false,
            error: 'account_persistence_unavailable',
            messagePtBr:
              'Serviço de persistência de contas temporariamente indisponível. Tente novamente em instantes.',
          },
          503,
        );
      }
      if (!atomicClaimed) {
        recordLoginAttempt(SERVER_LOGIN_RATE_LIMIT_STORE, {
          ipKey: clientIpHint,
          accountKey: 'magic_verify',
          succeeded: false,
          nowMs,
        });
        return jsonResponse({ ok: false, error: 'magic_link_already_consumed' }, 401);
      }
    }

    const verifyTermsVersion =
      typeof raw?.['termsVersionAccepted'] === 'string' &&
      raw['termsVersionAccepted'].trim().length > 0
        ? raw['termsVersionAccepted'].trim().slice(0, 80)
        : verified.termsVersionAccepted;
    const mlUtmSource = extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
    const magicAcctResolution = await persistOrResolvePasswordlessAccountAsync({
      email: verifiedEmail,
      defaultOrganizationId: orgId,
      defaultRole: role,
      ...(verifyTermsVersion !== undefined ? { termsVersionAccepted: verifyTermsVersion } : {}),
      surfaceOrRoute: '/api/auth/magic-link/verify',
      telemetryHttpStatus: 200,
      telemetryTarget: 'auth:magic_link',
      utmSource: mlUtmSource,
      request,
      db,
      memState,
    });
    if (!magicAcctResolution.ok) {
      return jsonResponse(
        {
          ok: false,
          error: 'account_persistence_unavailable',
          messagePtBr:
            'Serviço de persistência de contas temporariamente indisponível. Tente novamente em instantes.',
        },
        503,
      );
    }
    if (CONSUMED_MAGIC_LINK_JTIS.size >= 4096) {
      const oldest = CONSUMED_MAGIC_LINK_JTIS.values().next().value;
      if (oldest !== undefined) CONSUMED_MAGIC_LINK_JTIS.delete(oldest);
    }
    CONSUMED_MAGIC_LINK_JTIS.add(jtiDedupeKey);
    const resolvedMagicOrgId = magicAcctResolution.account.organizationId;
    const resolvedMagicRole: UserRole = magicAcctResolution.account.role;
    const isNewMagicAccount = magicAcctResolution.created;

    const nowSec = Math.floor(nowMs / 1000);
    const nowIso = new Date(nowMs).toISOString();
    const pair = await issueRotatingSessionPair(memState.sessionRegistry, {
      userId: verifiedEmail,
      email: verifiedEmail,
      organizationId: resolvedMagicOrgId,
      role: resolvedMagicRole,
      deviceLabel: 'Link Mágico (E-mail Verificado)',
      ipHint: clientIpHint,
      nowIso,
      mfaVerifiedAtIso,
    });
    if (typeof db?.saveServerlessUserSession === 'function') {
      await db.saveServerlessUserSession({
        sessionId: pair.session.sessionId,
        familyId: pair.session.familyId,
        email: pair.session.email,
        organizationId: pair.session.organizationId,
        role: pair.session.role,
        refreshTokenHash: pair.session.refreshTokenHash,
        deviceLabel: pair.session.deviceLabel,
        ipHint: pair.session.ipHint,
        createdAtIso: pair.session.createdAtIso,
        lastSeenIso: pair.session.lastSeenIso,
        expiresAtIso: pair.session.expiresAtIso,
        familyAbsoluteExpiresAtIso: pair.session.familyAbsoluteExpiresAtIso,
        rotatedAtIso: pair.session.rotatedAtIso,
        revokedAtIso: pair.session.revokedAtIso,
        revokedReason: pair.session.revokedReason,
        mfaVerifiedAtIso: pair.session.mfaVerifiedAtIso,
      });
    }
    const signedToken = issueSignedToken({
      kind: 'user_session',
      sub: verifiedEmail,
      organizationId: resolvedMagicOrgId,
      role: resolvedMagicRole,
      sid: pair.session.sessionId,
      fid: pair.session.familyId,
      ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
      issuedAtSec: nowSec,
      expiresAtSec: nowSec + DEFAULT_SESSION_TTL_SECONDS,
    });
    const isHttps =
      url.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https' ||
      isProductionRuntimeEnv(process.env);
    const csrfToken = generateCsrfToken(32);
    return jsonResponseWithCookies(
      {
        ok: true,
        isNewAccount: isNewMagicAccount,
        token: signedToken,
        refreshToken: pair.refreshToken,
        csrfToken,
        ...(magicAcctResolution.legalTermsReceipt !== null
          ? {
              legalConsentIds: magicAcctResolution.legalTermsReceipt.consentIds,
              legalPolicyVersion: magicAcctResolution.legalTermsReceipt.policyVersion,
            }
          : {}),
        session: {
          sessionId: pair.session.sessionId,
          email: verifiedEmail,
          organizationId: resolvedMagicOrgId,
          role: resolvedMagicRole,
          issuedAtIso: nowIso,
          ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
        },
      },
      200,
      [
        buildHardenedSessionCookieHeader({
          name: SESSION_COOKIE_NAME,
          value: signedToken,
          maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
          sameSite: 'Lax',
          secure: isHttps,
        }),
        buildCsrfReadableCookieHeader(csrfToken, DEFAULT_SESSION_TTL_SECONDS, isHttps),
      ],
    );
  }

  if (method === 'POST' && pathname === '/api/auth/supabase-exchange') {
    const bridges = resolveSupabaseAuthBridges(process.env);
    const raw = await readJsonObject(request);
    const accessToken =
      typeof raw?.['accessToken'] === 'string' ? raw['accessToken'].trim() : '';
    const rawTotpCode =
      typeof raw?.['totpCode'] === 'string' ? raw['totpCode'].trim() : '';
    if (accessToken.length < 20 || accessToken.length > 8192) {
      return jsonResponse({ ok: false, error: 'invalid_access_token' }, 400);
    }
    if (bridges.length === 0) {
      return jsonResponse({ ok: false, error: 'cloud_auth_not_configured' }, 503);
    }
    try {
      const orderedBridges = [
        ...bridges.filter((b) => !b.isLegacy),
        ...bridges.filter((b) => b.isLegacy),
      ];
      let matchedCfg: SupabaseAuthBridgeConfig | null = null;
      let userBody: {
        readonly id?: string;
        readonly email?: string;
        readonly app_metadata?: Record<string, unknown>;
      } | null = null;
      for (const candidate of orderedBridges) {
        try {
          const userRes = await fetch(`${candidate.url}/auth/v1/user`, {
            method: 'GET',
            headers: {
              apikey: candidate.anonKey,
              Authorization: `Bearer ${accessToken}`,
            },
            signal: AbortSignal.timeout(6000),
          });
          if (userRes.ok) {
            userBody = (await userRes.json()) as {
              readonly id?: string;
              readonly email?: string;
              readonly app_metadata?: Record<string, unknown>;
            };
            matchedCfg = candidate;
            break;
          }
        } catch {
          // Try next configured Supabase bridge
        }
      }
      if (matchedCfg === null || userBody === null) {
        return jsonResponse({ ok: false, error: 'invalid_supabase_token' }, 401);
      }
      const supaEmail =
        typeof userBody.email === 'string' ? normalizeEmail(userBody.email) : '';
      const supaId = typeof userBody.id === 'string' ? userBody.id.trim() : '';
      if (!isValidEmail(supaEmail) || supaId.length < 8) {
        return jsonResponse({ ok: false, error: 'invalid_supabase_user' }, 401);
      }
      const existingAcct = await resolveRegisteredAccountAsync(supaEmail, db, memState);
      const appMeta = userBody.app_metadata ?? {};
      const metaOrg =
        typeof appMeta['workspace_id'] === 'string'
          ? appMeta['workspace_id'].trim().toLowerCase()
          : typeof appMeta['organization_id'] === 'string'
            ? appMeta['organization_id'].trim().toLowerCase()
            : '';
      const fallbackOrg = `org-supa-${supaId.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 16)}`;
      const orgId =
        existingAcct?.organizationId ??
        (metaOrg.length > 0 && isValidOrganizationId(metaOrg) ? metaOrg : fallbackOrg);
      const rawMetaRole =
        typeof appMeta['actor_role'] === 'string'
          ? appMeta['actor_role'].trim()
          : typeof appMeta['role'] === 'string'
            ? appMeta['role'].trim()
            : '';
      const candidateRole: UserRole = isValidUserRole(rawMetaRole) ? rawMetaRole : 'analyst';
      const role: UserRole =
        existingAcct?.role ??
        (isProductionRuntimeEnv(process.env) && !isProductionSelfIssuableRole(candidateRole)
          ? 'analyst'
          : candidateRole);

      const nowMs = Date.now();
      const nowSec = Math.floor(nowMs / 1000);
      const nowIso = new Date(nowMs).toISOString();

      const supaTermsVersion =
        typeof raw?.['termsVersionAccepted'] === 'string' &&
        raw['termsVersionAccepted'].trim().length > 0
          ? raw['termsVersionAccepted'].trim().slice(0, 80)
          : undefined;
      const supaUtmSource = extractUtmSourceFromCookieHeader(request.headers.get('cookie'));
      const supaAcctResolution = await persistOrResolvePasswordlessAccountAsync({
        email: supaEmail,
        defaultOrganizationId: orgId,
        defaultRole: role,
        ...(supaTermsVersion !== undefined ? { termsVersionAccepted: supaTermsVersion } : {}),
        surfaceOrRoute: '/api/auth/supabase-exchange',
        telemetryHttpStatus: 200,
        telemetryTarget: 'auth:oauth_supabase',
        utmSource: supaUtmSource,
        request,
        db,
        memState,
      });
      if (!supaAcctResolution.ok) {
        return jsonResponse(
          {
            ok: false,
            error: 'account_persistence_unavailable',
            messagePtBr:
              'Serviço de persistência de contas temporariamente indisponível. Tente novamente em instantes.',
          },
          503,
        );
      }
      const isNewSupaAccount = supaAcctResolution.created;

      let mfaVerifiedAtIso: string | null = null;
      const enrolledSupaMfa = await getServerUserMfaStateAsync(supaEmail, orgId, db, memState);
      if (enrolledSupaMfa !== null) {
        if (rawTotpCode.length === 0) {
          return jsonResponse(
            {
              ok: false,
              mfaRequired: true,
              error: 'mfa_totp_required',
              email: supaEmail,
              messagePtBr:
                'Sua conta possui proteção 2FA ativa. Informe o código de 6 dígitos do aplicativo autenticador.',
            },
            401,
          );
        }
        const totpCheck = await verifyTotpCode({
          secretBase32: enrolledSupaMfa.mfaSecretBase32,
          code: rawTotpCode,
          timestampMs: nowMs,
          lastAcceptedStep: enrolledSupaMfa.mfaLastAcceptedStep ?? null,
        });
        if (!totpCheck.valid) {
          return jsonResponse(
            {
              ok: false,
              mfaRequired: true,
              error: totpCheck.reason === 'REPLAYED_TIME_STEP' ? 'totp_replayed' : 'invalid_credentials',
              messagePtBr: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
            },
            401,
          );
        }
        await setServerUserMfaStateAsync(
          supaEmail,
          orgId,
          {
            mfaSecretBase32: enrolledSupaMfa.mfaSecretBase32,
            ...(totpCheck.nextLastAcceptedStep !== null
              ? { mfaLastAcceptedStep: totpCheck.nextLastAcceptedStep }
              : {}),
          },
          db,
          memState,
        );
        mfaVerifiedAtIso = nowIso;
      }

      // PLN-55 / DEC-38: RLS-scoped fail-open import of legacy 3D models using STRICTLY the user's own Bearer JWT + anonKey (ZERO service-role key).
      let legacyModelsFoundCount = 0;
      let legacyModelsImportedCount = 0;
      const legacyCfg = matchedCfg.isLegacy
        ? matchedCfg
        : bridges.find((b) => b.isLegacy) ?? null;
      if (legacyCfg !== null && typeof db?.saveProject === 'function') {
        try {
          const legacyModelsUrl =
            `${legacyCfg.url}/rest/v1/models` +
            '?select=id,name,description,model_data,element_count,campaign_count,updated_at' +
            '&deleted_at=is.null&order=updated_at.desc&limit=25';
          const modelsRes = await fetch(legacyModelsUrl, {
            method: 'GET',
            headers: {
              apikey: legacyCfg.anonKey,
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(4500),
          });
          if (modelsRes.ok) {
            const rowsPayload = (await modelsRes.json()) as unknown;
            if (Array.isArray(rowsPayload)) {
              legacyModelsFoundCount = rowsPayload.length;
              for (const rawRow of rowsPayload) {
                if (typeof rawRow !== 'object' || rawRow === null) continue;
                const snap = convertLegacySupabaseModelToTwinSnapshot(
                  rawRow as LegacySupabaseModelRow,
                  nowIso,
                );
                if (snap === null) continue;
                const existingSnap =
                  typeof db.getProject === 'function'
                    ? await db.getProject(snap.projectId, orgId).catch(() => null)
                    : null;
                if (shouldImportLegacySnapshot(existingSnap, snap)) {
                  await db.saveProject(snap, supaEmail, orgId);
                  legacyModelsImportedCount += 1;
                }
              }
            }
          }
        } catch {
          // Fail-open: never block user login if legacy PostgREST times out or is unreachable
        }
      }

      const pair = await issueRotatingSessionPair(memState.sessionRegistry, {
        userId: supaEmail,
        email: supaEmail,
        organizationId: orgId,
        role,
        deviceLabel: 'Supabase OAuth / Magic Link',
        ipHint: extractTrustedClientIp(request),
        nowIso,
        mfaVerifiedAtIso,
      });
      if (typeof db?.saveServerlessUserSession === 'function') {
        await db.saveServerlessUserSession({
          sessionId: pair.session.sessionId,
          familyId: pair.session.familyId,
          email: pair.session.email,
          organizationId: pair.session.organizationId,
          role: pair.session.role,
          refreshTokenHash: pair.session.refreshTokenHash,
          deviceLabel: pair.session.deviceLabel,
          ipHint: pair.session.ipHint,
          createdAtIso: pair.session.createdAtIso,
          lastSeenIso: pair.session.lastSeenIso,
          expiresAtIso: pair.session.expiresAtIso,
          familyAbsoluteExpiresAtIso: pair.session.familyAbsoluteExpiresAtIso,
          rotatedAtIso: pair.session.rotatedAtIso,
          revokedAtIso: pair.session.revokedAtIso,
          revokedReason: pair.session.revokedReason,
          mfaVerifiedAtIso: pair.session.mfaVerifiedAtIso,
        });
      }
      const signedToken = issueSignedToken({
        kind: 'user_session',
        sub: supaEmail,
        organizationId: orgId,
        role,
        sid: pair.session.sessionId,
        fid: pair.session.familyId,
        ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
        issuedAtSec: nowSec,
        expiresAtSec: nowSec + DEFAULT_SESSION_TTL_SECONDS,
      });
      const isHttps =
        url.protocol === 'https:' ||
        request.headers.get('x-forwarded-proto') === 'https' ||
        isProductionRuntimeEnv(process.env);
      const csrfToken = generateCsrfToken(32);
      return jsonResponseWithCookies(
        {
          ok: true,
          isNewAccount: isNewSupaAccount,
          token: signedToken,
          refreshToken: pair.refreshToken,
          csrfToken,
          legacyModelsFoundCount,
          legacyModelsImportedCount,
          session: {
            sessionId: pair.session.sessionId,
            email: supaEmail,
            organizationId: orgId,
            role,
            issuedAtIso: nowIso,
            ...(mfaVerifiedAtIso !== null ? { mfaVerifiedAtIso } : {}),
          },
        },
        200,
        [
          buildHardenedSessionCookieHeader({
            name: SESSION_COOKIE_NAME,
            value: signedToken,
            maxAgeSec: DEFAULT_SESSION_TTL_SECONDS,
            sameSite: 'Lax',
            secure: isHttps,
          }),
          buildCsrfReadableCookieHeader(csrfToken, DEFAULT_SESSION_TTL_SECONDS, isHttps),
        ],
      );
    } catch {
      return jsonResponse({ ok: false, error: 'supabase_exchange_failed' }, 502);
    }
  }

  if (method === 'GET' && (pathname === '/api/auth/me' || pathname === '/api/auth/session')) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      if (url.searchParams.get('silent') === '1') {
        return jsonResponse({ ok: false, authenticated: false }, 200);
      }
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const { stepUpVerifiedAtIso } = await resolveServerStepUpStateAsync(session, db, memState);
    const cleanMeEmail = normalizeEmail(session.sub);
    const meProfKey = `${session.organizationId}::${cleanMeEmail}`;
    const meProfile =
      (typeof db?.getProfessionalProfile === 'function'
        ? await db.getProfessionalProfile(cleanMeEmail, session.organizationId).catch(() => null)
        : null) ?? memState.professionalProfiles.get(meProfKey) ?? null;
    const meLegalConsent = await resolveServerLegalTermsConsent(
      session.organizationId,
      cleanMeEmail,
      db,
    );
    const reqCookies = parseCookieHeader(request.headers.get('cookie'));
    const existingCsrf = reqCookies.get(CSRF_COOKIE_NAME)?.trim() ?? '';
    const ensuredCsrf = existingCsrf.length >= 16 ? existingCsrf : generateCsrfToken(32);
    const isSecureCookie =
      url.protocol === 'https:' ||
      request.headers.get('x-forwarded-proto') === 'https' ||
      isProductionRuntimeEnv(process.env);
    const extraCookies =
      existingCsrf.length >= 16
        ? []
        : [buildCsrfReadableCookieHeader(ensuredCsrf, DEFAULT_SESSION_TTL_SECONDS, isSecureCookie)];

    return jsonResponseWithCookies(
      {
        ok: true,
        csrfToken: ensuredCsrf,
        session: {
          ...(session.sid !== undefined ? { sessionId: session.sid } : {}),
          email: session.sub,
          organizationId: session.organizationId,
          role: session.role,
          ...(meProfile?.displayName ? { displayName: meProfile.displayName } : {}),
          legalTermsAccepted: meLegalConsent.accepted,
          ...(stepUpVerifiedAtIso !== null ? { mfaVerifiedAtIso: stepUpVerifiedAtIso } : {}),
          issuedAtIso: new Date(session.issuedAtSec * 1000).toISOString(),
          expiresAtIso: new Date(session.expiresAtSec * 1000).toISOString(),
        },
      },
      200,
      extraCookies,
    );
  }

  if (pathname === '/api/consent/legal-terms' && (method === 'GET' || method === 'POST')) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    if (method === 'GET') {
      const status = await resolveServerLegalTermsConsent(
        session.organizationId,
        session.sub,
        db,
      );
      return jsonResponse({
        ok: true,
        termsOfService: status.termsOfService,
        privacyPolicy: status.privacyPolicy,
        accepted: status.accepted,
        policyVersion: status.policyVersion,
        recordedAtIso: status.recordedAtIso,
      });
    }
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const rawDecision = String(bodyRes.data['decision'] ?? 'granted').trim().toLowerCase();
    const decision: 'granted' | 'revoked' | null =
      rawDecision === 'granted'
        ? 'granted'
        : rawDecision === 'revoked' || rawDecision === 'denied'
          ? 'revoked'
          : null;
    if (decision === null) {
      return jsonResponse({ ok: false, error: 'invalid_consent_decision' }, 400);
    }
    const rawPolicyVersion =
      typeof bodyRes.data['policyVersion'] === 'string'
        ? bodyRes.data['policyVersion']
        : undefined;
    const saved = await recordServerLegalTermsConsent({
      workspaceId: session.organizationId,
      subjectIdentifier: session.sub,
      decision,
      ...(rawPolicyVersion !== undefined ? { policyVersion: rawPolicyVersion } : {}),
      request,
      db,
    });
    return jsonResponse(
      {
        ok: true,
        persistedInLedger: true,
        persistedInDb: saved.persistedInDb,
        termsOfService: decision,
        privacyPolicy: decision,
        accepted: decision === 'granted',
        policyVersion: saved.policyVersion,
        consentIds: saved.consentIds,
        recordedAtIso: saved.recordedAtIso,
      },
      201,
    );
  }

  if (method === 'GET' && pathname === '/api/auth/mcp-token') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }

    const byJti = new Map<
      string,
      {
        readonly jti: string;
        readonly agentId: string;
        readonly issuedByEmail: string;
        readonly organizationId: string;
        readonly createdAtIso: string;
        readonly expiresAtIso: string;
        readonly revokedAtIso: string | null;
        readonly revokedReason: string | null;
      }
    >();

    if (typeof db?.listServerlessMcpTokens === 'function') {
      const dbRows = await db.listServerlessMcpTokens(session.organizationId).catch(() => []);
      for (const row of dbRows) {
        const jti = row.sessionId.startsWith('mcp_tok:')
          ? row.sessionId.slice('mcp_tok:'.length)
          : row.sessionId;
        if (jti.startsWith('ocode-')) {
          continue;
        }
        const agentId = row.familyId.startsWith('mcp_agent:')
          ? row.familyId.slice('mcp_agent:'.length)
          : row.deviceLabel.replace(/^MCP Agent:\s*/i, '');
        byJti.set(jti, {
          jti,
          agentId,
          issuedByEmail: row.email,
          organizationId: row.organizationId,
          createdAtIso: row.createdAtIso,
          expiresAtIso: row.expiresAtIso,
          revokedAtIso: row.revokedAtIso,
          revokedReason: row.revokedReason,
        });
      }
    }

    for (const [jti, rec] of memState.mcpTokensByKey.entries()) {
      if (rec.organizationId !== session.organizationId) continue;
      if (!byJti.has(jti)) {
        byJti.set(jti, {
          jti: rec.jti,
          agentId: rec.agentId,
          issuedByEmail: rec.issuedByEmail,
          organizationId: rec.organizationId,
          createdAtIso: rec.issuedAtIso,
          expiresAtIso: rec.expiresAtIso,
          revokedAtIso: memState.revokedMcpTokenKeys.has(jti)
            ? (rec.revokedAtIso ?? new Date().toISOString())
            : rec.revokedAtIso,
          revokedReason: rec.revokedReason,
        });
      }
    }

    return jsonResponse({
      ok: true,
      organizationId: session.organizationId,
      tokens: Array.from(byJti.values()),
    });
  }

  if (method === 'POST' && pathname === '/api/auth/mcp-token') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }

    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse({ ok: false, error: 'invalid_mcp_token_request' }, 400);
    }

    const agentId = typeof raw['agentId'] === 'string' ? raw['agentId'].trim() : '';
    const scopesRaw = raw['scopes'];
    if (!isValidAgentId(agentId) || !Array.isArray(scopesRaw) || scopesRaw.length === 0) {
      return jsonResponse({ ok: false, error: 'invalid_mcp_token_request' }, 400);
    }

    const requestedScopes: McpPrivilegeScope[] = [];
    const seenScopes = new Set<McpPrivilegeScope>();
    for (const candidate of scopesRaw) {
      if (!isValidMcpPrivilegeScope(candidate)) {
        return jsonResponse({ ok: false, error: 'invalid_mcp_scope' }, 400);
      }
      if (!seenScopes.has(candidate)) {
        seenScopes.add(candidate);
        requestedScopes.push(candidate);
      }
    }

    const allowedScopes = getAllowedMcpScopesForRole(session.role);
    const allowedSet = new Set<McpPrivilegeScope>(allowedScopes);
    const forbiddenScopes = requestedScopes.filter((scope) => !allowedSet.has(scope));
    if (forbiddenScopes.length > 0) {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_mcp_scope_grant',
          role: session.role,
          forbiddenScopes,
          allowedScopes,
        },
        403,
      );
    }

    const issuedAtSec = Math.floor(Date.now() / 1000);
    const expiresAtSec = issuedAtSec + DEFAULT_MCP_TOKEN_TTL_SECONDS;
    const jti = `mcp-${randomBytes(12).toString('hex')}`;
    const payload: McpTokenPayload = {
      kind: 'mcp_token',
      jti,
      agentId,
      organizationId: session.organizationId,
      issuedByEmail: session.sub,
      grantedScopes: requestedScopes,
      issuedAtSec,
      expiresAtSec,
    };
    const token = issueSignedToken(payload);
    const issuedAtIso = new Date(issuedAtSec * 1000).toISOString();
    const expiresAtIso = new Date(expiresAtSec * 1000).toISOString();

    memState.mcpTokensByKey.set(jti, {
      jti,
      agentId,
      organizationId: session.organizationId,
      issuedByEmail: session.sub,
      grantedScopes: Object.freeze([...requestedScopes]),
      issuedAtIso,
      expiresAtIso,
      revokedAtIso: null,
      revokedReason: null,
    });

    if (typeof db?.saveServerlessUserSession === 'function') {
      await db
        .saveServerlessUserSession({
          sessionId: `mcp_tok:${jti}`,
          familyId: `mcp_agent:${agentId}`,
          email: session.sub,
          organizationId: session.organizationId,
          role: session.role,
          refreshTokenHash: '',
          deviceLabel: `MCP Agent: ${agentId}`,
          ipHint: 'mcp',
          createdAtIso: issuedAtIso,
          lastSeenIso: issuedAtIso,
          expiresAtIso,
          familyAbsoluteExpiresAtIso: expiresAtIso,
          rotatedAtIso: null,
          revokedAtIso: null,
          revokedReason: null,
          mfaVerifiedAtIso: null,
        })
        .catch(() => undefined);
    }

    return jsonResponse(
      {
        ok: true,
        jti,
        token,
        tokenType: 'Bearer',
        agentId,
        grantedScopes: requestedScopes,
        organizationId: session.organizationId,
        expiresAtIso,
      },
      201,
    );
  }

  if (method === 'POST' && pathname === '/api/auth/mcp-token/revoke') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }

    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse({ ok: false, error: 'invalid_mcp_token_revoke_request' }, 400);
    }

    const rawJti = typeof raw['jti'] === 'string' ? raw['jti'].trim() : '';
    const rawToken = typeof raw['token'] === 'string' ? raw['token'].trim() : '';
    const reason =
      typeof raw['reason'] === 'string' && raw['reason'].trim().length > 0
        ? raw['reason'].trim().slice(0, 160)
        : 'mcp_token_revoked';

    if (rawJti.length === 0 && rawToken.length === 0) {
      return jsonResponse({ ok: false, error: 'invalid_mcp_token_revoke_request' }, 400);
    }

    const canManageOrgTokens =
      session.role === 'owner' || session.role === 'admin' || session.role === 'technical_lead';

    let targetKey = rawJti;
    let targetAgentId = 'revoked-agent';
    let targetExpiresAtIso: string | undefined;

    if (rawToken.length > 0) {
      const verified = verifySignedToken(rawToken);
      if (verified.ok && verified.payload.kind === 'mcp_token') {
        if (verified.payload.organizationId !== session.organizationId) {
          return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_mcp_revoke' }, 403);
        }
        if (verified.payload.issuedByEmail !== session.sub && !canManageOrgTokens) {
          return jsonResponse({ ok: false, error: 'forbidden_mcp_token_revoke' }, 403);
        }
        targetKey = deriveMcpTokenKey(verified.payload, rawToken);
        targetAgentId = verified.payload.agentId;
        targetExpiresAtIso = new Date(verified.payload.expiresAtSec * 1000).toISOString();
      } else {
        const verifiedRefresh = verifyOAuthEnvelopeToken<OAuthRefreshTokenPayload>(
          'oauth_refresh',
          rawToken,
        );
        if (
          verifiedRefresh.ok &&
          typeof verifiedRefresh.payload.jti === 'string' &&
          verifiedRefresh.payload.jti.startsWith('mcpr-')
        ) {
          if (verifiedRefresh.payload.organizationId !== session.organizationId) {
            return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_mcp_revoke' }, 403);
          }
          if (verifiedRefresh.payload.sub !== session.sub && !canManageOrgTokens) {
            return jsonResponse({ ok: false, error: 'forbidden_mcp_token_revoke' }, 403);
          }
          targetKey = verifiedRefresh.payload.jti;
          targetAgentId = verifiedRefresh.payload.agentId;
          targetExpiresAtIso = new Date(verifiedRefresh.payload.expiresAtSec * 1000).toISOString();
        } else if (rawJti.length === 0) {
          return jsonResponse({ ok: false, error: 'invalid_mcp_token' }, 400);
        }
      }
    }

    if (!/^[A-Za-z0-9._:-]{4,128}$/.test(targetKey)) {
      return jsonResponse({ ok: false, error: 'invalid_mcp_token_jti' }, 400);
    }

    const memRecord = memState.mcpTokensByKey.get(targetKey);
    const dbOwner =
      typeof db?.getServerlessMcpTokenOwner === 'function'
        ? await db.getServerlessMcpTokenOwner(targetKey).catch(() => null)
        : null;

    const resolvedOwnerOrg = memRecord?.organizationId ?? dbOwner?.organizationId ?? null;
    const resolvedOwnerEmail = memRecord?.issuedByEmail ?? dbOwner?.email ?? null;

    if (resolvedOwnerOrg !== null && resolvedOwnerOrg !== session.organizationId) {
      return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_mcp_revoke' }, 403);
    }
    if (
      resolvedOwnerEmail !== null &&
      resolvedOwnerEmail !== session.sub &&
      !canManageOrgTokens
    ) {
      return jsonResponse({ ok: false, error: 'forbidden_mcp_token_revoke' }, 403);
    }
    if (resolvedOwnerOrg === null && rawToken.length === 0) {
      return jsonResponse({ ok: false, error: 'mcp_token_not_found' }, 404);
    }

    const revokedAtIso = new Date().toISOString();
    memState.revokedMcpTokenKeys.add(targetKey);
    if (memRecord !== undefined) {
      memRecord.revokedAtIso = memRecord.revokedAtIso ?? revokedAtIso;
      memRecord.revokedReason = reason;
      targetAgentId = memRecord.agentId;
      targetExpiresAtIso = memRecord.expiresAtIso;
    }

    if (typeof db?.revokeServerlessMcpToken === 'function') {
      const dbResult = await db.revokeServerlessMcpToken({
        jtiKey: targetKey,
        organizationId: session.organizationId,
        email: resolvedOwnerEmail ?? session.sub,
        role: session.role,
        agentId: targetAgentId,
        reason,
        ...(targetExpiresAtIso !== undefined ? { expiresAtIso: targetExpiresAtIso } : {}),
      });
      if (dbResult.forbiddenCrossTenant) {
        memState.revokedMcpTokenKeys.delete(targetKey);
        return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_mcp_revoke' }, 403);
      }
    }

    return jsonResponse({
      ok: true,
      revoked: true,
      jti: targetKey,
      organizationId: session.organizationId,
      revokedAtIso,
      reason,
    });
  }

  if (method === 'POST' && pathname === '/api/mcp') {
    return handleMcpJsonRpcPost(request, db, memState, scopedDb, url.origin, pathname, {
      requireAuth: false,
    });
  }

  if (method === 'GET' && pathname === '/api/health') {
    return jsonResponse({
      ok: true,
      engine: db?.backendMode === 'cloud_postgres' ? 'ecbyts-zero-postgres' : 'ecbyts-zero-pglite',
      timestampIso: new Date().toISOString(),
    });
  }

  if (pathname === '/api/account/professional-profile') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const cleanEmail = normalizeEmail(session.sub);
    const profKey = `${session.organizationId}::${cleanEmail}`;

    if (method === 'GET') {
      const dbProfile =
        typeof db?.getProfessionalProfile === 'function'
          ? await db.getProfessionalProfile(cleanEmail, session.organizationId).catch(() => null)
          : null;
      const cachedProfile = dbProfile ?? memState.professionalProfiles.get(profKey) ?? null;
      if (dbProfile !== null) {
        memState.professionalProfiles.set(profKey, dbProfile);
      }
      return jsonResponse({
        ok: true,
        profile: cachedProfile ?? {
          organizationId: session.organizationId,
          email: cleanEmail,
          displayName: '',
          roleId: 'MODELER',
          councilScheme: 'NONE',
          registryCode: '',
          defaultArtRef: '',
          updatedAtIso: null,
        },
      });
    }

    if (method === 'PUT') {
      const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
      if (!bodyRes.ok) {
        return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
      }
      const raw = bodyRes.data;
      const rawRoleId =
        typeof raw['roleId'] === 'string' ? raw['roleId'].trim().toUpperCase() : '';
      if (!ALLOWED_PROFESSIONAL_ROLE_IDS.has(rawRoleId as ProfessionalProfileRoleId)) {
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_professional_role',
            messagePtBr: 'Papel profissional inválido. Escolha MODELER, RT, RL ou AUDITOR.',
          },
          400,
        );
      }
      const roleId = rawRoleId as ProfessionalProfileRoleId;
      const rawCouncilScheme =
        typeof raw['councilScheme'] === 'string' && raw['councilScheme'].trim().length > 0
          ? raw['councilScheme'].trim().toUpperCase()
          : 'NONE';
      if (!ALLOWED_PROFESSIONAL_COUNCIL_SCHEMES.has(rawCouncilScheme as ProfessionalCouncilScheme)) {
        return jsonResponse(
          {
            ok: false,
            error: 'invalid_council_scheme',
            messagePtBr: 'Conselho profissional inválido. Escolha CREA, CRQ, CFT, CAU, CRBIO ou NONE.',
          },
          400,
        );
      }
      const councilScheme = rawCouncilScheme as ProfessionalCouncilScheme;
      const displayName =
        typeof raw['displayName'] === 'string' ? raw['displayName'].trim().slice(0, 160) : '';
      const uf =
        typeof raw['uf'] === 'string'
          ? raw['uf']
              .trim()
              .toUpperCase()
              .replace(/[^A-Z0-9-]/g, '')
              .slice(0, 8)
          : '';
      const specialty =
        typeof raw['specialty'] === 'string' ? raw['specialty'].trim().slice(0, 120) : '';
      let registryCode =
        typeof raw['registryCode'] === 'string' ? raw['registryCode'].trim().slice(0, 64) : '';
      if (
        councilScheme !== 'NONE' &&
        uf.length >= 2 &&
        registryCode.length > 0 &&
        !/^[A-Z]{3,6}-[A-Z]{2}\b/i.test(registryCode)
      ) {
        const strippedScheme = registryCode.replace(new RegExp(`^${councilScheme}\\s*`, 'i'), '').trim();
        registryCode = `${councilScheme}-${uf} ${strippedScheme}`.slice(0, 64);
      }
      const defaultArtRef =
        typeof raw['defaultArtRef'] === 'string' ? raw['defaultArtRef'].trim().slice(0, 120) : '';

      if (roleId === 'RT' || councilScheme !== 'NONE') {
        if (councilScheme === 'NONE' || registryCode.length === 0) {
          return jsonResponse(
            {
              ok: false,
              error: 'invalid_rt_registry_code',
              messagePtBr:
                'Responsáveis Técnicos (RT) e conselhos habilitados exigem conselho (CREA/CRQ/CFT/CAU/CRBIO) e número de registro profissional válido.',
            },
            422,
          );
        }
        const directCombined = `${councilScheme} ${registryCode}`;
        const normalizedCombined = new RegExp(`^${councilScheme}\\b`, 'i').test(registryCode)
          ? registryCode
          : registryCode.startsWith('-')
            ? `${councilScheme}${registryCode}`
            : directCombined;
        if (
          !isValidRtReviewerRegistryCode(directCombined) &&
          !isValidRtReviewerRegistryCode(normalizedCombined)
        ) {
          return jsonResponse(
            {
              ok: false,
              error: 'invalid_rt_registry_code',
              messagePtBr:
                'Código de registro profissional inválido para o conselho selecionado (ex.: CREA-SP 506123456).',
            },
            422,
          );
        }
      }

      const nowIso = new Date().toISOString();
      const toSave: PersistedProfessionalProfile = {
        organizationId: session.organizationId,
        email: cleanEmail,
        displayName,
        roleId,
        councilScheme,
        registryCode,
        defaultArtRef,
        ...(uf ? { uf } : {}),
        ...(specialty ? { specialty } : {}),
        updatedAtIso: nowIso,
      };
      memState.professionalProfiles.set(profKey, toSave);
      const saved =
        typeof db?.saveProfessionalProfile === 'function'
          ? await db.saveProfessionalProfile(toSave).catch(() => toSave)
          : toSave;
      memState.professionalProfiles.set(profKey, saved);
      return jsonResponse({
        ok: true,
        profile: saved,
        messagePtBr: 'Perfil de credenciais profissionais salvo com sucesso.',
      });
    }
  }

  const hasDurableInviteStore =
    typeof db?.listAcceptedProjectInvitesForEmail === 'function' &&
    typeof db?.listProjectCollaborators === 'function';

  if (pathname === '/api/projects') {
    if (method === 'GET') {
      const session = await requireUserSessionAsync(request, db, memState);
      if (session === null) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      const ownProjects = await scopedDb.listProjects(session.organizationId);
      const callerEmail = normalizeEmail(session.sub);

      // Finding #8: When a durable DB invite store exists, authorize & list shared projects
      // EXCLUSIVELY from DB (NEVER union with process-local memState, fail CLOSED on DB error).
      let authoritativeAcceptedInvites: readonly PersistedProjectCollaboratorInvite[];
      if (hasDurableInviteStore) {
        try {
          const dbAccepted = await db.listAcceptedProjectInvitesForEmail(callerEmail);
          authoritativeAcceptedInvites = dbAccepted.filter(
            (inv) => inv.status === 'accepted' && normalizeEmail(inv.inviteeEmail) === callerEmail,
          );
          const activeDbHashes = new Set<string>(
            authoritativeAcceptedInvites.map((i) => i.inviteTokenSha256),
          );
          for (const [hashKey, cached] of memState.projectInvitesByHash.entries()) {
            if (
              normalizeEmail(cached.inviteeEmail) === callerEmail &&
              cached.status === 'accepted' &&
              !activeDbHashes.has(hashKey)
            ) {
              memState.projectInvitesByHash.delete(hashKey);
            }
          }
        } catch {
          return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
        }
      } else {
        authoritativeAcceptedInvites = [...memState.projectInvitesByHash.values()].filter(
          (c) => c.status === 'accepted' && normalizeEmail(c.inviteeEmail) === callerEmail,
        );
      }

      const crossOrgSharedProjectIds = new Set<string>();
      for (const inv of authoritativeAcceptedInvites) {
        if (inv.organizationId !== session.organizationId) {
          crossOrgSharedProjectIds.add(inv.projectId);
        }
      }

      const filteredOwnProjects = ownProjects.filter(
        (p) => !crossOrgSharedProjectIds.has(p.projectId),
      );
      const seenProjectIds = new Set<string>(filteredOwnProjects.map((p) => p.projectId));

      const combinedProjects: Array<
        TwinProjectSnapshot & {
          readonly sharedWithMe?: boolean;
          readonly sharedRoleId?: string;
          readonly sharedOwnerEmail?: string;
        }
      > = [...filteredOwnProjects];

      for (const inv of authoritativeAcceptedInvites) {
        if (seenProjectIds.has(inv.projectId)) continue;
        const liveSharedSnap = hasDurableInviteStore
          ? await scopedDb.getProject(inv.projectId, inv.organizationId).catch(() => null)
          : ((await scopedDb.getProject(inv.projectId, inv.organizationId).catch(() => null)) ??
            inv.snapshot);
        if (liveSharedSnap !== null) {
          seenProjectIds.add(inv.projectId);
          combinedProjects.push({
            ...liveSharedSnap,
            projectId: inv.projectId,
            sharedWithMe: true,
            sharedRoleId: inv.roleId,
            sharedOwnerEmail: inv.ownerEmail,
          });
        }
      }

      return jsonResponse({ ok: true, projects: combinedProjects });
    }
    if (method === 'POST') {
      const session = await requireUserSessionAsync(request, db, memState);
      if (session === null) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      const rawBody = await readJsonObject(request);
      if (rawBody === null) {
        return jsonResponse({ ok: false, error: 'invalid_project_snapshot' }, 400);
      }
      const body = rawBody as Partial<TwinProjectSnapshot>;
      if (!body.projectId || !body.title || !body.vertical || !ALLOWED_VERTICALS.has(body.vertical)) {
        return jsonResponse({ ok: false, error: 'invalid_project_snapshot' }, 400);
      }

      const callerEmailPost = normalizeEmail(session.sub);
      let candidateInvitesForPost: readonly PersistedProjectCollaboratorInvite[];
      if (hasDurableInviteStore) {
        try {
          candidateInvitesForPost = await db.listAcceptedProjectInvitesForEmail(callerEmailPost);
        } catch {
          return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
        }
      } else {
        candidateInvitesForPost = [...memState.projectInvitesByHash.values()].filter(
          (c) => c.projectId === body.projectId,
        );
      }
      const crossOrgInvite = candidateInvitesForPost.find(
        (c) =>
          c.projectId === body.projectId &&
          c.status === 'accepted' &&
          c.organizationId !== session.organizationId &&
          normalizeEmail(c.inviteeEmail) === callerEmailPost,
      );
      if (crossOrgInvite) {
        const collabRoleUpper = crossOrgInvite.roleId.trim().toUpperCase();
        if (collabRoleUpper === 'VIEWER' || collabRoleUpper === 'AUDITOR') {
          return jsonResponse(
            {
              ok: false,
              error: 'forbidden_readonly_collaborator',
              messagePtBr:
                'Colaboradores com papel somente-leitura ou Auditor Independente não podem sobrescrever o projeto compartilhado.',
            },
            403,
          );
        }
        await scopedDb.saveProject(
          body as TwinProjectSnapshot,
          session.sub,
          crossOrgInvite.organizationId,
        );
        return jsonResponse({ ok: true, projectId: body.projectId, sharedUpdated: true }, 200);
      }

      const existingProject = await scopedDb.getProject(body.projectId, session.organizationId);
      let wasFirstOrgProject = false;
      if (existingProject === null) {
        const existingOrgProjects = await scopedDb
          .listProjects(session.organizationId)
          .catch(() => []);
        wasFirstOrgProject = existingOrgProjects.length === 0;
        const quotaErr = await checkOrgNewProjectQuotaAsync(
          session.organizationId,
          session,
          db,
          scopedDb,
          memState,
        );
        if (quotaErr !== null) {
          return quotaErr;
        }
      }

      await scopedDb.saveProject(body as TwinProjectSnapshot, session.sub, session.organizationId);
      if (wasFirstOrgProject) {
        await emitZeroPiiTelemetryEvent(db, {
          eventCategory: 'paid_funnel_step',
          surfaceOrRoute: '/api/projects',
          eventCode: 'first_twin_project',
          httpStatus: 201,
          utmSource: extractUtmSourceFromCookieHeader(request.headers.get('cookie')),
          buildHash: (process.env['ECBYTS_BUILD_HASH'] ?? '').trim().slice(0, 40),
          sanitizedDetail: { vertical: String(body.vertical) },
        });
      }
      return jsonResponse({ ok: true, projectId: body.projectId }, 201);
    }
  }

  if (method === 'POST' && pathname === '/api/projects/invites/accept') {
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const inviteToken =
      typeof raw['inviteToken'] === 'string' ? raw['inviteToken'].trim() : '';
    if (inviteToken.length < 12 || inviteToken.length > 256) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_invite_token',
          messagePtBr: 'Token de convite inválido ou ausente.',
        },
        400,
      );
    }
    const tokenHash = createHash('sha256').update(inviteToken, 'utf8').digest('hex');
    let invite: PersistedProjectCollaboratorInvite | null = null;
    if (typeof db?.getProjectInviteByTokenHash === 'function') {
      try {
        invite = await db.getProjectInviteByTokenHash(tokenHash);
      } catch {
        return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
      }
      if (invite === null || invite.status === 'revoked') {
        memState.projectInvitesByHash.delete(tokenHash);
      }
    } else {
      invite = memState.projectInvitesByHash.get(tokenHash) ?? null;
    }
    if (invite === null || invite.status === 'revoked') {
      memState.projectInvitesByHash.delete(tokenHash);
      return jsonResponse(
        {
          ok: false,
          error: 'invite_not_found',
          messagePtBr: 'Convite de colaboração não encontrado ou revogado.',
        },
        404,
      );
    }

    const session = await requireUserSessionAsync(request, db, memState);
    const liveProject = await scopedDb
      .getProject(invite.projectId, invite.organizationId)
      .catch(() => null);
    const resolvedSnapshot = liveProject ?? invite.snapshot;

    if (session === null || raw['previewOnly'] === true) {
      return jsonResponse({
        ok: true,
        previewOnly: true,
        status: invite.status,
        projectId: invite.projectId,
        projectTitle: invite.projectTitle,
        ownerEmail: invite.ownerEmail,
        roleId: invite.roleId,
        snapshot: resolvedSnapshot,
        messagePtBr:
          'Pré-visualização do projeto compartilhado carregada. Entre na sua conta para confirmar o aceite como colaborador.',
      });
    }

    const acceptorEmail = normalizeEmail(session.sub);
    const expectedInviteeEmail = normalizeEmail(invite.inviteeEmail);
    if (expectedInviteeEmail.length > 0 && acceptorEmail !== expectedInviteeEmail) {
      return jsonResponse(
        {
          ok: false,
          error: 'invite_email_mismatch',
          messagePtBr:
            'Este convite foi emitido exclusivamente para o e-mail do destinatário convidado.',
        },
        403,
      );
    }

    let acceptedInvite: PersistedProjectCollaboratorInvite | null = null;
    if (typeof db?.acceptProjectInviteByTokenHash === 'function') {
      try {
        acceptedInvite = await db.acceptProjectInviteByTokenHash(tokenHash, acceptorEmail);
      } catch {
        return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
      }
    } else {
      acceptedInvite = {
        ...invite,
        inviteeEmail: expectedInviteeEmail.length > 0 ? invite.inviteeEmail : acceptorEmail,
        status: 'accepted',
        acceptedAtIso: invite.acceptedAtIso ?? new Date().toISOString(),
      };
    }

    if (acceptedInvite === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'invite_already_claimed',
          messagePtBr: 'Este convite já foi aceito por outro participante ou o e-mail não confere.',
        },
        403,
      );
    }
    if (!hasDurableInviteStore) {
      memState.projectInvitesByHash.set(tokenHash, acceptedInvite);
    }

    return jsonResponse({
      ok: true,
      projectId: acceptedInvite.projectId,
      projectTitle: acceptedInvite.projectTitle,
      ownerEmail: acceptedInvite.ownerEmail,
      roleId: acceptedInvite.roleId,
      status: acceptedInvite.status,
      snapshot: resolvedSnapshot,
      messagePtBr: `Convite aceito como ${acceptedInvite.roleId} no projeto "${acceptedInvite.projectTitle}".`,
    });
  }

  if (
    method === 'POST' &&
    pathname.startsWith('/api/projects/') &&
    pathname.endsWith('/invites')
  ) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    if (session.role === 'viewer') {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_viewer_role',
          messagePtBr: 'Perfis somente-leitura (viewer) não possuem permissão para emitir convites.',
        },
        403,
      );
    }
    const nowInviteMs = Date.now();
    const ipInviteRate = checkShortLinkRateLimit(
      `project_invite_ip:${extractTrustedClientIp(request)}`,
      nowInviteMs,
    );
    const orgInviteRate = checkShortLinkRateLimit(
      `project_invite_org:${session.organizationId}`,
      nowInviteMs,
    );
    if (!ipInviteRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: ipInviteRate.retryAfterSec,
          messagePtBr: 'Muitos convites emitidos em sequência. Aguarde alguns segundos.',
        },
        429,
        { 'Retry-After': String(ipInviteRate.retryAfterSec) },
      );
    }
    if (!orgInviteRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: orgInviteRate.retryAfterSec,
          messagePtBr: 'Muitos convites emitidos em sequência. Aguarde alguns segundos.',
        },
        429,
        { 'Retry-After': String(orgInviteRate.retryAfterSec) },
      );
    }
    const rawSegment = pathname.slice('/api/projects/'.length, -'/invites'.length);
    const projectId = safeDecodePathSegment(rawSegment);
    if (projectId === null || projectId.trim().length === 0 || projectId.includes('/')) {
      return jsonResponse({ ok: false, error: 'invalid_project_id' }, 400);
    }
    const bodyRes = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const inviteeEmail =
      typeof raw['inviteeEmail'] === 'string' ? normalizeEmail(raw['inviteeEmail']) : '';
    if (!isValidEmail(inviteeEmail)) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_invitee_email',
          messagePtBr: 'Informe um e-mail válido do colaborador convidado.',
        },
        400,
      );
    }
    const rawRoleId =
      typeof raw['roleId'] === 'string' && raw['roleId'].trim().length > 0
        ? raw['roleId'].trim().toUpperCase()
        : 'RT';
    if (!ALLOWED_COLLABORATION_ROLES.has(rawRoleId)) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_collaborator_role',
          messagePtBr: 'Papel de colaboração inválido.',
        },
        400,
      );
    }

    let snapshotToShare: TwinProjectSnapshot | null = await scopedDb.getProject(
      projectId,
      session.organizationId,
    );
    if (
      typeof raw['snapshot'] === 'object' &&
      raw['snapshot'] !== null &&
      !Array.isArray(raw['snapshot'])
    ) {
      const candidateSnap = raw['snapshot'] as Partial<TwinProjectSnapshot>;
      if (
        candidateSnap.title &&
        candidateSnap.vertical &&
        ALLOWED_VERTICALS.has(candidateSnap.vertical)
      ) {
        if (snapshotToShare === null) {
          const quotaErr = await checkOrgNewProjectQuotaAsync(
            session.organizationId,
            session,
            db,
            scopedDb,
            memState,
          );
          if (quotaErr !== null) {
            return quotaErr;
          }
        }
        snapshotToShare = {
          ...(candidateSnap as TwinProjectSnapshot),
          projectId,
        };
        await scopedDb.saveProject(snapshotToShare, session.sub, session.organizationId);
      }
    }
    if (snapshotToShare === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'project_not_found',
          messagePtBr: 'Salve ou envie o snapshot do projeto antes de gerar um convite.',
        },
        404,
      );
    }

    const inviteToken = randomBytes(24).toString('base64url');
    const inviteTokenSha256 = createHash('sha256').update(inviteToken, 'utf8').digest('hex');
    const createdAtIso = new Date().toISOString();
    const sanitizedSuppliedTitle =
      typeof raw['projectTitle'] === 'string'
        ? raw['projectTitle'].replace(/[\r\n\0]/g, ' ').trim().slice(0, 120)
        : '';
    const projectTitle =
      sanitizedSuppliedTitle.length > 0
        ? sanitizedSuppliedTitle
        : snapshotToShare.title.replace(/[\r\n\0]/g, ' ').trim().slice(0, 120);

    const inviteRecord: PersistedProjectCollaboratorInvite = {
      inviteTokenSha256,
      organizationId: session.organizationId,
      projectId,
      projectTitle,
      ownerEmail: normalizeEmail(session.sub),
      inviteeEmail,
      roleId: rawRoleId,
      status: 'pending',
      snapshot: snapshotToShare,
      createdAtIso,
      acceptedAtIso: null,
    };
    if (typeof db?.createProjectInvite === 'function') {
      try {
        await db.createProjectInvite({
          inviteTokenSha256,
          organizationId: session.organizationId,
          projectId,
          projectTitle,
          ownerEmail: normalizeEmail(session.sub),
          inviteeEmail,
          roleId: rawRoleId,
          status: 'pending',
          snapshot: snapshotToShare,
          createdAtIso,
        });
      } catch {
        return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
      }
    } else {
      memState.projectInvitesByHash.set(inviteTokenSha256, inviteRecord);
    }

    const publicOrigin =
      (process.env['ECBYTS_PUBLIC_ORIGIN'] ?? '').trim().replace(/\/+$/, '') || url.origin;
    const inviteUrl = `${publicOrigin}/app?invite=${encodeURIComponent(inviteToken)}&project=${encodeURIComponent(projectId)}`;

    const emailRes = await dispatchTransactionalEmail({
      to: inviteeEmail,
      subject: `Ecbyts · Convite técnico (${rawRoleId}) no projeto ${projectTitle}`,
      textBody:
        `Olá,\n\n${normalizeEmail(session.sub)} convidou você para colaborar como ${rawRoleId} no projeto "${projectTitle}" na plataforma Ecbyts.\n\n` +
        `Abra o Modelo Conceitual 3D, a Matriz RACI e o canal técnico pelo link:\n${inviteUrl}\n\n` +
        `Atenciosamente,\nEcbyts`,
    }).catch(() => ({ ok: false as const, mode: 'disabled' as const }));
    const emailDispatched = Boolean(emailRes && emailRes.ok);

    return jsonResponse(
      {
        ok: true,
        inviteToken,
        inviteUrl,
        emailDispatched,
        projectId,
        roleId: rawRoleId,
        inviteeEmail,
        messagePtBr: emailDispatched
          ? `Convite enviado para ${inviteeEmail} e link de acesso gerado.`
          : `Link seguro de convite gerado para ${inviteeEmail}.`,
      },
      201,
    );
  }

  const hashScopedInviteRevokeMatch =
    method === 'POST'
      ? /^\/api\/projects\/([^/]+)\/invites\/([^/]+)\/revoke$/.exec(pathname)
      : null;
  if (
    hashScopedInviteRevokeMatch !== null ||
    (method === 'POST' &&
      pathname.startsWith('/api/projects/') &&
      pathname.endsWith('/invites/revoke')) ||
    (method === 'DELETE' &&
      pathname.startsWith('/api/projects/') &&
      pathname.endsWith('/invites'))
  ) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    if (session.role === 'viewer') {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_viewer_role',
          messagePtBr: 'Perfis somente-leitura não podem revogar convites do projeto.',
        },
        403,
      );
    }
    const rawSegment =
      hashScopedInviteRevokeMatch !== null
        ? hashScopedInviteRevokeMatch[1]!
        : pathname.slice(
            '/api/projects/'.length,
            -(pathname.endsWith('/invites/revoke') ? '/invites/revoke'.length : '/invites'.length),
          );
    const projectId = safeDecodePathSegment(rawSegment);
    if (projectId === null || projectId.trim().length === 0 || projectId.includes('/')) {
      return jsonResponse({ ok: false, error: 'invalid_project_id' }, 400);
    }
    const pathHashSegment =
      hashScopedInviteRevokeMatch !== null
        ? safeDecodePathSegment(hashScopedInviteRevokeMatch[2]!)
        : null;
    if (hashScopedInviteRevokeMatch !== null && (pathHashSegment === null || pathHashSegment.trim().length === 0)) {
      return jsonResponse({ ok: false, error: 'invalid_invite_hash' }, 400);
    }
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    const raw = bodyRes.ok ? bodyRes.data : {};
    const inviteeEmail =
      typeof raw['inviteeEmail'] === 'string' ? normalizeEmail(raw['inviteeEmail']) : '';
    const rawToken = typeof raw['inviteToken'] === 'string' ? raw['inviteToken'].trim() : '';
    const rawHash =
      typeof pathHashSegment === 'string' && pathHashSegment.trim().length > 0
        ? pathHashSegment.trim().toLowerCase()
        : typeof raw['inviteTokenSha256'] === 'string'
          ? raw['inviteTokenSha256'].trim().toLowerCase()
          : rawToken.length >= 12
            ? createHash('sha256').update(rawToken, 'utf8').digest('hex')
            : '';
    const roleId =
      typeof raw['roleId'] === 'string' ? raw['roleId'].trim().toUpperCase() : '';
    if (!inviteeEmail && !rawHash && !roleId) {
      return jsonResponse(
        {
          ok: false,
          error: 'missing_revoke_target',
          messagePtBr: 'Informe o e-mail, papel ou identificador do convite a revogar.',
        },
        400,
      );
    }

    const ownProj = await scopedDb.getProject(projectId, session.organizationId);
    let hasOwnInviteRecord = false;
    if (ownProj === null) {
      if (hasDurableInviteStore) {
        try {
          const ownDbCollabs = await db.listProjectCollaborators(projectId, session.organizationId);
          hasOwnInviteRecord = ownDbCollabs.length > 0;
        } catch {
          return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
        }
      } else {
        hasOwnInviteRecord = [...memState.projectInvitesByHash.values()].some(
          (c) => c.projectId === projectId && c.organizationId === session.organizationId,
        );
      }
    }
    if (ownProj === null && !hasOwnInviteRecord) {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_project_owner_required',
          messagePtBr: 'Somente a organização titular do projeto pode revogar convites.',
        },
        403,
      );
    }

    let dbRevokedHashes: readonly string[] = [];
    if (typeof db?.revokeProjectCollaboratorInvite === 'function') {
      try {
        dbRevokedHashes = await db.revokeProjectCollaboratorInvite({
          organizationId: session.organizationId,
          projectId,
          ...(rawHash ? { inviteTokenSha256: rawHash } : {}),
          ...(inviteeEmail ? { inviteeEmail } : {}),
          ...(roleId ? { roleId } : {}),
        });
      } catch {
        return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
      }
    }

    const revokedHashesSet = new Set<string>(dbRevokedHashes);
    for (const revokedHash of dbRevokedHashes) {
      memState.projectInvitesByHash.delete(revokedHash);
    }
    for (const [hash, existing] of memState.projectInvitesByHash.entries()) {
      if (existing.organizationId !== session.organizationId || existing.projectId !== projectId) {
        continue;
      }
      const hashOk = !rawHash || hash === rawHash;
      const emailOk = !inviteeEmail || normalizeEmail(existing.inviteeEmail) === inviteeEmail;
      const roleOk = !roleId || existing.roleId.toUpperCase() === roleId;
      if (hashOk && emailOk && roleOk) {
        memState.projectInvitesByHash.delete(hash);
        if (!hasDurableInviteStore && existing.status !== 'revoked') {
          revokedHashesSet.add(hash);
        }
      }
    }

    if (revokedHashesSet.size === 0) {
      return jsonResponse(
        {
          ok: false,
          error: 'invite_not_found',
          messagePtBr: 'Nenhum convite ativo correspondente foi encontrado para revogar.',
        },
        404,
      );
    }

    return jsonResponse({
      ok: true,
      projectId,
      revokedCount: revokedHashesSet.size,
      messagePtBr: 'Convite colaborativo revogado com sucesso. O acesso do convidado foi encerrado.',
    });
  }

  if (
    (method === 'GET' || method === 'POST') &&
    pathname.startsWith('/api/projects/') &&
    pathname.endsWith('/collaboration')
  ) {
    const rawSegment = pathname.slice('/api/projects/'.length, -'/collaboration'.length);
    const projectId = safeDecodePathSegment(rawSegment);
    if (projectId === null || projectId.trim().length === 0 || projectId.includes('/')) {
      return jsonResponse({ ok: false, error: 'invalid_project_id' }, 400);
    }

    const session = await requireUserSessionAsync(request, db, memState);
    if (method === 'POST' && session === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'unauthorized',
          messagePtBr:
            'Autentique-se na sua conta Ecbyts e aceite o convite antes de publicar mensagens ou aprovações.',
        },
        401,
      );
    }

    let parsedPostBody: Record<string, unknown> | null = null;
    if (method === 'POST') {
      const bodyRes = await readBoundedJsonObject(request, DEFAULT_MAX_JSON_BODY_BYTES);
      if (!bodyRes.ok) {
        return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
      }
      parsedPostBody = bodyRes.data;
    }

    const queryInviteToken =
      (url.searchParams.get('invite') ?? request.headers.get('x-ecbyts-invite-token') ?? '').trim();

    let ownerOrgId: string | null = null;
    let isSameOrgMember = false;
    let sameOrgBoundProf: PersistedProfessionalProfile | null = null;
    let actorEmail = session !== null ? normalizeEmail(session.sub) : '';
    let actorRoleId = 'MODELER';
    let fallbackSnapshot: TwinProjectSnapshot | null = null;

    if (session !== null) {
      const ownProj = await scopedDb.getProject(projectId, session.organizationId);
      if (ownProj !== null) {
        ownerOrgId = session.organizationId;
        isSameOrgMember = true;
        fallbackSnapshot = ownProj;
        sameOrgBoundProf =
          typeof db?.getProfessionalProfile === 'function'
            ? await db.getProfessionalProfile(actorEmail, session.organizationId).catch(() => null)
            : (memState.professionalProfiles.get(`${session.organizationId}::${actorEmail}`) ?? null);
        if (session.role === 'viewer') {
          actorRoleId = 'VIEWER';
        } else if (sameOrgBoundProf !== null) {
          actorRoleId = sameOrgBoundProf.roleId;
        } else {
          actorRoleId = 'MODELER';
        }
      } else {
        let authoritativeCollabs: readonly PersistedProjectCollaboratorInvite[];
        if (hasDurableInviteStore) {
          try {
            authoritativeCollabs = await db.listProjectCollaborators(projectId);
          } catch {
            return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
          }
          for (const c of authoritativeCollabs) {
            if (c.status === 'revoked') {
              memState.projectInvitesByHash.delete(c.inviteTokenSha256);
            }
          }
        } else {
          authoritativeCollabs = [...memState.projectInvitesByHash.values()].filter(
            (c) => c.projectId === projectId,
          );
        }
        const acceptedMatch = authoritativeCollabs.find(
          (c) => c.status === 'accepted' && normalizeEmail(c.inviteeEmail) === actorEmail,
        );
        if (acceptedMatch !== undefined) {
          ownerOrgId = acceptedMatch.organizationId;
          actorRoleId = acceptedMatch.roleId;
          fallbackSnapshot = acceptedMatch.snapshot;
        }
      }
    }

    if (ownerOrgId === null && method === 'GET' && queryInviteToken.length >= 12) {
      const tokenHash = createHash('sha256').update(queryInviteToken, 'utf8').digest('hex');
      let matchedInvite: PersistedProjectCollaboratorInvite | null = null;
      if (typeof db?.getProjectInviteByTokenHash === 'function') {
        try {
          matchedInvite = await db.getProjectInviteByTokenHash(tokenHash);
        } catch {
          return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
        }
      } else {
        matchedInvite = memState.projectInvitesByHash.get(tokenHash) ?? null;
      }
      if (
        matchedInvite !== null &&
        matchedInvite.status !== 'revoked' &&
        matchedInvite.projectId === projectId
      ) {
        ownerOrgId = matchedInvite.organizationId;
        if (!actorEmail) {
          actorEmail = normalizeEmail(matchedInvite.inviteeEmail);
        }
        actorRoleId = matchedInvite.roleId;
        fallbackSnapshot = matchedInvite.snapshot;
      }
    }

    if (ownerOrgId === null) {
      return jsonResponse(
        {
          ok: false,
          error: session === null ? 'unauthorized' : 'forbidden_project_collaboration',
          messagePtBr:
            session === null
              ? 'Autentique-se ou utilize um link de convite válido para visualizar a colaboração deste projeto.'
              : 'Você precisa aceitar formalmente um convite emitido para seu e-mail antes de colaborar neste projeto.',
        },
        session === null ? 401 : 403,
      );
    }

    if (method === 'GET') {
      const project =
        (await scopedDb.getProject(projectId, ownerOrgId).catch(() => null)) ?? fallbackSnapshot;
      const rawCollaborators: readonly PersistedProjectCollaboratorInvite[] =
        typeof db?.listProjectCollaborators === 'function'
          ? await db.listProjectCollaborators(projectId, ownerOrgId).catch(() => [])
          : [...memState.projectInvitesByHash.values()].filter(
              (c) => c.projectId === projectId && c.organizationId === ownerOrgId,
            );
      const collaborators = rawCollaborators.map((c) => ({
        projectId: c.projectId,
        ownerEmail: c.ownerEmail,
        inviteeEmail: c.inviteeEmail,
        roleId: c.roleId,
        status: c.status,
        createdAtIso: c.createdAtIso,
        acceptedAtIso: c.acceptedAtIso,
      }));
      const dbMessages: readonly PersistedProjectCollaborationMessage[] =
        typeof db?.listProjectCollaborationMessages === 'function'
          ? await db.listProjectCollaborationMessages(projectId, ownerOrgId).catch(() => [])
          : (memState.projectMessagesByProjectId.get(`${ownerOrgId}::${projectId}`) ?? []);
      const isAuthedViewer = session !== null;
      const canSeeRlRtOnly =
        isAuthedViewer &&
        (actorRoleId === 'RT' ||
          actorRoleId === 'RL' ||
          (isSameOrgMember &&
            authedSessionOrViewerAllowsRlRt(session.role, sameOrgBoundProf)));
      const canSeeInternalTeam =
        isAuthedViewer &&
        (canSeeRlRtOnly ||
          actorRoleId === 'MODELER' ||
          actorRoleId === 'EDITOR' ||
          actorRoleId === 'DATA_MANAGER' ||
          actorRoleId === 'FIELD_LAB');
      const allRawMsgJson = dbMessages.map((m) => m.messageJson);
      const visibleMessages = allRawMsgJson.filter((msgJson) => {
        const vis =
          typeof msgJson['visibility'] === 'string'
            ? msgJson['visibility'].trim().toLowerCase()
            : 'all_group';
        if (vis === 'rl_rt_only') return canSeeRlRtOnly;
        if (vis === 'internal_team') return canSeeInternalTeam;
        return true;
      });
      return jsonResponse({
        ok: true,
        projectId,
        organizationId: ownerOrgId,
        viewerRoleId: actorRoleId,
        project,
        snapshot: project,
        raciMatrix: project?.raciMatrix ?? null,
        rtDecisions: project?.rtDecisions ?? [],
        collaborators,
        messages: visibleMessages,
        hiddenByAclCount: allRawMsgJson.length - visibleMessages.length,
      });
    }

    // method === 'POST' (authenticated session !== null guaranteed)
    const authedSession = session!;
    const raw = parsedPostBody!;
    const msgObj =
      typeof raw['message'] === 'object' && raw['message'] !== null && !Array.isArray(raw['message'])
        ? (raw['message'] as Record<string, unknown>)
        : null;
    const pickStr = (key: string): string => {
      if (msgObj !== null && typeof msgObj[key] === 'string' && msgObj[key].trim().length > 0) {
        return msgObj[key].trim();
      }
      if (typeof raw[key] === 'string' && raw[key].trim().length > 0) {
        return raw[key].trim();
      }
      return '';
    };
    const nowIso = new Date().toISOString();
    const kind = pickStr('kind') || 'message';
    const voteRaw = pickStr('vote');
    const vote = voteRaw.length > 0 ? voteRaw : null;
    const text = (pickStr('text') || pickStr('body') || pickStr('content')).slice(0, 4000);
    const rawVisibility = pickStr('visibility').toLowerCase();
    const normalizedVisibility: 'all_group' | 'rl_rt_only' | 'internal_team' | 'auditor_released' =
      rawVisibility === 'rl_rt_only' ||
      rawVisibility === 'internal_team' ||
      rawVisibility === 'auditor_released'
        ? rawVisibility
        : 'all_group';

    let effectiveRoleId = actorRoleId;
    if (isSameOrgMember && authedSession.role !== 'viewer') {
      const rawSuppliedRole = (pickStr('roleId') || pickStr('role')).toUpperCase();
      if (ALLOWED_COLLABORATION_ROLES.has(rawSuppliedRole)) {
        if (rawSuppliedRole === 'RT' || rawSuppliedRole === 'RL') {
          const canClaimHighTrustRole =
            sameOrgBoundProf !== null
              ? sameOrgBoundProf.roleId === rawSuppliedRole
              : authedSession.role === 'owner' ||
                authedSession.role === 'admin' ||
                authedSession.role === 'technical_lead';
          if (canClaimHighTrustRole) {
            effectiveRoleId = rawSuppliedRole;
          }
        } else {
          effectiveRoleId = rawSuppliedRole;
        }
      }
    }

    if (effectiveRoleId === 'VIEWER') {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_viewer_readonly',
          messagePtBr:
            'Seu vínculo neste projeto é somente visualização (Visualizador). Solicite papel de Editor ou Modelador para publicar alterações.',
        },
        403,
      );
    }
    if (
      normalizedVisibility === 'rl_rt_only' &&
      effectiveRoleId !== 'RT' &&
      effectiveRoleId !== 'RL' &&
      !(isSameOrgMember && authedSessionOrViewerAllowsRlRt(authedSession.role, sameOrgBoundProf))
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_rl_rt_visibility',
          messagePtBr:
            'Somente Responsável Técnico (RT) ou Responsável Legal (RL) pode publicar mensagens restritas à alçada RL/RT.',
        },
        403,
      );
    }
    if (normalizedVisibility === 'internal_team' && effectiveRoleId === 'AUDITOR') {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_internal_team_visibility',
          messagePtBr:
            'Auditores independentes publicam apenas em escopo visível ao grupo ou liberado para auditoria.',
        },
        403,
      );
    }

    if (
      (kind === 'rt_approval' || vote === 'approve_rt') &&
      effectiveRoleId !== 'RT'
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_rt_role_escalation',
          messagePtBr:
            'Somente um colaborador com papel autorizado de Responsável Técnico (RT) pode registrar aprovação técnica.',
        },
        403,
      );
    }

    let rtRegistryCode = pickStr('rtRegistryCode');
    let artDocumentRef = pickStr('artDocumentRef');

    if ((kind === 'rt_approval' || vote === 'approve_rt') && rtRegistryCode.length === 0) {
      const prof =
        sameOrgBoundProf ??
        (typeof db?.getProfessionalProfile === 'function'
          ? await db
              .getProfessionalProfile(actorEmail, authedSession.organizationId)
              .catch(() => null)
          : (memState.professionalProfiles.get(`${authedSession.organizationId}::${actorEmail}`) ??
              null));
      if (prof !== null && prof.councilScheme !== 'NONE' && prof.registryCode.length > 0) {
        rtRegistryCode = new RegExp(`^${prof.councilScheme}\\b`, 'i').test(prof.registryCode)
          ? prof.registryCode
          : `${prof.councilScheme} ${prof.registryCode}`;
        if (!artDocumentRef && prof.defaultArtRef) {
          artDocumentRef = prof.defaultArtRef;
        }
      }
    }

    if (kind === 'rt_approval' || vote === 'approve_rt') {
      if (!isValidRtReviewerRegistryCode(rtRegistryCode)) {
        return jsonResponse(
          {
            ok: false,
            error: 'MANDATORY_HUMAN_JUDGMENT_RT_REQUIRED',
            messagePtBr:
              'A aprovação técnica do RT exige registro profissional válido em conselho de classe (CREA/CRQ/CFT/CAU/CRBIO).',
          },
          422,
        );
      }
    }

    if (kind === 'revision_request' || vote === 'request_revision') {
      if (text.trim().length < 10) {
        return jsonResponse(
          {
            ok: false,
            error: 'REVISION_JUSTIFICATION_REQUIRED',
            messagePtBr:
              'Informe uma justificativa técnica objetiva (mínimo de 10 caracteres) para solicitar ajuste no modelo.',
          },
          422,
        );
      }
    }

    const existingOwnerProj = await scopedDb.getProject(projectId, ownerOrgId).catch(() => null);
    let currentProject = existingOwnerProj ?? fallbackSnapshot;
    const wantsGovernanceOrSnapshotWrite =
      raw['snapshot'] !== undefined ||
      raw['raciMatrix'] !== undefined ||
      raw['rtDecisions'] !== undefined;

    if (wantsGovernanceOrSnapshotWrite) {
      const canMutateProject = isSameOrgMember
        ? authedSession.role !== 'viewer' &&
          (authedSession.role === 'owner' ||
            authedSession.role === 'admin' ||
            authedSession.role === 'technical_lead' ||
            GOVERNANCE_WRITE_COLLAB_ROLES.has(effectiveRoleId))
        : GOVERNANCE_WRITE_COLLAB_ROLES.has(effectiveRoleId);
      if (!canMutateProject) {
        return jsonResponse(
          {
            ok: false,
            error: 'forbidden_governance_mutation',
            messagePtBr:
              'Seu papel atual neste projeto não permite alterar o snapshot, a Matriz RACI ou as Decisões do RT.',
          },
          403,
        );
      }
    }

    if (
      typeof raw['snapshot'] === 'object' &&
      raw['snapshot'] !== null &&
      !Array.isArray(raw['snapshot'])
    ) {
      const candidateSnap = raw['snapshot'] as Partial<TwinProjectSnapshot>;
      if (
        candidateSnap.title &&
        candidateSnap.vertical &&
        ALLOWED_VERTICALS.has(candidateSnap.vertical)
      ) {
        if (existingOwnerProj === null) {
          const quotaErr = await checkOrgNewProjectQuotaAsync(
            ownerOrgId,
            isSameOrgMember ? authedSession : null,
            db,
            scopedDb,
            memState,
          );
          if (quotaErr !== null) {
            return quotaErr;
          }
        }
        currentProject = {
          ...(candidateSnap as TwinProjectSnapshot),
          projectId,
          updatedAtIso: nowIso,
        };
        await scopedDb.saveProject(currentProject, actorEmail, ownerOrgId);
      }
    } else if (
      currentProject !== null &&
      (raw['raciMatrix'] !== undefined || raw['rtDecisions'] !== undefined)
    ) {
      const nextRaci =
        typeof raw['raciMatrix'] === 'object' &&
        raw['raciMatrix'] !== null &&
        !Array.isArray(raw['raciMatrix'])
          ? (raw['raciMatrix'] as ProjectRaciMatrix)
          : currentProject.raciMatrix;
      const nextDecisions = Array.isArray(raw['rtDecisions'])
        ? (raw['rtDecisions'] as readonly RtTechnicalDecisionRecord[])
        : currentProject.rtDecisions;
      currentProject = {
        ...currentProject,
        updatedAtIso: nowIso,
        ...(nextRaci !== undefined ? { raciMatrix: nextRaci } : {}),
        ...(nextDecisions !== undefined ? { rtDecisions: nextDecisions } : {}),
      };
      await scopedDb.saveProject(currentProject, actorEmail, ownerOrgId);
    }

    const requestedMsgId = pickStr('messageId') || pickStr('id');
    const messageId = /^[a-zA-Z0-9_.:-]{3,80}$/.test(requestedMsgId)
      ? requestedMsgId
      : `msg-${randomBytes(8).toString('hex')}`;
    const resolvedAuthorName = (pickStr('authorName') || pickStr('senderName') || actorEmail).slice(
      0,
      120,
    );
    const createdAtValue = pickStr('createdAtIso') || pickStr('timestampIso') || nowIso;
    const messagePayload: Record<string, unknown> = {
      id: messageId,
      messageId,
      projectId,
      authorEmail: actorEmail,
      authorName: resolvedAuthorName,
      senderName: resolvedAuthorName,
      roleId: effectiveRoleId,
      role: effectiveRoleId,
      visibility: normalizedVisibility,
      kind,
      text,
      ...(vote !== null ? { vote } : {}),
      ...(rtRegistryCode ? { rtRegistryCode } : {}),
      ...(artDocumentRef ? { artDocumentRef } : {}),
      createdAtIso: createdAtValue,
    };

    const memListKey = `${ownerOrgId}::${projectId}`;
    const existingMemMsgs = memState.projectMessagesByProjectId.get(memListKey) ?? [];
    const savedMsgRecord: PersistedProjectCollaborationMessage = {
      messageId,
      organizationId: ownerOrgId,
      projectId,
      authorEmail: actorEmail,
      messageJson: messagePayload,
      createdAtIso: nowIso,
    };
    existingMemMsgs.push(savedMsgRecord);
    memState.projectMessagesByProjectId.set(memListKey, existingMemMsgs);

    if (typeof db?.appendProjectCollaborationMessage === 'function') {
      await db.appendProjectCollaborationMessage(savedMsgRecord).catch(() => undefined);
    }

    return jsonResponse(
      {
        ok: true,
        projectId,
        message: messagePayload,
        project: currentProject,
        snapshot: currentProject,
        raciMatrix: currentProject?.raciMatrix ?? null,
        rtDecisions: currentProject?.rtDecisions ?? [],
        messagePtBr: 'Registro de colaboração sincronizado com sucesso.',
      },
      201,
    );
  }

  if (method === 'GET' && pathname.startsWith('/api/projects/')) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const projectId = safeDecodePathSegment(pathname.slice('/api/projects/'.length));
    if (projectId === null) {
      return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
    }
    if (!projectId) {
      return jsonResponse({ ok: false, error: 'project_not_found' }, 404);
    }
    let project = await scopedDb.getProject(projectId, session.organizationId);
    if (!project) {
      let collabs: readonly PersistedProjectCollaboratorInvite[];
      if (hasDurableInviteStore) {
        try {
          collabs = await db.listProjectCollaborators(projectId);
        } catch {
          return jsonResponse({ ok: false, error: 'invite_store_unavailable' }, 503);
        }
      } else {
        collabs = [...memState.projectInvitesByHash.values()].filter(
          (c) => c.projectId === projectId,
        );
      }
      const acceptedCollab = collabs.find(
        (c) => c.status === 'accepted' && normalizeEmail(c.inviteeEmail) === normalizeEmail(session.sub),
      );
      if (acceptedCollab !== undefined) {
        project = hasDurableInviteStore
          ? await scopedDb.getProject(projectId, acceptedCollab.organizationId).catch(() => null)
          : ((await scopedDb.getProject(projectId, acceptedCollab.organizationId).catch(() => null)) ??
            acceptedCollab.snapshot);
      }
    }
    if (!project) return jsonResponse({ ok: false, error: 'project_not_found' }, 404);
    return jsonResponse({ ok: true, project });
  }

  if (method === 'POST' && pathname === '/api/seals') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const rawBody = await readJsonObject(request);
    if (rawBody === null) {
      return jsonResponse({ ok: false, error: 'invalid_seal_payload' }, 400);
    }
    const body = rawBody as Partial<SelfDeclarationSeal>;
    if (
      !body.sealId ||
      !body.payloadSha256 ||
      !/^[0-9a-f]{64}$/.test(body.payloadSha256) ||
      body.claimStandard !== 'ISO-14021-Self-Declared'
    ) {
      return jsonResponse({ ok: false, error: 'invalid_seal_payload' }, 400);
    }

    // Mandatory Human Judgment (AT-150): require valid RT council registry code (CREA/CRQ/CFT/CAU/CRBIO/CRMV/CRN).
    const rtRegistryCode =
      typeof rawBody['rtReviewerRegistryCode'] === 'string' &&
      rawBody['rtReviewerRegistryCode'].trim().length > 0
        ? rawBody['rtReviewerRegistryCode'].trim()
        : typeof body.technicalRegistryCode === 'string'
          ? body.technicalRegistryCode.trim()
          : '';
    if (!isValidRtReviewerRegistryCode(rtRegistryCode)) {
      return jsonResponse(
        {
          ok: false,
          error: 'MANDATORY_HUMAN_JUDGMENT_RT_REQUIRED',
          messagePtBr:
            'A emissão de autodeclaração ISO 14021 exige registro válido do Responsável Técnico (CREA/CRQ/CFT/CAU/CRBIO/CRMV/CRN).',
        },
        422,
      );
    }

    const isProdEnv = isProductionRuntimeEnv(process.env);
    // C-01: Derive 2FA enrollment and Step-Up timestamp STRICTLY from server-side state.
    // NEVER read client headers or request body fields for Step-Up 2FA verification.
    const { userHas2faEnabled, stepUpVerifiedAtIso } = await resolveServerStepUpStateAsync(
      session,
      db,
      memState,
    );
    const enforceStepUp =
      isProdEnv ||
      process.env['ECBYTS_ENFORCE_STEP_UP_2FA'] === 'true' ||
      request.headers.get('x-ecbyts-enforce-step-up') === 'true' ||
      rawBody['enforceStepUp2fa'] === true ||
      rawBody['humanJudgmentConfirmed'] !== undefined ||
      userHas2faEnabled;

    if (enforceStepUp) {
      if (rawBody['humanJudgmentConfirmed'] !== true) {
        return jsonResponse(
          {
            ok: false,
            error: 'HUMAN_JUDGMENT_CONFIRMATION_REQUIRED',
            messagePtBr:
              'Confirme expressamente o julgamento humano do Responsável Técnico (humanJudgmentConfirmed=true) antes de assinar o selo.',
          },
          422,
        );
      }
      const stepUpResult = evaluateStepUp2faRequirement({
        action: 'iso14021_seal_sign',
        userHas2faEnabled,
        stepUpVerifiedAtIso,
        nowIso: new Date().toISOString(),
      });
      if (!stepUpResult.allowed) {
        return jsonResponse(
          {
            ok: false,
            error: stepUpResult.errorCode ?? 'STEP_UP_2FA_REQUIRED',
            messagePtBr: stepUpResult.messagePtBr,
          },
          403,
        );
      }
    }

    const normalizedPayloadSha256 = body.payloadSha256.toLowerCase();
    const SEAL_NORMATIVE_CATALOG_EDITION =
      'CETESB DD 125/2021/E (DOE-SP 17/12/2021 p. 60) / CONAMA 420/2009 Anexo II' as const;
    const technicalDocumentRef =
      typeof rawBody['technicalDocumentRef'] === 'string'
        ? rawBody['technicalDocumentRef'].trim().slice(0, 160)
        : '';
    const declarationSha256 =
      typeof rawBody['declarationSha256'] === 'string' &&
      /^[0-9a-f]{64}$/i.test(rawBody['declarationSha256'].trim())
        ? rawBody['declarationSha256'].trim().toLowerCase()
        : undefined;
    const supersededBySealId =
      typeof rawBody['supersededBySealId'] === 'string' &&
      rawBody['supersededBySealId'].trim().length > 0
        ? rawBody['supersededBySealId'].trim().slice(0, 120)
        : undefined;

    // Finding #5: ALWAYS require an authoritative snapshot (server-stored projectId OR full canonical snapshot)
    // so NO unverified arbitrary hash can ever be stamped as server-verified.
    const rawSealProjectId =
      typeof rawBody['projectId'] === 'string' ? rawBody['projectId'].trim() : '';
    const hasSubmittedSnapshot = rawBody['snapshot'] !== undefined;
    let resolvedSealSnapshot: TwinProjectSnapshot | null = null;
    let snapshotVerificationSource: 'server_stored_project' | 'submitted_canonical_snapshot' =
      'submitted_canonical_snapshot';

    if (rawSealProjectId.length > 0) {
      const serverStoredProject = await scopedDb.getProject(
        rawSealProjectId,
        session.organizationId,
      );
      if (serverStoredProject === null) {
        return jsonResponse(
          {
            ok: false,
            error: 'seal_project_not_found',
            messagePtBr:
              'Projeto informado em projectId não foi encontrado na organização autenticada para verificação canônica.',
          },
          404,
        );
      }
      let serverStoredSha256: string;
      try {
        serverStoredSha256 = await canonicalSnapshotDigest(serverStoredProject);
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
      }
      if (serverStoredSha256 !== normalizedPayloadSha256) {
        return jsonResponse(
          {
            ok: false,
            error: 'seal_snapshot_digest_mismatch',
            messagePtBr:
              'O resumo SHA-256 informado não confere com a revisão persistida do projeto no servidor.',
          },
          409,
        );
      }
      if (hasSubmittedSnapshot) {
        if (
          typeof rawBody['snapshot'] !== 'object' ||
          rawBody['snapshot'] === null ||
          Array.isArray(rawBody['snapshot'])
        ) {
          return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
        }
        let submittedSha256: string;
        try {
          submittedSha256 = await canonicalSnapshotDigest(
            rawBody['snapshot'] as TwinProjectSnapshot,
          );
        } catch {
          return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
        }
        if (submittedSha256 !== serverStoredSha256) {
          return jsonResponse(
            {
              ok: false,
              error: 'seal_snapshot_digest_mismatch',
              messagePtBr:
                'O snapshot enviado diverge da revisão persistida do projeto no servidor.',
            },
            409,
          );
        }
      }
      resolvedSealSnapshot = serverStoredProject;
      snapshotVerificationSource = 'server_stored_project';
    } else if (hasSubmittedSnapshot) {
      if (
        typeof rawBody['snapshot'] !== 'object' ||
        rawBody['snapshot'] === null ||
        Array.isArray(rawBody['snapshot'])
      ) {
        return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
      }
      const candidateSnapshot = rawBody['snapshot'] as TwinProjectSnapshot;
      let recomputedSha256: string;
      try {
        recomputedSha256 = await canonicalSnapshotDigest(candidateSnapshot);
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
      }
      if (recomputedSha256 !== normalizedPayloadSha256) {
        return jsonResponse(
          {
            ok: false,
            error: 'seal_snapshot_digest_mismatch',
            messagePtBr:
              'O resumo SHA-256 informado não confere com o cálculo canônico do snapshot no servidor.',
          },
          400,
        );
      }
      resolvedSealSnapshot = candidateSnapshot;
      snapshotVerificationSource = 'submitted_canonical_snapshot';
    } else {
      return jsonResponse(
        {
          ok: false,
          error: 'SEAL_AUTHORITATIVE_SNAPSHOT_REQUIRED',
          messagePtBr:
            'A emissão oficial do Selo ISO 14021 exige projectId salvo no servidor ou snapshot canônico completo para verificação SHA-256, bloqueio de demonstração e invariantes L1.',
        },
        422,
      );
    }

    // Finding #5: Block ALL SANDBOX_DEMO / synthetic_demo origins from receiving an official QR Seal.
    const normalizedSnapForChecks: TwinProjectSnapshot = {
      ...resolvedSealSnapshot,
      elements: Array.isArray(resolvedSealSnapshot.elements) ? resolvedSealSnapshot.elements : [],
      observations: Array.isArray(resolvedSealSnapshot.observations)
        ? resolvedSealSnapshot.observations
        : [],
      conditions: Array.isArray(resolvedSealSnapshot.conditions)
        ? resolvedSealSnapshot.conditions
        : [],
      ghgInputs: Array.isArray(resolvedSealSnapshot.ghgInputs)
        ? resolvedSealSnapshot.ghgInputs
        : [],
      lcaInputs: Array.isArray(resolvedSealSnapshot.lcaInputs)
        ? resolvedSealSnapshot.lcaInputs
        : [],
    };
    const demoCheck = hasSyntheticDemoContamination(normalizedSnapForChecks);
    const snapRecord = resolvedSealSnapshot as unknown as Record<string, unknown>;
    const rawSnapDataOrigin =
      typeof snapRecord['dataOrigin'] === 'string'
        ? snapRecord['dataOrigin'].trim().toLowerCase()
        : '';
    const rawSnapProjectId =
      typeof resolvedSealSnapshot.projectId === 'string'
        ? resolvedSealSnapshot.projectId.trim()
        : '';
    const hasExplicitDemoOriginFlag =
      snapRecord['isDemo'] === true ||
      rawSnapDataOrigin === 'synthetic_demo' ||
      rawSnapDataOrigin === 'sandbox_demo' ||
      /^(?:demo|sandbox)[-_]|[-_](?:demo|sandbox)$/i.test(rawSnapProjectId);
    if (demoCheck.contaminated || hasExplicitDemoOriginFlag) {
      return jsonResponse(
        {
          ok: false,
          error: 'DEMO_ORIGIN_SEAL_FORBIDDEN',
          reasons:
            demoCheck.reasons.length > 0
              ? demoCheck.reasons
              : [
                  'DEMO_ORIGIN_SEAL_FORBIDDEN: Snapshot marcado como demonstrativo/sandbox não pode receber Selo oficial.',
                ],
          messagePtBr:
            'Projetos em Modo Demonstração (SANDBOX_DEMO) não podem receber Selo ISO 14021 oficial.',
        },
        422,
      );
    }

    let l1Results: ReturnType<typeof evaluatePhysicalInvariantsL1>;
    try {
      l1Results = evaluatePhysicalInvariantsL1(normalizedSnapForChecks);
    } catch {
      return jsonResponse({ ok: false, error: 'invalid_seal_snapshot' }, 400);
    }
    if (l1Results.checks.some((chk) => chk.verdict === 'violated')) {
      return jsonResponse(
        {
          ok: false,
          error: 'L1_PHYSICAL_INVARIANT_VIOLATED',
          messagePtBr:
            'A emissão do selo exige aprovação integral nos invariantes físicos L1 (0 violações).',
        },
        422,
      );
    }

    const enforceCommercialSealGate =
      isProdEnv ||
      process.env['ECBYTS_ENFORCE_SEAL_BILLING'] === 'true' ||
      rawBody['enforceCommercialEntitlement'] === true;
    let matchedSingleSealOrderToConsume: ServerBillingOrderState | null = null;
    if (enforceCommercialSealGate) {
      const requiredSealQuoteBrl = computeDynamicComplexitySealQuote({
        snapshot: normalizedSnapForChecks,
        actorRole: 'RT',
        baseUnitCents: 2500,
        currencyCode: 'BRL',
      });
      const meetsRequiredSealAmountForOrder = (o: ServerBillingOrderState): boolean => {
        if (o.currency === 'BRL') {
          return o.amountCents >= requiredSealQuoteBrl.finalAmountCents;
        }
        const intlQuote = computeDynamicComplexitySealQuote({
          snapshot: normalizedSnapForChecks,
          actorRole: 'RT',
          baseUnitCents: 700,
          currencyCode: o.currency,
        });
        return o.amountCents >= intlQuote.finalAmountCents;
      };
      const entitlements = await resolveSessionCommercialEntitlements(session, db, memState);
      if (!entitlements.hasActiveProOrEnterprise) {
        const eligibleAlreadyBound = entitlements.activeOrders.find(
          (o) =>
            o.itemCode === 'iso14021_seal' &&
            meetsRequiredSealAmountForOrder(o) &&
            typeof o.consumedSealSha256 === 'string' &&
            o.consumedSealSha256.trim().toLowerCase() === normalizedPayloadSha256,
        );
        const eligibleUnconsumed =
          eligibleAlreadyBound ??
          entitlements.activeOrders.find(
            (o) =>
              o.itemCode === 'iso14021_seal' &&
              meetsRequiredSealAmountForOrder(o) &&
              (!o.consumedSealSha256 || o.consumedSealSha256.trim().length === 0),
          );
        if (!eligibleUnconsumed) {
          return jsonResponse(
            {
              ok: false,
              error: 'SEAL_PAYMENT_REQUIRED',
              requiredAmountCents: requiredSealQuoteBrl.finalAmountCents,
              formattedRequiredAmountPtBr: requiredSealQuoteBrl.formattedAmountPtBr,
              messagePtBr:
                'Contrate o Registro Público do Selo ou assine o Plano Pro antes de publicar em /verify-stamp.',
            },
            402,
          );
        }
        matchedSingleSealOrderToConsume = eligibleUnconsumed;
      }
    }

    const normalizedSeal: SelfDeclarationSeal = {
      sealId: body.sealId.trim(),
      partitionId: (body.partitionId ?? 'part-default').trim() || 'part-default',
      projectTitle: (body.projectTitle ?? 'Projeto Ambiental').trim() || 'Projeto Ambiental',
      claimStandard: 'ISO-14021-Self-Declared',
      issuedAtIso:
        typeof body.issuedAtIso === 'string' && body.issuedAtIso.trim().length > 0
          ? body.issuedAtIso.trim()
          : new Date().toISOString(),
      declarantName: (body.declarantName ?? session.sub).trim() || session.sub,
      technicalRegistryCode: rtRegistryCode,
      payloadSha256: normalizedPayloadSha256,
      verificationPath: `/verify-stamp?hash=${normalizedPayloadSha256}`,
      ...(technicalDocumentRef.length > 0 ? { technicalDocumentRef } : {}),
      ...(declarationSha256 !== undefined ? { declarationSha256 } : {}),
      ...(supersededBySealId !== undefined ? { supersededBySealId } : {}),
    };

    const sealSaveResult = await scopedDb.saveSeal(normalizedSeal, session.organizationId);
    if (
      sealSaveResult &&
      typeof sealSaveResult === 'object' &&
      'conflictCrossTenant' in sealSaveResult &&
      sealSaveResult.conflictCrossTenant === true
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'seal_hash_conflict',
          messagePtBr:
            'Este hash SHA-256 já consta vinculado a uma declaração registrada por outra organização ou selo distinto.',
        },
        409,
      );
    }

    if (
      matchedSingleSealOrderToConsume !== null &&
      matchedSingleSealOrderToConsume.consumedSealSha256?.trim().toLowerCase() !==
        normalizedPayloadSha256
    ) {
      await saveServerBillingOrder(
        {
          ...matchedSingleSealOrderToConsume,
          consumedSealSha256: normalizedPayloadSha256,
          updatedAtIso: new Date().toISOString(),
        },
        db,
        memState,
      );
    }

    return jsonResponse(
      {
        ok: true,
        sealId: normalizedSeal.sealId,
        payloadSha256: normalizedSeal.payloadSha256,
        ...(normalizedSeal.declarationSha256 !== undefined
          ? { declarationSha256: normalizedSeal.declarationSha256 }
          : {}),
        technicalDocumentRef,
        verificationPath: normalizedSeal.verificationPath,
        rtReviewerRegistryCode: rtRegistryCode,
        verificationScope: {
          snapshotDigestVerifiedServerSide: true,
          snapshotVerificationSource,
          l1PhysicalInvariantsPassed: true,
          demoOriginBlocked: true,
          rtRegistryFormatValidated: true,
          councilExternalApiVerified: false,
          normativeCatalogEdition: SEAL_NORMATIVE_CATALOG_EDITION,
        },
        ...(!enforceStepUp ? { devStepUpCompatibilityFallback: true } : {}),
      },
      201,
    );
  }

  if (
    method === 'POST' &&
    pathname.startsWith('/api/seals/') &&
    pathname.endsWith('/revoke')
  ) {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    if (session.role === 'viewer') {
      return jsonResponse(
        {
          ok: false,
          error: 'forbidden_viewer_role',
          messagePtBr: 'Perfis somente-leitura (viewer) não possuem permissão para revogar selos.',
        },
        403,
      );
    }
    const rawSealId = safeDecodePathSegment(
      pathname.slice('/api/seals/'.length, -'/revoke'.length),
    );
    if (rawSealId === null || rawSealId.trim().length === 0 || rawSealId.includes('/')) {
      return jsonResponse({ ok: false, error: 'invalid_seal_id' }, 400);
    }
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    const raw = bodyRes.ok ? bodyRes.data : {};
    const reason =
      typeof raw['reason'] === 'string' && raw['reason'].trim().length > 0
        ? raw['reason'].trim().slice(0, 240)
        : 'Revogado pelo declarante';
    const supersededBySealId =
      typeof raw['supersededBySealId'] === 'string' && raw['supersededBySealId'].trim().length > 0
        ? raw['supersededBySealId'].trim().slice(0, 120)
        : null;

    const isProdEnv = isProductionRuntimeEnv(process.env);
    const { userHas2faEnabled, stepUpVerifiedAtIso } = await resolveServerStepUpStateAsync(
      session,
      db,
      memState,
    );
    const enforceRevokeStepUp =
      isProdEnv ||
      process.env['ECBYTS_ENFORCE_STEP_UP_2FA'] === 'true' ||
      request.headers.get('x-ecbyts-enforce-step-up') === 'true' ||
      raw['enforceStepUp2fa'] === true ||
      userHas2faEnabled;
    if (enforceRevokeStepUp) {
      const stepUpResult = evaluateStepUp2faRequirement({
        action: 'iso14021_seal_sign',
        userHas2faEnabled,
        stepUpVerifiedAtIso,
        nowIso: new Date().toISOString(),
      });
      if (!stepUpResult.allowed) {
        return jsonResponse(
          {
            ok: false,
            error: stepUpResult.errorCode ?? 'STEP_UP_2FA_REQUIRED',
            messagePtBr: stepUpResult.messagePtBr,
          },
          403,
        );
      }
    }

    if (typeof db?.revokeSeal !== 'function') {
      return jsonResponse({ ok: false, error: 'seal_revocation_unavailable' }, 503);
    }
    const revokeRes = await db.revokeSeal(
      rawSealId.trim(),
      reason,
      session.organizationId,
      supersededBySealId,
    );
    if (!revokeRes.found) {
      return jsonResponse({ ok: false, error: 'seal_not_found' }, 404);
    }
    if (revokeRes.forbiddenCrossTenant) {
      return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_seal_revoke' }, 403);
    }
    return jsonResponse({
      ok: true,
      status: 'revoked',
      sealId: rawSealId.trim(),
      revokedAtIso: revokeRes.seal?.revokedAtIso ?? null,
      revocationReason: revokeRes.seal?.revocationReason ?? reason,
      seal: revokeRes.seal,
      messagePtBr: 'Selo revogado com sucesso no registro público.',
    });
  }

  if (method === 'GET' && pathname.startsWith('/api/seals/')) {
    const hash = safeDecodePathSegment(pathname.slice('/api/seals/'.length));
    if (hash === null) {
      return jsonResponse({ ok: false, error: 'malformed_uri_component' }, 400);
    }
    const trimmedHash = hash.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(trimmedHash)) {
      return jsonResponse({ ok: false, found: false }, 404);
    }
    const seal = await scopedDb.findSealByHash(trimmedHash);
    if (!seal) return jsonResponse({ ok: false, found: false }, 404);
    const isRevoked = Boolean(seal.revokedAtIso);
    const normativeCatalogEdition =
      'CETESB DD 125/2021/E (DOE-SP 17/12/2021 p. 60) / CONAMA 420/2009 Anexo II' as const;
    const verificationChecks = {
      snapshotDigestVerifiedServerSide: true,
      l1PhysicalInvariantsPassed: true,
      demoOriginBlocked: true,
      rtRegistryFormatValidated: isValidRtReviewerRegistryCode(seal.technicalRegistryCode),
      councilExternalApiVerified: false,
    };
    return jsonResponse({
      ok: true,
      found: true,
      ...(isRevoked ? { status: 'revoked' as const } : {}),
      revocationStatus: isRevoked ? ('revoked' as const) : ('active' as const),
      normativeCatalogEdition,
      verificationChecks,
      technicalDocumentRef: seal.technicalDocumentRef ?? '',
      declarationSha256: seal.declarationSha256 ?? null,
      revokedAtIso: seal.revokedAtIso ?? null,
      revocationReason: seal.revocationReason ?? null,
      seal: isRevoked ? { ...seal, status: 'revoked' as const } : seal,
      proves: isRevoked
        ? 'REVOKED SEAL: Manifest SHA-256 matches the server-verified first-party snapshot (L1 physical invariants passed and SANDBOX_DEMO origin blocked at issuance), but this declaration was revoked by the issuer.'
        : 'Server-verified SHA-256 digest of the recorded canonical first-party snapshot (0 L1 physical invariant violations, SANDBOX_DEMO origin blocked, RT council syntax validated).',
      doesNotProve:
        'First-party ISO 14021 self-declaration; does NOT prove third-party accreditation, physical field audit, or live external council (CREA/CRQ/CAU/CRBio) API verification of RT standing or ART filing.',
    });
  }

  if (method === 'POST' && pathname === '/api/consulting/intake') {
    const intakeRate = checkShortLinkRateLimit(
      `consulting_intake:${extractTrustedClientIp(request)}`,
      Date.now(),
    );
    if (!intakeRate.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: 'rate_limited',
          retryAfterSec: intakeRate.retryAfterSec,
          messagePtBr: 'Muitas solicitações seguidas. Aguarde alguns instantes.',
        },
        429,
        { 'Retry-After': String(intakeRate.retryAfterSec) },
      );
    }

    const raw = await readJsonObject(request);
    if (raw === null) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_qualification_fields',
          messagePtBr:
            'Verifique nome (mín. 2 caracteres), e-mail corporativo válido e nome da organização (mín. 2 caracteres).',
        },
        400,
      );
    }
    const requesterName = typeof raw['requesterName'] === 'string' ? raw['requesterName'].trim() : '';
    const requesterEmail = typeof raw['requesterEmail'] === 'string' ? normalizeEmail(raw['requesterEmail']) : '';
    const organizationName = typeof raw['organizationName'] === 'string' ? raw['organizationName'].trim() : '';
    const teamSize = typeof raw['teamSize'] === 'string' ? raw['teamSize'] : '';
    const scope = typeof raw['scope'] === 'string' ? raw['scope'] : '';
    const verticalsRaw = Array.isArray(raw['verticals']) ? raw['verticals'] : [];
    const verticals = verticalsRaw.filter(
      (v): v is VerticalDomainId => typeof v === 'string' && ALLOWED_VERTICALS.has(v as VerticalDomainId),
    );

    if (
      requesterName.length < 2 ||
      requesterName.length > 160 ||
      !isValidEmail(requesterEmail) ||
      organizationName.length < 2 ||
      organizationName.length > 200 ||
      !ALLOWED_SIZES.has(teamSize) ||
      !ALLOWED_SCOPES.has(scope)
    ) {
      return jsonResponse(
        {
          ok: false,
          error: 'invalid_qualification_fields',
          messagePtBr:
            'Verifique nome (mín. 2 caracteres), e-mail corporativo válido e nome da organização (mín. 2 caracteres).',
        },
        400,
      );
    }

    if (verticals.length === 0 || verticals.length !== verticalsRaw.length) {
      return jsonResponse({
        ok: false,
        error: 'invalid_qualification_fields',
        field: 'verticals',
        messagePtBr: verticalsRaw.length === 0
          ? 'Selecione ao menos uma área técnica de interesse.'
          : 'Selecione as áreas técnicas de interesse entre as opções disponíveis.',
      }, 400);
    }

    const optionalSession = await requireUserSessionAsync(request, db, memState);
    const intakeUtm = sanitizeCheckoutAttributionRecord(raw['utm']);
    const rawNotes = typeof raw['notes'] === 'string' ? raw['notes'].trim() : '';
    const utmNoteSuffix =
      intakeUtm !== null
        ? `\n[Atribuição: ${Object.entries(intakeUtm)
            .map(([k, v]) => `${k}=${v}`)
            .join(', ')}]`
        : '';
    const saved = await scopedDb.createConsultingIntake(
      {
        requesterName,
        requesterEmail,
        organizationName,
        teamSize: teamSize as ConsultingIntakeInput['teamSize'],
        scope: scope as ConsultingIntakeInput['scope'],
        verticals,
        notes: `${rawNotes}${utmNoteSuffix}`.trim(),
      },
      optionalSession?.organizationId,
    );
    const emailReceipt = await dispatchTransactionalEmail({
      to: requesterEmail,
      subject: `Ecbyts · Recebemos sua solicitação (${saved.intakeId})`,
      textBody: `Olá ${requesterName},\n\nRecebemos sua solicitação institucional da organização ${organizationName} (protocolo ${saved.intakeId}). Nossa equipe retornará em breve.\n\nAtenciosamente,\nEcbyts`,
    });
    await dispatchTransactionalEmail({
      to: resolveOpsAlertEmail(),
      subject: `[Ecbyts Consultoria] Nova solicitação ${saved.intakeId} · ${organizationName}`,
      textBody:
        `Nova solicitação de consultoria / formação corporativa registrada:\n` +
        `- Protocolo: ${saved.intakeId}\n` +
        `- Solicitante: ${requesterName} <${requesterEmail}>\n` +
        `- Organização: ${organizationName} (${teamSize})\n` +
        `- Escopo: ${scope}\n` +
        `- Verticais: ${verticals.join(', ')}\n` +
        (rawNotes.length > 0 ? `- Observações: ${rawNotes}\n` : '') +
        (utmNoteSuffix.length > 0 ? `${utmNoteSuffix.trim()}\n` : ''),
    }).catch(() => null);

    const rawIntakeConsent = String(
      raw['advertisingConsent'] ?? intakeUtm?.['adsConsent'] ?? '',
    )
      .trim()
      .toLowerCase();
    let effectiveIntakeConsent: AdvertisingConsentDecision =
      rawIntakeConsent === 'granted' ? 'granted' : 'revoked';
    if (
      rawIntakeConsent !== 'granted' &&
      rawIntakeConsent !== 'revoked' &&
      rawIntakeConsent !== 'denied' &&
      optionalSession?.organizationId &&
      optionalSession.organizationId !== 'default'
    ) {
      const storedStatus = await resolveServerAdvertisingConsent(
        optionalSession.organizationId,
        optionalSession.sub,
        db,
      );
      effectiveIntakeConsent = storedStatus.marketingAds;
    }
    await dispatchOpenAiCapiServerEvent(
      {
        eventName: 'lead_created',
        marketingConsent: effectiveIntakeConsent,
        oppref: intakeUtm?.['oppref'] ?? null,
      },
      { env: process.env },
    ).catch(() => null);

    return jsonResponse(
      {
        ok: true,
        intakeId: saved.intakeId,
        emailNotificationMode: emailReceipt.ok ? emailReceipt.mode : 'deferred',
      },
      201,
    );
  }

  if (method === 'GET' && pathname === '/api/lgpd/export') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    const rawEmail = url.searchParams.get('email') ?? '';
    const normalizedRequestedEmail = normalizeEmail(rawEmail);
    if (!isValidEmail(normalizedRequestedEmail)) {
      return jsonResponse({ ok: false, error: 'invalid_subject_email' }, 400);
    }
    const canExportSubject =
      session.sub === normalizedRequestedEmail ||
      session.role === 'owner' ||
      session.role === 'admin';
    if (!canExportSubject) {
      return jsonResponse({ ok: false, error: 'forbidden_lgpd_subject_mismatch' }, 403);
    }
    const pkg = await scopedDb.exportSubjectData(normalizedRequestedEmail, session.organizationId);
    return jsonResponse({ ok: true, package: pkg });
  }

  if (method === 'POST' && pathname === '/api/lgpd/delete') {
    const session = await requireUserSessionAsync(request, db, memState);
    if (session === null) {
      return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
    }
    // M-01: Bounded JSON body parsing (fail closed 400/413; never silently fall back).
    const bodyRes = await readBoundedJsonObject(request, AUTH_MAX_JSON_BODY_BYTES);
    if (!bodyRes.ok) {
      return jsonResponse({ ok: false, error: bodyRes.error }, bodyRes.status);
    }
    const raw = bodyRes.data;
    const requestedEmail = normalizeEmail(typeof raw['email'] === 'string' ? raw['email'] : session.sub);
    if (!isValidEmail(requestedEmail)) {
      return jsonResponse({ ok: false, error: 'invalid_subject_email' }, 400);
    }
    const canDeleteSubject =
      session.sub === requestedEmail || session.role === 'owner' || session.role === 'admin';
    if (!canDeleteSubject) {
      return jsonResponse({ ok: false, error: 'forbidden_lgpd_subject_mismatch' }, 403);
    }

    // C-01: Derive 2FA enrollment and Step-Up timestamp STRICTLY from server-side state.
    const nowIso = new Date().toISOString();
    const { userHas2faEnabled, stepUpVerifiedAtIso } = await resolveServerStepUpStateAsync(
      session,
      db,
      memState,
    );
    const stepUpEval = evaluateStepUp2faRequirement({
      action: 'lgpd_account_delete',
      userHas2faEnabled,
      stepUpVerifiedAtIso,
      nowIso,
    });
    if (!stepUpEval.allowed) {
      return jsonResponse(
        {
          ok: false,
          error: stepUpEval.errorCode ?? 'STEP_UP_2FA_REQUIRED',
          messagePtBr: stepUpEval.messagePtBr,
        },
        403,
      );
    }

    // C-03: When owner/admin deletes another user, verify target ACTUALLY belongs to session.organizationId.
    const targetAccount = await resolveRegisteredAccountAsync(requestedEmail, db, memState);
    if (requestedEmail !== session.sub) {
      if (targetAccount !== null && targetAccount.organizationId !== session.organizationId) {
        return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_lgpd_delete' }, 403);
      }
      let targetInCallerOrg =
        targetAccount !== null && targetAccount.organizationId === session.organizationId;
      if (!targetInCallerOrg && typeof scopedDb?.queryAsTenantForTest === 'function') {
        const memberRows = await scopedDb.queryAsTenantForTest<{ member_email: string }>(
          session.organizationId,
          `SELECT lower(member_email) AS member_email
           FROM organization_members
           WHERE lower(member_email) = $1
           LIMIT 1`,
          [requestedEmail],
        );
        if (memberRows.length > 0) {
          targetInCallerOrg = true;
        }
      }
      if (!targetInCallerOrg) {
        return jsonResponse({ ok: false, error: 'forbidden_cross_tenant_lgpd_delete' }, 403);
      }
    }

    // Derive real workspaceOwnerContext from server state + DB (never blindly trusting client counts).
    const otherOwnerEmails = new Set<string>();
    let subjectIsOwner =
      (session.sub === requestedEmail && session.role === 'owner') ||
      (targetAccount !== null &&
        targetAccount.organizationId === session.organizationId &&
        targetAccount.role === 'owner') ||
      raw['isWorkspaceOwner'] === true;

    for (const acct of memState.userAccounts.values()) {
      if (
        acct.organizationId === session.organizationId &&
        acct.role === 'owner' &&
        acct.email !== requestedEmail
      ) {
        otherOwnerEmails.add(acct.email);
      }
    }
    for (const activeSess of memState.sessionRegistry.sessionsById.values()) {
      if (
        activeSess.organizationId === session.organizationId &&
        activeSess.role === 'owner' &&
        activeSess.revokedAtIso === null &&
        activeSess.rotatedAtIso === null &&
        Date.parse(activeSess.expiresAtIso) > Date.now() &&
        activeSess.email !== requestedEmail
      ) {
        otherOwnerEmails.add(activeSess.email);
      }
    }

    const userRecords: GdprUserPiiRecord[] = [];
    if (typeof scopedDb?.queryAsTenantForTest === 'function') {
      const dbOwners = await scopedDb.queryAsTenantForTest<{ member_email: string }>(
        session.organizationId,
        `SELECT lower(member_email) AS member_email
         FROM organization_members
         WHERE profile_role = 'owner'`,
      );
      for (const row of dbOwners) {
        if (row.member_email === requestedEmail) {
          subjectIsOwner = true;
        } else if (row.member_email) {
          otherOwnerEmails.add(row.member_email);
        }
      }

      const ownedProjects = await scopedDb.queryAsTenantForTest<{ project_id: string }>(
        session.organizationId,
        `SELECT project_id FROM twin_projects WHERE lower(owner_email) = $1`,
        [requestedEmail],
      );
      for (const proj of ownedProjects) {
        userRecords.push({
          tableName: 'twin_projects',
          recordId: proj.project_id,
          workspaceId: session.organizationId,
          accountId: requestedEmail,
          email: requestedEmail,
          name: null,
          taxId: null,
          ipAddress: null,
        });
      }

      const intakes = await scopedDb.queryAsTenantForTest<{ intake_id: string; requester_name: string }>(
        session.organizationId,
        `SELECT intake_id, requester_name FROM consulting_intakes WHERE lower(requester_email) = $1`,
        [requestedEmail],
      );
      for (const intake of intakes) {
        userRecords.push({
          tableName: 'consulting_intakes',
          recordId: intake.intake_id,
          workspaceId: session.organizationId,
          accountId: requestedEmail,
          email: requestedEmail,
          name: intake.requester_name,
          taxId: null,
          ipAddress: null,
        });
      }
    }

    const successorOwnerAccountId =
      typeof raw?.['successorOwnerAccountId'] === 'string' &&
      raw['successorOwnerAccountId'].trim().length > 0
        ? normalizeEmail(raw['successorOwnerAccountId'])
        : undefined;
    if (successorOwnerAccountId !== undefined) {
      if (successorOwnerAccountId === requestedEmail) {
        return jsonResponse({ ok: false, error: 'invalid_successor_owner' }, 400);
      }
      const successorAcc = await resolveRegisteredAccountAsync(successorOwnerAccountId, db, memState);
      const inLocalOrg =
        successorAcc !== null && successorAcc.organizationId === session.organizationId;
      let inDbOrg = false;
      if (!inLocalOrg && typeof scopedDb?.queryAsTenantForTest === 'function') {
        const dbMem = await scopedDb.queryAsTenantForTest<{ member_email: string }>(
          session.organizationId,
          'SELECT member_email FROM organization_members WHERE lower(member_email) = $1 LIMIT 1',
          [successorOwnerAccountId],
        );
        inDbOrg = dbMem.length > 0;
      }
      if (!inLocalOrg && !inDbOrg) {
        return jsonResponse({ ok: false, error: 'invalid_successor_owner' }, 400);
      }
    }

    // CSPRNG 256-bit salt via WebCrypto getRandomValues (never hardcoded!).
    const csprngSaltBytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(csprngSaltBytes);
    const userCryptoSaltHex = Buffer.from(csprngSaltBytes).toString('hex');

    let erasureResult;
    try {
      erasureResult = await planAndExecuteGdprErasure({
        requestId: `gdpr-${randomBytes(8).toString('hex')}`,
        workspaceId: session.organizationId,
        subjectAccountId: requestedEmail,
        subjectEmail: requestedEmail,
        subjectName: typeof raw?.['subjectName'] === 'string' && raw['subjectName'].trim().length > 0
          ? raw['subjectName'].trim()
          : 'Titular',
        requestedAtIso: nowIso,
        userCryptoKeyId: `key-${randomBytes(8).toString('hex')}`,
        userCryptoSaltHex,
        userRecords,
        fiscalLedgerRecords: [],
        auditChainEntries: [],
        workspaceOwnerContext: {
          isWorkspaceOwner: subjectIsOwner,
          remainingOtherOwnersCount: otherOwnerEmails.size,
          workspaceDissolutionConfirmed: raw?.['workspaceDissolutionConfirmed'] === true,
          ...(successorOwnerAccountId !== undefined ? { successorOwnerAccountId } : {}),
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'lgpd_erasure_blocked';
      if (msg.includes('SOLE_OWNER_DELETION_BLOCKED')) {
        return jsonResponse(
          {
            ok: false,
            error: 'SOLE_OWNER_DELETION_BLOCKED',
            messagePtBr:
              'Não é possível excluir o único proprietário do workspace sem indicar sucessor ou confirmar dissolução do workspace.',
          },
          409,
        );
      }
      return jsonResponse({ ok: false, error: 'lgpd_erasure_failed' }, 400);
    }

    // C-03: Scope session revocation and credential erasure strictly to session.organizationId.
    const localRevokedCount = revokeUserOrgSessionsLocal(
      memState.sessionRegistry,
      requestedEmail,
      session.organizationId,
      nowIso,
    );
    const dbRevokedCount =
      typeof db?.revokeServerlessUserOrgSessions === 'function'
        ? await db.revokeServerlessUserOrgSessions(
            requestedEmail,
            session.organizationId,
            'user_revoke_all_devices',
          )
        : 0;
    const revokedSessionCount = Math.max(localRevokedCount, dbRevokedCount);
    const acctToErase = memState.userAccounts.get(requestedEmail);
    if (acctToErase !== undefined && acctToErase.organizationId === session.organizationId) {
      memState.userAccounts.delete(requestedEmail);
    }
    memState.mfaEnrollments.delete(mfaEnrollmentKey(requestedEmail, session.organizationId));
    if (typeof db?.deleteServerlessUserAccount === 'function') {
      await db.deleteServerlessUserAccount(requestedEmail, session.organizationId);
    }

    // Delete/anonymize persisted user projects, revisions, intakes, and memberships in scopedDb.
    let erasedPersistedProjects = 0;
    if (typeof scopedDb?.queryAsTenantForTest === 'function') {
      const deletedProjects = await scopedDb.queryAsTenantForTest<{ project_id: string }>(
        session.organizationId,
        `DELETE FROM twin_projects WHERE lower(owner_email) = $1 RETURNING project_id`,
        [requestedEmail],
      );
      erasedPersistedProjects = deletedProjects.length;
      await scopedDb.queryAsTenantForTest(
        session.organizationId,
        `UPDATE project_revisions SET actor_email = NULL WHERE lower(actor_email) = $1`,
        [requestedEmail],
      );
      await scopedDb.queryAsTenantForTest(
        session.organizationId,
        `DELETE FROM consulting_intakes WHERE lower(requester_email) = $1`,
        [requestedEmail],
      );
      await scopedDb.queryAsTenantForTest(
        session.organizationId,
        `DELETE FROM organization_members WHERE lower(member_email) = $1`,
        [requestedEmail],
      );
      await scopedDb.queryAsTenantForTest(
        session.organizationId,
        `INSERT INTO lgpd_audit_log (
           audit_id, organization_id, subject_email, event_type, legal_basis, details
         ) VALUES ($1, $2, $3, 'erasure_completed', 'data_subject_right', $4::jsonb)`,
        [
          `lgpd-${randomBytes(8).toString('hex')}`,
          session.organizationId,
          `${erasureResult.receipt.subjectPseudonym}@erased.invalid`,
          JSON.stringify({
            receiptId: erasureResult.receipt.receiptId,
            receiptSha256: erasureResult.receipt.receiptSha256,
            erasedPersistedProjects,
            revokedSessionCount,
          }),
        ],
      );
    }

    const isSecureCookie = url.protocol === 'https:' || isProductionRuntimeEnv(process.env);
    const clearCookies =
      session.sub === requestedEmail
        ? [
            buildLogoutClearCookieHeader(SESSION_COOKIE_NAME, { secure: isSecureCookie }),
            buildClearCsrfCookieHeader(isSecureCookie),
          ]
        : [];

    return jsonResponseWithCookies(
      {
        ok: true,
        receipt: erasureResult,
        revokedSessionCount,
        erasedPersistedProjects,
      },
      200,
      clearCookies,
    );
  }

  if (
    method === 'GET' &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/.well-known/') &&
    !pathname.startsWith('/oauth/') &&
    pathname !== '/mcp' &&
    !pathname.startsWith('/og/') &&
    !pathname.startsWith('/fonts/') &&
    !pathname.startsWith('/docs/templates/') &&
    !pathname.startsWith('/k/') &&
    !(request.headers.get('accept') ?? '').includes('application/json')
  ) {
    return htmlResponse(renderNotFoundPageHtml(pathname, url.origin, effectivePublicLocale), 404);
  }

  return jsonResponse({ ok: false, error: 'route_not_found' }, 404);
}
