// AGPL-3.0-only — Clean-room interactive Visual Spotlight & Coachmark Guided Tour overlay (AT-114g).
// Lazy-loaded on demand alongside guidedToursCatalog.ts to keep boot gzip lean (< 45 KiB).

import { useCallback, useEffect, useState } from 'preact/hooks';
import type {
  GuidedTourDefinition,
  GuidedTourExpectedActionKind,
  GuidedTourSessionState,
} from '../domain/guidedToursCatalog.ts';

export interface GuidedTourOverlayProps {
  readonly session: GuidedTourSessionState;
  readonly tourCatalog: readonly GuidedTourDefinition[];
  readonly tourTitle: string;
  readonly onSelectTour: (tourId: string) => void;
  readonly onStep: (command: 'prev' | 'next') => void;
  readonly onClose: () => void;
}

interface HighlightBox {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly matchedExact: boolean;
}

const ACTION_BADGE_LABELS: Readonly<Record<GuidedTourExpectedActionKind, string>> = Object.freeze({
  observe: 'Observe o destaque',
  click: 'Clique no controle destacado',
  input: 'Preencha ou teste os dados',
  verify_kpi: 'Confira o indicador',
});

const TAB_FALLBACK_SELECTORS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  studio: [
    '[data-ecbyts-panel="viewport-3d"]',
    '.viewport-stage',
    '.cinema-chrome-bar',
    '[data-ecbyts-workspace="ws_studio"]',
  ],
  solvers: ['[data-ecbyts-panel="solvers-geo"]', 'main.view-container', '[data-tab-id="solvers"]'],
  ingestionBi: ['[data-ecbyts-panel="ingestion-bi"]', 'main.view-container', '[data-subtab-id="ingestionBi"]'],
  formalOpt: ['[data-ecbyts-panel="formal-opt"]', 'main.view-container', '[data-subtab-id="formalOpt"]'],
  compliance: ['[data-ecbyts-panel="gac-workflow"]', 'main.view-container', '[data-workspace-id="ws_compliance"]'],
  ghgLca: ['[data-ecbyts-panel="ghg-lca"]', 'main.view-container', '[data-subtab-id="ghgLca"]'],
  seal: ['[data-ecbyts-panel="ecbt-container-v2"]', '[data-ecbyts-form="iso14021-declaration"]', 'main.view-container'],
  catalog: ['main.view-container', '[data-subtab-id="catalog"]'],
});

function resolveTargetElement(selector: string, targetTabId: string): { el: HTMLElement | null; exact: boolean } {
  try {
    if (selector && selector.trim().length > 0) {
      const exactMatch = document.querySelector(selector);
      if (exactMatch instanceof HTMLElement) {
        const rect = exactMatch.getBoundingClientRect();
        if (rect.width > 12 && rect.height > 12) {
          return { el: exactMatch, exact: true };
        }
      }
    }
  } catch (err) {
    void err;
  }

  const fallbacks = TAB_FALLBACK_SELECTORS[targetTabId] ?? ['main.view-container', '.kpi-grid', '.nav-tabs'];
  for (const fallbackSel of fallbacks) {
    try {
      const candidate = document.querySelector(fallbackSel);
      if (candidate instanceof HTMLElement) {
        const rect = candidate.getBoundingClientRect();
        if (rect.width > 12 && rect.height > 12) {
          return { el: candidate, exact: false };
        }
      }
    } catch (err) {
      void err;
    }
  }
  return { el: null, exact: false };
}

