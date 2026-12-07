// AGPL-3.0-only - Clean-room Universal Declarative Solver Host UI Component (Etapa 0 R0).
// ZERO DOM window globals, ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO any.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from '../domain/cryptoCanonicalCore.ts';
import type { DataQualityTierQ2Q } from '../domain/decisionAnalyticsWorkbenchEngine.ts';
import {
  OFFICIAL_PILOT_SOLVER_PACKS,
  buildSolverFourSurfaceManifest,
  createBlankSolverSession,
  evaluateDeclarativeSolver,
  exportSolverEvaluationToCsv,
  getPilotSolverBySlug,
  hydrateSolverSessionFromSnapshot,
  loadExplicitDemoSolverSession,
  runDeclarativeSolverUncertainty,
  updateSolverSessionField,
  type DeclarativeSolverEvaluationResult,
  type DeclarativeSolverSession,
  type DeclarativeSolverSpec,
  type DeclarativeSolverUncertaintyResult,
  type EvaluatedSolverOutputItem,
  type NormalizedSolverInputItem,
  type SolverEvaluationStatus,
  type SolverFourSurfaceManifest,
  type SolverInputQualifier,
  type SolverOutputNormativeStatus,
} from '../domain/solverCartridgeHostEngine.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';

export interface DeclarativeToolHostProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly initialSolverSlug?: string;
}

const Q2Q_TIER_OPTIONS: readonly {
  readonly id: DataQualityTierQ2Q;
  readonly labelPtBr: string;
}[] = Object.freeze([
  { id: 'high', labelPtBr: 'Q2Q Alta (CV base 5%)' },
  { id: 'medium', labelPtBr: 'Q2Q Média (CV base 15%)' },
  { id: 'low', labelPtBr: 'Q2Q Baixa (CV base 30%)' },
  { id: 'very_low', labelPtBr: 'Q2Q Muito Baixa (CV base 50%)' },
]);

function resolveInitialSolver(slug?: string): DeclarativeSolverSpec {
  if (slug !== undefined && slug.trim().length > 0) {
    const found = getPilotSolverBySlug(slug);
    if (found !== null) return found;
  }
  return OFFICIAL_PILOT_SOLVER_PACKS[0]!;
}

function defaultNormativeOutputKey(spec: DeclarativeSolverSpec): string {
  return (
    spec.outputs.find(
      (o) => o.normativeLimitMax !== undefined || o.normativeLimitMin !== undefined,
    )?.key ??
    spec.outputs[0]?.key ??
    ''
  );
}

