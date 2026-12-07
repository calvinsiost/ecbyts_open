// AGPL-3.0-only - Lazy-loaded Compliance (CONAMA/CETESB & GUT) and GHG/LCA Workspace Panels.

import { useMemo, useState } from 'preact/hooks';
import type {
  GhgActivityInput,
  GhgInventoryBreakdown,
  LcaScreeningSummary,
  LicenseHealthSummary,
  ObservationVerdict,
  SupportedLocale,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import {
  computeGhgInventory,
  computeLcaScreening,
  type ExtendedGhgActivityInput,
  type ExtendedGhgInventoryBreakdown,
  type GhgScope2AccountingMethod,
} from '../domain/environmentalCalc.ts';
import { ISO_14064_AR6_BRAZIL_SSOT_LIBRARY } from '../domain/ghgInventoryIso14064.ts';
import { NORMATIVE_CRITERIA } from '../domain/normativeCatalog.ts';
import { t } from '../i18n/bootCore.ts';

function formatMatrixScenarioPtBr(matrix: string | undefined): string {
  if (matrix === 'groundwater') return 'Água Subterrânea';
  if (matrix === 'soil_industrial') return 'Solo Industrial';
  if (matrix === 'soil_residential') return 'Solo Residencial';
  if (matrix === 'soil_agricultural') return 'Solo Agrícola';
  if (matrix === 'surface_water' || matrix === 'surface_water_effluent') return 'Água Superficial / Efluente';
  if (matrix === 'air_ambient' || matrix === 'ambient_air_emission' || matrix === 'stack_emission') {
    return 'Ar Ambiente / Emissão';
  }
  return matrix && matrix.trim().length > 0 ? matrix : 'Não informado';
}

export interface ComplianceGhgTabsPanelProps {
  readonly mode: 'compliance' | 'ghgLca';
  readonly locale: SupportedLocale;
  readonly snapshot: TwinProjectSnapshot;
  readonly verdicts: readonly ObservationVerdict[];
  readonly licenseHealth: LicenseHealthSummary;
  readonly ghgSummary?: GhgInventoryBreakdown & Partial<ExtendedGhgInventoryBreakdown>;
  readonly lcaSummary?: LcaScreeningSummary;
  readonly onAddGhgEntry: (entry: GhgActivityInput) => void;
}

export function ComplianceGhgTabsPanel({
  mode,
  locale,
  snapshot,
  verdicts,
  licenseHealth,
  ghgSummary: ghgSummaryProp,
  lcaSummary: lcaSummaryProp,
  onAddGhgEntry,
}: ComplianceGhgTabsPanelProps) {
  const ghgSummary = useMemo(
    () => ghgSummaryProp ?? computeGhgInventory(snapshot.ghgInputs),
    [ghgSummaryProp, snapshot.ghgInputs],
  );
  const lcaSummary = useMemo(
    () => lcaSummaryProp ?? computeLcaScreening(snapshot.lcaInputs),
    [lcaSummaryProp, snapshot.lcaInputs],
  );
  const [ghgCategory, setGhgCategory] = useState('Transporte técnico em campo');
  const [ghgScope, setGhgScope] = useState<1 | 2 | 3>(3);
  const [ghgQty, setGhgQty] = useState('850');
  const [ghgFactor, setGhgFactor] = useState('2.31');
  const [ghgUnit, setGhgUnit] = useState('L');
  const [ghgBiogenicFactor, setGhgBiogenicFactor] = useState<number>(0);
  const [ghgScope2Method, setGhgScope2Method] =
    useState<GhgScope2AccountingMethod>('location_based');

  function handleSubmitGhg(ev: Event): void {
    ev.preventDefault();
    const qty = Number(ghgQty);
    const factor = Number(ghgFactor);
    const resolvedUnit = ghgUnit.trim() || 'kg';
    if (!ghgCategory.trim() || !Number.isFinite(qty) || !Number.isFinite(factor)) return;
    const entry: ExtendedGhgActivityInput = {
      id: `ghg-${Date.now()}`,
      scope: ghgScope,
      category: ghgCategory.trim(),
      quantity: qty,
      unit: resolvedUnit,
      emissionFactorKgCo2ePerUnit: factor,
      ...(ghgScope === 2 ? { scope2Method: ghgScope2Method } : {}),
      ...(ghgBiogenicFactor > 0 ? { biogenicKgCo2PerUnit: ghgBiogenicFactor } : {}),
    };
    onAddGhgEntry(entry);
  }

  if (mode === 'ghgLca') {
    const biogenicMemoTonnesCo2 =
      typeof ghgSummary.biogenicMemoTonnesCo2 === 'number' &&
      Number.isFinite(ghgSummary.biogenicMemoTonnesCo2)
        ? ghgSummary.biogenicMemoTonnesCo2
        : 0;
    return (
      <main class="split-grid-2">
        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">{t(locale, 'ghg.title')}</h2>
          </div>
          <dl class="kv-list">
            <div class="kv-item"><dt class="kv-term">{t(locale, 'ghg.scope1')}</dt><dd class="kv-detail">{ghgSummary.scope1TonnesCo2e.toLocaleString('pt-BR')} tCO2e</dd></div>
            <div class="kv-item">
              <dt class="kv-term">{t(locale, 'ghg.scope2')}</dt>
              <dd class="kv-detail">
                {ghgSummary.scope2TonnesCo2e.toLocaleString('pt-BR')} tCO2e
                {ghgSummary.dualReportingDetected
                  ? ` (Location-Based: ${(ghgSummary.scope2LocationTonnesCo2e ?? 0).toLocaleString('pt-BR')} · Market-Based: ${(ghgSummary.scope2MarketTonnesCo2e ?? 0).toLocaleString('pt-BR')})`
                  : ''}
              </dd>
            </div>
            <div class="kv-item"><dt class="kv-term">{t(locale, 'ghg.scope3')}</dt><dd class="kv-detail">{ghgSummary.scope3TonnesCo2e.toLocaleString('pt-BR')} tCO2e</dd></div>
            <div class="kv-item"><dt class="kv-term">{t(locale, 'ghg.total')}</dt><dd class="kv-detail">{ghgSummary.totalTonnesCo2e.toLocaleString('pt-BR')} tCO2e</dd></div>
            {biogenicMemoTonnesCo2 > 0 && (
              <div class="kv-item">
                <dt class="kv-term">Biogênico (memo ISO 14064-1)</dt>
                <dd class="kv-detail">
                  {biogenicMemoTonnesCo2.toLocaleString('pt-BR')} tCO2 (fora do total fóssil)
                </dd>
              </div>
            )}
          </dl>
          <hr class="divider" />
          <form class="form-grid" onSubmit={handleSubmitGhg}>
            <label class="control-field form-grid-full">
              <span class="control-label">Biblioteca Gratuita ISO 14064-1:2022 + IPCC AR6 (preencher fator oficial)</span>
              <select
                class="select-input"
                onChange={(e) => {
                  const sel = ISO_14064_AR6_BRAZIL_SSOT_LIBRARY.find((f) => f.id === e.currentTarget.value);
                  if (sel) {
                    setGhgCategory(sel.labelPtBr);
                    setGhgScope(sel.scope);
                    setGhgFactor(String(sel.fossilKgCo2ePerUnit));
                    setGhgUnit(sel.unitLabel);
                    setGhgBiogenicFactor(sel.biogenicKgCo2PerUnit);
                    if (sel.scope === 2) {
                      setGhgScope2Method('location_based');
                    }
                  } else {
                    setGhgBiogenicFactor(0);
                  }
                }}
              >
                <option value="">Selecionar fator ABNT NBR ISO 14064-1 / IPCC AR6 / SIN MCTI…</option>
                {ISO_14064_AR6_BRAZIL_SSOT_LIBRARY.map((f) => (
                  <option key={f.id} value={f.id}>
                    Escopo {f.scope} · {f.labelPtBr} ({f.fossilKgCo2ePerUnit} kg CO₂e/{f.unitLabel})
                  </option>
                ))}
              </select>
            </label>
            <label class="control-field form-grid-full">
              <span class="control-label">Fonte emissora</span>
              <input class="text-input" value={ghgCategory} onInput={(e) => setGhgCategory(e.currentTarget.value)} />
            </label>
            <label class="control-field">
              <span class="control-label">Escopo</span>
              <select class="select-input" value={ghgScope} onChange={(e) => setGhgScope(Number(e.currentTarget.value) as 1 | 2 | 3)}>
                <option value={1}>Escopo 1</option>
                <option value={2}>Escopo 2</option>
                <option value={3}>Escopo 3</option>
              </select>
            </label>
            <label class="control-field">
              <span class="control-label">Unidade</span>
              <input
                class="text-input"
                value={ghgUnit}
                onInput={(e) => setGhgUnit(e.currentTarget.value)}
                placeholder="ex.: litros, kWh, m³, kg"
              />
            </label>
            {ghgScope === 2 && (
              <label class="control-field form-grid-full">
                <span class="control-label">Método Escopo 2 (ABNT NBR ISO 14064-1:2022)</span>
                <select
                  class="select-input"
                  data-ecbyts-control="ghg-scope2-method"
                  value={ghgScope2Method}
                  onChange={(e) => {
                    const nextMethod = e.currentTarget.value as GhgScope2AccountingMethod;
                    setGhgScope2Method(nextMethod);
                    if (nextMethod === 'market_based' && ghgFactor === '0.04608') {
                      setGhgFactor('0');
                    } else if (nextMethod === 'location_based' && ghgFactor === '0') {
                      setGhgFactor('0.04608');
                    }
                  }}
                >
                  <option value="location_based">Location-Based — SIN MCTI</option>
                  <option value="market_based">Market-Based — I-REC/PPA</option>
                </select>
              </label>
            )}
            <label class="control-field form-grid-full">
              <span class="control-label">
                Quantidade ({ghgUnit || 'unid.'}) × Fator fóssil (kg CO₂e/{ghgUnit || 'unid.'})
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  class="text-input"
                  type="number"
                  step="any"
                  value={ghgQty}
                  onInput={(e) => setGhgQty(e.currentTarget.value)}
                />
                <input
                  class="text-input"
                  type="number"
                  step="any"
                  value={ghgFactor}
                  onInput={(e) => {
                    setGhgFactor(e.currentTarget.value);
                    setGhgBiogenicFactor(0);
                  }}
                />
              </div>
              {ghgBiogenicFactor > 0 && (
                <span class="kpi-meta" style={{ marginTop: '0.25rem' }}>
                  CO₂ biogênico (memo ISO 14064-1): {ghgBiogenicFactor.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} kg CO₂/{ghgUnit} (reportado separadamente)
                </span>
              )}
            </label>
            <button type="submit" class="btn btn-primary form-grid-full">Adicionar ao Inventário</button>
          </form>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}>
            <a class="btn btn-sm" href="/ferramentas/inventario-gee-iso-14064" target="_blank" rel="noopener">
              Abrir Calculadora GEE ISO 14064-1
            </a>
            <a class="btn btn-sm" href="/ferramentas/verificador-lean4?preset=iso_14064_1_ar6" target="_blank" rel="noopener">
              Verificar Prova ISO 14064-1 no Kernel Lean 4
            </a>
          </div>
        </section>

        <section class="panel-card">
          <div class="panel-header">
            <h2 class="panel-title">{t(locale, 'lca.title')}</h2>
          </div>
          <dl class="kv-list">
            <div class="kv-item"><dt class="kv-term">Aquecimento Global (GWP)</dt><dd class="kv-detail">{lcaSummary.climateChangeKgCo2e.toLocaleString('pt-BR')} kgCO2e</dd></div>
            <div class="kv-item"><dt class="kv-term">Pegada Hídrica</dt><dd class="kv-detail">{lcaSummary.waterFootprintLiters.toLocaleString('pt-BR')} L</dd></div>
            <div class="kv-item"><dt class="kv-term">Energia Primária</dt><dd class="kv-detail">{lcaSummary.primaryEnergyMj.toLocaleString('pt-BR')} MJ</dd></div>
            <div class="kv-item"><dt class="kv-term">{t(locale, 'lca.hotspot')}</dt><dd class="kv-detail">{lcaSummary.hotspotStage}</dd></div>
          </dl>
        </section>
      </main>
    );
  }

  const obsById = useMemo(
    () => new Map(snapshot.observations.map((o) => [o.id, o])),
    [snapshot.observations],
  );
  const criterionByKey = useMemo(
    () => new Map(NORMATIVE_CRITERIA.map((c) => [`${c.substanceKey}::${c.matrix}`, c])),
    [],
  );

  return (
    <main class="view-container" data-ecbyts-panel="gac-workflow">
      <div class={licenseHealth.licenseThreatened ? 'alert-banner alert-banner-danger' : 'alert-banner alert-banner-ok'} data-ecbyts-panel="eis-veto-guard">
        <span>
          {licenseHealth.licenseThreatened
            ? t(locale, 'compliance.licenseThreatAlert')
            : t(locale, 'compliance.licenseOk')}
        </span>
        <span>GUT: {licenseHealth.gutWeightedCompletionPct.toFixed(1).replace('.', ',')}%</span>
      </div>

      <section class="panel-card" data-ecbyts-table="normative-criteria">
        <div class="panel-header">
          <h2 class="panel-title">{t(locale, 'compliance.title')}</h2>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Elemento</th>
                <th>Substância</th>
                <th>Cenário / Matriz</th>
                <th>Valor Medido</th>
                <th>VP / VI (Norma)</th>
                <th>Razão C / VI</th>
                <th>Status</th>
                <th>Fonte Normativa</th>
              </tr>
            </thead>
            <tbody>
              {verdicts.map((v) => {
                const elLabel = snapshot.elements.find((e) => e.id === v.elementId)?.label ?? v.elementId;
                const obs = obsById.get(v.observationId);
                const resolvedMatrix =
                  'matrix' in v && typeof v.matrix === 'string' ? v.matrix : obs?.matrix;
                const crit = resolvedMatrix
                  ? criterionByKey.get(`${v.substanceKey}::${resolvedMatrix}`)
                  : undefined;
                const isBelowLq =
                  'belowDetectionLimit' in v && typeof v.belowDetectionLimit === 'boolean'
                    ? v.belowDetectionLimit
                    : obs?.belowDetectionLimit === true;
                const vpVal =
                  'vp' in v && (typeof v.vp === 'number' || v.vp === null) ? v.vp : (crit?.vp ?? null);
                const viVal =
                  'vi' in v && (typeof v.vi === 'number' || v.vi === null) ? v.vi : (crit?.vi ?? null);
                const displayUnit = v.unit === 'ug/L' ? 'µg/L' : v.unit;
                const critUnit = (crit?.unit ?? v.unit) === 'ug/L' ? 'µg/L' : (crit?.unit ?? v.unit);
                const vpFormatted =
                  vpVal !== null
                    ? vpVal.toLocaleString('pt-BR', { maximumFractionDigits: 4 })
                    : 'N/A';
                const viFormatted =
                  viVal !== null
                    ? `${viVal.toLocaleString('pt-BR', { maximumFractionDigits: 4 })} ${critUnit}`
                    : 'N/A';
                const statusLabel =
                  v.status === 'compliant'
                    ? resolvedMatrix === 'groundwater'
                      ? 'Conforme (≤ VI)'
                      : 'Conforme (< VP)'
                    : t(locale, `status.${v.status}`);
                return (
                  <tr key={v.observationId}>
                    <td title={v.elementId}>{elLabel}</td>
                    <td>{v.substanceName}</td>
                    <td>{formatMatrixScenarioPtBr(resolvedMatrix)}</td>
                    <td class="mono-cell">
                      {isBelowLq ? <strong>&lt;LQ </strong> : ''}
                      {v.concentration.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} {displayUnit}
                    </td>
                    <td class="mono-cell">
                      VP: {vpFormatted} · VI: {viFormatted}
                    </td>
                    <td class="mono-cell">{v.ratioToVi.toFixed(2).replace('.', ',')}×</td>
                    <td>
                      <span class="status-badge" data-status={v.status}>
                        {statusLabel}
                      </span>
                      {isBelowLq && (
                        <span
                          class="mono-cell"
                          style={{ marginLeft: '0.35rem', fontSize: '0.75rem' }}
                          title="Resultado abaixo do Limite de Quantificação (<LQ)"
                        >
                          &lt;LQ
                        </span>
                      )}
                    </td>
                    <td>{v.normativeSource}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel-card">
        <div class="panel-header">
          <h2 class="panel-title">{t(locale, 'compliance.conditionsTitle')}</h2>
        </div>
        <div class="progress-track">
          <div
            class={licenseHealth.licenseThreatened ? 'progress-fill progress-fill-danger' : 'progress-fill'}
            style={{ width: `${Math.min(100, licenseHealth.gutWeightedCompletionPct)}%` }}
          />
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Fase</th>
                <th>Descrição</th>
                <th>Vencimento</th>
                <th>G×U×T</th>
                <th>Execução</th>
              </tr>
            </thead>
            <tbody>
              {snapshot.conditions.map((c) => (
                <tr key={c.id}>
                  <td class="mono-cell">{c.code}</td>
                  <td>{c.phase}</td>
                  <td>{c.description}</td>
                  <td class="mono-cell">{c.dueAtIso.slice(0, 10)}</td>
                  <td class="mono-cell">{c.gravity * c.urgency * c.tendency}</td>
                  <td class="mono-cell">{Math.round(c.completedRatio * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
