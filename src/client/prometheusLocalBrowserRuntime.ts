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
  PROMETHEUS_LOCAL_1P7B_SHA256,
  PROMETHEUS_LOCAL_WASM_BYTES,
  PROMETHEUS_LOCAL_WASM_SHA256,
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
import {
  PrometheusArtifactIntegrityError,
  STREAMING_SHA256_CHUNK_BYTES,
  fetchAndVerifyWasmArtifact,
  isMatchingGgufIntegritySeal,
  verifyBlobIntegrityFailClosed,
  type GgufIntegritySeal,
} from './prometheusLocalSha256.ts';

export type {
  BrowserPrometheusChatMessage,
  BrowserPrometheusChatOptions,
  BrowserPrometheusChatResult,
  BrowserPrometheusLifecycleState,
  BrowserPrometheusLoadProgress,
  BrowserPrometheusStatus,
};

export const BROWSER_PROMETHEUS_INIT_TIMEOUT_MS = 90_000 as const;
const BROWSER_GGUF_INTEGRITY_SEAL_KEY = 'ecbyts.prometheus.gguf_verified_seal.v1' as const;

let singletonWllama: Wllama | null = null;
let verifiedWasmBlobUrl: string | null = null;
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

function revokeVerifiedWasmBlobUrl(): void {
  if (verifiedWasmBlobUrl !== null) {
    try {
      URL.revokeObjectURL(verifiedWasmBlobUrl);
    } catch {
      // Safe best-effort Blob URL release.
    }
    verifiedWasmBlobUrl = null;
  }
}

function readGgufIntegritySeal(): GgufIntegritySeal | null {
  try {
    const raw = globalThis.localStorage?.getItem(BROWSER_GGUF_INTEGRITY_SEAL_KEY);
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    if (
      typeof rec['url'] !== 'string' ||
      typeof rec['fileKey'] !== 'string' ||
      typeof rec['size'] !== 'number' ||
      typeof rec['lastModified'] !== 'number' ||
      typeof rec['etag'] !== 'string' ||
      typeof rec['verifiedSha256'] !== 'string' ||
      typeof rec['verifiedAtIso'] !== 'string'
    ) {
      return null;
    }
    return Object.freeze({
      url: rec['url'],
      fileKey: rec['fileKey'],
      size: rec['size'],
      lastModified: rec['lastModified'],
      etag: rec['etag'],
      verifiedSha256: rec['verifiedSha256'],
      verifiedAtIso: rec['verifiedAtIso'],
    });
  } catch {
    return null;
  }
}

function writeGgufIntegritySeal(seal: GgufIntegritySeal): void {
  try {
    globalThis.localStorage?.setItem(BROWSER_GGUF_INTEGRITY_SEAL_KEY, JSON.stringify(seal));
  } catch {
    // Ignore storage quota or private-mode restrictions; runtime will re-verify on next load.
  }
}

