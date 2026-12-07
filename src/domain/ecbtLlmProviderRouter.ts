// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-076).

/**
 * Provider-agnostic LLM routing engine for ecbyts-zero with:
 *  1. First-class prioritization of the proprietary ECBT model (`ecbt_proprietary`)
 *     when enabled, healthy, policy-compliant, and preferred by the organization.
 *  2. Strict integer micro-USD daily budget enforcement (`BigInt` exact arithmetic,
 *     conservative ceiling rounding, zero floating-point drift).
 *  3. Privacy & Zero Data Retention (ZDR) guardrails — mandatory ZDR enforcement
 *     for `'restricted_client'` payloads and context-window capacity filtering.
 *  4. Deterministic transient-failure fallback execution (`408`/`429`/`5xx`/timeout)
 *     recording every failed attempt in `fallbackAttempts[]`.
 *  5. Cryptographically verifiable `MlProvenanceRecord` emission via Web Crypto
 *     (`globalThis.crypto.subtle`) and RFC 8785 JCS canonicalization, ready to
 *     embed into `.ecbt` v2 envelopes and ISO 14021 self-declaration reports.
 *
 * Pure Web-standard runtime (zero Node-only imports, zero embedded API keys).
 */

import { jcsCanonicalize } from './custodyV2.ts';

export const ML_PROVENANCE_SCHEMA_VERSION = 'ecbt.ml-provenance/1.0.0' as const;

export const LLM_PROVIDER_IDS = [
  'ecbt_proprietary',
  'anthropic_claude',
  'openai_gpt',
  'google_gemini',
  'deepseek_api',
  'openrouter_gateway',
  'local_ollama',
] as const;

export type LlmProviderId = (typeof LLM_PROVIDER_IDS)[number];

export const LLM_TASK_TIERS = [
  'fast_extraction',
  'technical_reasoning',
  'formal_audit_assist',
] as const;

export type LlmTaskTier = (typeof LLM_TASK_TIERS)[number];

export const LLM_DATA_CLASSIFICATIONS = [
  'public',
  'internal',
  'restricted_client',
] as const;

export type LlmDataClassification = (typeof LLM_DATA_CLASSIFICATIONS)[number];

export interface LlmProviderEndpointSpec {
  readonly providerId: LlmProviderId;
  readonly modelId: string;
  readonly modelVersion?: string | undefined;
  readonly enabled: boolean;
  readonly healthy: boolean;
  readonly priorityRank: number;
  readonly inputCostPer1MTokensMicroUsd: number;
  readonly outputCostPer1MTokensMicroUsd: number;
  readonly maxContextTokens: number;
  readonly supportsZeroDataRetention: boolean;
  readonly allowedDataClassifications: readonly LlmDataClassification[];
  readonly supportedTaskTiers?: readonly LlmTaskTier[] | undefined;
  readonly displayName?: string | undefined;
}

export interface OrgDailyBudgetState {
  readonly dailyBudgetMicroUsd: number;
  readonly spentTodayMicroUsd: number;
}

export interface LlmRouteRequest {
  readonly organizationId: string;
  readonly taskTier: LlmTaskTier;
  readonly estimatedInputTokens: number;
  readonly estimatedOutputTokens: number;
  readonly dataClassification: LlmDataClassification;
  readonly preferEcbtProprietary: boolean;
  readonly orgBudgetState: OrgDailyBudgetState;
  readonly requireZeroDataRetention?: boolean | undefined;
}

export interface TokenCostCalculationInput {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly inputCostPer1MTokensMicroUsd: number;
  readonly outputCostPer1MTokensMicroUsd: number;
}

export type ProviderRejectionReason =
  | 'PROVIDER_DISABLED'
  | 'PROVIDER_UNHEALTHY'
  | 'TASK_TIER_UNSUPPORTED'
  | 'DATA_CLASSIFICATION_FORBIDDEN'
  | 'ZERO_DATA_RETENTION_REQUIRED'
  | 'CONTEXT_WINDOW_EXCEEDED'
  | 'DAILY_BUDGET_EXCEEDED';

export interface RejectedLlmProvider {
  readonly providerId: LlmProviderId;
  readonly modelId: string;
  readonly reasons: readonly ProviderRejectionReason[];
  readonly estimatedCallMicroUsd: number | null;
}

export interface LlmPlannedProviderCandidate {
  readonly provider: LlmProviderEndpointSpec;
  readonly estimatedCallMicroUsd: number;
  readonly projectedDailySpentMicroUsd: number;
  readonly remainingBudgetAfterCallMicroUsd: number;
  readonly ecbtPriorityApplied: boolean;
}

export type LlmRouteDecisionReasonCode =
  | 'ROUTE_SELECTED_ECBT_PROPRIETARY'
  | 'ROUTE_SELECTED_CONFIGURED_PROVIDER'
  | 'DAILY_BUDGET_EXCEEDED'
  | 'NO_ELIGIBLE_PROVIDER';

export type LlmRoutePlan =
  | {
      readonly allowed: true;
      readonly reasonCode:
        | 'ROUTE_SELECTED_ECBT_PROPRIETARY'
        | 'ROUTE_SELECTED_CONFIGURED_PROVIDER';
      readonly organizationId: string;
      readonly taskTier: LlmTaskTier;
      readonly dataClassification: LlmDataClassification;
      readonly requireZeroDataRetention: boolean;
      readonly totalEstimatedTokens: number;
      readonly selectedProvider: LlmProviderEndpointSpec;
      readonly selectedEstimatedCallMicroUsd: number;
      readonly fallbackProviders: readonly LlmProviderEndpointSpec[];
      readonly orderedCandidates: readonly LlmPlannedProviderCandidate[];
      readonly rejectedProviders: readonly RejectedLlmProvider[];
      readonly budgetSnapshot: {
        readonly dailyBudgetMicroUsd: number;
        readonly spentTodayMicroUsd: number;
        readonly remainingBudgetMicroUsd: number;
        readonly projectedSpentMicroUsd: number;
      };
    }
  | {
      readonly allowed: false;
      readonly reasonCode: 'DAILY_BUDGET_EXCEEDED' | 'NO_ELIGIBLE_PROVIDER';
      readonly organizationId: string;
      readonly taskTier: LlmTaskTier;
      readonly dataClassification: LlmDataClassification;
      readonly requireZeroDataRetention: boolean;
      readonly totalEstimatedTokens: number;
      readonly selectedProvider: null;
      readonly selectedEstimatedCallMicroUsd: null;
      readonly fallbackProviders: readonly [];
      readonly orderedCandidates: readonly [];
      readonly rejectedProviders: readonly RejectedLlmProvider[];
      readonly budgetSnapshot: {
        readonly dailyBudgetMicroUsd: number;
        readonly spentTodayMicroUsd: number;
        readonly remainingBudgetMicroUsd: number;
        readonly projectedSpentMicroUsd: null;
      };
    };

export interface LlmPromptMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface LlmPromptPayload {
  readonly systemPrompt?: string | undefined;
  readonly userPrompt: string;
  readonly messages?: readonly LlmPromptMessage[] | undefined;
  readonly temperature?: number | undefined;
  readonly maxOutputTokens?: number | undefined;
  readonly responseFormat?: 'text' | 'json_object' | undefined;
  readonly metadata?: Readonly<Record<string, string | number | boolean>> | undefined;
}

export interface LlmTransportInvocationResult {
  readonly text: string;
  readonly actualInputTokens: number;
  readonly actualOutputTokens: number;
  readonly latencyMs: number;
  readonly modelVersion?: string | undefined;
  readonly providerRequestId?: string | undefined;
}

export interface LlmProviderTransportPort {
  invoke(
    provider: LlmProviderEndpointSpec,
    promptPayload: LlmPromptPayload,
  ): Promise<LlmTransportInvocationResult>;
}

