// AGPL-3.0-only — Lazy-loaded Clean-room Floating Context Menu & Structured Calculation Provenance Overlay (AT-126).

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { TwinScoreReport } from '../contracts/types.ts';
import {
  buildContextMenuItems,
  clampFloatingMenuPosition,
  type ContextMenuTargetKind,
  type MetricProvenanceCard,
  type SceneHudVisibilityMap,
} from '../domain/smartContextMenuEngine.ts';

export type StudioMetricKey = 'ecbt-net-brl' | 'eis-score5' | 'exceedances' | 'gut-progress' | 'remediation-shadow';

interface StudioMetricContext {
  readonly metricKey: StudioMetricKey;
  readonly scores: TwinScoreReport;
  readonly licenseHealth: ReturnType<typeof import('../domain/licenseHealth.ts').evaluateLicenseHealth>;
  readonly netLabel: string;
  readonly liabilitiesLabel: string | null;
  readonly shadowCells: number;
  readonly usePtBrPlainLabels: boolean;
}

/** Build the clicked card from the data captured by the studio at the time of the click. */
function describeStudioMetric(context: StudioMetricContext): MetricProvenanceCard {
  const { metricKey, scores, licenseHealth, netLabel, liabilitiesLabel, shadowCells, usePtBrPlainLabels } = context;
  switch (metricKey) {
    case 'ecbt-net-brl':
      return {
        metricKey,
        titlePtBr: usePtBrPlainLabels ? 'Saldo Ambiental (ECBT)' : 'Saldo Ambiental Líquido (BRL)',
        currentValueLabel: netLabel,
        plainExplanationPtBr:
          'Estima o saldo financeiro do projeto descontando remediação prevista, risco de multas e incerteza por falta de medições.',
        formulaPtBr: liabilitiesLabel !== null ? `Ativos estimados menos passivos de ${liabilitiesLabel}.` : netLabel,
        normativeSourcePtBr: 'Dupla Materialidade + ADR-FINE-IMPACT-SCORE-001 + Preset ativo.',
      };
    case 'eis-score5':
      return {
        metricKey,
        titlePtBr: 'Integridade técnica (6 eixos, escala de 0 a 5)',
        currentValueLabel: `${scores.eisScore5.toFixed(2).replace('.', ',')} / 5`,
        plainExplanationPtBr:
          'Mede o grau de confiabilidade e rastreabilidade dos dados. Se transparência ou auditabilidade caírem para <= 2, um veto trava o índice.',
        formulaPtBr: `Média geométrica não-compensatória (T=${scores.eisAxes.transparencyT}, A=${scores.eisAxes.auditabilityA}) · Veto: ${scores.eisAxes.vetoTriggered ? 'ATIVO' : 'Não acionado'}.`,
        normativeSourcePtBr: 'Protocolo de Integridade Técnica + ABNT NBR ISO 14021 (1ª parte).',
      };
    case 'exceedances':
      return {
        metricKey,
        titlePtBr: usePtBrPlainLabels ? 'Alertas Críticos (acima do limite)' : 'Excedências VI (Valor de Intervenção)',
        currentValueLabel: `${scores.exceedanceCount} crítico(s) · ${scores.alertCount} alerta(s)`,
        plainExplanationPtBr:
          'Conta quantas medições ultrapassaram o limite crítico de intervenção (VI) definido pela norma ou pelo Preset ativo.',
        formulaPtBr: `Total de amostras com C >= VI: ${scores.exceedanceCount} (alertas >= VP: ${scores.alertCount}; conformes: ${scores.compliantCount}).`,
        normativeSourcePtBr: 'CONAMA 420/2009 + CETESB DD 125/2021 + Preset ativo.',
      };
    case 'gut-progress':
      return {
        metricKey,
        titlePtBr: usePtBrPlainLabels ? 'Licenças em Dia (obrigações cumpridas)' : 'Avanço Ponderado GUT das Condicionantes',
        currentValueLabel: `${licenseHealth.gutWeightedCompletionPct.toFixed(0)}%`,
        plainExplanationPtBr:
          'Percentual de cumprimento das obrigações da licença ambiental dando peso maior para itens mais graves e urgentes.',
        formulaPtBr: `Σ(G×U×T × %Concluído) / Σ(G×U×T) em ${licenseHealth.totalConditions} condicionantes (${licenseHealth.expiredCount} vencidas).`,
        normativeSourcePtBr: 'Licenciamento LP/LI/LO + Matriz GUT (Gravidade × Urgência × Tendência).',
      };
    case 'remediation-shadow':
      return {
        metricKey,
        titlePtBr: 'Áreas sem Medição & Custo Estimado de Limpeza',
        currentValueLabel: `${scores.estimatedRemediationBrl.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })} · ${shadowCells}/25 sem medição`,
        plainExplanationPtBr:
          'Áreas sem medição (Sombra Lógica) são regiões do terreno longe de qualquer amostra real. O sistema se recusa a fingir conformidade onde ninguém mediu.',
        formulaPtBr: `${shadowCells} de 25 células da grade espacial estão a mais de 28 m da amostra mais próxima (${Math.round((shadowCells / 25) * 100)}% sem cobertura).`,
        normativeSourcePtBr: 'Invariante L1 INV-KRIG-006 (LEAN-AUDITOR-001) + ISO 14021.',
      };
  }
}

