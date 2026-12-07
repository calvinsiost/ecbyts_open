// AGPL-3.0-only — Clean-room Live Showcase Gallery & 2D Systemic Flow Lens Panel for ecbyts-zero (AT-109).

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import {
  SHOWCASE_CASES_CATALOG,
  SYSTEMIC_STREAM_LEGEND,
  SYSTEMIC_STREAM_STYLES,
  buildSystemicFlowGraphFromSnapshot,
  type ShowcaseCaseEntry,
  type ShowcaseCaseId,
  type SystemicFlowEdge,
  type SystemicFlowNode,
  type SystemicNodeIndex,
} from '../domain/showcaseCasesAndSystemicLens.ts';
import type { VisualBeautyScoreReport } from '../domain/visualBeautyScore.ts';

export interface SystemicLens2DPanelProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly activeCaseId?: ShowcaseCaseId | null;
  readonly onSelectShowcaseCase: (caseEntry: ShowcaseCaseEntry) => void;
  readonly onFocusElementIds?: (elementIds: readonly string[]) => void;
  readonly beautyScoreReport?: VisualBeautyScoreReport | null;
  readonly onClose?: () => void;
}

const NODE_KEY_MAP: Readonly<Record<string, SystemicNodeIndex>> = Object.freeze({
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
});

const NODE_INDICES: readonly SystemicNodeIndex[] = Object.freeze([1, 2, 3, 4, 5, 6]);

const SVG_WIDTH = 1000;
const SVG_HEIGHT = 420;

