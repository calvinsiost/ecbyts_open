// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import type { TwinProjectSnapshot } from '../contracts/types.ts';
import { SYSTEMIC_STREAM_STYLES, type ShowcaseRouteFlow } from '../domain/showcaseCasesAndSystemicLens.ts';

interface DeclaredProcessRoutesProps {
  readonly snapshot: TwinProjectSnapshot;
  readonly flows: readonly ShowcaseRouteFlow[];
  readonly onFocus?: (ids: readonly string[]) => void;
  readonly onClose?: () => void;
  readonly onConnect?: () => void;
  readonly onRemove?: (routeId: string) => void;
}

export function DeclaredProcessRoutes({snapshot, flows, onFocus, onClose, onConnect, onRemove}: DeclaredProcessRoutesProps) {
  const endpoints = new Set(flows.flatMap(flow => [flow.fromElementId, flow.toElementId]));
  const elements = snapshot.elements.filter(el => endpoints.has(el.id));
  const byId = new Map(elements.map(el => [el.id, el]));
  const xValues = elements.map(el => el.position.x);
  const yValues = elements.map(el => el.position.y);
  const minX = Math.min(...xValues), maxX = Math.max(...xValues);
  const minY = Math.min(...yValues), maxY = Math.max(...yValues);
  const marks = new Map(elements.map((el, index) => [el.id, {
    index: index + 1,
    x: maxX === minX ? 300 : 35 + (el.position.x - minX) / (maxX - minX) * 530,
    y: maxY === minY ? 140 : 245 - (el.position.y - minY) / (maxY - minY) * 210,
  }]));
  const kinds = [...new Set(flows.map(flow => flow.streamKind))];

  return <section class="panel-card" data-ecbyts-panel="declared-process-routes">
    <header class="panel-header"><h2 class="panel-title">Rotas do processo</h2>
      {onConnect && <button type="button" class="btn btn-sm" onClick={onConnect}>Conectar fluxo</button>}
      {onClose && <button type="button" class="btn btn-sm" onClick={onClose}>Voltar ao 3D</button>}
    </header>
    {flows.length === 0 ? <p>Nenhuma rota cadastrada.</p> : <>
      <svg viewBox="0 0 600 280" role="img" aria-label="Direção das rotas entre os elementos do modelo"
        style={{width:'100%',maxHeight:'24rem',background:'var(--bg-surface)'}}>
        <defs>{kinds.map(kind => <marker key={kind} id={`process-arrow-${kind}`}
          viewBox="0 0 10 8" refX="9" refY="4" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 4 L0 8 Z" fill={SYSTEMIC_STREAM_STYLES[kind].colorHex}/>
        </marker>)}</defs>
        {flows.map(flow => {
          const start = marks.get(flow.fromElementId), end = marks.get(flow.toElementId);
          if (!start || !end) return null;
          const dx = end.x-start.x, dy = end.y-start.y, distance = Math.hypot(dx, dy);
          const inset = distance ? Math.min(14, distance / 3) / distance : 0;
          const style = SYSTEMIC_STREAM_STYLES[flow.streamKind];
          const x1 = start.x + dx * inset, y1 = start.y + dy * inset;
          const x2 = end.x - dx * inset, y2 = end.y - dy * inset;
          const path = flow.streamKind === 'monitoring_link'
            ? `M ${x1} ${y1} Q ${(x1+x2)/2} ${(y1+y2)/2-38} ${x2} ${y2}`
            : `M ${x1} ${y1} L ${x2} ${y2}`;
          return <path key={flow.id} data-route={flow.id} data-from={flow.fromElementId} data-to={flow.toElementId}
            d={path} fill="none" stroke={style.colorHex} stroke-width="3" stroke-dasharray={style.dashArray}
            marker-end={`url(#process-arrow-${flow.streamKind})`}>
            <title>{style.labelPtBr} · {flow.label}</title>
          </path>;
        })}
        {elements.map(el => {
          const point=marks.get(el.id)!;
          return <g key={el.id} transform={`translate(${point.x} ${point.y})`}>
            <title>{el.label}</title><circle r="12" fill="var(--bg-surface)" stroke="var(--text-secondary)"/>
            <text y="4" text-anchor="middle" font-size="12" fill="var(--text-primary)">{point.index}</text>
          </g>;
        })}
      </svg>
      <ul style={{listStyle: 'none', paddingInlineStart: 0}}>{flows.map(flow => {
        const a=byId.get(flow.fromElementId), b=byId.get(flow.toElementId);
        if(!a || !b)return null;
        return <li key={flow.id} data-process-route={flow.id}>
          <button type="button" class="btn btn-sm" onClick={()=>onFocus?.([a.id,b.id])}>
            {marks.get(a.id)!.index} → {marks.get(b.id)!.index} · {SYSTEMIC_STREAM_STYLES[flow.streamKind].labelPtBr}
          </button>{' '}{a.label} → {b.label}. {flow.label}{' '}
          {onRemove && <button type="button" class="btn btn-sm" aria-label={`Remover rota: ${flow.label}`}
            onClick={() => onRemove(flow.id)}>Remover</button>}
        </li>;
      })}</ul>
    </>}
  </section>;
}
