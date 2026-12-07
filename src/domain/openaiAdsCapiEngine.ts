// AGPL-3.0-only — Clean-room OpenAI Ads Server-to-Server CAPI Engine (Zero-PII, opt_out: true, AdBlock-immune) & Strict oppref Guard (v0.0.61 / AT-194).
// Pure TypeScript module (core_shared / server_wired): zero node:* imports, zero browser DOM globals, zero PII fields.

export const OPENAI_CAPI_DEFAULT_PIXEL_ID = 'ChFA9VHRmy3UczDRbEN1zB' as const;
export const OPENAI_CAPI_ENDPOINT_BASE = 'https://bzr.openai.com/v1/events' as const;
export const OPENAI_CAPI_SOURCE_URL = 'https://ecbyts.com' as const;
export const ADVERTISING_CONSENT_POLICY_VERSION = 'ads-v2.0-google+openai-capi' as const;
export const INDEXNOW_PUBLIC_KEY = '7a530964828969598f9cefdb57ace600' as const;
export const INDEXNOW_KEY_PATH = `/${INDEXNOW_PUBLIC_KEY}.txt` as const;

export const OPPREF_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const STRICT_OPPREF_TOKEN_RE = /^[A-Za-z0-9_-]{6,128}$/;
export const STRICT_GCLID_TOKEN_RE = /^[A-Za-z0-9._-]{6,128}$/;
const VALID_PIXEL_ID_RE = /^[A-Za-z0-9_-]{8,48}$/;
const DISABLED_MODE_RE = /^(?:off|0|false|disabled|none)$/i;
const SAFE_PLAN_ID_RE = /[^A-Za-z0-9_-]/g;
const SAFE_TX_ID_RE = /[^A-Za-z0-9._:-]/g;

export type OpenAiCapiEventName =
  | 'registration_completed'
  | 'lead_created'
  | 'subscription_created';

export type AdvertisingConsentDecision = 'granted' | 'revoked';

export interface OpenAiCapiCustomDataCustomerAction {
  readonly type: 'customer_action';
}

export interface OpenAiCapiCustomDataPlanEnrollment {
  readonly type: 'plan_enrollment';
  readonly plan_id: string;
  readonly amount: number;
  readonly currency: 'BRL';
}

export type OpenAiCapiCustomData =
  | OpenAiCapiCustomDataCustomerAction
  | OpenAiCapiCustomDataPlanEnrollment;

export interface OpenAiCapiSingleEvent {
  readonly id: string;
  readonly timestamp_ms: number;
  readonly event_name: OpenAiCapiEventName;
  readonly action_source: 'web';
  readonly source_url: string;
  readonly opt_out: true;
  readonly click_id?: string;
  readonly custom_data: OpenAiCapiCustomData;
}

export interface OpenAiCapiBatchPayload {
  readonly validate_only: boolean;
  readonly events: readonly [OpenAiCapiSingleEvent];
}

export interface BuildOpenAiCapiEventInput {
  readonly eventName: OpenAiCapiEventName;
  readonly eventId?: string;
  readonly timestampMs?: number;
  readonly sourceUrl?: string;
  readonly validateOnly?: boolean;
  readonly oppref?: string | null;
  readonly planId?: string | null;
  readonly amountCents?: number;
}

export interface DispatchOpenAiCapiInput extends BuildOpenAiCapiEventInput {
  readonly marketingConsent: AdvertisingConsentDecision;
  readonly transactionId?: string | null;
}

export interface DispatchOpenAiCapiOptions {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly fetchImpl?: typeof fetch;
  readonly dedupSet?: Set<string>;
}

export interface DispatchOpenAiCapiResult {
  readonly sent: boolean;
  readonly httpStatus: number | null;
  readonly eventId: string | null;
  readonly endpointUrl: string | null;
  readonly payload: OpenAiCapiBatchPayload | null;
  readonly skippedReason?:
    | 'consent_not_granted'
    | 'capi_mode_off'
    | 'missing_api_key'
    | 'duplicate_transaction'
    | 'network_or_upstream_error';
}

const IN_MEMORY_CAPI_TX_DEDUP = new Set<string>();
const MAX_CAPI_DEDUP_ENTRIES = 5_000;