function clearGgufIntegritySeal(): void {
  try {
    globalThis.localStorage?.removeItem(BROWSER_GGUF_INTEGRITY_SEAL_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

function extractBlobLastModified(blob: Blob): number {
  if ('lastModified' in blob) {
    const raw = (blob as File).lastModified;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw;
    }
  }
  return 0;
}

/**
 * Fetches wllama.wasm, verifies its exact SHA-256 digest via WebCrypto before creating a Blob URL,
 * and ONLY then instantiates Wllama. Fails closed on any hash or byte-length mismatch.
 */
async function createVerifiedSingletonWllama(signal?: AbortSignal): Promise<Wllama> {
  if (singletonWllama !== null && verifiedWasmBlobUrl !== null) {
    return singletonWllama;
  }

  revokeVerifiedWasmBlobUrl();
  const verifiedWasm = await fetchAndVerifyWasmArtifact({
    artifactId: 'wllama.wasm',
    url: PROMETHEUS_LOCAL_WASM_URL,
    expectedSha256: PROMETHEUS_LOCAL_WASM_SHA256,
    expectedBytes: PROMETHEUS_LOCAL_WASM_BYTES,
    ...(signal !== undefined ? { signal } : {}),
  });

  const blobUrl = URL.createObjectURL(
    new Blob([verifiedWasm.buffer], { type: 'application/wasm' }),
  );
  verifiedWasmBlobUrl = blobUrl;

  try {
    const instance = new Wllama(
      { default: blobUrl },
      { allowOffline: true, suppressNativeLog: true },
    );
    // Guarantee ZERO calls to third-party compat CDNs outside our strict CSP.
    instance.setCompat(null);
    // Default stable backend: CPU WASM Multi-Thread SIMD (n_gpu_layers: 0) avoids Intel iGPU / headless hangs.
    detectedBackend = 'wasm_simd_cpu';
    singletonWllama = instance;
    return instance;
  } catch (err: unknown) {
    revokeVerifiedWasmBlobUrl();
    throw err;
  }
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
    const cacheManager = singletonWllama?.cacheManager ?? new CacheManager();
    const cacheKey = await cacheManager.getNameFromURL(PROMETHEUS_LOCAL_1P7B_GGUF_URL);
    const cachedSize = await cacheManager.getSize(cacheKey);
    const meta = await cacheManager.getMetadata(cacheKey);
    const completeInCache =
      cachedSize === PROMETHEUS_LOCAL_1P7B_BYTES &&
      meta !== null &&
      typeof meta.originalSize === 'number' &&
      meta.originalSize === PROMETHEUS_LOCAL_1P7B_BYTES &&
      (meta.originalURL === PROMETHEUS_LOCAL_1P7B_GGUF_URL || meta.originalURL === '');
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
    let activeInstance: Wllama | null = null;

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

    // Arm watchdog immediately (covers WASM fetch + OPFS cache hit jumping straight to WASM init);
    // reset while bytes actively stream during download or 8 MiB SHA-256 verification slices.
    armWatchdog();

    try {
      // Step 1 (fail-closed): Download wllama.wasm and verify exact SHA-256 BEFORE instantiating Wllama.
      const inst = await Promise.race([
        createVerifiedSingletonWllama(internalAbort.signal),
        initTimeoutPromise,
      ]);
      activeInstance = inst;
      armWatchdog();

      // Step 2: Download or retrieve the 1.05 GB GGUF in OPFS without loading it into WASM yet.
      const model = await Promise.race([
        inst.modelManager.getModelOrDownload(
          { url: PROMETHEUS_LOCAL_1P7B_GGUF_URL },
          {
            progressCallback: ({ loaded, total }) => {
              const effectiveTotal = total > 0 ? total : PROMETHEUS_LOCAL_1P7B_BYTES;
              loadedBytesState = Math.max(0, loaded);
              totalBytesState = effectiveTotal;
              const percent = Math.min(
                100,
                Math.round((loadedBytesState / effectiveTotal) * 1000) / 10,
              );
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
          },
        ),
        initTimeoutPromise,
      ]);

      // Step 3 (fail-closed): Verify OPFS GGUF integrity in 8 MiB slices (bounded RAM) BEFORE loadModel().
      lifecycleState = 'loading';
      loadedBytesState = totalBytesState;
      notifyProgress({
        loaded: totalBytesState,
        total: totalBytesState,
        percent: 100,
        phase: 'loading',
      });
      armWatchdog();

      const blobs = await model.open();
      const primaryBlob = blobs[0];
      const primaryMeta = model.files[0];

      const purgeCorruptedGgufFromOpfs = async (): Promise<void> => {
        clearGgufIntegritySeal();
        cachedInOpfsState = false;
        loadedBytesState = 0;
        try {
          await model.remove();
        } catch {
          // Fallback to direct cacheManager cleanup below.
        }
        try {
          await inst.cacheManager.delete(PROMETHEUS_LOCAL_1P7B_GGUF_URL);
        } catch {
          // Ignore best-effort cleanup failure.
        }
      };

      if (blobs.length !== 1 || primaryBlob === undefined) {
        await purgeCorruptedGgufFromOpfs();
        throw new PrometheusArtifactIntegrityError({
          code: 'GGUF_MISSING_BLOB',
          artifactId: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
          expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
          expectedBytes: PROMETHEUS_LOCAL_1P7B_BYTES,
          actualBytes: primaryBlob?.size ?? 0,
          message:
            'Arquivo GGUF ausente ou fragmentado no cache OPFS. Cache limpo; tente baixar novamente.',
        });
      }

      const fileKey = primaryMeta?.name ?? '';
      const etag = primaryMeta?.metadata?.etag ?? '';
      const lastModified = extractBlobLastModified(primaryBlob);
      const cachedSeal = readGgufIntegritySeal();
      const sealMatches =
        primaryBlob.size === PROMETHEUS_LOCAL_1P7B_BYTES &&
        isMatchingGgufIntegritySeal(cachedSeal, {
          url: PROMETHEUS_LOCAL_1P7B_GGUF_URL,
          fileKey,
          size: primaryBlob.size,
          lastModified,
          etag,
          expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
        });

      if (!sealMatches) {
        const verifiedGguf = await Promise.race([
          verifyBlobIntegrityFailClosed({
            artifactId: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
            blob: primaryBlob,
            expectedSha256: PROMETHEUS_LOCAL_1P7B_SHA256,
            expectedBytes: PROMETHEUS_LOCAL_1P7B_BYTES,
            chunkBytes: STREAMING_SHA256_CHUNK_BYTES,
            signal: internalAbort.signal,
            onProgress: () => {
              armWatchdog();
            },
            onIntegrityFailure: purgeCorruptedGgufFromOpfs,
          }),
          initTimeoutPromise,
        ]);

        if (lastModified > 0) {
          writeGgufIntegritySeal({
            url: PROMETHEUS_LOCAL_1P7B_GGUF_URL,
            fileKey,
            size: verifiedGguf.bytes,
            lastModified,
            etag,
            verifiedSha256: verifiedGguf.sha256,
            verifiedAtIso: new Date().toISOString(),
          });
        }
      }

      // Step 4: Both wllama.wasm and .gguf passed cryptographic SHA-256 verification. Initialize WASM runtime.
      armWatchdog();
      const nThreads = resolveSafeWasmThreadCount();
      const loadCall = inst.loadModel(blobs, {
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

      const teardownUnloadedRuntime = (): void => {
        if (activeInstance !== null) {
          void activeInstance.exit().catch(() => undefined);
        }
        singletonWllama = null;
        revokeVerifiedWasmBlobUrl();
      };

      if (initTimedOut || errMsg === 'WASM_INIT_TIMEOUT_90S') {
        lifecycleState = 'error';
        lastErrorState =
          'Tempo limite de 90s excedido ao inicializar o motor WASM local. Confira se o navegador está com isolamento de aba (SharedArrayBuffer) ativo e tente novamente; a Camada 0 segue ativa.';
        teardownUnloadedRuntime();
      } else if (isUserAbort) {
        lifecycleState = 'idle';
        loadedBytesState = 0;
        lastErrorState = 'Download ou carregamento cancelado pelo usuário.';
        teardownUnloadedRuntime();
      } else if (err instanceof PrometheusArtifactIntegrityError) {
        lifecycleState = 'error';
        loadedBytesState = 0;
        lastErrorState = err.message.slice(0, 220);
        teardownUnloadedRuntime();
      } else {
        lifecycleState = 'error';
        const rawMsg =
          err instanceof Error
            ? err.message
            : 'Falha ao carregar modelo local no navegador.';
        lastErrorState = rawMsg.slice(0, 220);
        teardownUnloadedRuntime();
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
    singletonWllama = null;
  }
  revokeVerifiedWasmBlobUrl();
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
  clearGgufIntegritySeal();
  try {
    const cacheManager = new CacheManager();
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
