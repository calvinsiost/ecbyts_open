// AGPL-3.0-only — Deferred zero-PII client error, legal friction telemetry (LGPD Art. 7 IX), DEC-26 UTM visit beacon & Server-Confirmed Google Ads BRL purchase hook (keeps initial boot chunk <= 45 KiB gzip).

import {
  CONSENT_MODE_V2_STORAGE_KEY,
  PURCHASE_CONVERSION_DEDUP_PREFIX,
  captureEphemeralClickAttributionSlot,
  syncAdvertisingConsentWithServer,
  trackGoogleAdsConversion,
  verifyAndTrackConfirmedGoogleAdsPurchase,
} from '../domain/googleAdsConsentAndSeoEngine.ts';
import {
  classifyViewportBucket,
  classifyZeroPiiErrorCode,
  sanitizeTelemetryBuildHash,
  sanitizeTelemetryRoutePath,
  sanitizeTelemetryTargetToken,
  type ZeroPiiFrictionEventCode,
  type ZeroPiiTelemetryStepOrFriction,
} from '../domain/zeroPiiTelemetryAndFunnelEngine.ts';

const VOLATILE_JOURNEY_STORAGE_KEY = 'ecbyts.zero_pii_journey_id.v1' as const;
const AUTH_TRIGGER_PREFETCH_SELECTOR =
  '[data-ecbyts-action="topbar-single-auth-btn"],[data-ecbyts-action^="mobile-open-auth-login"],[data-ecbyts-action="open-auth-login-topbar"],[data-ecbyts-action="open-auth-login"]' as const;
const BENIGN_RESIZE_OBSERVER_RE =
  /ResizeObserver loop (?:completed with undelivered notifications|limit exceeded)/i;

let beaconInstalled = false;
let authModalPrefetchPromise: Promise<unknown> | null = null;

export function prefetchEcbytsAuthLoginModal(): Promise<unknown> {
  if (authModalPrefetchPromise === null) {
    authModalPrefetchPromise = import('./EcbytsAuthLoginModal.tsx')
      .then((mod) => {
        if (typeof mod.prefetchAuthProvidersSnapshot === 'function') {
          void mod.prefetchAuthProvidersSnapshot();
        }
        return mod;
      })
      .catch(() => {
        authModalPrefetchPromise = null;
        return null;
      });
  }
  return authModalPrefetchPromise;
}

