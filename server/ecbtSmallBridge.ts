// AGPL-3.0-only — SSRF-hardened Local LLM Bridge for `ecbt-small` (:8091, zero-cost loopback) (AT-163).

import { RECOMMENDED_SECURITY_HEADERS } from '../src/domain/releaseSecurityAuditGate.ts';

export const DEFAULT_LOCAL_LLM_BASE_URL = 'http://127.0.0.1:8091' as const;
export const DEFAULT_LOCAL_LLM_MODEL = 'ecbt-small' as const;
export const ECBT_SMALL_HEALTH_TIMEOUT_MS = 2500 as const;
export const ECBT_SMALL_CHAT_TIMEOUT_MS = 15_000 as const;
export const ECBT_SMALL_CHAT_MAX_MESSAGES = 12 as const;
export const ECBT_SMALL_CHAT_MAX_TOTAL_CHARS = 12_000 as const;
export const ECBT_SMALL_CHAT_MAX_BODY_BYTES = 24_576 as const;
export const ECBT_SMALL_CHAT_MIN_TOKENS = 16 as const;
export const ECBT_SMALL_CHAT_MAX_TOKENS = 512 as const;
export const ECBT_SMALL_CHAT_RATE_WINDOW_MS = 60_000 as const;
export const ECBT_SMALL_CHAT_RATE_MAX_REQUESTS = 30 as const;

const MAX_RATE_LIMIT_ENTRIES = 4096;
const TRUSTED_IP_LITERAL_RE = /^[0-9a-fA-F:.]{3,45}$/;
const SAFE_MODEL_NAME_RE = /^[A-Za-z0-9._:/-]{1,64}$/;
const ALLOWED_ROLES: ReadonlySet<string> = new Set(['system', 'user', 'assistant']);

export type SafeLocalLlmBaseUrlResult =
  | { readonly ok: true; readonly baseUrl: string; readonly isLoopback: boolean }
  | { readonly ok: false; readonly error: string };

interface RateLimitBucket {
  count: number;
  windowStartMs: number;
}

const CHAT_RATE_LIMIT_MAP = new Map<string, RateLimitBucket>();

export function resetEcbtSmallChatRateLimitStoreForTest(): void {
  CHAT_RATE_LIMIT_MAP.clear();
}

function buildJsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders?: Readonly<Record<string, string>>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...RECOMMENDED_SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === '127.0.0.1' || lower === 'localhost' || lower === '[::1]' || lower === '::1';
}

function isBlockedPrivateOrMetadataHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    lower === 'metadata.google.internal' ||
    lower === 'metadata.goog' ||
    lower === 'instance-data' ||
    lower === '169.254.169.254' ||
    lower === '100.100.100.200' ||
    lower === '0.0.0.0' ||
    lower === '::'
  ) {
    return true;
  }

  // Block link-local, metadata, and RFC1918 private IPv4 ranges for remote origins
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match !== null) {
    const o1 = Number.parseInt(ipv4Match[1] ?? '0', 10);
    const o2 = Number.parseInt(ipv4Match[2] ?? '0', 10);
    if (o1 === 0 || o1 === 10 || o1 === 127) return true;
    if (o1 === 169 && o2 === 254) return true;
    if (o1 === 172 && o2 >= 16 && o2 <= 31) return true;
    if (o1 === 192 && o2 === 168) return true;
    if (o1 === 100 && o2 >= 64 && o2 <= 127) return true;
  }

  // Block IPv6 link-local (fe80::/10), unique-local (fc00::/7), EC2 metadata, and IPv4-mapped addresses
  if (
    /^fe[89ab][0-9a-f]:/i.test(lower) ||
    lower.startsWith('fe80:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.includes('::ffff:')
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves and strictly validates the local LLM base URL with SSRF protection.
 * Only loopback origins (`127.0.0.1`, `localhost`, `[::1]`) are allowed by default.
 * Non-loopback origins require an exact origin match in `ECBYTS_ALLOW_REMOTE_LLM_ORIGIN`
 * and are still strictly blocked from private/cloud metadata IP ranges.
 */
export function resolveSafeLocalLlmBaseUrl(
  env?: Record<string, string | undefined>,
): SafeLocalLlmBaseUrlResult {
  const sourceEnv: Record<string, string | undefined> =
    env !== undefined ? env : (process.env as Record<string, string | undefined>);

  const rawCandidate =
    sourceEnv['ECBYTS_LOCAL_LLM_BASE_URL']?.trim() ||
    sourceEnv['ECBYTS_LOCAL_LLM_URL']?.trim() ||
    DEFAULT_LOCAL_LLM_BASE_URL;

  let parsed: URL;
  try {
    parsed = new URL(rawCandidate);
  } catch {
    return { ok: false, error: 'invalid_local_llm_url' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'unsupported_url_scheme' };
  }

  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return { ok: false, error: 'credentials_forbidden_in_url' };
  }

  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    return { ok: false, error: 'query_or_hash_forbidden_in_base_url' };
  }

  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return { ok: false, error: 'path_forbidden_in_base_url' };
  }

  if (isLoopbackHostname(parsed.hostname)) {
    return { ok: true, baseUrl: parsed.origin, isLoopback: true };
  }

  if (isBlockedPrivateOrMetadataHostname(parsed.hostname)) {
    return { ok: false, error: 'ssrf_blocked_private_or_metadata_host' };
  }

  const allowRemoteRaw = sourceEnv['ECBYTS_ALLOW_REMOTE_LLM_ORIGIN']?.trim();
  if (allowRemoteRaw === undefined || allowRemoteRaw.length === 0) {
    return { ok: false, error: 'ssrf_blocked_non_loopback_origin' };
  }

  let allowedUrl: URL;
  try {
    allowedUrl = new URL(allowRemoteRaw);
  } catch {
    return { ok: false, error: 'invalid_allow_remote_llm_origin' };
  }

  if (
    (allowedUrl.protocol !== 'http:' && allowedUrl.protocol !== 'https:') ||
    allowedUrl.username.length > 0 ||
    allowedUrl.password.length > 0 ||
    isBlockedPrivateOrMetadataHostname(allowedUrl.hostname)
  ) {
    return { ok: false, error: 'ssrf_blocked_invalid_remote_allowlist' };
  }

  if (allowedUrl.origin !== parsed.origin) {
    return { ok: false, error: 'ssrf_blocked_origin_mismatch' };
  }

  return { ok: true, baseUrl: parsed.origin, isLoopback: false };
}

/**
 * Fail-closed client rate-limit key extraction aligned with `server/app.ts:extractTrustedClientIp`.
 * Never trusts client-spoofable proxy headers (`CF-Connecting-IP`, `X-Forwarded-For`, `X-Real-IP`)
 * unless an explicit trusted-proxy flag (`ECBYTS_TRUST_PROXY=1`/`true`, `ECBYTS_TRUST_CF_PROXY=1`)
 * or Vercel Serverless edge runtime (`VERCEL=1`) is active.
 */
export function extractClientRateKey(
  request: Request,
  env?: Record<string, string | undefined>,
): string {
  const sourceEnv: Record<string, string | undefined> =
    env !== undefined ? env : (process.env as Record<string, string | undefined>);

  const isVercel = sourceEnv['VERCEL'] === '1';
  const trustProxy =
    sourceEnv['ECBYTS_TRUST_PROXY'] === '1' ||
    sourceEnv['ECBYTS_TRUST_PROXY'] === 'true' ||
    sourceEnv['ECBYTS_TRUST_CF_PROXY'] === '1';

  if (trustProxy) {
    const cfIp = request.headers.get('cf-connecting-ip')?.trim() ?? '';
    if (TRUSTED_IP_LITERAL_RE.test(cfIp)) {
      return cfIp;
    }
  }

  if (isVercel) {
    const vercelRealIp = request.headers.get('x-real-ip')?.trim() ?? '';
    if (TRUSTED_IP_LITERAL_RE.test(vercelRealIp)) {
      return vercelRealIp;
    }
  }

  if (trustProxy || isVercel) {
    const forwarded = request.headers.get('x-forwarded-for');
    if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
      const first = forwarded.split(',')[0]?.trim() ?? '';
      if (TRUSTED_IP_LITERAL_RE.test(first)) {
        return first;
      }
    }
    const realIp = request.headers.get('x-real-ip')?.trim() ?? '';
    if (TRUSTED_IP_LITERAL_RE.test(realIp)) {
      return realIp;
    }
  }

  // Socket IP injected strictly by server/index.ts after stripping client headers.
  const socketIp = request.headers.get('x-ecbyts-socket-ip')?.trim() ?? '';
  if (TRUSTED_IP_LITERAL_RE.test(socketIp)) {
    return socketIp;
  }

  return 'local-unknown';
}

