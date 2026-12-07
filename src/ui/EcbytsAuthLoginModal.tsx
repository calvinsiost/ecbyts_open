// AGPL-3.0-only — Official Ecbyts Authentication & Session Security Modal (AT-148).
// Lazy-loaded on demand so initial studio boot stays lean while offering full OWASP login,
// live password strength, OAuth PKCE, Passkey, Magic Link, recovery, and active device controls.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
  GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR,
  MIN_PASSWORD_LENGTH,
  validatePasswordStrength,
  type PasswordStrengthLevel,
  type PasswordStrengthViolationCode,
} from '../domain/ecbytsAuthLoginAndHardeningEngine.ts';
import {
  STRICT_CLIENT_EMAIL_REGEX,
  isValidClientEmailFormat,
  readCsrfCookieToken,
} from './localPersistenceClient.ts';
import { ConfidentialOpenSourceBadge } from './FaqTermLink.tsx';
import {
  CONSENT_MODE_V2_STORAGE_KEY,
  syncAdvertisingConsentWithServer,
  trackGoogleAdsConversion,
} from '../domain/googleAdsConsentAndSeoEngine.ts';
import {
  emitClientZeroPiiFrictionEvent,
  readClientZeroPiiMetaContext,
} from './clientZeroPiiBeacon.ts';

export { STRICT_CLIENT_EMAIL_REGEX, isValidClientEmailFormat };

export type AuthModalTabId = 'login' | 'register' | 'recover' | 'sessions';
export type OAuthPkceProviderId = 'google' | 'github' | 'microsoft';

export interface AuthModalActiveSessionItem {
  readonly sessionId: string;
  readonly deviceLabel: string;
  readonly ipHint: string;
  readonly lastSeenIso: string;
  readonly isCurrent?: boolean;
  readonly mfaVerified?: boolean;
}

export interface AuthActionResult {
  readonly ok: boolean;
  readonly autoSignedIn?: boolean;
  readonly mfaRequired?: boolean;
  readonly httpStatus?: number;
  readonly errorCode?: string;
  readonly message?: string;
}

export interface EcbytsAuthLoginModalProps {
  readonly open: boolean;
  readonly initialTab?: AuthModalTabId;
  readonly expressCheckoutSku?: 'pro_monthly' | 'pro_annual' | 'iso14021_seal' | null;
  readonly expressCheckoutPaymentMode?: 'pix_one_time' | 'subscription' | null;
  readonly currentUserEmail?: string | null;
  readonly activeSessions?: readonly AuthModalActiveSessionItem[];
  readonly cloudAuthProvidersEnabled?: boolean;
  readonly onClose: () => void;
  readonly onContinueLocalFree?: () => void;
  readonly onQuickLocalDemoLogin?: () => Promise<AuthActionResult> | AuthActionResult;
  readonly onSignOut?: () => Promise<void> | void;
  readonly onPasswordLogin?: (payload: {
    readonly email: string;
    readonly password: string;
    readonly totpCode?: string;
  }) => Promise<AuthActionResult> | AuthActionResult;
  readonly onRegisterAccount?: (payload: {
    readonly displayName: string;
    readonly email: string;
    readonly password: string;
    readonly acceptedTermsAndHumanJudgment: boolean;
    readonly checkoutExpress?: boolean;
    readonly anonJourneyId?: string;
    readonly viewportBucket?: string;
    readonly buildHash?: string;
  }) => Promise<AuthActionResult> | AuthActionResult;
  readonly onOAuthPkceStart?: (provider: OAuthPkceProviderId) => void;
  readonly onPasskeyLogin?: () => Promise<AuthActionResult | void> | AuthActionResult | void;
  readonly onMagicLinkRequest?: (email: string) => Promise<void> | void;
  readonly onPasswordRecoveryRequest?: (email: string) => Promise<void> | void;
  readonly onRevokeSession?: (sessionId: string) => Promise<void> | void;
  readonly onRevokeAllSessions?: () => Promise<void> | void;
  readonly onAuthenticatedFromCallback?: (payload: {
    readonly token: string;
    readonly email: string;
    readonly providerLabel: string;
    readonly csrfToken?: string;
    readonly session?: { readonly sessionId?: string; readonly email?: string };
    readonly legacyModelsImportedCount?: number;
    readonly legacyModelsFoundCount?: number;
  }) => void;
}

const LOCAL_CLOUD_AUTH_NOTICE_PT_BR =
  'O uso local no seu navegador é gratuito. Neste ambiente local, use "Testar conta local em 1 clique", crie uma conta na aba "Criar Conta" ou clique em "Continuar grátis local" para usar sem login.';

const PRODUCTION_PENDING_OAUTH_NOTICE_PT_BR =
  'O uso local no seu navegador é gratuito. Entre com seu e-mail e senha para salvar projetos na nuvem, convidar responsáveis (RT/RL/Auditor) e emitir selos públicos verificáveis.';

const AUTH_MODAL_TABS: readonly {
  readonly id: AuthModalTabId;
  readonly label: string;
}[] = [
  { id: 'login', label: 'Entrar' },
  { id: 'register', label: 'Criar Conta' },
  { id: 'recover', label: 'Recuperar Senha' },
  { id: 'sessions', label: 'Sessões & Aparelhos' },
];

const OAUTH_PKCE_PROVIDERS: readonly {
  readonly id: OAuthPkceProviderId;
  readonly label: string;
}[] = [
  { id: 'google', label: 'Continuar com Google' },
  { id: 'github', label: 'Continuar com GitHub' },
  { id: 'microsoft', label: 'Continuar com Microsoft' },
];

function buildDefaultDemoSessions(): readonly AuthModalActiveSessionItem[] {
  const nowIso = new Date().toISOString();
  return [
    {
      sessionId: 'sess-current-local',
      deviceLabel: 'Este navegador (Estúdio Web Ecbyts)',
      ipHint: 'Sessão local atual',
      lastSeenIso: nowIso,
      isCurrent: true,
      mfaVerified: false,
    },
  ];
}

function getStrengthColorVar(level: PasswordStrengthLevel): string {
  switch (level) {
    case 'excellent':
      return 'var(--status-compliant-border)';
    case 'strong':
      return 'var(--accent-primary)';
    case 'fair':
      return 'var(--status-alert-border)';
    case 'weak':
      return 'var(--status-exceeded-border)';
  }
}

function getStrengthLabelPtBr(level: PasswordStrengthLevel): string {
  switch (level) {
    case 'excellent':
      return 'Excelente';
    case 'strong':
      return 'Forte';
    case 'fair':
      return 'Adequada';
    case 'weak':
      return 'Fraca';
  }
}

function formatIsoShortPtBr(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) {
    return iso;
  }
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(parsed));
  } catch {
    return iso;
  }
}

export interface AuthRuntimeProvidersSnapshot {
  readonly cloudAuthProvidersEnabled: boolean;
  readonly magicLinkEnabled: boolean;
  readonly passkeyEnabled: boolean;
  readonly legacyAccountBridgeEnabled: boolean;
  readonly oauthProviders: readonly OAuthPkceProviderId[];
}

export type AuthFormErrorReasonToken =
  | 'auth:invalid_email'
  | 'auth:password_too_short'
  | 'auth:password_too_long'
  | 'auth:common_password'
  | 'auth:email_prefix_password'
  | 'auth:password_repeated_chars'
  | 'auth:password_invalid'
  | 'auth:terms_unchecked'
  | 'auth:http_400'
  | 'auth:http_409';

export function mapPasswordViolationsToZeroPiiReasonToken(
  violations: readonly PasswordStrengthViolationCode[],
): AuthFormErrorReasonToken {
  if (violations.includes('TOO_SHORT')) return 'auth:password_too_short';
  if (violations.includes('COMMON_BREACHED_PASSWORD')) return 'auth:common_password';
  if (violations.includes('CONTAINS_EMAIL_PREFIX')) return 'auth:email_prefix_password';
  if (violations.includes('TOO_LONG')) return 'auth:password_too_long';
  if (violations.includes('REPEATED_CHAR_RUN')) return 'auth:password_repeated_chars';
  return 'auth:password_invalid';
}

let cachedRuntimeProvidersSnapshot: AuthRuntimeProvidersSnapshot | null = null;
let runtimeProvidersPrefetchInFlight: Promise<AuthRuntimeProvidersSnapshot | null> | null = null;

export async function prefetchAuthProvidersSnapshot(): Promise<AuthRuntimeProvidersSnapshot | null> {
  if (cachedRuntimeProvidersSnapshot !== null) {
    return cachedRuntimeProvidersSnapshot;
  }
  if (typeof fetch !== 'function') {
    return null;
  }
  if (runtimeProvidersPrefetchInFlight === null) {
    runtimeProvidersPrefetchInFlight = fetch('/api/auth/providers', {
      method: 'GET',
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const body = (await res.json()) as Partial<AuthRuntimeProvidersSnapshot>;
        if (
          typeof body.cloudAuthProvidersEnabled !== 'boolean' &&
          !Array.isArray(body.oauthProviders) &&
          typeof body.magicLinkEnabled !== 'boolean'
        ) {
          return null;
        }
        const snap: AuthRuntimeProvidersSnapshot = {
          cloudAuthProvidersEnabled:
            typeof body.cloudAuthProvidersEnabled === 'boolean'
              ? body.cloudAuthProvidersEnabled
              : false,
          magicLinkEnabled:
            typeof body.magicLinkEnabled === 'boolean'
              ? body.magicLinkEnabled
              : Boolean(body.cloudAuthProvidersEnabled),
          passkeyEnabled: typeof body.passkeyEnabled === 'boolean' ? body.passkeyEnabled : false,
          legacyAccountBridgeEnabled:
            typeof body.legacyAccountBridgeEnabled === 'boolean'
              ? body.legacyAccountBridgeEnabled
              : false,
          oauthProviders: Array.isArray(body.oauthProviders)
            ? body.oauthProviders.filter(
                (p): p is OAuthPkceProviderId =>
                  p === 'google' || p === 'github' || p === 'microsoft',
              )
            : [],
        };
        cachedRuntimeProvidersSnapshot = snap;
        return snap;
      })
      .catch(() => null)
      .finally(() => {
        runtimeProvidersPrefetchInFlight = null;
      });
  }
  return runtimeProvidersPrefetchInFlight;
}