export interface ActiveContextMenuState {
  readonly x: number;
  readonly y: number;
  readonly targetKind: ContextMenuTargetKind;
  readonly targetId?: string;
  readonly targetLabel?: string;
  readonly canCloseTab?: boolean;
  readonly provenance?: MetricProvenanceCard;
  readonly studioMetric?: StudioMetricContext;
}

export interface SmartContextMenuOverlayProps {
  readonly menu: ActiveContextMenuState | null;
  readonly provenanceCard: MetricProvenanceCard | null;
  readonly hudVisibility: SceneHudVisibilityMap;
  readonly onAction: (actionId: string, menu: ActiveContextMenuState) => void;
  readonly onCloseMenu: () => void;
  readonly onCloseProvenance: () => void;
}

function sanitizeCsvCellSafe(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  const firstCode = str.length > 0 ? str.charCodeAt(0) : -1;
  let needsPrefix = firstCode === 0x09 || firstCode === 0x0d;
  if (!needsPrefix) {
    let idx = 0;
    while (idx < str.length && (str.charCodeAt(idx) <= 0x20 || /\s/.test(str.charAt(idx)))) {
      idx += 1;
    }
    if (idx < str.length) {
      const code = str.charCodeAt(idx);
      needsPrefix = code === 0x3d || code === 0x2b || code === 0x2d || code === 0x40;
    }
  }
  const safe = needsPrefix ? `'${str}` : str;
  if (/[,;"\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function downloadProvenanceCsv(card: MetricProvenanceCard): void {
  const rows = [
    ['Campo', 'Valor Auditável'],
    ['Indicador', card.titlePtBr],
    ['Chave Técnica', card.metricKey],
    ['Valor Medido', card.currentValueLabel],
    ['Explicação em Português Claro', card.plainExplanationPtBr],
    ['Fórmula / Regra Aplicada', card.formulaPtBr],
    ['Base Normativa / Fonte', card.normativeSourcePtBr],
    ['Exportado Em (ISO)', new Date().toISOString()],
  ];
  const csv = `\uFEFF${rows.map((r) => r.map(sanitizeCsvCellSafe).join(';')).join('\n')}\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ecbyts-proveniencia-${card.metricKey}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function SmartContextMenuOverlay({
  menu: requestedMenu,
  provenanceCard,
  hudVisibility,
  onAction,
  onCloseMenu,
  onCloseProvenance,
}: SmartContextMenuOverlayProps) {
  const menu = useMemo(() => {
    if (!requestedMenu?.studioMetric) return requestedMenu;
    const provenance = describeStudioMetric(requestedMenu.studioMetric);
    return { ...requestedMenu, targetLabel: provenance.titlePtBr, provenance };
  }, [requestedMenu]);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [measuredPos, setMeasuredPos] = useState<{ left: number; top: number }>({ left: 16, top: 16 });

  const items = menu
    ? buildContextMenuItems({
        targetKind: menu.targetKind,
        ...(menu.targetId !== undefined ? { targetId: menu.targetId } : {}),
        ...(menu.targetLabel !== undefined ? { targetLabel: menu.targetLabel } : {}),
        hudVisibility,
        ...(menu.canCloseTab !== undefined ? { canCloseTab: menu.canCloseTab } : {}),
      })
    : [];

  useLayoutEffect(() => {
    if (!menu) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const rect = menuRef.current?.getBoundingClientRect();
    const w = rect && rect.width > 0 ? rect.width : 272;
    const h = rect && rect.height > 0 ? rect.height : items.length * 34 + 44;
    // Flip left/up when cursor is near right/bottom edge
    const desiredX = menu.x + w + 12 > vw ? Math.max(10, menu.x - w) : menu.x;
    const desiredY = menu.y + h + 12 > vh ? Math.max(10, menu.y - h) : menu.y;
    setMeasuredPos(clampFloatingMenuPosition(desiredX, desiredY, w, h, vw, vh));
  }, [menu, items.length]);

  useEffect(() => {
    if (!menu) return undefined;
    const prevFocus = document.activeElement as HTMLElement | null;
    const firstBtn = menuRef.current?.querySelector<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)');
    firstBtn?.focus();

    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onCloseMenu();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return;
      const buttons = Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? [],
      );
      if (buttons.length === 0) return;
      ev.preventDefault();
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (ev.key === 'Home') buttons[0]?.focus();
      else if (ev.key === 'End') buttons[buttons.length - 1]?.focus();
      else if (ev.key === 'ArrowDown') buttons[(idx + 1 + buttons.length) % buttons.length]?.focus();
      else if (ev.key === 'ArrowUp') buttons[(idx - 1 + buttons.length) % buttons.length]?.focus();
    };
    const onDismiss = (): void => onCloseMenu();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);
    window.addEventListener('blur', onDismiss);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('blur', onDismiss);
      prevFocus?.focus?.();
    };
  }, [menu, onCloseMenu]);

  useEffect(() => {
    if (!provenanceCard || menu) return undefined;
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onCloseProvenance();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [provenanceCard, menu, onCloseProvenance]);

  if (!menu && !provenanceCard) {
    return null;
  }

  return (
    <>
      {menu && (
        <div
          class="ctx-menu-backdrop"
          onClick={onCloseMenu}
          onContextMenu={(ev) => {
            ev.preventDefault();
            onCloseMenu();
          }}
        >
          <div
            ref={menuRef}
            class="ctx-menu-surface"
            role="menu"
            aria-label="Menu contextual do ecbyts MULTD"
            data-ecbyts-context-menu={menu.targetKind}
            style={{ left: `${measuredPos.left}px`, top: `${measuredPos.top}px` }}
            onClick={(ev) => ev.stopPropagation()}
          >
            {menu.targetLabel && (
              <div class="ctx-menu-header">{menu.targetLabel}</div>
            )}
            {items.map((item) => (
              <div key={item.actionId}>
                {item.dividerBefore && <hr class="ctx-menu-divider" />}
                <button
                  type="button"
                  role="menuitem"
                  class={`ctx-menu-item${item.danger ? ' ctx-menu-item-danger' : ''}`}
                  disabled={item.disabled === true}
                  data-ecbyts-ctx-action={item.actionId}
                  onClick={() => {
                    onAction(item.actionId, menu);
                    onCloseMenu();
                  }}
                >
                  <span class="ctx-menu-item-label">
                    {item.checked !== undefined ? (item.checked ? '☑ ' : '☐ ') : ''}
                    {item.labelPtBr}
                  </span>
                  {item.shortcutHint && (
                    <kbd class="ctx-menu-kbd">{item.shortcutHint}</kbd>
                  )}
                </button>
              </div>
            ))}
            <div class="ctx-menu-hint">Dica: Ctrl + botão direito abre o menu nativo do navegador.</div>
          </div>
        </div>
      )}

      {provenanceCard && (
        <div
          class="help-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Proveniência: ${provenanceCard.titlePtBr}`}
          data-ecbyts-modal="metric-provenance"
          onClick={onCloseProvenance}
        >
          <div class="help-modal-card" style={{ maxWidth: '580px' }} onClick={(ev) => ev.stopPropagation()}>
            <div class="panel-header">
              <div>
                <span class="module-code">PROVENIÊNCIA AUDITÁVEL DO CÁLCULO</span>
                <h2 class="panel-title">{provenanceCard.titlePtBr}</h2>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="export-provenance-csv"
                  onClick={() => downloadProvenanceCsv(provenanceCard)}
                >
                  Exportar CSV
                </button>
                <button type="button" class="btn btn-sm" onClick={onCloseProvenance}>
                  Fechar (Esc)
                </button>
              </div>
            </div>
            <div class="module-card" style={{ gap: '0.35rem' }}>
              <span class="module-code">1 · SAÍDA MEDIDA AGORA</span>
              <strong class="kpi-value">{provenanceCard.currentValueLabel}</strong>
            </div>
            <div class="module-card" style={{ gap: '0.35rem' }}>
              <span class="module-code">2 · EM PORTUGUÊS SIMPLES</span>
              <p class="module-desc">{provenanceCard.plainExplanationPtBr}</p>
            </div>
            <div class="module-card" style={{ gap: '0.35rem' }}>
              <span class="module-code">3 · PROCESSAMENTO (FÓRMULA &amp; DADOS)</span>
              <p class="module-desc">{provenanceCard.formulaPtBr}</p>
              <p class="module-desc" style={{ color: 'var(--accent-primary)' }}>
                <strong>Base normativa / fonte:</strong> {provenanceCard.normativeSourcePtBr}
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
