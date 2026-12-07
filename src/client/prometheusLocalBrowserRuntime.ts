// AGPL-3.0-only - Clean-room DEC-59 Layer 1 Browser Local LLM Runtime (@wllama/wllama@4.0.0, lazy-loaded ONLY).
// NEVER statically import this module from App.tsx, main.tsx, or top-level UI shells.
// Always load dynamically via `await import('../client/prometheusLocalBrowserRuntime.ts')` on user demand.

import { CacheManager, Wllama } from '@wllama/wllama';
import type { ChatCompletionMessage } from '@wllama/wllama';
import { maskSensitiveDataBeforeEgress } from '../domain/aiUserChatPiiGuard.ts';
import {
  PROMETHEUS_LOCAL_1P7B_BYTES,
  PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
  PROMETHEUS_LOCAL_1P7B_GGUF_URL,
  PROMETHEUS_LOCAL_1P7B_MODEL_ID,
  PROMETHEUS_LOCAL_WASM_URL,
} from '../domain/prometheusLocalRuntimeEngine.ts';
import {
  registerBrowserPrometheusRuntimeBridge,
  type BrowserPrometheusChatMessage,
  type BrowserPrometheusChatOptions,
  type BrowserPrometheusChatResult,
  type BrowserPrometheusLifecycleState,
  type BrowserPrometheusLoadProgress,
  type BrowserPrometheusStatus,
} from './prometheusLocalDesktopClient.ts';

export type {
  BrowserPrometheusChatMessage,
  BrowserPrometheusChatOptions,
  BrowserPrometheusChatResult,
  BrowserPrometheusLifecycleState,
  BrowserPrometheusLoadProgress,
  BrowserPrometheusStatus,
};

export const BROWSER_PROMETHEUS_INIT_TIMEOUT_MS = 90_000 as const;

let singletonWllama: Wllama | null = null;
let activeLoadPromise: Promise<BrowserPrometheusStatus> | null = null;
let activeChatPromise: Promise<BrowserPrometheusChatResult> | null = null;
let lifecycleState: BrowserPrometheusLifecycleState = 'idle';
let detectedBackend: 'webgpu_plus_wasm' | 'wasm_simd_cpu' = 'wasm_simd_cpu';
let loadedBytesState = 0;
let totalBytesState: number = PROMETHEUS_LOCAL_1P7B_BYTES;
let cachedInOpfsState = false;
let lastTokPerSecState: number | null = null;
let lastErrorState: string | null = null;

const progressSubscribers = new Set<(progress: BrowserPrometheusLoadProgress) => void>();

function resolveSafeWasmThreadCount(): number {
  const rawCores = globalThis.navigator?.hardwareConcurrency ?? 4;
  const safeCores = Number.isFinite(rawCores) && rawCores > 0 ? rawCores : 4;
  return Math.min(4, Math.max(2, Math.floor(safeCores / 2)));
}

function getOrCreateSingletonWllama(): Wllama {
  if (singletonWllama !== null) {
    return singletonWllama;
  }
  const instance = new Wllama(
    { default: PROMETHEUS_LOCAL_WASM_URL },
    { allowOffline: true, suppressNativeLog: true },
  );
  // Guarantee ZERO calls to third-party compat CDNs outside our strict CSP.
  instance.setCompat(null);
  // Default stable backend: CPU WASM Multi-Thread SIMD (n_gpu_layers: 0) avoids Intel iGPU / headless hangs.
  detectedBackend = 'wasm_simd_cpu';
  singletonWllama = instance;
  return instance;
}

