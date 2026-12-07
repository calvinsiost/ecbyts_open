// AGPL-3.0-only - Clean-room client-facing AI Assistant (LGPD), DEC-59 Prometheus Local 2-Layer Runtime, Local Agent Harness, Public Hydrography Marketplace & MCP Access Panel (AT-095, AT-143, AT-163, AT-217).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  maskSensitiveDataBeforeEgress,
  type MaskSensitiveDataResult,
} from '../domain/aiUserChatPiiGuard.ts';
import { AERIALIM2PLUME_MARKETPLACE_SPEC } from '../domain/aerialim2plumeEngine.ts';
import {
  runEcbtSmallAgentHarness,
  type AgentHarnessRiskTier,
  type AgentHarnessRunResult,
  type EcbtSmallLlmInvokePayload,
  type EcbtSmallLlmInvokeResult,
} from '../domain/ecbtSmallAgentHarnessEngine.ts';
import { IBGE_HYDROGRAPHIC_REGIONS_CATALOG } from '../domain/unifiedMarketplaceRoyalties.ts';
import { ECBYTS_MCP_TOOLS_CATALOG } from '../domain/mcpServerRegistry.ts';
import {
  PROMETHEUS_LOCAL_1P7B_BYTES,
  PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
  PROMETHEUS_LOCAL_1P7B_MODEL_ID,
  PROMETHEUS_LOCAL_4B_DISPLAY_NAME,
  PROMETHEUS_LOCAL_4B_GGUF_URL,
  PROMETHEUS_LOCAL_4B_MODELFILE_URL,
  PROMETHEUS_LOCAL_4B_SHA256,
  PROMETHEUS_LOCAL_CANARY100_METRICS,
  PROMETHEUS_LOCAL_LICENSE_URL,
  PROMETHEUS_LOCAL_MANIFEST_URL,
  PROMETHEUS_LOCAL_NOTICE_URL,
  buildDesktopOllamaSetupGuide,
  formatMegabytesPtBr,
} from '../domain/prometheusLocalRuntimeEngine.ts';
import {
  evaluateCurrentBrowserEligibility,
  getActiveBrowserPrometheusStatusSync,
  getCachedDesktopPrometheusProbe,
  hasPreviouslyConnectedDesktopPrometheus,
  invokePrometheusLocalCascade,
  probeDesktopPrometheus,
  setSelectedDesktopPrometheusModel,
  type BrowserPrometheusLoadProgress,
  type BrowserPrometheusStatus,
  type DesktopPrometheusProbeResult,
  type PrometheusCascadeChatResult,
} from '../client/prometheusLocalDesktopClient.ts';

type LazyBrowserPrometheusRuntimeModule = typeof import('../client/prometheusLocalBrowserRuntime.ts');

// Dynamic-only loader so `@wllama/wllama` stays 100% outside `main-*.js` and outside initial panel render.
async function loadLazyBrowserPrometheusRuntime(): Promise<LazyBrowserPrometheusRuntimeModule> {
  return import('../client/prometheusLocalBrowserRuntime.ts');
}

const BROWSER_OPFS_CACHE_HINT_KEY = 'ecbyts.prometheus.browser_opfs_cached.v1';

export interface AssistantMarketplacePanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly authToken?: string | null;
  readonly authUserEmail?: string | null;
  readonly onCommitSnapshot?: (nextSnapshot: TwinProjectSnapshot, feedbackPtBr?: string) => void;
  readonly onNavigateTab?: (tabId: string) => void;
  readonly onActivateSubsurface3d?: () => void;
}

type EcosystemSubTab = 'ai_mcp' | 'watersheds_library' | 'marketplace_oss';

interface ProtectedChatReplyState {
  readonly textPtBr: string;
  readonly provenanceBadgePtBr: string;
  readonly layer: 'layer2_desktop' | 'layer1_browser' | 'layer0_deterministic';
  readonly piiRedacted: number;
  readonly secretsBlocked: number;
}

const AGENT_QUICK_CHIPS: readonly string[] = [
  'Rodar aerialim2plume (4 matrizes · Lean 4.36.0)',
  'Criar novo modelo com essas plumas do aerialim2plume',
  'Adicionar poço PM-12 em X=24 Y=12 e avaliar modelo',
  'Lançar benzeno 38 ug/L na campanha C2-2026 no PM-01 e recalcular',
  'Reduzir Sombra Lógica (otimizar malha) + gerar relatório técnico',
  'Compilar objetivo Lean 4 (reduzir benzeno em 80%)',
  'Emitir selo ISO 14021 (testar trava de segurança RT)',
];

function createDefaultBrowserStatus(): BrowserPrometheusStatus {
  const existing = getActiveBrowserPrometheusStatusSync();
  if (existing !== null) {
    return existing;
  }
  return Object.freeze({
    state: 'idle',
    loaded: false,
    cached: false,
    modelId: PROMETHEUS_LOCAL_1P7B_MODEL_ID,
    displayName: PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME,
    backend: 'wasm_simd_cpu',
    loadedBytes: 0,
    totalBytes: PROMETHEUS_LOCAL_1P7B_BYTES,
    progressPct: 0,
    lastTokPerSec: null,
    error: null,
  });
}

