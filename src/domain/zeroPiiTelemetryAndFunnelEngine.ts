// AGPL-3.0-only — Clean-room Zero-PII Client JS Error, Server 5xx & DEC-26 Paid-Traffic Funnel Telemetry Engine (v0.0.56 / AT-189).
// Pure TypeScript module (core_shared / server_wired): zero node:* imports, zero window.*, strict PII/secret redaction.

export type OperationalTelemetryCategory =
  | 'client_js_error'
  | 'api_5xx_error'
  | 'paid_funnel_step';

export type PaidTrafficFunnelStep =
  | 'visit'
  | 'signup_start'
  | 'signup_complete'
  | 'first_twin_project';

export type ZeroPiiFrictionEventCode =
  | 'first_click'
  | 'rage_click'
  | 'dead_click'
  | 'form_error'
  | 'auth_abandon'
  | 'api_5xx'
  | 'resize_observer_suppressed'
  | 'magic_link_requested'
  | 'oauth_click';

export type ZeroPiiTelemetryStepOrFriction =
  | PaidTrafficFunnelStep
  | ZeroPiiFrictionEventCode;

export type ViewportBucket =
  | 'mobile_sm'
  | 'mobile_md'
  | 'tablet'
  | 'desktop_sm'
  | 'desktop_lg'
  | 'unknown';

export const PAID_TRAFFIC_FUNNEL_STEPS: readonly PaidTrafficFunnelStep[] = Object.freeze([
  'visit',
  'signup_start',
  'signup_complete',
  'first_twin_project',
]);

export const ZERO_PII_FRICTION_EVENT_CODES: readonly ZeroPiiFrictionEventCode[] = Object.freeze([
  'first_click',
  'rage_click',
  'dead_click',
  'form_error',
  'auth_abandon',
  'api_5xx',
  'resize_observer_suppressed',
  'magic_link_requested',
  'oauth_click',
]);

export type ZeroPiiClientErrorCode =
  | 'client_runtime_error'
  | 'window_error'
  | 'unhandled_rejection'
  | 'resize_observer_suppressed'
  | 'webgl_context_lost'
  | 'chunk_load_error'
  | 'network_fetch_error'
  | 'wasm_init_error'
  | 'indexeddb_quota_error'
  | 'render_boundary_error'
  | 'validation_error'
  | 'unknown_client_error';

export const ALLOWED_CLIENT_ERROR_CODES: readonly ZeroPiiClientErrorCode[] = Object.freeze([
  'client_runtime_error',
  'window_error',
  'unhandled_rejection',
  'resize_observer_suppressed',
  'webgl_context_lost',
  'chunk_load_error',
  'network_fetch_error',
  'wasm_init_error',
  'indexeddb_quota_error',
  'render_boundary_error',
  'validation_error',
  'unknown_client_error',
]);

export const ALLOWED_CLIENT_ERROR_CODE_SET: ReadonlySet<string> = new Set(
  ALLOWED_CLIENT_ERROR_CODES,
);

export const ZERO_PII_FRICTION_EVENT_SET: ReadonlySet<string> = new Set(
  ZERO_PII_FRICTION_EVENT_CODES,
);

export interface PersistedServerlessTelemetryEvent {
  readonly eventId: string;
  readonly eventCategory: OperationalTelemetryCategory;
  readonly surfaceOrRoute: string;
  readonly eventCode: string;
  readonly httpStatus: number | null;
  readonly utmSource: string | null;
  readonly buildHash: string;
  readonly sanitizedDetail: Readonly<Record<string, string | number | boolean | null>>;
  readonly createdAtIso: string;
}

export interface FunnelBreakdownBySource {
  readonly utmSource: string;
  readonly visit: number;
  readonly signup_start: number;
  readonly signup_complete: number;
  readonly first_twin_project: number;
}

export interface OperationalTelemetrySummary {
  readonly totalEventsInspected: number;
  readonly clientJsErrorsCount: number;
  readonly api5xxErrorsCount: number;
  readonly paidFunnelEventsCount: number;
  readonly funnelByUtmSource: readonly FunnelBreakdownBySource[];
  readonly frictionCounts: Readonly<Record<ZeroPiiFrictionEventCode, number>>;
  readonly recentErrors: readonly PersistedServerlessTelemetryEvent[];
  readonly recentFunnelEvents: readonly PersistedServerlessTelemetryEvent[];
}