export interface LlmFallbackAttemptRecord {
  readonly attemptIndex: number;
  readonly providerId: LlmProviderId;
  readonly modelId: string;
  readonly modelVersion: string;
  readonly errorCode: string;
  readonly errorMessage: string;
  readonly httpStatus: number | null;
  readonly transient: boolean;
  readonly failedAtIso: string;
}

export interface MlProvenanceRecord {
  readonly schemaVersion: typeof ML_PROVENANCE_SCHEMA_VERSION;
  readonly provenanceId: string;
  readonly organizationId: string;
  readonly taskTier: LlmTaskTier;
  readonly dataClassification: LlmDataClassification;
  readonly providerId: LlmProviderId;
  readonly modelId: string;
  readonly modelVersion: string;
  readonly promptSha256: string;
  readonly responseSha256: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly actualCostMicroUsd: number;
  readonly latencyMs: number;
  readonly usedFallback: boolean;
  readonly fallbackAttemptCount: number;
  readonly fallbackAttempts: readonly LlmFallbackAttemptRecord[];
  readonly zeroDataRetentionApplied: boolean;
  readonly executedAtIso: string;
  readonly provenanceDigestSha256: string;
}

export interface ExecuteRoutedLlmOptions {
  readonly executedAtIso?: string | undefined;
  readonly provenanceIdOverride?: string | undefined;
  readonly maxFallbackAttempts?: number | undefined;
}

export type RoutedLlmCallReasonCode =
  | 'EXECUTED_PRIMARY'
  | 'EXECUTED_WITH_FALLBACK'
  | 'DAILY_BUDGET_EXCEEDED'
  | 'NO_ELIGIBLE_PROVIDER'
  | 'NON_TRANSIENT_PROVIDER_ERROR'
  | 'ALL_PROVIDERS_FAILED_TRANSIENT';

export type RoutedLlmCallResult =
  | {
      readonly ok: true;
      readonly reasonCode: 'EXECUTED_PRIMARY' | 'EXECUTED_WITH_FALLBACK';
      readonly routePlan: Extract<LlmRoutePlan, { readonly allowed: true }>;
      readonly executedProvider: LlmProviderEndpointSpec;
      readonly responseText: string;
      readonly mlProvenance: MlProvenanceRecord;
      readonly fallbackAttempts: readonly LlmFallbackAttemptRecord[];
      readonly updatedOrgBudgetState: OrgDailyBudgetState;
      readonly budgetOverrunByActualTokens: boolean;
      readonly overrunMicroUsd: number;
    }
  | {
      readonly ok: false;
      readonly reasonCode:
        | 'DAILY_BUDGET_EXCEEDED'
        | 'NO_ELIGIBLE_PROVIDER'
        | 'NON_TRANSIENT_PROVIDER_ERROR'
        | 'ALL_PROVIDERS_FAILED_TRANSIENT';
      readonly routePlan: LlmRoutePlan;
      readonly executedProvider: null;
      readonly responseText: null;
      readonly mlProvenance: null;
      readonly fallbackAttempts: readonly LlmFallbackAttemptRecord[];
      readonly updatedOrgBudgetState: OrgDailyBudgetState;
      readonly errorMessage: string;
    };

export interface ClassifiedTransportError {
  readonly transient: boolean;
  readonly httpStatus: number | null;
  readonly errorCode: string;
  readonly errorMessage: string;
}

export interface MlProvenanceVerificationResult {
  readonly valid: boolean;
  readonly expectedDigestSha256: string;
  readonly recordedDigestSha256: string;
  readonly errors: readonly string[];
}

export type LlmRouterErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_ROUTE_REQUEST'
  | 'INVALID_PROVIDER_SPEC'
  | 'INVALID_TOKEN_COST_INPUT'
  | 'INVALID_PROMPT_PAYLOAD'
  | 'INVALID_TIMESTAMP_ISO'
  | 'INVALID_TRANSPORT_RESPONSE'
  | 'COST_OVERFLOW';

export class LlmRouterError extends Error {
  readonly code: LlmRouterErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: LlmRouterErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'LlmRouterError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

export interface LlmTransportErrorOptions {
  readonly httpStatus?: number | undefined;
  readonly code?: string | undefined;
  readonly transient?: boolean | undefined;
  readonly retryAfterMs?: number | undefined;
}

export class LlmTransportError extends Error {
  readonly httpStatus: number | null;
  readonly code: string;
  readonly transient: boolean | undefined;
  readonly retryAfterMs: number | null;

  constructor(message: string, options: LlmTransportErrorOptions = {}) {
    super(message);
    this.name = 'LlmTransportError';
    this.httpStatus =
      typeof options.httpStatus === 'number' && Number.isSafeInteger(options.httpStatus)
        ? options.httpStatus
        : null;
    this.code =
      typeof options.code === 'string' && options.code.trim().length > 0
        ? options.code.trim()
        : this.httpStatus !== null
          ? `HTTP_${this.httpStatus}`
          : 'TRANSPORT_ERROR';
    this.transient = options.transient;
    this.retryAfterMs =
      typeof options.retryAfterMs === 'number' &&
      Number.isFinite(options.retryAfterMs) &&
      options.retryAfterMs >= 0
        ? options.retryAfterMs
        : null;
  }
}

const ONE_MILLION_BIGINT = 1_000_000n;
const ONE_MILLION_MINUS_ONE_BIGINT = 999_999n;
const MAX_SAFE_INTEGER_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

const PROVIDER_ID_SET: ReadonlySet<string> = new Set<string>(LLM_PROVIDER_IDS);
const TASK_TIER_SET: ReadonlySet<string> = new Set<string>(LLM_TASK_TIERS);
const DATA_CLASSIFICATION_SET: ReadonlySet<string> = new Set<string>(LLM_DATA_CLASSIFICATIONS);

const TRANSIENT_HTTP_STATUSES: ReadonlySet<number> = new Set<number>([
  408, 425, 429, 500, 502, 503, 504, 520, 522, 524, 529,
]);

const NON_TRANSIENT_HTTP_STATUSES: ReadonlySet<number> = new Set<number>([
  400, 401, 402, 403, 404, 405, 413, 415, 422,
]);

const TRANSIENT_ERROR_CODES: ReadonlySet<string> = new Set<string>([
  'ETIMEDOUT',
  'ECONNRESET',
  'ECONNREFUSED',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'RATE_LIMITED',
  'TOO_MANY_REQUESTS',
  'SERVICE_UNAVAILABLE',
  'GATEWAY_TIMEOUT',
  'BAD_GATEWAY',
  'TIMEOUT',
  'OVERLOADED',
  'ABORTERROR',
  'TIMEOUTERROR',
]);

const TRANSIENT_MESSAGE_RE =
  /\b(?:408|425|429|500|502|503|504|529)\b|rate[\s_-]*limit|too many requests|service unavailable|temporarily unavailable|overloaded|timed?\s*out|timeout|connection reset|network error|bad gateway|gateway timeout/i;

const SHA256_LOWER_HEX_RE = /^[0-9a-f]{64}$/;
const STRICT_ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|([+-])(\d{2}):(\d{2}))$/;

const SECRET_BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]{6,}\b/gi;
const SECRET_API_KEY_PARAM_RE = /\b(api[_-]?key|token|secret|authorization)\s*[:=]\s*[^\s,;]{6,}/gi;

