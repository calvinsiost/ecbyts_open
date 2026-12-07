// AGPL-3.0-only - Clean-room DEC-59 Prometheus Local 2-Layer Zero-Cost Runtime Domain Engine (AT-217).
// Pure Web + Node 22 TypeScript (ZERO node:* imports, ZERO three imports, ZERO DOM globals, ZERO any).

export const PROMETHEUS_LOCAL_SCHEMA_VERSION = 'ecbt.prometheus-local/1.0.0' as const;

export const PROMETHEUS_LOCAL_R2_ORIGIN =
  'https://pub-7f135607203642d593623337d2cb7ded.r2.dev' as const;

export const PROMETHEUS_LOCAL_R2_BASE_URL =
  `${PROMETHEUS_LOCAL_R2_ORIGIN}/prometheus-local/v1` as const;

export const PROMETHEUS_LOCAL_WASM_PACKAGE = '@wllama/wllama@4.0.0' as const;
export const PROMETHEUS_LOCAL_WASM_LICENSE = 'MIT' as const;
export const PROMETHEUS_LOCAL_WASM_URL =
  `${PROMETHEUS_LOCAL_R2_BASE_URL}/wllama-4.0.0/wllama.wasm` as const;
export const PROMETHEUS_LOCAL_WASM_BYTES = 10_838_652 as const;
export const PROMETHEUS_LOCAL_WASM_SHA256 =
  'b012436a101ede8c877f2d26644c3181429d4fb8da4fd90c356110d86bfd74a6' as const;

export const PROMETHEUS_LOCAL_1P7B_MODEL_ID = 'ecbt-qwen3-1p7b-ft-v2-q4_k_m' as const;
export const PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME = 'ECBT Qwen3-1.7B FT-v2 Q4_K_M' as const;
export const PROMETHEUS_LOCAL_1P7B_LICENSE = 'Apache-2.0' as const;
export const PROMETHEUS_LOCAL_1P7B_GGUF_URL =
  `${PROMETHEUS_LOCAL_R2_BASE_URL}/ecbt-qwen3-1p7b-ft-v2-q4_k_m.gguf` as const;
export const PROMETHEUS_LOCAL_1P7B_BYTES = 1_107_408_736 as const;
export const PROMETHEUS_LOCAL_1P7B_SIZE_MB = 1056.1 as const;
export const PROMETHEUS_LOCAL_1P7B_SHA256 =
  'fd073dd8ee127a929854467a61971c17955c195aa5ac373ea563c01ad7755fb9' as const;

export const PROMETHEUS_LOCAL_4B_OLLAMA_MODEL_NAME = 'ecbt-qwen3-4b-ft-v3-actions' as const;
export const PROMETHEUS_LOCAL_4B_DISPLAY_NAME = 'ECBT Qwen3-4B FT-v3 Actions Q4_K_M' as const;
export const PROMETHEUS_LOCAL_4B_LICENSE = 'Apache-2.0' as const;
export const PROMETHEUS_LOCAL_4B_GGUF_FILENAME = 'ecbt-qwen3-4b-ft-v3-actions-q4_k_m.gguf' as const;
export const PROMETHEUS_LOCAL_4B_GGUF_URL =
  `${PROMETHEUS_LOCAL_R2_BASE_URL}/${PROMETHEUS_LOCAL_4B_GGUF_FILENAME}` as const;
export const PROMETHEUS_LOCAL_4B_BYTES = 2_497_278_912 as const;
export const PROMETHEUS_LOCAL_4B_SIZE_MB = 2381.6 as const;
export const PROMETHEUS_LOCAL_4B_SHA256 =
  'b37aabb258906e6803a77f6dafb3afa5cb1eedde2ea9ccbca2c454427112e973' as const;
export const PROMETHEUS_LOCAL_4B_MODELFILE_FILENAME =
  'Modelfile.ecbt-qwen3-4b-ft-v3-actions' as const;
export const PROMETHEUS_LOCAL_4B_MODELFILE_URL =
  `${PROMETHEUS_LOCAL_R2_BASE_URL}/${PROMETHEUS_LOCAL_4B_MODELFILE_FILENAME}` as const;

