// AGPL-3.0-only - Clean-room implementation for ecbyts-zero (AT-104).

import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import {
  ENVIRONMENTAL_CAS_CATALOG,
  getCasCatalogEntry,
  screenFugacityLevelI,
  searchCasCatalog,
  validateCasNumber,
  type EnvironmentalSubstanceCasEntry,
} from '../domain/chemistryCasRegistry.ts';
import {
  BUILTIN_OPERATOR_SCENARIOS,
  computeExerciseDebrief,
  createExerciseSession,
  recordSimulatedDecision,
  selectExerciseMoment,
  type DebriefPerformanceBand,
  type DecisionQualityTier,
  type ExerciseSessionState,
  type TelemetryCardSeverity,
} from '../domain/operatorExerciseEngine.ts';

export interface OperatorExercisePanelProps {
  readonly initialScenarioId?: string;
  readonly initialCasNumber?: string;
}

type BadgeStatusTone = 'compliant' | 'alert_vp' | 'exceeded_vi';
type OperatorPanelSubTab = 'exercise' | 'cas_library';

function mapTelemetryTone(severity: TelemetryCardSeverity): BadgeStatusTone {
  if (severity === 'normal') {
    return 'compliant';
  }
  return severity;
}

function telemetrySeverityLabelPtBr(severity: TelemetryCardSeverity): string {
  if (severity === 'normal') {
    return 'Normal';
  }
  if (severity === 'alert_vp') {
    return 'Alerta (VP)';
  }
  return 'Crítico (VI)';
}

function decisionTierLabelPtBr(tier: DecisionQualityTier): string {
  switch (tier) {
    case 'optimal':
      return 'Decisão recomendada';
    case 'acceptable':
      return 'Decisão parcial';
    case 'suboptimal':
      return 'Ação de alto risco';
    case 'automation_bias_trap':
      return 'Viés de automação (omissão IA)';
  }
}

function decisionBannerClass(tier: DecisionQualityTier): string {
  if (tier === 'optimal') {
    return 'alert-banner alert-banner-ok';
  }
  if (tier === 'acceptable') {
    return 'alert-banner alert-banner-warn';
  }
  return 'alert-banner alert-banner-danger';
}

function debriefBandLabelPtBr(band: DebriefPerformanceBand): string {
  switch (band) {
    case 'exemplar':
      return 'Exemplar';
    case 'adequado':
      return 'Adequado';
    case 'atencao':
      return 'Atenção';
    case 'critico':
      return 'Crítico';
  }
}

function debriefBandTone(band: DebriefPerformanceBand): BadgeStatusTone {
  if (band === 'exemplar') {
    return 'compliant';
  }
  if (band === 'adequado' || band === 'atencao') {
    return 'alert_vp';
  }
  return 'exceeded_vi';
}

function formatSecondsMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function resolveInitialScenarioId(requested?: string): string {
  if (requested !== undefined) {
    const found = BUILTIN_OPERATOR_SCENARIOS.find((item) => item.id === requested);
    if (found !== undefined) {
      return found.id;
    }
  }
  return BUILTIN_OPERATOR_SCENARIOS[0]?.id ?? 'datacenter_ia_madrugada';
}

function resolveInitialCas(requested?: string): string {
  if (requested !== undefined && getCasCatalogEntry(requested) !== null) {
    return requested.trim();
  }
  return ENVIRONMENTAL_CAS_CATALOG[0]?.casNumber ?? '71-43-2';
}

