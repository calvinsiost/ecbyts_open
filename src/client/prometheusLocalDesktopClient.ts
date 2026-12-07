// AGPL-3.0-only - Clean-room DEC-59 Layer 2 Direct Browser-to-Loopback Desktop Client & 3-Layer Cascade Coordinator.
// Zero wllama imports (keeps boot & initial shell bundles lightweight), ZERO DOM window globals, ZERO node:*, ZERO any.

import { maskSensitiveDataBeforeEgress } from '../domain/aiUserChatPiiGuard.ts';
import {
  PROMETHEUS_DESKTOP_ECBT_SMALL_DEFAULT_ORIGIN,
  PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN,
  PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
  PROMETHEUS_LOCAL_1P7B_MODEL_ID,
  evaluateBrowserLocalLlmEligibility,
  selectPreferredOllamaModel,
  validateDesktopLoopbackOrigin,
  type BrowserHardwareProbe,
  type BrowserLocalLlmEligibilityResult,
} from '../domain/prometheusLocalRuntimeEngine.ts';

export const DESKTOP_LOOPBACK_PROBE_TIMEOUT_MS = 1600 as const;
export const DESKTOP_LOOPBACK_CHAT_TIMEOUT_MS = 120_000 as const;
export const DESKTOP_PROMETHEUS_CONNECTED_HINT_KEY = 'ecbyts.prometheus.desktop_connected.v1' as const;

