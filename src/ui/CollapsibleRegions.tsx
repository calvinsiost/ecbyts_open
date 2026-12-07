// AGPL-3.0-only - Clean-room Unified Collapsible Edge Regions & Accordion Sub-Regions (Onda F · v0.0.67 · DEC-36 · AT-201).
// ZERO DOM window globals, ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO any.

import type { ComponentChildren } from 'preact';

export type CollapsibleRegionEdge = 'left' | 'right' | 'top-right' | 'bottom-right';

export interface CollapsibleRegionProps {
  readonly regionId: string;
  readonly edge: CollapsibleRegionEdge;
  readonly titlePtBr: string;
  readonly anchorLabelPtBr: string;
  readonly collapseLabel?: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly ariaLabelPtBr?: string;
  readonly className?: string;
  readonly anchorClassName?: string;
  readonly headerExtra?: ComponentChildren;
  readonly children: ComponentChildren;
}

function collapseChevronForEdge(edge: CollapsibleRegionEdge): string {
  if (edge === 'left') return '\u25C2';
  if (edge === 'right') return '\u25B8';
  if (edge === 'top-right') return '\u25B4';
  return '\u25BE';
}

function anchorChevronForEdge(edge: CollapsibleRegionEdge): string {
  if (edge === 'left') return '\u25B8';
  if (edge === 'right') return '\u25C2';
  if (edge === 'top-right') return '\u25BE';
  return '\u25B4';
}

export function CollapsibleRegion({
  regionId,
  edge,
  titlePtBr,
  anchorLabelPtBr,
  collapseLabel = 'Recolher',
  expanded,
  onToggle,
  ariaLabelPtBr,
  className = '',
  anchorClassName = '',
  headerExtra,
  children,
}: CollapsibleRegionProps) {
  if (!expanded) {
    return (
      <button
        type="button"
        class={`ecbt-hud-glass ecbt-region-anchor-pill ecbt-region-anchor-${edge} ${anchorClassName}`.trim()}
        aria-expanded="false"
        aria-label={`Expandir região ${titlePtBr}`}
        data-ecbyts-collapsible-region={regionId}
        data-ecbyts-region-anchor={regionId}
        data-ecbyts-region-toggle={regionId}
        data-region-expanded="false"
        onClick={onToggle}
      >
        <span class="ecbt-collapsible-chevron" aria-hidden="true">
          {anchorChevronForEdge(edge)}
        </span>
        <span>{anchorLabelPtBr}</span>
      </button>
    );
  }

  return (
    <section
      class={`ecbt-collapsible-region ecbt-collapsible-region-${edge} ${className}`.trim()}
      aria-label={ariaLabelPtBr ?? titlePtBr}
      data-ecbyts-collapsible-region={regionId}
      data-region-expanded="true"
    >
      <div class="ecbt-region-head">
        <strong class="ecbt-region-title">{titlePtBr}</strong>
        <div class="ecbt-region-head-actions">
          {headerExtra}
          <button
            type="button"
            class="ecbt-region-collapse-btn"
            aria-expanded="true"
            aria-label={`${collapseLabel} ${titlePtBr}`}
            data-ecbyts-region-toggle={regionId}
            title={`${collapseLabel} ${titlePtBr}`}
            onClick={onToggle}
          >
            <span>{collapseLabel}</span>
            <span class="ecbt-collapsible-chevron" aria-hidden="true">
              {collapseChevronForEdge(edge)}
            </span>
          </button>
        </div>
      </div>
      {children}
    </section>
  );
}

export interface CollapsibleSectionProps {
  readonly sectionId: string;
  readonly titlePtBr: string;
  readonly summaryPtBr: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly badgePtBr?: string;
  readonly badgeTone?: 'ok' | 'warn' | 'neutral';
  readonly headerAction?: ComponentChildren;
  readonly glass?: boolean;
  readonly className?: string;
  readonly children: ComponentChildren;
}

export function CollapsibleSection({
  sectionId,
  titlePtBr,
  summaryPtBr,
  expanded,
  onToggle,
  badgePtBr,
  badgeTone = 'neutral',
  headerAction,
  glass = false,
  className = '',
  children,
}: CollapsibleSectionProps) {
  const bodyId = `ecbt-sec-body-${sectionId}`;
  const containerClass = glass
    ? `ecbt-hud-glass ecbt-collapsible-section ecbt-collapsible-glass ${className}`.trim()
    : `messenger-unified-card ecbt-collapsible-section ${className}`.trim();

  return (
    <section
      class={containerClass}
      data-ecbyts-section-card={sectionId}
      data-section-expanded={expanded ? 'true' : 'false'}
    >
      <div class="ecbt-collapsible-head-row">
        <button
          type="button"
          class="ecbt-collapsible-trigger"
          aria-expanded={expanded ? 'true' : 'false'}
          aria-controls={bodyId}
          data-ecbyts-collapsible-section={sectionId}
          onClick={onToggle}
        >
          <span class="ecbt-collapsible-chevron" aria-hidden="true">
            {expanded ? '\u25BE' : '\u25B8'}
          </span>
          <span class="ecbt-collapsible-titles">
            <strong class="ecbt-collapsible-title">{titlePtBr}</strong>
            {!expanded && <span class="ecbt-collapsible-summary">{summaryPtBr}</span>}
          </span>
          {badgePtBr && (
            <span
              class={`ecbt-collapsible-badge ecbt-collapsible-badge-${badgeTone}`}
              data-ecbyts-section-badge={badgeTone}
            >
              {badgePtBr}
            </span>
          )}
        </button>
        {headerAction && <div class="ecbt-collapsible-head-extra">{headerAction}</div>}
      </div>
      {expanded && (
        <div id={bodyId} class="ecbt-collapsible-body" data-section-body={sectionId}>
          {children}
        </div>
      )}
    </section>
  );
}