function formatSolverNumber(val: number, decimals = 4): string {
  if (!Number.isFinite(val)) return 'N/D';
  if (val !== 0 && (Math.abs(val) < 1e-4 || Math.abs(val) >= 1e7)) {
    return val.toExponential(4);
  }
  return val.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

function describeOverallStatusPtBr(status: SolverEvaluationStatus): {
  readonly label: string;
  readonly tone: 'ok' | 'warn' | 'neutral';
} {
  switch (status) {
    case 'compliant':
      return { label: 'Conforme / Limites Atendidos', tone: 'ok' };
    case 'exceeded':
      return { label: 'Limite Normativo Excedido', tone: 'warn' };
    case 'inconclusive_loq_above_limit':
      return {
        label: 'Inconclusivo (LQ Acima do Limiar Normativo · Guarda Anti-Falso-Positivo)',
        tone: 'warn',
      };
    case 'invariant_violation_blocked':
      return { label: 'Bloqueado por Violação de Invariante Físico', tone: 'warn' };
    case 'unit_quarantined_fail_closed':
      return { label: 'Quarentena Dimensional SI Fail-Closed', tone: 'warn' };
    case 'blocked_prose_provenance':
      return { label: 'Bloqueado (Proveniência PROSE Proibida)', tone: 'warn' };
    case 'incomplete_inputs':
      return { label: 'Aguardando Preenchimento dos Parâmetros (Sessão Limpa)', tone: 'neutral' };
  }
}

function describeOutputStatusBadge(status: SolverOutputNormativeStatus): string {
  switch (status) {
    case 'compliant':
      return 'CONFORME';
    case 'exceeded':
      return 'EXCEDIDO';
    case 'inconclusive_loq_above_limit':
      return 'INCONCLUSIVO (LQ > LIMITE)';
    case 'computed':
      return 'CALCULADO';
  }
}

function downloadBlobSafe(filename: string, content: string, mimeType: string): boolean {
  if (
    typeof document === 'undefined' ||
    !document.body ||
    typeof URL === 'undefined' ||
    typeof Blob === 'undefined'
  ) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  try {
    document.body.appendChild(link);
    link.click();
    return true;
  } finally {
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }
}

export function DeclarativeToolHost({
  snapshot,
  initialSolverSlug,
}: DeclarativeToolHostProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>(
    () => resolveInitialSolver(initialSolverSlug).slug,
  );
  const activeSpec = useMemo<DeclarativeSolverSpec>(
    () => resolveInitialSolver(selectedSlug),
    [selectedSlug],
  );

  // INV-ORIG-008: session starts 100% blank with zero pre-filled numbers
  const [session, setSession] = useState<DeclarativeSolverSession>(() =>
    createBlankSolverSession(resolveInitialSolver(initialSolverSlug)),
  );
  const [uncertaintyActive, setUncertaintyActive] = useState<boolean>(false);
  const [q2qTier, setQ2qTier] = useState<DataQualityTierQ2Q>('medium');
  const [selectedOutputKey, setSelectedOutputKey] = useState<string>(() =>
    defaultNormativeOutputKey(resolveInitialSolver(initialSolverSlug)),
  );
  const [glassBoxExpanded, setGlassBoxExpanded] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string>('');

  useEffect(() => {
    if (initialSolverSlug !== undefined && initialSolverSlug.trim().length > 0) {
      const target = resolveInitialSolver(initialSolverSlug);
      if (target.slug !== selectedSlug) {
        setSelectedSlug(target.slug);
        setSession(createBlankSolverSession(target));
        setSelectedOutputKey(defaultNormativeOutputKey(target));
        setUncertaintyActive(false);
        setExportNotice('');
      }
    }
  }, [initialSolverSlug]);

  function handleSelectSolver(nextSlug: string): void {
    try {
      const nextSpec = resolveInitialSolver(nextSlug);
      setSelectedSlug(nextSpec.slug);
      setSession(createBlankSolverSession(nextSpec));
      setSelectedOutputKey(defaultNormativeOutputKey(nextSpec));
      setUncertaintyActive(false);
      setExportNotice('');
    } catch (err: unknown) {
      setExportNotice(err instanceof Error ? err.message : String(err));
    }
  }

  function handleHydrateFromSnapshot(): void {
    try {
      const hydrated = hydrateSolverSessionFromSnapshot(activeSpec, snapshot);
      setSession(hydrated);
      setExportNotice('');
    } catch (err: unknown) {
      setExportNotice(
        `Falha ao hidratar do Projeto 3D: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  function handleLoadDemo(): void {
    try {
      setSession(loadExplicitDemoSolverSession(activeSpec));
      setExportNotice('');
    } catch (err: unknown) {
      setExportNotice(err instanceof Error ? err.message : String(err));
    }
  }

  function handleClearBlank(): void {
    try {
      setSession(createBlankSolverSession(activeSpec));
      setUncertaintyActive(false);
      setExportNotice('');
    } catch (err: unknown) {
      setExportNotice(err instanceof Error ? err.message : String(err));
    }
  }

  const evaluation = useMemo<DeclarativeSolverEvaluationResult>(() => {
    try {
      return evaluateDeclarativeSolver(activeSpec, session);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      return Object.freeze({
        ok: false,
        solverId: activeSpec.solverId,
        slug: activeSpec.slug,
        status: 'invariant_violation_blocked',
        errorCode: 'NUMERIC_OVERFLOW_OR_EVAL_ERROR',
        errorMessagePtBr: `Falha determinística capturada na avaliação: ${errMsg}`,
        dataOrigin: session.dataOrigin,
        blocksOfficialSeal: session.blocksOfficialSeal,
        hasLeftCensoredInputs: false,
        leftCensoredInputKeys: Object.freeze([]),
        normalizedInputs: Object.freeze(
          Object.create(null) as Record<string, NormalizedSolverInputItem>,
        ),
        outputs: Object.freeze(
          Object.create(null) as Record<string, EvaluatedSolverOutputItem>,
        ),
        calculationSteps: Object.freeze([errMsg]),
        invariantChecks: Object.freeze([]),
        receiptSha256: '0'.repeat(64),
      });
    }
  }, [activeSpec, session]);

  const fourSurfaces = useMemo<SolverFourSurfaceManifest>(() => {
    try {
      return buildSolverFourSurfaceManifest(activeSpec);
    } catch {
      return Object.freeze({
        solverId: activeSpec.solverId,
        slug: activeSpec.slug,
        studioRoute: `/?tab=decisionAnalytics&subtool=solver_host&solver=${encodeURIComponent(activeSpec.slug)}`,
        webMcpTool: Object.freeze({
          name: `ecbyts_solver_${activeSpec.slug.replace(/[^a-z0-9]+/gi, '_')}`,
          description: activeSpec.titlePtBr,
          privilegeScope: 'simulate_pure' as const,
          inputSchema: Object.freeze({}),
        }),
        seoLandingMeta: Object.freeze({
          path: `/ferramentas/${activeSpec.slug}`,
          title: activeSpec.titlePtBr,
          description: activeSpec.summaryPtBr,
          jsonLdSoftwareApplication: Object.freeze({}),
        }),
        spreadsheetFormula: Object.freeze({
          functionName: 'ECBYTS.SOLVER' as const,
          signature: `ECBYTS.SOLVER("${activeSpec.slug}")`,
          demoInvocation: `=ECBYTS.SOLVER("${activeSpec.slug}")`,
        }),
      });
    }
  }, [activeSpec]);

  const uncertaintyReport = useMemo<{
    readonly data: DeclarativeSolverUncertaintyResult | null;
    readonly error: string | null;
  }>(() => {
    if (!uncertaintyActive || !evaluation.ok) {
      return { data: null, error: null };
    }
    try {
      const res = runDeclarativeSolverUncertainty(activeSpec, session, {
        outputKey: selectedOutputKey || undefined,
        q2qQuality: q2qTier,
        iterations: 500,
        seed: 20261206,
      });
      return { data: res, error: null };
    } catch (err: unknown) {
      return {
        data: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [uncertaintyActive, evaluation.ok, activeSpec, session, selectedOutputKey, q2qTier]);

  function handleExportCsv(): void {
    if (!evaluation.ok) return;
    try {
      const csv = exportSolverEvaluationToCsv(activeSpec, evaluation);
      const ok = downloadBlobSafe(
        `ecbyts-solver-${activeSpec.slug}.csv`,
        csv,
        'text/csv;charset=utf-8',
      );
      setExportNotice(
        ok
          ? `CSV sanitizado exportado (${activeSpec.slug}) · Recibo ${evaluation.receiptSha256.slice(0, 12)}.`
          : 'Download indisponível neste ambiente.',
      );
    } catch (err: unknown) {
      setExportNotice(
        `Falha ao exportar CSV: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  function handleExportJson(): void {
    try {
      const jsonPayload = canonicalizeJsonDeterministic({
        manifest: fourSurfaces,
        evaluation,
        uncertainty: uncertaintyReport.data,
      });
      const ok = downloadBlobSafe(
        `ecbyts-solver-${activeSpec.slug}.json`,
        jsonPayload,
        'application/json;charset=utf-8',
      );
      setExportNotice(
        ok
          ? `JSON canônico exportado (${activeSpec.slug}) · SHA-256 ${evaluation.receiptSha256.slice(0, 12)}.`
          : 'Download indisponível neste ambiente.',
      );
    } catch (err: unknown) {
      setExportNotice(
        `Falha ao exportar JSON: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const statusMeta = describeOverallStatusPtBr(evaluation.status);

  return (
    <div
      data-ecbyts-panel="declarative-solver-host"
      data-ecbyts-solver-slug={activeSpec.slug}
      data-ecbyts-solver-origin={session.dataOrigin}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', marginTop: '0.85rem' }}
    >
      {/* 1. Calculator Selector + Normative Header */}
      <div
        class="panel-card"
        style={{
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.75rem',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <label class="control-field" style={{ flex: '1 1 320px' }}>
            <span class="control-label">Calculadora Oficial Declarativa (Cartucho solver_pack · SI)</span>
            <select
              class="select-input"
              aria-label="Selecionar calculadora declarativa oficial"
              data-ecbyts-select="declarative-solver-slug"
              value={activeSpec.slug}
              onChange={(ev) => handleSelectSolver(ev.currentTarget.value)}
            >
              {OFFICIAL_PILOT_SOLVER_PACKS.map((spec) => (
                <option key={spec.slug} value={spec.slug}>
                  {`${spec.categoryPtBr} · ${spec.titlePtBr}`}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span
              class="module-code"
              style={{
                padding: '0.22rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {`Proveniência: ${activeSpec.provenanceTier}`}
            </span>
            <span
              class="module-code"
              style={{
                padding: '0.22rem 0.5rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {`Versão ${activeSpec.version}`}
            </span>
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
          {activeSpec.summaryPtBr}
        </p>
        <div
          style={{
            fontSize: 'var(--text-xs)',
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-muted)',
          }}
        >
          {`Base normativa auditável: ${activeSpec.primaryNormCitation}`}
        </div>
      </div>

      {/* 2. Honest Origin Bar (INV-ORIG-008) */}
      <div
        class="panel-card"
        data-ecbyts-bar="solver-origin-guard"
        style={{
          padding: '0.75rem 0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
          borderLeft: session.blocksOfficialSeal
            ? '3px solid var(--status-warning, #d97706)'
            : '3px solid var(--accent-primary)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <strong style={{ fontSize: 'var(--text-xs)', letterSpacing: '0.02em' }}>
            {`BARREIRA DE ORIGEM EPISTÊMICA (INV-ORIG-008) · MODO: ${session.dataOrigin.toUpperCase()}`}
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              class="btn btn-sm btn-primary"
              data-ecbyts-action="solver-hydrate-snapshot"
              onClick={handleHydrateFromSnapshot}
            >
              Ler Dados do Projeto 3D Atual
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="solver-load-demo"
              onClick={handleLoadDemo}
            >
              Carregar Exemplo Demonstrativo
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="solver-clear-blank"
              onClick={handleClearBlank}
            >
              Limpar Campos
            </button>
          </div>
        </div>

        <p
          role="status"
          style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}
        >
          {session.originNoticePtBr}
        </p>

        {session.blocksOfficialSeal && (
          <div
            role="alert"
            data-ecbyts-alert="synthetic-demo-blocks-seal"
            style={{
              padding: '0.45rem 0.65rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(217, 119, 6, 0.12)',
              border: '1px solid rgba(217, 119, 6, 0.45)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
            }}
          >
            AVISO DE CUSTÓDIA (INV-ORIG-008): Dados sintéticos demonstrativos não emitem Selo de Autodeclaração Ambiental ISO 14021. Clique em &quot;Limpar Campos&quot; ou &quot;Ler Dados do Projeto 3D Atual&quot; (projeto real limpo) para uso técnico oficial.
          </div>
        )}
      </div>

      {/* 3. Declarative Input Grid (<LQ / <LD Qualifier + Compatible SI Units) */}
      <div class="panel-card" style={{ padding: '0.85rem' }}>
        <h3 style={{ margin: '0 0 0.65rem 0', fontSize: 'var(--text-sm)' }}>
          Entradas Físicas com Conversão Dimensional SI Fail-Closed
        </h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '0.7rem',
          }}
        >
          {activeSpec.inputs.map((inSpec) => {
            const fieldState = session.fields[inSpec.key] ?? {
              rawText: '',
              unit: inSpec.canonicalUnit,
              qualifier: '=' as SolverInputQualifier,
            };
            const inputDomId = `ecbt-solver-input-${activeSpec.slug}-${inSpec.key}`;
            return (
              <div
                key={inSpec.key}
                data-ecbyts-solver-field={inSpec.key}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.3rem',
                  padding: '0.55rem',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <label htmlFor={inputDomId} class="control-label" style={{ fontWeight: 600 }}>
                  {inSpec.labelPtBr}
                </label>
                <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                  {inSpec.allowLeftCensoredQualifier ? (
                    <select
                      class="select-input"
                      aria-label={`Qualificador analítico para ${inSpec.labelPtBr}`}
                      data-ecbyts-solver-qualifier={inSpec.key}
                      style={{ width: '4.6rem', flexShrink: 0 }}
                      value={fieldState.qualifier}
                      onChange={(ev) =>
                        setSession((prev) =>
                          updateSolverSessionField(prev, inSpec.key, {
                            qualifier: ev.currentTarget.value as SolverInputQualifier,
                          }),
                        )
                      }
                    >
                      <option value="=">=</option>
                      <option value="<LQ">&lt;LQ</option>
                      <option value="<LD">&lt;LD</option>
                    </select>
                  ) : null}

                  <input
                    id={inputDomId}
                    type="text"
                    inputMode="decimal"
                    class="text-input"
                    aria-label={`Valor numérico para ${inSpec.labelPtBr}`}
                    data-ecbyts-solver-input={inSpec.key}
                    placeholder={`Em branco (ex.: ${inSpec.demoValue})`}
                    style={{ flex: '1 1 auto', minWidth: '5rem', fontFamily: 'var(--font-mono)' }}
                    value={fieldState.rawText}
                    onInput={(ev) =>
                      setSession((prev) =>
                        updateSolverSessionField(prev, inSpec.key, {
                          rawText: ev.currentTarget.value,
                        }),
                      )
                    }
                  />

                  <select
                    class="select-input"
                    aria-label={`Unidade física para ${inSpec.labelPtBr}`}
                    data-ecbyts-solver-unit={inSpec.key}
                    style={{ width: '6.6rem', flexShrink: 0, fontFamily: 'var(--font-mono)' }}
                    value={fieldState.unit}
                    onChange={(ev) =>
                      setSession((prev) =>
                        updateSolverSessionField(prev, inSpec.key, {
                          unit: ev.currentTarget.value,
                        }),
                      )
                    }
                  >
                    {inSpec.allowedUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {`Unidade canônica: ${inSpec.canonicalUnit}`}
                  {inSpec.minPhysicalValue !== undefined ? ` · mín ${inSpec.minPhysicalValue}` : ''}
                  {inSpec.maxPhysicalValue !== undefined ? ` · máx ${inSpec.maxPhysicalValue}` : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Normative Verdict & Outputs + Universal Uncertainty Button */}
      <div
        class="panel-card"
        data-ecbyts-solver-status={evaluation.status}
        style={{
          padding: '0.85rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.55rem',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 'var(--text-sm)' }}>
              {`Parecer Determinístico: ${statusMeta.label}`}
            </h3>
            {evaluation.domainClassificationPtBr && (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                {evaluation.domainClassificationPtBr}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              class={uncertaintyActive ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
              disabled={!evaluation.ok}
              aria-expanded={uncertaintyActive}
              data-ecbyts-action="solver-toggle-uncertainty"
              onClick={() => setUncertaintyActive((prev) => !prev)}
            >
              Propagar Incerteza (LHS · P10/P50/P90 · Tornado · Q2Q)
            </button>
            <button
              type="button"
              class="btn btn-sm"
              disabled={!evaluation.ok}
              data-ecbyts-action="solver-export-csv"
              onClick={handleExportCsv}
            >
              Exportar CSV
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="solver-export-json"
              onClick={handleExportJson}
            >
              Exportar JSON
            </button>
          </div>
        </div>

        {exportNotice && (
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-primary)', fontWeight: 600 }}>
            {exportNotice}
          </div>
        )}

        {!evaluation.ok ? (
          <div
            role="status"
            style={{
              padding: '0.65rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              fontSize: 'var(--text-xs)',
            }}
          >
            {evaluation.errorMessagePtBr ?? 'Preencha os parâmetros numéricos acima para avaliar a equação.'}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '0.65rem',
            }}
          >
            {activeSpec.outputs.map((outSpec) => {
              const outItem = evaluation.outputs[outSpec.key];
              if (outItem === undefined) return null;
              const decimals = outSpec.precisionDecimals ?? 4;
              const showCensoredSpread =
                outItem.hasCensoredSpread &&
                Math.abs(outItem.upperConservativeValue - outItem.lowerBoundValue) > 1e-12;
              const censoredPrefix = !showCensoredSpread
                ? ''
                : outItem.value === outItem.lowerBoundValue
                  ? '>= '
                  : '<= ';
              return (
                <article
                  key={outSpec.key}
                  data-ecbyts-solver-output={outSpec.key}
                  data-ecbyts-output-status={outItem.status}
                  style={{
                    padding: '0.65rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem',
                  }}
                >
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                    {outItem.labelPtBr}
                  </span>
                  <strong style={{ fontSize: '1.05rem', fontFamily: 'var(--font-mono)' }}>
                    {censoredPrefix}
                    {formatSolverNumber(outItem.value, decimals)} {outItem.unit}
                  </strong>
                  {showCensoredSpread && (
                    <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {`Intervalo honesto [<LQ]: [${formatSolverNumber(outItem.lowerBoundValue, decimals)}, ${formatSolverNumber(outItem.upperConservativeValue, decimals)}] ${outItem.unit}`}
                    </span>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.68rem',
                      marginTop: '0.15rem',
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>{describeOutputStatusBadge(outItem.status)}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {outItem.normativeLimitMax !== undefined
                        ? `máx <= ${outItem.normativeLimitMax}`
                        : outItem.normativeLimitMin !== undefined
                          ? `mín >= ${outItem.normativeLimitMin}`
                          : 'informativo'}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Universal LHS / Tornado / Q2Q Uncertainty SVG */}
        {uncertaintyActive && evaluation.ok && (
          <div
            data-ecbyts-panel="solver-uncertainty-tornado"
            style={{
              marginTop: '0.35rem',
              padding: '0.75rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'flex-end' }}>
              <label class="control-field">
                <span class="control-label">Saída Alvo da Propagação LHS</span>
                <select
                  class="select-input"
                  value={selectedOutputKey}
                  onChange={(ev) => setSelectedOutputKey(ev.currentTarget.value)}
                >
                  {activeSpec.outputs.map((o) => (
                    <option key={o.key} value={o.key}>
                      {`${o.labelPtBr} (${o.unit})`}
                    </option>
                  ))}
                </select>
              </label>

              <label class="control-field">
                <span class="control-label">Qualidade Metrológica Pedigree (Q2Q)</span>
                <select
                  class="select-input"
                  value={q2qTier}
                  onChange={(ev) => setQ2qTier(ev.currentTarget.value as DataQualityTierQ2Q)}
                >
                  {Q2Q_TIER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.labelPtBr}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {uncertaintyReport.error ? (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--status-danger, #dc2626)' }}>
                {uncertaintyReport.error}
              </div>
            ) : uncertaintyReport.data ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.85rem',
                    fontSize: 'var(--text-xs)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <span>{`P10: ${formatSolverNumber(uncertaintyReport.data.p10, 4)} ${uncertaintyReport.data.outputUnit}`}</span>
                  <strong>{`P50 (Mediana): ${formatSolverNumber(uncertaintyReport.data.p50, 4)} ${uncertaintyReport.data.outputUnit}`}</strong>
                  <span>{`P90: ${formatSolverNumber(uncertaintyReport.data.p90, 4)} ${uncertaintyReport.data.outputUnit}`}</span>
                  <span>{`Faixa Q2Q (P90-P10): ${formatSolverNumber(uncertaintyReport.data.q2qInterdecileBandWidth, 4)}`}</span>
                  <span>{`P(Violação Limiar): ${(uncertaintyReport.data.probExceedThreshold * 100).toFixed(1)}%`}</span>
                </div>

                <svg
                  viewBox="0 0 620 190"
                  role="img"
                  aria-label={`Gráfico de Tornado Spearman para ${uncertaintyReport.data.outputLabelPtBr}`}
                  style={{ width: '100%', maxWidth: '640px', height: 'auto', display: 'block' }}
                >
                  <line x1="340" y1="18" x2="340" y2="174" stroke="currentColor" stroke-opacity="0.35" />
                  <text x="340" y="12" text-anchor="middle" font-size="10" fill="currentColor">
                    Correlação de Postos de Spearman (rho em [-1, +1] · 500 amostras LHS)
                  </text>
                  {uncertaintyReport.data.tornadoSensitivity.slice(0, 6).map((bar, idx) => {
                    const y = 26 + idx * 24;
                    const maxHalfPx = 150;
                    const widthPx = Math.max(2, Math.abs(bar.spearmanRho) * maxHalfPx);
                    const xStart = bar.spearmanRho >= 0 ? 340 : 340 - widthPx;
                    const fillHex = bar.spearmanRho >= 0 ? '#0D8A96' : '#2E6FB7';
                    const shortLabel =
                      bar.label.length > 32 ? `${bar.label.slice(0, 30)}..` : bar.label;
                    return (
                      <g key={bar.variableId}>
                        <text x="178" y={y + 12} text-anchor="end" font-size="10" fill="currentColor">
                          {shortLabel}
                        </text>
                        <rect
                          x={xStart}
                          y={y + 2}
                          width={widthPx}
                          height="14"
                          rx="2"
                          fill={fillHex}
                        />
                        <text x="502" y={y + 12} text-anchor="start" font-size="10" fill="currentColor">
                          {`rho=${bar.spearmanRho.toFixed(2)} (${bar.varianceContributionPct.toFixed(0)}%)`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </>
            ) : null}
          </div>
        )}
      </div>

      {/* 5. Collapsible Open Glass-Box Calculation Memory, Physical Invariants & 4 Surfaces */}
      <CollapsibleSection
        sectionId={`solver-glassbox-${activeSpec.slug}`}
        titlePtBr="Memória de Cálculo Aberta, Invariantes Físicos e 4 Superfícies (Estúdio · MCP · /ferramentas · Planilha)"
        summaryPtBr={`Recibo SHA-256 ${evaluation.receiptSha256.slice(0, 16)}... · ${evaluation.invariantChecks.length} invariantes · 4 superfícies derivadas`}
        expanded={glassBoxExpanded}
        onToggle={() => setGlassBoxExpanded((prev) => !prev)}
        badgePtBr={`SHA-256 ${evaluation.receiptSha256.slice(0, 8)}`}
        badgeTone={statusMeta.tone}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
          <div>
            <strong style={{ fontSize: 'var(--text-xs)' }}>Equação Canônica Auditável:</strong>
            <pre
              style={{
                margin: '0.3rem 0 0',
                padding: '0.5rem',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-surface-elevated)',
                fontSize: '0.74rem',
                overflowX: 'auto',
              }}
            >
              {activeSpec.formulaPlainText}
            </pre>
          </div>

          <div>
            <strong style={{ fontSize: 'var(--text-xs)' }}>Passos da Memória de Cálculo (Caixa de Vidro):</strong>
            <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.15rem', fontSize: 'var(--text-xs)' }}>
              {evaluation.calculationSteps.map((step, idx) => (
                <li
                  key={`${idx}-${step.slice(0, 32)}`}
                  style={{ fontFamily: 'var(--font-mono)', marginBottom: '0.2rem' }}
                >
                  {step}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <strong style={{ fontSize: 'var(--text-xs)' }}>Verificação de Invariantes Físicos L1:</strong>
            <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.15rem', fontSize: 'var(--text-xs)' }}>
              {evaluation.invariantChecks.map((chk) => (
                <li key={chk.id} style={{ fontFamily: 'var(--font-mono)', marginBottom: '0.2rem' }}>
                  {`[${chk.passed ? 'PASSOU' : 'VIOLADO'}] ${chk.id}: ${chk.descriptionPtBr}`}
                </li>
              ))}
            </ul>
          </div>

          <div
            style={{
              padding: '0.6rem',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              fontSize: 'var(--text-xs)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.3rem',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <strong>1 Registro Declarativo -&gt; 4 Superfícies Sincronizadas:</strong>
            <span>{`1. Rota Estúdio: ${fourSurfaces.studioRoute}`}</span>
            <span>{`2. Ferramenta WebMCP: ${fourSurfaces.webMcpTool.name} (escopo ${fourSurfaces.webMcpTool.privilegeScope})`}</span>
            <span>{`3. Página Pública SEO: ${fourSurfaces.seoLandingMeta.path}`}</span>
            <span>{`4. Fórmula Planilha: ${fourSurfaces.spreadsheetFormula.signature}`}</span>
            <span>{`Recibo Criptográfico SHA-256: ${evaluation.receiptSha256}`}</span>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}

export default DeclarativeToolHost;
