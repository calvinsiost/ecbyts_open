// AGPL-3.0-only - Lazy-loaded Territorial Decision Promises, Stackable Presets & Real Editable Unit Cost Panel (AT-131 & AT-132).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ObservationVerdict, TwinElement, TwinProjectSnapshot } from '../contracts/types.ts';
import { CollapsibleSection } from './CollapsibleRegions.tsx';
import { OperationalParityPanel } from './OperationalParityPanel.tsx';
import {
  BUILTIN_ABSTRACT_PRESETS,
  composeAbstractPresets,
  exportEcbtPresetBundle,
  importAndVerifyEcbtPresetBundle,
  type ComposedPresetPolicy,
} from '../domain/abstractPresetCompositionEngine.ts';
import {
  COST_UNIT_LABELS,
  DEFAULT_OPERATIONAL_TRIGGER_RULES,
  DEFAULT_REMEDIATION_COST_SCHEDULE,
  buildCarryingCapacityInputsFromSnapshot,
  calculateRemediationBudget,
  compareBudgetScenarios,
  computeBatchTimeToBreachForecasts,
  computeCarryingCapacity,
  evaluateTriggerRules,
  formatBrlFromCents,
  observationsFromSnapshotForTriggers,
  removeCostLineItem,
  removeTriggerRule,
  upsertCostLineItem,
  upsertTriggerRule,
  type CarryingCapacityIndicatorInput,
  type CarryingCapacityStatus,
  type CostUnit,
  type EditableCostLineItem,
  type LiveParameterObservation,
  type OperationalTriggerRule,
  type RemediationBudgetSummary,
  type TimeToBreachInput,
  type TriggerComparisonOperator,
} from '../domain/territorialDecisionAndCostEngine.ts';

export interface TerritorialDecisionPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly verdicts?: readonly ObservationVerdict[];
  readonly activeElementId?: string | null;
  readonly onAddElementAtClick?: (
    nextSnapshot: TwinProjectSnapshot,
    createdElement: TwinElement,
  ) => void;
  readonly onNavigateTab?: (tabId: string) => void;
  readonly onPolicyComposed?: (policy: ComposedPresetPolicy) => void;
  readonly onBudgetUpdated?: (budget: RemediationBudgetSummary) => void;
}

const STATUS_COLOR_MAP: Readonly<Record<CarryingCapacityStatus, string>> = {
  green: '#10b981',
  amber: '#f59e0b',
  coral: '#f43f5e',
};

const STATUS_LABEL_PT: Readonly<Record<CarryingCapacityStatus, string>> = {
  green: 'Seguro (Folga Territorial)',
  amber: 'Atenção (Próximo do Limite)',
  coral: 'Crítico (Capacidade Excedida)',
};

const EXTRA_TERRITORIAL_MEDIA_SAMPLES: readonly CarryingCapacityIndicatorInput[] = [
  {
    id: 'cap-air-pm10',
    media: 'ar',
    parameterLabel: 'Particulado MP10 - Estação Perimetral Norte',
    measuredValue: 38,
    legalLimit: 50,
    unit: 'ug/m3',
    sourceLabel: 'Estação Contínua Qualidade do Ar',
  },
  {
    id: 'cap-noise-night',
    media: 'ruido',
    parameterLabel: 'Ruído Ambiental Noturno - Lindeiro Residencial',
    measuredValue: 43.2,
    legalLimit: 45,
    unit: 'dB(A)',
    sourceLabel: 'Monitoramento Acústico NBR 10151',
  },
  {
    id: 'cap-effluent-dbo5',
    media: 'efluente',
    parameterLabel: 'DBO5 Efluente Tratado - Saída ETE',
    measuredValue: 18.5,
    legalLimit: 30,
    unit: 'mg/L',
    sourceLabel: 'Análise Semanal Saída ETE',
  },
];