export async function exchangeUrlAuthCallbackIfPresent(): Promise<{
  readonly ok: boolean;
  readonly isNewAccount?: boolean;
  readonly token?: string;
  readonly csrfToken?: string;
  readonly providerLabel?: string;
  readonly legacyModelsImportedCount?: number;
  readonly legacyModelsFoundCount?: number;
  readonly session?: {
    readonly sessionId?: string;
    readonly email?: string;
  };
} | null> {
  const hash = globalThis.location?.hash ?? '';
  const search = globalThis.location?.search ?? '';

  if (search.includes('magicToken=')) {
    const params = new URLSearchParams(search.replace(/^\?/, ''));
    const magicToken = (params.get('magicToken') ?? '').trim();
    params.delete('magicToken');
    const cleanSearch = params.toString();
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${hash}`,
    );
    if (magicToken.length >= 24) {
      const res = await fetch('/api/auth/magic-link/verify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          magicToken,
          termsVersionAccepted: 'legal-v2026.11-terms+lgpd',
        }),
      });
      const data = (await res.json()) as {
        readonly ok?: boolean;
        readonly isNewAccount?: boolean;
        readonly token?: string;
        readonly csrfToken?: string;
        readonly session?: { readonly sessionId?: string; readonly email?: string };
      };
      if (data.ok && data.token && data.session?.email) {
        if (data.isNewAccount === true) {
          emitClientZeroPiiFrictionEvent('signup_complete', { target: 'auth:magic_link' });
          trackGoogleAdsConversion('sign_up', { valueBrl: 1.0 });
        }
        return {
          ok: true,
          ...(data.isNewAccount === true ? { isNewAccount: true } : {}),
          token: data.token,
          ...(typeof data.csrfToken === 'string' && data.csrfToken.length > 0
            ? { csrfToken: data.csrfToken }
            : {}),
          providerLabel: 'Link Mágico',
          session: data.session,
        };
      }
    }
    return { ok: false };
  }

  if (hash.includes('access_token=')) {
    const accessToken = new URLSearchParams(hash.replace(/^#/, '')).get('access_token') ?? '';
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${search}`,
    );
    if (accessToken.length >= 20) {
      const res = await fetch('/api/auth/supabase-exchange', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken,
          termsVersionAccepted: 'legal-v2026.11-terms+lgpd',
        }),
      });
      const data = (await res.json()) as {
        readonly ok?: boolean;
        readonly isNewAccount?: boolean;
        readonly token?: string;
        readonly csrfToken?: string;
        readonly legacyModelsImportedCount?: number;
        readonly legacyModelsFoundCount?: number;
        readonly session?: { readonly sessionId?: string; readonly email?: string };
      };
      if (data.ok && data.token && data.session?.email) {
        if (data.isNewAccount === true) {
          emitClientZeroPiiFrictionEvent('signup_complete', { target: 'auth:oauth_callback' });
          trackGoogleAdsConversion('sign_up', { valueBrl: 1.0 });
        }
        return {
          ok: true,
          ...(data.isNewAccount === true ? { isNewAccount: true } : {}),
          token: data.token,
          ...(typeof data.csrfToken === 'string' && data.csrfToken.length > 0
            ? { csrfToken: data.csrfToken }
            : {}),
          providerLabel: 'Conta Unificada',
          ...(typeof data.legacyModelsImportedCount === 'number'
            ? { legacyModelsImportedCount: data.legacyModelsImportedCount }
            : {}),
          ...(typeof data.legacyModelsFoundCount === 'number'
            ? { legacyModelsFoundCount: data.legacyModelsFoundCount }
            : {}),
          session: data.session,
        };
      }
    }
    return { ok: false };
  }

  return null;
}