const ALLOWED_TELEMETRY_LOCALES: Readonly<Record<string, string>> = Object.freeze({
  'pt-br': 'pt-BR',
  'en-us': 'en-US',
  'es-es': 'es-ES',
  'fr-fr': 'fr-FR',
  'de-de': 'de-DE',
  'it-it': 'it-IT',
  'ja-jp': 'ja-JP',
  'ko-kr': 'ko-KR',
  'zh-cn': 'zh-CN',
  'ru-ru': 'ru-RU',
  'ar-sa': 'ar-SA',
  'hi-in': 'hi-IN',
  'id-id': 'id-ID',
  'tr-tr': 'tr-TR',
  'nl-nl': 'nl-NL',
  'pl-pl': 'pl-PL',
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  ru: 'ru-RU',
  ar: 'ar-SA',
  hi: 'hi-IN',
  id: 'id-ID',
  tr: 'tr-TR',
  nl: 'nl-NL',
  pl: 'pl-PL',
});

const ALLOWED_STATIC_PUBLIC_ROUTES: ReadonlySet<string> = new Set([
  '/',
  '/app',
  '/landing',
  '/pricing',
  '/terms',
  '/privacy',
  '/faq',
  '/docs',
  '/docs/api',
  '/docs/references',
  '/docs/templates',
  '/library',
  '/marketplace',
  '/prize',
  '/consultoria',
  '/verify',
  '/verify-stamp',
  '/ferramentas',
  '/ferramentas/conama-420-cetesb',
  '/ferramentas/inventario-gee-iso-14064',
  '/ferramentas/verificador-lean4',
  '/news',
  '/status',
  '/politica-de-reembolso',
  '/security',
  '/about',
  '/contact',
  '/courses',
  '/api-docs',
  '/references',
]);

const ALLOWED_STATIC_API_ROUTES: ReadonlySet<string> = new Set([
  '/api/health',
  '/api/status',
  '/api/projects',
  '/api/projects/invites/accept',
  '/api/seals',
  '/api/auth/session',
  '/api/auth/register',
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/mfa/enroll',
  '/api/auth/step-up',
  '/api/auth/sessions',
  '/api/auth/mcp-token',
  '/api/auth/password-reset',
  '/api/billing/checkout-session',
  '/api/billing/entitlements',
  '/api/billing/customer-portal',
  '/api/webhooks/stripe',
  '/api/webhooks/mercadopago',
  '/api/consulting/intake',
  '/api/support/tickets',
  '/api/mcp',
  '/api/lgpd/export',
  '/api/lgpd/delete',
  '/api/account/professional-profile',
  '/api/lean4/verify',
  '/api/lean4/compile',
  '/api/telemetry/client-error',
  '/api/telemetry/funnel-event',
  '/api/telemetry/operational-summary',
]);

const SAFE_TARGET_TOKEN_RE =
  /^(?:(?:action|nav|auth-tab|auth|modal):[a-z0-9._:-]{1,48}|(?:a|button|input|select|textarea|summary|form|label|div|span|section|nav|header|main|footer|li|ul|svg|path|img|ui|unknown)(?::[a-z0-9_-]{1,24})?)$/;

export function sanitizeZeroPiiClientErrorCode(raw: unknown): ZeroPiiClientErrorCode {
  if (typeof raw !== 'string') {
    return 'unknown_client_error';
  }
  const normalized = raw.trim().toLowerCase();
  if (ALLOWED_CLIENT_ERROR_CODE_SET.has(normalized)) {
    return normalized as ZeroPiiClientErrorCode;
  }
  return 'unknown_client_error';
}