export function getOrCreateVolatileAnonJourneyId(): string {
  const storage = (globalThis as { readonly sessionStorage?: Storage }).sessionStorage;
  try {
    const existing = storage?.getItem(VOLATILE_JOURNEY_STORAGE_KEY)?.trim();
    if (existing && /^[a-z0-9_-]{12,48}$/.test(existing)) {
      return existing;
    }
  } catch {
    // sessionStorage unavailable
  }
  const bytes = new Uint8Array(12);
  try {
    globalThis.crypto?.getRandomValues?.(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const created = `jrn_${hex}`;
  try {
    storage?.setItem(VOLATILE_JOURNEY_STORAGE_KEY, created);
  } catch {
    // ignore storage quota
  }
  return created;
}

function extractSafeTargetToken(target: EventTarget | null): string {
  if (!(target instanceof Element)) {
    return 'unknown';
  }
  const el = target.closest(
    '[data-ecbyts-action],[data-ecbyts-modal],[data-ecbyts-topbar-nav],[data-ecbyts-auth-tab],[data-ecbyts-splitter],button,a,input,select,[role]',
  ) ?? target;
  const action = el.getAttribute('data-ecbyts-action');
  if (action) return sanitizeTelemetryTargetToken(`action:${action}`);
  const nav = el.getAttribute('data-ecbyts-topbar-nav');
  if (nav) return sanitizeTelemetryTargetToken(`nav:${nav}`);
  const tab = el.getAttribute('data-ecbyts-auth-tab');
  if (tab) return sanitizeTelemetryTargetToken(`auth-tab:${tab}`);
  const modal = el.getAttribute('data-ecbyts-modal');
  if (modal) return sanitizeTelemetryTargetToken(`modal:${modal}`);
  const role = el.getAttribute('role');
  const tag = el.tagName.toLowerCase();
  return sanitizeTelemetryTargetToken(role ? `${tag}:${role}` : tag);
}

export function readClientZeroPiiMetaContext(): {
  readonly anonJourneyId: string;
  readonly viewportBucket: ReturnType<typeof classifyViewportBucket>;
  readonly buildHash: string;
} {
  const doc = (globalThis as { readonly document?: Document }).document;
  const rawHash =
    doc?.querySelector?.('meta[name="ecbyts-build-hash"]')?.getAttribute('content') ?? '';
  const width = (globalThis as { readonly innerWidth?: number }).innerWidth;
  return {
    anonJourneyId: getOrCreateVolatileAnonJourneyId(),
    viewportBucket: classifyViewportBucket(width),
    buildHash: sanitizeTelemetryBuildHash(rawHash),
  };
}

export function emitClientZeroPiiFrictionEvent(
  code: ZeroPiiTelemetryStepOrFriction,
  detail?: {
    readonly target?: string;
    readonly httpStatus?: number;
    readonly route?: string;
  },
): void {
  const fetchFn = (globalThis as { readonly fetch?: typeof fetch }).fetch;
  if (typeof fetchFn !== 'function') {
    return;
  }
  const { anonJourneyId, viewportBucket, buildHash } = readClientZeroPiiMetaContext();
  const loc = (globalThis as { readonly location?: Location }).location;
  const route = sanitizeTelemetryRoutePath(detail?.route ?? loc?.pathname ?? '/app');
  const target = detail?.target ? sanitizeTelemetryTargetToken(detail.target) : '';
  const payload: Record<string, unknown> = {
    step: code,
    route,
    anonJourneyId,
    viewportBucket,
    buildHash,
    ...(target ? { target } : {}),
    ...(typeof detail?.httpStatus === 'number' ? { httpStatus: detail.httpStatus } : {}),
  };
  try {
    void fetchFn('/api/telemetry/funnel-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => undefined);
  } catch {
    // ignore offline telemetry
  }
}

export function installLightweightClientTelemetry(): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function' || beaconInstalled) {
    return;
  }
  beaconInstalled = true;

  const buildHash = sanitizeTelemetryBuildHash(
    document.querySelector('meta[name="ecbyts-build-hash"]')?.getAttribute('content') ?? '',
  );
  const anonJourneyId = getOrCreateVolatileAnonJourneyId();
  let reportedErrors = 0;
  let resizeObserverSuppressedReported = false;
  let firstClickReported = false;
  let frictionEventCount = 0;
  const MAX_FRICTION_EVENTS_PER_SESSION = 18;

  const rawFetch = window.fetch.bind(window);

  const postBeacon = (url: string, payload: Record<string, unknown>): void => {
    try {
      void rawFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anonJourneyId,
          viewportBucket: classifyViewportBucket(window.innerWidth),
          buildHash,
          ...payload,
        }),
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => undefined);
    } catch {
      // ignore offline telemetry
    }
  };

  const emitFriction = (
    step: ZeroPiiFrictionEventCode,
    extra?: Readonly<Record<string, string | number>>,
  ): void => {
    if (frictionEventCount >= MAX_FRICTION_EVENTS_PER_SESSION) {
      return;
    }
    frictionEventCount += 1;
    postBeacon('/api/telemetry/funnel-event', {
      step,
      route: sanitizeTelemetryRoutePath(window.location.pathname),
      ...extra,
    });
  };

  window.addEventListener(
    'error',
    (ev) => {
      // Capture-phase 'error' also fires plain Event for blocked <img>/<script> resources (adblockers/CSP)
      // where ev.message is undefined; only record genuine JavaScript ErrorEvent exceptions.
      if (!(ev instanceof ErrorEvent)) {
        return;
      }
      const rawMsg =
        typeof ev.message === 'string' && ev.message.trim().length > 0
          ? ev.message.trim()
          : ev.error instanceof Error && ev.error.message.trim().length > 0
            ? ev.error.message.trim()
            : '';
      if (rawMsg.length === 0) {
        return;
      }
      if (rawMsg === 'Script error.' && !ev.error && (!ev.lineno || ev.lineno === 0)) {
        return;
      }
      const safeRoute = sanitizeTelemetryRoutePath(window.location.pathname);
      if (BENIGN_RESIZE_OBSERVER_RE.test(rawMsg)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (!resizeObserverSuppressedReported) {
          resizeObserverSuppressedReported = true;
          postBeacon('/api/telemetry/client-error', {
            kind: 'resize_observer_suppressed',
            errorCode: 'resize_observer_suppressed',
            route: safeRoute,
            message: 'resize_observer_suppressed',
            line: 0,
          });
        }
        return;
      }
      if (reportedErrors >= 5) return;
      reportedErrors += 1;
      const errorCode = classifyZeroPiiErrorCode(rawMsg, 'window_error');
      postBeacon('/api/telemetry/client-error', {
        kind: 'window_error',
        errorCode,
        route: safeRoute,
        message: errorCode,
        line: typeof ev.lineno === 'number' ? ev.lineno : 0,
      });
    },
    true,
  );

  window.addEventListener('unhandledrejection', (ev) => {
    if (reportedErrors >= 5) return;
    reportedErrors += 1;
    const reason =
      ev.reason instanceof Error ? ev.reason.message : String(ev.reason ?? 'promise_rejection');
    const errorCode = classifyZeroPiiErrorCode(reason, 'unhandled_rejection');
    postBeacon('/api/telemetry/client-error', {
      kind: 'unhandled_rejection',
      errorCode,
      route: sanitizeTelemetryRoutePath(window.location.pathname),
      message: errorCode,
    });
  });

  // Zero-PII same-origin API 5xx observer (never inspects bodies or headers)
  try {
    const wrappedFetch: typeof window.fetch = async (input, init) => {
      const res = await rawFetch(input, init);
      try {
        const reqUrlStr =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.toString()
              : input.url;
        const parsed = new URL(reqUrlStr, window.location.origin);
        if (
          parsed.origin === window.location.origin &&
          parsed.pathname.startsWith('/api/') &&
          !parsed.pathname.startsWith('/api/telemetry/') &&
          res.status >= 500
        ) {
          emitFriction('api_5xx', {
            target: sanitizeTelemetryTargetToken(sanitizeTelemetryRoutePath(parsed.pathname)),
            httpStatus: res.status,
          });
        }
      } catch {
        // ignore telemetry URL parse issues
      }
      return res;
    };
    window.fetch = wrappedFetch;
  } catch {
    // ignore read-only fetch hosts
  }

  // Zero-PII legal UX friction listeners: first_click, rage_click, dead_click, form_error, auth_abandon
  let clickBurst: { x: number; y: number; ts: number; targetToken: string }[] = [];
  let lastRageAt = 0;
  let lastDeadAt = 0;

  document.addEventListener(
    'click',
    (ev) => {
      const targetToken = extractSafeTargetToken(ev.target);
      const now = Date.now();

      if (!firstClickReported) {
        firstClickReported = true;
        emitFriction('first_click', { target: targetToken });
      }

      // Rage click detection (>= 3 clicks within 900ms inside 36px radius)
      clickBurst = clickBurst.filter((c) => now - c.ts <= 900);
      clickBurst.push({ x: ev.clientX, y: ev.clientY, ts: now, targetToken });
      const clustered = clickBurst.filter(
        (c) => Math.hypot(c.x - ev.clientX, c.y - ev.clientY) <= 36,
      );
      if (clustered.length >= 3 && now - lastRageAt > 3000) {
        lastRageAt = now;
        clickBurst = [];
        emitFriction('rage_click', { target: targetToken });
      }

      // Dead click heuristic: click on button/link/interactive element that yields 0 DOM/URL/focus changes in 300ms
      const clickedEl = ev.target instanceof Element ? ev.target : null;
      const interactiveEl = clickedEl?.closest('button,a,[role="button"],[role="tab"],summary');
      if (interactiveEl && now - lastDeadAt > 4000) {
        const beforeUrl = window.location.href;
        const beforeActive = document.activeElement;
        let domMutated = false;
        let obs: MutationObserver | null = null;
        try {
          obs = new MutationObserver(() => {
            domMutated = true;
          });
          obs.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-expanded', 'aria-selected', 'open', 'class', 'hidden', 'data-active'],
          });
        } catch {
          obs = null;
        }
        window.setTimeout(() => {
          obs?.disconnect();
          const urlChanged = window.location.href !== beforeUrl;
          const focusMoved = document.activeElement !== beforeActive && document.activeElement !== interactiveEl;
          if (!domMutated && !urlChanged && !focusMoved && !interactiveEl.hasAttribute('disabled')) {
            lastDeadAt = Date.now();
            emitFriction('dead_click', { target: targetToken });
          }
        }, 300);
      }
    },
    true,
  );

  document.addEventListener(
    'invalid',
    (ev) => {
      emitFriction('form_error', { target: extractSafeTargetToken(ev.target) });
    },
    true,
  );

  window.addEventListener('ecbyts:zero-pii-friction', (ev) => {
    const detail = (
      ev as CustomEvent<{ step?: unknown; target?: unknown; httpStatus?: unknown }>
    ).detail;
    const step = typeof detail?.step === 'string' ? detail.step : '';
    const safeTarget = sanitizeTelemetryTargetToken(detail?.target ?? 'ui');
    const safeHttpStatus =
      typeof detail?.httpStatus === 'number' && Number.isFinite(detail.httpStatus)
        ? Math.floor(detail.httpStatus)
        : undefined;
    if (step === 'signup_start' || step === 'signup_complete') {
      postBeacon('/api/telemetry/funnel-event', {
        step,
        route: sanitizeTelemetryRoutePath(window.location.pathname),
        ...(safeTarget ? { target: safeTarget } : {}),
      });
      return;
    }
    if (
      step === 'form_error' ||
      step === 'auth_abandon' ||
      step === 'dead_click' ||
      step === 'rage_click' ||
      step === 'api_5xx' ||
      step === 'magic_link_requested' ||
      step === 'oauth_click'
    ) {
      emitFriction(step, {
        target: safeTarget,
        ...(safeHttpStatus !== undefined ? { httpStatus: safeHttpStatus } : {}),
      });
    }
  });

  // Zero-boot-cost background prefetch of EcbytsAuthLoginModal (eliminates 342-612ms dead_click on cold click)
  const triggerAuthPrefetchIfMatched = (ev: Event): void => {
    const el = ev.target instanceof Element ? ev.target : null;
    if (el?.closest(AUTH_TRIGGER_PREFETCH_SELECTOR)) {
      void prefetchEcbytsAuthLoginModal();
    }
  };
  document.addEventListener('pointerenter', triggerAuthPrefetchIfMatched, true);
  document.addEventListener('focus', triggerAuthPrefetchIfMatched, true);
  document.addEventListener('touchstart', triggerAuthPrefetchIfMatched, {
    capture: true,
    passive: true,
  });
  const idleApi = window as unknown as {
    readonly requestIdleCallback?: (cb: () => void, opts?: { readonly timeout: number }) => number;
  };
  if (typeof idleApi.requestIdleCallback === 'function') {
    idleApi.requestIdleCallback(() => {
      void prefetchEcbytsAuthLoginModal();
    }, { timeout: 2500 });
  } else {
    window.setTimeout(() => {
      void prefetchEcbytsAuthLoginModal();
    }, 2500);
  }

  try {
    captureEphemeralClickAttributionSlot(window.location.search);
    const params = new URLSearchParams(window.location.search);
    const authSignupProvider = params.get('auth_signup')?.trim().toLowerCase();
    if (authSignupProvider && /^[a-z0-9_-]{2,24}$/.test(authSignupProvider)) {
      params.delete('auth_signup');
      const cleanQuery = params.toString();
      window.history?.replaceState?.(
        null,
        '',
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash ?? ''}`,
      );
      emitClientZeroPiiFrictionEvent('signup_complete', {
        target: `auth:oauth_${authSignupProvider}`,
      });
      trackGoogleAdsConversion('sign_up', { valueBrl: 1.0 });
    }
    const utmSource = params.get('utm_source')?.trim();
    const visitRoute = window.location.pathname || '/app';
    const visitSessionKey = `ecbyts.visit_recorded.v1:${visitRoute}`;
    const ssrAlreadyRecordedVisit =
      typeof document !== 'undefined' &&
      (document.documentElement?.getAttribute('data-ecbyts-ssr-visit') === '1' ||
        document.body?.getAttribute('data-ecbyts-ssr-visit') === '1');
    let clientVisitAlreadySent = false;
    try {
      clientVisitAlreadySent = window.sessionStorage?.getItem(visitSessionKey) === '1';
      if (ssrAlreadyRecordedVisit) {
        window.sessionStorage?.setItem(visitSessionKey, '1');
      }
    } catch {
      // ignore restricted sessionStorage
    }
    if (!ssrAlreadyRecordedVisit && !clientVisitAlreadySent) {
      try {
        window.sessionStorage?.setItem(visitSessionKey, '1');
      } catch {
        // ignore restricted sessionStorage
      }
      postBeacon('/api/telemetry/funnel-event', {
        step: 'visit',
        route: sanitizeTelemetryRoutePath(visitRoute),
        ...(utmSource
          ? {
              utm_source: utmSource,
              utm_medium: params.get('utm_medium')?.trim() ?? '',
              utm_campaign: params.get('utm_campaign')?.trim() ?? '',
            }
          : {}),
      });
    }
    if (params.get('checkout')?.trim().toLowerCase() === 'success') {
      const candidateSessionId =
        params.get('session_id')?.trim() ||
        params.get('tx')?.trim() ||
        params.get('payment_id')?.trim() ||
        params.get('collection_id')?.trim() ||
        params.get('preference_id')?.trim() ||
        '';
      if (candidateSessionId.length >= 4) {
        const dedupKey = `${PURCHASE_CONVERSION_DEDUP_PREFIX}first_paid_subscription:${candidateSessionId}`;
        const isAlreadyTracked = (): boolean => {
          try {
            return (
              window.localStorage?.getItem(dedupKey) === '1' ||
              window.sessionStorage?.getItem(dedupKey) === '1'
            );
          } catch {
            return false;
          }
        };
        if (!isAlreadyTracked()) {
          const retryDelaysMs = [0, 1500, 4000, 8000] as const;
          const runPurchaseConfirmationAttempt = (attemptIndex: number): void => {
            const delayMs = retryDelaysMs[attemptIndex];
            if (delayMs === undefined || isAlreadyTracked()) {
              return;
            }
            const invoke = (): void => {
              if (isAlreadyTracked()) {
                return;
              }
              void verifyAndTrackConfirmedGoogleAdsPurchase(candidateSessionId).then((tracked) => {
                if (!tracked && !isAlreadyTracked() && attemptIndex + 1 < retryDelaysMs.length) {
                  runPurchaseConfirmationAttempt(attemptIndex + 1);
                }
              });
            };
            if (delayMs === 0) {
              invoke();
            } else {
              window.setTimeout(invoke, delayMs);
            }
          };
          runPurchaseConfirmationAttempt(0);
        }
      }
    }
    const storedConsent = window.localStorage?.getItem(CONSENT_MODE_V2_STORAGE_KEY);
    const syncMarkerKey = `ecbyts.consent.ledger_synced.v1:${storedConsent ?? ''}`;
    if (
      (storedConsent === 'granted' || storedConsent === 'denied') &&
      window.sessionStorage?.getItem(syncMarkerKey) !== '1'
    ) {
      const csrfMatch = /(?:^|;\s*)ecbyts_csrf=([^;]+)/.exec(document.cookie || '');
      const csrfToken = csrfMatch?.[1] ? decodeURIComponent(csrfMatch[1]) : undefined;
      void syncAdvertisingConsentWithServer(storedConsent === 'granted' ? 'granted' : 'revoked', {
        csrfToken,
      }).then((ok) => {
        if (ok) {
          try {
            window.sessionStorage?.setItem(syncMarkerKey, '1');
          } catch {
            // ignore storage quota
          }
        }
      });
    }
  } catch {
    // ignore URL parse errors
  }
}