export const PROMETHEUS_LOCAL_MANIFEST_URL = `${PROMETHEUS_LOCAL_R2_BASE_URL}/manifest.json` as const;
export const PROMETHEUS_LOCAL_LICENSE_URL = `${PROMETHEUS_LOCAL_R2_BASE_URL}/LICENSE` as const;
export const PROMETHEUS_LOCAL_NOTICE_URL = `${PROMETHEUS_LOCAL_R2_BASE_URL}/NOTICE.txt` as const;

export const PROMETHEUS_DESKTOP_ECBT_SMALL_DEFAULT_ORIGIN = 'http://127.0.0.1:8091' as const;
export const PROMETHEUS_DESKTOP_OLLAMA_DEFAULT_ORIGIN = 'http://127.0.0.1:11434' as const;

export const PROMETHEUS_LOCAL_CSP_CONNECT_SOURCES: readonly string[] = Object.freeze([
  PROMETHEUS_LOCAL_R2_ORIGIN,
  'http://127.0.0.1:8091',
  'http://localhost:8091',
  'http://127.0.0.1:11434',
  'http://localhost:11434',
]);

export const PROMETHEUS_LOCAL_MIN_DESKTOP_RAM_GB = 8 as const;
export const PROMETHEUS_LOCAL_MOBILE_VIEWPORT_BREAKPOINT_PX = 768 as const;
export const PROMETHEUS_LOOPBACK_MIN_PORT = 1024 as const;
export const PROMETHEUS_LOOPBACK_MAX_PORT = 65535 as const;

export interface PrometheusCanary100Metrics {
  readonly benchmarkName: 'Canary-100';
  readonly pureNeuralPct: number;
  readonly verifiedStackPct: number;
  readonly ecbyActionsPct?: number;
}

export interface PrometheusLocalArtifactSpec {
  readonly layer: 'layer1_browser' | 'layer2_desktop' | 'runtime_wasm';
  readonly id: string;
  readonly displayName: string;
  readonly url: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly license: 'Apache-2.0' | 'MIT';
  readonly metrics?: PrometheusCanary100Metrics;
  readonly modelfileUrl?: string;
}

export const PROMETHEUS_LOCAL_CANARY100_METRICS: Readonly<{
  readonly layer1Browser1p7b: PrometheusCanary100Metrics;
  readonly layer2Desktop4b: PrometheusCanary100Metrics;
}> = Object.freeze({
  layer1Browser1p7b: Object.freeze({
    benchmarkName: 'Canary-100',
    pureNeuralPct: 58,
    verifiedStackPct: 70,
  }),
  layer2Desktop4b: Object.freeze({
    benchmarkName: 'Canary-100',
    pureNeuralPct: 68,
    verifiedStackPct: 78,
    ecbyActionsPct: 78.65,
  }),
});

export const PROMETHEUS_LOCAL_ARTIFACTS: Readonly<{
  readonly wasm: PrometheusLocalArtifactSpec;
  readonly layer1Browser1p7b: PrometheusLocalArtifactSpec;
  readonly layer2Desktop4b: PrometheusLocalArtifactSpec;
}> = Object.freeze({
  wasm: Object.freeze({
    layer: 'runtime_wasm',
    id: 'wllama-4.0.0',
    displayName: 'wllama.wasm (@wllama/wllama@4.0.0)',
    url: PROMETHEUS_LOCAL_WASM_URL,
    bytes: PROMETHEUS_LOCAL_WASM_BYTES,
    sha256: PROMETHEUS_LOCAL_WASM_SHA256,
    license: PROMETHEUS_LOCAL_WASM_LICENSE,
  }),
  layer1Browser1p7b: Object.freeze({
    layer: 'layer1_browser',
    id: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
    displayName: PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
    url: PROMETHEUS_LOCAL_1P7B_GGUF_URL,
    bytes: PROMETHEUS_LOCAL_1P7B_BYTES,
    sha256: PROMETHEUS_LOCAL_1P7B_SHA256,
    license: PROMETHEUS_LOCAL_1P7B_LICENSE,
    metrics: PROMETHEUS_LOCAL_CANARY100_METRICS.layer1Browser1p7b,
  }),
  layer2Desktop4b: Object.freeze({
    layer: 'layer2_desktop',
    id: PROMETHEUS_LOCAL_4B_OLLAMA_MODEL_NAME,
    displayName: PROMETHEUS_LOCAL_4B_DISPLAY_NAME,
    url: PROMETHEUS_LOCAL_4B_GGUF_URL,
    bytes: PROMETHEUS_LOCAL_4B_BYTES,
    sha256: PROMETHEUS_LOCAL_4B_SHA256,
    license: PROMETHEUS_LOCAL_4B_LICENSE,
    metrics: PROMETHEUS_LOCAL_CANARY100_METRICS.layer2Desktop4b,
    modelfileUrl: PROMETHEUS_LOCAL_4B_MODELFILE_URL,
  }),
});

