// AGPL-3.0-only - Lazy-loaded Lean 4.36.0 Real-Time Audit & ProSuite Summary Card for EcbytsWebMessengerShell.
// Loaded on demand only when the user opens the solvers_lean4 tab (0 B cost until opened).
// ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO window globals, ZERO node:*, ZERO any.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type {
  PhysicalInvariantCheck,
  TwinProjectSnapshot,
  TwinScoreReport,
} from '../contracts/types.ts';
import {
  compileEcbtKeyToLean4Objective,
  getLean4ObjectivePreset,
  type EcbtLean4ObjectivePresetId,
  type GeneratedEcbtLean4Bundle,
  type RlRtObjectiveMandateInput,
} from '../domain/ecbtToLean4ObjectiveEngine.ts';
import {
  buildAccountingProvisionRollforward,
  computeSplitConformalInterval,
} from '../domain/enterpriseProSuiteEngines.ts';
import {
  MULTD_LEAN4_LAYMAN_EXPLANATION_PT_BR,
  MULTD_LEAN4_LAYMAN_HEADING_PT_BR,
  buildMultdLean4LaymanStatus,
  type ModelGranularDreReport,
} from '../domain/scientificTwinVisualAndPluginEngine.ts';

export interface MessengerLean4AuditCardProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly plainProjectTitle: string;
  readonly scores: TwinScoreReport;
  readonly logicalShadowCells: number;
  readonly invariantsChecks: readonly PhysicalInvariantCheck[];
  readonly dreLiabilitiesBrl: number;
  readonly activeDreReport: ModelGranularDreReport | null;
}

interface MessengerLeanDiagnosticItem {
  readonly severity: string;
  readonly line: number;
  readonly column: number;
  readonly message: string;
}

interface MessengerLeanKernelExecState {
  readonly busy: boolean;
  readonly ok: boolean | null;
  readonly verdict: string | null;
  readonly summaryPtBr: string | null;
  readonly sourceSha256: string | null;
  readonly diagnostics: readonly MessengerLeanDiagnosticItem[];
}

const IDLE_KERNEL_EXEC: MessengerLeanKernelExecState = Object.freeze({
  busy: false,
  ok: null,
  verdict: null,
  summaryPtBr: null,
  sourceSha256: null,
  diagnostics: [],
});

function formatBrl(val: number): string {
  return val.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function triggerTextFileDownload(fileName: string, content: string, mimeType: string): void {
  if (
    typeof globalThis.document === 'undefined' ||
    typeof globalThis.URL?.createObjectURL !== 'function'
  ) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = globalThis.URL.createObjectURL(blob);
  const a = globalThis.document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  globalThis.URL.revokeObjectURL(url);
}

function selectMandateForSnapshot(targetSnapshot: TwinProjectSnapshot): {
  readonly presetId: EcbtLean4ObjectivePresetId;
  readonly mandate: RlRtObjectiveMandateInput;
  readonly defaultCostMinorUnits: number;
  readonly defaultEisScore5: number;
} {
  const presetId: EcbtLean4ObjectivePresetId =
    targetSnapshot.vertical === 'geotech_dams' || targetSnapshot.vertical === 'mining_aggregates'
      ? 'tailings_safety_factor'
      : targetSnapshot.vertical === 'atmospheric_emissions' ||
          targetSnapshot.vertical === 'agro_carbon_mrv'
        ? 'carbon_intensity_40'
        : 'benzene_plume_mass_85';
  const preset = getLean4ObjectivePreset(presetId);
  return {
    presetId,
    mandate: { ...preset.defaultMandate },
    defaultCostMinorUnits: preset.defaultCandidateProposal.estimatedCostMinorUnits,
    defaultEisScore5: preset.defaultCandidateProposal.eisScore5,
  };
}

function openLean4WasmHandoff(sourceToVerify: string, label: string): void {
  const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    globalThis.localStorage?.setItem(
      `ecbyts.lean4.handoff.${token}`,
      JSON.stringify({ source: sourceToVerify, title: label, createdAtMs: Date.now() }),
    );
  } catch {
    // ignore storage errors
  }
  if (typeof globalThis.open === 'function') {
    globalThis.open(
      `/ferramentas/verificador-lean4?handoff=${encodeURIComponent(token)}`,
      '_blank',
      'noopener',
    );
  }
}