/**
 * Strictly validates a raw `oppref` token WITHOUT percent-decoding (`%` is rejected immediately).
 */
export function sanitizeStrictOpprefToken(rawValue?: string | null): string | null {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const trimmed = rawValue.trim();
  if (trimmed.length === 0 || trimmed.includes('%')) {
    return null;
  }
  return STRICT_OPPREF_TOKEN_RE.test(trimmed) ? trimmed : null;
}

/**
 * Extracts raw `oppref` directly from a query string without `URLSearchParams` percent-decoding,
 * rejecting any percent-encoded or malformed value.
 */
export function extractRawOpprefFromQueryString(rawQuery?: string | null): string | null {
  if (typeof rawQuery !== 'string' || rawQuery.length === 0) {
    return null;
  }
  const withoutLeadingQ = rawQuery.startsWith('?') ? rawQuery.slice(1) : rawQuery;
  for (const segment of withoutLeadingQ.split('&')) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0) continue;
    const rawKey = segment.slice(0, eqIdx);
    if (rawKey !== 'oppref') continue;
    const rawVal = segment.slice(eqIdx + 1);
    return sanitizeStrictOpprefToken(rawVal);
  }
  return null;
}

export function sanitizeStrictGclidToken(rawValue?: string | null): string | null {
  if (typeof rawValue !== 'string') {
    return null;
  }
  const trimmed = rawValue.trim();
  if (trimmed.length === 0 || trimmed.includes('%')) {
    return null;
  }
  return STRICT_GCLID_TOKEN_RE.test(trimmed) ? trimmed : null;
}

/**
 * Deterministic UUID-formatted identifier derived from a transaction ID (for idempotent CAPI `subscription_created`).
 */
export function deterministicTransactionEventUuid(rawTransactionId: string): string {
  const clean = rawTransactionId.trim().replace(SAFE_TX_ID_RE, '').slice(0, 120);
  // FNV-1a 4x32-bit deterministic mixing (pure sync, zero node:crypto dependency)
  const seeds = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35];
  const hexParts: string[] = [];
  for (let s = 0; s < seeds.length; s++) {
    let h = seeds[s]! >>> 0;
    for (let i = 0; i < clean.length; i++) {
      h ^= clean.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    hexParts.push(h.toString(16).padStart(8, '0'));
  }
  const raw32 = hexParts.join('');
  return `${raw32.slice(0, 8)}-${raw32.slice(8, 12)}-4${raw32.slice(13, 16)}-8${raw32.slice(17, 20)}-${raw32.slice(20, 32)}`;
}

export function resolveOpenAiCapiEndpointUrl(
  env?: Readonly<Record<string, string | undefined>>,
): string {
  const rawPid = (env?.['ECBYTS_OPENAI_ADS_PIXEL_ID'] ?? '').trim();
  const pixelId = VALID_PIXEL_ID_RE.test(rawPid) ? rawPid : OPENAI_CAPI_DEFAULT_PIXEL_ID;
  return `${OPENAI_CAPI_ENDPOINT_BASE}?pid=${encodeURIComponent(pixelId)}`;
}

export function buildOpenAiCapiEventPayload(
  input: BuildOpenAiCapiEventInput,
): OpenAiCapiBatchPayload {
  const eventId =
    typeof input.eventId === 'string' && input.eventId.trim().length > 0
      ? input.eventId.trim()
      : globalThis.crypto.randomUUID();
  const timestampMs =
    typeof input.timestampMs === 'number' && Number.isFinite(input.timestampMs) && input.timestampMs > 0
      ? Math.floor(input.timestampMs)
      : Date.now();
  const safeOppref = sanitizeStrictOpprefToken(input.oppref);

  let customData: OpenAiCapiCustomData;
  if (input.eventName === 'subscription_created') {
    const cleanPlan = (input.planId ?? 'pro_monthly')
      .trim()
      .replace(SAFE_PLAN_ID_RE, '')
      .slice(0, 48);
    const safeAmountCents =
      typeof input.amountCents === 'number' && Number.isFinite(input.amountCents) && input.amountCents >= 0
        ? Math.round(input.amountCents)
        : 4900;
    customData = Object.freeze({
      type: 'plan_enrollment',
      plan_id: cleanPlan || 'pro_monthly',
      amount: safeAmountCents,
      currency: 'BRL',
    });
  } else {
    customData = Object.freeze({
      type: 'customer_action',
    });
  }

  const singleEvent: OpenAiCapiSingleEvent = Object.freeze({
    id: eventId,
    timestamp_ms: timestampMs,
    event_name: input.eventName,
    action_source: 'web',
    source_url: OPENAI_CAPI_SOURCE_URL,
    opt_out: true,
    ...(safeOppref !== null ? { click_id: safeOppref } : {}),
    custom_data: customData,
  });

  return Object.freeze({
    validate_only: Boolean(input.validateOnly),
    events: Object.freeze([singleEvent] as const),
  });
}