export function classifyZeroPiiErrorCode(
  raw: unknown,
  fallbackCode: ZeroPiiClientErrorCode = 'unknown_client_error',
): ZeroPiiClientErrorCode {
  const safeFallback = sanitizeZeroPiiClientErrorCode(fallbackCode);
  let text = '';
  if (typeof raw === 'string') {
    text = raw.trim();
  } else if (raw instanceof Error) {
    text = `${raw.name} ${raw.message}`.trim();
  } else if (typeof raw === 'object' && raw !== null) {
    const rec = raw as Record<string, unknown>;
    const namePart = typeof rec['name'] === 'string' ? rec['name'] : '';
    const msgPart = typeof rec['message'] === 'string' ? rec['message'] : '';
    text = `${namePart} ${msgPart}`.trim();
  }
  if (text.length === 0) {
    return safeFallback;
  }
  const lower = text.toLowerCase();
  if (ALLOWED_CLIENT_ERROR_CODE_SET.has(lower)) {
    return lower as ZeroPiiClientErrorCode;
  }
  if (/resizeobserver\s+loop|resize_observer_suppressed/i.test(lower)) {
    return 'resize_observer_suppressed';
  }
  if (/webgl.*context.*lost|webglcontextlost|context_lost/i.test(lower)) {
    return 'webgl_context_lost';
  }
  if (
    /chunkloaderror|loading\s+chunk|failed\s+to\s+fetch\s+dynamically\s+imported\s+module|importing\s+a\s+module\s+script\s+failed/i.test(
      lower,
    )
  ) {
    return 'chunk_load_error';
  }
  if (/wasm|webassembly/i.test(lower)) {
    return 'wasm_init_error';
  }
  if (/quotaexceedederror|indexeddb|idbdatabase|storage\s+quota/i.test(lower)) {
    return 'indexeddb_quota_error';
  }
  if (/failed\s+to\s+fetch|networkerror|load\s+failed|net::err_|aborterror|timeout/i.test(lower)) {
    return 'network_fetch_error';
  }
  if (
    /react\s+error|minified\s+react\s+error|render_boundary|hydration|cannot\s+read\s+propert|is\s+not\s+a\s+function|maximum\s+update\s+depth/i.test(
      lower,
    )
  ) {
    return 'render_boundary_error';
  }
  if (/validation|invalid\s+(?:input|argument|format|schema)|syntaxerror|rangeerror/i.test(lower)) {
    return 'validation_error';
  }
  if (/unhandled_rejection|promise_rejection/i.test(lower)) {
    return 'unhandled_rejection';
  }
  if (/typeerror|referenceerror|unhandled\s+error|runtime\s+error|window_error/i.test(lower)) {
    return safeFallback === 'unknown_client_error' ? 'client_runtime_error' : safeFallback;
  }
  return safeFallback;
}

export function sanitizeTelemetryBuildHash(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const cleaned = raw.trim().toLowerCase();
  return /^[a-z0-9._-]{4,40}$/.test(cleaned) && /\d/.test(cleaned) ? cleaned : '';
}

export function sanitizeZeroPiiTelemetryText(raw: unknown, maxLength = 240): string {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return '';
  }
  // Finding #9: Strict Zero-PII contract — NEVER preserve arbitrary free text.
  // Deterministically classify into the closed allowlist of client runtime error codes.
  return classifyZeroPiiErrorCode(raw, 'unknown_client_error').slice(
    0,
    Math.max(16, Math.min(512, maxLength)),
  );
}