function formatMillionsBrlPtBr(valueBrl: number): string {
  const safe = Number.isFinite(valueBrl) ? valueBrl : 0;
  const sign = safe >= 0 ? '+' : '-';
  const absVal = Math.abs(safe);
  if (absVal >= 1_000_000) {
    const mi = (absVal / 1_000_000).toFixed(2).replace('.', ',');
    return `${sign}R$ ${mi} mi`;
  }
  const rounded = Math.round(absVal);
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}R$ ${grouped}`;
}

function formatIntegerPtBr(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

function nodeCenterSvgCoords(node: SystemicFlowNode): { readonly x: number; readonly y: number } {
  return {
    x: (node.xPct / 100) * SVG_WIDTH,
    y: (node.yPct / 100) * SVG_HEIGHT,
  };
}

function buildCurvedEdgePath(
  fromNode: SystemicFlowNode,
  toNode: SystemicFlowNode,
  edgeOrdinal: number,
): { readonly pathD: string; readonly midX: number; readonly midY: number } {
  const start = nodeCenterSvgCoords(fromNode);
  const end = nodeCenterSvgCoords(toNode);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.max(1, Math.hypot(dx, dy));

  const bendSign = edgeOrdinal % 2 === 0 ? 1 : -1;
  const bendMagnitude = fromNode.row === toNode.row ? 34 : 26;
  const nx = (-dy / dist) * bendMagnitude * bendSign;
  const ny = (dx / dist) * bendMagnitude * bendSign;

  const midX = (start.x + end.x) * 0.5 + nx;
  const midY = (start.y + end.y) * 0.5 + ny;
  const pathD = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${midX.toFixed(1)} ${midY.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  return { pathD, midX, midY };
}

function resolveBeautyBadgeTone(
  report: VisualBeautyScoreReport,
): 'compliant' | 'alert_vp' | 'exceeded_vi' {
  if (!report.vetoApplied && report.overall0To100 >= 90) {
    return 'compliant';
  }
  if (report.overall0To100 >= 75) {
    return 'alert_vp';
  }
  return 'exceeded_vi';
}

export function SystemicLens2DPanel({
  snapshot,
  activeCaseId = null,
  onSelectShowcaseCase,
  onFocusElementIds,
  beautyScoreReport = null,
  onClose,
}: SystemicLens2DPanelProps) {
  const [focusedNodeIndex, setFocusedNodeIndex] = useState<SystemicNodeIndex | null>(null);

  const effectiveCaseId = useMemo<ShowcaseCaseId | null>(() => {
    if (activeCaseId !== null) {
      return activeCaseId;
    }
    const matched = SHOWCASE_CASES_CATALOG.find(
      (item) => item.snapshot.projectId === snapshot.projectId,
    );
    return matched !== undefined ? matched.caseId : null;
  }, [activeCaseId, snapshot.projectId]);

  const activeShowcaseEntry = useMemo<ShowcaseCaseEntry | null>(() => {
    if (effectiveCaseId === null) {
      return null;
    }
    return SHOWCASE_CASES_CATALOG.find((item) => item.caseId === effectiveCaseId) ?? null;
  }, [effectiveCaseId]);

  const graph = useMemo(
    () =>
      buildSystemicFlowGraphFromSnapshot(
        snapshot,
        effectiveCaseId !== null ? effectiveCaseId : undefined,
      ),
    [snapshot, effectiveCaseId],
  );

  const nodeByIndex = useMemo(() => {
    const map = new Map<SystemicNodeIndex, SystemicFlowNode>();
    for (const node of graph.nodes) {
      map.set(node.index, node);
    }
    return map;
  }, [graph.nodes]);

  useEffect(() => {
    setFocusedNodeIndex(null);
  }, [snapshot.projectId, effectiveCaseId]);

  useEffect(() => {
    function handleDocumentKeyDown(ev: KeyboardEvent): void {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) {
        return;
      }
      if (isEditableKeyboardTarget(ev.target)) {
        return;
      }
      if (ev.key === '0' || ev.key === 'Escape') {
        setFocusedNodeIndex(null);
        return;
      }
      const mapped = NODE_KEY_MAP[ev.key];
      if (mapped !== undefined) {
        setFocusedNodeIndex(mapped);
        const targetNode = nodeByIndex.get(mapped);
        if (targetNode !== undefined && onFocusElementIds !== undefined) {
          onFocusElementIds(targetNode.linkedElementIds);
        }
      }
    }

    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [nodeByIndex, onFocusElementIds]);

  const focusedNode =
    focusedNodeIndex !== null ? (nodeByIndex.get(focusedNodeIndex) ?? null) : null;

  const connectedNodeIndices = useMemo(() => {
    const set = new Set<SystemicNodeIndex>();
    if (focusedNodeIndex === null) {
      return set;
    }
    set.add(focusedNodeIndex);
    for (const edge of graph.edges) {
      if (edge.fromNodeIndex === focusedNodeIndex) {
        set.add(edge.toNodeIndex);
      } else if (edge.toNodeIndex === focusedNodeIndex) {
        set.add(edge.fromNodeIndex);
      }
    }
    return set;
  }, [focusedNodeIndex, graph.edges]);

  const focusedEdges = useMemo<readonly SystemicFlowEdge[]>(() => {
    if (focusedNodeIndex === null) {
      return [];
    }
    return graph.edges.filter(
      (edge) =>
        edge.fromNodeIndex === focusedNodeIndex || edge.toNodeIndex === focusedNodeIndex,
    );
  }, [focusedNodeIndex, graph.edges]);

  function handleSelectNode(node: SystemicFlowNode): void {
    const nextIndex = focusedNodeIndex === node.index ? null : node.index;
    setFocusedNodeIndex(nextIndex);
    if (nextIndex !== null && onFocusElementIds !== undefined) {
      onFocusElementIds(node.linkedElementIds);
    }
  }

  return (
    <section
      class="panel-card"
      data-ecbyts-panel="systemic-lens-2d"
      role="region"
      aria-label="Galeria de Casos 3D e Lente Sistêmica 2D"
    >
      <div class="panel-header" style={{ marginBlockEnd: '0.55rem' }}>
        <div>
          <h2 class="panel-title">
            Lente Sistêmica 2D — {snapshot.title}
          </h2>
          <p class="panel-subtitle">
            Mapa interativo de fluxos (energia, água, gases e substâncias) do projeto ativo — troque de cenário nos botões abaixo em 1 clique.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          {onClose !== undefined && (
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="close-systemic-lens"
              onClick={onClose}
            >
              Fechar
            </button>
          )}
        </div>
      </div>

      {/* Compact Single-Row Showcase Case Pills so 2D Graph renders immediately above the fold */}
      <div
        role="group"
        aria-label="Galeria de 6 casos demonstrativos MULTD"
        data-ecbyts-showcase-gallery="true"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '0.45rem',
          marginBottom: '0.75rem',
        }}
      >
        {SHOWCASE_CASES_CATALOG.map((entry) => {
          const isActive = effectiveCaseId === entry.caseId;
          return (
            <button
              key={entry.caseId}
              type="button"
              data-showcase-case={entry.caseId}
              aria-pressed={isActive}
              onClick={() => onSelectShowcaseCase(entry)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.15rem',
                textAlign: 'left',
                padding: '0.45rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                border: isActive
                  ? '2px solid var(--accent-primary)'
                  : '1px solid var(--border-subtle)',
                background: isActive
                  ? 'var(--accent-secondary-soft)'
                  : 'var(--bg-surface-elevated)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
              }}
            >
              <strong style={{ fontSize: '0.82rem', lineHeight: 1.2 }}>
                {entry.titlePtBr}
              </strong>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.7rem',
                  color: 'var(--status-compliant-text)',
                }}
              >
                {formatMillionsBrlPtBr(entry.scenarioHighlight.tenYearBalanceBrl)} / 10a ·{' '}
                {formatIntegerPtBr(entry.scenarioHighlight.co2eAbatementTonYr)} t CO₂e/a
              </span>
            </button>
          );
        })}
      </div>

      {activeShowcaseEntry !== null && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 0.85rem',
            marginBottom: '1rem',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface-muted)',
            fontSize: '0.84rem',
          }}
        >
          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
            {activeShowcaseEntry.scenarioHighlight.headlinePtBr}
          </span>
          <span
            data-showcase-disclaimer="true"
            style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}
          >
            {activeShowcaseEntry.isFictionalDisclaimerPtBr}
          </span>
        </div>
      )}

      {/* Legend & Keyboard Shortcut Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '0.85rem',
        }}
      >
        <div
          role="list"
          aria-label="Legenda de fluxos sistêmicos"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.75rem',
            fontSize: '0.8rem',
          }}
        >
          {SYSTEMIC_STREAM_LEGEND.map((stream) => (
            <span
              key={stream.kind}
              role="listitem"
              data-stream-legend={stream.kind}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                color: 'var(--text-secondary)',
                fontWeight: 600,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: '0.85rem',
                  height: '0.3rem',
                  borderRadius: '999px',
                  backgroundColor: stream.colorHex,
                  display: 'inline-block',
                }}
              />
              {stream.labelPtBr}
            </span>
          ))}
        </div>

        <div
          aria-label="Atalhos de teclado da Lente Sistêmica"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.3rem',
            fontSize: '0.76rem',
            color: 'var(--text-muted)',
          }}
        >
          <span>Atalhos:</span>
          <button
            type="button"
            class="btn btn-sm"
            data-focus-shortcut="0"
            aria-pressed={focusedNodeIndex === null}
            onClick={() => setFocusedNodeIndex(null)}
            style={{
              padding: '0.2rem 0.5rem',
              fontSize: '0.74rem',
              borderColor:
                focusedNodeIndex === null ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            0 / Esc · Visão geral
          </button>
          {NODE_INDICES.map((idx) => (
            <button
              key={idx}
              type="button"
              class="btn btn-sm"
              data-focus-shortcut={String(idx)}
              aria-pressed={focusedNodeIndex === idx}
              onClick={() => {
                const target = nodeByIndex.get(idx);
                if (target !== undefined) {
                  handleSelectNode(target);
                }
              }}
              style={{
                padding: '0.2rem 0.45rem',
                fontSize: '0.74rem',
                fontFamily: 'var(--font-mono)',
                borderColor:
                  focusedNodeIndex === idx ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              {idx}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 2D Systemic Diagram (SVG Flow Paths + 6 Numbered Cards in 2x3 Layout) */}
      <div
        data-systemic-diagram="true"
        data-focused-node={focusedNodeIndex !== null ? String(focusedNodeIndex) : 'overview'}
        style={{
          position: 'relative',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-subtle)',
          background: 'var(--bg-viewport)',
          padding: '1rem',
          overflow: 'hidden',
        }}
      >
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <defs>
            {SYSTEMIC_STREAM_LEGEND.map((stream) => (
              <marker
                key={stream.kind}
                id={`sys-arrow-${stream.kind}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={stream.colorHex} />
              </marker>
            ))}
          </defs>

          {graph.edges.map((edge, idx) => {
            const fromNode = nodeByIndex.get(edge.fromNodeIndex);
            const toNode = nodeByIndex.get(edge.toNodeIndex);
            if (fromNode === undefined || toNode === undefined) {
              return null;
            }
            const { pathD } = buildCurvedEdgePath(fromNode, toNode, idx);
            const isHighlighted =
              focusedNodeIndex === null ||
              edge.fromNodeIndex === focusedNodeIndex ||
              edge.toNodeIndex === focusedNodeIndex;
            const streamStyle = SYSTEMIC_STREAM_STYLES[edge.streamKind];

            return (
              <g key={edge.id} opacity={isHighlighted ? 0.92 : 0.16}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={edge.colorHex}
                  strokeWidth={isHighlighted && focusedNodeIndex !== null ? 4.2 : 2.8}
                  strokeDasharray={streamStyle.dashArray}
                  strokeLinecap="round"
                  markerEnd={`url(#sys-arrow-${edge.streamKind})`}
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="28"
                    to="0"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                </path>
              </g>
            );
          })}
        </svg>

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '0.9rem',
          }}
        >
          {graph.nodes.map((node) => {
            const isFocused = focusedNodeIndex === node.index;
            const isConnected =
              focusedNodeIndex === null || connectedNodeIndices.has(node.index);
            const streamMeta = SYSTEMIC_STREAM_STYLES[node.primaryStream];

            return (
              <button
                key={node.id}
                type="button"
                data-systemic-node={String(node.index)}
                aria-pressed={isFocused}
                onClick={() => handleSelectNode(node)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '0.4rem',
                  textAlign: 'left',
                  padding: '0.85rem 0.95rem',
                  borderRadius: 'var(--radius-md)',
                  border: isFocused
                    ? `2px solid ${streamMeta.colorHex}`
                    : '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  opacity: isConnected ? 1 : 0.42,
                  boxShadow: isFocused ? 'var(--shadow-card)' : 'var(--shadow-subtle)',
                  transform: isFocused ? 'scale(1.02)' : 'scale(1)',
                  transition:
                    'opacity var(--transition-fast), transform var(--transition-fast), border-color var(--transition-fast)',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    width: '100%',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '1.65rem',
                      height: '1.65rem',
                      borderRadius: '999px',
                      backgroundColor: streamMeta.colorHex,
                      color: '#071019',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 800,
                      fontSize: '0.84rem',
                    }}
                  >
                    {node.index}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.72rem',
                      padding: '0.15rem 0.45rem',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--bg-surface-muted)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {node.metricBadgePtBr}
                  </span>
                </div>

                <strong style={{ fontSize: '0.94rem', lineHeight: 1.3 }}>
                  {node.titlePtBr}
                </strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                  {node.subtitlePtBr}
                </span>
              </button>
            );
          })}
        </div>

        {/* Subsurface Soil & Aquifer Layer Band */}
        <div
          data-systemic-subsurface="true"
          style={{
            position: 'relative',
            zIndex: 2,
            marginTop: '1rem',
            padding: '0.8rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--border-strong)',
            background:
              'linear-gradient(180deg, rgba(15, 34, 54, 0.92) 0%, rgba(10, 22, 36, 0.98) 100%)',
            color: 'var(--text-primary)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.35rem',
            }}
          >
            <strong style={{ fontSize: '0.86rem', color: '#38bdf8' }}>
              {graph.subsurfaceBand.titlePtBr}
            </strong>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.75rem',
                color: 'var(--text-secondary)',
              }}
            >
              {graph.subsurfaceBand.depthRangePtBr} · {graph.subsurfaceBand.monitoredWellCount}{' '}
              poço(s) · {graph.subsurfaceBand.riskStatusPtBr}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {graph.subsurfaceBand.summaryPtBr}
          </p>
        </div>
      </div>

      {/* Focused Node Zoom Inspector */}
      {focusedNode !== null ? (
        <div
          data-systemic-focus-detail={String(focusedNode.index)}
          style={{
            marginTop: '0.95rem',
            padding: '0.9rem 1rem',
            borderRadius: 'var(--radius-md)',
            border: `1px solid ${SYSTEMIC_STREAM_STYLES[focusedNode.primaryStream].colorHex}`,
            background: 'var(--bg-surface-elevated)',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.45rem',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>
              Nó {focusedNode.index} em foco — {focusedNode.titlePtBr}
            </h3>
            <button
              type="button"
              class="btn btn-sm"
              onClick={() => setFocusedNodeIndex(null)}
            >
              Voltar à visão geral (0 / Esc)
            </button>
          </div>

          <p style={{ margin: '0 0 0.55rem 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            {focusedNode.detailPtBr}
          </p>

          {focusedEdges.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.55rem' }}>
              {focusedEdges.map((edge) => (
                <span
                  key={edge.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.2rem 0.55rem',
                    borderRadius: 'var(--radius-pill)',
                    border: `1px solid ${edge.colorHex}`,
                    fontSize: '0.76rem',
                    color: 'var(--text-primary)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: '0.5rem',
                      height: '0.5rem',
                      borderRadius: '999px',
                      backgroundColor: edge.colorHex,
                    }}
                  />
                  {edge.fromNodeIndex} → {edge.toNodeIndex}: {edge.labelPtBr} ({edge.flowMagnitudePtBr})
                </span>
              ))}
            </div>
          )}

          <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
            Referência técnica: {focusedNode.scientificCitationPtBr}
          </p>
        </div>
      ) : (
        <p
          style={{
            margin: '0.75rem 0 0 0',
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
          }}
        >
          {graph.summaryPtBr} Pressione as teclas <strong>1 a 6</strong> (ou clique em um bloco)
          para aproximar os fluxos e ver a referência científica; pressione <strong>0</strong> ou{' '}
          <strong>Esc</strong> para retornar à visão completa.
        </p>
      )}
    </section>
  );
}