export function GuidedTourOverlay({
  session,
  tourCatalog,
  tourTitle,
  onSelectTour,
  onStep,
  onClose,
}: GuidedTourOverlayProps) {
  const [highlight, setHighlight] = useState<HighlightBox | null>(null);
  const [pulseCount, setPulseCount] = useState(0);

  const measureAndFrame = useCallback(
    (shouldScroll: boolean) => {
      const { el, exact } = resolveTargetElement(
        session.activeStep.targetDataSelector,
        session.activeStep.targetTabId,
      );
      if (!el) {
        setHighlight(null);
        return;
      }

      if (shouldScroll) {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch (err) {
          void err;
        }
      }

      const rect = el.getBoundingClientRect();
      const pad = 6;
      const vw = globalThis.innerWidth || 1280;
      const vh = globalThis.innerHeight || 800;

      const left = Math.max(4, rect.left - pad);
      const top = Math.max(4, rect.top - pad);
      const maxWidth = Math.max(32, vw - left - 4);
      const maxHeight = Math.max(32, vh - top - 4);

      setHighlight({
        top,
        left,
        width: Math.min(rect.width + pad * 2, maxWidth),
        height: Math.min(rect.height + pad * 2, maxHeight),
        matchedExact: exact,
      });
    },
    [session.activeStep.targetDataSelector, session.activeStep.targetTabId],
  );

  // Frame target on step change and re-measure while lazy tab panels finish mounting
  useEffect(() => {
    measureAndFrame(true);
    const t1 = globalThis.setTimeout(() => measureAndFrame(true), 180);
    const t2 = globalThis.setTimeout(() => measureAndFrame(false), 520);
    const t3 = globalThis.setTimeout(() => measureAndFrame(false), 1100);

    const handleViewportChange = (): void => measureAndFrame(false);
    globalThis.addEventListener('resize', handleViewportChange, { passive: true });
    globalThis.addEventListener('scroll', handleViewportChange, { passive: true });

    return () => {
      globalThis.clearTimeout(t1);
      globalThis.clearTimeout(t2);
      globalThis.clearTimeout(t3);
      globalThis.removeEventListener('resize', handleViewportChange);
      globalThis.removeEventListener('scroll', handleViewportChange);
    };
  }, [measureAndFrame, session.tourId, session.currentStepIndex]);

  // Keyboard shortcuts: Esc closes, ArrowRight / ArrowLeft steps
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent): void => {
      const targetTag = ev.target instanceof HTMLElement ? ev.target.tagName : '';
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          onClose();
        }
        return;
      }
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        onStep('next');
      } else if (ev.key === 'ArrowLeft' && session.currentStepIndex > 0) {
        ev.preventDefault();
        onStep('prev');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, onStep, session.currentStepIndex]);

  const stepNumber = session.currentStepIndex + 1;
  const pct = Math.max(8, Math.round((stepNumber / Math.max(1, session.totalSteps)) * 100));
  const actionLabel = ACTION_BADGE_LABELS[session.activeStep.expectedActionKind];

  // Smart opposite-side coachmark docking: never cover the highlighted target!
  const vh = globalThis.innerHeight || 800;
  const vw = globalThis.innerWidth || 1280;
  const targetOnRightHalf =
    highlight !== null && highlight.left + highlight.width * 0.5 > vw * 0.52;
  const targetNearBottom =
    highlight !== null && highlight.top + highlight.height > vh - 260 && highlight.top > 180;

  const coachmarkClasses = [
    'tour-banner',
    'tour-coachmark',
    targetOnRightHalf ? 'tour-coachmark-left' : '',
    targetNearBottom && !targetOnRightHalf ? 'tour-coachmark-top' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {highlight !== null && (
        <div
          class="tour-spotlight-ring"
          data-ecbyts-tour-spotlight="active"
          data-ecbyts-tour-exact={highlight.matchedExact ? 'true' : 'false'}
          data-pulse={String(pulseCount % 2)}
          aria-hidden="true"
          style={{
            top: `${Math.round(highlight.top)}px`,
            left: `${Math.round(highlight.left)}px`,
            width: `${Math.round(highlight.width)}px`,
            height: `${Math.round(highlight.height)}px`,
          }}
        />
      )}

      <aside
        class={coachmarkClasses}
        role="region"
        aria-label={tourTitle}
        data-ecbyts-tour-id={session.tourId}
        data-ecbyts-tour-step={String(stepNumber)}
        data-ecbyts-tour-coachmark="true"
      >
        <div class="tour-coachmark-toprow">
          <span class="tour-banner-meta">
            {tourTitle} · Passo {stepNumber}/{session.totalSteps}
          </span>
          <span class="tour-action-chip">{actionLabel}</span>
        </div>

        <div class="tour-progress-track" aria-hidden="true">
          <div class="tour-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <div class="tour-banner-body">
          <h2 class="tour-banner-title">{session.activeStep.headlinePtBr}</h2>
          <p class="tour-banner-desc">{session.activeStep.bodyPtBr}</p>
        </div>

        <div class="tour-coachmark-targetbar">
          <span class="tour-target-pill" data-active={highlight ? 'true' : 'false'}>
            {highlight
              ? highlight.matchedExact
                ? '● Alvo exato destacado na tela'
                : '● Área do passo destacada na tela'
              : '○ Carregando seção do passo…'}
          </span>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="tour-refocus"
            onClick={() => {
              setPulseCount((c) => c + 1);
              measureAndFrame(true);
            }}
          >
            Focar elemento
          </button>
        </div>

        <div class="tour-banner-actions">
          {tourCatalog.length > 0 && (
            <select
              class="select-input tour-select"
              aria-label="Escolher tour guiado"
              value={session.tourId}
              onChange={(e) => onSelectTour(e.currentTarget.value)}
            >
              {tourCatalog.map((item) => (
                <option key={item.tourId} value={item.tourId}>
                  {item.defaultLocaleFallbackTitle} (~{item.estimatedMinutes} min)
                </option>
              ))}
            </select>
          )}
          <div class="tour-nav-buttons">
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="tour-prev"
              disabled={session.currentStepIndex === 0}
              onClick={() => onStep('prev')}
            >
              Anterior
            </button>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-ecbyts-action="tour-next"
              onClick={() => onStep('next')}
            >
              {session.currentStepIndex >= session.totalSteps - 1 ? 'Concluir' : 'Próximo →'}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="tour-close"
              onClick={onClose}
            >
              Fechar
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
