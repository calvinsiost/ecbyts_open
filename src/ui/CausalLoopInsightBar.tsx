// AGPL-3.0-only — Clean-room Live Causal Confidence Loop Insight Panel (AT-102).

import type {
  CausalConfidenceLoopReport,
  RecommendedWellAction,
} from '../domain/causalConfidenceLoop.ts';

export interface CausalLoopInsightBarProps {
  readonly report: CausalConfidenceLoopReport;
  readonly onApplyWells: (wells: readonly RecommendedWellAction[]) => void;
  readonly onClose?: () => void;
  readonly isApplying?: boolean;
}

function formatBrlPtBr(value: number): string {
  const rounded = Math.round(Math.max(0, Number.isFinite(value) ? value : 0));
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${grouped}`;
}

function formatDecimalPtBr(value: number, decimals: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(decimals).replace('.', ',');
}

export function CausalLoopInsightBar({
  report,
  onApplyWells,
  onClose,
  isApplying = false,
}: CausalLoopInsightBarProps) {
  const hasRecommendations = report.recommendedWells.length > 0;
  const coveredBefore = Math.max(0, report.totalGridCells - report.currentShadowCells);
  const coveredAfter = Math.max(0, report.totalGridCells - report.projectedShadowCellsAfterAction);
  const coveragePctAfter = Math.round(
    (coveredAfter / Math.max(1, report.totalGridCells)) * 100,
  );
  const closedCells = Math.max(
    0,
    report.currentShadowCells - report.projectedShadowCellsAfterAction,
  );

  const overallTone =
    report.currentShadowCells === 0 || report.sealReadyAfter
      ? 'compliant'
      : 'alert_vp';

  return (
    <section
      class="panel-card"
      data-ecbyts-panel="causal-confidence-loop"
      role="region"
      aria-label="Laço de Confiança Causal — Da Sombra Lógica ao Selo ISO 14021"
    >
      <div class="panel-header">
        <div>
          <h2 class="panel-title">
            Como melhorar o EIS e reduzir a incerteza financeira (R$)
          </h2>
          <p class="panel-subtitle">{report.headlinePtBr}</p>
        </div>

        <div class="tour-banner-actions">
          <span class="status-badge" data-status={overallTone}>
            {report.currentShadowCells === 0
              ? 'Malha 100% coberta'
              : report.sealReadyAfter
                ? 'Libera Autodeclaração ISO 14021'
                : `${report.currentShadowCells}/${report.totalGridCells} células em sombra`}
          </span>

          {onClose && (
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="close-causal-loop"
              onClick={onClose}
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      <div class="split-grid-2">
        <article class="module-card" data-causal-step="1">
          <span class="module-code">1. Zonas sem amostra (Sombra) →</span>
          <h3 class="module-title">
            {report.currentShadowCells}/{report.totalGridCells} células sem dado →{' '}
            {report.projectedShadowCellsAfterAction}/{report.totalGridCells}
          </h3>
          <p class="module-desc">
            Sombra Lógica são partes do terreno a mais de 28 m de qualquer ponto medido.
            Cobertura sobe de {coveredBefore}/{report.totalGridCells} para{' '}
            {coveredAfter}/{report.totalGridCells} ({coveragePctAfter}%).
          </p>
          <div class="progress-track" aria-label={`Cobertura projetada de ${coveragePctAfter}%`}>
            <div
              class="progress-fill"
              style={{ width: `${coveragePctAfter}%` }}
            />
          </div>
        </article>

        <article class="module-card" data-causal-step="2">
          <span class="module-code">2. Poços ótimos sugeridos →</span>
          <h3 class="module-title">
            {report.recommendedWells.length === 0
              ? 'Nenhum novo poço necessário'
              : `${report.recommendedWells.length} ${report.recommendedWells.length === 1 ? 'poço ótimo' : 'poços ótimos'} · ${formatBrlPtBr(report.estimatedDrillingCostBrl)}`}
          </h3>
          <p class="module-desc">
            {report.recommendedWells.length === 0
              ? 'Os pontos já amostrados cobrem toda a grade espacial do projeto.'
              : `Escolha determinística que fecha ${closedCells} ${closedCells === 1 ? 'célula' : 'células'} de sombra com menor custo de perfuração (R$ 9.000 por poço).`}
          </p>
        </article>

        <article class="module-card" data-causal-step="3">
          <span class="module-code">3. Ganho no EIS &amp; redução de incerteza (R$) →</span>
          <h3 class="module-title">
            EIS {formatDecimalPtBr(report.eisBefore, 2)} →{' '}
            {formatDecimalPtBr(report.eisAfter, 2)} (+
            {formatDecimalPtBr(report.eisGain, 2)})
          </h3>
          <p class="module-desc">
            Faixa de incerteza do valor ECBT cai de ±
            {formatBrlPtBr(report.uncertaintyBandBrlBefore)} para ±
            {formatBrlPtBr(report.uncertaintyBandBrlAfter)} (redução de{' '}
            {formatBrlPtBr(report.uncertaintyReductionBrl)}
            {hasRecommendations
              ? ` · retorno de informação ${formatDecimalPtBr(report.netInformationRoiRatio, 2)}×`
              : ''}
            ).
          </p>
        </article>

        <article class="module-card" data-causal-step="4">
          <span class="module-code">4. Prontidão para Selo ISO 14021</span>
          <h3 class="module-title">
            {report.sealReadyAfter
              ? 'Elegível para Autodeclaração Ambiental'
              : 'Pendente de cobertura ou governança'}
          </h3>
          <p class="module-desc">
            Autodeclaração Ambiental ISO 14021 exige ausência de veto no EIS e no máximo
            12% de sombra lógica. Situação:{' '}
            {report.sealReadyBefore ? 'Pronto' : 'Bloqueado'} →{' '}
            {report.sealReadyAfter ? 'Elegível após ação' : 'Ainda bloqueado'}.
          </p>
        </article>
      </div>

      <hr class="divider" />

      {hasRecommendations ? (
        <div class="view-container">
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Poço sugerido</th>
                  <th>Coordenadas (x, y)</th>
                  <th>Profundidade</th>
                  <th>Sombra fechada</th>
                  <th>Custo estimado</th>
                  <th>Motivo em linguagem simples</th>
                </tr>
              </thead>
              <tbody>
                {report.recommendedWells.map((well) => (
                  <tr key={well.wellCode}>
                    <td class="mono-cell">{well.wellCode}</td>
                    <td class="mono-cell">
                      ({well.x} m, {well.y} m)
                    </td>
                    <td class="mono-cell">{formatDecimalPtBr(well.depthM, 1)} m</td>
                    <td class="mono-cell">+{well.coveredShadowCells} células</td>
                    <td class="mono-cell">{formatBrlPtBr(well.estimatedCostBrl)}</td>
                    <td>{well.rationalePtBr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div class="tour-banner-actions">
            <button
              type="button"
              class="btn btn-primary"
              data-ecbyts-action="apply-causal-wells"
              disabled={isApplying}
              onClick={() => onApplyWells(report.recommendedWells)}
            >
              {isApplying
                ? 'Aplicando poços no 3D…'
                : 'Simular perfuração recomendada no 3D'}
            </button>
          </div>
        </div>
      ) : (
        <div class="alert-banner alert-banner-ok" role="status" aria-live="polite">
          <span>{report.headlinePtBr}</span>
        </div>
      )}
    </section>
  );
}