function compareAsciiLex(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function daysInCalendarMonth(year: number, month: number): number {
  if (month === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

function validateStrictIsoTimestamp(rawIso: string, fieldName: string): string {
  if (typeof rawIso !== 'string') {
    throw new LlmRouterError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" must be a strict ISO-8601 timestamp string.`,
      { field: fieldName },
    );
  }
  const trimmed = rawIso.trim();
  const match = STRICT_ISO_TIMESTAMP_RE.exec(trimmed);
  if (match === null) {
    throw new LlmRouterError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" must match strict ISO-8601 format with "Z" or explicit timezone offset.`,
      { field: fieldName },
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const offsetHourRaw = match[9];
  const offsetMinuteRaw = match[10];

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    !Number.isFinite(second) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInCalendarMonth(year, month) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    throw new LlmRouterError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" contains an out-of-range calendar date or clock value.`,
      { field: fieldName },
    );
  }

  if (offsetHourRaw !== undefined && offsetMinuteRaw !== undefined) {
    const offsetHour = Number(offsetHourRaw);
    const offsetMinute = Number(offsetMinuteRaw);
    if (offsetHour > 23 || offsetMinute > 59) {
      throw new LlmRouterError(
        'INVALID_TIMESTAMP_ISO',
        `Field "${fieldName}" contains an invalid timezone offset.`,
        { field: fieldName },
      );
    }
  }

  if (!Number.isFinite(Date.parse(trimmed))) {
    throw new LlmRouterError(
      'INVALID_TIMESTAMP_ISO',
      `Field "${fieldName}" could not be parsed as a valid timestamp.`,
      { field: fieldName },
    );
  }

  return trimmed;
}

function requireNonNegativeSafeInteger(
  value: number,
  fieldName: string,
  errorCode: LlmRouterErrorCode,
): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new LlmRouterError(
      errorCode,
      `Field "${fieldName}" must be a non-negative safe integer.`,
      { field: fieldName, value },
    );
  }
  return value;
}

function encodeBytesToLowerHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte !== undefined) {
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

function sanitizeErrorMessage(rawMessage: string): string {
  const redacted = rawMessage
    .replace(SECRET_BEARER_RE, 'Bearer [REDACTED]')
    .replace(SECRET_API_KEY_PARAM_RE, '$1=[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim();
  if (redacted.length <= 512) {
    return redacted.length > 0 ? redacted : 'Unspecified provider transport error.';
  }
  return `${redacted.slice(0, 509)}...`;
}

function resolveModelVersion(
  provider: LlmProviderEndpointSpec,
  invocationVersion?: string | undefined,
): string {
  if (typeof invocationVersion === 'string' && invocationVersion.trim().length > 0) {
    return invocationVersion.trim();
  }
  if (typeof provider.modelVersion === 'string' && provider.modelVersion.trim().length > 0) {
    return provider.modelVersion.trim();
  }
  return provider.modelId.trim();
}

function validateRouteRequest(request: LlmRouteRequest): {
  readonly organizationId: string;
  readonly totalEstimatedTokens: number;
  readonly effectiveRequireZeroDataRetention: boolean;
} {
  if (typeof request.organizationId !== 'string' || request.organizationId.trim().length === 0) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      'Field "organizationId" must be a non-empty string.',
    );
  }
  if (!TASK_TIER_SET.has(request.taskTier)) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      `Unsupported taskTier "${String(request.taskTier)}".`,
      { taskTier: request.taskTier },
    );
  }
  if (!DATA_CLASSIFICATION_SET.has(request.dataClassification)) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      `Unsupported dataClassification "${String(request.dataClassification)}".`,
      { dataClassification: request.dataClassification },
    );
  }
  const estimatedInput = requireNonNegativeSafeInteger(
    request.estimatedInputTokens,
    'estimatedInputTokens',
    'INVALID_ROUTE_REQUEST',
  );
  const estimatedOutput = requireNonNegativeSafeInteger(
    request.estimatedOutputTokens,
    'estimatedOutputTokens',
    'INVALID_ROUTE_REQUEST',
  );
  const totalEstimatedBig = BigInt(estimatedInput) + BigInt(estimatedOutput);
  if (totalEstimatedBig > MAX_SAFE_INTEGER_BIGINT) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      'Combined estimatedInputTokens + estimatedOutputTokens exceeds safe integer bounds.',
    );
  }
  if (request.orgBudgetState === null || typeof request.orgBudgetState !== 'object') {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      'Field "orgBudgetState" must be a valid budget object.',
    );
  }
  requireNonNegativeSafeInteger(
    request.orgBudgetState.dailyBudgetMicroUsd,
    'orgBudgetState.dailyBudgetMicroUsd',
    'INVALID_ROUTE_REQUEST',
  );
  requireNonNegativeSafeInteger(
    request.orgBudgetState.spentTodayMicroUsd,
    'orgBudgetState.spentTodayMicroUsd',
    'INVALID_ROUTE_REQUEST',
  );

  // Restricted client payloads ALWAYS enforce Zero Data Retention regardless of optional flag.
  const effectiveRequireZeroDataRetention =
    request.dataClassification === 'restricted_client' ||
    request.requireZeroDataRetention === true;

  return {
    organizationId: request.organizationId.trim(),
    totalEstimatedTokens: Number(totalEstimatedBig),
    effectiveRequireZeroDataRetention,
  };
}

function validateProviderSpec(spec: LlmProviderEndpointSpec, index: number): void {
  if (!PROVIDER_ID_SET.has(spec.providerId)) {
    throw new LlmRouterError(
      'INVALID_PROVIDER_SPEC',
      `Provider at index ${index} has unsupported providerId "${String(spec.providerId)}".`,
      { index, providerId: spec.providerId },
    );
  }
  if (typeof spec.modelId !== 'string' || spec.modelId.trim().length === 0) {
    throw new LlmRouterError(
      'INVALID_PROVIDER_SPEC',
      `Provider "${spec.providerId}" at index ${index} must define a non-empty modelId.`,
      { index, providerId: spec.providerId },
    );
  }
  if (typeof spec.priorityRank !== 'number' || !Number.isFinite(spec.priorityRank)) {
    throw new LlmRouterError(
      'INVALID_PROVIDER_SPEC',
      `Provider "${spec.providerId}/${spec.modelId}" must define a finite priorityRank.`,
      { index, providerId: spec.providerId, modelId: spec.modelId },
    );
  }
  requireNonNegativeSafeInteger(
    spec.inputCostPer1MTokensMicroUsd,
    `providers[${index}].inputCostPer1MTokensMicroUsd`,
    'INVALID_PROVIDER_SPEC',
  );
  requireNonNegativeSafeInteger(
    spec.outputCostPer1MTokensMicroUsd,
    `providers[${index}].outputCostPer1MTokensMicroUsd`,
    'INVALID_PROVIDER_SPEC',
  );
  requireNonNegativeSafeInteger(
    spec.maxContextTokens,
    `providers[${index}].maxContextTokens`,
    'INVALID_PROVIDER_SPEC',
  );
  if (!Array.isArray(spec.allowedDataClassifications)) {
    throw new LlmRouterError(
      'INVALID_PROVIDER_SPEC',
      `Provider "${spec.providerId}/${spec.modelId}" must specify allowedDataClassifications[].`,
      { index, providerId: spec.providerId, modelId: spec.modelId },
    );
  }
  for (let i = 0; i < spec.allowedDataClassifications.length; i += 1) {
    const cls = spec.allowedDataClassifications[i];
    if (cls === undefined || !DATA_CLASSIFICATION_SET.has(cls)) {
      throw new LlmRouterError(
        'INVALID_PROVIDER_SPEC',
        `Provider "${spec.providerId}/${spec.modelId}" has invalid data classification "${String(cls)}".`,
        { index, providerId: spec.providerId, modelId: spec.modelId },
      );
    }
  }
  if (spec.supportedTaskTiers !== undefined) {
    if (!Array.isArray(spec.supportedTaskTiers)) {
      throw new LlmRouterError(
        'INVALID_PROVIDER_SPEC',
        `Provider "${spec.providerId}/${spec.modelId}" supportedTaskTiers must be an array when present.`,
        { index, providerId: spec.providerId, modelId: spec.modelId },
      );
    }
    for (let i = 0; i < spec.supportedTaskTiers.length; i += 1) {
      const tier = spec.supportedTaskTiers[i];
      if (tier === undefined || !TASK_TIER_SET.has(tier)) {
        throw new LlmRouterError(
          'INVALID_PROVIDER_SPEC',
          `Provider "${spec.providerId}/${spec.modelId}" has invalid taskTier "${String(tier)}".`,
          { index, providerId: spec.providerId, modelId: spec.modelId },
        );
      }
    }
  }
}