export interface BrowserHardwareProbe {
  readonly userAgent: string;
  readonly isTouchDevice?: boolean;
  readonly viewportWidth?: number;
  readonly deviceMemoryGb: number | null;
  readonly hasWebAssembly: boolean;
  readonly hasWebGpu: boolean;
  readonly hardwareConcurrency?: number | null;
}

export type BrowserLocalLlmReasonCode =
  | 'ELIGIBLE_DESKTOP'
  | 'MOBILE_PROTECTED_DETERMINISTIC_ONLY'
  | 'LOW_RAM_BELOW_8GB'
  | 'WASM_UNAVAILABLE';

export type BrowserLocalLlmBackend =
  | 'webgpu_plus_wasm'
  | 'wasm_simd_cpu'
  | 'deterministic_only';

export interface BrowserLocalLlmEligibilityResult {
  readonly eligible: boolean;
  readonly reasonCode: BrowserLocalLlmReasonCode;
  readonly preferredBackend: BrowserLocalLlmBackend;
  readonly userMessagePtBr: string;
}

const MOBILE_UA_PATTERN = /Android|iPhone|iPad|iPod|Mobile/i;

export function evaluateBrowserLocalLlmEligibility(
  probe: BrowserHardwareProbe,
): BrowserLocalLlmEligibilityResult {
  const ua = typeof probe.userAgent === 'string' ? probe.userAgent : '';
  const isTouch = probe.isTouchDevice === true;
  const width =
    typeof probe.viewportWidth === 'number' && Number.isFinite(probe.viewportWidth)
      ? probe.viewportWidth
      : Number.POSITIVE_INFINITY;

  if (
    MOBILE_UA_PATTERN.test(ua) ||
    (isTouch && width < PROMETHEUS_LOCAL_MOBILE_VIEWPORT_BREAKPOINT_PX)
  ) {
    return Object.freeze({
      eligible: false,
      reasonCode: 'MOBILE_PROTECTED_DETERMINISTIC_ONLY',
      preferredBackend: 'deterministic_only',
      userMessagePtBr:
        'Modo protegido para celular/tablet: o download de 1,05 GB no navegador fica bloqueado para poupar memória e bateria. A Camada 0 (Determinístico Offline com proteção LGPD e verificadores CHECKED) segue 100% ativa.',
    });
  }

  if (
    probe.deviceMemoryGb !== null &&
    (!Number.isFinite(probe.deviceMemoryGb) ||
      probe.deviceMemoryGb < PROMETHEUS_LOCAL_MIN_DESKTOP_RAM_GB)
  ) {
    const reportedRam =
      Number.isFinite(probe.deviceMemoryGb) && probe.deviceMemoryGb > 0
        ? `${probe.deviceMemoryGb} GB`
        : 'menos de 8 GB';
    return Object.freeze({
      eligible: false,
      reasonCode: 'LOW_RAM_BELOW_8GB',
      preferredBackend: 'deterministic_only',
      userMessagePtBr: `Memória RAM informada pelo navegador (${reportedRam}) abaixo do mínimo seguro de 8 GB para rodar o modelo de 1,05 GB na aba. A Camada 0 (Determinístico Offline) continua ativa normalmente.`,
    });
  }

  if (!probe.hasWebAssembly) {
    return Object.freeze({
      eligible: false,
      reasonCode: 'WASM_UNAVAILABLE',
      preferredBackend: 'deterministic_only',
      userMessagePtBr:
        'WebAssembly indisponível neste navegador. Ative WebAssembly ou use um navegador desktop atualizado; enquanto isso, a Camada 0 (Determinístico Offline) permanece ativa.',
    });
  }

  const preferredBackend: BrowserLocalLlmBackend = probe.hasWebGpu
    ? 'webgpu_plus_wasm'
    : 'wasm_simd_cpu';

  return Object.freeze({
    eligible: true,
    reasonCode: 'ELIGIBLE_DESKTOP',
    preferredBackend,
    userMessagePtBr:
      preferredBackend === 'webgpu_plus_wasm'
        ? 'Computador compatível detectado (WebGPU + WebAssembly). Você pode baixar e rodar o modelo 1.7B direto no navegador a custo R$ 0.'
        : 'Computador compatível detectado (WebAssembly SIMD na CPU). Você pode baixar e rodar o modelo 1.7B direto no navegador a custo R$ 0.',
  });
}