function readCachedOpfsHint(): boolean {
  try {
    return globalThis.localStorage?.getItem(BROWSER_OPFS_CACHE_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeCachedOpfsHint(cached: boolean): void {
  try {
    if (cached) {
      globalThis.localStorage?.setItem(BROWSER_OPFS_CACHE_HINT_KEY, '1');
    } else {
      globalThis.localStorage?.removeItem(BROWSER_OPFS_CACHE_HINT_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function riskTierPillInfo(riskTier: AgentHarnessRiskTier): {
  readonly label: string;
  readonly statusAttr: 'compliant' | 'alert_vp' | 'exceeded_vi';
} {
  if (riskTier === 'tier0_read') {
    return { label: 'Leitura', statusAttr: 'compliant' };
  }
  if (riskTier === 'tier1_reversible_edit') {
    return { label: 'Edição c/ Desfazer', statusAttr: 'alert_vp' };
  }
  return { label: 'Bloqueado · Exige RT/Dono', statusAttr: 'exceeded_vi' };
}

const DEMO_SECRET_SAMPLE = ['sk', 'demo', '99887766554433221100'].join('-');
const DEFAULT_ASSISTANT_PROMPT =
  `Cliente Maria Silva (maria.silva@industria.com.br, CPF 123.456.789-01) informou alteração no poço PM-02 com a chave ${DEMO_SECRET_SAMPLE}.`;

const MCP_PUBLIC_LINKS = [
  {
    href: '/llms.txt',
    label: '/llms.txt',
    description: 'Guia estruturado em texto para leitura rápida por assistentes de IA.',
  },
  {
    href: '/.well-known/agent-card.json',
    label: '/.well-known/agent-card.json',
    description: 'Cartão de descoberta com capacidades públicas do Gêmeo Digital.',
  },
  {
    href: '/.well-known/ecbt-v2.schema.json',
    label: '/.well-known/ecbt-v2.schema.json',
    description: 'Esquema aberto do envelope de custódia digital dos projetos.',
  },
  {
    href: '/api/health/agent-readiness',
    label: '/api/health/agent-readiness',
    description: 'Consulta de disponibilidade e escopos suportados para agentes externos.',
  },
] as const;

const ECOSYSTEM_SUBMODULE_LINKS = [
  {
    href: '/library',
    label: 'Biblioteca (/library)',
    description: 'Bacias hidrográficas, presets setoriais, compostos CAS e catálogo PDPLU.',
  },
  {
    href: '/marketplace',
    label: 'Marketplace (/marketplace)',
    description: 'Pacotes técnicos, modelos abertos e extensões da comunidade.',
  },
  {
    href: '/api-docs',
    label: 'API & MCP (/api-docs)',
    description: 'Documentação de endpoints abertos, JSON-RPC MCP e integrações.',
  },
] as const;

export function AssistantMarketplacePanel({
  snapshot,
  authToken,
  authUserEmail,
  onCommitSnapshot,
  onNavigateTab,
  onActivateSubsurface3d,
}: AssistantMarketplacePanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<EcosystemSubTab>('ai_mcp');
  const [promptInput, setPromptInput] = useState(DEFAULT_ASSISTANT_PROMPT);
  const [privacyPreview, setPrivacyPreview] = useState<MaskSensitiveDataResult | null>(null);
  const [protectedChatRunning, setProtectedChatRunning] = useState<boolean>(false);
  const [protectedChatReply, setProtectedChatReply] = useState<ProtectedChatReplyState | null>(null);
  const [biomeFilter, setBiomeFilter] = useState<string>('ALL');

  const browserEligibility = useMemo(() => evaluateCurrentBrowserEligibility(), []);
  const desktopGuide = useMemo(
    () => buildDesktopOllamaSetupGuide(globalThis.location?.origin ?? 'https://ecbyts.com'),
    [],
  );

  const [desktopProbe, setDesktopProbe] = useState<DesktopPrometheusProbeResult | null>(() =>
    getCachedDesktopPrometheusProbe(),
  );
  const [desktopProbing, setDesktopProbing] = useState<boolean>(false);
  const [selectedDesktopModel, setSelectedDesktopModel] = useState<string>(
    () => getCachedDesktopPrometheusProbe()?.activeModel ?? '',
  );
  const [setupScriptTab, setSetupScriptTab] = useState<'powershell' | 'bash'>('powershell');
  const [copyFeedbackPtBr, setCopyFeedbackPtBr] = useState<string | null>(null);

  const [browserStatus, setBrowserStatus] = useState<BrowserPrometheusStatus>(() =>
    createDefaultBrowserStatus(),
  );
  const [browserProgress, setBrowserProgress] = useState<BrowserPrometheusLoadProgress | null>(
    null,
  );
  const [opfsCachedHint, setOpfsCachedHint] = useState<boolean>(() => readCachedOpfsHint());
  const [checkingOpfsCache, setCheckingOpfsCache] = useState<boolean>(false);
  const browserAbortRef = useRef<AbortController | null>(null);

  const [agentInput, setAgentInput] = useState<string>(AGENT_QUICK_CHIPS[0] ?? '');
  const [agentRunning, setAgentRunning] = useState<boolean>(false);
  const [agentRunResult, setAgentRunResult] = useState<AgentHarnessRunResult | null>(null);
  const [agentProvenanceBadge, setAgentProvenanceBadge] = useState<string>('CHECKED');
  const [undoSnapshot, setUndoSnapshot] = useState<TwinProjectSnapshot | null>(null);
  const [agentErrorPtBr, setAgentErrorPtBr] = useState<string | null>(null);

  const hasAuthenticatedSession =
    (typeof authToken === 'string' && authToken.trim().length > 0) ||
    (typeof authUserEmail === 'string' && authUserEmail.trim().length > 0);

  async function refreshDesktopProbe(): Promise<void> {
    setDesktopProbing(true);
    try {
      const nextProbe = await probeDesktopPrometheus({
        preferredOllamaModel: selectedDesktopModel || null,
      });
      setDesktopProbe(nextProbe);
      if (nextProbe.activeModel !== null) {
        setSelectedDesktopModel(nextProbe.activeModel);
      }
    } finally {
      setDesktopProbing(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const isMobileDevice =
      browserEligibility.reasonCode === 'MOBILE_PROTECTED_DETERMINISTIC_ONLY';

    // Never auto-probe loopback on mobile or first desktop visit (0 console ERR_CONNECTION_REFUSED).
    // Only reconnect automatically on desktop if user previously connected Ollama / local server.
    if (!isMobileDevice && hasPreviouslyConnectedDesktopPrometheus()) {
      setDesktopProbing(true);
      void probeDesktopPrometheus({ abortSignal: controller.signal })
        .then((probeRes) => {
          if (!mounted) return;
          setDesktopProbe(probeRes);
          if (probeRes.activeModel !== null) {
            setSelectedDesktopModel(probeRes.activeModel);
          }
        })
        .finally(() => {
          if (mounted) {
            setDesktopProbing(false);
          }
        });
    }

    // Only touch lazy runtime module on mount if user previously cached the 1.7B model in OPFS.
    if (browserEligibility.eligible && readCachedOpfsHint()) {
      void loadLazyBrowserPrometheusRuntime()
        .then(async (runtime) => {
          const cached = await runtime.hasCachedBrowserPrometheusModel();
          if (!mounted) return;
          setOpfsCachedHint(cached);
          writeCachedOpfsHint(cached);
          setBrowserStatus(runtime.getBrowserPrometheusStatus());
        })
        .catch(() => {
          if (!mounted) return;
          setOpfsCachedHint(false);
        });
    }

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [browserEligibility.eligible, browserEligibility.reasonCode]);

  useEffect(() => {
    let active = true;
    void maskSensitiveDataBeforeEgress(promptInput).then((result) => {
      if (active) {
        setPrivacyPreview(result);
      }
    });
    return () => {
      active = false;
    };
  }, [promptInput]);

  async function handleActivateBrowserPrometheus(): Promise<void> {
    if (!browserEligibility.eligible) {
      return;
    }
    if (browserStatus.state === 'downloading' || browserStatus.state === 'loading') {
      return;
    }

    const controller = new AbortController();
    browserAbortRef.current = controller;
    setBrowserProgress({
      loaded: 0,
      total: PROMETHEUS_LOCAL_1P7B_BYTES,
      percent: 0,
      phase: browserStatus.cached || opfsCachedHint ? 'loading' : 'downloading',
    });

    try {
      const runtime = await loadLazyBrowserPrometheusRuntime();
      const nextStatus = await runtime.loadBrowserPrometheusModel(
        (progress) => {
          setBrowserProgress(progress);
          setBrowserStatus(runtime.getBrowserPrometheusStatus());
        },
        controller.signal,
      );
      setBrowserStatus(nextStatus);
      if (nextStatus.loaded) {
        setOpfsCachedHint(true);
        writeCachedOpfsHint(true);
      }
    } catch {
      setBrowserStatus((prev) =>
        Object.freeze({
          ...prev,
          state: 'error',
          loaded: false,
          error: 'Não foi possível carregar o modelo local no navegador. A Camada 0 segue ativa.',
        }),
      );
    } finally {
      browserAbortRef.current = null;
      setBrowserProgress(null);
    }
  }

  function handleCancelBrowserPrometheusLoad(): void {
    browserAbortRef.current?.abort();
  }

  async function handleCheckOpfsCacheOnDemand(): Promise<void> {
    if (!browserEligibility.eligible || checkingOpfsCache) {
      return;
    }
    setCheckingOpfsCache(true);
    try {
      const runtime = await loadLazyBrowserPrometheusRuntime();
      const cached = await runtime.hasCachedBrowserPrometheusModel();
      setOpfsCachedHint(cached);
      writeCachedOpfsHint(cached);
      setBrowserStatus(runtime.getBrowserPrometheusStatus());
    } finally {
      setCheckingOpfsCache(false);
    }
  }

  async function handleUnloadBrowserPrometheus(): Promise<void> {
    const runtime = await loadLazyBrowserPrometheusRuntime();
    const nextStatus = await runtime.unloadBrowserPrometheus();
    setBrowserStatus(nextStatus);
  }

  async function handleClearBrowserPrometheusCache(): Promise<void> {
    const runtime = await loadLazyBrowserPrometheusRuntime();
    const nextStatus = await runtime.clearBrowserPrometheusCache();
    setBrowserStatus(nextStatus);
    setOpfsCachedHint(false);
    writeCachedOpfsHint(false);
  }

  function handleSelectDesktopModel(nextModel: string): void {
    setSelectedDesktopModel(nextModel);
    setSelectedDesktopPrometheusModel(nextModel);
    setDesktopProbe((prev) =>
      prev !== null
        ? Object.freeze({
            ...prev,
            activeModel: nextModel,
          })
        : prev,
    );
  }

  async function handleCopySetupScript(): Promise<void> {
    const scriptText =
      setupScriptTab === 'powershell' ? desktopGuide.powershellCommands : desktopGuide.bashCommands;
    try {
      await globalThis.navigator?.clipboard?.writeText(scriptText);
      setCopyFeedbackPtBr(
        setupScriptTab === 'powershell'
          ? 'Comandos PowerShell copiados.'
          : 'Comandos Bash copiados.',
      );
    } catch {
      setCopyFeedbackPtBr('Selecione e copie o bloco de comandos manualmente.');
    }
  }

  async function executeAgentCommand(commandText: string): Promise<void> {
    const cleaned = commandText.trim();
    if (cleaned.length === 0 || agentRunning) {
      return;
    }
    setAgentRunning(true);
    setAgentErrorPtBr(null);
    let lastCascade: PrometheusCascadeChatResult | null = null;

    try {
      const hasAnyLocalNeuralActive =
        desktopProbe?.available === true || browserStatus.loaded === true;

      const llmInvoke = hasAnyLocalNeuralActive
        ? async (reqPayload: EcbtSmallLlmInvokePayload): Promise<EcbtSmallLlmInvokeResult> => {
            const cascadeRes = await invokePrometheusLocalCascade({
              messages: reqPayload.messages,
              maxTokens: reqPayload.max_tokens,
              temperature: reqPayload.temperature,
              authToken,
              desktopProbe,
              preferredDesktopModel: selectedDesktopModel || null,
            });
            lastCascade = cascadeRes;
            if (cascadeRes.layer === 'layer1_browser') {
              const latestBrowser = getActiveBrowserPrometheusStatusSync();
              if (latestBrowser !== null) {
                setBrowserStatus(latestBrowser);
              }
            }
            if (!cascadeRes.ok) {
              return { ok: false, error: cascadeRes.error ?? 'prometheus_local_offline' };
            }
            return {
              ok: true,
              text: cascadeRes.text,
              model: cascadeRes.model,
              tokens: cascadeRes.tokens,
            };
          }
        : undefined;

      const result = await runEcbtSmallAgentHarness({
        userRequest: cleaned,
        snapshot,
        ...(llmInvoke !== undefined ? { llmInvoke } : {}),
      });
      setAgentRunResult(result);
      const resolvedCascade = lastCascade as PrometheusCascadeChatResult | null;
      if (resolvedCascade !== null && resolvedCascade.ok) {
        setAgentProvenanceBadge(resolvedCascade.provenanceBadgePtBr);
      } else {
        setAgentProvenanceBadge('CHECKED');
      }

      if (result.snapshotMutated) {
        setUndoSnapshot(result.beforeSnapshot);
        onCommitSnapshot?.(result.afterSnapshot, result.assistantSummaryPtBr);
      }
      if (result.navigationTarget !== null) {
        if (result.navigationTarget === 'subsolo_3d') {
          if (onActivateSubsurface3d !== undefined) {
            onActivateSubsurface3d();
          } else {
            onNavigateTab?.('studio');
          }
        } else {
          onNavigateTab?.(result.navigationTarget);
        }
      }
    } catch {
      setAgentErrorPtBr(
        'Não foi possível concluir a execução do agente local. Verifique o comando e tente novamente.',
      );
    } finally {
      setAgentRunning(false);
    }
  }

  async function handleSendProtectedLgpdChat(): Promise<void> {
    const trimmed = promptInput.trim();
    if (trimmed.length === 0 || protectedChatRunning) {
      return;
    }
    setProtectedChatRunning(true);
    try {
      const masked = await maskSensitiveDataBeforeEgress(trimmed);
      setPrivacyPreview(masked);
      const cascadeRes = await invokePrometheusLocalCascade({
        messages: [
          {
            role: 'system',
            content:
              `Você é o assistente técnico local Prometheus do projeto "${snapshot.title}" (EPSG:${snapshot.crsEpsg}). Responda em português claro, conciso e sem inventar valores laboratoriais.`,
          },
          {
            role: 'user',
            content: masked.egressText,
          },
        ],
        maxTokens: 220,
        temperature: 0.1,
        authToken,
        desktopProbe,
        preferredDesktopModel: selectedDesktopModel || null,
      });

      if (cascadeRes.layer === 'layer1_browser') {
        const latestBrowser = getActiveBrowserPrometheusStatusSync();
        if (latestBrowser !== null) {
          setBrowserStatus(latestBrowser);
        }
      }

      if (cascadeRes.ok && cascadeRes.text.length > 0) {
        setProtectedChatReply({
          textPtBr: cascadeRes.text,
          provenanceBadgePtBr: cascadeRes.provenanceBadgePtBr,
          layer: cascadeRes.layer,
          piiRedacted: masked.redactionStats.totalPiiRedactions,
          secretsBlocked: masked.redactionStats.secretCount,
        });
      } else {
        setProtectedChatReply({
          textPtBr:
            `Camada 0 (Determinístico Offline · CHECKED): texto sanitizado localmente (${masked.redactionStats.totalPiiRedactions} dado(s) pessoal(is) protegido(s) e ${masked.redactionStats.secretCount} chave(s) bloqueada(s)). Ative a Camada 1 no navegador (1,05 GB) ou conecte o Ollama 4B na Camada 2 para respostas neurais a custo R$ 0.`,
          provenanceBadgePtBr: 'CHECKED',
          layer: 'layer0_deterministic',
          piiRedacted: masked.redactionStats.totalPiiRedactions,
          secretsBlocked: masked.redactionStats.secretCount,
        });
      }
    } finally {
      setProtectedChatRunning(false);
    }
  }

  function handleUndoLastAgentAction(): void {
    if (undoSnapshot === null) {
      return;
    }
    onCommitSnapshot?.(
      undoSnapshot,
      'Última edição do agente local desfeita: snapshot anterior restaurado integralmente.',
    );
    setUndoSnapshot(null);
  }

  function handleDownloadGeneratedReport(): void {
    const markdown = agentRunResult?.generatedReportMarkdown;
    if (typeof markdown !== 'string' || markdown.length === 0) {
      return;
    }
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `relatorio-ecbyts-${snapshot.projectId || 'projeto'}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  const filteredWatersheds = useMemo(() => {
    if (biomeFilter === 'ALL') {
      return IBGE_HYDROGRAPHIC_REGIONS_CATALOG;
    }
    return IBGE_HYDROGRAPHIC_REGIONS_CATALOG.filter((region) =>
      region.predominantBiomes.some((biome) => biome === biomeFilter),
    );
  }, [biomeFilter]);

  const protectedText = privacyPreview ? privacyPreview.egressText : 'Aplicando proteção local...';
  const protectedPiiCount = privacyPreview?.redactionStats.totalPiiRedactions ?? 0;
  const blockedSecretCount = privacyPreview?.redactionStats.secretCount ?? 0;

  const isDesktopOnline = desktopProbe?.available === true;
  const activeDesktopModelLabel =
    selectedDesktopModel || desktopProbe?.activeModel || PROMETHEUS_LOCAL_4B_DISPLAY_NAME;
  const isBrowserLoaded = browserStatus.loaded;
  const isBrowserBusy =
    browserStatus.state === 'downloading' || browserStatus.state === 'loading';
  const isBrowserCached = browserStatus.cached || opfsCachedHint;

  const activeLayerBadge = isDesktopOnline
    ? {
        status: 'compliant' as const,
        attr: 'online',
        label: `Desktop Local ONLINE (${activeDesktopModelLabel} · direto do navegador · R$ 0)`,
      }
    : isBrowserLoaded
      ? {
          status: 'compliant' as const,
          attr: 'online',
          label: `ONLINE no Navegador (${browserStatus.backend === 'webgpu_plus_wasm' ? 'WebGPU/WASM' : 'WASM Multi-Thread'} · R$ 0)`,
        }
      : {
          status: 'alert_vp' as const,
          attr: 'offline',
          label: 'Camada 0 · Determinístico Offline (0 MB · R$ 0)',
        };

  const progressLoadedBytes = browserProgress?.loaded ?? browserStatus.loadedBytes;
  const progressTotalBytes = browserProgress?.total ?? browserStatus.totalBytes;
  const progressPct = browserProgress?.percent ?? browserStatus.progressPct;

  return (
    <main class="view-container" data-ecbyts-panel="assistant-marketplace">
      <section class="panel-card" data-ecbyts-section="ecosystem-submodules-launcher">
        <div class="panel-header" style={{ marginBlockEnd: '0.85rem' }}>
          <div style={{ minWidth: 0 }}>
            <h2 class="panel-title">Submódulos do Ecossistema</h2>
            <p class="panel-subtitle">
              Assistente IA local Prometheus (custo R$ 0) com proteção LGPD, acesso MCP, catálogo de bacias CNRH/IBGE e ecossistema aberto vinculados ao projeto {snapshot.title} (EPSG:{snapshot.crsEpsg}).
            </p>
          </div>
          <div class="studio-submodule-links">
            {ECOSYSTEM_SUBMODULE_LINKS.map((link) => (
              <a
                key={link.href}
                class="btn btn-sm"
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: 'none' }}
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div
          class="studio-subtabs"
          role="tablist"
          aria-label="Submódulos do Ecossistema"
          data-ecbyts-subtabs="assistant-marketplace"
        >
          <button
            type="button"
            role="tab"
            class={`studio-subtab-btn${activeSubTab === 'ai_mcp' ? ' active' : ''}`}
            aria-selected={activeSubTab === 'ai_mcp'}
            data-subtab="ai_mcp"
            onClick={() => setActiveSubTab('ai_mcp')}
          >
            <span>Assistente IA &amp; MCP</span>
            <span class="studio-subtab-badge">LGPD</span>
          </button>
          <button
            type="button"
            role="tab"
            class={`studio-subtab-btn${activeSubTab === 'watersheds_library' ? ' active' : ''}`}
            aria-selected={activeSubTab === 'watersheds_library'}
            data-subtab="watersheds_library"
            onClick={() => setActiveSubTab('watersheds_library')}
          >
            <span>Catálogo de Bacias &amp; Presets (Submódulo /library)</span>
            <span class="studio-subtab-badge">{IBGE_HYDROGRAPHIC_REGIONS_CATALOG.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            class={`studio-subtab-btn${activeSubTab === 'marketplace_oss' ? ' active' : ''}`}
            aria-selected={activeSubTab === 'marketplace_oss'}
            data-subtab="marketplace_oss"
            onClick={() => setActiveSubTab('marketplace_oss')}
          >
            <span>Marketplace &amp; Open-Source</span>
            <span class="studio-subtab-badge">{ECBYTS_MCP_TOOLS_CATALOG.length} MCP</span>
          </button>
        </div>

        {activeSubTab === 'ai_mcp' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 0 }}>
            <section
              class="panel-card"
              style={{ margin: 0, minWidth: 0 }}
              data-ecbyts-section="prometheus-local-runtime"
            >
              <div class="panel-header" style={{ marginBlockEnd: '0.75rem' }}>
                <div style={{ minWidth: 0 }}>
                  <h3 class="panel-title">Motor de IA Local (Prometheus · Custo R$ 0)</h3>
                  <p class="panel-subtitle">
                    Execução em cascata automática no seu computador sem mensalidade de API: Camada 2 (Desktop 4B se online) para Camada 1 (Navegador 1.7B se carregado) para Camada 0 (Determinístico Offline). Proteção LGPD aplicada antes de qualquer envio neural.
                  </p>
                </div>
                <span
                  class="status-badge"
                  data-status={activeLayerBadge.status}
                  data-ecbyts-llm-status={activeLayerBadge.attr}
                >
                  {activeLayerBadge.label}
                </span>
              </div>

              <div class="cards-grid-3">
                <article
                  class="module-card prometheus-layer-card"
                  data-testid="prometheus-layer0-card"
                >
                  <span class="module-code">CAMADA 0 · 0 MB · CHECKED</span>
                  <h4 class="module-title">Determinístico Offline (0 MB)</h4>
                  <p class="module-desc" style={{ margin: 0 }}>
                    Sempre ativo no navegador sem baixar arquivos. Oculta dados pessoais (LGPD), bloqueia chaves e roda todos os cálculos e verificadores normativos (CONAMA, CETESB e ISO 14021) com prova verificável (CHECKED).
                  </p>
                  <div class="prometheus-actions-row">
                    <span class="status-badge" data-status="compliant">
                      Sempre Ativo · CHECKED · R$ 0
                    </span>
                  </div>
                </article>

                <article
                  class="module-card prometheus-layer-card"
                  data-testid="prometheus-layer1-card"
                >
                  <span class="module-code">CAMADA 1 · 1,05 GB · APACHE-2.0</span>
                  <h4 class="module-title">
                    Navegador Local ({PROMETHEUS_LOCAL_1P7B_DISPLAY_NAME})
                  </h4>
                  <p class="module-desc" style={{ margin: 0 }}>
                    Roda direto na aba em WASM Multi-Thread Local (R$ 0), compatível com notebooks de 8 GB ou mais sem travar drivers de vídeo integrado, salvo no cache local (OPFS). Canary-100: {PROMETHEUS_LOCAL_CANARY100_METRICS.layer1Browser1p7b.pureNeuralPct}% neural puro e {PROMETHEUS_LOCAL_CANARY100_METRICS.layer1Browser1p7b.verifiedStackPct}% na pilha com verificadores.
                  </p>

                  {!browserEligibility.eligible && (
                    <>
                      <div
                        class="prometheus-guard-box"
                        data-testid="prometheus-browser-hardware-guard"
                        role="status"
                      >
                        {browserEligibility.userMessagePtBr}
                      </div>
                      <div class="prometheus-actions-row">
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-testid="prometheus-browser-activate-btn"
                          disabled
                        >
                          Baixar e Ativar no Navegador (1,05 GB · R$ 0)
                        </button>
                      </div>
                    </>
                  )}

                  {browserEligibility.eligible && isBrowserLoaded && (
                    <>
                      <div class="prometheus-actions-row">
                        <span
                          class="status-badge"
                          data-status="compliant"
                          data-testid="prometheus-browser-online-badge"
                        >
                          ONLINE no Navegador (
                          {browserStatus.backend === 'webgpu_plus_wasm'
                            ? 'WebGPU/WASM'
                            : 'WASM Multi-Thread'}{' '}
                          · R$ 0)
                        </span>
                      </div>
                      <p class="panel-subtitle" style={{ margin: 0 }}>
                        {browserStatus.lastTokPerSec !== null
                          ? `Velocidade real medida: ${browserStatus.lastTokPerSec.toFixed(1)} tok/s`
                          : 'Modelo pronto na memória da aba · velocidade (tok/s) medida na próxima resposta.'}
                      </p>
                      <div class="prometheus-actions-row">
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-testid="prometheus-browser-unload-btn"
                          onClick={() => void handleUnloadBrowserPrometheus()}
                        >
                          Descarregar da RAM
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-testid="prometheus-browser-clear-cache-btn"
                          onClick={() => void handleClearBrowserPrometheusCache()}
                        >
                          Limpar Cache Local
                        </button>
                      </div>
                    </>
                  )}

                  {browserEligibility.eligible && isBrowserBusy && (
                    <div class="prometheus-progress-wrap" data-testid="prometheus-browser-progress">
                      <progress
                        class="prometheus-progress-native"
                        max={100}
                        value={Math.min(100, Math.max(0, progressPct))}
                        aria-label="Progresso do download e carregamento do modelo local"
                      />
                      <p class="panel-subtitle" style={{ margin: 0 }}>
                        {formatMegabytesPtBr(progressLoadedBytes)} MB /{' '}
                        {formatMegabytesPtBr(progressTotalBytes)} MB ({progressPct.toFixed(1)}%) ·{' '}
                        {browserProgress?.phase === 'loading'
                          ? 'Inicializando modelo na RAM...'
                          : 'Baixando pesos para cache local (OPFS)...'}
                      </p>
                      <div class="prometheus-actions-row">
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-testid="prometheus-browser-cancel-btn"
                          onClick={handleCancelBrowserPrometheusLoad}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  {browserEligibility.eligible && !isBrowserLoaded && !isBrowserBusy && (
                    <>
                      <div class="prometheus-actions-row">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          data-testid="prometheus-browser-activate-btn"
                          onClick={() => void handleActivateBrowserPrometheus()}
                        >
                          {isBrowserCached
                            ? 'Carregar do Cache Local'
                            : 'Baixar e Ativar no Navegador (1,05 GB · R$ 0)'}
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          disabled={checkingOpfsCache}
                          onClick={() => void handleCheckOpfsCacheOnDemand()}
                        >
                          {checkingOpfsCache ? 'Verificando...' : 'Verificar Cache Local'}
                        </button>
                        {isBrowserCached && (
                          <button
                            type="button"
                            class="btn btn-sm"
                            data-testid="prometheus-browser-clear-cache-btn"
                            onClick={() => void handleClearBrowserPrometheusCache()}
                          >
                            Limpar Cache Local
                          </button>
                        )}
                      </div>
                      {browserStatus.error !== null && (
                        <p class="panel-subtitle" role="alert" style={{ margin: 0 }}>
                          {browserStatus.error}
                        </p>
                      )}
                    </>
                  )}
                </article>

                <article
                  class="module-card prometheus-layer-card"
                  data-testid="prometheus-layer2-card"
                >
                  <span class="module-code">CAMADA 2 · 2,38 GB · 78% · R$ 0</span>
                  <h4 class="module-title">
                    Desktop Local Direto ({PROMETHEUS_LOCAL_4B_DISPLAY_NAME})
                  </h4>
                  <p class="module-desc" style={{ margin: 0 }}>
                    Conecta direto do seu navegador ao Ollama (:11434) ou servidor local (:8091) na sua própria máquina, sem passar pela nuvem. Canary-100: {PROMETHEUS_LOCAL_CANARY100_METRICS.layer2Desktop4b.pureNeuralPct}% neural puro, {PROMETHEUS_LOCAL_CANARY100_METRICS.layer2Desktop4b.verifiedStackPct}% na pilha com verificadores e {PROMETHEUS_LOCAL_CANARY100_METRICS.layer2Desktop4b.ecbyActionsPct}% em ações Ecby.
                  </p>

                  {isDesktopOnline && (
                    <div class="prometheus-actions-row">
                      <span
                        class="status-badge"
                        data-status="compliant"
                        data-testid="prometheus-desktop-online-badge"
                      >
                        Desktop Local ONLINE ({activeDesktopModelLabel} · direto do navegador · R$ 0)
                      </span>
                    </div>
                  )}

                  <div class="prometheus-actions-row">
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-testid="prometheus-desktop-probe-btn"
                      disabled={desktopProbing}
                      onClick={() => void refreshDesktopProbe()}
                    >
                      {desktopProbing
                        ? 'Detectando servidor local...'
                        : 'Detectar Ollama / Servidor Local'}
                    </button>
                  </div>

                  {isDesktopOnline &&
                    desktopProbe !== null &&
                    desktopProbe.availableModels.length > 0 && (
                      <label class="control-field" style={{ minWidth: 0, margin: 0 }}>
                        <span class="control-label">Modelo instalado no Desktop</span>
                        <select
                          class="select-input"
                          data-testid="prometheus-desktop-model-select"
                          value={selectedDesktopModel}
                          onChange={(event) => handleSelectDesktopModel(event.currentTarget.value)}
                        >
                          {desktopProbe.availableModels.map((modelName) => (
                            <option key={modelName} value={modelName}>
                              {modelName}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                  <details
                    class="studio-collapsible-details"
                    data-testid="prometheus-desktop-setup-accordion"
                  >
                    <summary>
                      <span>Como instalar no Desktop (Ollama 4B · 2 passos)</span>
                      <span class="kpi-meta">Expandir</span>
                    </summary>
                    <div
                      class="studio-collapsible-body"
                      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
                    >
                      {desktopGuide.stepsPtBr.map((stepText) => (
                        <p key={stepText} class="panel-subtitle" style={{ margin: 0 }}>
                          {stepText}
                        </p>
                      ))}

                      <div class="prometheus-actions-row">
                        <button
                          type="button"
                          class={`btn btn-sm${setupScriptTab === 'powershell' ? ' btn-primary' : ''}`}
                          onClick={() => {
                            setSetupScriptTab('powershell');
                            setCopyFeedbackPtBr(null);
                          }}
                        >
                          PowerShell (Windows)
                        </button>
                        <button
                          type="button"
                          class={`btn btn-sm${setupScriptTab === 'bash' ? ' btn-primary' : ''}`}
                          onClick={() => {
                            setSetupScriptTab('bash');
                            setCopyFeedbackPtBr(null);
                          }}
                        >
                          Bash (macOS / Linux)
                        </button>
                        <button
                          type="button"
                          class="btn btn-sm"
                          onClick={() => void handleCopySetupScript()}
                        >
                          Copiar comandos
                        </button>
                      </div>

                      {copyFeedbackPtBr !== null && (
                        <p class="panel-subtitle" style={{ margin: 0 }}>
                          {copyFeedbackPtBr}
                        </p>
                      )}

                      <pre
                        class="hash-box"
                        style={{
                          margin: 0,
                          whiteSpace: 'pre-wrap',
                          overflowX: 'auto',
                        }}
                      >
                        {setupScriptTab === 'powershell'
                          ? desktopGuide.powershellCommands
                          : desktopGuide.bashCommands}
                      </pre>

                      <div class="prometheus-links-row">
                        <a
                          class="btn btn-sm"
                          href={PROMETHEUS_LOCAL_4B_GGUF_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'none' }}
                        >
                          GGUF 2,38 GB
                        </a>
                        <a
                          class="btn btn-sm"
                          href={PROMETHEUS_LOCAL_4B_MODELFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'none' }}
                        >
                          Modelfile
                        </a>
                        <a
                          class="btn btn-sm"
                          href={PROMETHEUS_LOCAL_LICENSE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'none' }}
                        >
                          LICENSE Apache-2.0
                        </a>
                        <a
                          class="btn btn-sm"
                          href={PROMETHEUS_LOCAL_NOTICE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'none' }}
                        >
                          NOTICE.txt
                        </a>
                        <a
                          class="btn btn-sm"
                          href={PROMETHEUS_LOCAL_MANIFEST_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ textDecoration: 'none' }}
                        >
                          manifest.json
                        </a>
                      </div>

                      <div class="hash-box" style={{ margin: 0 }}>
                        SHA-256 (4B GGUF): {PROMETHEUS_LOCAL_4B_SHA256}
                      </div>
                    </div>
                  </details>
                </article>
              </div>
            </section>

            <section
              class="panel-card"
              style={{ margin: 0, minWidth: 0 }}
              data-ecbyts-section="ecbt-small-agent-harness"
            >
              <div class="panel-header" style={{ marginBlockEnd: '0.75rem' }}>
                <div style={{ minWidth: 0 }}>
                  <h3 class="panel-title">Agente Autônomo Local (Prometheus · Custo R$ 0)</h3>
                  <p class="panel-subtitle">
                    Execute ações multi-etapa no Gêmeo Digital com governança CapMask (Leitura, Edição reversível em 1 clique e Trava Humana RT/2FA), cascata automática Camada 2 para Camada 1 para Camada 0, proteção LGPD e custo zero.
                  </p>
                </div>
                <span class="status-badge" data-status={activeLayerBadge.status}>
                  Proveniência: {agentProvenanceBadge}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.45rem',
                  marginBlockEnd: '0.75rem',
                }}
              >
                {AGENT_QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    class="btn btn-sm"
                    disabled={agentRunning}
                    onClick={() => {
                      setAgentInput(chip);
                      void executeAgentCommand(chip);
                    }}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <label class="control-field" style={{ minWidth: 0, marginBlockEnd: '0.65rem' }}>
                <span class="control-label">
                  Comando para o Agente Autônomo ({snapshot.title})
                </span>
                <textarea
                  class="textarea-input"
                  rows={3}
                  value={agentInput}
                  aria-label="Comando para o Agente Autônomo Local"
                  onInput={(event) => setAgentInput(event.currentTarget.value)}
                />
              </label>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '0.55rem',
                }}
              >
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={agentRunning || agentInput.trim().length === 0}
                  onClick={() => void executeAgentCommand(agentInput)}
                >
                  {agentRunning ? 'Executando agente local...' : 'Executar Agente (R$ 0)'}
                </button>

                {undoSnapshot !== null && (
                  <button
                    type="button"
                    class="btn btn-sm"
                    onClick={handleUndoLastAgentAction}
                  >
                    Desfazer última ação
                  </button>
                )}

                {agentRunResult?.generatedReportMarkdown !== null &&
                  agentRunResult?.generatedReportMarkdown !== undefined && (
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={handleDownloadGeneratedReport}
                    >
                      Baixar Relatório (.md)
                    </button>
                  )}
              </div>

              {agentErrorPtBr !== null && (
                <p
                  class="panel-subtitle"
                  role="alert"
                  style={{ marginBlockStart: '0.65rem', marginBlockEnd: 0 }}
                >
                  {agentErrorPtBr}
                </p>
              )}

              {agentRunResult !== null && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                    marginBlockStart: '0.85rem',
                  }}
                  data-ecbyts-agent-run-id={agentRunResult.runId}
                >
                  <div class="prometheus-actions-row">
                    <span class="status-badge" data-status="compliant">
                      CHECKED · Etapas Determinísticas
                    </span>
                    {agentRunResult.llmNarrativePtBr !== null && (
                      <span class="status-badge" data-status="compliant">
                        {agentProvenanceBadge}
                      </span>
                    )}
                  </div>

                  <p class="panel-subtitle" style={{ margin: 0 }}>
                    <strong>{agentRunResult.assistantSummaryPtBr}</strong>
                  </p>

                  {agentRunResult.llmNarrativePtBr !== null && (
                    <div class="module-card" style={{ minWidth: 0 }}>
                      <span class="module-code">
                        COMENTÁRIO TÉCNICO · {agentProvenanceBadge} · R$ 0
                      </span>
                      <p class="module-desc" style={{ marginBlockEnd: 0 }}>
                        {agentRunResult.llmNarrativePtBr}
                      </p>
                    </div>
                  )}

                  <ol
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.5rem',
                      listStyle: 'none',
                      padding: 0,
                      margin: 0,
                    }}
                  >
                    {agentRunResult.steps.map((step) => {
                      const pill = riskTierPillInfo(step.riskTier);
                      return (
                        <li
                          key={`${agentRunResult.runId}-${step.stepIndex}`}
                          class="module-card"
                          style={{ minWidth: 0 }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.45rem',
                              marginBlockEnd: '0.35rem',
                            }}
                          >
                            <span class="mono-cell">
                              #{step.stepIndex} · {step.tool} · CHECKED
                            </span>
                            <span class="status-badge" data-status={pill.statusAttr}>
                              {pill.label}
                            </span>
                          </div>
                          <p class="module-desc" style={{ margin: 0 }}>
                            {step.summaryPtBr}
                          </p>
                          {step.lean4Code !== undefined && (
                            <details
                              class="studio-collapsible-details"
                              style={{ marginBlockStart: '0.45rem' }}
                            >
                              <summary>
                                <span>
                                  Ver especificação Lean 4 ({step.lean4TheoremNames?.length ?? 0}{' '}
                                  teoremas)
                                </span>
                                <span class="kpi-meta">Expandir</span>
                              </summary>
                              <pre
                                class="hash-box"
                                style={{
                                  margin: '0.5rem 0 0',
                                  whiteSpace: 'pre-wrap',
                                  overflowX: 'auto',
                                }}
                              >
                                {step.lean4Code}
                              </pre>
                            </details>
                          )}
                          {step.generatedReportMarkdown !== undefined && (
                            <details
                              class="studio-collapsible-details"
                              style={{ marginBlockStart: '0.45rem' }}
                            >
                              <summary>
                                <span>Pré-visualizar relatório técnico (.md)</span>
                                <span class="kpi-meta">Expandir</span>
                              </summary>
                              <pre
                                class="hash-box"
                                style={{
                                  margin: '0.5rem 0 0',
                                  whiteSpace: 'pre-wrap',
                                  overflowX: 'auto',
                                }}
                              >
                                {step.generatedReportMarkdown}
                              </pre>
                            </details>
                          )}
                        </li>
                      );
                    })}
                  </ol>

                  <div class="hash-box" style={{ margin: 0 }}>
                    Recibo de Auditoria SHA-256: {agentRunResult.auditReceiptSha256} · PII mascarados:{' '}
                    {agentRunResult.piiRedactionStats.totalPiiRedactions} · Segredos bloqueados:{' '}
                    {agentRunResult.piiRedactionStats.secretCount} · Custo: R$ 0,00
                  </div>
                </div>
              )}
            </section>

            <section
              class="panel-card"
              style={{ margin: 0, minWidth: 0 }}
              data-ecbyts-section="ai-assistant-lgpd"
            >
              <div class="panel-header">
                <div style={{ minWidth: 0 }}>
                  <h3 class="panel-title">Assistente IA com Proteção LGPD</h3>
                  <p class="panel-subtitle">
                    Seus dados pessoais (e-mail, CPF, CNPJ e telefone) são ocultados automaticamente no navegador antes de qualquer envio ao modelo local (Camada 2 ou Camada 1), e chaves de acesso são bloqueadas de forma definitiva.
                  </p>
                </div>
                <span
                  class="status-badge"
                  data-status={privacyPreview?.egressVerifiedZeroLeak ? 'compliant' : 'alert_vp'}
                >
                  Proteção LGPD Ativa
                </span>
              </div>

              <div class="split-grid-2">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', minWidth: 0 }}>
                  <label class="control-field" style={{ minWidth: 0 }}>
                    <span class="control-label">
                      Pergunta sobre o projeto ({snapshot.title})
                    </span>
                    <textarea
                      class="textarea-input"
                      rows={4}
                      value={promptInput}
                      onInput={(event) => setPromptInput(event.currentTarget.value)}
                    />
                  </label>
                  <div class="prometheus-actions-row">
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      disabled={protectedChatRunning || promptInput.trim().length === 0}
                      onClick={() => void handleSendProtectedLgpdChat()}
                    >
                      {protectedChatRunning
                        ? 'Consultando Prometheus Local...'
                        : 'Enviar Pergunta Protegida (R$ 0)'}
                    </button>
                  </div>
                </div>

                <div class="panel-card" style={{ margin: 0, minWidth: 0 }}>
                  <h4 class="panel-title" style={{ fontSize: '0.94rem' }}>
                    Texto protegido enviado ao modelo de IA
                  </h4>
                  <p class="hash-box" style={{ margin: '0.6rem 0', wordBreak: 'break-word' }}>
                    {protectedText}
                  </p>
                  <p class="panel-subtitle" style={{ margin: 0 }}>
                    {protectedPiiCount} dado(s) pessoal(is) protegido(s) localmente ·{' '}
                    {blockedSecretCount} chave(s) bloqueada(s) antes do envio ·{' '}
                    {hasAuthenticatedSession ? 'Sessão autenticada' : 'Modo demonstração'}
                  </p>
                </div>
              </div>

              {protectedChatReply !== null && (
                <div
                  class="module-card"
                  style={{ marginBlockStart: '0.75rem', minWidth: 0 }}
                  data-testid="prometheus-lgpd-chat-reply"
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                      marginBlockEnd: '0.35rem',
                    }}
                  >
                    <span class="module-code">RESPOSTA PROTEGIDA LGPD · R$ 0</span>
                    <span class="status-badge" data-status="compliant">
                      {protectedChatReply.provenanceBadgePtBr}
                    </span>
                  </div>
                  <p class="module-desc" style={{ margin: 0 }}>
                    {protectedChatReply.textPtBr}
                  </p>
                </div>
              )}
            </section>

            <details
              class="studio-collapsible-details"
              data-ecbyts-section="mcp-programmatic-access"
            >
              <summary>
                <span>
                  Acesso Programático para Agentes de IA (MCP) · {ECBYTS_MCP_TOOLS_CATALOG.length}{' '}
                  ferramentas catalogadas e 4 endpoints públicos
                </span>
                <span class="status-badge" data-status="compliant">
                  Expandir MCP
                </span>
              </summary>

              <div class="studio-collapsible-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <p class="panel-subtitle" style={{ margin: 0 }}>
                  Conecte assistentes externos e fluxos automatizados da sua equipe usando os endereços abertos de descoberta, documentação em{' '}
                  <a class="agent-discovery-link" href="/api-docs" target="_blank" rel="noopener noreferrer">
                    /api-docs
                  </a>{' '}
                  e o catálogo oficial de ferramentas com permissão controlada.
                </p>

                <div class="split-grid-2">
                  {MCP_PUBLIC_LINKS.map((item) => (
                    <div class="module-card" style={{ minWidth: 0 }} key={item.href}>
                      <a
                        class="agent-discovery-link"
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.label}
                      </a>
                      <p class="module-desc">{item.description}</p>
                    </div>
                  ))}
                </div>

                <div class="table-scroll-wrap table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Ferramenta MCP</th>
                        <th>Escopo</th>
                        <th>Título</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ECBYTS_MCP_TOOLS_CATALOG.map((tool) => (
                        <tr key={tool.name}>
                          <td class="mono-cell">{tool.name}</td>
                          <td class="mono-cell">{tool.privilegeScope}</td>
                          <td>{tool.title}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          </div>
        )}

        {activeSubTab === 'watersheds_library' && (
          <section
            style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0 }}
            data-ecbyts-section="public-watersheds-marketplace"
          >
            <div class="studio-submodule-bar">
              <span>
                Catálogo oficial das 12 Regiões Hidrográficas brasileiras (Resolução CNRH nº 32/2003, ANA e IBGE) em SIRGAS 2000.
              </span>
              <div class="studio-submodule-links">
                <span class="status-badge" data-status="compliant">
                  {filteredWatersheds.length} de {IBGE_HYDROGRAPHIC_REGIONS_CATALOG.length} bacias
                </span>
                <a
                  class="btn btn-primary btn-sm"
                  href="/library"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  Abrir Submódulo /library
                </a>
              </div>
            </div>

            <div class="split-grid-2">
              <label class="control-field" style={{ minWidth: 0 }}>
                <span class="control-label">Filtrar bacias por bioma brasileiro</span>
                <select
                  class="select-input"
                  value={biomeFilter}
                  onChange={(event) => setBiomeFilter(event.currentTarget.value)}
                >
                  <option value="ALL">Todos os biomas (12 Regiões Hidrográficas)</option>
                  <option value="Mata Atlântica">Mata Atlântica</option>
                  <option value="Cerrado">Cerrado</option>
                  <option value="Amazônia">Amazônia</option>
                  <option value="Caatinga">Caatinga</option>
                  <option value="Pantanal">Pantanal</option>
                  <option value="Pampa">Pampa</option>
                </select>
              </label>

              <div class="control-field" style={{ minWidth: 0 }}>
                <span class="control-label">Referência espacial do projeto ativo</span>
                <div class="hash-box">
                  EPSG:{snapshot.crsEpsg} · {snapshot.title}
                </div>
              </div>
            </div>

            <details class="studio-collapsible-details" open>
              <summary>
                <span>
                  Tabela Oficial CNRH/IBGE ({filteredWatersheds.length} regiões hidrográficas)
                </span>
                <span class="kpi-meta">Recolher / Expandir</span>
              </summary>
              <div class="studio-collapsible-body table-scroll-wrap table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Região Hidrográfica (CNRH/IBGE)</th>
                      <th>Área aprox. (km²)</th>
                      <th>Biomas predominantes</th>
                      <th>Estados (UF)</th>
                      <th>Licença aberta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWatersheds.map((region) => (
                      <tr key={region.officialCode}>
                        <td class="mono-cell">{region.officialCode}</td>
                        <td>
                          <strong>{region.name}</strong>
                        </td>
                        <td class="mono-cell">
                          {region.approximateAreaKm2.toLocaleString('pt-BR')}
                        </td>
                        <td>{region.predominantBiomes.join(', ')}</td>
                        <td>{region.statesUf.join(', ')}</td>
                        <td class="mono-cell">{region.openLicense}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        )}

        {activeSubTab === 'marketplace_oss' && (
          <section
            style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0 }}
            data-ecbyts-section="marketplace-open-source"
          >
            <article
              class="panel-card"
              style={{ margin: 0, minWidth: 0 }}
              data-ecbyts-panel="marketplace-aerialim2plume-methodology"
            >
              <div class="panel-header">
                <div style={{ minWidth: 0 }}>
                  <h3 class="panel-title">{AERIALIM2PLUME_MARKETPLACE_SPEC.titlePtBr}</h3>
                  <p class="panel-subtitle">{AERIALIM2PLUME_MARKETPLACE_SPEC.shortSummaryPtBr}</p>
                </div>
                <span class="status-badge" data-status="compliant">
                  Aberta Grátis · Lean 4.36.0
                </span>
              </div>
              <div class="hash-box" style={{ margin: '0.5rem 0' }}>
                {AERIALIM2PLUME_MARKETPLACE_SPEC.neutralityStatementPtBr}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', margin: '0.5rem 0' }}>
                {AERIALIM2PLUME_MARKETPLACE_SPEC.methodologySectionsPtBr.map((sec) => (
                  <div key={sec.id} style={{ fontSize: '0.86rem' }}>
                    <strong>{sec.headingPtBr}:</strong> {sec.bodyPtBr}
                    {sec.formulaOrRule && (
                      <div class="hash-box" style={{ marginTop: '0.2rem', fontSize: '0.78rem' }}>
                        {sec.formulaOrRule}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-ecbyts-action="run-aerialim2plume-from-marketplace"
                  onClick={() => {
                    setActiveSubTab('ai_mcp');
                    setAgentInput('Rodar aerialim2plume (4 matrizes · Lean 4.36.0)');
                    void executeAgentCommand('Rodar aerialim2plume (4 matrizes · Lean 4.36.0)');
                  }}
                >
                  Solicitar aerialim2plume ao Ecby no Chat
                </button>
              </div>
            </article>

            <div class="cards-grid-3">
              {ECOSYSTEM_SUBMODULE_LINKS.map((item) => (
                <article class="module-card" style={{ minWidth: 0 }} key={item.href}>
                  <span class="module-code">SUBMÓDULO DEDICADO</span>
                  <h3 class="module-title">{item.label}</h3>
                  <p class="module-desc">{item.description}</p>
                  <div>
                    <a
                      class="btn btn-sm"
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none' }}
                    >
                      Abrir {item.href}
                    </a>
                  </div>
                </article>
              ))}
            </div>

            <details class="studio-collapsible-details">
              <summary>
                <span>
                  Catálogo Técnico de Ferramentas MCP ({ECBYTS_MCP_TOOLS_CATALOG.length} ferramentas
                  disponíveis em /api-docs)
                </span>
                <span class="status-badge" data-status="compliant">
                  Expandir catálogo
                </span>
              </summary>
              <div class="studio-collapsible-body table-scroll-wrap table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Escopo</th>
                      <th>Descrição</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ECBYTS_MCP_TOOLS_CATALOG.map((tool) => (
                      <tr key={tool.name}>
                        <td class="mono-cell">{tool.name}</td>
                        <td class="mono-cell">{tool.privilegeScope}</td>
                        <td>{tool.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        )}
      </section>
    </main>
  );
}