function validatePromptPayload(promptPayload: LlmPromptPayload): void {
  if (promptPayload === null || typeof promptPayload !== 'object') {
    throw new LlmRouterError(
      'INVALID_PROMPT_PAYLOAD',
      'Prompt payload must be a valid object.',
    );
  }
  if (typeof promptPayload.userPrompt !== 'string') {
    throw new LlmRouterError(
      'INVALID_PROMPT_PAYLOAD',
      'Field "promptPayload.userPrompt" must be a string.',
    );
  }
  const hasMessages =
    Array.isArray(promptPayload.messages) && promptPayload.messages.length > 0;
  if (promptPayload.userPrompt.trim().length === 0 && !hasMessages) {
    throw new LlmRouterError(
      'INVALID_PROMPT_PAYLOAD',
      'Prompt payload must provide a non-empty userPrompt or at least one message.',
    );
  }
  if (
    promptPayload.temperature !== undefined &&
    (typeof promptPayload.temperature !== 'number' ||
      !Number.isFinite(promptPayload.temperature) ||
      promptPayload.temperature < 0 ||
      promptPayload.temperature > 2)
  ) {
    throw new LlmRouterError(
      'INVALID_PROMPT_PAYLOAD',
      'Field "promptPayload.temperature" must be a finite number in [0, 2].',
    );
  }
}

function validateTransportInvocationResult(result: LlmTransportInvocationResult): {
  readonly text: string;
  readonly actualInputTokens: number;
  readonly actualOutputTokens: number;
  readonly latencyMs: number;
  readonly modelVersion: string | undefined;
} {
  if (result === null || typeof result !== 'object') {
    throw new LlmRouterError(
      'INVALID_TRANSPORT_RESPONSE',
      'Transport port must resolve to an invocation result object.',
    );
  }
  if (typeof result.text !== 'string') {
    throw new LlmRouterError(
      'INVALID_TRANSPORT_RESPONSE',
      'Transport result field "text" must be a string.',
    );
  }
  const actualInputTokens = requireNonNegativeSafeInteger(
    result.actualInputTokens,
    'actualInputTokens',
    'INVALID_TRANSPORT_RESPONSE',
  );
  const actualOutputTokens = requireNonNegativeSafeInteger(
    result.actualOutputTokens,
    'actualOutputTokens',
    'INVALID_TRANSPORT_RESPONSE',
  );
  if (
    typeof result.latencyMs !== 'number' ||
    !Number.isFinite(result.latencyMs) ||
    result.latencyMs < 0
  ) {
    throw new LlmRouterError(
      'INVALID_TRANSPORT_RESPONSE',
      'Transport result field "latencyMs" must be a finite non-negative number.',
      { latencyMs: result.latencyMs },
    );
  }
  const normalizedLatencyMs = Object.is(result.latencyMs, -0) ? 0 : result.latencyMs;
  return {
    text: result.text,
    actualInputTokens,
    actualOutputTokens,
    latencyMs: normalizedLatencyMs,
    modelVersion: result.modelVersion,
  };
}

/**
 * Computes a lowercase 64-character hexadecimal SHA-256 digest using exclusively
 * the standard Web Crypto API (`globalThis.crypto.subtle`).
 */
export async function computeLlmSha256Hex(utf8Input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) {
    throw new LlmRouterError(
      'WEB_CRYPTO_UNAVAILABLE',
      'Web Crypto API (globalThis.crypto.subtle) is required for SHA-256 provenance digests.',
    );
  }
  const encoded = new TextEncoder().encode(utf8Input);
  const exactBuffer = new ArrayBuffer(encoded.byteLength);
  new Uint8Array(exactBuffer).set(encoded);
  const digestBuffer = await subtle.digest('SHA-256', exactBuffer);
  return encodeBytesToLowerHex(new Uint8Array(digestBuffer));
}

/**
 * Computes a deterministic SHA-256 digest of a structured prompt payload after
 * RFC 8785 JCS canonicalization (property-order invariant).
 */
export async function computePromptPayloadSha256(
  promptPayload: LlmPromptPayload,
): Promise<string> {
  validatePromptPayload(promptPayload);
  return computeLlmSha256Hex(jcsCanonicalize(promptPayload));
}

/**
 * Computes exact integer call cost in micro-USD (1 USD = 1_000_000 micro-USD)
 * using `BigInt` arithmetic with zero floating-point rounding drift.
 *
 * Exact divisible amounts yield their exact integer quotient; non-zero fractional
 * micro-USD remainders round upward (`ceil`) so daily budget ceilings are never
 * silently eroded by sub-micro-USD truncation.
 */
export function calculateCallCostMicroUsd(input: TokenCostCalculationInput): number {
  const inputTokens = requireNonNegativeSafeInteger(
    input.inputTokens,
    'inputTokens',
    'INVALID_TOKEN_COST_INPUT',
  );
  const outputTokens = requireNonNegativeSafeInteger(
    input.outputTokens,
    'outputTokens',
    'INVALID_TOKEN_COST_INPUT',
  );
  const inputRate = requireNonNegativeSafeInteger(
    input.inputCostPer1MTokensMicroUsd,
    'inputCostPer1MTokensMicroUsd',
    'INVALID_TOKEN_COST_INPUT',
  );
  const outputRate = requireNonNegativeSafeInteger(
    input.outputCostPer1MTokensMicroUsd,
    'outputCostPer1MTokensMicroUsd',
    'INVALID_TOKEN_COST_INPUT',
  );

  const numeratorMicroTokenUnits =
    BigInt(inputTokens) * BigInt(inputRate) + BigInt(outputTokens) * BigInt(outputRate);

  if (numeratorMicroTokenUnits === 0n) {
    return 0;
  }

  const ceilingMicroUsd =
    (numeratorMicroTokenUnits + ONE_MILLION_MINUS_ONE_BIGINT) / ONE_MILLION_BIGINT;

  if (ceilingMicroUsd > MAX_SAFE_INTEGER_BIGINT) {
    throw new LlmRouterError(
      'COST_OVERFLOW',
      'Computed micro-USD call cost exceeds Number.MAX_SAFE_INTEGER.',
      { computedMicroUsd: ceilingMicroUsd.toString() },
    );
  }

  return Number(ceilingMicroUsd);
}

/**
 * Classifies a transport error as transient (retryable via fallback provider) or
 * non-transient (fail-fast client/auth/policy error).
 */