export type DesktopLoopbackValidationErrorCode =
  | 'EMPTY_URL'
  | 'INVALID_URL'
  | 'CONTROL_CHARS_FORBIDDEN'
  | 'UNSUPPORTED_PROTOCOL'
  | 'CREDENTIALS_FORBIDDEN'
  | 'NON_LOOPBACK_HOST_FORBIDDEN'
  | 'PORT_REQUIRED'
  | 'PORT_OUT_OF_RANGE'
  | 'PATH_FORBIDDEN'
  | 'QUERY_OR_HASH_FORBIDDEN';

export type DesktopLoopbackValidationResult =
  | {
      readonly ok: true;
      readonly origin: string;
      readonly hostname: '127.0.0.1' | 'localhost';
      readonly port: number;
    }
  | {
      readonly ok: false;
      readonly errorCode: DesktopLoopbackValidationErrorCode;
      readonly messagePtBr: string;
    };

const CONTROL_OR_BACKSLASH_PATTERN = /[\x00-\x1f\x7f\\]/;

export function validateDesktopLoopbackOrigin(rawUrl: string): DesktopLoopbackValidationResult {
  if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'EMPTY_URL',
      messagePtBr: 'Informe um endereco local valido (ex.: http://127.0.0.1:11434).',
    });
  }

  const trimmed = rawUrl.trim();
  if (CONTROL_OR_BACKSLASH_PATTERN.test(trimmed)) {
    return Object.freeze({
      ok: false,
      errorCode: 'CONTROL_CHARS_FORBIDDEN',
      messagePtBr: 'Endereco bloqueado por conter caracteres de controle ou barra invertida.',
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_URL',
      messagePtBr: 'Endereco invalido. Use apenas http://127.0.0.1:<porta> ou http://localhost:<porta>.',
    });
  }

  if (parsed.protocol !== 'http:') {
    return Object.freeze({
      ok: false,
      errorCode: 'UNSUPPORTED_PROTOCOL',
      messagePtBr: 'Somente protocolo http:// em loopback local e aceito para servidor desktop.',
    });
  }

  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return Object.freeze({
      ok: false,
      errorCode: 'CREDENTIALS_FORBIDDEN',
      messagePtBr: 'Credenciais (usuario/senha) sao proibidas no endereco local.',
    });
  }

  if (parsed.search.length > 0 || parsed.hash.length > 0 || trimmed.includes('?') || trimmed.includes('#')) {
    return Object.freeze({
      ok: false,
      errorCode: 'QUERY_OR_HASH_FORBIDDEN',
      messagePtBr: 'Parametros de consulta ou fragmentos sao proibidos no endereco base local.',
    });
  }

  const normalizedHost = parsed.hostname.toLowerCase();
  if (normalizedHost !== '127.0.0.1' && normalizedHost !== 'localhost') {
    return Object.freeze({
      ok: false,
      errorCode: 'NON_LOOPBACK_HOST_FORBIDDEN',
      messagePtBr:
        'Bloqueado por seguranca anti-SSRF: apenas 127.0.0.1 ou localhost sao aceitos (hosts remotos, rede interna e metadados sao recusados).',
    });
  }

  if (parsed.port.length === 0 || !/^\d+$/.test(parsed.port)) {
    return Object.freeze({
      ok: false,
      errorCode: 'PORT_REQUIRED',
      messagePtBr: 'Informe uma porta TCP explicita entre 1024 e 65535 (ex.: 11434 ou 8091).',
    });
  }

  const port = Number.parseInt(parsed.port, 10);
  if (
    !Number.isSafeInteger(port) ||
    port < PROMETHEUS_LOOPBACK_MIN_PORT ||
    port > PROMETHEUS_LOOPBACK_MAX_PORT
  ) {
    return Object.freeze({
      ok: false,
      errorCode: 'PORT_OUT_OF_RANGE',
      messagePtBr: 'Porta fora da faixa segura permitida (1024 a 65535).',
    });
  }

  // Reject any path suffix (including trailing slash / or /api) beyond origin
  const expectedOrigin = `http://${normalizedHost}:${port}`;
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    return Object.freeze({
      ok: false,
      errorCode: 'PATH_FORBIDDEN',
      messagePtBr: 'Caminhos extras sao proibidos no endereco base; informe apenas origem e porta.',
    });
  }
  if (trimmed.toLowerCase() !== expectedOrigin) {
    return Object.freeze({
      ok: false,
      errorCode: 'PATH_FORBIDDEN',
      messagePtBr: 'Informe exatamente http://127.0.0.1:<porta> ou http://localhost:<porta> sem caminhos.',
    });
  }

  return Object.freeze({
    ok: true,
    origin: expectedOrigin,
    hostname: normalizedHost,
    port,
  });
}