function buildDefaultForecastSeries(snapshot: TwinProjectSnapshot): readonly TimeToBreachInput[] {
  const gwBenzene = snapshot.observations.find(
    (o) => o.substanceKey === 'benzene' && o.matrix === 'groundwater',
  );
  const latestVal = gwBenzene?.concentration ?? 3.4;
  return [
    {
      parameterKey: 'benzene',
      parameterLabel: 'Benzeno (Água Subterrânea)',
      pointId: 'mw-03',
      pointLabel: 'PM-03 Jusante',
      unit: 'ug/L',
      vpLimit: 2.5,
      viLimit: 5.0,
      samples: [
        { timestampIso: '2026-06-01T12:00:00Z', value: 1.4 },
        { timestampIso: '2026-07-15T12:00:00Z', value: 2.1 },
        { timestampIso: '2026-09-01T12:00:00Z', value: 2.85 },
        { timestampIso: '2026-10-15T12:00:00Z', value: Math.min(4.2, Math.max(3.5, latestVal * 0.09)) },
      ],
    },
    {
      parameterKey: 'trichloroethene',
      parameterLabel: 'Tricloroeteno (TCE)',
      pointId: 'mw-02',
      pointLabel: 'PM-02 Fonte Antiga',
      unit: 'ug/L',
      vpLimit: 7.5,
      viLimit: 15.0,
      samples: [
        { timestampIso: '2026-06-01T12:00:00Z', value: 9.2 },
        { timestampIso: '2026-08-01T12:00:00Z', value: 11.4 },
        { timestampIso: '2026-10-01T12:00:00Z', value: 13.8 },
      ],
    },
    {
      parameterKey: 'noise_night',
      parameterLabel: 'Ruído Noturno Perimetral',
      pointId: 'st-noise-01',
      pointLabel: 'Estação Acústica Sul',
      unit: 'dB(A)',
      vpLimit: 40.0,
      viLimit: 45.0,
      samples: [
        { timestampIso: '2026-07-01T22:00:00Z', value: 42.6 },
        { timestampIso: '2026-09-01T22:00:00Z', value: 41.8 },
        { timestampIso: '2026-11-01T22:00:00Z', value: 41.1 },
      ],
    },
  ];
}