export function sanitizeTelemetryRoutePath(rawRoute: unknown): string {
  if (typeof rawRoute !== 'string' || rawRoute.trim().length === 0) {
    return '/';
  }
  const trimmed = rawRoute.trim();
  let pathnameOnly = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      pathnameOnly = new URL(trimmed).pathname;
    } else {
      pathnameOnly = (trimmed.split(/[?#]/, 1)[0] ?? '/').trim() || '/';
    }
  } catch {
    pathnameOnly = (trimmed.split(/[?#]/, 1)[0] ?? '/').trim() || '/';
  }

  const collapsed = pathnameOnly.replace(/\/{2,}/g, '/');
  const withLeadingSlash = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const withoutTrailing =
    withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
  const rawSegments = withoutTrailing.split('/').filter((s) => s.length > 0);
  if (rawSegments.length === 0) {
    return '/';
  }

  let localePrefix = '';
  let segments = rawSegments;
  const maybeLocale = ALLOWED_TELEMETRY_LOCALES[rawSegments[0]!.toLowerCase()];
  if (maybeLocale !== undefined) {
    localePrefix = `/${maybeLocale}`;
    segments = rawSegments.slice(1);
    if (segments.length === 0) {
      return localePrefix;
    }
  }

  const normalizedPath = `/${segments.map((s) => s.toLowerCase()).join('/')}`;

  if (ALLOWED_STATIC_PUBLIC_ROUTES.has(normalizedPath)) {
    return `${localePrefix}${normalizedPath}`;
  }

  if (localePrefix.length === 0) {
    if (ALLOWED_STATIC_API_ROUTES.has(normalizedPath)) {
      return normalizedPath;
    }
    if (/^\/k\/[^/]+$/i.test(normalizedPath)) {
      return '/k/:code';
    }
    if (/^\/api\/billing\/orders\/[^/]+$/i.test(normalizedPath)) {
      return '/api/billing/orders/:id';
    }
    if (/^\/api\/projects\/[^/]+\/invites\/[^/]+\/revoke$/i.test(normalizedPath)) {
      return '/api/projects/:id/invites/:hash/revoke';
    }
    if (/^\/api\/projects\/[^/]+\/invites\/revoke$/i.test(normalizedPath)) {
      return '/api/projects/:id/invites/revoke';
    }
    if (/^\/api\/projects\/[^/]+\/invites$/i.test(normalizedPath)) {
      return '/api/projects/:id/invites';
    }
    if (/^\/api\/projects\/[^/]+\/collaboration$/i.test(normalizedPath)) {
      return '/api/projects/:id/collaboration';
    }
    if (/^\/api\/projects\/[^/]+$/i.test(normalizedPath)) {
      return '/api/projects/:id';
    }
    if (/^\/api\/seals\/[^/]+\/revoke$/i.test(normalizedPath)) {
      return '/api/seals/:id/revoke';
    }
    if (/^\/api\/seals\/[^/]+$/i.test(normalizedPath)) {
      return '/api/seals/:hash';
    }
    if (/^\/api\/auth\/oauth\/[^/]+\/callback$/i.test(normalizedPath)) {
      return '/api/auth/oauth/:provider/callback';
    }
    if (/^\/api\/auth\/oauth\/[^/]+$/i.test(normalizedPath)) {
      return '/api/auth/oauth/:provider';
    }
    if (normalizedPath.startsWith('/api/')) {
      return '/api/:redacted';
    }
  }

  if (/^\/p\/[^/]+(?:\/.*)?$/i.test(normalizedPath)) {
    return `${localePrefix}/p/:id`;
  }
  if (/^\/projects\/[^/]+(?:\/.*)?$/i.test(normalizedPath)) {
    return `${localePrefix}/projects/:id`;
  }
  if (/^\/m\/[^/]+$/i.test(normalizedPath)) {
    return `${localePrefix}/m/:slug`;
  }
  if (/^\/verify-stamp\/[^/]+$/i.test(normalizedPath)) {
    return `${localePrefix}/verify-stamp/:hash`;
  }
  if (/^\/verify\/[^/]+$/i.test(normalizedPath)) {
    return `${localePrefix}/verify/:hash`;
  }
  if (/^\/news\/[^/]+$/i.test(normalizedPath)) {
    return `${localePrefix}/news/:slug`;
  }
  if (/^\/docs\/templates\/[^/]+$/i.test(normalizedPath)) {
    return `${localePrefix}/docs/templates/:template`;
  }
  if (normalizedPath.startsWith('/app/')) {
    return `${localePrefix}/app/:redacted`;
  }
  if (normalizedPath.startsWith('/ferramentas/')) {
    return `${localePrefix}/ferramentas/:redacted`;
  }

  return `${localePrefix}/:redacted`;
}

export function normalizeUtmSourceToken(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizePaidFunnelStep(raw: unknown): PaidTrafficFunnelStep | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (
    normalized === 'visit' ||
    normalized === 'signup_start' ||
    normalized === 'signup_complete' ||
    normalized === 'first_twin_project'
  ) {
    return normalized;
  }
  return null;
}

export function normalizeZeroPiiFrictionEventCode(raw: unknown): ZeroPiiFrictionEventCode | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (ZERO_PII_FRICTION_EVENT_SET.has(normalized)) {
    return normalized as ZeroPiiFrictionEventCode;
  }
  return null;
}

export function normalizeZeroPiiTelemetryStepOrFriction(
  raw: unknown,
): ZeroPiiTelemetryStepOrFriction | null {
  return normalizePaidFunnelStep(raw) ?? normalizeZeroPiiFrictionEventCode(raw);
}

export function classifyViewportBucket(widthPx: unknown): ViewportBucket {
  if (typeof widthPx !== 'number' || !Number.isFinite(widthPx) || widthPx <= 0) {
    return 'unknown';
  }
  if (widthPx < 420) return 'mobile_sm';
  if (widthPx < 769) return 'mobile_md';
  if (widthPx < 1024) return 'tablet';
  if (widthPx <= 1366) return 'desktop_sm';
  return 'desktop_lg';
}

export function sanitizeViewportBucket(raw: unknown): ViewportBucket {
  if (typeof raw !== 'string') {
    return 'unknown';
  }
  const clean = raw.trim().toLowerCase();
  if (
    clean === 'mobile_sm' ||
    clean === 'mobile_md' ||
    clean === 'tablet' ||
    clean === 'desktop_sm' ||
    clean === 'desktop_lg'
  ) {
    return clean;
  }
  return 'unknown';
}

export function sanitizeAnonJourneyId(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
  return cleaned.length >= 8 ? cleaned : null;
}

export function sanitizeTelemetryTargetToken(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return '';
  }
  if (trimmed.startsWith('/')) {
    return sanitizeTelemetryRoutePath(trimmed);
  }
  const cleaned = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9._:-]/g, '')
    .slice(0, 64);
  if (cleaned.length === 0) {
    return '';
  }
  return SAFE_TARGET_TOKEN_RE.test(cleaned) ? cleaned : 'unknown';
}