export interface DesktopOllamaSetupGuide {
  readonly ollamaModelName: string;
  readonly ollamaOriginsValue: string;
  readonly ggufUrl: string;
  readonly ggufFilename: string;
  readonly ggufBytes: number;
  readonly ggufSha256: string;
  readonly modelfileUrl: string;
  readonly modelfileFilename: string;
  readonly manifestUrl: string;
  readonly licenseUrl: string;
  readonly noticeUrl: string;
  readonly powershellCommands: string;
  readonly bashCommands: string;
  readonly stepsPtBr: readonly string[];
}

function resolveSafeOllamaOriginsValue(originUrl?: string): string {
  const canonicalOrigins = ['https://ecbyts.com', 'https://www.ecbyts.com'];
  if (typeof originUrl !== 'string' || originUrl.trim().length === 0) {
    return canonicalOrigins.join(',');
  }
  const trimmed = originUrl.trim();
  const loopbackCheck = validateDesktopLoopbackOrigin(trimmed);
  if (loopbackCheck.ok && !canonicalOrigins.includes(loopbackCheck.origin)) {
    return [...canonicalOrigins, loopbackCheck.origin].join(',');
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' &&
      parsed.username === '' &&
      parsed.password === '' &&
      !canonicalOrigins.includes(parsed.origin) &&
      (parsed.hostname === 'ecbyts.com' || parsed.hostname.endsWith('.ecbyts.com'))
    ) {
      return [...canonicalOrigins, parsed.origin].join(',');
    }
  } catch {
    // Ignore malformed custom origin and retain canonical production origins.
  }
  return canonicalOrigins.join(',');
}