export function classifyProviderTransportError(error: unknown): ClassifiedTransportError {
  let explicitTransient: boolean | undefined;
  let httpStatus: number | null = null;
  let rawCode = '';
  let rawName = '';
  let rawMessage = '';

  if (error instanceof LlmTransportError) {
    explicitTransient = error.transient;
    httpStatus = error.httpStatus;
    rawCode = error.code;
    rawName = error.name;
    rawMessage = error.message;
  } else if (error instanceof Error) {
    rawName = error.name;
    rawMessage = error.message;
    const record = error as unknown as Readonly<Record<string, unknown>>;
    if (typeof record['transient'] === 'boolean') {
      explicitTransient = record['transient'];
    }
    const statusCandidate = record['httpStatus'] ?? record['statusCode'] ?? record['status'];
    if (typeof statusCandidate === 'number' && Number.isSafeInteger(statusCandidate)) {
      httpStatus = statusCandidate;
    }
    if (typeof record['code'] === 'string') {
      rawCode = record['code'];
    }
  } else if (typeof error === 'object' && error !== null) {
    const record = error as Readonly<Record<string, unknown>>;
    if (typeof record['transient'] === 'boolean') {
      explicitTransient = record['transient'];
    }
    const statusCandidate = record['httpStatus'] ?? record['statusCode'] ?? record['status'];
    if (typeof statusCandidate === 'number' && Number.isSafeInteger(statusCandidate)) {
      httpStatus = statusCandidate;
    }
    if (typeof record['code'] === 'string') {
      rawCode = record['code'];
    }
    if (typeof record['name'] === 'string') {
      rawName = record['name'];
    }
    if (typeof record['message'] === 'string') {
      rawMessage = record['message'];
    }
  } else if (typeof error === 'string') {
    rawMessage = error;
  }

  const normalizedCode = rawCode.trim().toUpperCase();
  const normalizedName = rawName.trim().toUpperCase();
  const sanitizedMessage = sanitizeErrorMessage(rawMessage);

  let transient = false;
  if (explicitTransient !== undefined) {
    transient = explicitTransient;
  } else if (httpStatus !== null && TRANSIENT_HTTP_STATUSES.has(httpStatus)) {
    transient = true;
  } else if (httpStatus !== null && NON_TRANSIENT_HTTP_STATUSES.has(httpStatus)) {
    transient = false;
  } else if (
    (normalizedCode.length > 0 && TRANSIENT_ERROR_CODES.has(normalizedCode)) ||
    (normalizedName.length > 0 && TRANSIENT_ERROR_CODES.has(normalizedName))
  ) {
    transient = true;
  } else if (TRANSIENT_MESSAGE_RE.test(sanitizedMessage)) {
    transient = true;
  }

  const effectiveCode =
    normalizedCode.length > 0
      ? normalizedCode
      : httpStatus !== null
        ? `HTTP_${httpStatus}`
        : transient
          ? 'TRANSIENT_TRANSPORT_ERROR'
          : 'NON_TRANSIENT_TRANSPORT_ERROR';

  return Object.freeze({
    transient,
    httpStatus,
    errorCode: effectiveCode,
    errorMessage: sanitizedMessage,
  });
}

/**
 * Deterministic LLM route planner enforcing availability, context capacity,
 * data-classification + Zero Data Retention privacy rules, organization daily
 * micro-USD budget ceiling, and proprietary ECBT prioritization.
 */
export function selectLlmRoutePlan(
  request: LlmRouteRequest,
  providers: readonly LlmProviderEndpointSpec[],
): LlmRoutePlan {
  const { organizationId, totalEstimatedTokens, effectiveRequireZeroDataRetention } =
    validateRouteRequest(request);

  if (!Array.isArray(providers)) {
    throw new LlmRouterError('INVALID_PROVIDER_SPEC', 'Parameter "providers" must be an array.');
  }
  for (let i = 0; i < providers.length; i += 1) {
    const spec = providers[i];
    if (spec === undefined) {
      throw new LlmRouterError(
        'INVALID_PROVIDER_SPEC',
        `Provider entry at index ${i} is undefined.`,
      );
    }
    validateProviderSpec(spec, i);
  }

  const dailyBudgetBig = BigInt(request.orgBudgetState.dailyBudgetMicroUsd);
  const spentTodayBig = BigInt(request.orgBudgetState.spentTodayMicroUsd);
  const remainingBudgetMicroUsd =
    dailyBudgetBig > spentTodayBig ? Number(dailyBudgetBig - spentTodayBig) : 0;

  const rejectedProviders: RejectedLlmProvider[] = [];
  const policyEligible: Array<{
    readonly provider: LlmProviderEndpointSpec;
    readonly estimatedCallMicroUsd: number;
  }> = [];

  for (let i = 0; i < providers.length; i += 1) {
    const provider = providers[i];
    if (provider === undefined) {
      continue;
    }

    const reasons: ProviderRejectionReason[] = [];
    if (!provider.enabled) {
      reasons.push('PROVIDER_DISABLED');
    }
    if (!provider.healthy) {
      reasons.push('PROVIDER_UNHEALTHY');
    }
    if (
      provider.supportedTaskTiers !== undefined &&
      !provider.supportedTaskTiers.includes(request.taskTier)
    ) {
      reasons.push('TASK_TIER_UNSUPPORTED');
    }
    if (!provider.allowedDataClassifications.includes(request.dataClassification)) {
      reasons.push('DATA_CLASSIFICATION_FORBIDDEN');
    }
    if (effectiveRequireZeroDataRetention && !provider.supportsZeroDataRetention) {
      reasons.push('ZERO_DATA_RETENTION_REQUIRED');
    }
    if (provider.maxContextTokens < totalEstimatedTokens) {
      reasons.push('CONTEXT_WINDOW_EXCEEDED');
    }

    if (reasons.length > 0) {
      rejectedProviders.push(
        Object.freeze({
          providerId: provider.providerId,
          modelId: provider.modelId,
          reasons: Object.freeze(reasons),
          estimatedCallMicroUsd: null,
        }),
      );
      continue;
    }

    const estimatedCallMicroUsd = calculateCallCostMicroUsd({
      inputTokens: request.estimatedInputTokens,
      outputTokens: request.estimatedOutputTokens,
      inputCostPer1MTokensMicroUsd: provider.inputCostPer1MTokensMicroUsd,
      outputCostPer1MTokensMicroUsd: provider.outputCostPer1MTokensMicroUsd,
    });

    policyEligible.push({ provider, estimatedCallMicroUsd });
  }

  if (policyEligible.length === 0) {
    const blockedPlan: LlmRoutePlan = Object.freeze({
      allowed: false as const,
      reasonCode: 'NO_ELIGIBLE_PROVIDER' as const,
      organizationId,
      taskTier: request.taskTier,
      dataClassification: request.dataClassification,
      requireZeroDataRetention: effectiveRequireZeroDataRetention,
      totalEstimatedTokens,
      selectedProvider: null,
      selectedEstimatedCallMicroUsd: null,
      fallbackProviders: Object.freeze([] as const),
      orderedCandidates: Object.freeze([] as const),
      rejectedProviders: Object.freeze(rejectedProviders),
      budgetSnapshot: Object.freeze({
        dailyBudgetMicroUsd: request.orgBudgetState.dailyBudgetMicroUsd,
        spentTodayMicroUsd: request.orgBudgetState.spentTodayMicroUsd,
        remainingBudgetMicroUsd,
        projectedSpentMicroUsd: null,
      }),
    });
    return blockedPlan;
  }

  const budgetEligible: LlmPlannedProviderCandidate[] = [];

  for (let i = 0; i < policyEligible.length; i += 1) {
    const entry = policyEligible[i];
    if (entry === undefined) {
      continue;
    }
    const projectedSpentBig = spentTodayBig + BigInt(entry.estimatedCallMicroUsd);
    if (projectedSpentBig > dailyBudgetBig) {
      rejectedProviders.push(
        Object.freeze({
          providerId: entry.provider.providerId,
          modelId: entry.provider.modelId,
          reasons: Object.freeze(['DAILY_BUDGET_EXCEEDED'] as const),
          estimatedCallMicroUsd: entry.estimatedCallMicroUsd,
        }),
      );
      continue;
    }
    const remainingAfterBig = dailyBudgetBig - projectedSpentBig;
    budgetEligible.push(
      Object.freeze({
        provider: entry.provider,
        estimatedCallMicroUsd: entry.estimatedCallMicroUsd,
        projectedDailySpentMicroUsd: Number(projectedSpentBig),
        remainingBudgetAfterCallMicroUsd: Number(remainingAfterBig),
        ecbtPriorityApplied:
          request.preferEcbtProprietary && entry.provider.providerId === 'ecbt_proprietary',
      }),
    );
  }

  if (budgetEligible.length === 0) {
    const budgetBlockedPlan: LlmRoutePlan = Object.freeze({
      allowed: false as const,
      reasonCode: 'DAILY_BUDGET_EXCEEDED' as const,
      organizationId,
      taskTier: request.taskTier,
      dataClassification: request.dataClassification,
      requireZeroDataRetention: effectiveRequireZeroDataRetention,
      totalEstimatedTokens,
      selectedProvider: null,
      selectedEstimatedCallMicroUsd: null,
      fallbackProviders: Object.freeze([] as const),
      orderedCandidates: Object.freeze([] as const),
      rejectedProviders: Object.freeze(rejectedProviders),
      budgetSnapshot: Object.freeze({
        dailyBudgetMicroUsd: request.orgBudgetState.dailyBudgetMicroUsd,
        spentTodayMicroUsd: request.orgBudgetState.spentTodayMicroUsd,
        remainingBudgetMicroUsd,
        projectedSpentMicroUsd: null,
      }),
    });
    return budgetBlockedPlan;
  }

  const orderedCandidates = [...budgetEligible].sort((left, right) => {
    if (request.preferEcbtProprietary) {
      const leftIsEcbt = left.provider.providerId === 'ecbt_proprietary';
      const rightIsEcbt = right.provider.providerId === 'ecbt_proprietary';
      if (leftIsEcbt !== rightIsEcbt) {
        return leftIsEcbt ? -1 : 1;
      }
    }
    if (left.provider.priorityRank !== right.provider.priorityRank) {
      return left.provider.priorityRank - right.provider.priorityRank;
    }
    if (left.estimatedCallMicroUsd !== right.estimatedCallMicroUsd) {
      return left.estimatedCallMicroUsd - right.estimatedCallMicroUsd;
    }
    if (left.provider.supportsZeroDataRetention !== right.provider.supportsZeroDataRetention) {
      return left.provider.supportsZeroDataRetention ? -1 : 1;
    }
    const providerCmp = compareAsciiLex(left.provider.providerId, right.provider.providerId);
    if (providerCmp !== 0) {
      return providerCmp;
    }
    return compareAsciiLex(left.provider.modelId, right.provider.modelId);
  });

  const primary = orderedCandidates[0];
  if (primary === undefined) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      'Internal invariant violation: non-empty candidate list had no primary candidate.',
    );
  }

  const fallbackProviders: LlmProviderEndpointSpec[] = [];
  for (let i = 1; i < orderedCandidates.length; i += 1) {
    const candidate = orderedCandidates[i];
    if (candidate !== undefined) {
      fallbackProviders.push(candidate.provider);
    }
  }

  const reasonCode: 'ROUTE_SELECTED_ECBT_PROPRIETARY' | 'ROUTE_SELECTED_CONFIGURED_PROVIDER' =
    primary.provider.providerId === 'ecbt_proprietary'
      ? 'ROUTE_SELECTED_ECBT_PROPRIETARY'
      : 'ROUTE_SELECTED_CONFIGURED_PROVIDER';

  const selectedPlan: LlmRoutePlan = Object.freeze({
    allowed: true as const,
    reasonCode,
    organizationId,
    taskTier: request.taskTier,
    dataClassification: request.dataClassification,
    requireZeroDataRetention: effectiveRequireZeroDataRetention,
    totalEstimatedTokens,
    selectedProvider: primary.provider,
    selectedEstimatedCallMicroUsd: primary.estimatedCallMicroUsd,
    fallbackProviders: Object.freeze(fallbackProviders),
    orderedCandidates: Object.freeze(orderedCandidates),
    rejectedProviders: Object.freeze(rejectedProviders),
    budgetSnapshot: Object.freeze({
      dailyBudgetMicroUsd: request.orgBudgetState.dailyBudgetMicroUsd,
      spentTodayMicroUsd: request.orgBudgetState.spentTodayMicroUsd,
      remainingBudgetMicroUsd,
      projectedSpentMicroUsd: primary.projectedDailySpentMicroUsd,
    }),
  });
  return selectedPlan;
}