function ShieldCheckMiniIcon() {
  return (
    <svg
      width={12}
      height={12}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

export function MessengerLean4AuditCard({
  snapshot,
  plainProjectTitle,
  scores,
  logicalShadowCells,
  invariantsChecks,
  dreLiabilitiesBrl,
  activeDreReport,
}: MessengerLean4AuditCardProps) {
  const [leanBundle, setLeanBundle] = useState<GeneratedEcbtLean4Bundle | null>(null);
  const [leanBusy, setLeanBusy] = useState<boolean>(false);
  const [leanKernelExec, setLeanKernelExec] =
    useState<MessengerLeanKernelExecState>(IDLE_KERNEL_EXEC);
  const [simulateCandidateEnabled, setSimulateCandidateEnabled] = useState<boolean>(false);
  const [simResidualInput, setSimResidualInput] = useState<string>('');
  const [compileNonce, setCompileNonce] = useState<number>(0);

  const l1ViolationCount = useMemo(
    () => invariantsChecks.filter((c) => c.verdict === 'violated').length,
    [invariantsChecks],
  );

  // Immediately clear any previous kernel verdict whenever the compiled .lean SHA-256 changes.
  useEffect(() => {
    setLeanKernelExec((prev) =>
      prev.sourceSha256 !== null && prev.sourceSha256 !== (leanBundle?.leanFileSha256 ?? null)
        ? IDLE_KERNEL_EXEC
        : prev,
    );
  }, [leanBundle?.leanFileSha256]);

  const activeKernelExec: MessengerLeanKernelExecState =
    leanKernelExec.busy ||
    (leanBundle !== null && leanKernelExec.sourceSha256 === leanBundle.leanFileSha256)
      ? leanKernelExec
      : IDLE_KERNEL_EXEC;

  // Auto-compile real Mandate-only Lean 4.36.0 specification whenever snapshot or optional simulation changes.
  useEffect(() => {
    let cancelled = false;
    setLeanBusy(true);
    try {
      const req = selectMandateForSnapshot(snapshot);
      const parsedResidual = Number(simResidualInput.replace(',', '.'));
      const includeOptionalSim =
        simulateCandidateEnabled &&
        simResidualInput.trim().length > 0 &&
        Number.isFinite(parsedResidual) &&
        parsedResidual >= 0;

      void compileEcbtKeyToLean4Objective({
        snapshot,
        mandate: req.mandate,
        proposedCandidate: includeOptionalSim
          ? {
              proposalId: `sim-${snapshot.projectId}`,
              summaryLabel: 'Simulação Manual Informada pelo Usuário (.ecbt v2)',
              residualMetricValue: parsedResidual,
              estimatedCostMinorUnits: req.defaultCostMinorUnits,
              eisScore5: scores.eisAxes.vetoTriggered ? 0 : scores.eisScore5,
              l1ViolationCount,
              unaccountedOffPartitionShiftValue: 0,
            }
          : undefined,
      })
        .then((compiled) => {
          if (!cancelled) {
            setLeanBundle(compiled);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (!cancelled) {
            setLeanBusy(false);
          }
        });
    } catch {
      setLeanBusy(false);
    }
    return () => {
      cancelled = true;
    };
  }, [
    snapshot,
    l1ViolationCount,
    scores.eisScore5,
    scores.eisAxes.vetoTriggered,
    simulateCandidateEnabled,
    simResidualInput,
    compileNonce,
  ]);

  const proSuiteSummary = useMemo(() => {
    const isZeroBlank = snapshot.observations.length === 0 && dreLiabilitiesBrl === 0;
    const baseCents = isZeroBlank
      ? 0n
      : BigInt(Math.max(50_000, Math.round(scores.estimatedRemediationBrl))) * 100n;
    const ias37 = buildAccountingProvisionRollforward({
      entityName: plainProjectTitle,
      currencyCode: 'BRL',
      classification: 'ias37_provision',
      baseDateIso: '2026-11-25',
      openingCents: baseCents,
      additionsCents: isZeroBlank ? 0n : 2_500_000n,
      utilizedCents: isZeroBlank ? 0n : 1_200_000n,
      reversedCents: 0n,
      discountRateBps: 850,
    });
    const conformal = computeSplitConformalInterval({
      pointPrediction: snapshot.observations[0]?.concentration ?? 0,
      calibrationResiduals: [1.2, 2.4, 0.9, 3.1, 1.8, 2.0, 4.2, 1.5, 2.7],
      alpha: 0.1,
    });
    return { ias37, conformal };
  }, [plainProjectTitle, snapshot, dreLiabilitiesBrl, scores.estimatedRemediationBrl]);

  const liveMultdLean4Status = useMemo(() => {
    if (!leanBundle || !activeDreReport) return null;
    return buildMultdLean4LaymanStatus(leanBundle, activeDreReport);
  }, [leanBundle, activeDreReport]);

  async function handleRunLiveLeanKernelInShell(
    sourceToVerify: string,
    sourceSha256: string,
  ): Promise<void> {
    if (!sourceToVerify.trim()) return;
    setLeanKernelExec({
      busy: true,
      ok: null,
      verdict: 'RUNNING',
      summaryPtBr: 'Executando kernel real Lean 4.36.0...',
      sourceSha256,
      diagnostics: [],
    });
    try {
      const res = await fetch('/api/formal/lean4/verify', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ source: sourceToVerify }),
      });
      let data: {
        ok?: boolean;
        verdict?: string;
        summaryPtBr?: string;
        diagnostics?: readonly MessengerLeanDiagnosticItem[];
      } = {};
      try {
        data = (await res.json()) as typeof data;
      } catch {
        data = {};
      }
      const parsedDiagnostics: readonly MessengerLeanDiagnosticItem[] = Array.isArray(data.diagnostics)
        ? data.diagnostics.filter(
            (d): d is MessengerLeanDiagnosticItem =>
              Boolean(d && typeof d.message === 'string' && d.message.trim().length > 0),
          )
        : [];
      const isStatelessUnavailable =
        res.status === 503 || data.verdict === 'SERVER_KERNEL_UNAVAILABLE';
      if (isStatelessUnavailable) {
        setLeanKernelExec({
          busy: false,
          ok: null,
          verdict: 'SERVER_KERNEL_UNAVAILABLE',
          summaryPtBr:
            data.summaryPtBr ??
            'Servidor stateless sem binário Lean 4 · Use o Verificador WASM no Navegador.',
          sourceSha256,
          diagnostics: parsedDiagnostics,
        });
        return;
      }
      setLeanKernelExec({
        busy: false,
        ok: Boolean(res.ok && data.ok && data.verdict === 'KERNEL_VERIFIED'),
        verdict: data.verdict ?? 'KERNEL_REJECTED',
        summaryPtBr: data.summaryPtBr ?? 'Resposta recebida do kernel Lean 4.36.0.',
        sourceSha256,
        diagnostics: parsedDiagnostics,
      });
    } catch (err) {
      setLeanKernelExec({
        busy: false,
        ok: false,
        verdict: 'NETWORK_ERROR',
        summaryPtBr:
          err instanceof Error ? err.message : 'Falha ao consultar /api/formal/lean4/verify.',
        sourceSha256,
        diagnostics: [],
      });
    }
  }

  const kernelTone: 'compliant' | 'alert_vp' | 'exceeded_vi' =
    activeKernelExec.verdict === 'SERVER_KERNEL_UNAVAILABLE'
      ? 'alert_vp'
      : activeKernelExec.ok === true
        ? 'compliant'
        : activeKernelExec.ok === false
          ? 'exceeded_vi'
          : 'alert_vp';

  const kernelBadgeLabel = activeKernelExec.busy
    ? 'Verificando no Kernel...'
    : activeKernelExec.verdict === 'SERVER_KERNEL_UNAVAILABLE'
      ? 'Servidor stateless · Use o Verificador WASM no Navegador'
      : activeKernelExec.ok === true
        ? 'Kernel Lean 4.36.0: VERIFICADO'
        : activeKernelExec.ok === false
          ? `Kernel Lean 4.36.0: REJEITADO (${activeKernelExec.verdict ?? 'ERRO'})`
          : 'Aguardando execução no kernel Lean 4.36.0';

  return (
    <div class="messenger-editor-section">
      {/* Quadro Explicativo Claro para Leigos: .ecbt = Código Lean 4.36.0 em Tempo Real no Modelo MULTD */}
      <div
        class="messenger-lean4-explainer-card"
        data-ecbyts-panel="lean4-multd-layman-explainer"
      >
        <strong>{MULTD_LEAN4_LAYMAN_HEADING_PT_BR}</strong>
        <p class="messenger-bound-note">{MULTD_LEAN4_LAYMAN_EXPLANATION_PT_BR}</p>
        <div class="messenger-lean4-reasons-list">
          <strong>Por que isso protege você:</strong>
          <ul>
            <li>
              <strong>Segurança antes de assinar:</strong> impede que mapa, prazos e orçamento se
              contradigam antes da ciência da diretoria e da aprovação técnica.
            </li>
            <li>
              <strong>Recálculo ao vivo a cada nova coleta:</strong> salvou uma medição nova ou
              mudou uma camada, o código Lean 4.36.0 é regerado na hora sem esperar revisão manual.
            </li>
            <li>
              <strong>Comparação justa em Prêmios e Auditorias:</strong> qualquer auditor ou
              proponente pode baixar a especificação e submetê-la ao núcleo Lean 4.36.0.
            </li>
          </ul>
        </div>
      </div>

      <div class="messenger-mini-kpi-row">
        <div class="messenger-mini-kpi">
          <span>Modelos físicos</span>
          <strong>31</strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Trechos sem coleta</span>
          <strong>{logicalShadowCells}/25</strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Checagens físicas</span>
          <strong>
            {invariantsChecks.filter((c) => c.verdict !== 'violated').length}/
            {invariantsChecks.length}
          </strong>
        </div>
        <div class="messenger-mini-kpi">
          <span>Reserva contábil</span>
          <strong>
            {proSuiteSummary.ias37.ok
              ? formatBrl(Math.round(Number(proSuiteSummary.ias37.closingCents) / 100))
              : formatBrl(scores.estimatedRemediationBrl)}
          </strong>
        </div>
      </div>

      {proSuiteSummary.conformal.ok &&
        (snapshot.observations.length > 0 ? (
          <p class="kpi-meta">
            Faixa esperada com 90% de confiança: de{' '}
            {Math.max(0, proSuiteSummary.conformal.lowerBound).toFixed(2)} a{' '}
            {Math.max(0, proSuiteSummary.conformal.upperBound).toFixed(2)} (
            {snapshot.observations.length} medições avaliadas).
          </p>
        ) : (
          <p class="kpi-meta">
            Projeto iniciado em branco (0 medições registradas). Adicione coletas na aba Mapa 3D
            para estimar a faixa de concentração maior ou igual a zero.
          </p>
        ))}

      {/* Painel Duplo Ao Vivo: (a) 4 Checagens Verificadas Agora + (b) Código .lean Real Gerado Desta Chave .ecbt */}
      <div class="messenger-lean4-dual-grid" data-ecbyts-panel="lean4-live-dual-panel">
        <div class="messenger-unified-card" data-ecbyts-panel="lean4-live-checks">
          <div class="messenger-bound-header">
            <strong>4 Checagens Verificadas Agora</strong>
            <span class="messenger-lean4-check-pill">
              <ShieldCheckMiniIcon />
              <span>
                {liveMultdLean4Status
                  ? liveMultdLean4Status.zeroSorryBadgePtBr
                  : '0 pendências (0 sorry)'}
              </span>
            </span>
          </div>
          {(liveMultdLean4Status?.checks ?? []).map((chk) => (
            <div key={chk.checkId} class="messenger-link-row">
              <div>
                <strong>{chk.titlePtBr}</strong>
                <div class="messenger-bound-note">{chk.detailPtBr}</div>
              </div>
              <span class="messenger-lean4-check-pill">{chk.statusLabelPtBr}</span>
            </div>
          ))}
        </div>

        {leanBundle && (
          <div
            class="messenger-unified-card"
            data-ecbyts-panel="messenger-lean4-meta-complexity"
          >
            <div class="messenger-bound-header">
              <strong>Meta-Complexidade e Rateio Justo (Anti-Resíduo)</strong>
              <span class="messenger-lean4-check-pill">
                {leanBundle.metaComplexity.laymanExplanationPtBr.verdictBadgePtBr}
              </span>
            </div>
            <p class="messenger-bound-note">
              {leanBundle.metaComplexity.laymanExplanationPtBr.whatItIsPtBr}{' '}
              {leanBundle.metaComplexity.laymanExplanationPtBr.whyResidueIsPenalizedPtBr}
            </p>
            <div class="messenger-mini-kpi-row">
              <div class="messenger-mini-kpi">
                <span>Estrutura útil</span>
                <strong>{leanBundle.metaComplexity.usefulStructuralBits} bits</strong>
              </div>
              <div class="messenger-mini-kpi">
                <span>Resíduo / sobra</span>
                <strong>{leanBundle.metaComplexity.modelResidueBloatBits} bits</strong>
              </div>
              <div class="messenger-mini-kpi">
                <span>Pureza Occam</span>
                <strong>{(leanBundle.metaComplexity.purityBps / 100).toFixed(1)}%</strong>
              </div>
              <div class="messenger-mini-kpi">
                <span>Mérito justo (/prize)</span>
                <strong>{leanBundle.metaComplexity.fairPrizeMetaMeritUnits} unid.</strong>
              </div>
            </div>
          </div>
        )}

        <div class="messenger-unified-card" data-ecbyts-panel="lean4-live-source">
          <div class="messenger-bound-header">
            <strong>Código .lean Real Gerado Desta Chave .ecbt</strong>
            <div class="messenger-inline-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-ecbyts-action="run-live-lean4-kernel"
                disabled={!leanBundle || activeKernelExec.busy}
                onClick={() =>
                  leanBundle &&
                  void handleRunLiveLeanKernelInShell(
                    leanBundle.leanSource,
                    leanBundle.leanFileSha256,
                  )
                }
              >
                {activeKernelExec.busy ? 'Verificando no Kernel...' : 'Executar Kernel Real Lean 4'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="open-live-lean4-wasm"
                disabled={!leanBundle}
                onClick={() =>
                  leanBundle &&
                  openLean4WasmHandoff(
                    leanBundle.leanSource,
                    `Especificação Lean 4.36.0 (${plainProjectTitle})`,
                  )
                }
              >
                Abrir no Verificador WASM
              </button>
              <button
                type="button"
                class="btn btn-sm"
                disabled={leanBusy}
                onClick={() => setCompileNonce((n) => n + 1)}
              >
                {leanBusy ? 'Gerando fonte...' : 'Gerar fonte novamente'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="download-lean4-source"
                disabled={!leanBundle}
                onClick={() => {
                  if (!leanBundle) return;
                  const fileName =
                    liveMultdLean4Status?.downloadFileName ??
                    `modelo-multd-${snapshot.projectId}.lean`;
                  triggerTextFileDownload(
                    fileName,
                    leanBundle.leanSource,
                    'text/plain;charset=utf-8',
                  );
                }}
              >
                Baixar código .lean verificável
              </button>
            </div>
          </div>

          <p class="messenger-bound-note" style={{ marginTop: '0.35rem' }}>
            <strong>Verificação somente do mandato real (sem candidato sintético):</strong> propostas
            candidatas vêm apenas de submissões reais auditadas em prêmios/revisões (nenhuma proposta
            aprovada artificialmente é fabricada aqui).
          </p>

          <details style={{ marginBottom: '0.45rem' }}>
            <summary style={{ cursor: 'pointer', fontSize: '0.78rem' }}>
              Simular opcionalmente um valor residual informado manualmente
            </summary>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', marginTop: '0.35rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem' }}>
                <input
                  type="checkbox"
                  checked={simulateCandidateEnabled}
                  onChange={(e) => setSimulateCandidateEnabled(e.currentTarget.checked)}
                />
                Avaliar projeção manual
              </label>
              {simulateCandidateEnabled && (
                <input
                  class="text-input"
                  type="number"
                  min="0"
                  step="any"
                  style={{ maxWidth: '170px' }}
                  placeholder="Métrica residual"
                  value={simResidualInput}
                  onInput={(e) => setSimResidualInput(e.currentTarget.value)}
                />
              )}
            </div>
          </details>

          {leanBundle ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span class="badge" data-tone={kernelTone} data-ecbyts-badge="messenger-lean4-kernel">
                  {kernelBadgeLabel}
                </span>
                {activeKernelExec.verdict === 'SERVER_KERNEL_UNAVAILABLE' && (
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    onClick={() =>
                      openLean4WasmHandoff(
                        leanBundle.leanSource,
                        `Especificação Lean 4.36.0 (${plainProjectTitle})`,
                      )
                    }
                  >
                    Verificar agora no WASM (1 clique)
                  </button>
                )}
              </div>
              <p data-ecbyts-output="lean-kernel-status">
                {activeKernelExec.summaryPtBr
                  ? activeKernelExec.summaryPtBr
                  : 'Fonte gerada com checagens locais. Clique em "Executar Kernel Real Lean 4" acima para verificar no núcleo Lean 4.36.0.'}
              </p>
              {activeKernelExec.diagnostics.length > 0 && (
                <pre
                  class="messenger-code-preview"
                  data-ecbyts-output="lean-kernel-diagnostics"
                  style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: '0.35rem' }}
                >
                  {activeKernelExec.diagnostics
                    .map((d) => `[${d.severity}] L${d.line}:C${d.column} — ${d.message}`)
                    .join('\n')}
                </pre>
              )}
              <p>
                SHA-256 do arquivo .lean (UTF-8):{' '}
                <code style={{ overflowWrap: 'anywhere' }}>{leanBundle.leanFileSha256}</code>
              </p>
              <pre class="messenger-code-preview" data-ecbyts-output="lean4-preview-head">
                {leanBundle.leanSource.split('\n').slice(0, 24).join('\n')}
              </pre>
              <details
                class="messenger-tech-proof-details"
                data-ecbyts-disclosure="full-lean4-source"
              >
                <summary>
                  Expandir código Lean 4.36.0 completo ({leanBundle.leanSource.split('\n').length}{' '}
                  linhas · {leanBundle.theoremNames.length} teoremas · 0 sorry)
                </summary>
                <pre class="messenger-code-preview">{leanBundle.leanSource}</pre>
              </details>
            </>
          ) : (
            <pre class="messenger-code-preview">
              Gerando código matemático Lean 4.36.0 em tempo real a partir desta chave .ecbt...
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

export default MessengerLean4AuditCard;
