// AGPL-3.0-only - Clean-room lazy panel for Workspace Auth/RBAC, Collaboration, Community, LGPD, Plans/Billing, AI Routing & Offline Recovery (AT-103).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  createLocalGuestSession,
  upgradeGuestSessionToAuthenticated,
  validateSaml2IdpConfig,
} from '../domain/authInviteSsoEngine.ts';
import {
  GOVERNANCE_ROLES,
  evaluateRbacAuthorization,
  getRolePermissions,
  type GovernanceRole,
} from '../domain/rbacTechnicalGovernance.ts';
import {
  applyCollabPatch,
  createCollabDocumentState,
  createCollabPresenceState,
  updatePeerPresence,
} from '../domain/collabBroadcastSync.ts';
import {
  createForumTopic,
  screenCommunityPostContent,
} from '../domain/communityForumEnrichment.ts';
import {
  buildDefaultOrgRetentionPolicy,
  evaluateCurrentConsentStatus,
  recordConsentDecision,
  type ConsentStatusEvaluation,
} from '../domain/consentRetentionPolicy.ts';
import {
  buildLgpdPortabilityExport,
  verifyPortabilityBundleIntegrity,
  type LgpdPortabilityBundle,
} from '../domain/lgpdPortabilityErasure.ts';
import {
  trackGoogleAdsConversion,
  updateGoogleConsentModeV2,
} from '../domain/googleAdsConsentAndSeoEngine.ts';
import {
  PLAN_TIER_CATALOG,
  appendCreditTransaction,
  computeLedgerBalance,
  createCreditLedger,
  evaluatePlanEntitlement,
  formatBrlCents,
  type PlanTier,
} from '../domain/plansAndCreditsLedger.ts';
import {
  createEmptyCheckoutIntentRegistry,
  createIdempotentCheckoutIntent,
  signStripeWebhookHeader,
  verifyStripeWebhookSignature,
} from '../domain/paymentsWebhookIdempotency.ts';
import {
  buildDefaultEcbtProviderCatalog,
  selectLlmRoutePlan,
  type LlmTaskTier,
} from '../domain/ecbtLlmProviderRouter.ts';
import {
  createMemoryOfflineStore,
  recoverLatestHealthyCheckpoint,
  saveLocalCheckpoint,
  type CheckpointRecoveryResult,
} from '../domain/offlineAutosaveRecovery.ts';
import {
  PASSKEY_RP_POLICY,
  STEP_UP_2FA_POLICY_CATALOG,
  buildOtpAuthUri,
  evaluateStepUp2faRequirement,
  generateBase32TotpSecret,
  generateRecoveryCodes,
  isWebAuthnPasskeySupportedInRuntime,
  verifyTotpCode,
  type RecoveryCodeRecord,
  type StepUp2faRequirementLevel,
  type StepUpActionKind,
} from '../domain/twoFactorAuthStepUpEngine.ts';
import {
  cacheAuthenticatedSessionToken,
  captureAndReadMarketingAttributionFromSearch,
  clearCachedAuthSession,
  fetchProfessionalProfileFromServer,
  hasProPlanDeepLinkParam,
  isSafeBillingCheckoutUrl,
  readCsrfCookieToken,
  resolveCheckoutReturnBannerFromSearch,
  validateBrazilCpfOrCnpjClient,
  type CheckoutPaymentProvider,
} from './localPersistenceClient.ts';
import { evaluatePhysicalInvariantsL1 } from '../domain/custodyV2.ts';
import { validateProfessionalCouncilRegistry } from '../domain/technicalMeritAndMarketplaceHonestyEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import { TechnicalMeritPrivatePanel } from './TechnicalMeritPrivatePanel.tsx';
import {
  LEGAL_COMPLIANCE_LINKS,
  buildLgpdDeletionSummary,
  classifyLocalStorageKeysForLgpdCleanup,
  exportLocalDataPayload,
} from '../domain/cadVertexAndSealZoomEngine.ts';

function downloadBlobSafe(filename: string, content: string, mimeType: string): boolean {
  if (
    typeof document === 'undefined' ||
    !document.body ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof Blob === 'undefined'
  ) {
    return false;
  }
  let objectUrl: string | null = null;
  let link: HTMLAnchorElement | null = null;
  try {
    const blob = new Blob([content], { type: mimeType });
    objectUrl = URL.createObjectURL(blob);
    link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    return true;
  } catch {
    return false;
  } finally {
    if (link !== null) {
      link.remove();
    }
    if (objectUrl !== null) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // Ignore revoke failures in restricted runtimes
      }
    }
  }
}

export { hasProPlanDeepLinkParam };

export interface WorkspaceAccountCommunityPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly authToken?: string | null;
  readonly authUserEmail?: string | null;
  readonly onRequestLogin?: () => void;
  readonly onRequestCheckoutLogin?: (
    sku: 'pro_monthly' | 'pro_annual' | 'iso14021_seal',
    paymentMode?: 'pix_one_time' | 'subscription',
  ) => void;
}

type WorkspaceAccountSubTab =
  | 'account_security'
  | 'billing_license'
  | 'teams_workspaces'
  | 'community_ecosystem';

const WORKSPACE_ACCOUNT_SUBTABS: readonly {
  readonly id: WorkspaceAccountSubTab;
  readonly label: string;
  readonly count: number;
}[] = [
  { id: 'account_security', label: 'Conta & Segurança', count: 6 },
  { id: 'billing_license', label: 'Licença & Assinatura', count: 3 },
  { id: 'teams_workspaces', label: 'Equipes & Workspaces', count: 3 },
  { id: 'community_ecosystem', label: 'Comunidade & Ecossistema', count: 2 },
];

interface RecentCommunitySupportEntry {
  readonly itemCode: string;
  readonly amountCents: number;
  readonly recipientHandle: string;
  readonly provider: string;
  readonly paidAtIso: string;
}

function hasCommunityCoffeeDeepLinkParam(): boolean {
  try {
    const search = globalThis.location?.search ?? '';
    if (!search) return false;
    const item = new URLSearchParams(search).get('item')?.trim().toLowerCase() ?? '';
    return (
      item === 'community_coffee_support' ||
      item === 'community_coffee_pix' ||
      item === 'community_coffee_card'
    );
  } catch {
    return false;
  }
}

function normalizeRecipientHandleForApi(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) return 'comunidade-ecbyts';
  const withoutAt = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  const ascii = withoutAt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9._-]/g, '')
    .slice(0, 40);
  return ascii.length >= 2 ? ascii : 'comunidade-ecbyts';
}

const TWO_FACTOR_POLICY_DISPLAY_ORDER: readonly StepUpActionKind[] = [
  'free_local_studio',
  'rt_human_judgment_lock',
  'iso14021_seal_sign',
  'prize_payout_release',
  'bank_or_pix_change',
  'lgpd_account_delete',
  'enterprise_org_member',
  'standard_user_login',
];

function formatRequirementBadgePtBr(level: StepUp2faRequirementLevel): {
  readonly label: string;
  readonly tone: 'compliant' | 'alert_vp' | 'exceeded_vi';
} {
  switch (level) {
    case 'never_required':
      return { label: 'Nunca trava', tone: 'compliant' };
    case 'mandatory_step_up':
      return { label: 'Obrigatório (confirmação extra · 10 min)', tone: 'exceeded_vi' };
    case 'org_policy_enforced':
      return { label: 'Política da organização', tone: 'alert_vp' };
    case 'optional_recommended':
      return { label: 'Opcional (recomendado)', tone: 'alert_vp' };
  }
}

interface TotpLocalEnrollmentState {
  readonly secretBase32: string;
  readonly otpAuthUri: string;
  readonly recoveryPlaintextOnce: readonly string[];
  readonly recoveryRecords: readonly RecoveryCodeRecord[];
  readonly lastAcceptedStep: number | null;
  readonly verifiedAtIso: string | null;
  readonly mode: 'server' | 'local_demo';
}

const DEMO_ORG_ID = 'org-ecbyts-demo';
const DEMO_USER_ID = 'user-rt-001';
const DEMO_POLICY_SHA256 =
  '1111111111111111111111111111111111111111111111111111111111111111';
const DEMO_WEBHOOK_LOCAL_KEY = 'ecbyts-local-webhook-hmac-demo-key-32b';

const GOVERNANCE_ROLE_LABELS_PT_BR: Readonly<Record<GovernanceRole, string>> = {
  owner: 'Proprietário da Organização',
  admin: 'Administrador',
  technical_responsible: 'Responsável Técnico (RT)',
  analyst: 'Modelador / Analista Técnico',
  auditor: 'Auditor Independente',
  viewer: 'Visualizador (Somente Leitura)',
};

const SCREENING_DECISION_LABELS_PT_BR: Readonly<Record<string, string>> = {
  AUTO_APPROVED: 'Aprovado para publicação',
  QUARANTINE_MODERATION: 'Em revisão pela moderação',
  BLOCKED_SECURITY: 'Bloqueado (conteúdo sensível detectado)',
};

const LLM_PROVIDER_LABELS_PT_BR: Readonly<Record<string, string>> = {
  ecbt_proprietary: 'ECBT Nativo (Retenção Zero)',
  anthropic_claude: 'Anthropic Claude',
  openai_gpt: 'OpenAI GPT',
  google_gemini: 'Google Gemini',
  deepseek_api: 'DeepSeek API',
  openrouter_gateway: 'OpenRouter Gateway',
  local_ollama: 'Modelo Local (Ollama)',
};

const OFFLINE_RECOVERY_STATUS_LABELS_PT_BR: Readonly<Record<string, string>> = {
  RECOVERED_LATEST: 'Cópia mais recente íntegra',
  RECOVERED_FROM_FALLBACK: 'Recuperado de cópia anterior válida',
  NO_CHECKPOINTS_FOUND: 'Nenhuma cópia local salva',
  ALL_CHECKPOINTS_CORRUPTED: 'Cópias locais corrompidas',
};

const PAYMENT_STATUS_LABELS_PT_BR: Readonly<Record<string, string>> = {
  created: 'Ativa',
  reused_existing: 'Ativa (pedido existente reutilizado)',
  idempotent_replay: 'Ativa (proteção anti-duplicidade)',
};