function buildCanonicalProvenanceBody(
  record: Omit<MlProvenanceRecord, 'provenanceDigestSha256'>,
): Readonly<Record<string, unknown>> {
  return {
    schemaVersion: record.schemaVersion,
    provenanceId: record.provenanceId,
    organizationId: record.organizationId,
    taskTier: record.taskTier,
    dataClassification: record.dataClassification,
    providerId: record.providerId,
    modelId: record.modelId,
    modelVersion: record.modelVersion,
    promptSha256: record.promptSha256,
    responseSha256: record.responseSha256,
    inputTokens: record.inputTokens,
    outputTokens: record.outputTokens,
    actualCostMicroUsd: record.actualCostMicroUsd,
    latencyMs: record.latencyMs,
    usedFallback: record.usedFallback,
    fallbackAttemptCount: record.fallbackAttemptCount,
    fallbackAttempts: record.fallbackAttempts,
    zeroDataRetentionApplied: record.zeroDataRetentionApplied,
    executedAtIso: record.executedAtIso,
  };
}

/**
 * Executes a routed LLM call using the pluggable `LlmProviderTransportPort`,
 * automatically cascading across eligible fallback providers on transient errors
 * (e.g. HTTP 429/503/timeout) and emitting a cryptographically verifiable
 * `MlProvenanceRecord` suitable for `.ecbt` v2 custody envelopes.
 */