/**
 * Fail-closed, non-blocking server-to-server dispatcher for OpenAI Conversion Ads API.
 * Never throws, never sends PII, and strictly requires `marketingConsent === 'granted'`.
 */
export async function dispatchOpenAiCapiServerEvent(
  input: DispatchOpenAiCapiInput,
  options?: DispatchOpenAiCapiOptions,
): Promise<DispatchOpenAiCapiResult> {
  if (input.marketingConsent !== 'granted') {
    return {
      sent: false,
      httpStatus: null,
      eventId: null,
      endpointUrl: null,
      payload: null,
      skippedReason: 'consent_not_granted',
    };
  }

  const env = options?.env ?? {};
  const rawMode = (env['ECBYTS_OPENAI_CAPI_MODE'] ?? '').trim();
  if (DISABLED_MODE_RE.test(rawMode)) {
    return {
      sent: false,
      httpStatus: null,
      eventId: null,
      endpointUrl: null,
      payload: null,
      skippedReason: 'capi_mode_off',
    };
  }

  const apiKey = (env['OPENAI_CONVERSION_ADS_API_KEY'] ?? '').trim();
  if (apiKey.length === 0 || apiKey.startsWith('<REQUIRED_') || apiKey.startsWith('<OPTIONAL_')) {
    return {
      sent: false,
      httpStatus: null,
      eventId: null,
      endpointUrl: null,
      payload: null,
      skippedReason: 'missing_api_key',
    };
  }

  const dedupStore = options?.dedupSet ?? IN_MEMORY_CAPI_TX_DEDUP;
  const cleanTx =
    typeof input.transactionId === 'string'
      ? input.transactionId.trim().replace(SAFE_TX_ID_RE, '').slice(0, 120)
      : '';
  if (input.eventName === 'subscription_created' && cleanTx.length > 0) {
    if (dedupStore.has(cleanTx)) {
      return {
        sent: false,
        httpStatus: null,
        eventId: null,
        endpointUrl: null,
        payload: null,
        skippedReason: 'duplicate_transaction',
      };
    }
    if (dedupStore.size >= MAX_CAPI_DEDUP_ENTRIES) {
      const oldest = dedupStore.keys().next().value;
      if (oldest !== undefined) {
        dedupStore.delete(oldest);
      }
    }
    dedupStore.add(cleanTx);
  }

  const rawValidateOnly = (env['ECBYTS_OPENAI_CAPI_VALIDATE_ONLY'] ?? '').trim().toLowerCase();
  const validateOnly =
    input.validateOnly !== undefined
      ? input.validateOnly
      : rawValidateOnly === 'true' || rawValidateOnly === '1';

  const resolvedEventId =
    input.eventId ??
    (input.eventName === 'subscription_created' && cleanTx.length > 0
      ? deterministicTransactionEventUuid(`subscription_created:${cleanTx}`)
      : globalThis.crypto.randomUUID());

  const endpointUrl = resolveOpenAiCapiEndpointUrl(env);
  const payload = buildOpenAiCapiEventPayload({
    ...input,
    eventId: resolvedEventId,
    validateOnly,
  });

  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  try {
    const res = await fetchFn(endpointUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4_000),
    });
    return {
      sent: res.ok,
      httpStatus: res.status,
      eventId: resolvedEventId,
      endpointUrl,
      payload,
      ...(!res.ok ? { skippedReason: 'network_or_upstream_error' as const } : {}),
    };
  } catch {
    return {
      sent: false,
      httpStatus: null,
      eventId: resolvedEventId,
      endpointUrl,
      payload,
      skippedReason: 'network_or_upstream_error',
    };
  }
}