export function hasPreviouslyConnectedDesktopPrometheus(): boolean {
  try {
    return globalThis.localStorage?.getItem(DESKTOP_PROMETHEUS_CONNECTED_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markDesktopPrometheusConnectedHint(connected: boolean): void {
  try {
    if (connected) {
      globalThis.localStorage?.setItem(DESKTOP_PROMETHEUS_CONNECTED_HINT_KEY, '1');
    } else {
      globalThis.localStorage?.removeItem(DESKTOP_PROMETHEUS_CONNECTED_HINT_KEY);
    }
  } catch {
    // Ignore storage restrictions.
  }
}

export type BrowserPrometheusLifecycleState =
  | 'idle'
  | 'downloading'
  | 'loading'
  | 'ready'
  | 'error';

export interface BrowserPrometheusLoadProgress {
  readonly loaded: number;
  readonly total: number;
  readonly percent: number;
  readonly phase: 'downloading' | 'loading' | 'ready';
}

export interface BrowserPrometheusStatus {
  readonly state: BrowserPrometheusLifecycleState;
  readonly loaded: boolean;
  readonly cached: boolean;
  readonly modelId: string;
  readonly displayName: string;
  readonly backend: 'webgpu_plus_wasm' | 'wasm_simd_cpu';
  readonly loadedBytes: number;
  readonly totalBytes: number;
  readonly progressPct: number;
  readonly lastTokPerSec: number | null;
  readonly error: string | null;
}

export interface BrowserPrometheusChatMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface BrowserPrometheusChatOptions {
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly abortSignal?: AbortSignal;
}

export interface BrowserPrometheusChatResult {
  readonly ok: boolean;
  readonly text: string;
  readonly model: string;
  readonly tokens: number;
  readonly elapsedMs: number;
  readonly tokPerSec: number;
  readonly backend: 'webgpu_plus_wasm' | 'wasm_simd_cpu';
  readonly error?: string;
}

export interface BrowserPrometheusRuntimeBridge {
  readonly getStatus: () => BrowserPrometheusStatus;
  readonly chat: (
    messages: readonly BrowserPrometheusChatMessage[],
    options?: BrowserPrometheusChatOptions,
  ) => Promise<BrowserPrometheusChatResult>;
}

let activeBrowserBridge: BrowserPrometheusRuntimeBridge | null = null;

export function registerBrowserPrometheusRuntimeBridge(
  bridge: BrowserPrometheusRuntimeBridge,
): void {
  activeBrowserBridge = bridge;
}

export function getActiveBrowserPrometheusStatusSync(): BrowserPrometheusStatus | null {
  if (activeBrowserBridge === null) {
    return null;
  }
  return activeBrowserBridge.getStatus();
}

export type DesktopPrometheusTransport =
  | 'desktop_ollama_direct'
  | 'desktop_ecbt_small_direct'
  | 'same_origin_local_bridge'
  | 'offline';

export interface DesktopPrometheusProbeResult {
  readonly checked: boolean;
  readonly available: boolean;
  readonly transport: DesktopPrometheusTransport;
  readonly endpointOrigin: string | null;
  readonly activeModel: string | null;
  readonly availableModels: readonly string[];
  readonly device: string | null;
  readonly vcmLoaded: boolean;
  readonly merkleRoot16: string | null;
  readonly ecbtSmallOnline: boolean;
  readonly ollamaOnline: boolean;
  readonly checkedAtIso: string;
}

export interface DesktopPrometheusChatOptions {
  readonly model?: string;
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly abortSignal?: AbortSignal;
  readonly authToken?: string | null;
  readonly probeSnapshot?: DesktopPrometheusProbeResult | null;
}

export interface DesktopPrometheusChatResult {
  readonly ok: boolean;
  readonly text: string;
  readonly model: string;
  readonly tokens: number;
  readonly elapsedMs: number;
  readonly tokPerSec: number;
  readonly transport: DesktopPrometheusTransport;
  readonly error?: string;
}

export interface PrometheusCascadeChatResult {
  readonly ok: boolean;
  readonly layer: 'layer2_desktop' | 'layer1_browser' | 'layer0_deterministic';
  readonly transportLabelPtBr: string;
  readonly provenanceBadgePtBr: string;
  readonly text: string;
  readonly model: string;
  readonly tokens: number;
  readonly elapsedMs: number;
  readonly tokPerSec: number;
  readonly error?: string;
}

let lastDesktopProbe: DesktopPrometheusProbeResult | null = null;
let selectedDesktopModelOverride: string | null = null;

export function getCachedDesktopPrometheusProbe(): DesktopPrometheusProbeResult | null {
  return lastDesktopProbe;
}

export function setSelectedDesktopPrometheusModel(modelName: string | null): void {
  const clean = typeof modelName === 'string' ? modelName.trim() : '';
  selectedDesktopModelOverride = clean.length > 0 ? clean : null;
  if (lastDesktopProbe !== null && selectedDesktopModelOverride !== null) {
    if (lastDesktopProbe.availableModels.includes(selectedDesktopModelOverride)) {
      lastDesktopProbe = Object.freeze({
        ...lastDesktopProbe,
        activeModel: selectedDesktopModelOverride,
        ...(lastDesktopProbe.ollamaOnline
          ? {
              transport: 'desktop_ollama_direct' as const,
              endpointOrigin: PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN,
            }
          : {}),
      });
    }
  }
}

export function isCurrentPageLoopbackHost(): boolean {
  const host = (globalThis.location?.hostname ?? '').trim().toLowerCase();
  return host === '127.0.0.1' || host === 'localhost' || host === '[::1]';
}

export function readBrowserHardwareProbeFromRuntime(): BrowserHardwareProbe {
  const nav = globalThis.navigator as
    | (Navigator & {
        readonly deviceMemory?: unknown;
        readonly gpu?: unknown;
      })
    | undefined;

  const userAgent = typeof nav?.userAgent === 'string' ? nav.userAgent : '';
  const maxTouchPoints = typeof nav?.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
  const coarsePointer =
    typeof globalThis.matchMedia === 'function'
      ? globalThis.matchMedia('(pointer: coarse)').matches
      : false;
  const isTouchDevice = maxTouchPoints > 0 || coarsePointer;

  const rawWidth =
    typeof globalThis.innerWidth === 'number' && Number.isFinite(globalThis.innerWidth)
      ? globalThis.innerWidth
      : 1280;

  const rawMem = nav?.deviceMemory;
  const deviceMemoryGb =
    typeof rawMem === 'number' && Number.isFinite(rawMem) && rawMem > 0 ? rawMem : null;

  const hasWebAssembly = typeof globalThis.WebAssembly === 'object' && globalThis.WebAssembly !== null;
  const hasWebGpu = typeof nav?.gpu === 'object' && nav.gpu !== null;
  const hardwareConcurrency =
    typeof nav?.hardwareConcurrency === 'number' && Number.isFinite(nav.hardwareConcurrency)
      ? nav.hardwareConcurrency
      : null;

  return Object.freeze({
    userAgent,
    isTouchDevice,
    viewportWidth: rawWidth,
    deviceMemoryGb,
    hasWebAssembly,
    hasWebGpu,
    hardwareConcurrency,
  });
}

export function evaluateCurrentBrowserEligibility(): BrowserLocalLlmEligibilityResult {
  return evaluateBrowserLocalLlmEligibility(readBrowserHardwareProbeFromRuntime());
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<{ readonly ok: boolean; readonly status: number; readonly data: unknown }> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal !== undefined) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, status: response.status, data: null };
    }
    const data: unknown = await response.json();
    return { ok: true, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
    if (externalSignal !== undefined) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function readCsrfCookieFromDocument(): string | null {
  const cookieText =
    typeof globalThis.document?.cookie === 'string' ? globalThis.document.cookie : '';
  if (cookieText.length === 0) {
    return null;
  }
  for (const part of cookieText.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    if (part.slice(0, eqIdx).trim() === 'ecbyts_csrf') {
      const val = part.slice(eqIdx + 1).trim();
      if (val.length === 0) return null;
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function stripReasoningTags(rawText: string): string {
  return rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

export async function probeDesktopPrometheus(options?: {
  readonly ecbtSmallOrigin?: string;
  readonly ollamaOrigin?: string;
  readonly preferredOllamaModel?: string | null;
  readonly timeoutMs?: number;
  readonly abortSignal?: AbortSignal;
}): Promise<DesktopPrometheusProbeResult> {
  const timeoutMs = options?.timeoutMs ?? DESKTOP_LOOPBACK_PROBE_TIMEOUT_MS;
  const ecbtCheck = validateDesktopLoopbackOrigin(
    options?.ecbtSmallOrigin ?? PROMETHEUS_DESKTOP_ECBT_SMALL_DEFAULT_ORIGIN,
  );
  const ollamaCheck = validateDesktopLoopbackOrigin(
    options?.ollamaOrigin ?? PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN,
  );

  const [ecbtRes, ollamaRes] = await Promise.all([
    ecbtCheck.ok
      ? fetchJsonWithTimeout(
          `${ecbtCheck.origin}/health`,
          {
            method: 'GET',
            mode: 'cors',
            credentials: 'omit',
            headers: { Accept: 'application/json' },
          },
          timeoutMs,
          options?.abortSignal,
        )
      : Promise.resolve({ ok: false, status: 0, data: null }),
    ollamaCheck.ok
      ? fetchJsonWithTimeout(
          `${ollamaCheck.origin}/api/tags`,
          {
            method: 'GET',
            mode: 'cors',
            credentials: 'omit',
            headers: { Accept: 'application/json' },
          },
          timeoutMs,
          options?.abortSignal,
        )
      : Promise.resolve({ ok: false, status: 0, data: null }),
  ]);

  let ecbtSmallOnline = false;
  let ecbtModel: string | null = null;
  let ecbtDevice: string | null = null;
  let ecbtVcmLoaded = false;
  let ecbtMerkleRoot16: string | null = null;

  if (
    ecbtRes.ok &&
    typeof ecbtRes.data === 'object' &&
    ecbtRes.data !== null &&
    !Array.isArray(ecbtRes.data)
  ) {
    const rec = ecbtRes.data as Record<string, unknown>;
    const servingReady = rec['serving_ready'] !== false;
    const statusOk = rec['status'] === 'ok' || rec['ok'] === true || rec['available'] === true;
    if (servingReady && statusOk) {
      ecbtSmallOnline = true;
      ecbtModel =
        typeof rec['active_model'] === 'string'
          ? rec['active_model']
          : typeof rec['activeModel'] === 'string'
            ? rec['activeModel']
            : 'ecbt-small';
      ecbtDevice = typeof rec['device'] === 'string' ? rec['device'] : 'local';
      const vcmRec =
        typeof rec['vcm'] === 'object' && rec['vcm'] !== null && !Array.isArray(rec['vcm'])
          ? (rec['vcm'] as Record<string, unknown>)
          : null;
      ecbtVcmLoaded = vcmRec?.['loaded'] === true || rec['vcmLoaded'] === true;
      ecbtMerkleRoot16 =
        typeof vcmRec?.['merkle_root_16'] === 'string'
          ? vcmRec['merkle_root_16']
          : typeof rec['merkleRoot16'] === 'string'
            ? rec['merkleRoot16']
            : null;
    }
  }

  let ollamaOnline = false;
  const ollamaModels: string[] = [];
  if (
    ollamaRes.ok &&
    typeof ollamaRes.data === 'object' &&
    ollamaRes.data !== null &&
    !Array.isArray(ollamaRes.data)
  ) {
    const rec = ollamaRes.data as Record<string, unknown>;
    const rawModels = rec['models'];
    if (Array.isArray(rawModels)) {
      ollamaOnline = true;
      for (const item of rawModels) {
        if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
          const nameVal = (item as Record<string, unknown>)['name'];
          if (typeof nameVal === 'string' && nameVal.trim().length > 0) {
            ollamaModels.push(nameVal.trim());
          }
        }
      }
    }
  }

  const preferredOllama = selectPreferredOllamaModel(
    ollamaModels,
    options?.preferredOllamaModel ?? selectedDesktopModelOverride,
  );
  const nowIso = new Date().toISOString();

  // Prioritize direct Ollama when an explicit model is selected or when Ollama has ECBT 4B installed and :8091 is offline.
  // If :8091 is online and Ollama has no selected override, prefer :8091 unless Ollama explicitly holds the DEC-59 4B model.
  const ollamaHasCanonical4b =
    preferredOllama !== null && preferredOllama.startsWith('ecbt-qwen3-4b-ft-v3-actions');
  const userSelectedOllama =
    selectedDesktopModelOverride !== null && ollamaModels.includes(selectedDesktopModelOverride);

  if (ollamaOnline && preferredOllama !== null && (!ecbtSmallOnline || userSelectedOllama || ollamaHasCanonical4b)) {
    const result: DesktopPrometheusProbeResult = Object.freeze({
      checked: true,
      available: true,
      transport: 'desktop_ollama_direct',
      endpointOrigin: ollamaCheck.ok ? ollamaCheck.origin : PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN,
      activeModel: preferredOllama,
      availableModels: Object.freeze([...ollamaModels]),
      device: 'desktop-ollama-direto',
      vcmLoaded: ecbtVcmLoaded,
      merkleRoot16: ecbtMerkleRoot16,
      ecbtSmallOnline,
      ollamaOnline: true,
      checkedAtIso: nowIso,
    });
    lastDesktopProbe = result;
    markDesktopPrometheusConnectedHint(true);
    return result;
  }

  if (ecbtSmallOnline && ecbtCheck.ok) {
    const result: DesktopPrometheusProbeResult = Object.freeze({
      checked: true,
      available: true,
      transport: 'desktop_ecbt_small_direct',
      endpointOrigin: ecbtCheck.origin,
      activeModel: ecbtModel ?? 'ecbt-small',
      availableModels: Object.freeze(
        ollamaModels.length > 0 ? [...ollamaModels] : [ecbtModel ?? 'ecbt-small'],
      ),
      device: ecbtDevice ?? 'local',
      vcmLoaded: ecbtVcmLoaded,
      merkleRoot16: ecbtMerkleRoot16,
      ecbtSmallOnline: true,
      ollamaOnline,
      checkedAtIso: nowIso,
    });
    lastDesktopProbe = result;
    markDesktopPrometheusConnectedHint(true);
    return result;
  }

  // Fallback 3: ONLY probe same-origin `/api/ai/ecbt-small/health` when site itself is running on loopback.
  if (isCurrentPageLoopbackHost()) {
    const bridgeRes = await fetchJsonWithTimeout(
      '/api/ai/ecbt-small/health',
      {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
      timeoutMs,
      options?.abortSignal,
    );
    if (
      bridgeRes.ok &&
      typeof bridgeRes.data === 'object' &&
      bridgeRes.data !== null &&
      !Array.isArray(bridgeRes.data)
    ) {
      const rec = bridgeRes.data as Record<string, unknown>;
      if (rec['available'] === true) {
        const modelName =
          typeof rec['activeModel'] === 'string' ? rec['activeModel'] : 'ecbt-small';
        const result: DesktopPrometheusProbeResult = Object.freeze({
          checked: true,
          available: true,
          transport: 'same_origin_local_bridge',
          endpointOrigin: globalThis.location?.origin ?? null,
          activeModel: modelName,
          availableModels: Object.freeze([modelName]),
          device: typeof rec['device'] === 'string' ? rec['device'] : 'local',
          vcmLoaded: rec['vcmLoaded'] === true,
          merkleRoot16: typeof rec['merkleRoot16'] === 'string' ? rec['merkleRoot16'] : null,
          ecbtSmallOnline: true,
          ollamaOnline: false,
          checkedAtIso: nowIso,
        });
        lastDesktopProbe = result;
        markDesktopPrometheusConnectedHint(true);
        return result;
      }
    }
  }

  const offlineResult: DesktopPrometheusProbeResult = Object.freeze({
    checked: true,
    available: false,
    transport: 'offline',
    endpointOrigin: null,
    activeModel: null,
    availableModels: Object.freeze([...ollamaModels]),
    device: null,
    vcmLoaded: false,
    merkleRoot16: null,
    ecbtSmallOnline: false,
    ollamaOnline,
    checkedAtIso: nowIso,
  });
  lastDesktopProbe = offlineResult;
  return offlineResult;
}

export async function chatWithDesktopPrometheus(
  messages: readonly BrowserPrometheusChatMessage[],
  options?: DesktopPrometheusChatOptions,
): Promise<DesktopPrometheusChatResult> {
  const probe = options?.probeSnapshot ?? lastDesktopProbe;
  if (probe === null || !probe.available || probe.transport === 'offline') {
    return Object.freeze({
      ok: false,
      text: '',
      model: options?.model ?? '',
      tokens: 0,
      elapsedMs: 0,
      tokPerSec: 0,
      transport: 'offline',
      error: 'desktop_prometheus_offline',
    });
  }

  // Mandatory LGPD PII & secret masking BEFORE any message leaves the UI.
  const maskedMessages: BrowserPrometheusChatMessage[] = [];
  for (const msg of messages) {
    const masked = await maskSensitiveDataBeforeEgress(msg.content);
    maskedMessages.push({
      role: msg.role,
      content: masked.egressText,
    });
  }

  const targetModel =
    (typeof options?.model === 'string' && options.model.trim().length > 0
      ? options.model.trim()
      : selectedDesktopModelOverride ?? probe.activeModel) ?? 'ecbt-small';
  const maxTokens = Math.min(512, Math.max(16, Math.round(options?.maxTokens ?? 180)));
  const temperature = Math.min(1, Math.max(0, options?.temperature ?? 0.1));

  const startedMs =
    typeof globalThis.performance?.now === 'function'
      ? globalThis.performance.now()
      : Date.now();

  if (
    probe.transport === 'desktop_ollama_direct' ||
    probe.transport === 'desktop_ecbt_small_direct'
  ) {
    const fallbackOrigin =
      probe.transport === 'desktop_ollama_direct'
        ? PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN
        : PROMETHEUS_DESKTOP_ECBT_SMALL_DEFAULT_ORIGIN;
    const originCheck = validateDesktopLoopbackOrigin(probe.endpointOrigin ?? fallbackOrigin);
    if (!originCheck.ok) {
      return Object.freeze({
        ok: false,
        text: '',
        model: targetModel,
        tokens: 0,
        elapsedMs: 0,
        tokPerSec: 0,
        transport: probe.transport,
        error: originCheck.errorCode,
      });
    }

    const res = await fetchJsonWithTimeout(
      `${originCheck.origin}/v1/chat/completions`,
      {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          model: targetModel,
          messages: maskedMessages,
          max_tokens: maxTokens,
          temperature,
          stream: false,
        }),
      },
      DESKTOP_LOOPBACK_CHAT_TIMEOUT_MS,
      options?.abortSignal,
    );

    const endedMs =
      typeof globalThis.performance?.now === 'function'
        ? globalThis.performance.now()
        : Date.now();
    const elapsedMs = Math.max(1, Math.round(endedMs - startedMs));

    if (!res.ok || typeof res.data !== 'object' || res.data === null || Array.isArray(res.data)) {
      return Object.freeze({
        ok: false,
        text: '',
        model: targetModel,
        tokens: 0,
        elapsedMs,
        tokPerSec: 0,
        transport: probe.transport,
        error: res.status > 0 ? `desktop_http_${res.status}` : 'desktop_connection_failed',
      });
    }

    const rec = res.data as Record<string, unknown>;
    const choices = Array.isArray(rec['choices']) ? rec['choices'] : [];
    const firstChoice =
      typeof choices[0] === 'object' && choices[0] !== null && !Array.isArray(choices[0])
        ? (choices[0] as Record<string, unknown>)
        : null;
    const msgObj =
      firstChoice !== null &&
      typeof firstChoice['message'] === 'object' &&
      firstChoice['message'] !== null &&
      !Array.isArray(firstChoice['message'])
        ? (firstChoice['message'] as Record<string, unknown>)
        : null;
    const rawText = typeof msgObj?.['content'] === 'string' ? msgObj['content'] : '';
    const cleanText = stripReasoningTags(rawText);

    const usageObj =
      typeof rec['usage'] === 'object' && rec['usage'] !== null && !Array.isArray(rec['usage'])
        ? (rec['usage'] as Record<string, unknown>)
        : null;
    const completionTokens =
      typeof usageObj?.['completion_tokens'] === 'number' && usageObj['completion_tokens'] > 0
        ? usageObj['completion_tokens']
        : cleanText.length > 0
          ? Math.max(1, Math.round(cleanText.length / 4))
          : 0;
    const tokPerSec =
      completionTokens > 0
        ? Math.round(((completionTokens * 1000) / elapsedMs) * 10) / 10
        : 0;
    const resolvedModel = typeof rec['model'] === 'string' ? rec['model'] : targetModel;

    if (cleanText.length === 0) {
      return Object.freeze({
        ok: false,
        text: '',
        model: resolvedModel,
        tokens: 0,
        elapsedMs,
        tokPerSec: 0,
        transport: probe.transport,
        error: 'desktop_empty_response',
      });
    }

    return Object.freeze({
      ok: true,
      text: cleanText,
      model: resolvedModel,
      tokens: completionTokens,
      elapsedMs,
      tokPerSec,
      transport: probe.transport,
    });
  }

  // Same-origin fallback ONLY when site itself is running on loopback.
  if (probe.transport === 'same_origin_local_bridge' && isCurrentPageLoopbackHost()) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const csrf = readCsrfCookieFromDocument();
    if (csrf !== null) {
      headers['x-csrf-token'] = csrf;
    }
    const cleanBearer = typeof options?.authToken === 'string' ? options.authToken.trim() : '';
    if (cleanBearer.length > 0) {
      headers['Authorization'] = `Bearer ${cleanBearer}`;
    }

    const res = await fetchJsonWithTimeout(
      '/api/ai/ecbt-small/chat',
      {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          model: targetModel,
          messages: maskedMessages,
          max_tokens: maxTokens,
          temperature,
        }),
      },
      DESKTOP_LOOPBACK_CHAT_TIMEOUT_MS,
      options?.abortSignal,
    );

    const endedMs =
      typeof globalThis.performance?.now === 'function'
        ? globalThis.performance.now()
        : Date.now();
    const elapsedMs = Math.max(1, Math.round(endedMs - startedMs));

    if (!res.ok || typeof res.data !== 'object' || res.data === null || Array.isArray(res.data)) {
      return Object.freeze({
        ok: false,
        text: '',
        model: targetModel,
        tokens: 0,
        elapsedMs,
        tokPerSec: 0,
        transport: 'same_origin_local_bridge',
        error: res.status > 0 ? `bridge_http_${res.status}` : 'bridge_offline',
      });
    }

    const rec = res.data as Record<string, unknown>;
    const rawText = rec['ok'] === true && typeof rec['text'] === 'string' ? rec['text'] : '';
    const cleanText = stripReasoningTags(rawText);
    const completionTokens =
      typeof rec['tokens'] === 'number' && rec['tokens'] > 0
        ? rec['tokens']
        : cleanText.length > 0
          ? Math.max(1, Math.round(cleanText.length / 4))
          : 0;
    const tokPerSec =
      completionTokens > 0
        ? Math.round(((completionTokens * 1000) / elapsedMs) * 10) / 10
        : 0;
    const resolvedModel = typeof rec['model'] === 'string' ? rec['model'] : targetModel;

    if (cleanText.length === 0) {
      return Object.freeze({
        ok: false,
        text: '',
        model: resolvedModel,
        tokens: 0,
        elapsedMs,
        tokPerSec: 0,
        transport: 'same_origin_local_bridge',
        error: 'bridge_empty_response',
      });
    }

    return Object.freeze({
      ok: true,
      text: cleanText,
      model: resolvedModel,
      tokens: completionTokens,
      elapsedMs,
      tokPerSec,
      transport: 'same_origin_local_bridge',
    });
  }

  return Object.freeze({
    ok: false,
    text: '',
    model: targetModel,
    tokens: 0,
    elapsedMs: 0,
    tokPerSec: 0,
    transport: 'offline',
    error: 'desktop_prometheus_offline',
  });
}

function formatDesktopProvenanceBadge(
  transport: DesktopPrometheusTransport,
  model: string,
  tokPerSec: number,
): string {
  const speedPart = tokPerSec > 0 ? ` · ${tokPerSec.toFixed(1)} tok/s` : '';
  if (transport === 'desktop_ollama_direct') {
    const label = model.includes('4b') ? 'Desktop Ollama 4B' : `Desktop Ollama (${model})`;
    return `PROSE · ${label}${speedPart}`;
  }
  return `PROSE · Desktop Local (${model})${speedPart}`;
}

function formatBrowserProvenanceBadge(tokPerSec: number): string {
  const speedPart = tokPerSec > 0 ? ` · ${tokPerSec.toFixed(1)} tok/s` : '';
  return `PROSE · Navegador 1.7B${speedPart}`;
}

/**
 * Executes the DEC-59 3-layer zero-cost inference cascade:
 *   Layer 2 (Desktop Local Direct 4B / :11434 or :8091)
 *     -> Layer 1 (Browser Local 1.7B if loaded in RAM)
 *     -> Layer 0 (Deterministic Offline CHECKED)
 */
export async function invokePrometheusLocalCascade(params: {
  readonly messages: readonly BrowserPrometheusChatMessage[];
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly authToken?: string | null;
  readonly desktopProbe?: DesktopPrometheusProbeResult | null;
  readonly preferredDesktopModel?: string | null;
  readonly probeIfUnchecked?: boolean;
  readonly abortSignal?: AbortSignal;
}): Promise<PrometheusCascadeChatResult> {
  // 1. Camada 2: Desktop Local Direto (Ollama :11434 / ecbt-small :8091)
  // Auto-probe ONLY on desktop when user previously connected a desktop server (avoids ERR_CONNECTION_REFUSED on mobile / first visit).
  let effectiveProbe = params.desktopProbe ?? lastDesktopProbe;
  if (
    effectiveProbe === null &&
    params.probeIfUnchecked === true &&
    evaluateCurrentBrowserEligibility().reasonCode !== 'MOBILE_PROTECTED_DETERMINISTIC_ONLY' &&
    hasPreviouslyConnectedDesktopPrometheus()
  ) {
    effectiveProbe = await probeDesktopPrometheus({
      preferredOllamaModel: params.preferredDesktopModel ?? selectedDesktopModelOverride,
      ...(params.abortSignal !== undefined ? { abortSignal: params.abortSignal } : {}),
    });
  }

  if (effectiveProbe !== null && effectiveProbe.available && effectiveProbe.transport !== 'offline') {
    const desktopRes = await chatWithDesktopPrometheus(params.messages, {
      ...(params.preferredDesktopModel ? { model: params.preferredDesktopModel } : {}),
      ...(params.maxTokens !== undefined ? { maxTokens: params.maxTokens } : {}),
      ...(params.temperature !== undefined ? { temperature: params.temperature } : {}),
      ...(params.authToken !== undefined ? { authToken: params.authToken } : {}),
      ...(params.abortSignal !== undefined ? { abortSignal: params.abortSignal } : {}),
      probeSnapshot: effectiveProbe,
    });
    if (desktopRes.ok && desktopRes.text.length > 0) {
      return Object.freeze({
        ok: true,
        layer: 'layer2_desktop',
        transportLabelPtBr:
          desktopRes.transport === 'desktop_ollama_direct'
            ? `Desktop Local Ollama (${desktopRes.model} · R$ 0)`
            : `Desktop Local (${desktopRes.model} · R$ 0)`,
        provenanceBadgePtBr: formatDesktopProvenanceBadge(
          desktopRes.transport,
          desktopRes.model,
          desktopRes.tokPerSec,
        ),
        text: desktopRes.text,
        model: desktopRes.model,
        tokens: desktopRes.tokens,
        elapsedMs: desktopRes.elapsedMs,
        tokPerSec: desktopRes.tokPerSec,
      });
    }
  }

  // 2. Camada 1: Navegador Local (ECBT Qwen3-1.7B se carregado em memoria via lazy runtime)
  if (activeBrowserBridge !== null) {
    const browserStatus = activeBrowserBridge.getStatus();
    if (browserStatus.loaded) {
      const browserRes = await activeBrowserBridge.chat(params.messages, {
        ...(params.maxTokens !== undefined ? { maxTokens: params.maxTokens } : {}),
        ...(params.temperature !== undefined ? { temperature: params.temperature } : {}),
        ...(params.abortSignal !== undefined ? { abortSignal: params.abortSignal } : {}),
      });
      if (browserRes.ok && browserRes.text.length > 0) {
        return Object.freeze({
          ok: true,
          layer: 'layer1_browser',
          transportLabelPtBr: `Navegador Local (${PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME} · ${browserRes.backend === 'webgpu_plus_wasm' ? 'WebGPU/WASM' : 'WASM Multi-Thread'} · R$ 0)`,
          provenanceBadgePtBr: formatBrowserProvenanceBadge(browserRes.tokPerSec),
          text: browserRes.text,
          model: browserRes.model || PROMETHEUS_LOCAL_1P7B_MODEL_ID,
          tokens: browserRes.tokens,
          elapsedMs: browserRes.elapsedMs,
          tokPerSec: browserRes.tokPerSec,
        });
      }
    }
  }

  // 3. Camada 0: Deterministico Offline
  return Object.freeze({
    ok: false,
    layer: 'layer0_deterministic',
    transportLabelPtBr: 'Camada 0 · Deterministico Offline (R$ 0)',
    provenanceBadgePtBr: 'CHECKED',
    text: '',
    model: 'deterministic-offline',
    tokens: 0,
    elapsedMs: 0,
    tokPerSec: 0,
    error: 'no_local_neural_runtime_active',
  });
}