export function buildDesktopOllamaSetupGuide(originUrl?: string): DesktopOllamaSetupGuide {
  const ollamaOriginsValue = resolveSafeOllamaOriginsValue(originUrl);
  const ggufUrl = PROMETHEUS_LOCAL_4B_GGUF_URL;
  const ggufFilename = PROMETHEUS_LOCAL_4B_GGUF_FILENAME;
  const ggufSha256 = PROMETHEUS_LOCAL_4B_SHA256;
  const modelfileUrl = PROMETHEUS_LOCAL_4B_MODELFILE_URL;
  const modelfileFilename = PROMETHEUS_LOCAL_4B_MODELFILE_FILENAME;
  const modelName = PROMETHEUS_LOCAL_4B_OLLAMA_MODEL_NAME;

  const powershellCommands = [
    '# Passo 1: baixar pesos GGUF (2,38 GB) e Modelfile oficial e conferir SHA-256',
    'New-Item -ItemType Directory -Force -Path .\\prometheus-local | Out-Null',
    'Set-Location .\\prometheus-local',
    `curl.exe -L -C - -o ${ggufFilename} "${ggufUrl}"`,
    `curl.exe -L -o ${modelfileFilename} "${modelfileUrl}"`,
    `$h = (Get-FileHash -Algorithm SHA256 ${ggufFilename}).Hash.ToLowerInvariant()`,
    `if ($h -ne "${ggufSha256}") { throw "SHA-256 divergente: $h" }`,
    `ollama create ${modelName} -f ${modelfileFilename}`,
    '',
    '# Passo 2: liberar o navegador para falar direto com seu Ollama local (custo R$ 0)',
    `$env:OLLAMA_ORIGINS="${ollamaOriginsValue}"`,
    'ollama serve',
  ].join('\n');

  const bashCommands = [
    '# Passo 1: baixar pesos GGUF (2,38 GB) e Modelfile oficial e conferir SHA-256',
    'mkdir -p ./prometheus-local && cd ./prometheus-local',
    `curl -L -C - -o ${ggufFilename} "${ggufUrl}"`,
    `curl -L -o ${modelfileFilename} "${modelfileUrl}"`,
    `echo "${ggufSha256}  ${ggufFilename}" | (sha256sum -c - 2>/dev/null || shasum -a 256 -c -)`,
    `ollama create ${modelName} -f ${modelfileFilename}`,
    '',
    '# Passo 2: liberar o navegador para falar direto com seu Ollama local (custo R$ 0)',
    `OLLAMA_ORIGINS="${ollamaOriginsValue}" ollama serve`,
  ].join('\n');

  const stepsPtBr: readonly string[] = Object.freeze([
    `1. Baixe o arquivo oficial (${PROMETHEUS_LOCAL_4B_DISPLAY_NAME}, 2,38 GB, licença Apache-2.0) e o Modelfile, valide o SHA-256 e crie o modelo com "ollama create ${modelName} -f ${modelfileFilename}".`,
    `2. Inicie o Ollama com OLLAMA_ORIGINS="${ollamaOriginsValue}" e clique em "Detectar Ollama / Servidor Local" nesta tela para conectar direto do seu navegador a custo R$ 0.`,
  ]);

  return Object.freeze({
    ollamaModelName: modelName,
    ollamaOriginsValue,
    ggufUrl,
    ggufFilename,
    ggufBytes: PROMETHEUS_LOCAL_4B_BYTES,
    ggufSha256,
    modelfileUrl,
    modelfileFilename,
    manifestUrl: PROMETHEUS_LOCAL_MANIFEST_URL,
    licenseUrl: PROMETHEUS_LOCAL_LICENSE_URL,
    noticeUrl: PROMETHEUS_LOCAL_NOTICE_URL,
    powershellCommands,
    bashCommands,
    stepsPtBr,
  });
}

export function selectPreferredOllamaModel(
  availableModels: readonly string[],
  preferredOverride?: string | null,
): string | null {
  const cleanList = availableModels
    .map((m) => (typeof m === 'string' ? m.trim() : ''))
    .filter((m) => m.length > 0);
  if (cleanList.length === 0) {
    return null;
  }

  if (typeof preferredOverride === 'string' && preferredOverride.trim().length > 0) {
    const wanted = preferredOverride.trim();
    const exactOverride = cleanList.find((m) => m === wanted);
    if (exactOverride !== undefined) {
      return exactOverride;
    }
  }

  const exact4b = cleanList.find(
    (m) =>
      m === PROMETHEUS_LOCAL_4B_OLLAMA_MODEL_NAME ||
      m.startsWith(`${PROMETHEUS_LOCAL_4B_OLLAMA_MODEL_NAME}:`),
  );
  if (exact4b !== undefined) {
    return exact4b;
  }

  const any1p7b = cleanList.find((m) => m.toLowerCase().startsWith('ecbt-qwen3-1p7b'));
  if (any1p7b !== undefined) {
    return any1p7b;
  }

  const anyEcbt = cleanList.find((m) => m.toLowerCase().startsWith('ecbt-'));
  if (anyEcbt !== undefined) {
    return anyEcbt;
  }

  return cleanList[0] ?? null;
}