export function TerritorialDecisionPanel({
  snapshot,
  verdicts = [],
  activeElementId = null,
  onAddElementAtClick,
  onNavigateTab,
  onPolicyComposed,
  onBudgetUpdated,
}: TerritorialDecisionPanelProps) {
  // ---- AT-131: Stackable N-Presets state ----
  const [selectedPresetIds, setSelectedPresetIds] = useState<readonly string[]>([
    'preset-conama-420',
    'preset-cetesb-dd125',
    'preset-licenca-municipal',
  ]);
  const [bundleVerificationMsg, setBundleVerificationMsg] = useState<string>('');
  const [bundleDigestHex, setBundleDigestHex] = useState<string>('');
  const [territorialAccordion, setTerritorialAccordion] = useState<'presets' | 'budget' | null>(
    null,
  );

  const stackedPresets = useMemo(() => {
    const picked = BUILTIN_ABSTRACT_PRESETS.filter((p) => selectedPresetIds.includes(p.presetId));
    if (picked.length > 0) return picked;
    const first = BUILTIN_ABSTRACT_PRESETS[0];
    return first ? [first] : [];
  }, [selectedPresetIds]);

  const composedPolicy = useMemo(() => composeAbstractPresets(stackedPresets), [stackedPresets]);

  useEffect(() => {
    onPolicyComposed?.(composedPolicy);
  }, [composedPolicy, onPolicyComposed]);

  function handleTogglePreset(presetId: string): void {
    setSelectedPresetIds((prev) => {
      if (prev.includes(presetId)) {
        if (prev.length <= 1) return prev; // Keep at least 1 preset active
        return prev.filter((id) => id !== presetId);
      }
      return [...prev, presetId];
    });
    setBundleVerificationMsg('');
  }

  async function handleExportAndVerifyPresetBundle(): Promise<void> {
    const exported = await exportEcbtPresetBundle({
      policy: composedPolicy,
      sourcePresets: stackedPresets,
      exportedBy: 'operador-ecbyts-zero',
    });
    const verified = await importAndVerifyEcbtPresetBundle(exported.json);
    if (verified.ok) {
      setBundleDigestHex(verified.verifiedSha256);
      setBundleVerificationMsg(
        `Pacote .ecbt-preset.json assinado e verificado (SHA-256 JCS íntegro, ${String(composedPolicy.presetCount)} presets empilhados).`,
      );
    } else {
      setBundleVerificationMsg(`Falha na verificação: ${verified.message}`);
    }
  }

  // ---- Promise 1: Carrying Capacity ----
  const carryingCapacity = useMemo(() => {
    const inputs = buildCarryingCapacityInputsFromSnapshot(
      snapshot,
      EXTRA_TERRITORIAL_MEDIA_SAMPLES,
    );
    return computeCarryingCapacity(inputs);
  }, [snapshot]);

  // ---- Promise 2: Time-to-Breach Forecast ----
  const forecasts = useMemo(
    () => computeBatchTimeToBreachForecasts(buildDefaultForecastSeries(snapshot)),
    [snapshot],
  );

  // ---- Promise 3: Real Editable Unit Cost & Budget Editor ----
  const [costItems, setCostItems] = useState<readonly EditableCostLineItem[]>(
    DEFAULT_REMEDIATION_COST_SCHEDULE,
  );
  const [contingencyPct, setContingencyPct] = useState<number>(10);
  const [taxPct, setTaxPct] = useState<number>(14.25);

  // New line item form state
  const [newCostCategory, setNewCostCategory] = useState<string>('Remediação de Solo');
  const [newCostDesc, setNewCostDesc] = useState<string>('');
  const [newCostUnit, setNewCostUnit] = useState<CostUnit>('m3');
  const [newCostQty, setNewCostQty] = useState<string>('25');
  const [newCostPrice, setNewCostPrice] = useState<string>('380.00');
  const [newCostSource, setNewCostSource] = useState<string>('Orçamento real fornecedor');

  const baselineBudget = useMemo(
    () =>
      calculateRemediationBudget(DEFAULT_REMEDIATION_COST_SCHEDULE, {
        scenarioName: 'Referência Inicial',
        contingencyPct: 10,
        taxPct: 14.25,
      }),
    [],
  );

  const liveBudget = useMemo(
    () =>
      calculateRemediationBudget(costItems, {
        scenarioName: 'Orçamento Editável Atual',
        contingencyPct,
        taxPct,
      }),
    [costItems, contingencyPct, taxPct],
  );

  useEffect(() => {
    onBudgetUpdated?.(liveBudget);
  }, [liveBudget, onBudgetUpdated]);

  const budgetComparison = useMemo(
    () => compareBudgetScenarios(baselineBudget, liveBudget),
    [baselineBudget, liveBudget],
  );

  function handleUpdateCostField(
    item: EditableCostLineItem,
    patch: Partial<EditableCostLineItem>,
  ): void {
    const next: EditableCostLineItem = { ...item, ...patch };
    if (!Number.isFinite(next.quantity) || next.quantity < 0) return;
    if (!Number.isFinite(next.unitPriceBrl) || next.unitPriceBrl < 0) return;
    setCostItems((prev) => upsertCostLineItem(prev, next));
  }

  function handleAddCostLine(ev: Event): void {
    ev.preventDefault();
    const qty = Number(newCostQty);
    const price = Number(newCostPrice);
    if (!newCostDesc.trim() || !Number.isFinite(qty) || qty < 0 || !Number.isFinite(price) || price < 0) {
      return;
    }
    const created: EditableCostLineItem = {
      id: `cost-custom-${String(Date.now())}`,
      category: newCostCategory.trim() || 'Outros Custos',
      description: newCostDesc.trim(),
      unit: newCostUnit,
      quantity: qty,
      unitPriceBrl: price,
      provenanceSource: newCostSource.trim() || 'Orçamento editado pelo usuário',
    };
    setCostItems((prev) => upsertCostLineItem(prev, created));
    setNewCostDesc('');
  }

  // ---- Promise 4: Editable SE -> ENTAO Operational Trigger Rules ----
  const [triggerRules, setTriggerRules] = useState<readonly OperationalTriggerRule[]>(
    DEFAULT_OPERATIONAL_TRIGGER_RULES,
  );
  const [newTrgName, setNewTrgName] = useState<string>('');
  const [newTrgParam, setNewTrgParam] = useState<string>('benzene');
  const [newTrgOp, setNewTrgOp] = useState<TriggerComparisonOperator>('>=');
  const [newTrgThreshold, setNewTrgThreshold] = useState<string>('2.0');
  const [newTrgUnit, setNewTrgUnit] = useState<string>('ug/L');
  const [newTrgAction, setNewTrgAction] = useState<string>('');
  const [newTrgRole, setNewTrgRole] = useState<string>('Coordenador Ambiental');
  const [newTrgSlaHours, setNewTrgSlaHours] = useState<string>('12');

  const liveObservations = useMemo<readonly LiveParameterObservation[]>(() => {
    const fromSnap = observationsFromSnapshotForTriggers(snapshot);
    return [
      ...fromSnap,
      {
        parameter: 'noise_night',
        value: 43.2,
        unit: 'dB(A)',
        observedAtIso: snapshot.updatedAtIso,
        pointId: 'st-noise-01',
        pointLabel: 'Estação Acústica Sul',
      },
    ];
  }, [snapshot]);

  const triggerReport = useMemo(
    () => evaluateTriggerRules(triggerRules, liveObservations, snapshot.updatedAtIso),
    [triggerRules, liveObservations, snapshot.updatedAtIso],
  );

  function handleAddTriggerRule(ev: Event): void {
    ev.preventDefault();
    const thr = Number(newTrgThreshold);
    const sla = Number(newTrgSlaHours);
    if (!newTrgName.trim() || !newTrgAction.trim() || !Number.isFinite(thr) || !Number.isFinite(sla)) {
      return;
    }
    const created: OperationalTriggerRule = {
      id: `trg-custom-${String(Date.now())}`,
      name: newTrgName.trim(),
      enabled: true,
      condition: {
        parameter: newTrgParam.trim().toLowerCase(),
        parameterLabel: newTrgParam.trim(),
        operator: newTrgOp,
        threshold: thr,
        unit: newTrgUnit.trim() || 'un',
        watchMarginPct: 15,
      },
      action: {
        actionText: newTrgAction.trim(),
        responsibleRole: newTrgRole.trim() || 'Responsável Técnico',
        slaHours: Math.max(1, Math.round(sla)),
        escalationChannel: 'Comitê Operacional',
      },
    };
    setTriggerRules((prev) => upsertTriggerRule(prev, created));
    setNewTrgName('');
    setNewTrgAction('');
  }

  return (
    <main class="view-container" data-ecbyts-component="territorial-decision-panel">
      <div class="alert-banner alert-banner-warn" data-ecbyts-rule="mandatory-human-judgment">
        <strong>Julgamento Humano Obrigatório:</strong> empreendimentos, gatilhos operacionais ou orçamentos com impacto ambiental ou sobre seres humanos só podem seguir após avaliação e aprovação explícita de profissional humano habilitado (RT).
      </div>
      {/* Row 1: Promise 1 (Carrying Capacity) + Promise 2 (Time-to-Breach) */}
      <div class="split-grid-2">
        <section class="panel-card" data-ecbyts-section="carrying-capacity">
          <div class="panel-header">
            <h2 class="panel-title">1. Capacidade de Suporte Territorial</h2>
            <span
              class="brand-crs-tag"
              style={{
                borderColor: STATUS_COLOR_MAP[carryingCapacity.overallStatus],
                color: STATUS_COLOR_MAP[carryingCapacity.overallStatus],
              }}
            >
              {carryingCapacity.overallConsumedPct.toFixed(1).replace('.', ',')}% -{' '}
              {STATUS_LABEL_PT[carryingCapacity.overallStatus]}
            </span>
          </div>
          <p class="panel-subtitle">{carryingCapacity.summaryPtBr}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.75rem' }}>
            {carryingCapacity.byMedia.map((m) => {
              const barWidthPct = Math.min(100, Math.max(3, m.peakConsumedPct));
              const accent = STATUS_COLOR_MAP[m.status];
              return (
                <div key={m.media} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <strong>{m.mediaLabel}</strong>
                    <span>
                      {m.peakConsumedPct.toFixed(1).replace('.', ',')}% ({m.criticalParameterLabel})
                    </span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '0.55rem',
                      borderRadius: '999px',
                      background: 'rgba(148, 163, 184, 0.22)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${String(barWidthPct)}%`,
                        height: '100%',
                        background: accent,
                        borderRadius: '999px',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section class="panel-card" data-ecbyts-section="time-to-breach">
          <div class="panel-header">
            <h2 class="panel-title">2. Previsão de Tempo até Violação (Tendência)</h2>
          </div>
          <p class="panel-subtitle">
            Ajuste linear e exponencial sobre séries históricas por ponto de monitoramento, com confiança R².
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.65rem' }}>
            {forecasts.map((fc) => (
              <article
                key={`${fc.pointId}-${fc.parameterKey}`}
                style={{
                  padding: '0.7rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-subtle)',
                  background: 'var(--bg-surface-elevated)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>
                    {fc.parameterLabel} - {fc.pointLabel}
                  </strong>
                  <span class="brand-crs-tag">
                    R² {fc.confidenceR2.toFixed(2).replace('.', ',')} ·{' '}
                    {fc.selectedModel === 'exponential' ? 'Exponencial' : 'Linear'}
                  </span>
                </div>
                <div style={{ fontSize: '0.84rem', marginTop: '0.35rem', opacity: 0.92 }}>
                  {fc.laymanAlertPtBr}
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    fontSize: '0.78rem',
                    marginTop: '0.4rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>Atual: {fc.latestValue} {fc.unit}</span>
                  <span>Taxa: {fc.trendSlopePerDay >= 0 ? '+' : ''}{fc.trendSlopePerDay.toFixed(4)} {fc.unit}/dia</span>
                  <span>
                    Dias p/ VP: {fc.daysToVpBreach !== null ? `${String(fc.daysToVpBreach)} d` : 'Sem violação'}
                  </span>
                  <span>
                    Dias p/ VI: {fc.daysToViBreach !== null ? `${String(fc.daysToViBreach)} d` : 'Sem violação'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Row 2: AT-131 Stackable N-Presets Composer (Collapsible) */}
      <CollapsibleSection
        sectionId="territorial-acc-presets"
        titlePtBr="Composição Empilhável de Presets Normativos"
        summaryPtBr={`${selectedPresetIds.length} normas combinadas · ${composedPolicy.resolvedThresholds.length} limites resolvidos`}
        expanded={territorialAccordion === 'presets'}
        onToggle={() =>
          setTerritorialAccordion((prev) => (prev === 'presets' ? null : 'presets'))
        }
      >
      <section class="panel-card" data-ecbyts-section="stackable-presets">
        <div class="panel-header">
          <h2 class="panel-title">Composição Empilhável de Presets Normativos (Regra Mais Restritiva Vence)</h2>
          <button type="button" class="btn btn-primary btn-sm" onClick={() => void handleExportAndVerifyPresetBundle()}>
            Assinar e Verificar .ecbt-preset.json
          </button>
        </div>
        <p class="panel-subtitle">
          Combine N normas federais, estaduais, condicionantes municipais, bacias críticas e manuais internos com rastreabilidade completa de qual norma prevaleceu.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginBlock: '0.65rem' }}>
          {BUILTIN_ABSTRACT_PRESETS.map((preset) => {
            const active = selectedPresetIds.includes(preset.presetId);
            return (
              <label
                key={preset.presetId}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.4rem 0.7rem',
                  borderRadius: '0.45rem',
                  border: active ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                  background: active ? 'var(--accent-secondary-soft)' : 'var(--bg-surface-elevated)',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => handleTogglePreset(preset.presetId)}
                />
                <span>{preset.name}</span>
              </label>
            );
          })}
        </div>

        {bundleVerificationMsg && (
          <div class="alert-banner alert-banner-ok" style={{ marginBottom: '0.7rem' }}>
            <span>{bundleVerificationMsg}</span>
            {bundleDigestHex && <code>SHA-256: {bundleDigestHex.slice(0, 18)}…</code>}
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-subtle)' }}>
                <th style={{ padding: '0.45rem' }}>Parâmetro / Matriz</th>
                <th style={{ padding: '0.45rem' }}>Limite Efetivo</th>
                <th style={{ padding: '0.45rem' }}>Norma Vencedora</th>
                <th style={{ padding: '0.45rem' }}>Trilha de Comparação</th>
              </tr>
            </thead>
            <tbody>
              {composedPolicy.resolvedThresholds.map((rule) => (
                <tr key={rule.semanticKey} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '0.45rem' }}>
                    <strong>{rule.parameterLabel}</strong>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {rule.matrix} ({rule.direction === 'max_limit' ? 'máximo permitido' : 'mínimo exigido'})
                    </div>
                  </td>
                  <td style={{ padding: '0.45rem', fontWeight: 700 }}>
                    {rule.effectiveLimitValue} {rule.unit}
                    {rule.effectiveVpValue !== undefined && (
                      <div style={{ fontSize: '0.76rem', fontWeight: 400, color: 'var(--text-muted)' }}>
                        VP: {rule.effectiveVpValue} {rule.unit}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '0.45rem' }}>
                    <div>{rule.winningPresetName}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {rule.winningRuleCitation}
                    </div>
                  </td>
                  <td style={{ padding: '0.45rem', fontSize: '0.78rem' }}>
                    {rule.comparisonTrail
                      .map(
                        (tr) =>
                          `${tr.presetId.replace('preset-', '')}: ${String(tr.limitValue)} ${tr.unit}${tr.isWinner ? ' ✓' : ''}`,
                      )
                      .join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </CollapsibleSection>

      {/* Row 3: Promise 3 - Real Editable Unit Cost & Budget Editor (Collapsible) */}
      <CollapsibleSection
        sectionId="territorial-acc-budget"
        titlePtBr="3. Editor Real de Custos Unitários e Orçamento"
        summaryPtBr={`Total Geral: ${liveBudget.formattedGrandTotalBrl}`}
        badgePtBr={liveBudget.formattedGrandTotalBrl}
        expanded={territorialAccordion === 'budget'}
        onToggle={() =>
          setTerritorialAccordion((prev) => (prev === 'budget' ? null : 'budget'))
        }
      >
      <section class="panel-card" data-ecbyts-section="editable-unit-cost-budget">
        <div class="panel-header">
          <h2 class="panel-title">3. Editor Real de Custos Unitários e Orçamento (Centavos Exatos em R$)</h2>
          <span class="brand-crs-tag" style={{ fontSize: '0.95rem', fontWeight: 700 }}>
            Total Geral: {liveBudget.formattedGrandTotalBrl}
          </span>
        </div>
        <p class="panel-subtitle">{budgetComparison.summaryPtBr}</p>

        <div class="form-grid" style={{ marginBlock: '0.7rem' }}>
          <label class="control-field">
            <span class="control-label">Contingência Técnica (%)</span>
            <input
              class="text-input"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={contingencyPct}
              onInput={(e) => {
                const v = Number(e.currentTarget.value);
                if (Number.isFinite(v) && v >= 0) setContingencyPct(v);
              }}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Tributos / Encargos (%)</span>
            <input
              class="text-input"
              type="number"
              min="0"
              max="100"
              step="0.25"
              value={taxPct}
              onInput={(e) => {
                const v = Number(e.currentTarget.value);
                if (Number.isFinite(v) && v >= 0) setTaxPct(v);
              }}
            />
          </label>
          <div class="control-field">
            <span class="control-label">Subtotal Direto</span>
            <strong>{formatBrlFromCents(liveBudget.directSubtotalCents)}</strong>
          </div>
          <div class="control-field">
            <span class="control-label">Contingência + Tributos</span>
            <strong>
              {formatBrlFromCents(liveBudget.contingencyCents)} + {formatBrlFromCents(liveBudget.taxCents)}
            </strong>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-subtle)' }}>
                <th style={{ padding: '0.4rem' }}>Item / Origem do Preço</th>
                <th style={{ padding: '0.4rem' }}>Unidade</th>
                <th style={{ padding: '0.4rem' }}>Quantidade</th>
                <th style={{ padding: '0.4rem' }}>Unitário (R$)</th>
                <th style={{ padding: '0.4rem' }}>Subtotal</th>
                <th style={{ padding: '0.4rem' }}>Ação</th>
              </tr>
            </thead>
            <tbody>
              {liveBudget.lineItems.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                  <td style={{ padding: '0.4rem' }}>
                    <strong>{item.description}</strong>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {item.category} · Fonte: {item.provenanceSource}
                    </div>
                  </td>
                  <td style={{ padding: '0.4rem' }}>{COST_UNIT_LABELS[item.unit]}</td>
                  <td style={{ padding: '0.4rem', width: '6.5rem' }}>
                    <input
                      class="text-input"
                      type="number"
                      min="0"
                      step="0.5"
                      aria-label={`Quantidade de ${item.description}`}
                      value={item.quantity}
                      onInput={(e) =>
                        handleUpdateCostField(item, { quantity: Number(e.currentTarget.value) })
                      }
                    />
                  </td>
                  <td style={{ padding: '0.4rem', width: '8rem' }}>
                    <input
                      class="text-input"
                      type="number"
                      min="0"
                      step="0.01"
                      aria-label={`Preço unitário de ${item.description}`}
                      value={item.unitPriceBrl}
                      onInput={(e) =>
                        handleUpdateCostField(item, { unitPriceBrl: Number(e.currentTarget.value) })
                      }
                    />
                  </td>
                  <td style={{ padding: '0.4rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {formatBrlFromCents(item.subtotalCents)}
                  </td>
                  <td style={{ padding: '0.4rem' }}>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() => setCostItems((prev) => removeCostLineItem(prev, item.id))}
                    >
                      Remover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <hr class="divider" />
        <form class="form-grid" onSubmit={handleAddCostLine}>
          <label class="control-field">
            <span class="control-label">Categoria</span>
            <input
              class="text-input"
              value={newCostCategory}
              onInput={(e) => setNewCostCategory(e.currentTarget.value)}
            />
          </label>
          <label class="control-field form-grid-full">
            <span class="control-label">Descrição do Novo Item de Custo</span>
            <input
              class="text-input"
              placeholder="Ex.: Barreira reativa permeável com ferro zero-valente"
              value={newCostDesc}
              onInput={(e) => setNewCostDesc(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Unidade</span>
            <select
              class="select-input"
              value={newCostUnit}
              onChange={(e) => setNewCostUnit(e.currentTarget.value as CostUnit)}
            >
              <option value="m3">m³</option>
              <option value="poco">poço</option>
              <option value="amostra">amostra</option>
              <option value="hora">hora</option>
              <option value="m2">m²</option>
              <option value="t">t</option>
              <option value="un">un</option>
              <option value="vb">verba</option>
            </select>
          </label>
          <label class="control-field">
            <span class="control-label">Quantidade</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="0.5"
              value={newCostQty}
              onInput={(e) => setNewCostQty(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Preço Unitário (R$)</span>
            <input
              class="text-input"
              type="number"
              min="0"
              step="0.01"
              value={newCostPrice}
              onInput={(e) => setNewCostPrice(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Origem / Referência (SINAPI ou cotação)</span>
            <input
              class="text-input"
              value={newCostSource}
              onInput={(e) => setNewCostSource(e.currentTarget.value)}
            />
          </label>
          <button type="submit" class="btn btn-primary form-grid-full">
            Adicionar Item ao Orçamento
          </button>
        </form>
      </section>
      </CollapsibleSection>

      {/* Row 4: Promise 4 - Editable SE -> ENTAO Operational Trigger Rules */}
      <section class="panel-card" data-ecbyts-section="se-entao-triggers">
        <div class="panel-header">
          <h2 class="panel-title">4. Regras Operacionais SE → ENTÃO Editáveis</h2>
          <span class="brand-crs-tag">
            Acionadas: {triggerReport.triggeredCount} · Observação: {triggerReport.watchCount} · Regulares:{' '}
            {triggerReport.okCount}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBlock: '0.7rem' }}>
          {triggerReport.results.map((entry) => {
            const badgeColor =
              entry.status === 'TRIGGERED'
                ? '#f43f5e'
                : entry.status === 'WATCH'
                  ? '#f59e0b'
                  : '#10b981';
            const badgeText =
              entry.status === 'TRIGGERED'
                ? 'ACIONADA'
                : entry.status === 'WATCH'
                  ? 'OBSERVAÇÃO'
                  : 'REGULAR';
            return (
              <article
                key={entry.rule.id}
                style={{
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  border: `1px solid ${badgeColor}`,
                  background: 'var(--bg-surface-elevated)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>{entry.rule.name}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span class="brand-crs-tag" style={{ color: badgeColor, borderColor: badgeColor }}>
                      {badgeText}
                    </span>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() =>
                        setTriggerRules((prev) =>
                          upsertTriggerRule(prev, { ...entry.rule, enabled: !entry.rule.enabled }),
                        )
                      }
                    >
                      {entry.rule.enabled ? 'Pausar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      onClick={() => setTriggerRules((prev) => removeTriggerRule(prev, entry.rule.id))}
                    >
                      Excluir
                    </button>
                  </div>
                </div>
                <p style={{ margin: '0.4rem 0 0.25rem', fontSize: '0.86rem' }}>{entry.seEntaoSentencePtBr}</p>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {entry.rationalePtBr} · Canal: {entry.rule.action.escalationChannel}
                </div>
              </article>
            );
          })}
        </div>

        <hr class="divider" />
        <form class="form-grid" onSubmit={handleAddTriggerRule}>
          <label class="control-field">
            <span class="control-label">Nome da Regra</span>
            <input
              class="text-input"
              placeholder="Ex.: Gatilho preventivo de benzeno"
              value={newTrgName}
              onInput={(e) => setNewTrgName(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Parâmetro (SE)</span>
            <input
              class="text-input"
              value={newTrgParam}
              onInput={(e) => setNewTrgParam(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Operador</span>
            <select
              class="select-input"
              value={newTrgOp}
              onChange={(e) => setNewTrgOp(e.currentTarget.value as TriggerComparisonOperator)}
            >
              <option value=">=">&gt;=</option>
              <option value=">">&gt;</option>
              <option value="<=">&lt;=</option>
              <option value="<">&lt;</option>
              <option value="==">==</option>
            </select>
          </label>
          <label class="control-field">
            <span class="control-label">Limiar / Unidade</span>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input
                class="text-input"
                type="number"
                step="0.1"
                value={newTrgThreshold}
                onInput={(e) => setNewTrgThreshold(e.currentTarget.value)}
              />
              <input
                class="text-input"
                value={newTrgUnit}
                onInput={(e) => setNewTrgUnit(e.currentTarget.value)}
              />
            </div>
          </label>
          <label class="control-field form-grid-full">
            <span class="control-label">Ação Obrigatória (ENTÃO)</span>
            <input
              class="text-input"
              placeholder="Ex.: Convocar amostragem confirmatória em 12h e isolar poço"
              value={newTrgAction}
              onInput={(e) => setNewTrgAction(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">Responsável</span>
            <input
              class="text-input"
              value={newTrgRole}
              onInput={(e) => setNewTrgRole(e.currentTarget.value)}
            />
          </label>
          <label class="control-field">
            <span class="control-label">SLA (horas)</span>
            <input
              class="text-input"
              type="number"
              min="1"
              step="1"
              value={newTrgSlaHours}
              onInput={(e) => setNewTrgSlaHours(e.currentTarget.value)}
            />
          </label>
          <button type="submit" class="btn btn-primary form-grid-full">
            Cadastrar Regra SE → ENTÃO
          </button>
        </form>
      </section>

      <OperationalParityPanel
        snapshot={snapshot}
        verdicts={verdicts}
        activeElementId={activeElementId}
        {...(onAddElementAtClick !== undefined ? { onAddElementAtClick } : {})}
        {...(onNavigateTab !== undefined ? { onNavigateTab } : {})}
      />
    </main>
  );
}