export async function executeRoutedLlmCall(
  request: LlmRouteRequest,
  providers: readonly LlmProviderEndpointSpec[],
  transportPort: LlmProviderTransportPort,
  promptPayload: LlmPromptPayload,
  options: ExecuteRoutedLlmOptions = {},
): Promise<RoutedLlmCallResult> {
  validatePromptPayload(promptPayload);

  if (
    transportPort === null ||
    typeof transportPort !== 'object' ||
    typeof transportPort.invoke !== 'function'
  ) {
    throw new LlmRouterError(
      'INVALID_ROUTE_REQUEST',
      'Parameter "transportPort" must implement invoke(provider, promptPayload).',
    );
  }

  let validatedExecutedAtIso: string | undefined;
  if (options.executedAtIso !== undefined) {
    validatedExecutedAtIso = validateStrictIsoTimestamp(options.executedAtIso, 'executedAtIso');
  }

  let maxFallbacks: number | undefined;
  if (options.maxFallbackAttempts !== undefined) {
    maxFallbacks = requireNonNegativeSafeInteger(
      options.maxFallbackAttempts,
      'options.maxFallbackAttempts',
      'INVALID_ROUTE_REQUEST',
    );
  }

  const routePlan = selectLlmRoutePlan(request, providers);
  const unchangedBudgetState: OrgDailyBudgetState = Object.freeze({
    dailyBudgetMicroUsd: request.orgBudgetState.dailyBudgetMicroUsd,
    spentTodayMicroUsd: request.orgBudgetState.spentTodayMicroUsd,
  });

  if (!routePlan.allowed) {
    const errorMessage =
      routePlan.reasonCode === 'DAILY_BUDGET_EXCEEDED'
        ? `Organization "${routePlan.organizationId}" daily budget ceiling (${routePlan.budgetSnapshot.dailyBudgetMicroUsd} micro-USD) would be exceeded.`
        : `No eligible LLM provider found for organization "${routePlan.organizationId}" (${routePlan.rejectedProviders.length} provider(s) filtered out).`;

    const blockedResult: RoutedLlmCallResult = Object.freeze({
      ok: false as const,
      reasonCode: routePlan.reasonCode,
      routePlan,
      executedProvider: null,
      responseText: null,
      mlProvenance: null,
      fallbackAttempts: Object.freeze([] as const),
      updatedOrgBudgetState: unchangedBudgetState,
      errorMessage,
    });
    return blockedResult;
  }

  const promptSha256 = await computePromptPayloadSha256(promptPayload);

  const maxCandidates =
    maxFallbacks !== undefined
      ? Math.min(routePlan.orderedCandidates.length, 1 + maxFallbacks)
      : routePlan.orderedCandidates.length;

  const fallbackAttempts: LlmFallbackAttemptRecord[] = [];

  for (let attemptIndex = 0; attemptIndex < maxCandidates; attemptIndex += 1) {
    const candidate = routePlan.orderedCandidates[attemptIndex];
    if (candidate === undefined) {
      continue;
    }

    let rawResult: LlmTransportInvocationResult;
    try {
      rawResult = await transportPort.invoke(candidate.provider, promptPayload);
    } catch (err: unknown) {
      const classified = classifyProviderTransportError(err);
      const failedAtIso = validatedExecutedAtIso ?? new Date().toISOString();
      const attemptRecord: LlmFallbackAttemptRecord = Object.freeze({
        attemptIndex,
        providerId: candidate.provider.providerId,
        modelId: candidate.provider.modelId,
        modelVersion: resolveModelVersion(candidate.provider),
        errorCode: classified.errorCode,
        errorMessage: classified.errorMessage,
        httpStatus: classified.httpStatus,
        transient: classified.transient,
        failedAtIso,
      });
      fallbackAttempts.push(attemptRecord);

      if (!classified.transient) {
        const nonTransientResult: RoutedLlmCallResult = Object.freeze({
          ok: false as const,
          reasonCode: 'NON_TRANSIENT_PROVIDER_ERROR' as const,
          routePlan,
          executedProvider: null,
          responseText: null,
          mlProvenance: null,
          fallbackAttempts: Object.freeze([...fallbackAttempts]),
          updatedOrgBudgetState: unchangedBudgetState,
          errorMessage: `Non-transient error from ${candidate.provider.providerId}/${candidate.provider.modelId} (${classified.errorCode}): ${classified.errorMessage}`,
        });
        return nonTransientResult;
      }

      continue;
    }

    const validatedResponse = validateTransportInvocationResult(rawResult);
    const actualCostMicroUsd = calculateCallCostMicroUsd({
      inputTokens: validatedResponse.actualInputTokens,
      outputTokens: validatedResponse.actualOutputTokens,
      inputCostPer1MTokensMicroUsd: candidate.provider.inputCostPer1MTokensMicroUsd,
      outputCostPer1MTokensMicroUsd: candidate.provider.outputCostPer1MTokensMicroUsd,
    });

    const responseSha256 = await computeLlmSha256Hex(validatedResponse.text);
    const executedAtIso = validatedExecutedAtIso ?? new Date().toISOString();
    const modelVersion = resolveModelVersion(candidate.provider, validatedResponse.modelVersion);
    const usedFallback = attemptIndex > 0;
    const zeroDataRetentionApplied = candidate.provider.supportsZeroDataRetention;
    const frozenAttempts = Object.freeze([...fallbackAttempts]);

    const idSeed = await computeLlmSha256Hex(
      jcsCanonicalize({
        organizationId: routePlan.organizationId,
        providerId: candidate.provider.providerId,
        modelId: candidate.provider.modelId,
        modelVersion,
        promptSha256,
        responseSha256,
        executedAtIso,
      }),
    );

    const provenanceId =
      typeof options.provenanceIdOverride === 'string' &&
      options.provenanceIdOverride.trim().length > 0
        ? options.provenanceIdOverride.trim()
        : `mlprov_${idSeed.slice(0, 24)}`;

    const unsignedProvenance: Omit<MlProvenanceRecord, 'provenanceDigestSha256'> = {
      schemaVersion: ML_PROVENANCE_SCHEMA_VERSION,
      provenanceId,
      organizationId: routePlan.organizationId,
      taskTier: routePlan.taskTier,
      dataClassification: routePlan.dataClassification,
      providerId: candidate.provider.providerId,
      modelId: candidate.provider.modelId,
      modelVersion,
      promptSha256,
      responseSha256,
      inputTokens: validatedResponse.actualInputTokens,
      outputTokens: validatedResponse.actualOutputTokens,
      actualCostMicroUsd,
      latencyMs: validatedResponse.latencyMs,
      usedFallback,
      fallbackAttemptCount: frozenAttempts.length,
      fallbackAttempts: frozenAttempts,
      zeroDataRetentionApplied,
      executedAtIso,
    };

    const provenanceDigestSha256 = await computeLlmSha256Hex(
      jcsCanonicalize(buildCanonicalProvenanceBody(unsignedProvenance)),
    );

    const mlProvenance: MlProvenanceRecord = Object.freeze({
      ...unsignedProvenance,
      provenanceDigestSha256,
    });

    const nextSpentBig =
      BigInt(request.orgBudgetState.spentTodayMicroUsd) + BigInt(actualCostMicroUsd);
    if (nextSpentBig > MAX_SAFE_INTEGER_BIGINT) {
      throw new LlmRouterError(
        'COST_OVERFLOW',
        'Updated daily spent micro-USD exceeds Number.MAX_SAFE_INTEGER.',
      );
    }

    const dailyBudgetBig = BigInt(request.orgBudgetState.dailyBudgetMicroUsd);
    const budgetOverrunByActualTokens = nextSpentBig > dailyBudgetBig;
    const overrunMicroUsd = budgetOverrunByActualTokens
      ? Number(nextSpentBig - dailyBudgetBig)
      : 0;

    const updatedOrgBudgetState: OrgDailyBudgetState = Object.freeze({
      dailyBudgetMicroUsd: request.orgBudgetState.dailyBudgetMicroUsd,
      spentTodayMicroUsd: Number(nextSpentBig),
    });

    const successReasonCode: 'EXECUTED_PRIMARY' | 'EXECUTED_WITH_FALLBACK' = usedFallback
      ? 'EXECUTED_WITH_FALLBACK'
      : 'EXECUTED_PRIMARY';

    const successResult: RoutedLlmCallResult = Object.freeze({
      ok: true as const,
      reasonCode: successReasonCode,
      routePlan,
      executedProvider: candidate.provider,
      responseText: validatedResponse.text,
      mlProvenance,
      fallbackAttempts: frozenAttempts,
      updatedOrgBudgetState,
      budgetOverrunByActualTokens,
      overrunMicroUsd,
    });
    return successResult;
  }

  const lastAttempt = fallbackAttempts[fallbackAttempts.length - 1];
  const lastSummary =
    lastAttempt !== undefined
      ? `${lastAttempt.providerId}/${lastAttempt.modelId} (${lastAttempt.errorCode}): ${lastAttempt.errorMessage}`
      : 'no candidate executed';

  const exhaustedResult: RoutedLlmCallResult = Object.freeze({
    ok: false as const,
    reasonCode: 'ALL_PROVIDERS_FAILED_TRANSIENT' as const,
    routePlan,
    executedProvider: null,
    responseText: null,
    mlProvenance: null,
    fallbackAttempts: Object.freeze([...fallbackAttempts]),
    updatedOrgBudgetState: unchangedBudgetState,
    errorMessage: `All ${fallbackAttempts.length} eligible LLM provider(s) failed with transient errors. Last failure: ${lastSummary}`,
  });
  return exhaustedResult;
}

/**
 * Cryptographically verifies an `MlProvenanceRecord` by checking structural
 * invariants and recomputing its RFC 8785 JCS + SHA-256 provenance digest.
 */