export function formatMegabytesPtBr(bytes: number): string {
  const mb = Math.max(0, bytes) / (1024 * 1024);
  return mb.toLocaleString('pt-BR', {
    minimumFractionDigits: mb >= 100 ? 0 : 1,
    maximumFractionDigits: 1,
  });
}

export const PROMETHEUS_LOCAL_APP_COOP_HEADER = 'same-origin' as const;
export const PROMETHEUS_LOCAL_APP_COEP_HEADER = 'credentialless' as const;

export function isPrometheusLocalAppRoute(rawPathname: string): boolean {
  const pathOnly = (rawPathname.split(/[?#]/, 1)[0] ?? '').trim().toLowerCase();
  return (
    pathOnly === '/app' ||
    pathOnly === '/app/' ||
    pathOnly.startsWith('/app/') ||
    pathOnly === '/app.html'
  );
}

function appendMissingTokensToCspDirective(
  policy: string,
  directiveName: string,
  tokens: readonly string[],
  fallbackDirectivePrefix: string,
): string {
  const directiveRe = new RegExp(`(^|;\\s*)(${directiveName}\\s+[^;]+)`, 'i');
  const match = directiveRe.exec(policy);
  if (match === null) {
    return `${policy}; ${fallbackDirectivePrefix} ${tokens.join(' ')}`;
  }
  const existingDirective = match[2] ?? '';
  const existingParts = new Set(existingDirective.split(/\s+/).slice(1));
  const missing = tokens.filter((tok) => !existingParts.has(tok));
  if (missing.length === 0) {
    return policy;
  }
  return policy.replace(
    directiveRe,
    (_full, prefix: string, directive: string) => `${prefix}${directive} ${missing.join(' ')}`,
  );
}

/**
 * Surgically extends the `/app*` Content-Security-Policy for DEC-59 Prometheus Local:
 *  - Permits `'wasm-unsafe-eval'` and `blob:` in `script-src` (NEVER `'unsafe-eval'`).
 *  - Permits `blob:`, the official R2 open-weights origin, and localhost loopback ports (`8091`, `11434`) in `connect-src`.
 *  - Removes `upgrade-insecure-requests` exclusively on `/app*` so Chrome does NOT rewrite `http://127.0.0.1:11434` (Ollama) to HTTPS.
 *  - Preserves all other directives intact and leaves non-`/app` routes untouched.
 */
export function applyPrometheusLocalAppCsp(pathname: string, policy: string): string {
  if (!isPrometheusLocalAppRoute(pathname) || policy.trim().length === 0) {
    return policy;
  }

  let next = policy;
  next = appendMissingTokensToCspDirective(
    next,
    'script-src',
    ["'wasm-unsafe-eval'", 'blob:'],
    "script-src 'self'",
  );
  next = appendMissingTokensToCspDirective(
    next,
    'connect-src',
    ['blob:', ...PROMETHEUS_LOCAL_CSP_CONNECT_SOURCES],
    "connect-src 'self'",
  );

  if (!/(^|;\s*)worker-src\s+/i.test(next)) {
    next = `${next}; worker-src 'self' blob:`;
  }

  // Strip `upgrade-insecure-requests` ONLY on /app* so direct loopback HTTP (Ollama :11434 / :8091) works in Chrome.
  const filteredDirectives = next
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part.toLowerCase() !== 'upgrade-insecure-requests');

  return filteredDirectives.join('; ');
}