export function WorkspaceAccountCommunityPanel({
  snapshot,
  authToken,
  authUserEmail,
  onRequestLogin,
  onRequestCheckoutLogin,
}: WorkspaceAccountCommunityPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<WorkspaceAccountSubTab>(() =>
    hasCommunityCoffeeDeepLinkParam()
      ? 'community_ecosystem'
      : hasProPlanDeepLinkParam()
        ? 'billing_license'
        : 'account_security',
  );
  const [showAllCards, setShowAllCards] = useState(false);
  const [selectedRole, setSelectedRole] = useState<GovernanceRole>('technical_responsible');
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>(() =>
    hasProPlanDeepLinkParam() ? 'pro' : 'free',
  );
  const [billingProvider, setBillingProvider] = useState<CheckoutPaymentProvider>('stripe');
  const [taxDocumentInput, setTaxDocumentInput] = useState('');
  const [portalBusy, setPortalBusy] = useState(false);
  const [checkoutBusySku, setCheckoutBusySku] = useState<string | null>(null);
  const [checkoutReceipt, setCheckoutReceipt] = useState<{
    readonly ok: boolean;
    readonly checkoutSessionId?: string;
    readonly checkoutUrl?: string;
    readonly idempotencyKey?: string;
    readonly needsLogin?: boolean;
    readonly message: string;
  } | null>(null);
  const [communityRecipientInput, setCommunityRecipientInput] = useState('@comunidade-ecbyts');
  const [communityNoteInput, setCommunityNoteInput] = useState('');
  const [communitySupportBusy, setCommunitySupportBusy] = useState<
    'mp_pix' | 'stripe_pix' | 'stripe_card' | null
  >(null);
  const [communitySupportReceipt, setCommunitySupportReceipt] = useState<{
    readonly ok: boolean;
    readonly checkoutSessionId?: string;
    readonly checkoutUrl?: string;
    readonly idempotencyKey?: string;
    readonly needsLogin?: boolean;
    readonly message: string;
  } | null>(null);
  const [serverEntitlements, setServerEntitlements] = useState<{
    readonly hasActivePro: boolean;
    readonly unlockedItemCodes: readonly string[];
    readonly communitySupportsCount: number;
    readonly communitySupportsTotalCents: number;
    readonly recentCommunitySupports: readonly RecentCommunitySupportEntry[];
  } | null>(null);
  const checkoutReturnBanner = resolveCheckoutReturnBannerFromSearch();
  const [selectedLlmTier, setSelectedLlmTier] = useState<LlmTaskTier>('technical_reasoning');
  const [allowAiConsent, setAllowAiConsent] = useState(true);
  const [communityDraft, setCommunityDraft] = useState(
    'Discussão técnica: calibração de malha piezométrica em aquífero freático argiloso.',
  );

  const [consentEval, setConsentEval] = useState<ConsentStatusEvaluation | null>(null);
  const [lgpdState, setLgpdState] = useState<{
    readonly bundle: LgpdPortabilityBundle;
    readonly integrityValid: boolean;
  } | null>(null);
  const [creditBalance, setCreditBalance] = useState<number | null>(null);
  const [paymentState, setPaymentState] = useState<{
    readonly status: string;
    readonly idempotencyKey: string;
    readonly signatureValid: boolean;
  } | null>(null);
  const [offlineRecovery, setOfflineRecovery] = useState<CheckpointRecoveryResult | null>(null);
  const [totpEnrollment, setTotpEnrollment] = useState<TotpLocalEnrollmentState | null>(null);
  const [totpCodeInput, setTotpCodeInput] = useState('');
  const [totpCurrentPassword, setTotpCurrentPassword] = useState('');
  const [totpNeedsPassword, setTotpNeedsPassword] = useState(false);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpFeedback, setTotpFeedback] = useState<{
    readonly ok: boolean;
    readonly message: string;
  } | null>(null);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [serverMfaVerifiedAtIso, setServerMfaVerifiedAtIso] = useState<string | null>(null);
  const [lgpdBusy, setLgpdBusy] = useState<'export' | 'delete' | null>(null);
  const [lgpdConfirmDelete, setLgpdConfirmDelete] = useState(false);
  const [lgpdFeedback, setLgpdFeedback] = useState<{
    readonly ok: boolean;
    readonly message: string;
  } | null>(null);
  const [meritSectionOpen, setMeritSectionOpen] = useState<boolean>(false);
  const [legalComplianceOpen, setLegalComplianceOpen] = useState<boolean>(false);
  const [localLgpdStep2Open, setLocalLgpdStep2Open] = useState<boolean>(false);
  const [localLgpdConfirmChecked, setLocalLgpdConfirmChecked] = useState<boolean>(false);
  const [localLgpdStatus, setLocalLgpdStatus] = useState<string>('');
  const [profRegistryCode, setProfRegistryCode] = useState<string | null>(null);

  function readLocalStorageSnapshotEntries(): Readonly<Record<string, string>> {
    const out: Record<string, string> = Object.create(null) as Record<string, string>;
    try {
      const storage = globalThis.localStorage;
      if (!storage) return Object.freeze({ ...out });
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (typeof key !== 'string' || key.length === 0) continue;
        const value = storage.getItem(key);
        if (typeof value === 'string') {
          out[key] = value;
        }
      }
    } catch {
      // Storage unavailable in restricted runtime
    }
    return Object.freeze({ ...out });
  }

  function handleExportLocalDataLgpd(): void {
    const entries = readLocalStorageSnapshotEntries();
    const payload = exportLocalDataPayload({
      snapshot,
      storageEntries: entries,
    });
    const safeProjectSlug = snapshot.projectId.replace(/[^a-z0-9_-]/gi, '_');
    const downloaded = downloadBlobSafe(
      `ecbyts-lgpd-dados-locais-${safeProjectSlug}.json`,
      payload.jsonText,
      'application/json;charset=utf-8',
    );
    if (!downloaded) {
      setLocalLgpdStatus(
        'Não foi possível iniciar o download do arquivo JSON neste navegador. Verifique permissões de download e tente novamente.',
      );
      return;
    }
    setLocalLgpdStatus(
      `Exportação local LGPD (Art. 18) gerada: ${payload.localStorageKeyCount} chave(s) local(is) e resumo do projeto "${payload.projectTitle}" baixados em JSON.`,
    );
  }

  function handleExecuteLocalLgpdCleanup(): void {
    if (!localLgpdConfirmChecked) {
      setLocalLgpdStatus(
        'Marque a caixa de confirmação na Etapa 2 antes de executar a limpeza dos dados locais.',
      );
      return;
    }
    const allKeys: string[] = [];
    try {
      const storage = globalThis.localStorage;
      if (storage) {
        for (let i = 0; i < storage.length; i += 1) {
          const k = storage.key(i);
          if (typeof k === 'string') allKeys.push(k);
        }
      }
    } catch {
      // ignore storage enumeration errors
    }
    const classified = classifyLocalStorageKeysForLgpdCleanup(allKeys);
    const actuallyCleared: string[] = [];
    let failedCount = 0;
    const storage = (() => {
      try {
        return globalThis.localStorage ?? null;
      } catch {
        return null;
      }
    })();
    if (storage !== null) {
      for (const key of classified.erasableAppKeys) {
        try {
          storage.removeItem(key);
          actuallyCleared.push(key);
        } catch {
          failedCount += 1;
        }
      }
    }
    const summary = buildLgpdDeletionSummary(actuallyCleared, classified.preservedSessionKeys);
    setLocalLgpdConfirmChecked(false);
    setLocalLgpdStep2Open(false);
    setLocalLgpdStatus(
      failedCount > 0
        ? `${summary.summaryPtBr} (${failedCount} chave(s) não puderam ser removidas por restrição do navegador.)`
        : summary.summaryPtBr,
    );
  }

  const logicalShadowCells = useMemo(
    () => evaluatePhysicalInvariantsL1(snapshot).logicalShadowCells,
    [snapshot],
  );

  const cleanToken = typeof authToken === 'string' ? authToken.trim() : '';
  const cleanAuthToken = cleanToken;
  const normalizedPropEmail =
    typeof authUserEmail === 'string' && authUserEmail.trim().length > 0
      ? authUserEmail.trim().toLowerCase()
      : null;
  const hasAuthenticatedSession =
    cleanToken.length > 0 || sessionEmail !== null || normalizedPropEmail !== null;
  const passkeyRuntimeSupported = useMemo(() => isWebAuthnPasskeySupportedInRuntime(), []);

  useEffect(() => {
    if (normalizedPropEmail === null && cleanToken.length === 0) {
      setSessionEmail(null);
      setServerMfaVerifiedAtIso(null);
      setServerEntitlements(null);
    } else if (normalizedPropEmail !== null && sessionEmail !== normalizedPropEmail) {
      setSessionEmail(normalizedPropEmail);
    }
  }, [normalizedPropEmail, cleanToken]);

  useEffect(() => {
    let active = true;
    if (typeof globalThis.fetch !== 'function') {
      return undefined;
    }
    void (async () => {
      try {
        const res = await fetch('/api/auth/me?silent=1', {
          method: 'GET',
          credentials: 'same-origin',
          headers: cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {},
        });
        if (!active) return;
        if (!res.ok) {
          if (!cleanAuthToken) {
            setSessionEmail(null);
            setServerMfaVerifiedAtIso(null);
          }
          return;
        }
        const body = (await res.json().catch(() => ({}))) as {
          readonly ok?: boolean;
          readonly session?: {
            readonly email?: string;
            readonly mfaVerifiedAtIso?: string;
          };
        };
        if (active && body.ok && typeof body.session?.email === 'string') {
          setSessionEmail(body.session.email.trim().toLowerCase());
          if (typeof body.session.mfaVerifiedAtIso === 'string') {
            setServerMfaVerifiedAtIso(body.session.mfaVerifiedAtIso);
          }
        }
      } catch {
        // Offline local studio mode
      }
    })();
    return () => {
      active = false;
    };
  }, [cleanAuthToken]);

  useEffect(() => {
    let active = true;
    if (!hasAuthenticatedSession) {
      setProfRegistryCode(null);
      return undefined;
    }
    void fetchProfessionalProfileFromServer(cleanAuthToken || null).then((prof) => {
      if (!active) return;
      const code = prof?.registryCode.trim() ?? '';
      setProfRegistryCode(code.length > 0 ? code : null);
    });
    return () => {
      active = false;
    };
  }, [hasAuthenticatedSession, cleanAuthToken]);

  const effectiveStepUpVerifiedAtIso = totpEnrollment?.verifiedAtIso ?? serverMfaVerifiedAtIso;
  const effectiveHas2fa = totpEnrollment !== null || serverMfaVerifiedAtIso !== null;

  const stepUpPreview = useMemo(() => {
    const nowIso = new Date().toISOString();
    const localStudio = evaluateStepUp2faRequirement({
      action: 'free_local_studio',
      userHas2faEnabled: effectiveHas2fa,
      stepUpVerifiedAtIso: effectiveStepUpVerifiedAtIso,
      nowIso,
    });
    const rtJudgment = evaluateStepUp2faRequirement({
      action: 'rt_human_judgment_lock',
      userHas2faEnabled: effectiveHas2fa,
      stepUpVerifiedAtIso: effectiveStepUpVerifiedAtIso,
      nowIso,
    });
    return { localStudio, rtJudgment };
  }, [effectiveHas2fa, effectiveStepUpVerifiedAtIso]);

  async function runLocalDemoTotpEnrollment(): Promise<void> {
    const secretBase32 = generateBase32TotpSecret();
    const otpAuthUri = buildOtpAuthUri({
      accountName: 'engenheiro@consultoria.example',
      secretBase32,
      issuer: 'ecbyts',
    });
    const recoverySet = await generateRecoveryCodes({
      count: 8,
      createdAtIso: new Date().toISOString(),
    });
    setTotpEnrollment({
      secretBase32,
      otpAuthUri,
      recoveryPlaintextOnce: recoverySet.plaintextCodesOnce,
      recoveryRecords: recoverySet.storedRecords,
      lastAcceptedStep: null,
      verifiedAtIso: null,
      mode: 'local_demo',
    });
    setTotpCodeInput('');
    setTotpFeedback({
      ok: true,
      message:
        'Modo demonstração local (sem sessão autenticada): chave de teste e 8 códigos gerados apenas neste navegador. Entre na sua conta para ativar o 2FA real no servidor.',
    });
  }

  async function handleActivateTotp2fa(): Promise<void> {
    setTotpBusy(true);
    try {
      if (hasAuthenticatedSession && typeof globalThis.fetch === 'function') {
        const csrf = readCsrfCookieToken();
        const res = await fetch('/api/auth/mfa/enroll', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            ...(csrf ? { 'x-csrf-token': csrf } : {}),
            ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
          },
          body: JSON.stringify(
            totpCurrentPassword.length > 0 ? { currentPassword: totpCurrentPassword } : {},
          ),
        });
        const data = (await res.json().catch(() => ({}))) as {
          readonly ok?: boolean;
          readonly secretBase32?: string;
          readonly otpauthUri?: string;
          readonly error?: string;
          readonly messagePtBr?: string;
        };
        if (res.ok && data.ok && data.secretBase32 && data.otpauthUri) {
          const recoverySet = await generateRecoveryCodes({
            count: 8,
            createdAtIso: new Date().toISOString(),
          });
          setTotpCurrentPassword('');
          setTotpNeedsPassword(false);
          setTotpEnrollment({
            secretBase32: data.secretBase32,
            otpAuthUri: data.otpauthUri,
            recoveryPlaintextOnce: recoverySet.plaintextCodesOnce,
            recoveryRecords: recoverySet.storedRecords,
            lastAcceptedStep: null,
            verifiedAtIso: null,
            mode: 'server',
          });
          setTotpCodeInput('');
          setTotpFeedback({
            ok: true,
            message:
              'Chave de 2 etapas registrada no servidor Ecbyts e 8 códigos de recuperação gerados. Digite o código de 6 dígitos abaixo para confirmar o Step-Up.',
          });
          return;
        }
        if (data.error === 'password_verification_required') {
          setTotpNeedsPassword(true);
          setTotpFeedback({
            ok: false,
            message:
              data.messagePtBr ??
              'Informe sua senha atual no campo abaixo para ativar ou alterar a verificação em 2 etapas na sua conta.',
          });
          return;
        }
        if (res.status === 409 || data.error === 'mfa_already_enrolled_step_up_required') {
          setTotpFeedback({
            ok: false,
            message:
              'A verificação em 2 etapas já está ativa nesta conta. Confirme um código de 6 dígitos atual abaixo (Step-Up) antes de gerar nova chave.',
          });
          return;
        }
        if (res.status !== 401) {
          setTotpFeedback({
            ok: false,
            message:
              data.messagePtBr ??
              `Não foi possível registrar o segundo fator no servidor (${data.error ?? `HTTP ${res.status}`}).`,
          });
          return;
        }
      }

      await runLocalDemoTotpEnrollment();
    } catch {
      if (!hasAuthenticatedSession) {
        try {
          await runLocalDemoTotpEnrollment();
          return;
        } catch {
          // fall through
        }
      }
      setTotpFeedback({
        ok: false,
        message: 'Não foi possível gerar a configuração de verificação em 2 etapas neste momento.',
      });
    } finally {
      setTotpBusy(false);
    }
  }

  async function handleVerifyTotpCode(): Promise<void> {
    const cleanCode = totpCodeInput.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setTotpFeedback({
        ok: false,
        message: 'Informe exatamente 6 dígitos numéricos do seu aplicativo autenticador.',
      });
      return;
    }

    const useServerStepUp =
      (totpEnrollment?.mode === 'server' || (totpEnrollment === null && hasAuthenticatedSession)) &&
      typeof globalThis.fetch === 'function';

    if (useServerStepUp) {
      setTotpBusy(true);
      try {
        const csrf = readCsrfCookieToken();
        const res = await fetch('/api/auth/step-up', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            ...(csrf ? { 'x-csrf-token': csrf } : {}),
            ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
          },
          body: JSON.stringify({ totpCode: cleanCode }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          readonly ok?: boolean;
          readonly token?: string;
          readonly csrfToken?: string;
          readonly mfaVerifiedAtIso?: string;
          readonly messagePtBr?: string;
          readonly error?: string;
        };
        if (res.ok && data.ok) {
          const verifiedIso = data.mfaVerifiedAtIso ?? new Date().toISOString();
          setServerMfaVerifiedAtIso(verifiedIso);
          if (typeof data.token === 'string' && data.token.trim().length > 0) {
            cacheAuthenticatedSessionToken(
              data.token,
              sessionEmail ?? undefined,
              typeof data.csrfToken === 'string' ? data.csrfToken : undefined,
            );
          }
          if (totpEnrollment !== null) {
            setTotpEnrollment({
              ...totpEnrollment,
              verifiedAtIso: verifiedIso,
            });
          }
          setTotpCodeInput('');
          setTotpFeedback({
            ok: true,
            message:
              'Código 2FA confirmado no servidor Ecbyts. Confirmação extra (Step-Up) válida pelos próximos 10 minutos.',
          });
          return;
        }
        setTotpFeedback({
          ok: false,
          message:
            data.messagePtBr ??
            (data.error === 'ENROLL_2FA_FIRST'
              ? 'Ative primeiro a verificação em 2 etapas nesta conta antes de validar o código.'
              : 'Código de 6 dígitos inválido ou já utilizado nesta janela de 30s.'),
        });
      } catch {
        setTotpFeedback({
          ok: false,
          message: 'Sem conexão com o servidor para confirmar o Step-Up 2FA agora.',
        });
      } finally {
        setTotpBusy(false);
      }
      return;
    }

    if (totpEnrollment === null) {
      return;
    }
    try {
      const verification = await verifyTotpCode({
        secretBase32: totpEnrollment.secretBase32,
        code: cleanCode,
        timestampMs: Date.now(),
        lastAcceptedStep: totpEnrollment.lastAcceptedStep,
      });
      if (verification.valid) {
        const verifiedAtIso = new Date().toISOString();
        setTotpEnrollment({
          ...totpEnrollment,
          lastAcceptedStep: verification.nextLastAcceptedStep,
          verifiedAtIso,
        });
        setTotpFeedback({
          ok: true,
          message:
            'Modo demonstração local: código validado localmente neste navegador. Entre na sua conta para ativar o Step-Up real no servidor.',
        });
        return;
      }
      const rejectionMsg =
        verification.reason === 'REPLAYED_TIME_STEP'
          ? 'Código já utilizado nesta janela de 30s. Aguarde o próximo código no aplicativo.'
          : verification.reason === 'INVALID_FORMAT'
            ? 'Informe exatamente 6 dígitos numéricos do seu aplicativo autenticador.'
            : 'Código de 6 dígitos inválido para a janela atual (±30s).';
      setTotpFeedback({ ok: false, message: rejectionMsg });
    } catch {
      setTotpFeedback({
        ok: false,
        message: 'Erro ao validar o código de 6 dígitos.',
      });
    }
  }

  async function resolveSubjectEmailForLgpd(): Promise<string | null> {
    if (sessionEmail) return sessionEmail;
    if (typeof globalThis.fetch !== 'function') return null;
    try {
      const meRes = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        headers: cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {},
      });
      if (!meRes.ok) return null;
      const meData = (await meRes.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly session?: { readonly email?: string };
      };
      if (meData.ok && typeof meData.session?.email === 'string') {
        const normalized = meData.session.email.trim().toLowerCase();
        setSessionEmail(normalized);
        return normalized;
      }
      return null;
    } catch {
      return null;
    }
  }

  async function handleLgpdExportClick(): Promise<void> {
    setLgpdBusy('export');
    try {
      const targetEmail = await resolveSubjectEmailForLgpd();
      if (!targetEmail) {
        setLgpdFeedback({
          ok: false,
          message:
            'Entre na sua conta Ecbyts para exportar o pacote oficial de dados pessoais (Art. 18 LGPD) do servidor.',
        });
        onRequestLogin?.();
        return;
      }
      const res = await fetch(`/api/lgpd/export?email=${encodeURIComponent(targetEmail)}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {},
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly package?: Record<string, unknown>;
        readonly messagePtBr?: string;
        readonly error?: string;
      };
      if (!res.ok || !data.ok || !data.package) {
        if (res.status === 401) {
          onRequestLogin?.();
        }
        setLgpdFeedback({
          ok: false,
          message:
            data.messagePtBr ??
            `Não foi possível exportar os dados (${data.error ?? `HTTP ${res.status}`}).`,
        });
        return;
      }
      try {
        const doc = globalThis.document;
        if (doc && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          const blob = new Blob([JSON.stringify(data.package, null, 2)], {
            type: 'application/json;charset=utf-8',
          });
          const dlUrl = URL.createObjectURL(blob);
          const anchor = doc.createElement('a');
          anchor.href = dlUrl;
          anchor.download = `ecbyts-lgpd-portabilidade-${targetEmail.replace(/[^a-z0-9]/gi, '_')}.json`;
          doc.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          URL.revokeObjectURL(dlUrl);
        }
      } catch {
        // Ignore headless download anchor failure
      }
      setLgpdFeedback({
        ok: true,
        message: `Pacote de portabilidade LGPD exportado com sucesso para ${targetEmail}.`,
      });
    } catch {
      setLgpdFeedback({
        ok: false,
        message: 'Sem conexão com o servidor para exportar os dados no momento.',
      });
    } finally {
      setLgpdBusy(null);
    }
  }

  async function handleLgpdDeleteClick(): Promise<void> {
    if (!lgpdConfirmDelete) {
      setLgpdFeedback({
        ok: false,
        message:
          'Marque a caixa de confirmação irreversível antes de solicitar a exclusão da conta (Art. 18 LGPD).',
      });
      return;
    }
    setLgpdBusy('delete');
    try {
      const targetEmail = await resolveSubjectEmailForLgpd();
      if (!targetEmail) {
        setLgpdFeedback({
          ok: false,
          message: 'Entre na sua conta Ecbyts antes de solicitar a exclusão de dados do servidor.',
        });
        onRequestLogin?.();
        return;
      }
      const csrf = readCsrfCookieToken();
      const res = await fetch('/api/lgpd/delete', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
          ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
        },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly messagePtBr?: string;
        readonly error?: string;
      };
      if (!res.ok || !data.ok) {
        setLgpdFeedback({
          ok: false,
          message:
            data.messagePtBr ??
            (data.error === 'ENROLL_2FA_FIRST'
              ? 'Por segurança, ative a verificação em 2 etapas acima e confirme o código de 6 dígitos antes de excluir a conta.'
              : data.error === 'STEP_UP_2FA_REQUIRED'
                ? 'Confirme um código de 6 dígitos recente (Step-Up 2FA nos últimos 10 min) no cartão acima antes de excluir a conta.'
                : `Não foi possível concluir a exclusão (${data.error ?? `HTTP ${res.status}`}).`),
        });
        return;
      }
      clearCachedAuthSession();
      setSessionEmail(null);
      setLgpdConfirmDelete(false);
      setLgpdFeedback({
        ok: true,
        message:
          data.messagePtBr ??
          'Solicitação de eliminação LGPD concluída com sucesso e sessões encerradas.',
      });
    } catch {
      setLgpdFeedback({
        ok: false,
        message: 'Sem conexão com o servidor para processar a exclusão LGPD agora.',
      });
    } finally {
      setLgpdBusy(null);
    }
  }

  const effectiveAccountEmail = (sessionEmail ?? authUserEmail ?? '').trim().toLowerCase();
  const isLocalDemoAccount = effectiveAccountEmail === 'demo.local@ecbyts.local';

  // 1. Auth, Guest-to-Org Session Upgrade & SAML 2.0 SSO (authInviteSsoEngine.ts)
  const authState = useMemo(() => {
    try {
      const guest = createLocalGuestSession({
        guestId: 'guest-local-studio',
        createdAtIso: '2026-11-23T17:00:00Z',
        initialLocalProjectIds: [snapshot.projectId],
      });
      const upgraded = hasAuthenticatedSession && !isLocalDemoAccount
        ? upgradeGuestSessionToAuthenticated(guest, {
            userId: DEMO_USER_ID,
            email: effectiveAccountEmail || 'engenheiro@consultoria.example',
            organizationId: DEMO_ORG_ID,
            role: 'technical_responsible',
            authMethod: 'passwordless',
            upgradedAtIso: '2026-11-23T18:00:00Z',
          })
        : null;
      const samlCheck = validateSaml2IdpConfig({
        organizationId: DEMO_ORG_ID,
        idpEntityId: 'https://idp.empresa.example/saml2',
        ssoUrl: 'https://idp.empresa.example/sso/post',
        spEntityId: 'https://ecbyts.com/saml/metadata',
        acsUrl: 'https://ecbyts.com/api/auth/saml/acs',
        allowedEmailDomains: ['empresa.example'],
        x509CertFingerprintSha256: DEMO_POLICY_SHA256,
        defaultRole: 'member',
        roleAttributeMapping: { engenharia: 'technical_responsible' },
        maxClockSkewSeconds: 60,
      });
      const isCorporateSamlDomain =
        hasAuthenticatedSession &&
        !isLocalDemoAccount &&
        effectiveAccountEmail.endsWith('@empresa.example');
      return {
        guest,
        upgradedSession: upgraded !== null && upgraded.ok ? upgraded.session : null,
        samlValid: isCorporateSamlDomain && samlCheck.valid,
      };
    } catch {
      return null;
    }
  }, [snapshot.projectId, hasAuthenticatedSession, isLocalDemoAccount, effectiveAccountEmail]);

  // 2. RBAC & Technical Governance (rbacTechnicalGovernance.ts)
  const rbacState = useMemo(() => {
    try {
      const permissions = getRolePermissions(selectedRole);
      const sealDecision = evaluateRbacAuthorization(
        {
          userId: DEMO_USER_ID,
          organizationId: DEMO_ORG_ID,
          organizationRole: selectedRole,
          hasActiveCouncilCredential: selectedRole === 'technical_responsible',
          councilRegistryCode: 'CREA-SP-50612345',
        },
        'seal:issue_official',
        {
          organizationId: DEMO_ORG_ID,
          projectId: snapshot.projectId,
        },
      );
      return { permissionsCount: permissions.length, sealDecision };
    } catch {
      return null;
    }
  }, [selectedRole, snapshot.projectId]);

  // 3. Multi-Session HLC/LWW Collaboration Sync (collabBroadcastSync.ts)
  const collabState = useMemo(() => {
    try {
      const doc0 = createCollabDocumentState({
        organizationId: DEMO_ORG_ID,
        projectId: snapshot.projectId,
      });
      const patched = applyCollabPatch(doc0, {
        patchId: `patch-${snapshot.projectId}-1`,
        organizationId: DEMO_ORG_ID,
        projectId: snapshot.projectId,
        authorUserId: DEMO_USER_ID,
        timestamp: {
          physicalMs: 1_795_456_800_000,
          logicalCounter: 1,
          clientId: 'sess-local-1',
        },
        operations: [
          {
            fieldPath: 'project.title',
            value: snapshot.title,
          },
        ],
      });
      const presence0 = createCollabPresenceState({
        organizationId: DEMO_ORG_ID,
        projectId: snapshot.projectId,
      });
      const presence1 = updatePeerPresence(presence0, {
        clientId: 'sess-local-1',
        userId: DEMO_USER_ID,
        displayName: 'Responsável Técnico (Local)',
        activeTab: 'workspace',
        selectedElementId: snapshot.elements[0]?.id ?? null,
        lastSeenMs: 1_795_456_800_000,
      });
      return {
        appliedFields: patched.appliedFieldCount,
        conflicts: patched.conflicts.length,
        activePeers: Object.keys(presence1.state.peers).length,
      };
    } catch {
      return null;
    }
  }, [snapshot]);

  // 4. Community Forum & Content Screening (communityForumEnrichment.ts)
  const communityState = useMemo(() => {
    try {
      const screening = screenCommunityPostContent(communityDraft);
      const demoTopic = createForumTopic({
        topicId: `topic-${snapshot.projectId}`,
        title: `Caso técnico - ${snapshot.title.slice(0, 48)}`,
        body: 'Compartilhamento de metodologia de delimitação hidrogeológica e controle de qualidade laboratorial.',
        category: 'gac_remediation',
        vertical: snapshot.vertical,
        authorId: DEMO_USER_ID,
        authorDisplayName: 'Eng. Responsável',
        authorCouncilBadge: 'CREA',
        createdAtIso: '2026-11-23T15:00:00Z',
        tags: ['gac', 'sirgas2000'],
      });
      return { screening, demoTopic };
    } catch {
      return null;
    }
  }, [communityDraft, snapshot]);

  // 5. LGPD Consent & Retention Policy (consentRetentionPolicy.ts)
  const retentionPolicy = useMemo(() => {
    try {
      return buildDefaultOrgRetentionPolicy(DEMO_ORG_ID, '1.0.0', '2026-11-23T18:00:00Z');
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const r1 = await recordConsentDecision([], {
          subjectUserId: DEMO_USER_ID,
          organizationId: DEMO_ORG_ID,
          purpose: 'terms_of_service',
          documentVersion: '2026.1',
          documentSha256: DEMO_POLICY_SHA256,
          granted: true,
          recordedAtIso: '2026-11-23T17:10:00Z',
          locale: 'pt-BR',
        });
        const r2 = await recordConsentDecision(r1.history, {
          subjectUserId: DEMO_USER_ID,
          organizationId: DEMO_ORG_ID,
          purpose: 'privacy_policy',
          documentVersion: '2026.1',
          documentSha256: DEMO_POLICY_SHA256,
          granted: true,
          recordedAtIso: '2026-11-23T17:11:00Z',
          locale: 'pt-BR',
        });
        const r3 = await recordConsentDecision(r2.history, {
          subjectUserId: DEMO_USER_ID,
          organizationId: DEMO_ORG_ID,
          purpose: 'ai_assistant_processing',
          documentVersion: '2026.1',
          documentSha256: DEMO_POLICY_SHA256,
          granted: allowAiConsent,
          recordedAtIso: '2026-11-23T17:12:00Z',
          locale: 'pt-BR',
        });
        const evaluation = evaluateCurrentConsentStatus(r3.history, {
          subjectUserId: DEMO_USER_ID,
          organizationId: DEMO_ORG_ID,
        });
        if (active) {
          setConsentEval(evaluation);
        }
      } catch {
        if (active) {
          setConsentEval(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [allowAiConsent]);

  // 6. LGPD Portability & Erasure (lgpdPortabilityErasure.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const exported = await buildLgpdPortabilityExport(
          {
            profiles: [
              {
                id: 'prof-1',
                userId: DEMO_USER_ID,
                organizationId: DEMO_ORG_ID,
                email: 'titular@empresa.example',
                fullName: 'Titular da Conta',
                locale: 'pt-BR',
                createdAtIso: '2026-01-15T10:00:00Z',
              },
            ],
            orgMemberships: [],
            projectsAuthored: [
              {
                id: snapshot.projectId,
                userId: DEMO_USER_ID,
                organizationId: DEMO_ORG_ID,
                projectCode: snapshot.projectId,
                title: snapshot.title,
                createdAtIso: '2026-11-01T10:00:00Z',
                underLegalCustody: true,
              },
            ],
            vaultDocuments: [],
            consentReceipts: [],
            telemetryEvents: [],
            supportTickets: [],
            fiscalInvoicesNfse: [],
            sealedCustodyAttestations: [],
            accessAuditLogs: [],
          },
          {
            subjectUserId: DEMO_USER_ID,
            organizationId: DEMO_ORG_ID,
            requestedAtIso: '2026-11-23T18:00:00Z',
          },
        );
        if (!exported.ok) {
          return;
        }
        const verified = await verifyPortabilityBundleIntegrity(exported.bundle);
        if (active) {
          setLgpdState({ bundle: exported.bundle, integrityValid: verified.valid });
        }
      } catch {
        if (active) {
          setLgpdState(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot.projectId, snapshot.title]);

  // 7. Plans & Credits Ledger (plansAndCreditsLedger.ts)
  const planState = useMemo(() => {
    try {
      const def = PLAN_TIER_CATALOG[selectedPlan];
      const localEntitlement = evaluatePlanEntitlement(
        {
          organizationId: DEMO_ORG_ID,
          tier: selectedPlan,
          status: 'active',
        },
        {
          localProjectsCount: 4,
          cloudProjectsCount: 1,
          activeSeatsCount: 1,
          availableCredits: creditBalance ?? def.monthlyIncludedCredits,
        },
        'create_local_project',
      );
      const cloudEntitlement = evaluatePlanEntitlement(
        {
          organizationId: DEMO_ORG_ID,
          tier: selectedPlan,
          status: 'active',
        },
        {
          localProjectsCount: 4,
          cloudProjectsCount: 1,
          activeSeatsCount: 1,
          availableCredits: creditBalance ?? def.monthlyIncludedCredits,
        },
        'create_cloud_project',
      );
      return { def, localEntitlement, cloudEntitlement };
    } catch {
      return null;
    }
  }, [selectedPlan, creditBalance]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const ledger0 = createCreditLedger(DEMO_ORG_ID);
        const monthlyCredits = Math.max(10, PLAN_TIER_CATALOG[selectedPlan].monthlyIncludedCredits);
        const appended = await appendCreditTransaction(ledger0, {
          idempotencyKey: `grant-${selectedPlan}-2026-11`,
          kind: 'grant_plan_monthly',
          amountCredits: monthlyCredits,
          occurredAtIso: '2026-11-01T00:00:00Z',
          description: 'Franquia mensal do plano ativo',
        });
        const summary = computeLedgerBalance(appended.ledger);
        if (active) {
          setCreditBalance(summary.balanceCredits);
        }
      } catch {
        if (active) {
          setCreditBalance(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedPlan]);

  // 8. Payments & Webhook Idempotency (paymentsWebhookIdempotency.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const registry0 = createEmptyCheckoutIntentRegistry();
        const created = await createIdempotentCheckoutIntent(
          {
            provider: 'stripe',
            organizationId: DEMO_ORG_ID,
            buyerAccountId: DEMO_USER_ID,
            productSku: 'credits_pack',
            currency: 'BRL',
            amountCents: 9_900,
            creditsGranted: 100,
            createdAtIso: '2026-11-23T18:00:00Z',
          },
          registry0,
        );
        const rawBody = JSON.stringify({ id: 'evt_demo_001', type: 'payment.succeeded' });
        const tsSec = 1_795_456_800;
        const header = await signStripeWebhookHeader(rawBody, tsSec, DEMO_WEBHOOK_LOCAL_KEY);
        const verified = await verifyStripeWebhookSignature(
          rawBody,
          header,
          DEMO_WEBHOOK_LOCAL_KEY,
          tsSec + 10,
        );
        if (active && created.ok) {
          setPaymentState({
            status: created.status,
            idempotencyKey: created.intent.idempotencyKey,
            signatureValid: verified.ok,
          });
        }
      } catch {
        if (active) {
          setPaymentState(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 9. Auditable AI Provider Router (ecbtLlmProviderRouter.ts)
  const llmRouteState = useMemo(() => {
    try {
      const catalog = buildDefaultEcbtProviderCatalog();
      const plan = selectLlmRoutePlan(
        {
          organizationId: DEMO_ORG_ID,
          taskTier: selectedLlmTier,
          estimatedInputTokens: 2_400,
          estimatedOutputTokens: 800,
          dataClassification: 'internal',
          preferEcbtProprietary: true,
          requireZeroDataRetention: true,
          orgBudgetState: {
            dailyBudgetMicroUsd: 5_000_000,
            spentTodayMicroUsd: 350_000,
          },
        },
        catalog,
      );
      return { catalogCount: catalog.length, plan };
    } catch {
      return null;
    }
  }, [selectedLlmTier]);

  // 10. Local Offline Autosave Checkpoint & Recovery (offlineAutosaveRecovery.ts)
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const store = createMemoryOfflineStore();
        await saveLocalCheckpoint(store, {
          projectId: snapshot.projectId,
          payloadJson: JSON.stringify({
            projectId: snapshot.projectId,
            title: snapshot.title,
            updatedAtIso: snapshot.updatedAtIso,
            elementsCount: snapshot.elements.length,
          }),
          savedAtIso: '2026-11-23T18:05:00Z',
          committedToCloud: false,
        });
        const recovered = await recoverLatestHealthyCheckpoint(store, snapshot.projectId);
        if (active) {
          setOfflineRecovery(recovered);
        }
      } catch {
        if (active) {
          setOfflineRecovery(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [snapshot]);

  const showGroup = (group: WorkspaceAccountSubTab): boolean =>
    showAllCards || activeSubTab === group;

  useEffect(() => {
    captureAndReadMarketingAttributionFromSearch();
  }, []);

  useEffect(() => {
    let active = true;
    if (cleanToken.length === 0) {
      if (sessionEmail === null) {
        setServerEntitlements(null);
        return undefined;
      }
    }
    if (!hasAuthenticatedSession) {
      setServerEntitlements(null);
      return undefined;
    }
    void (async () => {
      try {
        const res = await fetch('/api/billing/entitlements', {
          method: 'GET',
          credentials: 'same-origin',
          headers: cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {},
        });
        if (!active || !res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          readonly ok?: boolean;
          readonly hasActivePro?: boolean;
          readonly unlockedItemCodes?: readonly string[];
          readonly communitySupportsCount?: number;
          readonly communitySupportsTotalCents?: number;
          readonly recentCommunitySupports?: readonly RecentCommunitySupportEntry[];
        };
        if (active && data.ok) {
          setServerEntitlements({
            hasActivePro: Boolean(data.hasActivePro),
            unlockedItemCodes: Array.isArray(data.unlockedItemCodes) ? data.unlockedItemCodes : [],
            communitySupportsCount:
              typeof data.communitySupportsCount === 'number' &&
              Number.isFinite(data.communitySupportsCount)
                ? data.communitySupportsCount
                : 0,
            communitySupportsTotalCents:
              typeof data.communitySupportsTotalCents === 'number' &&
              Number.isFinite(data.communitySupportsTotalCents)
                ? data.communitySupportsTotalCents
                : 0,
            recentCommunitySupports: Array.isArray(data.recentCommunitySupports)
              ? data.recentCommunitySupports
              : [],
          });
          if (data.hasActivePro) {
            setSelectedPlan('pro');
          }
        }
      } catch {
        // Offline or unauthenticated free studio mode
      }
    })();
    return () => {
      active = false;
    };
  }, [hasAuthenticatedSession, cleanAuthToken]);

  async function handleOpenCustomerPortal(): Promise<void> {
    if (!hasAuthenticatedSession) {
      setCheckoutReceipt({
        ok: false,
        needsLogin: true,
        message: 'Entre na sua conta conectada para abrir o portal de gerenciamento de assinatura.',
      });
      onRequestLogin?.();
      return;
    }
    setPortalBusy(true);
    try {
      const csrf = readCsrfCookieToken();
      const res = await fetch('/api/billing/customer-portal', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
          ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
        },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly portalUrl?: string;
        readonly messagePtBr?: string;
        readonly error?: string;
      };
      if (res.ok && data.ok && isSafeBillingCheckoutUrl(data.portalUrl)) {
        globalThis.location?.assign?.(data.portalUrl);
        return;
      }
      setCheckoutReceipt({
        ok: false,
        needsLogin: res.status === 401,
        message:
          data.messagePtBr ??
          `Não foi possível abrir o portal de assinatura (${data.error ?? `HTTP ${res.status}`}).`,
      });
      if (res.status === 401) {
        onRequestLogin?.();
      }
    } catch {
      setCheckoutReceipt({
        ok: false,
        message: 'Sem conexão com o portal de assinaturas neste momento.',
      });
    } finally {
      setPortalBusy(false);
    }
  }

  async function handlePlanCheckoutClick(
    itemCode: 'pro_monthly' | 'pro_annual' | 'iso14021_seal',
    paymentMode?: 'pix_one_time' | 'subscription',
  ): Promise<void> {
    if (checkoutBusySku !== null) return;
    if (itemCode !== 'iso14021_seal') {
      setSelectedPlan('pro');
    }
    if (!hasAuthenticatedSession) {
      setCheckoutReceipt({
        ok: false,
        needsLogin: true,
        message:
          'Crie sua conta rápida ou entre para abrir imediatamente o pagamento seguro (Pix avulso imediato ou Cartão/Boleto · NFS-e automática).',
      });
      if (onRequestCheckoutLogin !== undefined) {
        onRequestCheckoutLogin(itemCode, paymentMode);
      } else {
        onRequestLogin?.();
      }
      return;
    }
    const trimmedTax = taxDocumentInput.trim();
    if (trimmedTax.length > 0) {
      const taxCheck = validateBrazilCpfOrCnpjClient(trimmedTax);
      if (!taxCheck.valid) {
        setCheckoutReceipt({
          ok: false,
          message:
            'CPF ou CNPJ inválido para emissão de NFS-e. Confira os dígitos ou deixe o campo opcional em branco.',
        });
        return;
      }
    }
    const busyKey = paymentMode ? `${itemCode}:${paymentMode}` : itemCode;
    setCheckoutBusySku(busyKey);
    try {
      const csrf = readCsrfCookieToken();
      const utm = captureAndReadMarketingAttributionFromSearch();
      const idempotencySeed = `${itemCode}:${billingProvider}:${paymentMode ?? 'default'}:${Math.floor(Date.now() / 15000)}`;
      const res = await fetch('/api/billing/checkout-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
          ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
        },
        body: JSON.stringify({
          itemCode,
          provider: billingProvider,
          ...(paymentMode ? { paymentMode } : {}),
          idempotencySeed,
          ...(trimmedTax.length > 0 ? { taxDocument: trimmedTax } : {}),
          ...(utm !== null ? { utm } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly checkoutSessionId?: string;
        readonly checkoutUrl?: string;
        readonly idempotencyKey?: string;
        readonly summaryPtBr?: string;
        readonly messagePtBr?: string;
        readonly detail?: string;
        readonly error?: string;
      };
      if (res.ok && data.ok) {
        const safeUrl = isSafeBillingCheckoutUrl(data.checkoutUrl) ? data.checkoutUrl : undefined;
        setCheckoutReceipt({
          ok: true,
          ...(data.checkoutSessionId ? { checkoutSessionId: data.checkoutSessionId } : {}),
          ...(safeUrl ? { checkoutUrl: safeUrl } : {}),
          ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
          message:
            data.summaryPtBr ??
            data.messagePtBr ??
            (safeUrl
              ? 'Sessão de pagamento criada. Redirecionando para concluir a contratação…'
              : `Protocolo de contratação gerado: ${data.checkoutSessionId ?? 'ok'}.`),
        });
        if (safeUrl) {
          trackGoogleAdsConversion('begin_checkout', { valueBrl: 1.0, planId: itemCode });
          if (typeof globalThis.setTimeout === 'function') {
            globalThis.setTimeout(() => {
              globalThis.location?.assign?.(safeUrl);
            }, 120);
          } else {
            globalThis.location?.assign?.(safeUrl);
          }
        }
      } else {
        const needsLogin = res.status === 401 || data.error === 'authentication_required';
        if (needsLogin) {
          onRequestLogin?.();
        }
        setCheckoutReceipt({
          ok: false,
          needsLogin,
          message:
            data.messagePtBr ??
            data.detail ??
            (needsLogin
              ? 'Entre na sua conta para iniciar o pagamento.'
              : 'Não foi possível iniciar a contratação agora. Tente novamente em instantes.'),
        });
      }
    } catch {
      setCheckoutReceipt({
        ok: false,
        message: 'Sem conexão com o servidor de assinaturas no momento. O uso local gratuito segue liberado.',
      });
    } finally {
      setCheckoutBusySku(null);
    }
  }

  async function handleCommunityCoffeeCheckout(
    choice: 'mp_pix' | 'stripe_pix' | 'stripe_card',
  ): Promise<void> {
    if (communitySupportBusy !== null) return;
    const spec =
      choice === 'mp_pix'
        ? {
            itemCode: 'community_coffee_support' as const,
            provider: 'mercado_pago' as const,
            paymentMode: 'pix_one_time' as const,
            amountCents: 50,
          }
        : choice === 'stripe_pix'
          ? {
              itemCode: 'community_coffee_support' as const,
              provider: 'stripe' as const,
              paymentMode: 'pix_one_time' as const,
              amountCents: 50,
            }
          : {
              itemCode: 'community_coffee_card' as const,
              provider: 'stripe' as const,
              paymentMode: 'card_one_time' as const,
              amountCents: 300,
            };

    const recipientHandle = normalizeRecipientHandleForApi(communityRecipientInput);
    const supportNote = communityNoteInput.replace(/[<>&"]/g, '').trim().slice(0, 120);
    setCommunitySupportBusy(choice);
    try {
      const csrf = readCsrfCookieToken();
      const utm = captureAndReadMarketingAttributionFromSearch();
      const idempotencySeed = `${spec.itemCode}:${spec.provider}:${spec.paymentMode}:${recipientHandle}:${Math.floor(Date.now() / 15000)}`;
      const res = await fetch('/api/billing/checkout-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
          ...(cleanAuthToken ? { Authorization: `Bearer ${cleanAuthToken}` } : {}),
        },
        body: JSON.stringify({
          itemCode: spec.itemCode,
          provider: spec.provider,
          paymentMode: spec.paymentMode,
          amountCents: spec.amountCents,
          recipientHandle,
          ...(supportNote.length > 0 ? { supportNote } : {}),
          idempotencySeed,
          ...(utm !== null ? { utm } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly checkoutSessionId?: string;
        readonly checkoutUrl?: string;
        readonly idempotencyKey?: string;
        readonly summaryPtBr?: string;
        readonly messagePtBr?: string;
        readonly detail?: string;
        readonly error?: string;
      };
      if (res.ok && data.ok) {
        const safeUrl = isSafeBillingCheckoutUrl(data.checkoutUrl) ? data.checkoutUrl : undefined;
        setCommunitySupportReceipt({
          ok: true,
          ...(data.checkoutSessionId ? { checkoutSessionId: data.checkoutSessionId } : {}),
          ...(safeUrl ? { checkoutUrl: safeUrl } : {}),
          ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
          message:
            data.summaryPtBr ??
            data.messagePtBr ??
            (safeUrl
              ? `Sessão de micro-apoio criada para @${recipientHandle}. Redirecionando para concluir o pagamento…`
              : `Protocolo de micro-apoio registrado para @${recipientHandle}: ${data.checkoutSessionId ?? 'ok'}.`),
        });
        if (safeUrl) {
          if (typeof globalThis.setTimeout === 'function') {
            globalThis.setTimeout(() => {
              globalThis.location?.assign?.(safeUrl);
            }, 120);
          } else {
            globalThis.location?.assign?.(safeUrl);
          }
        }
      } else {
        const needsLogin = res.status === 401 || data.error === 'authentication_required';
        if (needsLogin) {
          onRequestLogin?.();
        }
        setCommunitySupportReceipt({
          ok: false,
          needsLogin,
          message:
            data.messagePtBr ??
            data.detail ??
            (needsLogin
              ? 'Entre na sua conta Ecbyts para enviar o micro-apoio com recibo e NFS-e vinculados à conta.'
              : 'Não foi possível iniciar o micro-apoio comunitário agora. Tente novamente em instantes.'),
        });
      }
    } catch {
      setCommunitySupportReceipt({
        ok: false,
        message: 'Sem conexão com o servidor de pagamentos no momento. O uso local gratuito segue liberado.',
      });
    } finally {
      setCommunitySupportBusy(null);
    }
  }

  return (
    <main class="view-container" data-ecbyts-panel="workspace-account-community">
      <section class="panel-card">
        <div class="panel-header" style={{ marginBlockEnd: '0.85rem' }}>
          <div style={{ minWidth: 0 }}>
            <h2 class="panel-title">Conta, Equipe, Privacidade LGPD, Planos &amp; Comunidade</h2>
            <p class="panel-subtitle">
              Gerencie sua sessão local ou corporativa, licenciamento, permissões técnicas, colaboração em equipe e comunidade para {snapshot.title}.
            </p>
          </div>
          <div class="studio-submodule-links">
            <button
              type="button"
              class={showAllCards ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              aria-pressed={showAllCards}
              data-ecbyts-action="toggle-all-workspace-account"
              onClick={() => setShowAllCards((prev) => !prev)}
            >
              {showAllCards ? 'Modo focado' : 'Ver todos (12)'}
            </button>
            <span class="status-badge" data-status={hasAuthenticatedSession ? 'compliant' : 'alert_vp'}>
              {hasAuthenticatedSession ? 'Sessão corporativa ativa' : 'Modo Free Local (sem cartão)'}
            </span>
          </div>
        </div>

        <div
          class="studio-subtabs"
          role="tablist"
          aria-label="Seções de Conta, Assinatura, Equipes e Comunidade"
          data-ecbyts-subtabs="workspace-account-community"
        >
          {WORKSPACE_ACCOUNT_SUBTABS.map((tab) => {
            const isActive = !showAllCards && activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                class={`studio-subtab-btn${isActive ? ' active' : ''}`}
                aria-selected={isActive}
                data-subtab={tab.id}
                onClick={() => {
                  setShowAllCards(false);
                  setActiveSubTab(tab.id);
                }}
              >
                <span>{tab.label}</span>
                <span class="studio-subtab-badge">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {showGroup('billing_license') && (
          <div class="studio-submodule-bar" data-ecbyts-section="pricing-submodule-launcher">
            <span>
              Compare planos Free Local (AGPL-3.0, sem cartão), Pro em nuvem e Enterprise com SSO na página dedicada de licenciamento.
            </span>
            <a
              class="btn btn-primary btn-sm"
              href="/pricing"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: 'none' }}
            >
              Ver Planos &amp; Preços (/pricing) ↗
            </a>
          </div>
        )}

        {showGroup('community_ecosystem') && (
          <div class="studio-submodule-bar" data-ecbyts-section="community-ecosystem-links">
            <span>
              Acesse os portais abertos da comunidade técnica, marketplace de modelos e prêmios de impacto ambiental.
            </span>
            <div class="studio-submodule-links">
              <a class="btn btn-sm" href="/library" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                Biblioteca (/library) ↗
              </a>
              <a class="btn btn-sm" href="/marketplace" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                Marketplace ↗
              </a>
              <a class="btn btn-sm" href="/prize" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                Prêmios ↗
              </a>
              <a class="btn btn-sm" href="/api-docs" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                API &amp; MCP ↗
              </a>
            </div>
          </div>
        )}

        <div class="cards-grid-3">
          {showGroup('account_security') && (
            <>
          <article class="module-card" data-ecbyts-card="auth-invite-sso">
            <span class="module-code">SESSÃO, CONVITES &amp; ACESSO CORPORATIVO</span>
            <h3 class="module-title">Acesso Local Livre e Upgrade Corporativo</h3>
            <p class="module-desc">
              Projetos locais são ilimitados sem cartão; ao entrar numa empresa, seus arquivos locais migram sem perda.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Modo atual</dt>
                <dd class="kv-detail" data-ecbyts-account-mode={isLocalDemoAccount ? 'local_demo' : authState?.upgradedSession ? 'authenticated' : 'local_free'}>
                  {isLocalDemoAccount
                    ? 'Conta Local Demo (Sessão de teste local)'
                    : authState?.upgradedSession
                      ? 'Conta autenticada'
                      : 'Uso local gratuito'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Projetos locais</dt>
                <dd class="kv-detail">
                  {authState?.guest.localProjectsUnlimited ? 'Ilimitados' : 'Restrito'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Login único corporativo</dt>
                <dd class="kv-detail">
                  {isLocalDemoAccount
                    ? 'Indisponível em Conta Local Demo'
                    : authState?.samlValid
                      ? 'Configurado'
                      : 'Não configurado (Enterprise SAML)'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Exige cartão</dt>
                <dd class="kv-detail">Não</dd>
              </div>
            </dl>
          </article>

          {/* Verificação em 2 Etapas (Aplicativo Autenticador + Biometria / Chave do Dispositivo) */}
          <article
            class="module-card"
            data-ecbyts-card="two-factor-auth-step-up"
            style={{ gridColumn: '1 / -1' }}
          >
            <span class="module-code">
              VERIFICAÇÃO EM 2 ETAPAS · APLICATIVO AUTENTICADOR &amp; CÓDIGOS DE RECUPERAÇÃO
            </span>
            <h3 class="module-title">
              Verificação em 2 Etapas (Aplicativo Autenticador + Biometria)
            </h3>
            <p class="module-desc">
              Proteja ações sensíveis com aplicativo autenticador (código de 6 dígitos renovado a cada 30s) ou biometria do dispositivo (sem SMS). O uso local gratuito (<code>ecbt-small</code>) segue 100% livre no navegador.
            </p>

            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Biometria / Chave do dispositivo</dt>
                <dd class="kv-detail">
                  {PASSKEY_RP_POLICY.rpId} ·{' '}
                  {passkeyRuntimeSupported ? 'Disponível neste navegador' : 'Pronto para ativar'} · Sem SMS
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Estúdio local gratuito</dt>
                <dd class="kv-detail">
                  {stepUpPreview.localStudio.allowed ? 'Nunca trava (sem login)' : 'Restrito'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Julgamento Humano RT</dt>
                <dd class="kv-detail">
                  {stepUpPreview.rtJudgment.allowed
                    ? 'Verificação extra válida (10 min)'
                    : stepUpPreview.rtJudgment.errorCode === 'ENROLL_2FA_FIRST'
                      ? 'Requer ativar verificação em 2 etapas'
                      : 'Requer código de 6 dígitos'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Códigos de recuperação</dt>
                <dd class="kv-detail">
                  {totpEnrollment
                    ? `${totpEnrollment.recoveryRecords.length} códigos (${totpEnrollment.mode === 'server' ? 'Servidor Ecbyts' : 'Demonstração local'})`
                    : hasAuthenticatedSession
                      ? 'Conta conectada ao servidor'
                      : 'Modo demonstração local'}
                </dd>
              </div>
            </dl>

            {hasAuthenticatedSession && (totpNeedsPassword || totpEnrollment === null) && (
              <label class="control-field" style={{ marginBlockStart: '0.35rem', maxWidth: '380px' }}>
                <span class="control-label">
                  Senha atual da conta (necessária para ativar ou alterar a chave 2FA)
                </span>
                <input
                  class="text-input"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Digite sua senha atual"
                  value={totpCurrentPassword}
                  data-ecbyts-input="totp-current-password"
                  onInput={(e) => setTotpCurrentPassword(e.currentTarget.value)}
                />
              </label>
            )}

            <div class="studio-submodule-links" style={{ marginBlockStart: '0.35rem' }}>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={totpBusy}
                data-ecbyts-action="activate-totp-2fa"
                onClick={() => {
                  void handleActivateTotp2fa();
                }}
              >
                {totpBusy
                  ? 'Processando…'
                  : totpEnrollment
                    ? 'Gerar nova chave de 2 etapas'
                    : hasAuthenticatedSession
                      ? 'Ativar verificação em 2 etapas na conta'
                      : 'Simular 2 etapas (demonstração local)'}
              </button>
            </div>

            {totpEnrollment !== null && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  marginBlockStart: '0.4rem',
                }}
              >
                {totpEnrollment.mode === 'local_demo' && (
                  <div class="hash-box" data-ecbyts-field="totp-demo-mode-banner">
                    Modo demonstração local: esta chave não está vinculada a uma conta na nuvem. Entre na sua conta Ecbyts para registrar 2FA real no servidor.
                  </div>
                )}
                <div class="hash-box" data-ecbyts-field="totp-secret-base32">
                  Chave manual para o aplicativo autenticador: {totpEnrollment.secretBase32}
                </div>
                <div class="hash-box" data-ecbyts-field="totp-otpauth-uri">
                  Link de configuração do aplicativo: {totpEnrollment.otpAuthUri}
                </div>
                <div class="hash-box" data-ecbyts-field="totp-recovery-codes">
                  <strong>
                    8 códigos de recuperação de uso único (guarde em local seguro agora):
                  </strong>{' '}
                  {totpEnrollment.recoveryPlaintextOnce.join(' · ')}
                </div>
              </div>
            )}

            {(totpEnrollment !== null || hasAuthenticatedSession) && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                  gap: '0.5rem',
                  marginBlockStart: '0.5rem',
                }}
              >
                <label class="control-field" style={{ flex: '1 1 200px' }}>
                  <span class="control-label">
                    Código do aplicativo autenticador (6 dígitos · Step-Up 10 min)
                  </span>
                  <input
                    class="text-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    placeholder="000000"
                    value={totpCodeInput}
                    data-ecbyts-input="totp-verify-code"
                    onInput={(e) => setTotpCodeInput(e.currentTarget.value)}
                  />
                </label>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={totpBusy}
                  data-ecbyts-action="verify-totp-code"
                  onClick={() => {
                    void handleVerifyTotpCode();
                  }}
                >
                  {totpBusy ? 'Validando…' : 'Confirmar código'}
                </button>
              </div>
            )}

            {totpFeedback !== null && (
              <div
                role="status"
                aria-live="polite"
                class="hash-box"
                data-ecbyts-status={totpFeedback.ok ? 'totp-ok' : 'totp-error'}
              >
                {totpFeedback.message}
              </div>
            )}

            <div class="table-scroll" style={{ marginBlockStart: '0.5rem' }}>
              <table class="data-table" aria-label="Política de obrigatoriedade de 2FA">
                <thead>
                  <tr>
                    <th scope="col">Operação</th>
                    <th scope="col">Onde 2FA é obrigatório vs. Onde nunca trava</th>
                    <th scope="col">Regra</th>
                  </tr>
                </thead>
                <tbody>
                  {TWO_FACTOR_POLICY_DISPLAY_ORDER.map((actionKey) => {
                    const entry = STEP_UP_2FA_POLICY_CATALOG[actionKey];
                    const badge = formatRequirementBadgePtBr(entry.requirement);
                    return (
                      <tr key={entry.action} data-stepup-action={entry.action}>
                        <td>{entry.labelPtBr}</td>
                        <td>
                          <span class="status-badge" data-status={badge.tone}>
                            {badge.label}
                          </span>
                        </td>
                        <td>{entry.rationalePtBr}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
            </>
          )}

          {showGroup('teams_workspaces') && (
            <>
          {/* 2. RBAC Technical Governance */}
          <article class="module-card" data-ecbyts-card="rbac-governance">
            <span class="module-code">PERMISSÕES DE EQUIPE &amp; APROVAÇÃO RT</span>
            <h3 class="module-title">Matriz de Permissões e Emissão de Selo</h3>
            <p class="module-desc">
              Separa administração comercial da responsabilidade técnica com registro profissional ativo (CREA/CRQ).
            </p>
            <label class="control-field">
              <span class="control-label">Simular papel na organização</span>
              <select
                class="select-input"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.currentTarget.value as GovernanceRole)}
              >
                {GOVERNANCE_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {GOVERNANCE_ROLE_LABELS_PT_BR[role] ?? role}
                  </option>
                ))}
              </select>
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Ações permitidas</dt>
                <dd class="kv-detail">{rbacState?.permissionsCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Emitir selo oficial</dt>
                <dd class="kv-detail">
                  {rbacState?.sealDecision.allowed ? 'Autorizado' : 'Bloqueado'}
                </dd>
              </div>
            </dl>
          </article>

          {/* 3. Collab Broadcast Sync */}
          <article class="module-card" data-ecbyts-card="collab-broadcast-sync">
            <span class="module-code">COLABORAÇÃO EM TEMPO REAL</span>
            <h3 class="module-title">Sincronização Segura Multi-Sessão</h3>
            <p class="module-desc">
              Resolve edições simultâneas automaticamente sem perder alterações, preservando a presença da equipe no projeto.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Campos sincronizados</dt>
                <dd class="kv-detail">{collabState?.appliedFields ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Conflitos abertos</dt>
                <dd class="kv-detail">{collabState?.conflicts ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Sessões presentes</dt>
                <dd class="kv-detail">{collabState?.activePeers ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Sincronização</dt>
                <dd class="kv-detail">Automática sem perda</dd>
              </div>
            </dl>
          </article>
            </>
          )}

          {(showAllCards || activeSubTab === 'community_ecosystem' || activeSubTab === 'billing_license') && (
          <article
            class="module-card"
            data-ecbyts-card="community-coffee-support"
            data-ecbyts-section="community-coffee-support"
          >
            <span class="module-code">APOIO COMUNITÁRIO · MENOR UNIDADE MONETÁRIA (BRL)</span>
            <h3 class="module-title">
              Apoiar um Contribuidor da Comunidade (estilo Buy Me a Coffee)
            </h3>
            <p class="module-desc">
              Envie um café comunitário avulso a partir da menor unidade aceita no Pix (R$ 0,50) ou no Cartão (R$ 3,00), sem assinatura recorrente.
            </p>
            <label class="control-field">
              <span class="control-label">Contribuidor (@usuario ou nome)</span>
              <input
                class="text-input"
                type="text"
                maxLength={41}
                placeholder="@comunidade-ecbyts"
                value={communityRecipientInput}
                data-ecbyts-input="community-recipient-handle"
                onInput={(e) => setCommunityRecipientInput(e.currentTarget.value)}
              />
            </label>
            <label class="control-field">
              <span class="control-label">Recado curto (opcional)</span>
              <input
                class="text-input"
                type="text"
                maxLength={120}
                placeholder="Obrigado pelo modelo ou contribuição técnica!"
                value={communityNoteInput}
                data-ecbyts-input="community-support-note"
                onInput={(e) => setCommunityNoteInput(e.currentTarget.value)}
              />
            </label>
            {serverEntitlements !== null && (
              <dl class="kv-list" data-ecbyts-field="community-supports-verified-count">
                <div class="kv-item">
                  <dt class="kv-term">Apoios confirmados na conta</dt>
                  <dd class="kv-detail">
                    {serverEntitlements.communitySupportsCount} apoio(s) ·{' '}
                    {formatBrlCents(serverEntitlements.communitySupportsTotalCents)}
                  </dd>
                </div>
                {serverEntitlements.recentCommunitySupports.length > 0 && (
                  <div class="kv-item">
                    <dt class="kv-term">Último apoio confirmado</dt>
                    <dd class="kv-detail">
                      @{serverEntitlements.recentCommunitySupports[0]?.recipientHandle} ·{' '}
                      {formatBrlCents(serverEntitlements.recentCommunitySupports[0]?.amountCents ?? 0)}
                    </dd>
                  </div>
                )}
              </dl>
            )}
            <div
              class="studio-submodule-links"
              style={{ marginBlockStart: '0.5rem', flexWrap: 'wrap', gap: '0.45rem' }}
            >
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={communitySupportBusy !== null}
                data-ecbyts-action="checkout-community-coffee-mp"
                onClick={() => {
                  void handleCommunityCoffeeCheckout('mp_pix');
                }}
              >
                {communitySupportBusy === 'mp_pix'
                  ? 'Abrindo Pix…'
                  : 'Apoiar no Pix · R$ 0,50 (Mercado Pago)'}
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={communitySupportBusy !== null}
                data-ecbyts-action="checkout-community-coffee-stripe-pix"
                onClick={() => {
                  void handleCommunityCoffeeCheckout('stripe_pix');
                }}
              >
                {communitySupportBusy === 'stripe_pix'
                  ? 'Abrindo Pix…'
                  : 'Apoiar no Pix · R$ 0,50 (Stripe)'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={communitySupportBusy !== null}
                data-ecbyts-action="checkout-community-coffee-stripe-card"
                onClick={() => {
                  void handleCommunityCoffeeCheckout('stripe_card');
                }}
              >
                {communitySupportBusy === 'stripe_card'
                  ? 'Abrindo pagamento…'
                  : 'Apoiar no Cartão · R$ 3,00 (Stripe)'}
              </button>
            </div>
            <p
              class="module-desc"
              style={{ marginBlockStart: '0.5rem', marginBlockEnd: 0, fontWeight: 500 }}
            >
              Micro-apoio avulso processado oficialmente pela ECBYTS LTDA com emissão de NFS-e e reconhecimento no histórico da comunidade (sem assinatura recorrente).
            </p>
            {communitySupportReceipt !== null && (
              <div
                role={communitySupportReceipt.ok ? 'status' : 'alert'}
                aria-live="polite"
                data-ecbyts-community-receipt={communitySupportReceipt.ok ? 'ok' : 'error'}
                class={
                  communitySupportReceipt.ok
                    ? 'alert-banner alert-banner-ok'
                    : 'alert-banner alert-banner-danger'
                }
                style={{ marginBlockStart: '0.5rem' }}
              >
                <div>
                  <div>{communitySupportReceipt.message}</div>
                  {communitySupportReceipt.checkoutUrl && (
                    <div style={{ marginTop: '0.45rem' }}>
                      <a
                        class="btn btn-primary btn-sm"
                        href={communitySupportReceipt.checkoutUrl}
                        rel="noopener noreferrer"
                        data-ecbyts-action="open-community-checkout-url-fallback"
                        style={{ textDecoration: 'none' }}
                      >
                        Abrir página de pagamento agora
                      </a>
                    </div>
                  )}
                  {communitySupportReceipt.needsLogin && onRequestLogin !== undefined && (
                    <div style={{ marginTop: '0.45rem' }}>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="open-login-for-community-support"
                        onClick={() => {
                          onRequestLogin();
                        }}
                      >
                        Entrar na conta para apoiar
                      </button>
                    </div>
                  )}
                  {communitySupportReceipt.idempotencyKey && (
                    <div class="mono-cell">
                      Chave SHA-256: {communitySupportReceipt.idempotencyKey.slice(0, 24)}…
                    </div>
                  )}
                </div>
              </div>
            )}
          </article>
          )}

          {showGroup('community_ecosystem') && (
          <article class="module-card" data-ecbyts-card="community-forum">
            <span class="module-code">COMUNIDADE TÉCNICA &amp; CASOS</span>
            <h3 class="module-title">Triagem Automática Anti-Vazamento no Fórum</h3>
            <p class="module-desc">
              Verifica rascunhos antes da publicação bloqueando CPF, CNPJ, chaves privadas ou código inseguro.
            </p>
            <label class="control-field">
              <span class="control-label">Testar mensagem técnica para a comunidade</span>
              <input
                class="text-input"
                type="text"
                value={communityDraft}
                onInput={(e) => setCommunityDraft(e.currentTarget.value)}
              />
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Triagem do texto</dt>
                <dd class="kv-detail">
                  {communityState?.screening.decision
                    ? (SCREENING_DECISION_LABELS_PT_BR[communityState.screening.decision] ??
                      'Revisão técnica')
                    : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Tópico exemplo</dt>
                <dd class="kv-detail">
                  {communityState?.demoTopic.authorCouncilBadge ?? 'CREA'} verificado
                </dd>
              </div>
            </dl>
          </article>
          )}

          {showGroup('account_security') && (
            <>
          {/* 5. Consent & Retention Policy */}
          <article class="module-card" data-ecbyts-card="consent-retention-policy">
            <span class="module-code">CONSENTIMENTO &amp; PRIVACIDADE LGPD</span>
            <h3 class="module-title">Preferências Versionadas com Comprovante</h3>
            <p class="module-desc">
              Privacidade por padrão: finalidades opcionais ficam desligadas até sua escolha explícita com recibo auditável.
            </p>
            <label class="control-field">
              <span class="control-label">Consentimento opcional para IA assistiva</span>
              <select
                class="select-input"
                value={allowAiConsent ? 'yes' : 'no'}
                onChange={(e) => setAllowAiConsent(e.currentTarget.value === 'yes')}
              >
                <option value="yes">Autorizado pelo titular</option>
                <option value="no">Revogado pelo titular</option>
              </select>
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Termos obrigatórios</dt>
                <dd class="kv-detail">
                  {consentEval?.allMandatoryAccepted ? 'Aceitos' : 'Pendentes'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Recibos na trilha</dt>
                <dd class="kv-detail">{consentEval?.totalReceiptsConsidered ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Política de retenção</dt>
                <dd class="kv-detail">{retentionPolicy ? `v${retentionPolicy.policyVersion}` : '-'}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">IA assistiva</dt>
                <dd class="kv-detail">{allowAiConsent ? 'Ativa' : 'Desligada'}</dd>
              </div>
            </dl>
          </article>

          {/* 6. LGPD Portability & Erasure */}
          <article class="module-card" data-ecbyts-card="lgpd-portability-erasure">
            <span class="module-code">PORTABILIDADE &amp; EXCLUSÃO DE DADOS (LGPD)</span>
            <h3 class="module-title">Autoatendimento do Titular (Art. 18 LGPD)</h3>
            <p class="module-desc">
              Exporta todos os dados pessoais em pacote JSON íntegro removendo campos técnicos internos e segredos.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Registros no pacote</dt>
                <dd class="kv-detail">{lgpdState?.bundle.totalRecords ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Integridade do arquivo</dt>
                <dd class="kv-detail">
                  {lgpdState ? (lgpdState.integrityValid ? 'Verificada' : 'Falhou') : 'Calculando…'}
                </dd>
              </div>
            </dl>
            <div class="hash-box">
              Código de integridade:{' '}
              {lgpdState ? `${lgpdState.bundle.bundleSha256.slice(0, 26)}…` : 'calculando…'}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
                marginBlockStart: '0.5rem',
              }}
            >
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={lgpdBusy !== null}
                data-ecbyts-action="lgpd-export-data"
                onClick={() => void handleLgpdExportClick()}
              >
                {lgpdBusy === 'export'
                  ? 'Exportando pacote JSON…'
                  : 'Exportar meus dados do servidor (JSON)'}
              </button>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.4rem',
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={lgpdConfirmDelete}
                  data-ecbyts-input="lgpd-confirm-delete"
                  style={{ marginTop: '2px', width: '16px', height: '16px', flexShrink: 0 }}
                  onChange={(e) => setLgpdConfirmDelete(e.currentTarget.checked)}
                />
                <span>
                  Confirmo a solicitação irreversível de eliminação de dados pessoais e encerramento de sessões (Art. 18 LGPD · requer Step-Up 2FA).
                </span>
              </label>

              <button
                type="button"
                class="btn btn-sm"
                disabled={lgpdBusy !== null}
                data-ecbyts-action="lgpd-delete-account"
                style={{
                  borderColor: 'var(--status-exceeded-border)',
                  color: 'var(--status-exceeded-text)',
                }}
                onClick={() => void handleLgpdDeleteClick()}
              >
                {lgpdBusy === 'delete'
                  ? 'Processando exclusão LGPD…'
                  : 'Solicitar exclusão da conta (LGPD)'}
              </button>

              {lgpdFeedback !== null && (
                <div
                  role="status"
                  aria-live="polite"
                  class="hash-box"
                  data-ecbyts-status={lgpdFeedback.ok ? 'lgpd-ok' : 'lgpd-error'}
                >
                  {lgpdFeedback.message}
                </div>
              )}

              <div class="inline-actions" data-ecbyts-card="lgpd-consent-mode-v2">
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="consent-v2-deny"
                  onClick={() => {
                    updateGoogleConsentModeV2(false, {
                      authToken: cleanAuthToken,
                      csrfToken: readCsrfCookieToken(),
                    });
                    setLgpdFeedback({
                      ok: true,
                      message:
                        'Preferência de privacidade salva: apenas cookies essenciais ativos e tokens de campanha limpos.',
                    });
                  }}
                >
                  Apenas cookies essenciais (padrão)
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="consent-v2-grant"
                  onClick={() => {
                    updateGoogleConsentModeV2(true, {
                      authToken: cleanAuthToken,
                      csrfToken: readCsrfCookieToken(),
                    });
                    setLgpdFeedback({
                      ok: true,
                      message:
                        'Preferência de privacidade salva: métricas anônimas de campanha ativadas (zero dados pessoais).',
                    });
                  }}
                >
                  Permitir métricas de campanha (LGPD)
                </button>
              </div>
            </div>
          </article>
            </>
          )}

          {showGroup('billing_license') && (
            <>
          {/* 7. Plans & Credits Ledger */}
          <article class="module-card" data-ecbyts-card="plans-credits-ledger">
            <span class="module-code">PLANOS &amp; SALDO DE CRÉDITOS</span>
            <h3 class="module-title">Free Local, Pro e Enterprise sem Trava Local</h3>
            <p class="module-desc">
              Criar e exportar projetos locais é sempre liberado em qualquer plano; créditos custeiam nuvem, leitura de laudos e IA.
            </p>
            <label class="control-field">
              <span class="control-label">Visualizar franquias do plano</span>
              <select
                class="select-input"
                value={selectedPlan}
                onChange={(e) => setSelectedPlan(e.currentTarget.value as PlanTier)}
              >
                <option value="free">Free Local (R$ 0/mês)</option>
                <option value="pro">Pro (R$ 49,00/mês · R$ 490,00/ano)</option>
                <option value="enterprise">Enterprise (a partir de R$ 499,00/mês · sob proposta)</option>
              </select>
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Mensalidade base</dt>
                <dd class="kv-detail">
                  {selectedPlan === 'enterprise'
                    ? 'a partir de R$ 499,00/mês · sob proposta'
                    : planState
                      ? formatBrlCents(planState.def.monthlyPriceCents)
                      : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">
                  {serverEntitlements?.hasActivePro ? 'Saldo disponível' : 'Créditos inclusos'}
                </dt>
                <dd class="kv-detail" style={{ whiteSpace: 'nowrap' }}>
                  {serverEntitlements?.hasActivePro
                    ? `${creditBalance ?? 250} créditos ativos`
                    : selectedPlan === 'pro'
                      ? `${creditBalance ?? 250} créditos/mês ao assinar`
                      : '10 créditos (uso local gratuito)'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Projeto local</dt>
                <dd class="kv-detail">
                  {planState?.localEntitlement.allowed ? 'Sempre liberado' : '-'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Projeto em nuvem</dt>
                <dd class="kv-detail">
                  {serverEntitlements?.hasActivePro
                    ? 'Até 50 projetos sincronizados (Pro ativo)'
                    : hasAuthenticatedSession
                      ? 'Até 3 projetos gratuitos na nuvem (50 no Pro)'
                      : 'Até 3 projetos grátis ao criar conta (50 no Pro)'}
                </dd>
              </div>
            </dl>
            {checkoutReturnBanner !== null && (
              <div
                role="status"
                aria-live="polite"
                data-ecbyts-checkout-return={checkoutReturnBanner.status}
                class={
                  checkoutReturnBanner.status === 'cancelled'
                    ? 'alert-banner alert-banner-danger'
                    : 'alert-banner alert-banner-ok'
                }
                style={{ marginBlockEnd: '0.6rem' }}
              >
                {checkoutReturnBanner.messagePtBr}
              </div>
            )}
            {serverEntitlements !== null && (
              <div
                class="alert-banner alert-banner-ok"
                data-ecbyts-entitlement-status={serverEntitlements.hasActivePro ? 'pro_active' : 'free_active'}
                style={{ marginBlockEnd: '0.6rem' }}
              >
                {serverEntitlements.hasActivePro
                  ? `Assinatura Pro ativa confirmada na sua conta (${serverEntitlements.unlockedItemCodes.length} item(ns) liberado(s)).`
                  : `Conta conectada em modo Free Local (${serverEntitlements.unlockedItemCodes.length} item(ns) pago(s) na conta).`}
              </div>
            )}
            <div
              class="studio-submodule-links"
              style={{ marginBlockStart: '0.5rem', flexWrap: 'wrap', gap: '0.45rem' }}
            >
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={checkoutBusySku !== null}
                data-ecbyts-action="checkout-pro-monthly-pix"
                data-ecbyts-pay-mode="pix_one_time"
                onClick={() => {
                  void handlePlanCheckoutClick('pro_monthly', 'pix_one_time');
                }}
              >
                {checkoutBusySku === 'pro_monthly:pix_one_time'
                  ? 'Abrindo Pix…'
                  : 'Pagar Pro no Pix · R$ 49,00 (liberação imediata)'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={checkoutBusySku !== null}
                data-ecbyts-action="checkout-pro-monthly"
                data-ecbyts-pay-mode="subscription"
                onClick={() => {
                  void handlePlanCheckoutClick('pro_monthly', 'subscription');
                }}
              >
                {checkoutBusySku === 'pro_monthly:subscription'
                  ? 'Abrindo pagamento…'
                  : 'Assinar Pro no Cartão · R$ 49,00/mês (renovação automática)'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={checkoutBusySku !== null}
                data-ecbyts-action="checkout-pro-annual"
                onClick={() => {
                  void handlePlanCheckoutClick('pro_annual', 'subscription');
                }}
              >
                {checkoutBusySku === 'pro_annual:subscription'
                  ? 'Abrindo pagamento…'
                  : 'Assinar Pro Anual · R$ 490,00/ano (2 meses grátis)'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={checkoutBusySku !== null}
                data-ecbyts-action="checkout-iso14021-seal"
                onClick={() => {
                  void handlePlanCheckoutClick('iso14021_seal', 'pix_one_time');
                }}
              >
                {checkoutBusySku === 'iso14021_seal:pix_one_time'
                  ? 'Abrindo pagamento…'
                  : 'Emitir Selo ISO 14021 · R$ 25,00 (Pix ou Cartão)'}
              </button>
              {hasAuthenticatedSession && (
                <button
                  type="button"
                  class="btn btn-sm"
                  disabled={portalBusy}
                  data-ecbyts-action="open-stripe-customer-portal"
                  onClick={() => {
                    void handleOpenCustomerPortal();
                  }}
                >
                  {portalBusy ? 'Abrindo portal…' : 'Gerenciar Assinatura'}
                </button>
              )}
            </div>
            <div
              data-ecbyts-section="billing-provider-selector"
              class="studio-submodule-links"
              style={{ marginBlockStart: '0.45rem', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.78rem' }}
            >
              <button
                type="button"
                class={billingProvider === 'stripe' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                aria-pressed={billingProvider === 'stripe'}
                data-ecbyts-provider="stripe"
                onClick={() => setBillingProvider('stripe')}
              >
                Stripe PJ (Pix, Cartão ou Boleto · Padrão)
              </button>
              <button
                type="button"
                class={billingProvider === 'mercado_pago' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
                aria-pressed={billingProvider === 'mercado_pago'}
                data-ecbyts-provider="mercado_pago"
                onClick={() => setBillingProvider('mercado_pago')}
              >
                Mercado Pago (Pix / Cartão / Boleto)
              </button>
            </div>
            <p
              class="module-desc"
              data-ecbyts-fiscal-trust="nfse-100pct-stripe"
              style={{ marginBlockStart: '0.5rem', marginBlockEnd: 0, fontWeight: 600 }}
            >
              Emitimos NFS-e em 100% das compras (ECBYTS LTDA · CNPJ 68.538.915/0001-99) · CPF ou CNPJ informado com segurança na tela de pagamento · Garantia de 7 dias (CDC Art. 49).
            </p>
            <div class="course-legal-links-inline" style={{ marginBlockStart: '0.45rem' }}>
              <a href="/politica-de-reembolso" target="_blank" rel="noopener noreferrer">
                Política de reembolso (CDC 7 dias)
              </a>
              <span>·</span>
              <a href="/contrato-de-compra" target="_blank" rel="noopener noreferrer">
                Contrato de compra
              </a>
            </div>
            {checkoutReceipt !== null && (
              <div
                role={checkoutReceipt.ok ? 'status' : 'alert'}
                aria-live="polite"
                data-ecbyts-checkout-receipt={checkoutReceipt.ok ? 'ok' : 'error'}
                class={
                  checkoutReceipt.ok
                    ? 'alert-banner alert-banner-ok'
                    : 'alert-banner alert-banner-danger'
                }
                style={{ marginBlockStart: '0.5rem' }}
              >
                <div>
                  <div>{checkoutReceipt.message}</div>
                  {checkoutReceipt.checkoutUrl && (
                    <div style={{ marginTop: '0.45rem' }}>
                      <a
                        class="btn btn-primary btn-sm"
                        href={checkoutReceipt.checkoutUrl}
                        rel="noopener noreferrer"
                        data-ecbyts-action="open-checkout-url-fallback"
                        style={{ textDecoration: 'none' }}
                      >
                        Abrir página de pagamento agora
                      </a>
                    </div>
                  )}
                  {checkoutReceipt.needsLogin &&
                    (onRequestCheckoutLogin !== undefined || onRequestLogin !== undefined) && (
                    <div style={{ marginTop: '0.45rem' }}>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="open-login-for-plan-checkout"
                        onClick={() => {
                          if (onRequestCheckoutLogin !== undefined) {
                            onRequestCheckoutLogin('pro_monthly');
                          } else {
                            onRequestLogin?.();
                          }
                        }}
                      >
                        Criar conta rápida / Entrar para pagar
                      </button>
                    </div>
                  )}
                  {checkoutReceipt.idempotencyKey && (
                    <div class="mono-cell">
                      Chave SHA-256: {checkoutReceipt.idempotencyKey.slice(0, 24)}…
                    </div>
                  )}
                </div>
              </div>
            )}
          </article>

          {/* 8. Payments & Webhook Idempotency (collapsed so buy CTAs remain above the fold) */}
          <details class="module-card" data-ecbyts-card="payments-idempotency">
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span>Proteção Técnica Anti-Cobrança Duplicada (Auditoria de Recibos)</span>
              <span class="module-code">ATIVO</span>
            </summary>
            <div style={{ marginBlockStart: '0.6rem' }}>
              <p class="module-desc">
                Cada pedido recebe uma referência única de proteção contra cobrança duplicada com validação criptográfica de confirmação.
              </p>
              <dl class="kv-list">
                <div class="kv-item">
                  <dt class="kv-term">Status da proteção</dt>
                  <dd class="kv-detail">
                    {paymentState?.status
                      ? (PAYMENT_STATUS_LABELS_PT_BR[paymentState.status] ?? 'Ativa')
                      : 'Verificando…'}
                  </dd>
                </div>
                <div class="kv-item">
                  <dt class="kv-term">Verificação do recibo</dt>
                  <dd class="kv-detail">
                    {paymentState ? (paymentState.signatureValid ? 'Íntegra' : 'Inválida') : '-'}
                  </dd>
                </div>
              </dl>
              <div class="hash-box">
                Referência única:{' '}
                {paymentState ? `${paymentState.idempotencyKey.slice(0, 26)}…` : 'calculando…'}
              </div>
            </div>
          </details>
            </>
          )}

          {showGroup('teams_workspaces') && (
          <article class="module-card" data-ecbyts-card="llm-provider-router">
            <span class="module-code">GOVERNANÇA DE IA</span>
            <h3 class="module-title">Política de Provedores e Retenção Zero</h3>
            <p class="module-desc">
              Seleciona o modelo elegível respeitando teto diário de gasto, classificação de sigilo e zero retenção de dados.
            </p>
            <label class="control-field">
              <span class="control-label">Nível da tarefa de IA</span>
              <select
                class="select-input"
                value={selectedLlmTier}
                onChange={(e) => setSelectedLlmTier(e.currentTarget.value as LlmTaskTier)}
              >
                <option value="fast_extraction">Extração rápida (laudos)</option>
                <option value="technical_reasoning">Raciocínio técnico ambiental</option>
                <option value="formal_audit_assist">Assistência de auditoria formal</option>
              </select>
            </label>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Provedores disponíveis</dt>
                <dd class="kv-detail">{llmRouteState?.catalogCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Rota escolhida</dt>
                <dd class="kv-detail">
                  {llmRouteState?.plan.allowed
                    ? (LLM_PROVIDER_LABELS_PT_BR[llmRouteState.plan.selectedProvider.providerId] ??
                      llmRouteState.plan.selectedProvider.displayName ??
                      'Provedor configurado')
                    : 'Bloqueado'}
                </dd>
              </div>
            </dl>
          </article>
          )}

          {showGroup('account_security') && (
          <article class="module-card" data-ecbyts-card="offline-autosave-recovery">
            <span class="module-code">RECUPERAÇÃO OFFLINE LOCAL</span>
            <h3 class="module-title">Cópias Locais com Verificação de Integridade</h3>
            <p class="module-desc">
              Salva cópias locais verificadas automaticamente para recuperar seu projeto mesmo sem internet.
            </p>
            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Estado da recuperação</dt>
                <dd class="kv-detail">
                  {offlineRecovery?.status
                    ? (OFFLINE_RECOVERY_STATUS_LABELS_PT_BR[offlineRecovery.status] ??
                      'Verificado')
                    : 'Verificando…'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Cópias checadas</dt>
                <dd class="kv-detail">{offlineRecovery?.inspectedCount ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Corrompidos</dt>
                <dd class="kv-detail">{offlineRecovery?.corruptedCheckpointIds.length ?? 0}</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Revisão recuperada</dt>
                <dd class="kv-detail">
                  {offlineRecovery?.checkpoint
                    ? `rev #${offlineRecovery.checkpoint.revisionSeq}`
                    : '-'}
                </dd>
              </div>
            </dl>
          </article>
          )}

          {showGroup('account_security') && (
            <div style={{ gridColumn: '1 / -1' }} data-ecbyts-card="technical-merit-private-card">
              <CollapsibleSection
                sectionId="classic-acct-merit"
                titlePtBr="Mérito Técnico Privado (IAT v2 & Marcos DP-40)"
                summaryPtBr={
                  profRegistryCode
                    ? `Privado · Credencial ${profRegistryCode}`
                    : 'Privado · Modo Explorador (conselho opcional)'
                }
                badgePtBr="Privado"
                badgeTone="neutral"
                expanded={meritSectionOpen}
                onToggle={() => setMeritSectionOpen((prev) => !prev)}
              >
                <TechnicalMeritPrivatePanel
                  idPrefix="classic-merit"
                  professionalRegistryCode={profRegistryCode}
                  credentialVerifiedByServer={
                    hasAuthenticatedSession &&
                    validateProfessionalCouncilRegistry(profRegistryCode).valid
                  }
                  isAuthenticated={hasAuthenticatedSession}
                  snapshot={snapshot}
                  logicalShadowCells={logicalShadowCells}
                />
              </CollapsibleSection>
            </div>
          )}

          {showGroup('account_security') && (
            <div style={{ gridColumn: '1 / -1' }} data-ecbyts-card="legal-agpl-cookies-lgpd-card">
              <CollapsibleSection
                sectionId="classic-acct-legal-lgpd"
                titlePtBr="Conformidade Legal, AGPL-3.0 §13, Cookies e LGPD"
                summaryPtBr="Código-fonte AGPL-3.0 §13 · Cookies estritamente necessários · Exportação e limpeza local (Art. 18 LGPD)"
                badgePtBr="AGPL-3.0 / LGPD"
                badgeTone="neutral"
                expanded={legalComplianceOpen}
                onToggle={() => setLegalComplianceOpen((prev) => !prev)}
              >
                <div
                  data-ecbyts-panel="legal-agpl-cookies-lgpd"
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
                >
                  <div class="hash-box" data-ecbyts-legal-section="agpl-13">
                    <strong>{LEGAL_COMPLIANCE_LINKS.agplSourceLabelPtBr}:</strong>{' '}
                    {LEGAL_COMPLIANCE_LINKS.agplNetworkNoticePtBr}{' '}
                    <a
                      href={LEGAL_COMPLIANCE_LINKS.agplSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-action="open-agpl-source-account"
                    >
                      Código-fonte ({LEGAL_COMPLIANCE_LINKS.agplSectionRef})
                    </a>
                    {' · '}
                    <a
                      href={LEGAL_COMPLIANCE_LINKS.termsLicenseMatrixUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Matriz de Licenciamento (/terms#licenciamento)
                    </a>
                  </div>

                  <div class="hash-box" data-ecbyts-legal-section="cookies-policy">
                    <strong>Cookies e Armazenamento Local:</strong>{' '}
                    {LEGAL_COMPLIANCE_LINKS.cookiesPolicySummaryPtBr}{' '}
                    <a
                      href={LEGAL_COMPLIANCE_LINKS.cookiesPolicyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Ler Política de Privacidade e Cookies (/privacy)
                    </a>
                  </div>

                  <div
                    data-ecbyts-legal-section="lgpd-local-actions"
                    style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}
                  >
                    <p class="module-desc" style={{ margin: 0 }}>
                      {LEGAL_COMPLIANCE_LINKS.lgpdLegalBasisPtBr}
                    </p>
                    <div class="inline-actions">
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="lgpd-export-local-json"
                        onClick={handleExportLocalDataLgpd}
                      >
                        Exportar meus dados locais (LGPD Art. 18 - JSON)
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm"
                        data-ecbyts-action="lgpd-local-cleanup-step1"
                        onClick={() => {
                          setLocalLgpdStep2Open((prev) => !prev);
                          setLocalLgpdConfirmChecked(false);
                        }}
                      >
                        {localLgpdStep2Open
                          ? 'Cancelar limpeza local'
                          : 'Solicitar limpeza de dados locais (LGPD)'}
                      </button>
                    </div>

                    {localLgpdStep2Open && (
                      <div
                        class="alert-banner alert-banner-warn"
                        data-ecbyts-panel="lgpd-local-cleanup-step2"
                        style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
                      >
                        <strong>Etapa 2 de 2 (Confirmação explícita):</strong>
                        <span>
                          Esta ação remove chaves locais de rascunhos e preferências do aplicativo neste navegador, preservando sua sessão autenticada ativa.
                        </span>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            data-ecbyts-input="lgpd-local-cleanup-confirm"
                            checked={localLgpdConfirmChecked}
                            onChange={(ev) => setLocalLgpdConfirmChecked(ev.currentTarget.checked)}
                          />
                          <span>Confirmo a limpeza dos dados locais da aplicação neste dispositivo.</span>
                        </label>
                        <div>
                          <button
                            type="button"
                            class="btn btn-sm"
                            disabled={!localLgpdConfirmChecked}
                            data-ecbyts-action="lgpd-local-cleanup-execute"
                            onClick={handleExecuteLocalLgpdCleanup}
                          >
                            Confirmar limpeza local (LGPD)
                          </button>
                        </div>
                      </div>
                    )}

                    {localLgpdStatus.length > 0 && (
                      <div
                        role="status"
                        aria-live="polite"
                        class="hash-box"
                        data-ecbyts-status="lgpd-local-result"
                      >
                        {localLgpdStatus}
                      </div>
                    )}
                  </div>
                </div>
              </CollapsibleSection>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
