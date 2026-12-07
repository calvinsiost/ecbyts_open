// AGPL-3.0-only — Lazy-loaded Contextual Help (?), Plain-Language Glossary, Lay Mode & Keyboard Shortcuts Modal (AT-127 & AT-128).

import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  getContextualHelpForTab,
  searchGlossaryTerms,
} from '../domain/helpGlossaryLayModeEngine.ts';
import {
  SHORTCUT_GROUP_LABELS_PT_BR,
  filterShortcuts,
  type ShortcutGroupId,
} from '../domain/keyboardShortcutsRegistry.ts';

export type HelpModalInitialSection = 'screen' | 'glossary' | 'shortcuts';

export interface HelpGlossaryShortcutsModalProps {
  readonly open: boolean;
  readonly activeTabId: string;
  readonly initialSection: HelpModalInitialSection;
  readonly initialGlossaryQuery?: string;
  readonly layMode: boolean;
  readonly onToggleLayMode: () => void;
  readonly onStartGuidedTour: () => void;
  readonly onClose: () => void;
}

const SHORTCUT_GROUPS_ORDER: readonly ShortcutGroupId[] = [
  'general',
  'multd_tabs',
  'scene_3d',
  'editing',
  'workspaces',
];

export function HelpGlossaryShortcutsModal({
  open,
  activeTabId,
  initialSection,
  initialGlossaryQuery = '',
  layMode,
  onToggleLayMode,
  onStartGuidedTour,
  onClose,
}: HelpGlossaryShortcutsModalProps) {
  const [section, setSection] = useState<HelpModalInitialSection>(initialSection);
  const [glossaryQuery, setGlossaryQuery] = useState<string>(initialGlossaryQuery);
  const [shortcutQuery, setShortcutQuery] = useState<string>('');

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, open]);

  useEffect(() => {
    if (open) {
      setGlossaryQuery(initialGlossaryQuery);
      setShortcutQuery('');
    }
  }, [initialGlossaryQuery, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const screenHelp = useMemo(() => getContextualHelpForTab(activeTabId), [activeTabId]);
  const glossaryMatches = useMemo(() => searchGlossaryTerms(glossaryQuery), [glossaryQuery]);
  const shortcutMatches = useMemo(() => filterShortcuts(shortcutQuery), [shortcutQuery]);

  if (!open) return null;

  return (
    <div
      class="help-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Central de Ajuda, Glossário e Atalhos do ecbyts MULTD"
      data-ecbyts-modal="help-glossary-shortcuts"
      onClick={onClose}
    >
      <div class="help-modal-card" onClick={(ev) => ev.stopPropagation()}>
        <div class="panel-header" style={{ marginBlockEnd: '0.5rem' }}>
          <div>
            <span class="module-code">CENTRAL DE AJUDA (?) · ECBYTS MULTD</span>
            <h2 class="panel-title">Ajuda Contextual, Glossário em Português Claro &amp; Atalhos</h2>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              class={layMode ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
              data-ecbyts-action="help-toggle-lay-mode"
              aria-pressed={layMode}
              onClick={onToggleLayMode}
            >
              {layMode ? 'Modo Leigo: ATIVO' : 'Modo Leigo: OFF'}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-ecbyts-action="help-start-tour"
              onClick={() => {
                onClose();
                onStartGuidedTour();
              }}
            >
              Iniciar Tour Guiado
            </button>
            <button type="button" class="btn btn-sm" data-ecbyts-action="close-help-modal" onClick={onClose}>
              Fechar (Esc)
            </button>
          </div>
        </div>

        <div class="help-modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class={section === 'screen' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            aria-selected={section === 'screen'}
            data-ecbyts-help-tab="screen"
            onClick={() => setSection('screen')}
          >
            Ajuda desta Tela
          </button>
          <button
            type="button"
            role="tab"
            class={section === 'glossary' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            aria-selected={section === 'glossary'}
            data-ecbyts-help-tab="glossary"
            onClick={() => setSection('glossary')}
          >
            Glossário (Sombra, EIS, ECBT, Preset…)
          </button>
          <button
            type="button"
            role="tab"
            class={section === 'shortcuts' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            aria-selected={section === 'shortcuts'}
            data-ecbyts-help-tab="shortcuts"
            onClick={() => setSection('shortcuts')}
          >
            Atalhos de Teclado ({shortcutMatches.length})
          </button>
        </div>

        <div class="help-modal-body">
          {section === 'screen' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div class="module-card">
                <h3 class="module-title">{screenHelp.titlePtBr}</h3>
                <p class="module-desc">{screenHelp.goalPtBr}</p>
                <ol style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.2rem', fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  {screenHelp.quickStepsPtBr.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
              <div class="module-card">
                <h3 class="module-title">Boas práticas de interação rápida</h3>
                <ul style={{ margin: '0.25rem 0 0', paddingInlineStart: '1.15rem', fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <li><strong>Botão direito no 3D ou nos cartões:</strong> abre ações do elemento, liga/desliga camadas ou explica <em>&ldquo;Por que esse número deu isso?&rdquo;</em>.</li>
                  <li><strong>Ctrl + botão direito (ou com texto selecionado):</strong> preserva o menu padrão do navegador para copiar e colar.</li>
                  <li><strong>Arrastar arquivos:</strong> solte CSV, JSON, GeoJSON ou chaves <code>.ecbt</code> diretamente em cima da cena 3D.</li>
                </ul>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <a
                  href={screenHelp.docsAnchorHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  Abrir documentação completa (/docs) ↗
                </a>
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  onClick={() => setSection('glossary')}
                >
                  Entender os termos (Sombra, EIS, Preset) →
                </button>
              </div>
            </div>
          )}

          {section === 'glossary' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <input
                type="search"
                class="text-input"
                placeholder="Buscar termo (ex.: Sombra, ECBT, EIS, Preset, MULTD, VI, GUT)…"
                value={glossaryQuery}
                onInput={(e) => setGlossaryQuery(e.currentTarget.value)}
                data-ecbyts-input="glossary-search"
              />
              <div class="help-glossary-grid">
                {glossaryMatches.length === 0 ? (
                  <p class="panel-subtitle" role="status">
                    Nenhum termo encontrado para &ldquo;{glossaryQuery}&rdquo;. Tente buscar por Sombra, Preset, MULTD, EIS ou ECBT.
                  </p>
                ) : (
                  glossaryMatches.map((item) => (
                    <article key={item.termId} class="module-card" data-ecbyts-glossary-term={item.termId}>
                      <span class="module-code">{item.technicalLabelPtBr}</span>
                      <h3 class="module-title">Em português simples: {item.layLabelPtBr}</h3>
                      <p class="module-desc"><strong>O que é:</strong> {item.oneLineSummaryPtBr}</p>
                      <p class="module-desc">{item.detailedExplanationPtBr}</p>
                      <p class="module-desc" style={{ color: 'var(--accent-primary)' }}>
                        <strong>Por que importa:</strong> {item.whyItMattersPtBr}
                      </p>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'shortcuts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <input
                type="search"
                class="text-input"
                placeholder="Filtrar atalhos (ex.: desfazer, focar, foto, MULTD, girar)…"
                value={shortcutQuery}
                onInput={(e) => setShortcutQuery(e.currentTarget.value)}
                data-ecbyts-input="shortcuts-search"
              />
              {SHORTCUT_GROUPS_ORDER.map((groupId) => {
                const groupItems = shortcutMatches.filter((sc) => sc.group === groupId);
                if (groupItems.length === 0) return null;
                return (
                  <div key={groupId} class="module-card">
                    <h3 class="module-title" style={{ marginBottom: '0.35rem' }}>
                      {SHORTCUT_GROUP_LABELS_PT_BR[groupId]}
                    </h3>
                    <div class="shortcuts-list">
                      {groupItems.map((sc) => (
                        <div key={sc.id} class="shortcut-row">
                          <span class="shortcut-desc">
                            {sc.descriptionPtBr}
                            {sc.contextPtBr ? <em class="kpi-meta"> ({sc.contextPtBr})</em> : null}
                          </span>
                          <span class="shortcut-keys">
                            {sc.keysDisplay.map((k, idx) => (
                              <kbd key={idx} class="ctx-menu-kbd">{k}</kbd>
                            ))}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