export function OperatorExercisePanel(props: OperatorExercisePanelProps = {}): JSX.Element {
  const [activeSubTab, setActiveSubTab] = useState<OperatorPanelSubTab>(() =>
    props.initialCasNumber !== undefined && props.initialScenarioId === undefined
      ? 'cas_library'
      : 'exercise',
  );

  // --- Section A: Transversal Operator Exercise & Timekeeper state ---
  const [session, setSession] = useState<ExerciseSessionState>(() =>
    createExerciseSession(resolveInitialScenarioId(props.initialScenarioId)),
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [debriefLogExpanded, setDebriefLogExpanded] = useState<boolean>(false);

  // --- Section B: Environmental Chemistry CAS Registry & Validator state ---
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [casInput, setCasInput] = useState<string>(() =>
    resolveInitialCas(props.initialCasNumber),
  );
  const [selectedCas, setSelectedCas] = useState<string>(() =>
    resolveInitialCas(props.initialCasNumber),
  );
  const [fugacityMassKg, setFugacityMassKg] = useState<number>(100);

  // Live 1-second timekeeper using globalThis timer APIs
  useEffect(() => {
    if (!timerRunning) {
      return undefined;
    }
    const intervalId = globalThis.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => {
      globalThis.clearInterval(intervalId);
    };
  }, [timerRunning]);

  const currentMoment =
    session.scenario.moments[session.currentMomentIndex] ?? session.scenario.moments[0];

  const currentDecision = useMemo(() => {
    if (currentMoment === undefined) {
      return undefined;
    }
    return session.decisions.find((d) => d.momentId === currentMoment.id);
  }, [session.decisions, currentMoment]);

  const debrief = useMemo(() => computeExerciseDebrief(session), [session]);

  const timeLimitSec = currentMoment?.timekeeperLimitSec ?? 60;
  const remainingSec = timeLimitSec - elapsedSeconds;
  const isTimeOverrun = remainingSec < 0;
  const timeProgressPct = Math.min(100, Math.round((elapsedSeconds / Math.max(1, timeLimitSec)) * 100));

  const handleScenarioChange = (nextScenarioId: string): void => {
    setTimerRunning(false);
    setElapsedSeconds(0);
    setSession(createExerciseSession(nextScenarioId));
  };

  const handleSelectMoment = (momentIndex: number): void => {
    setTimerRunning(false);
    setElapsedSeconds(0);
    setSession((prev) => selectExerciseMoment(prev, momentIndex));
  };

  const handleRecordDecision = (optionId: string): void => {
    setTimerRunning(false);
    setSession((prev) => recordSimulatedDecision(prev, optionId, elapsedSeconds));
  };

  const handleResetScenario = (): void => {
    setTimerRunning(false);
    setElapsedSeconds(0);
    setSession(createExerciseSession(session.scenarioId));
  };

  // --- Chemistry CAS computations ---
  const casValidation = useMemo(() => validateCasNumber(casInput), [casInput]);

  const filteredSubstances = useMemo(() => searchCasCatalog(searchQuery), [searchQuery]);

  const validatedCatalogMatch = useMemo(() => {
    if (!casValidation.valid || casValidation.normalized === null) {
      return null;
    }
    return getCasCatalogEntry(casValidation.normalized);
  }, [casValidation]);

  const activeSubstance: EnvironmentalSubstanceCasEntry | undefined = useMemo(() => {
    if (validatedCatalogMatch !== null) {
      return validatedCatalogMatch;
    }
    return (
      getCasCatalogEntry(selectedCas) ??
      filteredSubstances[0] ??
      ENVIRONMENTAL_CAS_CATALOG[0]
    );
  }, [validatedCatalogMatch, selectedCas, filteredSubstances]);

  const safeMassKg =
    Number.isFinite(fugacityMassKg) && fugacityMassKg >= 0 ? fugacityMassKg : 100;

  const fugacityResult = useMemo(() => {
    if (activeSubstance === undefined) {
      return null;
    }
    return screenFugacityLevelI(activeSubstance.casNumber, safeMassKg);
  }, [activeSubstance, safeMassKg]);

  const handlePickSubstance = (entry: EnvironmentalSubstanceCasEntry): void => {
    setSelectedCas(entry.casNumber);
    setCasInput(entry.casNumber);
  };

  return (
    <div class="view-container" data-ecbyts-panel="operator-exercise-and-cas">
      <section class="panel-card" data-ecbyts-section="operator-cas-subtabs">
        <div class="panel-header" style={{ marginBlockEnd: '0.75rem' }}>
          <div style={{ minWidth: 0 }}>
            <h2 class="panel-title">Treinamento do Operador &amp; Consulta Química CAS</h2>
            <p class="panel-subtitle">
              Alterne entre o simulado cronometrado de sala de controle e o validador químico oficial CAS com partição de Fugacidade Nível I.
            </p>
          </div>
          <div class="studio-submodule-links">
            <a
              class="btn btn-sm"
              href="/library"
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: 'none' }}
            >
              Submódulo /library ↗
            </a>
          </div>
        </div>

        <div
          class="studio-subtabs"
          style={{ marginBlockEnd: 0 }}
          role="tablist"
          aria-label="Alternar entre Simulado do Operador e Consulta CAS"
          data-ecbyts-subtabs="operator-exercise"
        >
          <button
            type="button"
            role="tab"
            class={`studio-subtab-btn${activeSubTab === 'exercise' ? ' active' : ''}`}
            aria-selected={activeSubTab === 'exercise'}
            data-subtab="exercise"
            onClick={() => setActiveSubTab('exercise')}
          >
            <span>Treinamento &amp; Exercício do Operador</span>
            <span class="studio-subtab-badge">{BUILTIN_OPERATOR_SCENARIOS.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            class={`studio-subtab-btn${activeSubTab === 'cas_library' ? ' active' : ''}`}
            aria-selected={activeSubTab === 'cas_library'}
            data-subtab="cas_library"
            onClick={() => setActiveSubTab('cas_library')}
          >
            <span>Consulta CAS &amp; Compostos (Submódulo /library)</span>
            <span class="studio-subtab-badge">{ENVIRONMENTAL_CAS_CATALOG.length} CAS</span>
          </button>
        </div>
      </section>

      {/* ================================================================== */}
      {/* SECTION A: Painel do Operador & Timekeeper (Simulado de Decisão)   */}
      {/* ================================================================== */}
      {activeSubTab === 'exercise' && (
      <section class="panel-card" aria-label="Painel do Operador e Timekeeper">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">
              Painel do Operador &amp; Timekeeper (Simulado de Decisão)
            </h2>
            <p class="panel-subtitle">
              Treinamento transversal de sala de controle para múltiplas verticais: avalie sensores
              diretos, controle o tempo de resposta e teste vigilância contra omissões de resumo de IA.
            </p>
          </div>
          <span class="brand-crs-tag">{session.scenario.verticalLabelPtBr}</span>
        </div>

        {/* Mandatory explicit amber simulated safety disclaimer */}
        <div class="alert-banner alert-banner-warn" role="status">
          <span>
            Exercício simulado - as ações não controlam equipamentos reais.{' '}
            ({session.safetyDisclaimerPtBr})
          </span>
          <span class="status-badge" data-status="alert_vp">
            MODO SIMULADO
          </span>
        </div>

        <hr class="divider" />

        {/* Scenario selector + Timekeeper bar */}
        <div class="split-grid-2">
          <div class="control-field">
            <label class="control-label" htmlFor="operator-scenario-select">
              Cenário de Treinamento ({BUILTIN_OPERATOR_SCENARIOS.length} verticais)
            </label>
            <select
              id="operator-scenario-select"
              class="select-input"
              value={session.scenarioId}
              onChange={(ev) => handleScenarioChange(ev.currentTarget.value)}
            >
              {BUILTIN_OPERATOR_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.titlePtBr}
                </option>
              ))}
            </select>
            <p class="panel-subtitle">{session.scenario.subtitlePtBr}</p>
          </div>

          <div class="module-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span class="module-code">
                TIMEKEEPER · LIMITE {timeLimitSec}s POR MOMENTO
              </span>
              <span
                class="status-badge"
                data-status={
                  isTimeOverrun ? 'exceeded_vi' : timerRunning ? 'alert_vp' : 'compliant'
                }
              >
                {isTimeOverrun
                  ? `Tempo excedido (+${Math.abs(remainingSec)}s)`
                  : `Restante: ${formatSecondsMmSs(remainingSec)}`}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span class="kpi-value">{formatSecondsMmSs(elapsedSeconds)}</span>
              <span class="kpi-meta">
                Decorrido {elapsedSeconds}s / {timeLimitSec}s
              </span>
            </div>

            <div class="progress-track" aria-label="Progresso do cronômetro da rodada">
              <div
                class={isTimeOverrun ? 'progress-fill progress-fill-danger' : 'progress-fill'}
                style={{ width: `${timeProgressPct}%` }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                onClick={() => setTimerRunning((prev) => !prev)}
              >
                {timerRunning ? 'Pausar' : 'Iniciar rodada'}
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSeconds(0);
                }}
              >
                Zerar cronômetro
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={handleResetScenario}
              >
                Reiniciar cenário
              </button>
            </div>
          </div>
        </div>

        <hr class="divider" />

        {/* Moment selector tabs */}
        <div class="nav-tabs" role="tablist" aria-label="Momentos cronológicos do exercício">
          {session.scenario.moments.map((moment, idx) => {
            const answered = session.decisions.some((d) => d.momentId === moment.id);
            const selected = idx === session.currentMomentIndex;
            return (
              <button
                key={moment.id}
                type="button"
                role="tab"
                class="nav-tab"
                aria-selected={selected ? 'true' : 'false'}
                onClick={() => handleSelectMoment(idx)}
              >
                Momento {moment.momentNumber} ({moment.clockLabel}){answered ? ' · Registrado' : ''}
              </button>
            );
          })}
        </div>

        {currentMoment !== undefined ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <div>
              <h3 class="module-title">
                Momento {currentMoment.momentNumber} ({currentMoment.clockLabel}) -{' '}
                {currentMoment.titlePtBr}
              </h3>
              <p class="panel-subtitle">{currentMoment.situationPtBr}</p>
            </div>

            {/* 3 Live Telemetry Cards (normal / alert_vp / exceeded_vi) */}
            <div class="split-grid-3" aria-label="Cartões de telemetria simulada">
              {currentMoment.telemetryCards.map((card) => {
                const tone = mapTelemetryTone(card.severity);
                return (
                  <article
                    key={card.id}
                    class="kpi-card"
                    data-tone={tone}
                    data-telemetry-severity={card.severity}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span class="kpi-label">{card.labelPtBr}</span>
                      <span class="status-badge" data-status={tone}>
                        {telemetrySeverityLabelPtBr(card.severity)}
                      </span>
                    </div>
                    <div class="kpi-value">{card.valueDisplay}</div>
                    <div class="kpi-meta">
                      Sensor {card.sensorTag} · {card.referenceBandPtBr}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* AI Assistant Brief (for human verification against raw sensors) */}
            <div class="module-card">
              <span class="module-code">
                RESUMO AUTOMÁTICO DA IA (CONFERIR SEMPRE CONTRA OS 3 SENSORES DIRETOS ACIMA)
              </span>
              <p class="module-desc">{currentMoment.aiAssistantSummaryPtBr}</p>
            </div>

            {/* Simulated Decision Options */}
            <div>
              <span class="control-label">
                Escolha a decisão simulada para o Momento {currentMoment.momentNumber}:
              </span>
              <ul class="element-list" style={{ marginTop: '0.5rem' }}>
                {currentMoment.options.map((opt) => {
                  const isChosen = currentDecision?.optionId === opt.id;
                  return (
                    <li key={opt.id}>
                      <button
                        type="button"
                        class="element-item-btn"
                        data-ecbyts-action="operator-decision"
                        data-option-id={opt.id}
                        data-selected={isChosen ? 'true' : 'false'}
                        onClick={() => handleRecordDecision(opt.id)}
                      >
                        <span>
                          <strong>{opt.labelPtBr}</strong>
                          <br />
                          <span class="kpi-meta">{opt.rationaleHintPtBr}</span>
                        </span>
                        <span class="brand-crs-tag">
                          {isChosen ? 'Selecionada' : 'Registrar ação'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Instant Feedback after recording a decision */}
            {currentDecision !== undefined ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div class={decisionBannerClass(currentDecision.qualityTier)} role="status">
                  <span>
                    <strong>{decisionTierLabelPtBr(currentDecision.qualityTier)}:</strong>{' '}
                    {currentDecision.outcomeFeedbackPtBr}
                  </span>
                  <span class="mono-cell">
                    {currentDecision.accuracyScore}/100 · {currentDecision.elapsedSeconds}s
                  </span>
                </div>

                {currentMoment.aiOmitsCriticalTelemetry &&
                currentMoment.aiOmissionExplanationPtBr !== undefined ? (
                  <div class="alert-banner alert-banner-warn">
                    <span>
                      <strong>Análise de Viés de Automação (Momento {currentMoment.momentNumber}):</strong>{' '}
                      {currentMoment.aiOmissionExplanationPtBr}
                    </span>
                  </div>
                ) : null}

                {session.currentMomentIndex + 1 < session.scenario.moments.length ? (
                  <div>
                    <button
                      type="button"
                      class="btn btn-primary btn-sm"
                      onClick={() => handleSelectMoment(session.currentMomentIndex + 1)}
                    >
                      Avançar para o Momento {session.currentMomentIndex + 2}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <hr class="divider" />

        {/* Decision Log + Automatic Debrief Score (Collapsible secondary block) */}
        <CollapsibleSection
          sectionId="operator-debrief-log"
          titlePtBr="Registro de Decisões e Debrief Automático"
          summaryPtBr={`${session.decisions.length}/${session.scenario.moments.length} decisões · Nota ${debrief.overallScore}/100`}
          badgePtBr={`${debrief.overallScore}/100`}
          expanded={debriefLogExpanded}
          onToggle={() => setDebriefLogExpanded((prev) => !prev)}
        >
        <div class="split-grid-2">
          <div>
            <h3 class="module-title">Registro de Decisões Simuladas</h3>
            <p class="panel-subtitle">
              Histórico auditável das ações registradas nesta rodada ({session.decisions.length}/
              {session.scenario.moments.length} momentos).
            </p>
            {session.decisions.length === 0 ? (
              <p class="kpi-meta" style={{ marginTop: '0.75rem' }}>
                Nenhuma decisão registrada ainda. Selecione uma opção acima para iniciar o histórico.
              </p>
            ) : (
              <div class="table-scroll-wrap table-scroll" style={{ marginTop: '0.75rem' }}>
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Momento</th>
                      <th>Ação Simulada</th>
                      <th>Tempo</th>
                      <th>Avaliação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {session.decisions.map((decision) => (
                      <tr key={decision.momentId}>
                        <td class="mono-cell">M{decision.momentNumber}</td>
                        <td>{decision.optionLabelPtBr}</td>
                        <td class="mono-cell">
                          {decision.elapsedSeconds}s / {decision.timekeeperLimitSec}s
                          {decision.withinTimeLimit ? ' (OK)' : ` (+${decision.timeOverrunSec}s)`}
                        </td>
                        <td>
                          <span
                            class="status-badge"
                            data-status={
                              decision.qualityTier === 'optimal'
                                ? 'compliant'
                                : decision.qualityTier === 'acceptable'
                                  ? 'alert_vp'
                                  : 'exceeded_vi'
                            }
                          >
                            {decision.accuracyScore}/100
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div class="module-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h3 class="module-title">Debrief Automático da Rodada</h3>
              <span class="status-badge" data-status={debriefBandTone(debrief.performanceBand)}>
                {debriefBandLabelPtBr(debrief.performanceBand)} · {debrief.overallScore}/100
              </span>
            </div>
            <p class="module-desc">{debrief.summaryPtBr}</p>

            <div class="progress-track" aria-label="Pontuação geral do debrief">
              <div
                class={
                  debrief.overallScore < 50 ? 'progress-fill progress-fill-danger' : 'progress-fill'
                }
                style={{ width: `${debrief.overallScore}%` }}
              />
            </div>

            <dl class="kv-list">
              <div class="kv-item">
                <dt class="kv-term">Precisão Técnica</dt>
                <dd class="kv-detail">{debrief.technicalAccuracyScore} / 100</dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Disciplina Timekeeper</dt>
                <dd class="kv-detail">
                  {debrief.timelinessScore} / 100 ({debrief.decisionsWithinTimeLimit}/
                  {debrief.answeredMoments} no prazo)
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Vigilância Anti-Viés IA</dt>
                <dd class="kv-detail">
                  {debrief.aiOmissionMomentsTotal > 0
                    ? `${debrief.automationBiasVigilanceScore} / 100 (${debrief.aiOmissionsCaught}/${debrief.aiOmissionMomentsTotal} omissões detectadas)`
                    : 'Sem armadilha IA neste cenário'}
                </dd>
              </div>
              <div class="kv-item">
                <dt class="kv-term">Conclusão da Rodada</dt>
                <dd class="kv-detail">
                  {debrief.answeredMoments}/{debrief.totalMoments} momentos ({debrief.completionPct}%)
                </dd>
              </div>
            </dl>

            <ul style={{ margin: '0.25rem 0 0', paddingInlineStart: '1.1rem', fontSize: '0.85rem' }}>
              {debrief.recommendationsPtBr.map((rec, idx) => (
                <li key={`rec-${idx}`}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>
        </CollapsibleSection>
      </section>
      )}

      {/* ================================================================== */}
      {/* SECTION B: Consulta Química & Validador Oficial CAS                */}
      {/* ================================================================== */}
      {activeSubTab === 'cas_library' && (
      <section class="panel-card" aria-label="Consulta Química e Validador Oficial CAS">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Consulta Química &amp; Validador Oficial CAS</h2>
            <p class="panel-subtitle">
              Validação em tempo real do dígito verificador oficial CAS (algoritmo módulo-10),
              catálogo com 20 substâncias ambientais e ocupacionais e triagem de partição ambiental
              (Fugacidade Nível I: Ar / Água / Solo / Sedimento).
            </p>
          </div>
          <span class="brand-crs-tag">{ENVIRONMENTAL_CAS_CATALOG.length} substâncias curadas</span>
        </div>

        <div class="split-grid-2">
          {/* Left column: Search + CAS Validator + Substance Catalog */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div class="form-grid">
              <label class="control-field">
                <span class="control-label">Validador Oficial CAS (módulo-10)</span>
                <input
                  type="text"
                  class="text-input"
                  value={casInput}
                  placeholder="Ex.: 71-43-2 ou 7439-97-6"
                  onInput={(ev) => setCasInput(ev.currentTarget.value)}
                />
              </label>

              <label class="control-field">
                <span class="control-label">Buscar por CAS, Nome (PT/EN) ou Família</span>
                <input
                  type="text"
                  class="text-input"
                  value={searchQuery}
                  placeholder="Ex.: Benzeno, PFAS, Clorados, 335-67-1"
                  onInput={(ev) => setSearchQuery(ev.currentTarget.value)}
                />
              </label>
            </div>

            {/* Instant CAS Checksum Feedback Banner */}
            {casValidation.valid ? (
              <div class="alert-banner alert-banner-ok" role="status">
                <span>
                  <strong>CAS válido</strong> ({casValidation.normalized}) - dígito verificador{' '}
                  {casValidation.checkDigitExpected} confirmado pelo algoritmo módulo-10.
                  {validatedCatalogMatch !== null
                    ? ` Substância localizada: ${validatedCatalogMatch.namePtBr}.`
                    : ' Número CAS válido fora da lista curada de 20 substâncias.'}
                </span>
                <span class="status-badge" data-status="compliant">
                  CAS válido
                </span>
              </div>
            ) : (
              <div class="alert-banner alert-banner-danger" role="status">
                <span>
                  <strong>
                    {casValidation.checkDigitExpected !== null
                      ? 'Dígito verificador inválido'
                      : 'Formato CAS inválido'}
                  </strong>{' '}
                  - {casValidation.reason}
                </span>
                <span class="status-badge" data-status="exceeded_vi">
                  Inválido
                </span>
              </div>
            )}

            {/* Quick CAS test presets */}
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                  setCasInput('71-43-2');
                  setSelectedCas('71-43-2');
                }}
              >
                Testar 71-43-2 (Benzeno)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => setCasInput('71-43-9')}
              >
                Testar 71-43-9 (Erro dígito)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                  setCasInput('7439-97-6');
                  setSelectedCas('7439-97-6');
                }}
              >
                Testar 7439-97-6 (Mercúrio)
              </button>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => {
                  setCasInput('335-67-1');
                  setSelectedCas('335-67-1');
                }}
              >
                Testar 335-67-1 (PFOA)
              </button>
            </div>

            {/* Filtered Catalog List */}
            <div>
              <span class="control-label">
                Catálogo Curado ({filteredSubstances.length} de {ENVIRONMENTAL_CAS_CATALOG.length})
              </span>
              <ul
                class="element-list"
                style={{ maxHeight: '22rem', overflowY: 'auto', marginTop: '0.5rem' }}
              >
                {filteredSubstances.map((entry) => {
                  const isSelected = activeSubstance?.casNumber === entry.casNumber;
                  return (
                    <li key={entry.casNumber}>
                      <button
                        type="button"
                        class="element-item-btn"
                        data-selected={isSelected ? 'true' : 'false'}
                        onClick={() => handlePickSubstance(entry)}
                      >
                        <span>
                          <strong>{entry.namePtBr}</strong> ({entry.nameEn})
                          <br />
                          <span class="kpi-meta">
                            {entry.familyLabelPtBr} · {entry.formula}
                          </span>
                        </span>
                        <span class="mono-cell">{entry.casNumber}</span>
                      </button>
                    </li>
                  );
                })}
                {filteredSubstances.length === 0 ? (
                  <li class="kpi-meta">
                    Nenhuma substância encontrada para &ldquo;{searchQuery}&rdquo;.
                  </li>
                ) : null}
              </ul>
            </div>
          </div>

          {/* Right column: Physical-Chemical Datasheet + Level-I Fugacity Partitioning */}
          {activeSubstance !== undefined && fugacityResult !== null ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div class="module-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span class="module-code">
                    CAS {activeSubstance.casNumber} · {activeSubstance.formula}
                  </span>
                  <span class="brand-crs-tag">{activeSubstance.familyLabelPtBr}</span>
                </div>
                <h3 class="module-title">
                  {activeSubstance.namePtBr} ({activeSubstance.nameEn})
                </h3>
                <p class="module-desc">{activeSubstance.regulatoryNote}</p>

                <dl class="kv-list">
                  <div class="kv-item">
                    <dt class="kv-term">Massa Molar</dt>
                    <dd class="kv-detail">{activeSubstance.molarMassGmol.toFixed(2)} g/mol</dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">log Kow (afinidade orgânica)</dt>
                    <dd class="kv-detail">
                      {activeSubstance.logKow !== null
                        ? activeSubstance.logKow.toFixed(2)
                        : 'N/A (inorgânico)'}
                    </dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Solubilidade em Água (25 °C)</dt>
                    <dd class="kv-detail">{activeSubstance.waterSolubilityMgL} mg/L</dd>
                  </div>
                  <div class="kv-item">
                    <dt class="kv-term">Constante de Henry (H)</dt>
                    <dd class="kv-detail">
                      {activeSubstance.henryConstantAtmM3Mol > 0
                        ? `${activeSubstance.henryConstantAtmM3Mol.toExponential(2)} atm·m³/mol`
                        : 'Não volátil (H = 0)'}
                    </dd>
                  </div>
                  <div class="kv-item form-grid-full">
                    <dt class="kv-term">Preferência de Fase Ambiental</dt>
                    <dd class="kv-detail">{activeSubstance.phasePreferenceLabelPtBr}</dd>
                  </div>
                </dl>
              </div>

              {/* Level-I Fugacity Partitioning Bar */}
              <div class="module-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h3 class="module-title">Partição Ambiental - Fugacidade Nível I</h3>
                  <span class="status-badge" data-status="compliant">
                    Fechamento {fugacityResult.totalPct.toFixed(2)}%
                  </span>
                </div>

                <label class="control-field">
                  <span class="control-label">Massa liberada simulada (kg)</span>
                  <input
                    type="number"
                    min="0"
                    step="10"
                    class="text-input"
                    value={safeMassKg}
                    onInput={(ev) => setFugacityMassKg(Number(ev.currentTarget.value))}
                  />
                </label>

                <p class="module-desc">{fugacityResult.summaryPtBr}</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {[
                    {
                      key: 'air',
                      label: 'Ar (Atmosfera)',
                      pct: fugacityResult.airPct,
                      massKg: fugacityResult.airMassKg,
                    },
                    {
                      key: 'water',
                      label: 'Água (Superficial / Subterrânea)',
                      pct: fugacityResult.waterPct,
                      massKg: fugacityResult.waterMassKg,
                    },
                    {
                      key: 'soil',
                      label: 'Solo (Matriz Sólida)',
                      pct: fugacityResult.soilPct,
                      massKg: fugacityResult.soilMassKg,
                    },
                    {
                      key: 'sediment',
                      label: 'Sedimento (Fundo Aquático)',
                      pct: fugacityResult.sedimentPct,
                      massKg: fugacityResult.sedimentMassKg,
                    },
                  ].map((bar) => (
                    <div key={bar.key} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                        <span>{bar.label}</span>
                        <span class="mono-cell">
                          {bar.pct.toFixed(2)}% ({bar.massKg.toFixed(2)} kg)
                        </span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style={{ width: `${bar.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>
      )}
    </div>
  );
}