function checkAndRecordChatRateLimit(clientKey: string, nowMs: number): {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
} {
  if (CHAT_RATE_LIMIT_MAP.size >= MAX_RATE_LIMIT_ENTRIES) {
    for (const [k, bucket] of CHAT_RATE_LIMIT_MAP.entries()) {
      if (nowMs - bucket.windowStartMs >= ECBT_SMALL_CHAT_RATE_WINDOW_MS) {
        CHAT_RATE_LIMIT_MAP.delete(k);
      }
    }
    if (CHAT_RATE_LIMIT_MAP.size >= MAX_RATE_LIMIT_ENTRIES) {
      const oldestKey = CHAT_RATE_LIMIT_MAP.keys().next().value;
      if (typeof oldestKey === 'string') {
        CHAT_RATE_LIMIT_MAP.delete(oldestKey);
      }
    }
  }

  const existing = CHAT_RATE_LIMIT_MAP.get(clientKey);
  if (existing === undefined || nowMs - existing.windowStartMs >= ECBT_SMALL_CHAT_RATE_WINDOW_MS) {
    CHAT_RATE_LIMIT_MAP.set(clientKey, { count: 1, windowStartMs: nowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (existing.count >= ECBT_SMALL_CHAT_RATE_MAX_REQUESTS) {
    const remainingMs = Math.max(
      1000,
      ECBT_SMALL_CHAT_RATE_WINDOW_MS - (nowMs - existing.windowStartMs),
    );
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function sanitizeEcbtMeta(raw: unknown): Readonly<Record<string, string | number | boolean | null>> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return Object.freeze({});
  }
  const out: Record<string, string | number | boolean | null> = {};
  const rec = raw as Record<string, unknown>;
  let count = 0;
  for (const key of Object.getOwnPropertyNames(rec)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    if (count >= 16) {
      break;
    }
    const val = rec[key];
    if (
      typeof val === 'string' ||
      (typeof val === 'number' && Number.isFinite(val)) ||
      typeof val === 'boolean' ||
      val === null
    ) {
      out[key] = typeof val === 'string' ? val.slice(0, 160) : val;
      count += 1;
    }
  }
  return Object.freeze(out);
}

/**
 * Probes local `ecbt-small` server health (`/health`) with a 2500ms timeout.
 * Never leaks internal errors or stack traces; returns 200 with `available: false` when offline.
 */
export async function handleEcbtSmallHealthRequest(
  env?: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  const resolved = resolveSafeLocalLlmBaseUrl(env);
  if (!resolved.ok) {
    return buildJsonResponse(
      {
        ok: false,
        available: false,
        error: resolved.error,
        costBrl: 0,
      },
      400,
    );
  }

  const endpointHint = resolved.isLoopback ? 'local-loopback' : 'configured-origin';
  const activeFetch = fetchImpl ?? globalThis.fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, ECBT_SMALL_HEALTH_TIMEOUT_MS);

  try {
    const upstream = await activeFetch(`${resolved.baseUrl}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return buildJsonResponse(
        {
          ok: true,
          available: false,
          activeModel: null,
          device: null,
          vcmLoaded: false,
          merkleRoot16: null,
          costBrl: 0,
          endpointHint,
        },
        200,
      );
    }

    const rawData: unknown = await upstream.json();
    const data =
      typeof rawData === 'object' && rawData !== null && !Array.isArray(rawData)
        ? (rawData as Record<string, unknown>)
        : {};

    const vcmRaw = data['vcm'];
    const vcmObj =
      typeof vcmRaw === 'object' && vcmRaw !== null && !Array.isArray(vcmRaw)
        ? (vcmRaw as Record<string, unknown>)
        : null;

    const available = data['status'] === 'ok' && data['serving_ready'] !== false;
    const activeModel =
      typeof data['active_model'] === 'string' ? data['active_model'].slice(0, 80) : null;
    const device = typeof data['device'] === 'string' ? data['device'].slice(0, 32) : null;
    const vcmLoaded = vcmObj !== null && vcmObj['loaded'] === true;
    const merkleRoot16 =
      vcmObj !== null && typeof vcmObj['merkle_root_16'] === 'string'
        ? vcmObj['merkle_root_16'].slice(0, 32)
        : null;

    return buildJsonResponse(
      {
        ok: true,
        available,
        activeModel,
        device,
        vcmLoaded,
        merkleRoot16,
        costBrl: 0,
        endpointHint,
      },
      200,
    );
  } catch {
    return buildJsonResponse(
      {
        ok: true,
        available: false,
        activeModel: null,
        device: null,
        vcmLoaded: false,
        merkleRoot16: null,
        costBrl: 0,
        endpointHint,
      },
      200,
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Proxies a strictly validated, rate-limited chat completion request to local `ecbt-small` (:8091).
 * Enforces:
 * - SSRF guard via `resolveSafeLocalLlmBaseUrl`
 * - Per-IP rate limit (30 req/min -> 429)
 * - Body size & message caps (max 12 messages, <= 12000 total chars, max_tokens 16..512, temperature 0..1)
 * - Clean `503 { ok: false, available: false, error: 'ecbt_small_offline' }` when local server is stopped.
 */
export async function handleEcbtSmallChatRequest(
  request: Request,
  env?: Record<string, string | undefined>,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  if (request.method.toUpperCase() !== 'POST') {
    return buildJsonResponse(
      { ok: false, error: 'method_not_allowed', costBrl: 0 },
      405,
      { Allow: 'POST' },
    );
  }

  const clientKey = extractClientRateKey(request, env);
  const rate = checkAndRecordChatRateLimit(clientKey, Date.now());
  if (!rate.allowed) {
    return buildJsonResponse(
      {
        ok: false,
        error: 'rate_limit_exceeded',
        retryAfterSeconds: rate.retryAfterSeconds,
        costBrl: 0,
      },
      429,
      { 'Retry-After': String(rate.retryAfterSeconds) },
    );
  }

  const resolved = resolveSafeLocalLlmBaseUrl(env);
  if (!resolved.ok) {
    return buildJsonResponse(
      { ok: false, available: false, error: resolved.error, costBrl: 0 },
      400,
    );
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return buildJsonResponse({ ok: false, error: 'invalid_request_body', costBrl: 0 }, 400);
  }

  if (rawBodyText.trim().length === 0) {
    return buildJsonResponse({ ok: false, error: 'empty_request_body', costBrl: 0 }, 400);
  }

  if (new TextEncoder().encode(rawBodyText).byteLength > ECBT_SMALL_CHAT_MAX_BODY_BYTES) {
    return buildJsonResponse({ ok: false, error: 'payload_too_large', costBrl: 0 }, 400);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBodyText) as unknown;
  } catch {
    return buildJsonResponse({ ok: false, error: 'malformed_json', costBrl: 0 }, 400);
  }

  if (typeof parsedBody !== 'object' || parsedBody === null || Array.isArray(parsedBody)) {
    return buildJsonResponse({ ok: false, error: 'invalid_json_object', costBrl: 0 }, 400);
  }

  const bodyRec = parsedBody as Record<string, unknown>;
  const rawMessages = bodyRec['messages'];
  if (
    !Array.isArray(rawMessages) ||
    rawMessages.length === 0 ||
    rawMessages.length > ECBT_SMALL_CHAT_MAX_MESSAGES
  ) {
    return buildJsonResponse({ ok: false, error: 'invalid_messages_count', costBrl: 0 }, 400);
  }

  const sanitizedMessages: Array<{ readonly role: string; readonly content: string }> = [];
  let totalChars = 0;

  for (const msg of rawMessages) {
    if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) {
      return buildJsonResponse({ ok: false, error: 'invalid_message_item', costBrl: 0 }, 400);
    }
    const mRec = msg as Record<string, unknown>;
    const role = typeof mRec['role'] === 'string' ? mRec['role'].trim() : '';
    const content = typeof mRec['content'] === 'string' ? mRec['content'] : '';
    if (!ALLOWED_ROLES.has(role) || content.trim().length === 0) {
      return buildJsonResponse({ ok: false, error: 'invalid_message_fields', costBrl: 0 }, 400);
    }
    totalChars += content.length;
    if (totalChars > ECBT_SMALL_CHAT_MAX_TOTAL_CHARS) {
      return buildJsonResponse({ ok: false, error: 'messages_exceed_char_limit', costBrl: 0 }, 400);
    }
    sanitizedMessages.push({ role, content });
  }

  const rawModel = typeof bodyRec['model'] === 'string' ? bodyRec['model'].trim() : '';
  const model = SAFE_MODEL_NAME_RE.test(rawModel) ? rawModel : DEFAULT_LOCAL_LLM_MODEL;

  const rawMaxTokens = bodyRec['max_tokens'];
  const clampedMaxTokens =
    typeof rawMaxTokens === 'number' && Number.isFinite(rawMaxTokens)
      ? Math.min(
          ECBT_SMALL_CHAT_MAX_TOKENS,
          Math.max(ECBT_SMALL_CHAT_MIN_TOKENS, Math.round(rawMaxTokens)),
        )
      : 180;

  const rawTemp = bodyRec['temperature'];
  const clampedTemperature =
    typeof rawTemp === 'number' && Number.isFinite(rawTemp)
      ? Math.min(1, Math.max(0, Math.round(rawTemp * 1000) / 1000))
      : 0.1;

  const forwardPayload = {
    model,
    messages: sanitizedMessages,
    max_tokens: clampedMaxTokens,
    temperature: clampedTemperature,
  };

  const activeFetch = fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, ECBT_SMALL_CHAT_TIMEOUT_MS);

  try {
    const upstream = await activeFetch(`${resolved.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(forwardPayload),
      redirect: 'error',
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return buildJsonResponse(
        {
          ok: false,
          available: false,
          error: 'ecbt_small_offline',
          costBrl: 0,
        },
        503,
      );
    }

    const rawUpstream: unknown = await upstream.json();
    const upRec =
      typeof rawUpstream === 'object' && rawUpstream !== null && !Array.isArray(rawUpstream)
        ? (rawUpstream as Record<string, unknown>)
        : {};

    const choices = Array.isArray(upRec['choices']) ? upRec['choices'] : [];
    const firstChoice = choices[0];
    const firstRec =
      typeof firstChoice === 'object' && firstChoice !== null && !Array.isArray(firstChoice)
        ? (firstChoice as Record<string, unknown>)
        : null;
    const messageRaw = firstRec !== null ? firstRec['message'] : null;
    const messageRec =
      typeof messageRaw === 'object' && messageRaw !== null && !Array.isArray(messageRaw)
        ? (messageRaw as Record<string, unknown>)
        : null;
    const text =
      messageRec !== null && typeof messageRec['content'] === 'string'
        ? messageRec['content'].trim()
        : '';

    const usageRaw = upRec['usage'];
    const usageRec =
      typeof usageRaw === 'object' && usageRaw !== null && !Array.isArray(usageRaw)
        ? (usageRaw as Record<string, unknown>)
        : null;
    const tokens =
      usageRec !== null &&
      typeof usageRec['completion_tokens'] === 'number' &&
      Number.isFinite(usageRec['completion_tokens'])
        ? Math.max(0, Math.round(usageRec['completion_tokens']))
        : 0;

    const responseModel =
      typeof upRec['model'] === 'string' && SAFE_MODEL_NAME_RE.test(upRec['model'])
        ? upRec['model']
        : model;

    return buildJsonResponse(
      {
        ok: true,
        model: responseModel,
        text,
        tokens,
        ecbtMeta: sanitizeEcbtMeta(upRec['ecbt_meta']),
        costBrl: 0,
      },
      200,
    );
  } catch {
    return buildJsonResponse(
      {
        ok: false,
        available: false,
        error: 'ecbt_small_offline',
        costBrl: 0,
      },
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}