function stripReasoningTags(rawText: string): string {
  return rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function buildStatusSnapshot(): BrowserPrometheusStatus {
  const loaded = singletonWllama?.isModelLoaded() === true && lifecycleState === 'ready';
  const safeTotal = totalBytesState > 0 ? totalBytesState : PROMETHEUS_LOCAL_1P7B_BYTES;
  const clampedLoaded = Math.max(0, Math.min(loadedBytesState, safeTotal));
  const progressPct = loaded
    ? 100
    : safeTotal > 0
      ? Math.round((clampedLoaded / safeTotal) * 1000) / 10
      : 0;

  return Object.freeze({
    state: loaded ? 'ready' : lifecycleState,
    loaded,
    cached: cachedInOpfsState,
    modelId: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
    displayName: PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
    backend: detectedBackend,
    loadedBytes: loaded ? safeTotal : clampedLoaded,
    totalBytes: safeTotal,
    progressPct,
    lastTokPerSec: lastTokPerSecState,
    error: lastErrorState,
  });
}

function notifyProgress(progress: BrowserPrometheusLoadProgress): void {
  for (const listener of progressSubscribers) {
    try {
      listener(progress);
    } catch {
      // Ignore UI callback exceptions so runtime loading remains resilient.
    }
  }
}

export function getBrowserPrometheusStatus(): BrowserPrometheusStatus {
  return buildStatusSnapshot();
}

export async function hasCachedBrowserPrometheusModel(): Promise<boolean> {
  try {
    const inst = getOrCreateSingletonWllama();
    const models = await inst.modelManager.getModels({ includeInvalid: false });
    const matched = models.some(
      (model) => model.url === PROMETHEUS_LOCAL_1P7B_GGUF_URL && model.size > 0,
    );
    if (matched) {
      cachedInOpfsState = true;
      return true;
    }

    const cacheKey = await inst.cacheManager.getNameFromURL(PROMETHEUS_LOCAL_1P7B_GGUF_URL);
    const cachedSize = await inst.cacheManager.getSize(cacheKey);
    const meta = await inst.cacheManager.getMetadata(cacheKey);
    const completeInCache =
      cachedSize > 0 &&
      meta !== null &&
      typeof meta.originalSize === 'number' &&
      meta.originalSize > 0 &&
      cachedSize >= meta.originalSize;
    cachedInOpfsState = completeInCache;
    return completeInCache;
  } catch {
    cachedInOpfsState = false;
    return false;
  }
}

export async function loadBrowserPrometheusModel(
  onProgress?: (progress: BrowserPrometheusLoadProgress) => void,
  abortSignal?: AbortSignal,
): Promise<BrowserPrometheusStatus> {
  if (singletonWllama?.isModelLoaded() === true && lifecycleState === 'ready') {
    const readyStatus = buildStatusSnapshot();
    onProgress?.({
      loaded: readyStatus.totalBytes,
      total: readyStatus.totalBytes,
      percent: 100,
      phase: 'ready',
    });
    return readyStatus;
  }

  if (onProgress !== undefined) {
    progressSubscribers.add(onProgress);
  }

  // Singleton guard: never initialize two model copies simultaneously in tab RAM.
  if (activeLoadPromise !== null) {
    try {
      return await activeLoadPromise;
    } finally {
      if (onProgress !== undefined) {
        progressSubscribers.delete(onProgress);
      }
    }
  }

  const runLoad = async (): Promise<BrowserPrometheusStatus> => {
    const inst = getOrCreateSingletonWllama();
    detectedBackend = 'wasm_simd_cpu';
    lifecycleState = 'downloading';
    lastErrorState = null;
    loadedBytesState = 0;
    totalBytesState = PROMETHEUS_LOCAL_1P7B_BYTES;

    const internalAbort = new AbortController();
    const onExternalAbort = () => internalAbort.abort();
    if (abortSignal !== undefined) {
      if (abortSignal.aborted) {
        internalAbort.abort();
      } else {
        abortSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    let initWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
    let initTimedOut = false;
    let lastObservedDownloadBytes = -1;
    let enteredPostDownloadInit = false;
    let triggerInitTimeoutReject: ((err: Error) => void) | null = null;

    const armWatchdog = (): void => {
      if (initWatchdogTimer !== null) {
        clearTimeout(initWatchdogTimer);
      }
      initWatchdogTimer = setTimeout(() => {
        initTimedOut = true;
        internalAbort.abort();
        triggerInitTimeoutReject?.(new Error('WASM_INIT_TIMEOUT_90S'));
      }, BROWSER_PROMETHEUS_INIT_TIMEOUT_MS);
    };

    const clearWatchdog = (): void => {
      if (initWatchdogTimer !== null) {
        clearTimeout(initWatchdogTimer);
        initWatchdogTimer = null;
      }
    };

    const initTimeoutPromise = new Promise<never>((_resolve, reject) => {
      triggerInitTimeoutReject = reject;
    });
    // Prevent unhandled rejection if load completes before timeout.
    void initTimeoutPromise.catch(() => undefined);

    notifyProgress({
      loaded: 0,
      total: PROMETHEUS_LOCAL_1P7B_BYTES,
      percent: 0,
      phase: cachedInOpfsState ? 'loading' : 'downloading',
    });

    // Arm watchdog immediately (covers OPFS cache hit jumping straight to WASM init);
    // reset while bytes actively stream during download, then hold strict 90s cap for post-download init.
    armWatchdog();

    try {
      const nThreads = resolveSafeWasmThreadCount();
      const loadCall = inst.loadModelFromUrl(PROMETHEUS_LOCAL_1P7B_GGUF_URL, {
        n_ctx: 2048,
        n_gpu_layers: 0,
        n_parallel: 1,
        n_threads: nThreads,
        cache_type_k: 'f16',
        cache_type_v: 'f16',
        flash_attn: false,
        warmup: false,
        reasoning: false,
        reasoning_format: 'none',
        default_template_kwargs: { enable_thinking: false },
        useCache: true,
        progressCallback: ({ loaded, total }) => {
          const effectiveTotal = total > 0 ? total : PROMETHEUS_LOCAL_1P7B_BYTES;
          loadedBytesState = Math.max(0, loaded);
          totalBytesState = effectiveTotal;
          const percent = Math.min(100, Math.round((loadedBytesState / effectiveTotal) * 1000) / 10);
          const phase: BrowserPrometheusLoadProgress['phase'] =
            loadedBytesState >= effectiveTotal ? 'loading' : 'downloading';
          lifecycleState = phase;

          if (phase === 'downloading' && loadedBytesState > lastObservedDownloadBytes) {
            lastObservedDownloadBytes = loadedBytesState;
            armWatchdog();
          } else if (phase === 'loading' && !enteredPostDownloadInit) {
            enteredPostDownloadInit = true;
            armWatchdog();
          }

          notifyProgress({
            loaded: loadedBytesState,
            total: effectiveTotal,
            percent,
            phase,
          });
        },
        signal: internalAbort.signal,
      });

      await Promise.race([loadCall, initTimeoutPromise]);

      cachedInOpfsState = true;
      loadedBytesState = totalBytesState;
      lifecycleState = 'ready';
      lastErrorState = null;
      notifyProgress({
        loaded: totalBytesState,
        total: totalBytesState,
        percent: 100,
        phase: 'ready',
      });
      return buildStatusSnapshot();
    } catch (err: unknown) {
      const errName = err instanceof Error ? err.name : '';
      const errMsg = err instanceof Error ? err.message : '';
      const isUserAbort =
        !initTimedOut &&
        (abortSignal?.aborted === true ||
          errName === 'AbortError' ||
          errName === 'WllamaAbortError');

      if (initTimedOut || errMsg === 'WASM_INIT_TIMEOUT_90S') {
        lifecycleState = 'error';
        lastErrorState =
          'Tempo limite de 90s excedido ao inicializar o motor WASM local. Confira se o navegador está com isolamento de aba (SharedArrayBuffer) ativo e tente novamente; a Camada 0 segue ativa.';
        void inst.exit().catch(() => undefined);
        singletonWllama = null;
      } else if (isUserAbort) {
        lifecycleState = 'idle';
        loadedBytesState = 0;
        lastErrorState = 'Download ou carregamento cancelado pelo usuário.';
      } else {
        lifecycleState = 'error';
        const rawMsg =
          err instanceof Error
            ? err.message
            : 'Falha ao carregar modelo local no navegador.';
        lastErrorState = rawMsg.slice(0, 220);
      }
      return buildStatusSnapshot();
    } finally {
      clearWatchdog();
      if (abortSignal !== undefined) {
        abortSignal.removeEventListener('abort', onExternalAbort);
      }
      activeLoadPromise = null;
    }
  };

  activeLoadPromise = runLoad();
  try {
    return await activeLoadPromise;
  } finally {
    if (onProgress !== undefined) {
      progressSubscribers.delete(onProgress);
    }
  }
}

export async function chatWithBrowserPrometheus(
  messages: readonly BrowserPrometheusChatMessage[],
  options?: BrowserPrometheusChatOptions,
): Promise<BrowserPrometheusChatResult> {
  if (singletonWllama === null || !singletonWllama.isModelLoaded() || lifecycleState !== 'ready') {
    return Object.freeze({
      ok: false,
      text: '',
      model: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
      tokens: 0,
      elapsedMs: 0,
      tokPerSec: 0,
      backend: detectedBackend,
      error: 'browser_model_not_loaded',
    });
  }

  // Wait for any previous in-flight completion to finish cleanly so single-slot WASM never overflows.
  if (activeChatPromise !== null) {
    try {
      await activeChatPromise;
    } catch {
      // Ignore prior error and proceed with current request.
    }
  }

  const runChat = async (): Promise<BrowserPrometheusChatResult> => {
    const inst = singletonWllama;
    if (inst === null || !inst.isModelLoaded()) {
      return Object.freeze({
        ok: false,
        text: '',
        model: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
        tokens: 0,
        elapsedMs: 0,
        tokPerSec: 0,
        backend: detectedBackend,
        error: 'browser_model_not_loaded',
      });
    }

    // Mandatory LGPD PII & secret masking BEFORE any text reaches the local neural runtime.
    const maskedMessages: ChatCompletionMessage[] = [];
    for (const msg of messages) {
      const masked = await maskSensitiveDataBeforeEgress(msg.content);
      maskedMessages.push({
        role: msg.role,
        content: masked.egressText,
      });
    }

    const maxTokens = Math.min(512, Math.max(16, Math.round(options?.maxTokens ?? 180)));
    const temperature = Math.min(1, Math.max(0, options?.temperature ?? 0.1));

    const startedMs =
      typeof globalThis.performance?.now === 'function'
        ? globalThis.performance.now()
        : Date.now();

    try {
      // Non-streaming completion + enable_thinking: false avoids wllama@4.0.0 async-generator stall and hidden <think> latency.
      const response = await inst.createChatCompletion({
        messages: maskedMessages,
        max_tokens: maxTokens,
        temperature,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
        ...(options?.abortSignal !== undefined ? { abortSignal: options.abortSignal } : {}),
      });

      const endedMs =
        typeof globalThis.performance?.now === 'function'
          ? globalThis.performance.now()
          : Date.now();
      const elapsedMs = Math.max(1, Math.round(endedMs - startedMs));

      const rawContent = response.choices[0]?.message?.content ?? '';
      const cleanText = stripReasoningTags(typeof rawContent === 'string' ? rawContent : '');
      const completionTokens =
        typeof response.usage?.completion_tokens === 'number' &&
        response.usage.completion_tokens > 0
          ? response.usage.completion_tokens
          : cleanText.length > 0
            ? Math.max(1, Math.round(cleanText.length / 4))
            : 0;
      const tokPerSec =
        completionTokens > 0
          ? Math.round(((completionTokens * 1000) / elapsedMs) * 10) / 10
          : 0;

      if (tokPerSec > 0) {
        lastTokPerSecState = tokPerSec;
      }

      if (cleanText.length === 0) {
        return Object.freeze({
          ok: false,
          text: '',
          model: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
          tokens: 0,
          elapsedMs,
          tokPerSec: 0,
          backend: detectedBackend,
          error: 'empty_browser_completion',
        });
      }

      return Object.freeze({
        ok: true,
        text: cleanText,
        model: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
        tokens: completionTokens,
        elapsedMs,
        tokPerSec,
        backend: detectedBackend,
      });
    } catch (err: unknown) {
      const endedMs =
        typeof globalThis.performance?.now === 'function'
          ? globalThis.performance.now()
          : Date.now();
      const elapsedMs = Math.max(1, Math.round(endedMs - startedMs));
      const msg = err instanceof Error ? err.message : 'browser_inference_failed';
      return Object.freeze({
        ok: false,
        text: '',
        model: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
        tokens: 0,
        elapsedMs,
        tokPerSec: 0,
        backend: detectedBackend,
        error: msg.slice(0, 180),
      });
    } finally {
      activeChatPromise = null;
    }
  };

  activeChatPromise = runChat();
  return activeChatPromise;
}

export async function unloadBrowserPrometheus(): Promise<BrowserPrometheusStatus> {
  if (singletonWllama !== null) {
    try {
      await singletonWllama.exit();
    } catch {
      // Safe best-effort RAM release.
    }
  }
  lifecycleState = 'idle';
  lastTokPerSecState = null;
  lastErrorState = null;
  if (!cachedInOpfsState) {
    loadedBytesState = 0;
  }
  return buildStatusSnapshot();
}

export async function clearBrowserPrometheusCache(): Promise<BrowserPrometheusStatus> {
  await unloadBrowserPrometheus();
  try {
    const cacheManager = singletonWllama?.cacheManager ?? new CacheManager();
    await cacheManager.delete(PROMETHEUS_LOCAL_1P7B_GGUF_URL);
    await cacheManager.clear();
  } catch {
    // Best-effort OPFS cleanup if storage is restricted.
  }
  singletonWllama = null;
  cachedInOpfsState = false;
  loadedBytesState = 0;
  lifecycleState = 'idle';
  lastTokPerSecState = null;
  lastErrorState = null;
  return buildStatusSnapshot();
}

// Register lightweight bridge so other lazy panels (e.g., EcbytsWebMessengerShell) can
// query status or invoke inference once loaded without ever importing `@wllama/wllama` eagerly.
registerBrowserPrometheusRuntimeBridge({
  getStatus: getBrowserPrometheusStatus,
  chat: chatWithBrowserPrometheus,
});