export async function verifyMlProvenanceRecord(
  record: MlProvenanceRecord,
): Promise<MlProvenanceVerificationResult> {
  const errors: string[] = [];

  if (record.schemaVersion !== ML_PROVENANCE_SCHEMA_VERSION) {
    errors.push(`Unsupported provenance schemaVersion "${String(record.schemaVersion)}".`);
  }
  if (!PROVIDER_ID_SET.has(record.providerId)) {
    errors.push(`Unknown providerId "${String(record.providerId)}".`);
  }
  if (!TASK_TIER_SET.has(record.taskTier)) {
    errors.push(`Unknown taskTier "${String(record.taskTier)}".`);
  }
  if (!DATA_CLASSIFICATION_SET.has(record.dataClassification)) {
    errors.push(`Unknown dataClassification "${String(record.dataClassification)}".`);
  }
  if (!SHA256_LOWER_HEX_RE.test(record.promptSha256)) {
    errors.push('Field "promptSha256" is not a valid 64-char lowercase SHA-256 hex string.');
  }
  if (!SHA256_LOWER_HEX_RE.test(record.responseSha256)) {
    errors.push('Field "responseSha256" is not a valid 64-char lowercase SHA-256 hex string.');
  }
  if (!SHA256_LOWER_HEX_RE.test(record.provenanceDigestSha256)) {
    errors.push(
      'Field "provenanceDigestSha256" is not a valid 64-char lowercase SHA-256 hex string.',
    );
  }
  if (!Number.isSafeInteger(record.inputTokens) || record.inputTokens < 0) {
    errors.push('Field "inputTokens" must be a non-negative safe integer.');
  }
  if (!Number.isSafeInteger(record.outputTokens) || record.outputTokens < 0) {
    errors.push('Field "outputTokens" must be a non-negative safe integer.');
  }
  if (!Number.isSafeInteger(record.actualCostMicroUsd) || record.actualCostMicroUsd < 0) {
    errors.push('Field "actualCostMicroUsd" must be a non-negative safe integer.');
  }
  if (!Number.isFinite(record.latencyMs) || record.latencyMs < 0) {
    errors.push('Field "latencyMs" must be a finite non-negative number.');
  }
  if (record.fallbackAttemptCount !== record.fallbackAttempts.length) {
    errors.push('Field "fallbackAttemptCount" does not match fallbackAttempts.length.');
  }
  if (record.usedFallback !== (record.fallbackAttempts.length > 0)) {
    errors.push('Field "usedFallback" is inconsistent with fallbackAttempts.length.');
  }
  if (record.dataClassification === 'restricted_client' && !record.zeroDataRetentionApplied) {
    errors.push(
      'Privacy invariant violated: restricted_client provenance must have zeroDataRetentionApplied === true.',
    );
  }

  const unsigned: Omit<MlProvenanceRecord, 'provenanceDigestSha256'> = {
    schemaVersion: record.schemaVersion,
    provenanceId: record.provenanceId,
    organizationId: record.organizationId,
    taskTier: record.taskTier,
    dataClassification: record.dataClassification,
    providerId: record.providerId,
    modelId: record.modelId,
    modelVersion: record.modelVersion,
    promptSha256: record.promptSha256,
    responseSha256: record.responseSha256,
    inputTokens: record.inputTokens,
    outputTokens: record.outputTokens,
    actualCostMicroUsd: record.actualCostMicroUsd,
    latencyMs: record.latencyMs,
    usedFallback: record.usedFallback,
    fallbackAttemptCount: record.fallbackAttemptCount,
    fallbackAttempts: record.fallbackAttempts,
    zeroDataRetentionApplied: record.zeroDataRetentionApplied,
    executedAtIso: record.executedAtIso,
  };

  const expectedDigestSha256 = await computeLlmSha256Hex(
    jcsCanonicalize(buildCanonicalProvenanceBody(unsigned)),
  );

  if (expectedDigestSha256 !== record.provenanceDigestSha256) {
    errors.push('Provenance digest mismatch: record content was altered after emission.');
  }

  return Object.freeze({
    valid: errors.length === 0,
    expectedDigestSha256,
    recordedDigestSha256: record.provenanceDigestSha256,
    errors: Object.freeze(errors),
  });
}

/**
 * Returns a clean-room, secret-free baseline catalog spanning all supported
 * `LlmProviderId` values, prioritizing `ecbt_proprietary` with Zero Data Retention.
 */
export function buildDefaultEcbtProviderCatalog(): readonly LlmProviderEndpointSpec[] {
  const catalog: readonly LlmProviderEndpointSpec[] = [
    Object.freeze({
      providerId: 'ecbt_proprietary' as const,
      modelId: 'ecbt-env-reasoning-v1',
      modelVersion: '2026.11-ga',
      enabled: true,
      healthy: true,
      priorityRank: 1,
      inputCostPer1MTokensMicroUsd: 400_000,
      outputCostPer1MTokensMicroUsd: 1_200_000,
      maxContextTokens: 200_000,
      supportsZeroDataRetention: true,
      allowedDataClassifications: Object.freeze([
        'public',
        'internal',
        'restricted_client',
      ] as const),
      displayName: 'ECBT Proprietary Environmental Model',
    }),
    Object.freeze({
      providerId: 'anthropic_claude' as const,
      modelId: 'claude-sonnet-enterprise',
      modelVersion: '2026-10',
      enabled: true,
      healthy: true,
      priorityRank: 2,
      inputCostPer1MTokensMicroUsd: 3_000_000,
      outputCostPer1MTokensMicroUsd: 15_000_000,
      maxContextTokens: 200_000,
      supportsZeroDataRetention: true,
      allowedDataClassifications: Object.freeze([
        'public',
        'internal',
        'restricted_client',
      ] as const),
      displayName: 'Anthropic Claude Enterprise (ZDR)',
    }),
    Object.freeze({
      providerId: 'openai_gpt' as const,
      modelId: 'gpt-reasoning-enterprise',
      modelVersion: '2026-10',
      enabled: true,
      healthy: true,
      priorityRank: 3,
      inputCostPer1MTokensMicroUsd: 2_500_000,
      outputCostPer1MTokensMicroUsd: 10_000_000,
      maxContextTokens: 128_000,
      supportsZeroDataRetention: true,
      allowedDataClassifications: Object.freeze([
        'public',
        'internal',
        'restricted_client',
      ] as const),
      displayName: 'OpenAI GPT Enterprise (ZDR)',
    }),
    Object.freeze({
      providerId: 'google_gemini' as const,
      modelId: 'gemini-pro-standard',
      modelVersion: '2.5',
      enabled: true,
      healthy: true,
      priorityRank: 4,
      inputCostPer1MTokensMicroUsd: 1_250_000,
      outputCostPer1MTokensMicroUsd: 5_000_000,
      maxContextTokens: 1_000_000,
      supportsZeroDataRetention: false,
      allowedDataClassifications: Object.freeze(['public', 'internal'] as const),
      displayName: 'Google Gemini Long-Context',
    }),
    Object.freeze({
      providerId: 'deepseek_api' as const,
      modelId: 'deepseek-reasoner',
      modelVersion: 'v3',
      enabled: true,
      healthy: true,
      priorityRank: 5,
      inputCostPer1MTokensMicroUsd: 550_000,
      outputCostPer1MTokensMicroUsd: 2_190_000,
      maxContextTokens: 64_000,
      supportsZeroDataRetention: false,
      allowedDataClassifications: Object.freeze(['public', 'internal'] as const),
      displayName: 'DeepSeek Reasoning API',
    }),
    Object.freeze({
      providerId: 'openrouter_gateway' as const,
      modelId: 'openrouter-auto-zdr',
      modelVersion: '2026.11',
      enabled: true,
      healthy: true,
      priorityRank: 6,
      inputCostPer1MTokensMicroUsd: 1_800_000,
      outputCostPer1MTokensMicroUsd: 6_000_000,
      maxContextTokens: 128_000,
      supportsZeroDataRetention: true,
      allowedDataClassifications: Object.freeze(['public', 'internal'] as const),
      displayName: 'OpenRouter Gateway',
    }),
    Object.freeze({
      providerId: 'local_ollama' as const,
      modelId: 'ecbt-local-quantized-14b',
      modelVersion: 'q4-km',
      enabled: true,
      healthy: true,
      priorityRank: 7,
      inputCostPer1MTokensMicroUsd: 0,
      outputCostPer1MTokensMicroUsd: 0,
      maxContextTokens: 32_768,
      supportsZeroDataRetention: true,
      allowedDataClassifications: Object.freeze([
        'public',
        'internal',
        'restricted_client',
      ] as const),
      displayName: 'Local Self-Hosted Ollama',
    }),
  ];
  return Object.freeze(catalog);
}