export function EcbytsAuthLoginModal(props: EcbytsAuthLoginModalProps) {
  const {
    open,
    initialTab = 'login',
    expressCheckoutSku = null,
    expressCheckoutPaymentMode = null,
    currentUserEmail = null,
    activeSessions,
    cloudAuthProvidersEnabled,
    onClose,
    onContinueLocalFree,
    onQuickLocalDemoLogin,
    onSignOut,
    onPasswordLogin,
    onRegisterAccount,
    onOAuthPkceStart,
    onPasskeyLogin,
    onMagicLinkRequest,
    onPasswordRecoveryRequest,
    onRevokeSession,
    onRevokeAllSessions,
    onAuthenticatedFromCallback,
  } = props;
  const isExpressCheckout = Boolean(expressCheckoutSku);

  const [pendingMagicToken, setPendingMagicToken] = useState<string | null>(() => {
    const search = globalThis.location?.search ?? '';
    if (!search.includes('magicToken=')) return null;
    const params = new URLSearchParams(search.replace(/^\?/, ''));
    const tok = (params.get('magicToken') ?? '').trim();
    if (tok.length < 24) return null;
    params.delete('magicToken');
    const cleanSearch = params.toString();
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${globalThis.location.hash ?? ''}`,
    );
    return tok;
  });

  const [pendingOauthMfaToken, setPendingOauthMfaToken] = useState<string | null>(() => {
    const search = globalThis.location?.search ?? '';
    if (!search.includes('mfaPendingToken=')) return null;
    const params = new URLSearchParams(search.replace(/^\?/, ''));
    const tok = (params.get('mfaPendingToken') ?? '').trim();
    if (tok.length < 24) return null;
    params.delete('mfaPendingToken');
    params.delete('mfaRequired');
    const cleanSearch = params.toString();
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${globalThis.location.hash ?? ''}`,
    );
    return tok;
  });

  const [pendingResetToken, setPendingResetToken] = useState<string | null>(() => {
    const search = globalThis.location?.search ?? '';
    if (!search.includes('resetToken=')) return null;
    const params = new URLSearchParams(search.replace(/^\?/, ''));
    const tok = (params.get('resetToken') ?? '').trim();
    if (tok.length < 16) return null;
    params.delete('resetToken');
    params.delete('resetReceipt');
    const cleanSearch = params.toString();
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${globalThis.location.hash ?? ''}`,
    );
    return tok;
  });
  const [magicMfaRequired, setMagicMfaRequired] = useState<boolean>(
    () => pendingOauthMfaToken !== null,
  );
  const [magicTotpCode, setMagicTotpCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [runtimeProviders, setRuntimeProviders] = useState<AuthRuntimeProvidersSnapshot>(() => {
    if (cloudAuthProvidersEnabled === undefined && cachedRuntimeProvidersSnapshot !== null) {
      return cachedRuntimeProvidersSnapshot;
    }
    if (cloudAuthProvidersEnabled === undefined) {
      // Optimistic Google-first state eliminates layout shift while /api/auth/providers resolves.
      return {
        cloudAuthProvidersEnabled: true,
        magicLinkEnabled: true,
        passkeyEnabled: Boolean(onPasskeyLogin),
        legacyAccountBridgeEnabled: false,
        oauthProviders: onOAuthPkceStart !== undefined ? ['google', 'github', 'microsoft'] : ['google'],
      };
    }
    return {
      cloudAuthProvidersEnabled,
      magicLinkEnabled: cloudAuthProvidersEnabled || Boolean(onMagicLinkRequest),
      passkeyEnabled: cloudAuthProvidersEnabled || Boolean(onPasskeyLogin),
      legacyAccountBridgeEnabled: false,
      oauthProviders:
        cloudAuthProvidersEnabled === true || onOAuthPkceStart !== undefined
          ? ['google', 'github', 'microsoft']
          : [],
    };
  });
  const effectiveMagicLinkEnabled =
    cloudAuthProvidersEnabled === true ||
    onMagicLinkRequest !== undefined ||
    runtimeProviders.magicLinkEnabled;
  const effectivePasskeyEnabled =
    onPasskeyLogin !== undefined &&
    (cloudAuthProvidersEnabled === true || runtimeProviders.passkeyEnabled);
  const visibleOAuthProviders = useMemo(() => {
    if (cloudAuthProvidersEnabled === true || onOAuthPkceStart !== undefined) {
      return OAUTH_PKCE_PROVIDERS;
    }
    const allowedSet = new Set<OAuthPkceProviderId>(runtimeProviders.oauthProviders);
    return OAUTH_PKCE_PROVIDERS.filter((p) => allowedSet.has(p.id));
  }, [cloudAuthProvidersEnabled, onOAuthPkceStart, runtimeProviders.oauthProviders]);
  const googleOAuthProvider = useMemo(
    () => visibleOAuthProviders.find((p) => p.id === 'google') ?? null,
    [visibleOAuthProviders],
  );
  const secondaryOAuthProviders = useMemo(
    () => visibleOAuthProviders.filter((p) => p.id !== 'google'),
    [visibleOAuthProviders],
  );
  const unavailableCloudNoticePtBr =
    onQuickLocalDemoLogin !== undefined
      ? LOCAL_CLOUD_AUTH_NOTICE_PT_BR
      : PRODUCTION_PENDING_OAUTH_NOTICE_PT_BR;

  const [activeTab, setActiveTab] = useState<AuthModalTabId>(initialTab);
  const signupStartReportedRef = useRef(false);

  function reportSignupStartOnce(target: string): void {
    if (signupStartReportedRef.current) {
      return;
    }
    signupStartReportedRef.current = true;
    emitClientZeroPiiFrictionEvent('signup_start', { target });
  }

  useEffect(() => {
    if (open && activeTab === 'register') {
      reportSignupStartOnce('auth-tab:register');
    }
  }, [open, activeTab]);
  const [loginEmail, setLoginEmail] = useState(currentUserEmail ?? '');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginTotpCode, setLoginTotpCode] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [totpDisclosureOpen, setTotpDisclosureOpen] = useState(false);
  const [mobileSecondaryProvidersOpen, setMobileSecondaryProvidersOpen] = useState(false);
  const loginTotpInputRef = useRef<HTMLInputElement | null>(null);

  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [manualPasswordDisclosureOpen, setManualPasswordDisclosureOpen] = useState(false);
  const [acceptedTermsAndHumanJudgment, setAcceptedTermsAndHumanJudgment] = useState(false);

  const [recoverEmail, setRecoverEmail] = useState(currentUserEmail ?? '');
  const [localSessions, setLocalSessions] = useState<readonly AuthModalActiveSessionItem[]>(
    () => activeSessions ?? buildDefaultDemoSessions(),
  );

  const [busy, setBusy] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    readonly tone: 'compliant' | 'alert' | 'exceeded';
    readonly text: string;
  } | null>(null);

  const firstInputRef = useRef<HTMLInputElement | null>(null);

  const passkeyAvailable = useMemo(
    () => typeof (globalThis as { PublicKeyCredential?: unknown }).PublicKeyCredential === 'function',
    [],
  );

  const passwordStrength = useMemo(
    () => validatePasswordStrength(registerPassword, registerEmail),
    [registerPassword, registerEmail],
  );

  const resetPasswordStrength = useMemo(
    () => validatePasswordStrength(newResetPassword, recoverEmail),
    [newResetPassword, recoverEmail],
  );

  const [isCompactOrTouchViewport, setIsCompactOrTouchViewport] = useState<boolean>(() => {
    const g = globalThis as {
      readonly innerWidth?: number;
      readonly matchMedia?: (query: string) => { readonly matches: boolean };
    };
    const narrow = typeof g.innerWidth === 'number' && g.innerWidth <= 768;
    const coarse = Boolean(g.matchMedia?.('(pointer: coarse)')?.matches);
    return narrow || coarse;
  });

  useEffect(() => {
    if (typeof globalThis.addEventListener !== 'function') return undefined;
    const syncCompact = (): void => {
      const g = globalThis as {
        readonly innerWidth?: number;
        readonly matchMedia?: (query: string) => { readonly matches: boolean };
      };
      const narrow = typeof g.innerWidth === 'number' && g.innerWidth <= 768;
      const coarse = Boolean(g.matchMedia?.('(pointer: coarse)')?.matches);
      setIsCompactOrTouchViewport(narrow || coarse);
    };
    syncCompact();
    globalThis.addEventListener('resize', syncCompact);
    return () => globalThis.removeEventListener('resize', syncCompact);
  }, [open]);

  const displayedSessions = activeSessions ?? localSessions;

  useEffect(() => {
    setBusy(false);
  }, [open, currentUserEmail]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const search = globalThis.location?.search ?? '';
    let detectedReset = pendingResetToken !== null;
    let detectedMagicOrMfa = pendingMagicToken !== null || pendingOauthMfaToken !== null;
    if (
      search.includes('resetToken=') ||
      search.includes('magicToken=') ||
      search.includes('mfaPendingToken=')
    ) {
      const params = new URLSearchParams(search.replace(/^\?/, ''));
      const urlReset = (params.get('resetToken') ?? '').trim();
      const urlMagic = (params.get('magicToken') ?? '').trim();
      const urlMfa = (params.get('mfaPendingToken') ?? '').trim();
      let mutated = false;
      if (urlReset.length >= 16) {
        setPendingResetToken(urlReset);
        detectedReset = true;
        params.delete('resetToken');
        params.delete('resetReceipt');
        mutated = true;
      }
      if (urlMagic.length >= 24) {
        setPendingMagicToken(urlMagic);
        detectedMagicOrMfa = true;
        params.delete('magicToken');
        mutated = true;
      }
      if (urlMfa.length >= 24) {
        setPendingOauthMfaToken(urlMfa);
        setMagicMfaRequired(true);
        detectedMagicOrMfa = true;
        params.delete('mfaPendingToken');
        params.delete('mfaRequired');
        mutated = true;
      }
      if (mutated) {
        const cleanSearch = params.toString();
        globalThis.history?.replaceState?.(
          null,
          '',
          `${globalThis.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${globalThis.location.hash ?? ''}`,
        );
      }
    }
    let requestedTabOverride: AuthModalTabId | null = null;
    try {
      const rawReqTab = globalThis.sessionStorage?.getItem('ecbyts.auth.requested_tab.v1')?.trim();
      if (rawReqTab === 'register' || rawReqTab === 'login' || rawReqTab === 'recover') {
        requestedTabOverride = rawReqTab;
        globalThis.sessionStorage?.removeItem('ecbyts.auth.requested_tab.v1');
      }
    } catch {
      // ignore restricted sessionStorage
    }
    setActiveTab(
      detectedReset
        ? 'recover'
        : detectedMagicOrMfa
          ? 'login'
          : currentUserEmail && !isExpressCheckout && initialTab === 'login' && !requestedTabOverride
            ? 'sessions'
            : (requestedTabOverride ?? initialTab),
    );
    setStatusFeedback(null);
    if (activeSessions !== undefined) {
      setLocalSessions(activeSessions);
    }
    if (cloudAuthProvidersEnabled === undefined) {
      void prefetchAuthProvidersSnapshot().then((snap) => {
        if (snap !== null) {
          setRuntimeProviders(snap);
        }
      });
    }
    const timer = globalThis.setTimeout(() => {
      firstInputRef.current?.focus();
    }, 20);
    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [open, initialTab, activeSessions, cloudAuthProvidersEnabled]);

  function dispatchZeroPiiAuthFriction(
    step: 'form_error' | 'auth_abandon',
    target: string,
    httpStatus?: number,
  ): void {
    emitClientZeroPiiFrictionEvent(step, {
      target,
      ...(httpStatus !== undefined ? { httpStatus } : {}),
    });
  }

  function handleDismissModalWithoutAuth(
    dismissSource: 'close' | 'escape' | 'backdrop' = 'close',
  ): void {
    if (!currentUserEmail) {
      dispatchZeroPiiAuthFriction('auth_abandon', `auth-tab:${activeTab}:${dismissSource}`);
    }
    onClose();
  }

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        handleDismissModalWithoutAuth('escape');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose, activeTab, currentUserEmail]);

  const expressCloseTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (expressCloseTimerRef.current !== null) {
        globalThis.clearTimeout?.(expressCloseTimerRef.current);
        expressCloseTimerRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    try {
      const search = globalThis.location?.search ?? '';
      if (!search.includes('auth_error=')) return;
      const params = new URLSearchParams(search);
      const rawErr = (params.get('auth_error') ?? '').trim().toLowerCase();
      if (!rawErr) return;
      params.delete('auth_error');
      const clean = params.toString();
      globalThis.history?.replaceState?.(
        null,
        '',
        `${globalThis.location.pathname}${clean ? `?${clean}` : ''}${globalThis.location.hash ?? ''}`,
      );
      setStatusFeedback({
        tone: 'alert',
        text:
          rawErr === 'oauth_cancelled'
            ? 'Login com Google cancelado. Você pode tentar novamente ou entrar com e-mail e senha.'
            : 'Não foi possível concluir o login com Google agora. Tente novamente ou use e-mail e senha.',
      });
    } catch {
      // ignore non-browser env
    }
  }, [open]);

  if (!open) {
    return null;
  }

  function handleTabChange(nextTab: AuthModalTabId): void {
    setActiveTab(nextTab);
    setStatusFeedback(null);
  }

  function closeAfterSuccessfulAuth(): void {
    if (isExpressCheckout && typeof globalThis.setTimeout === 'function') {
      if (expressCloseTimerRef.current !== null) {
        globalThis.clearTimeout(expressCloseTimerRef.current);
      }
      expressCloseTimerRef.current = globalThis.setTimeout(() => {
        expressCloseTimerRef.current = null;
        onClose();
      }, 360);
      return;
    }
    onClose();
  }

  function handleContinueLocalEscape(): void {
    if (!currentUserEmail) {
      dispatchZeroPiiAuthFriction('auth_abandon', 'continue-local-free');
    }
    if (onContinueLocalFree !== undefined) {
      onContinueLocalFree();
    }
    onClose();
  }

  async function handleLoginSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    const cleanEmail = loginEmail.trim().toLowerCase();
    const cleanTotp = loginTotpCode.replace(/\D/g, '').slice(0, 6);

    if (cleanEmail.length === 0 || loginPassword.length === 0) {
      dispatchZeroPiiAuthFriction('form_error', 'login-missing-fields');
      setStatusFeedback({
        tone: 'alert',
        text:
          onQuickLocalDemoLogin !== undefined
            ? 'Preencha seu e-mail e sua senha nos campos abaixo para entrar, ou use o acesso rápido local abaixo.'
            : 'Preencha seu e-mail e sua senha nos campos abaixo para entrar.',
      });
      return;
    }
    if (!isValidClientEmailFormat(cleanEmail)) {
      dispatchZeroPiiAuthFriction('form_error', 'login-email');
      setStatusFeedback({
        tone: 'alert',
        text: 'Informe um endereço de e-mail completo e válido (ex.: nome@empresa.com.br).',
      });
      return;
    }
    if (cleanTotp.length > 0 && cleanTotp.length !== 6) {
      dispatchZeroPiiAuthFriction('form_error', 'login-totp');
      setStatusFeedback({
        tone: 'alert',
        text: 'O código 2FA opcional deve conter exatamente 6 dígitos numéricos.',
      });
      return;
    }

    setBusy(true);
    try {
      if (onPasswordLogin !== undefined) {
        const payload =
          cleanTotp.length === 6
            ? { email: cleanEmail, password: loginPassword, totpCode: cleanTotp }
            : { email: cleanEmail, password: loginPassword };
        const result = await onPasswordLogin(payload);
        if (result.ok) {
          setLoginPassword('');
          setLoginTotpCode('');
          setStatusFeedback({
            tone: 'compliant',
            text: isExpressCheckout
              ? 'Conta conectada! Abrindo pagamento seguro...'
              : (result.message ?? 'Sessão autenticada com sucesso.'),
          });
          closeAfterSuccessfulAuth();
        } else if (result.mfaRequired === true) {
          setTotpDisclosureOpen(true);
          setStatusFeedback({
            tone: 'alert',
            text:
              result.message ??
              'Sua conta possui verificação em 2 etapas (2FA) ativa. Digite o código de 6 dígitos abaixo.',
          });
          globalThis.setTimeout(() => loginTotpInputRef.current?.focus(), 20);
        } else {
          setStatusFeedback({
            tone: 'exceeded',
            text: result.message ?? GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
          });
        }
      } else {
        setStatusFeedback({
          tone: 'alert',
          text: 'Autenticação remota pronta para conexão com o servidor Ecbyts. Você pode continuar grátis localmente sem login.',
        });
      }
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickLocalDemoClick(): Promise<void> {
    if (onQuickLocalDemoLogin === undefined) {
      return;
    }
    setBusy(true);
    try {
      const result = await onQuickLocalDemoLogin();
      if (result.ok) {
        setStatusFeedback({
          tone: 'compliant',
          text: result.message ?? 'Conta local conectada com sucesso.',
        });
        onClose();
      } else {
        setStatusFeedback({
          tone: 'exceeded',
          text: result.message ?? GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
        });
      }
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível conectar a conta local de teste neste momento.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOutClick(): Promise<void> {
    setBusy(true);
    try {
      if (onSignOut !== undefined) {
        await onSignOut();
      } else if (onRevokeAllSessions !== undefined) {
        await onRevokeAllSessions();
      }
      setLocalSessions([]);
      onClose();
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível encerrar a sessão agora.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleMagicLinkClick(
    overrideEmail?: string,
    sourceTab?: 'login' | 'register',
  ): Promise<void> {
    const effectiveTab = sourceTab ?? (activeTab === 'register' ? 'register' : 'login');
    if (!effectiveMagicLinkEnabled) {
      setStatusFeedback({
        tone: 'alert',
        text: unavailableCloudNoticePtBr,
      });
      return;
    }
    const cleanEmail = (overrideEmail ?? (effectiveTab === 'register' ? registerEmail : loginEmail))
      .trim()
      .toLowerCase();
    if (!isValidClientEmailFormat(cleanEmail)) {
      dispatchZeroPiiAuthFriction('form_error', 'magic-link-email');
      setStatusFeedback({
        tone: 'alert',
        text: 'Informe um endereço de e-mail completo e válido (ex.: nome@empresa.com.br) para receber o Link Mágico.',
      });
      return;
    }
    emitClientZeroPiiFrictionEvent('magic_link_requested', {
      target: `auth-tab:${effectiveTab}`,
    });
    setBusy(true);
    try {
      let magicResponseMessage =
        'Solicitação processada: se o endereço for válido, você receberá o Link Mágico em instantes.';
      if (onMagicLinkRequest !== undefined) {
        await onMagicLinkRequest(cleanEmail);
      } else {
        const res = await fetch('/api/auth/magic-link', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            returnTo: buildOAuthReturnPath(),
            termsVersionAccepted: 'legal-v2026.11-terms+lgpd',
          }),
        });
        const respJson = (await res.json().catch(() => ({}))) as { readonly messagePtBr?: string };
        if (!res.ok) {
          setStatusFeedback({
            tone: 'alert',
            text:
              respJson.messagePtBr ??
              'Não foi possível enviar o Link Mágico agora. Tente entrar com e-mail e senha.',
          });
          return;
        }
        if (typeof respJson.messagePtBr === 'string' && respJson.messagePtBr.trim().length > 0) {
          magicResponseMessage = respJson.messagePtBr.trim();
        }
      }
      setStatusFeedback({
        tone: 'compliant',
        text: magicResponseMessage,
      });
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível solicitar o Link Mágico agora. Tente novamente em instantes.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handlePasskeyClick(): Promise<void> {
    if (!effectivePasskeyEnabled) {
      setStatusFeedback({
        tone: 'alert',
        text: unavailableCloudNoticePtBr,
      });
      return;
    }
    if (!passkeyAvailable) {
      setStatusFeedback({
        tone: 'alert',
        text: 'Acesso por biometria ou chave do dispositivo indisponível neste navegador.',
      });
      return;
    }
    setBusy(true);
    try {
      if (onPasskeyLogin !== undefined) {
        const result = await onPasskeyLogin();
        if (result !== undefined && !result.ok) {
          setStatusFeedback({
            tone: 'exceeded',
            text: result.message ?? GENERIC_AUTH_FAILURE_MESSAGE_PT_BR,
          });
          return;
        }
      }
      setStatusFeedback({
        tone: 'compliant',
        text: 'Verificação por biometria ou chave do dispositivo iniciada.',
      });
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Verificação por biometria ou chave cancelada ou indisponível no dispositivo.',
      });
    } finally {
      setBusy(false);
    }
  }

  function buildOAuthReturnPath(): string {
    try {
      const rawPath = globalThis.location?.pathname || '/app';
      const safePath = rawPath.startsWith('/') ? rawPath : '/app';
      const current = new URLSearchParams(globalThis.location?.search ?? '');
      const preserved = new URLSearchParams();
      const keepKeys = [
        'plan',
        'billing',
        'item',
        'pay',
        'method',
        'gclid',
        'oppref',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'vertical',
        'case',
        'model',
        'lang',
      ];
      for (const k of keepKeys) {
        const v = current.get(k);
        if (v !== null && v.trim().length > 0) {
          preserved.set(k, v.trim());
        }
      }
      if (isExpressCheckout && expressCheckoutSku) {
        if (expressCheckoutSku === 'iso14021_seal') {
          preserved.set('item', 'iso14021_seal');
        } else {
          preserved.set('plan', 'pro');
          if (expressCheckoutSku === 'pro_annual') {
            preserved.set('billing', 'annual');
          } else if (!preserved.has('billing')) {
            preserved.set('billing', 'monthly');
          }
        }
        if (expressCheckoutPaymentMode === 'pix_one_time') {
          preserved.set('method', 'pix');
        }
        preserved.set('autocheckout', '1');
      }
      const qs = preserved.toString();
      return qs.length > 0 ? `${safePath}?${qs}` : safePath;
    } catch {
      return isExpressCheckout && expressCheckoutSku
        ? expressCheckoutSku === 'iso14021_seal'
          ? '/app?item=iso14021_seal&autocheckout=1'
          : `/app?plan=pro&billing=${expressCheckoutSku === 'pro_annual' ? 'annual' : 'monthly'}&autocheckout=1`
        : '/app';
    }
  }

  function handleOAuthProviderClick(provider: OAuthPkceProviderId): void {
    const providerAllowed =
      cloudAuthProvidersEnabled === true ||
      onOAuthPkceStart !== undefined ||
      runtimeProviders.oauthProviders.includes(provider);
    if (!providerAllowed) {
      setStatusFeedback({
        tone: 'alert',
        text: unavailableCloudNoticePtBr,
      });
      return;
    }
    reportSignupStartOnce(`auth:oauth_${provider}`);
    emitClientZeroPiiFrictionEvent('oauth_click', {
      target: `auth:${activeTab}:oauth_${provider}`,
    });
    try {
      globalThis.sessionStorage?.removeItem('ecbyts_zero_auth_token_v1');
      globalThis.sessionStorage?.removeItem('ecbyts.auth.sessionToken.v1');
    } catch {
      // ignore restricted sessionStorage
    }
    if (onOAuthPkceStart !== undefined) {
      onOAuthPkceStart(provider);
    } else {
      const meta = readClientZeroPiiMetaContext();
      const returnPath = buildOAuthReturnPath();
      const qs = new URLSearchParams({
        provider,
        journey: meta.anonJourneyId,
        vp: meta.viewportBucket,
        returnTo: returnPath,
        termsVersionAccepted: 'legal-v2026.11-terms+lgpd',
      });
      globalThis.location?.assign?.(`/api/auth/oauth/start?${qs.toString()}`);
    }
    setStatusFeedback({
      tone: 'compliant',
      text: `Conectando com ${provider.toUpperCase()} de forma segura…`,
    });
  }

  async function handleRegisterSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    const cleanEmail = registerEmail.trim().toLowerCase();
    if (!isValidClientEmailFormat(cleanEmail)) {
      dispatchZeroPiiAuthFriction('form_error', 'auth:invalid_email');
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Informe um endereço de e-mail completo e válido (ex.: nome@empresa.com.br).',
      });
      return;
    }
    // Single SSOT NIST SP 800-63B password validator shared identically with server/app.ts
    const strength = validatePasswordStrength(registerPassword, cleanEmail);
    if (!strength.valid) {
      dispatchZeroPiiAuthFriction(
        'form_error',
        mapPasswordViolationsToZeroPiiReasonToken(strength.violations),
      );
      setStatusFeedback({
        tone: 'exceeded',
        text:
          strength.messagesPtBr[0] ??
          `A senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }
    if (!acceptedTermsAndHumanJudgment) {
      dispatchZeroPiiAuthFriction('form_error', 'auth:terms_unchecked');
      setStatusFeedback({
        tone: 'alert',
        text: 'Confirme os Termos de Uso, LGPD e responsabilidade técnica humana antes de criar a conta.',
      });
      return;
    }

    setBusy(true);
    try {
      if (onRegisterAccount !== undefined) {
        const meta = readClientZeroPiiMetaContext();
        const result = await onRegisterAccount({
          displayName: '',
          email: cleanEmail,
          password: registerPassword,
          acceptedTermsAndHumanJudgment: true,
          anonJourneyId: meta.anonJourneyId,
          viewportBucket: meta.viewportBucket,
          buildHash: meta.buildHash,
          ...(isExpressCheckout ? { checkoutExpress: true } : {}),
        });
        if (result.ok) {
          emitClientZeroPiiFrictionEvent('signup_complete', {
            target: isExpressCheckout ? 'auth:email_express' : 'auth:email',
          });
          trackGoogleAdsConversion('sign_up', { valueBrl: 1.0 });
          try {
            const localAdsConsent = globalThis.localStorage?.getItem(CONSENT_MODE_V2_STORAGE_KEY);
            if (localAdsConsent === 'granted' || localAdsConsent === 'denied') {
              void syncAdvertisingConsentWithServer(
                localAdsConsent === 'granted' ? 'granted' : 'revoked',
                { csrfToken: readCsrfCookieToken() },
              );
            }
          } catch {
            // ignore restricted storage after successful account creation
          }
          setRegisterPassword('');
          setStatusFeedback({
            tone: 'compliant',
            text: isExpressCheckout
              ? 'Conta conectada! Abrindo pagamento seguro...'
              : (result.message ?? 'Conta criada com sucesso. Seu acesso está protegido por criptografia.'),
          });
          if (result.autoSignedIn === true) {
            closeAfterSuccessfulAuth();
          }
        } else {
          const serverStatus = result.httpStatus;
          const reasonToken =
            serverStatus === 409
              ? 'auth:http_409'
              : serverStatus === 400
                ? 'auth:http_400'
                : typeof serverStatus === 'number' && serverStatus > 0
                  ? `auth:http_${serverStatus}`
                  : 'auth:http_400';
          dispatchZeroPiiAuthFriction(
            'form_error',
            reasonToken,
            typeof serverStatus === 'number' && serverStatus > 0 ? serverStatus : undefined,
          );
          setStatusFeedback({
            tone: 'exceeded',
            text: result.message ?? 'Não foi possível concluir o cadastro agora.',
          });
        }
      } else {
        emitClientZeroPiiFrictionEvent('signup_complete', {
          target: isExpressCheckout ? 'auth:email_express' : 'auth:email',
        });
        setStatusFeedback({
          tone: 'compliant',
          text: 'Dados validados com sucesso. Seu acesso está protegido por criptografia.',
        });
      }
    } catch {
      dispatchZeroPiiAuthFriction('form_error', 'auth:http_400');
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível concluir o cadastro agora. Tente novamente.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRecoverSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    const cleanEmail = recoverEmail.trim().toLowerCase();
    if (!isValidClientEmailFormat(cleanEmail)) {
      setStatusFeedback({
        tone: 'alert',
        text: 'Informe um endereço de e-mail completo e válido (ex.: nome@empresa.com.br) para solicitar a recuperação.',
      });
      return;
    }
    setBusy(true);
    try {
      if (onPasswordRecoveryRequest !== undefined) {
        await onPasswordRecoveryRequest(cleanEmail);
        setStatusFeedback({
          tone: 'compliant',
          text: GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR,
        });
      } else {
        const csrf = readCsrfCookieToken();
        const res = await fetch('/api/auth/password-reset-request', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            ...(csrf ? { 'x-csrf-token': csrf } : {}),
          },
          body: JSON.stringify({ email: cleanEmail }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          readonly ok?: boolean;
          readonly receiptId?: string;
          readonly messagePtBr?: string;
        };
        if (!res.ok) {
          setStatusFeedback({
            tone: res.status === 400 ? 'alert' : 'exceeded',
            text:
              data.messagePtBr ??
              (res.status === 429
                ? 'Muitas solicitações seguidas. Aguarde um minuto antes de tentar novamente.'
                : 'Informe um endereço de e-mail válido para solicitar a recuperação.'),
          });
          return;
        }
        const protocolNote = data.receiptId ? ` (protocolo ${data.receiptId})` : '';
        setStatusFeedback({
          tone: 'compliant',
          text: `${data.messagePtBr ?? GENERIC_PASSWORD_RECOVERY_MESSAGE_PT_BR}${protocolNote}`,
        });
      }
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Sem conexão com o servidor no momento. Tente solicitar a recuperação novamente em instantes.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSingleSessionClick(sessionId: string): Promise<void> {
    setBusy(true);
    try {
      if (onRevokeSession !== undefined) {
        await onRevokeSession(sessionId);
      }
      setLocalSessions((prev) => prev.filter((item) => item.sessionId !== sessionId));
      setStatusFeedback({
        tone: 'compliant',
        text: 'Sessão selecionada encerrada imediatamente.',
      });
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível encerrar a sessão selecionada.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeAllSessionsClick(): Promise<void> {
    setBusy(true);
    try {
      if (onRevokeAllSessions !== undefined) {
        await onRevokeAllSessions();
      }
      setLocalSessions([]);
      setStatusFeedback({
        tone: 'alert',
        text: 'Todas as sessões e tokens de atualização desta conta foram revogados imediatamente.',
      });
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível revogar todas as sessões neste momento.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPasswordConfirmSubmit(ev: Event): Promise<void> {
    ev.preventDefault();
    if (!pendingResetToken) {
      return;
    }
    if (!resetPasswordStrength.valid) {
      setStatusFeedback({
        tone: 'exceeded',
        text:
          resetPasswordStrength.messagesPtBr[0] ??
          `Escolha uma senha forte com pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'A confirmação de senha não coincide com a nova senha informada.',
      });
      return;
    }
    setBusy(true);
    try {
      const csrf = readCsrfCookieToken();
      const res = await fetch('/api/auth/password-reset-confirm', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(csrf ? { 'x-csrf-token': csrf } : {}),
        },
        body: JSON.stringify({
          resetToken: pendingResetToken,
          newPassword: newResetPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        readonly ok?: boolean;
        readonly email?: string;
        readonly messagePtBr?: string;
      };
      if (!res.ok || !data.ok) {
        setStatusFeedback({
          tone: 'exceeded',
          text:
            data.messagePtBr ??
            'O link de recuperação é inválido, já foi utilizado ou expirou. Solicite um novo link.',
        });
        return;
      }
      setPendingResetToken(null);
      setNewResetPassword('');
      setConfirmResetPassword('');
      if (typeof data.email === 'string' && data.email.trim().length > 0) {
        setLoginEmail(data.email.trim());
      }
      setActiveTab('login');
      setStatusFeedback({
        tone: 'compliant',
        text: data.messagePtBr ?? 'Senha redefinida com sucesso. Entre com sua nova senha.',
      });
    } catch {
      setStatusFeedback({
        tone: 'exceeded',
        text: 'Não foi possível concluir a redefinição de senha agora. Tente novamente.',
      });
    } finally {
      setBusy(false);
    }
  }

  // Escape local offline (ecbt-small) preservado com alvos WCAG 44px
  const tapStyle = { minHeight: '44px' } as const;

  const googleButtonStyle = {
    ...tapStyle,
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    background: '#ffffff',
    color: '#1f2937',
    border: '1px solid var(--border-strong)',
    fontWeight: 600,
    fontSize: '0.88rem',
  } as const;

  const renderTopOAuthAndDivider = (mode: 'login' | 'register') => {
    const showPasskeyBtn = mode === 'login' && effectivePasskeyEnabled && passkeyAvailable;
    const hasGoogle = googleOAuthProvider !== null;
    const secondaryCount = secondaryOAuthProviders.length + (showPasskeyBtn ? 1 : 0);
    if (!hasGoogle && secondaryCount === 0) {
      return null;
    }
    const collapseSecondaryOnMobile = isCompactOrTouchViewport && secondaryCount >= 2;

    const renderSecondaryGrid = () => (
      <div
        data-ecbyts-panel={mode === 'register' ? 'register-secondary-oauth' : 'login-secondary-oauth'}
        style={{
          display: 'grid',
          gridTemplateColumns:
            secondaryCount > 1 ? 'repeat(auto-fit, minmax(112px, 1fr))' : '1fr',
          gap: '0.28rem',
        }}
      >
        {secondaryOAuthProviders.map((provider) => (
          <button
            key={`${mode}-${provider.id}`}
            type="button"
            class="btn"
            disabled={busy}
            data-ecbyts-oauth-provider={mode === 'register' ? `register-${provider.id}` : provider.id}
            style={{
              ...tapStyle,
              width: '100%',
              paddingInline: 'var(--space-2)',
              fontSize: 'var(--text-xs)',
            }}
            onClick={() => handleOAuthProviderClick(provider.id)}
          >
            {provider.id === 'github'
              ? 'GitHub'
              : provider.id === 'microsoft'
                ? 'Microsoft'
                : provider.label}
          </button>
        ))}
        {showPasskeyBtn && (
          <button
            type="button"
            class="btn"
            disabled={busy}
            data-ecbyts-action="passkey-login"
            style={{
              ...tapStyle,
              width: '100%',
              paddingInline: 'var(--space-2)',
              fontSize: 'var(--text-xs)',
            }}
            onClick={() => void handlePasskeyClick()}
          >
            Entrar com biometria ou chave do dispositivo
          </button>
        )}
      </div>
    );

    return (
      <div
        data-ecbyts-panel={mode === 'register' ? 'register-oauth-top' : 'login-oauth-top'}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}
      >
        {hasGoogle && (
          <button
            type="button"
            class="btn"
            disabled={busy}
            data-ecbyts-oauth-provider={mode === 'register' ? 'register-google' : 'google'}
            data-ecbyts-primary-oauth="google"
            style={googleButtonStyle}
            onClick={() => handleOAuthProviderClick('google')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.1A12 12 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.28A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.1z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.1c.95-2.85 3.6-4.97 6.72-4.97z"
              />
            </svg>
              <span>
                {mode === 'register'
                  ? 'Continuar com Google — 1 clique, sem senha'
                  : 'Continuar com Google'}
              </span>
          </button>
        )}

        {secondaryCount > 0 &&
          (collapseSecondaryOnMobile ? (
            <>
              <button
                type="button"
                class="btn"
                aria-expanded={mobileSecondaryProvidersOpen}
                data-ecbyts-action="toggle-mobile-secondary-auth"
                style={{
                  minHeight: '36px',
                  width: '100%',
                  fontSize: '0.74rem',
                  color: 'var(--text-secondary)',
                }}
                onClick={() => setMobileSecondaryProvidersOpen((prev) => !prev)}
              >
                {mobileSecondaryProvidersOpen ? '\u25BE' : '\u25B8'} Outras opções (
                {[
                  ...secondaryOAuthProviders.map((p) =>
                    p.id === 'github' ? 'GitHub' : 'Microsoft',
                  ),
                  ...(showPasskeyBtn ? ['Biometria'] : []),
                ].join(', ')}
                )
              </button>
              {mobileSecondaryProvidersOpen && renderSecondaryGrid()}
            </>
          ) : (
            renderSecondaryGrid()
          ))}

        <div
          data-ecbyts-divider="oauth-email"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            marginBlock: '0.06rem',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
          }}
        >
          <span style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
          <span>
            {mode === 'register' && effectiveMagicLinkEnabled
              ? 'ou receba link de acesso sem senha'
              : 'ou com e-mail e senha'}
          </span>
          <span style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
        </div>
      </div>
    );
  };

  const feedbackBannerStyle =
    statusFeedback === null
      ? undefined
      : statusFeedback.tone === 'compliant'
        ? {
            background: 'var(--status-compliant-bg)',
            border: '1px solid var(--status-compliant-border)',
            color: 'var(--status-compliant-text)',
          }
        : statusFeedback.tone === 'alert'
          ? {
              background: 'var(--status-alert-bg)',
              border: '1px solid var(--status-alert-border)',
              color: 'var(--status-alert-text)',
            }
          : {
              background: 'var(--status-exceeded-bg)',
              border: '1px solid var(--status-exceeded-border)',
              color: 'var(--status-exceeded-text)',
            };

  return (
    <div
      class="help-modal-backdrop"
      data-ecbyts-modal="auth-login"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          handleDismissModalWithoutAuth('backdrop');
        }
      }}
    >
      <div
        style={{
          width: 'min(100%, 600px)',
          maxHeight: isCompactOrTouchViewport
            ? 'calc(100dvh - 14px)'
            : 'min(720px, calc(100vh - 20px))',
          minHeight: 0,
          margin: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="ecbyts-auth-modal-title"
          style={{
            width: '100%',
            maxHeight: isCompactOrTouchViewport ? 'calc(100dvh - 16px)' : 'calc(100vh - 24px)',
            minHeight: 0,
            flex: '0 1 auto',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: isCompactOrTouchViewport ? '0.2rem' : '0.25rem',
            padding: isCompactOrTouchViewport ? '0.45rem 0.65rem' : '0.45rem 0.85rem',
            background: 'var(--bg-surface)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-card)',
            overflowY: 'auto',
          }}
        >
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.4rem',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem', minWidth: 0 }}>
            <h2
              id="ecbyts-auth-modal-title"
              style={{
                margin: 0,
                fontFamily: 'var(--font-display)',
                fontSize: 'var(--text-lg)',
                fontWeight: 700,
              }}
            >
              {isExpressCheckout
                ? 'Identificação Rápida para Pagamento'
                : currentUserEmail
                  ? 'Minha Conta & Sessões'
                  : 'Entrar na Ecbyts'}
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: '0.75rem',
                lineHeight: 1.3,
                color: 'var(--text-secondary)',
              }}
            >
              {currentUserEmail
                ? `Conectado como ${currentUserEmail}`
                : isExpressCheckout
                  ? expressCheckoutSku === 'iso14021_seal' ||
                    expressCheckoutPaymentMode === 'pix_one_time' ||
                    ['pix'].includes(
                      (
                        new URLSearchParams(globalThis.location?.search ?? '').get('pay') ??
                        new URLSearchParams(globalThis.location?.search ?? '').get('method') ??
                        ''
                      )
                        .trim()
                        .toLowerCase(),
                    )
                    ? 'Informe seu e-mail para vincular sua compra e abrir o pagamento avulso imediato (Pix ou Cartão · NFS-e em 100%).'
                    : 'Informe seu e-mail para vincular sua conta e abrir o pagamento seguro (Pix avulso com liberação imediata ou Cartão/Boleto recorrente · NFS-e em 100%).'
                  : 'Uso local grátis. Salve até 3 projetos na nuvem, convide equipe e emita selos públicos.'}
            </p>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
            {currentUserEmail && (
              <button
                type="button"
                class="btn"
                disabled={busy}
                data-ecbyts-action="sign-out-auth-modal"
                style={{ ...tapStyle, whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={() => void handleSignOutClick()}
              >
                Sair da conta
              </button>
            )}
            <button
              type="button"
              class="btn"
              data-ecbyts-action="close-auth-modal"
              aria-label="Fechar janela de entrada"
              style={{ ...tapStyle, whiteSpace: 'nowrap', flexShrink: 0 }}
              onClick={() => handleDismissModalWithoutAuth('close')}
            >
              {isCompactOrTouchViewport ? 'Fechar ✕' : 'Esc ✕'}
            </button>
          </div>
        </header>

        <nav
          role="tablist"
          class="ecbt-auth-tablist"
          aria-label="Seções de autenticação Ecbyts"
          style={{
            display: 'grid',
            flexShrink: 0,
            gridTemplateColumns: isCompactOrTouchViewport
              ? 'repeat(3, minmax(0, 1fr))'
              : 'repeat(auto-fit, minmax(118px, 1fr))',
          }}
        >
          {AUTH_MODAL_TABS.filter(
            (tab) => !(isCompactOrTouchViewport && !currentUserEmail && tab.id === 'sessions'),
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`ecbyts-auth-tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`ecbyts-auth-panel-${tab.id}`}
                class={isSelected ? 'ecbt-auth-tab ecbt-auth-tab-active' : 'ecbt-auth-tab'}
                data-ecbyts-auth-tab={tab.id}
                data-active={isSelected ? 'true' : 'false'}
                style={{
                  ...tapStyle,
                  ...(isCompactOrTouchViewport
                    ? { paddingInline: '0.25rem', fontSize: '0.76rem' }
                    : {}),
                }}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {(pendingMagicToken !== null || pendingOauthMfaToken !== null) && (
          <div
            role="region"
            aria-label="Confirmação segura de Link Mágico"
            data-ecbyts-panel="confirm-magic-link"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.3rem',
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--status-compliant-bg)',
              border: '1px solid var(--status-compliant-border)',
              color: 'var(--status-compliant-text)',
            }}
          >
            <strong style={{ fontSize: 'var(--text-sm)' }}>
              {pendingOauthMfaToken !== null
                ? 'Confirmação de 2 etapas (2FA) exigida'
                : 'Link Mágico recebido com segurança'}
            </strong>
            <span style={{ fontSize: 'var(--text-xs)' }}>
              {magicMfaRequired || pendingOauthMfaToken !== null
                ? 'Informe o código de 6 dígitos do seu aplicativo autenticador para concluir o acesso.'
                : 'Confirme abaixo para validar seu acesso de uso único (proteção contra abertura automática por antivírus corporativo).'}
            </span>
            {(magicMfaRequired || pendingOauthMfaToken !== null) && (
              <input
                type="text"
                class="text-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={magicTotpCode}
                data-ecbyts-input="magic-link-totp"
                style={{ ...tapStyle, fontFamily: 'var(--font-mono)', letterSpacing: '0.12em' }}
                onInput={(ev) =>
                  setMagicTotpCode(ev.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                }
              />
            )}
            <button
              type="button"
              class="btn btn-primary"
              disabled={busy}
              data-ecbyts-action="confirm-magic-link-token"
              style={{ ...tapStyle, width: '100%' }}
              onClick={() => {
                const tok = pendingMagicToken;
                const oauthMfaTok = pendingOauthMfaToken;
                if (!tok && !oauthMfaTok) return;
                const cleanTotp = magicTotpCode.replace(/\D/g, '').slice(0, 6);
                if ((magicMfaRequired || oauthMfaTok !== null) && cleanTotp.length !== 6) {
                  setStatusFeedback({
                    tone: 'alert',
                    text: 'Digite os 6 dígitos numéricos do seu aplicativo autenticador.',
                  });
                  return;
                }
                setBusy(true);
                const csrf = readCsrfCookieToken();
                void fetch('/api/auth/magic-link/verify', {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(csrf ? { 'x-csrf-token': csrf } : {}),
                  },
                  body: JSON.stringify({
                    ...(tok ? { magicToken: tok } : {}),
                    ...(oauthMfaTok ? { mfaPendingToken: oauthMfaTok } : {}),
                    ...(cleanTotp.length === 6 ? { totpCode: cleanTotp } : {}),
                    termsVersionAccepted: 'legal-v2026.11-terms+lgpd',
                  }),
                })
                  .then((r) => r.json())
                  .then(
                    (d: {
                      readonly ok?: boolean;
                      readonly isNewAccount?: boolean;
                      readonly mfaRequired?: boolean;
                      readonly messagePtBr?: string;
                      readonly token?: string;
                      readonly csrfToken?: string;
                      readonly session?: { readonly sessionId?: string; readonly email?: string };
                    }) => {
                      if (d.mfaRequired === true) {
                        setMagicMfaRequired(true);
                        setStatusFeedback({
                          tone: 'alert',
                          text:
                            d.messagePtBr ??
                            'Sua conta possui 2FA ativo. Informe o código de 6 dígitos acima para entrar.',
                        });
                        return;
                      }
                      if (d.ok && d.token && d.session?.email) {
                        if (d.isNewAccount === true) {
                          emitClientZeroPiiFrictionEvent('signup_complete', {
                            target: oauthMfaTok ? 'auth:oauth_google' : 'auth:magic_link',
                          });
                          trackGoogleAdsConversion('sign_up', { valueBrl: 1.0 });
                        }
                        setPendingMagicToken(null);
                        setPendingOauthMfaToken(null);
                        setMagicMfaRequired(false);
                        setMagicTotpCode('');
                        onAuthenticatedFromCallback?.({
                          token: d.token,
                          email: d.session.email,
                          providerLabel: oauthMfaTok ? 'Google OAuth (2FA)' : 'Link Mágico',
                          ...(typeof d.csrfToken === 'string' && d.csrfToken.length > 0
                            ? { csrfToken: d.csrfToken }
                            : {}),
                          session: d.session,
                        });
                        closeAfterSuccessfulAuth();
                      } else if (magicMfaRequired || oauthMfaTok !== null) {
                        setStatusFeedback({
                          tone: 'exceeded',
                          text:
                            d.messagePtBr ??
                            'Código de 6 dígitos inválido ou acesso expirado. Confira o código no aplicativo autenticador.',
                        });
                      } else {
                        setPendingMagicToken(null);
                        setPendingOauthMfaToken(null);
                        setStatusFeedback({
                          tone: 'exceeded',
                          text: 'Este Link Mágico expirou ou já foi utilizado. Solicite um novo link abaixo.',
                        });
                      }
                    },
                  )
                  .catch(() => {
                    setStatusFeedback({
                      tone: 'exceeded',
                      text: 'Não foi possível validar o acesso agora. Tente novamente.',
                    });
                  })
                  .finally(() => setBusy(false));
              }}
            >
              {busy
                ? 'Confirmando entrada…'
                : magicMfaRequired || pendingOauthMfaToken !== null
                  ? 'Confirmar Código 2FA e Entrar'
                  : 'Confirmar Entrada Segura por Link Mágico'}
            </button>
          </div>
        )}

        {statusFeedback !== null && (
          <div
            role={statusFeedback.tone === 'exceeded' ? 'alert' : 'status'}
            aria-live="polite"
            data-ecbyts-auth-feedback={statusFeedback.tone}
            style={{
              ...feedbackBannerStyle,
              padding: 'var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              fontSize: 'var(--text-sm)',
              fontWeight: 500,
            }}
          >
            {statusFeedback.text}
          </div>
        )}

        {activeTab === 'login' && (
          <div
            id="ecbyts-auth-panel-login"
            role="tabpanel"
            aria-labelledby="ecbyts-auth-tab-login"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flexShrink: 0 }}
          >
            {renderTopOAuthAndDivider('login')}

            <form
              noValidate
              onSubmit={(ev) => void handleLoginSubmit(ev)}
              style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}
            >
              <label class="control-field">
                <span class="control-label">E-mail</span>
                <input
                  ref={firstInputRef}
                  type="email"
                  class="text-input"
                  autoComplete="username"
                  required
                  placeholder="engenheiro@consultoria.com.br"
                  value={loginEmail}
                  style={tapStyle}
                  onInput={(ev) => setLoginEmail(ev.currentTarget.value)}
                />
              </label>

              {effectiveMagicLinkEnabled && (!isCompactOrTouchViewport || loginEmail.trim().length > 0) && (
                <button
                  type="button"
                  class="btn"
                  disabled={busy}
                  data-ecbyts-action="magic-link-login"
                  style={{
                    minHeight: '36px',
                    width: '100%',
                    paddingInline: 'var(--space-2)',
                    fontSize: 'var(--text-xs)',
                  }}
                  onClick={() => void handleMagicLinkClick(loginEmail)}
                >
                  Link Mágico por E-mail (entrar sem senha)
                </button>
              )}

              <label class="control-field">
                <span class="control-label">Senha</span>
                <div style={{ display: 'flex', gap: '0.35rem', minWidth: 0 }}>
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    class="text-input"
                    autoComplete="current-password"
                    required
                    placeholder="Sua senha"
                    value={loginPassword}
                    style={{ ...tapStyle, flex: '1 1 0%', minWidth: 0 }}
                    onInput={(ev) => setLoginPassword(ev.currentTarget.value)}
                  />
                  <button
                    type="button"
                    class="btn"
                    aria-label={showLoginPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    style={{ ...tapStyle, flexShrink: 0, whiteSpace: 'nowrap' }}
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                  >
                    {showLoginPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
              </label>

              <div
                data-ecbyts-disclosure="login-optional-totp"
                style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}
              >
                <button
                  type="button"
                  aria-expanded={totpDisclosureOpen}
                  data-ecbyts-action="toggle-login-totp"
                  style={{
                    background: 'none',
                    border: 0,
                    padding: '0.1rem 0',
                    color: 'var(--text-secondary)',
                    fontSize: 'var(--text-xs)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                  onClick={() => setTotpDisclosureOpen((prev) => !prev)}
                >
                  {totpDisclosureOpen ? '\u25BE' : '\u25B8'} Código 2FA (6 dígitos, opcional)
                </button>
                {totpDisclosureOpen && (
                  <label class="control-field" style={{ marginTop: '0.25rem' }}>
                    <span class="control-label">Código do aplicativo autenticador (6 dígitos, opcional)</span>
                    <input
                      ref={loginTotpInputRef}
                      type="text"
                      class="text-input"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      value={loginTotpCode}
                      data-ecbyts-input="login-totp-code"
                      style={{ ...tapStyle, fontFamily: 'var(--font-mono)', letterSpacing: '0.12em' }}
                      onInput={(ev) =>
                        setLoginTotpCode(ev.currentTarget.value.replace(/\D/g, '').slice(0, 6))
                      }
                    />
                  </label>
                )}
              </div>

              <button
                type="submit"
                class="btn btn-primary"
                disabled={busy}
                data-ecbyts-action="submit-password-login"
                style={{
                  ...tapStyle,
                  width: '100%',
                  ...(isCompactOrTouchViewport
                    ? { position: 'sticky', bottom: 0, zIndex: 2 }
                    : {}),
                }}
              >
                {busy
                  ? 'Verificando…'
                  : isExpressCheckout
                    ? 'Entrar e Abrir Pagamento Seguro →'
                    : 'Entrar com E-mail e Senha'}
              </button>
            </form>

            {onQuickLocalDemoLogin !== undefined && !currentUserEmail && (
              <button
                type="button"
                class="btn"
                disabled={busy}
                data-ecbyts-action="quick-local-demo-login"
                style={{
                  ...tapStyle,
                  width: '100%',
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary)',
                }}
                onClick={() => void handleQuickLocalDemoClick()}
              >
                {busy ? 'Conectando conta local…' : 'Testar conta local em 1 clique'}
              </button>
            )}

            <p
              data-ecbyts-legacy-recovery-note="login"
              style={{
                margin: 0,
                padding: '0.28rem 0.45rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.7rem',
                lineHeight: 1.32,
                color: 'var(--text-secondary)',
              }}
            >
              {runtimeProviders.oauthProviders.length > 0 || runtimeProviders.magicLinkEnabled
                ? 'Já tinha conta na versão anterior? Entre com Google ou Link Mágico usando o mesmo e-mail para recuperar acesso e importar seus modelos.'
                : 'Já tinha conta na versão anterior? Entre com o mesmo e-mail e senha (ou use Recuperar Senha) para importar seus modelos.'}
            </p>
          </div>
        )}

        {activeTab === 'register' && (() => {
          const isManualPasswordExpanded =
            manualPasswordDisclosureOpen ||
            registerPassword.length > 0 ||
            isExpressCheckout ||
            !effectiveMagicLinkEnabled;
          return (
          <div
            id="ecbyts-auth-panel-register"
            role="tabpanel"
            aria-labelledby="ecbyts-auth-tab-register"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem', flexShrink: 0 }}
          >
            <p
              data-ecbyts-note="register-implicit-consent"
              data-ecbyts-terms-version="legal-v2026.11-terms+lgpd"
              style={{
                margin: 0,
                padding: '0.28rem 0.42rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.68rem',
                lineHeight: 1.34,
                color: 'var(--text-secondary)',
              }}
            >
              Ao continuar com Google ou Link Mágico, você concorda com os Termos de Uso e a Privacidade (LGPD).{' '}
              (<a href="/terms" target="_blank" rel="noopener noreferrer">ler Termos</a> ·{' '}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">Privacidade</a>).
            </p>

            {renderTopOAuthAndDivider('register')}

            {effectiveMagicLinkEnabled && (
              <form
                noValidate
                data-ecbyts-panel="register-magic-link"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  void handleMagicLinkClick(registerEmail, 'register');
                }}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.26rem',
                  padding: '0.36rem 0.5rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-strong)',
                }}
              >
                <label class="control-field">
                  <span class="control-label">Seu e-mail profissional ou acadêmico</span>
                  <input
                    ref={firstInputRef}
                    type="email"
                    class="text-input"
                    autoComplete="email"
                    required
                    placeholder="engenheiro@consultoria.com.br"
                    value={registerEmail}
                    data-ecbyts-input="register-magic-email"
                    style={tapStyle}
                    onInput={(ev) => setRegisterEmail(ev.currentTarget.value)}
                  />
                </label>
                <button
                  type="submit"
                  class="btn btn-primary"
                  disabled={busy}
                  data-ecbyts-action="submit-register-magic-link"
                  style={{ ...tapStyle, width: '100%' }}
                >
                  {busy ? 'Enviando link seguro…' : 'Receber Link de Acesso sem Senha →'}
                </button>
              </form>
            )}

            {!effectiveMagicLinkEnabled && visibleOAuthProviders.length === 0 && (
              <button
                type="button"
                class="btn"
                data-ecbyts-action="continue-local-free"
                style={{ ...tapStyle, width: '100%', whiteSpace: 'nowrap' }}
                onClick={handleContinueLocalEscape}
              >
                Usar modo local sem nuvem
              </button>
            )}

            <details
              {...(isManualPasswordExpanded ? { open: true } : {})}
              data-ecbyts-panel="register-manual-password-disclosure"
              onToggle={(ev) => {
                setManualPasswordDisclosureOpen((ev.currentTarget as HTMLDetailsElement).open);
              }}
              style={{
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-surface-muted)',
                padding: '0.24rem 0.48rem',
              }}
            >
              <summary
                data-ecbyts-action="toggle-register-manual-password"
                style={{
                  cursor: 'pointer',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  paddingBlock: '0.16rem',
                }}
              >
                Prefiro criar uma senha manual agora
              </summary>

              <form
                noValidate
                onSubmit={(ev) => void handleRegisterSubmit(ev)}
                style={{
                  display: isManualPasswordExpanded ? 'flex' : 'none',
                  flexDirection: 'column',
                  gap: '0.26rem',
                  marginTop: '0.24rem',
                }}
              >
                <label class="control-field">
                  <span class="control-label">E-mail</span>
                  <input
                    ref={!effectiveMagicLinkEnabled ? firstInputRef : undefined}
                    type="email"
                    class="text-input"
                    autoComplete="email"
                    required
                    placeholder="engenheiro@consultoria.com.br"
                    value={registerEmail}
                    style={tapStyle}
                    onInput={(ev) => setRegisterEmail(ev.currentTarget.value)}
                  />
                </label>

                <label class="control-field">
                  <span class="control-label">
                    Senha (mín. {MIN_PASSWORD_LENGTH} caracteres)
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem', minWidth: 0 }}>
                    <input
                      type={showRegisterPassword ? 'text' : 'password'}
                      class="text-input"
                      autoComplete="new-password"
                      required
                      placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
                      value={registerPassword}
                      style={{ ...tapStyle, flex: '1 1 0%', minWidth: 0 }}
                      onInput={(ev) => setRegisterPassword(ev.currentTarget.value)}
                    />
                    <button
                      type="button"
                      class="btn"
                      aria-label={showRegisterPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                      style={{ ...tapStyle, flexShrink: 0, whiteSpace: 'nowrap' }}
                      onClick={() => setShowRegisterPassword((prev) => !prev)}
                    >
                      {showRegisterPassword ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                </label>

                <div
                  aria-live="polite"
                  data-ecbyts-password-strength={passwordStrength.level}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.18rem 0.45rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.7rem',
                    lineHeight: 1.3,
                  }}
                >
                  <span
                    style={{
                      color:
                        registerPassword.length === 0
                          ? 'var(--text-secondary)'
                          : passwordStrength.valid
                            ? getStrengthColorVar(passwordStrength.level)
                            : 'var(--status-exceeded-text)',
                      fontWeight: registerPassword.length > 0 ? 600 : 400,
                      minWidth: 0,
                    }}
                  >
                    {registerPassword.length === 0
                      ? `Mín. ${MIN_PASSWORD_LENGTH} caracteres · sem senhas vazadas ou prefixo do e-mail`
                      : passwordStrength.valid
                        ? `✓ Senha ${getStrengthLabelPtBr(passwordStrength.level).toLowerCase()} (${passwordStrength.length} caract.)`
                        : (passwordStrength.messagesPtBr[0] ?? `Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)}
                  </span>
                  <div
                    aria-hidden="true"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 10px)',
                      gap: '3px',
                      flexShrink: 0,
                    }}
                  >
                    {[1, 2, 3, 4].map((segment) => {
                      const active = passwordStrength.score >= segment;
                      return (
                        <div
                          key={segment}
                          style={{
                            height: '4px',
                            borderRadius: 'var(--radius-pill)',
                            background: active
                              ? getStrengthColorVar(passwordStrength.level)
                              : 'var(--border-subtle)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.45rem',
                    padding: '0.28rem 0.45rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.71rem',
                    lineHeight: 1.48,
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    minHeight: '40px',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={acceptedTermsAndHumanJudgment}
                    data-ecbyts-input="accept-legal-terms"
                    style={{ marginTop: '2px', width: '18px', height: '18px', flexShrink: 0 }}
                    onChange={(ev) => setAcceptedTermsAndHumanJudgment(ev.currentTarget.checked)}
                  />
                  <span>
                    Aceito os{' '}
                    <a
                      href="/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-link="register-terms"
                      style={{
                        display: 'inline-block',
                        whiteSpace: 'nowrap',
                        color: 'var(--accent-primary)',
                        textDecoration: 'underline',
                      }}
                      onClick={(ev) => ev.stopPropagation()}
                    >
                      Termos de Uso
                    </a>{' '}
                    e a{' '}
                    <a
                      href="/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      data-ecbyts-link="register-privacy"
                      style={{
                        display: 'inline-block',
                        whiteSpace: 'nowrap',
                        color: 'var(--accent-primary)',
                        textDecoration: 'underline',
                      }}
                      onClick={(ev) => ev.stopPropagation()}
                    >
                      Privacidade (LGPD)
                    </a>
                    ; análises e selos ISO 14021 exigem revisão de Responsável Técnico.
                  </span>
                </label>

                <div
                  data-ecbyts-panel="register-primary-actions"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr',
                    gap: '0.35rem',
                    ...(isCompactOrTouchViewport
                      ? {
                          position: 'sticky',
                          bottom: 0,
                          zIndex: 2,
                          background: 'var(--bg-surface)',
                          paddingTop: '0.28rem',
                          paddingBottom: '0.1rem',
                          borderTop: '1px solid var(--border-subtle)',
                        }
                      : {}),
                  }}
                >
                  <button
                    type="submit"
                    class="btn btn-primary"
                    disabled={busy}
                    data-ecbyts-action="submit-register-account"
                    style={{ ...tapStyle, width: '100%' }}
                  >
                    {busy
                      ? 'Criando conta…'
                      : isExpressCheckout
                        ? 'Criar Conta e Pagar →'
                        : 'Criar Conta Ecbyts'}
                  </button>
                </div>
              </form>
            </details>

            <p
              data-ecbyts-legacy-recovery-note="register"
              style={{
                margin: 0,
                padding: '0.26rem 0.45rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
                fontSize: '0.7rem',
                lineHeight: 1.32,
                color: 'var(--text-secondary)',
              }}
            >
              {runtimeProviders.oauthProviders.length > 0 || runtimeProviders.magicLinkEnabled
                ? 'Já tinha conta na versão anterior? Entre com Google ou Link Mágico usando o mesmo e-mail para recuperar acesso e importar seus modelos.'
                : 'Já tinha conta na versão anterior? Entre com o mesmo e-mail e senha (ou use Recuperar Senha) para importar seus modelos.'}
            </p>
          </div>
          );
        })()}

        {activeTab === 'recover' && (
          <div
            id="ecbyts-auth-panel-recover"
            role="tabpanel"
            aria-labelledby="ecbyts-auth-tab-recover"
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
          >
            {pendingResetToken !== null ? (
              <form
                noValidate
                data-ecbyts-panel="confirm-password-reset"
                onSubmit={(ev) => void handleResetPasswordConfirmSubmit(ev)}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: 'var(--text-sm)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Link de redefinição validado localmente. Defina sua nova senha forte abaixo para encerrar sessões antigas com segurança.
                </p>

                <label class="control-field">
                  <span class="control-label">
                    Nova senha (mínimo {MIN_PASSWORD_LENGTH} caracteres)
                  </span>
                  <div style={{ display: 'flex', gap: 'var(--space-2)', minWidth: 0 }}>
                    <input
                      ref={firstInputRef}
                      type={showResetPassword ? 'text' : 'password'}
                      class="text-input"
                      autoComplete="new-password"
                      required
                      placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
                      value={newResetPassword}
                      data-ecbyts-input="reset-new-password"
                      style={{ ...tapStyle, flex: '1 1 0%', minWidth: 0 }}
                      onInput={(ev) => setNewResetPassword(ev.currentTarget.value)}
                    />
                    <button
                      type="button"
                      class="btn"
                      aria-label={showResetPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                      style={{ ...tapStyle, flexShrink: 0, whiteSpace: 'nowrap' }}
                      onClick={() => setShowResetPassword((prev) => !prev)}
                    >
                      {showResetPassword ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                </label>

                <div
                  aria-live="polite"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                  }}
                >
                  <span>Força da nova senha</span>
                  <span style={{ color: getStrengthColorVar(resetPasswordStrength.level) }}>
                    {getStrengthLabelPtBr(resetPasswordStrength.level)} ({resetPasswordStrength.score}/4)
                  </span>
                </div>

                <label class="control-field">
                  <span class="control-label">Confirmar nova senha</span>
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    class="text-input"
                    autoComplete="new-password"
                    required
                    placeholder="Repita a nova senha forte"
                    value={confirmResetPassword}
                    data-ecbyts-input="reset-confirm-password"
                    style={tapStyle}
                    onInput={(ev) => setConfirmResetPassword(ev.currentTarget.value)}
                  />
                </label>

                <button
                  type="submit"
                  class="btn btn-primary"
                  disabled={busy}
                  data-ecbyts-action="submit-password-reset-confirm"
                  style={{ ...tapStyle, width: '100%' }}
                >
                  {busy ? 'Salvando nova senha…' : 'Redefinir Senha Agora'}
                </button>

                <button
                  type="button"
                  class="btn"
                  disabled={busy}
                  data-ecbyts-action="clear-reset-token"
                  style={{ ...tapStyle, width: '100%' }}
                  onClick={() => {
                    setPendingResetToken(null);
                    setStatusFeedback(null);
                  }}
                >
                  Solicitar novo link de recuperação
                </button>
              </form>
            ) : (
              <>
                <p
                  style={{
                    margin: 0,
                    fontSize: 'var(--text-sm)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Por privacidade e segurança, enviaremos instruções de redefinição caso o endereço
                  esteja cadastrado. O link temporário expira automaticamente após uso único.
                </p>
                <form
                  noValidate
                  onSubmit={(ev) => void handleRecoverSubmit(ev)}
                  style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
                >
                  <label class="control-field">
                    <span class="control-label">E-mail da conta</span>
                    <input
                      ref={firstInputRef}
                      type="email"
                      class="text-input"
                      autoComplete="email"
                      required
                      placeholder="engenheiro@consultoria.com.br"
                      value={recoverEmail}
                      style={tapStyle}
                      onInput={(ev) => setRecoverEmail(ev.currentTarget.value)}
                    />
                  </label>
                  <button
                    type="submit"
                    class="btn btn-primary"
                    disabled={busy}
                    data-ecbyts-action="submit-password-recovery"
                    style={{ ...tapStyle, width: '100%' }}
                  >
                    {busy ? 'Enviando…' : 'Solicitar Recuperação Segura'}
                  </button>
                </form>
              </>
            )}
          </div>
        )}

        {activeTab === 'sessions' && (
          <div
            id="ecbyts-auth-panel-sessions"
            role="tabpanel"
            aria-labelledby="ecbyts-auth-tab-sessions"
            style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
          >
            <p
              style={{
                margin: 0,
                fontSize: 'var(--text-sm)',
                color: 'var(--text-secondary)',
              }}
            >
              Veja os aparelhos conectados à sua conta e encerre imediatamente qualquer acesso que
              você não reconhecer.
            </p>

            {displayedSessions.length === 0 ? (
              <div
                style={{
                  padding: 'var(--space-4)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: 'var(--text-sm)',
                  color: 'var(--text-muted)',
                  textAlign: 'center',
                }}
              >
                Nenhuma sessão remota ativa registrada no momento.
              </div>
            ) : (
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-2)',
                }}
              >
                {displayedSessions.map((session) => (
                  <li
                    key={session.sessionId}
                    data-ecbyts-session-id={session.sessionId}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 'var(--space-2)',
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface-elevated)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ fontSize: 'var(--text-sm)' }}>
                        {session.deviceLabel}
                        {session.isCurrent ? ' · Atual' : ''}
                      </strong>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                        Origem: {session.ipHint} · Última atividade:{' '}
                        {formatIsoShortPtBr(session.lastSeenIso)}
                        {session.mfaVerified ? ' · 2FA verificado' : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      class="btn"
                      disabled={busy}
                      data-ecbyts-revoke-session={session.sessionId}
                      style={tapStyle}
                      onClick={() => void handleRevokeSingleSessionClick(session.sessionId)}
                    >
                      Encerrar
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              class="btn"
              disabled={busy || displayedSessions.length === 0}
              data-ecbyts-action="revoke-all-sessions"
              style={{
                ...tapStyle,
                width: '100%',
                background: 'var(--status-exceeded-bg)',
                borderColor: 'var(--status-exceeded-border)',
                color: 'var(--status-exceeded-text)',
              }}
              onClick={() => void handleRevokeAllSessionsClick()}
            >
              Encerrar Todas as Sessões
            </button>
          </div>
        )}

        <footer
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-2)',
            paddingTop: 'var(--space-1)',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '0.7rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>Acesso protegido com criptografia · Sem cartão no plano gratuito</span>
          <ConfidentialOpenSourceBadge compact={true} />
          {!currentUserEmail && (
            <button
              type="button"
              class="btn"
              data-ecbyts-action="footer-continue-local-free"
              style={{ ...tapStyle, whiteSpace: 'nowrap' }}
              onClick={handleContinueLocalEscape}
            >
              Continuar grátis local
            </button>
          )}
        </footer>
        </section>
      </div>
    </div>
  );
}

export async function runExpressCheckoutFromApp(params: {
  readonly itemCode: 'pro_monthly' | 'pro_annual' | 'iso14021_seal';
  readonly paymentMode?: 'pix_one_time' | 'subscription';
  readonly currency?: 'BRL' | 'USD' | 'EUR';
  readonly authToken?: string | null;
  readonly customerEmail?: string | null;
  readonly snapshot?: import('../contracts/types.ts').TwinProjectSnapshot;
  readonly stripAutoCheckoutParam?: boolean;
  readonly onFeedback?: (msg: string) => void;
  readonly onErrorFallback?: () => void;
}): Promise<void> {
  const search = globalThis.location?.search ?? '';
  const urlParams = new URLSearchParams(search);
  if (params.stripAutoCheckoutParam && urlParams.get('autocheckout') === '1') {
    urlParams.delete('autocheckout');
    const clean = urlParams.toString();
    globalThis.history?.replaceState?.(
      null,
      '',
      `${globalThis.location.pathname}${clean ? `?${clean}` : ''}${globalThis.location.hash ?? ''}`,
    );
  }
  const payChoice = (urlParams.get('pay') ?? urlParams.get('method') ?? '').trim().toLowerCase();
  const paymentMode =
    params.paymentMode ?? (payChoice === 'pix' ? ('pix_one_time' as const) : undefined);
  const qCur = (urlParams.get('currency') ?? '').trim().toUpperCase();
  const currency: 'BRL' | 'USD' | 'EUR' | undefined =
    params.currency ?? (qCur === 'USD' || qCur === 'EUR' || qCur === 'BRL' ? qCur : undefined);
  params.onFeedback?.('Sessão confirmada! Abrindo pagamento seguro...');
  const lp = await import('./localPersistenceClient.ts');
  const res = await lp.launchExpressStripeCheckoutFromApp({
    itemCode: params.itemCode,
    authToken: params.authToken,
    customerEmail: params.customerEmail,
    snapshot: params.snapshot,
    ...(paymentMode ? { paymentMode } : {}),
    ...(currency ? { currency } : {}),
  });
  if (!res.ok) {
    params.onFeedback?.(res.messagePtBr);
    params.onErrorFallback?.();
  }
}