export function summarizeOperationalTelemetry(
  events: readonly PersistedServerlessTelemetryEvent[],
): OperationalTelemetrySummary {
  let clientJsErrorsCount = 0;
  let api5xxErrorsCount = 0;
  let paidFunnelEventsCount = 0;

  const frictionCounts: Record<ZeroPiiFrictionEventCode, number> = {
    first_click: 0,
    rage_click: 0,
    dead_click: 0,
    form_error: 0,
    auth_abandon: 0,
    api_5xx: 0,
    resize_observer_suppressed: 0,
    magic_link_requested: 0,
    oauth_click: 0,
  };

  const bySource = new Map<
    string,
    { visit: number; signup_start: number; signup_complete: number; first_twin_project: number }
  >();
  const recentErrors: PersistedServerlessTelemetryEvent[] = [];
  const recentFunnelEvents: PersistedServerlessTelemetryEvent[] = [];

  for (const ev of events) {
    const frictionCode = normalizeZeroPiiFrictionEventCode(ev.eventCode);
    if (frictionCode !== null) {
      frictionCounts[frictionCode] += 1;
    }

    if (ev.eventCategory === 'client_js_error') {
      clientJsErrorsCount += 1;
      if (recentErrors.length < 25) {
        recentErrors.push(ev);
      }
    } else if (ev.eventCategory === 'api_5xx_error') {
      api5xxErrorsCount += 1;
      if (recentErrors.length < 25) {
        recentErrors.push(ev);
      }
    } else if (ev.eventCategory === 'paid_funnel_step') {
      paidFunnelEventsCount += 1;
      if (recentFunnelEvents.length < 25) {
        recentFunnelEvents.push(ev);
      }
      const sourceKey = ev.utmSource ?? 'direct_or_organic';
      let bucket = bySource.get(sourceKey);
      if (bucket === undefined) {
        bucket = { visit: 0, signup_start: 0, signup_complete: 0, first_twin_project: 0 };
        bySource.set(sourceKey, bucket);
      }
      const step = normalizePaidFunnelStep(ev.eventCode);
      if (step !== null) {
        bucket[step] += 1;
      }
    }
  }

  const funnelByUtmSource: FunnelBreakdownBySource[] = [...bySource.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([utmSource, counts]) =>
      Object.freeze({
        utmSource,
        visit: counts.visit,
        signup_start: counts.signup_start,
        signup_complete: counts.signup_complete,
        first_twin_project: counts.first_twin_project,
      }),
    );

  return Object.freeze({
    totalEventsInspected: events.length,
    clientJsErrorsCount,
    api5xxErrorsCount,
    paidFunnelEventsCount,
    funnelByUtmSource: Object.freeze(funnelByUtmSource),
    frictionCounts: Object.freeze(frictionCounts),
    recentErrors: Object.freeze(recentErrors),
    recentFunnelEvents: Object.freeze(recentFunnelEvents),
  });
}
