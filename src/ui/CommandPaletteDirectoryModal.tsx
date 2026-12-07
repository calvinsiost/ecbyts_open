// AGPL-3.0-only · Calm, keyboard-first Command Palette & Resource Directory modal (AT-114f).
// Lazy-loaded on demand (Ctrl+K or header button) to keep initial boot bundle lean (< 45 KiB gzip).

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  RESOURCE_DIRECTORY_HONESTY_NOTICE_PT_BR,
  buildFullDeepLinkUrl,
  buildResourceDirectoryCatalog,
  exportDirectoryAsCsv,
  exportDirectoryAsJsonSnapshot,
  listDirectoryCategories,
  searchResourceDirectory,
  type ResourceDirectoryItem,
  type ResourceDirectoryView,
} from '../domain/commandPaletteDirectoryEngine.ts';

export interface CommandPaletteDirectoryModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onExecuteItem: (item: ResourceDirectoryItem) => void;
}

export function CommandPaletteDirectoryModal(props: CommandPaletteDirectoryModalProps) {
  const { open, onClose, onExecuteItem } = props;
  const [activeView, setActiveView] = useState<ResourceDirectoryView | 'all'>('all');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [fallbackLinkUrl, setFallbackLinkUrl] = useState<string | null>(null);
  const [jsonSnapshotText, setJsonSnapshotText] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allItems = useMemo(() => buildResourceDirectoryCatalog(), []);
  const productCount = useMemo(
    () => allItems.filter((item) => item.view === 'product').length,
    [allItems],
  );
  const apiMcpCount = useMemo(
    () => allItems.filter((item) => item.view === 'api_mcp').length,
    [allItems],
  );

  const categories = useMemo(
    () => listDirectoryCategories(allItems, activeView),
    [allItems, activeView],
  );

  const filteredItems = useMemo(
    () =>
      searchResourceDirectory(allItems, {
        query,
        view: activeView,
        category: selectedCategory,
      }),
    [allItems, query, activeView, selectedCategory],
  );

  useEffect(() => {
    if (!open) return undefined;
    setActiveIndex(0);
    setFeedback('');
    setFallbackLinkUrl(null);
    setJsonSnapshotText(null);
    const focusTimer = globalThis.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => {
      globalThis.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, activeView, selectedCategory]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length,
        );
        return;
      }
      if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length,
        );
        return;
      }
      if (ev.key === 'Enter') {
        const chosen = filteredItems[activeIndex];
        if (chosen !== undefined && document.activeElement === inputRef.current) {
          ev.preventDefault();
          onExecuteItem(chosen);
          onClose();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, filteredItems, activeIndex, onClose, onExecuteItem]);

  if (!open) {
    return null;
  }

  const currentOrigin = globalThis.location?.origin ?? 'https://ecbyts.com';

  async function handleCopyDeepLink(item: ResourceDirectoryItem): Promise<void> {
    const fullUrl = buildFullDeepLinkUrl(currentOrigin, item.deepLinkPath);
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(fullUrl);
        setFallbackLinkUrl(null);
        setFeedback(`Link direto copiado: ${item.deepLinkPath}`);
        return;
      }
    } catch (err) {
      void err;
    }
    setFallbackLinkUrl(fullUrl);
    setFeedback('Área de transferência indisponível · copie o link no campo abaixo.');
  }

  function handleExportCsv(): void {
    const csv = exportDirectoryAsCsv(filteredItems);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ecbyts-diretorio-${activeView}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setFeedback(`CSV exportado com ${filteredItems.length} itens filtrados.`);
    } catch (err) {
      void err;
      setFeedback('Não foi possível baixar o CSV neste navegador.');
    }
  }

  async function handleShowAndCopyJson(): Promise<void> {
    const snapshot = exportDirectoryAsJsonSnapshot(filteredItems, currentOrigin);
    const text = JSON.stringify(snapshot, null, 2);
    setJsonSnapshotText(text);
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(text);
        setFeedback(`Snapshot JSON copiado e exibido (${filteredItems.length} itens).`);
        return;
      }
    } catch (err) {
      void err;
    }
    setFeedback(`Snapshot JSON pronto abaixo (${filteredItems.length} itens).`);
  }

  function handleSwitchView(nextView: ResourceDirectoryView | 'all'): void {
    setActiveView(nextView);
    setSelectedCategory('ALL');
    setJsonSnapshotText(null);
  }

  return (
    <div
      class="cmd-palette-backdrop"
      data-ecbyts-modal="command-palette-directory"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        class="cmd-palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de Comandos e Diretório de Recursos Ecbyts"
      >
        <header class="cmd-palette-header">
          <div>
            <h2 class="cmd-palette-title">Catálogo de Ferramentas e Recursos</h2>
            <p class="cmd-palette-subtitle">
              Catálogo unificado de ferramentas, Curva MAC, Monte Carlo, Gestão/ERP, 19 setores, 16 modelos 3D, tours e APIs/MCP.
            </p>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="close-command-palette"
            aria-label="Fechar paleta de comandos"
            onClick={onClose}
          >
            Esc ✕
          </button>
        </header>

        <div class="cmd-palette-controls">
          <div class="cmd-palette-search-row">
            <input
              ref={inputRef}
              type="search"
              class="text-input cmd-palette-search-input"
              data-ecbyts-input="command-palette-search"
              aria-label="Buscar ferramenta, setor, modelo 3D, tour ou API"
              placeholder="Buscar ferramenta, setor, modelo 3D, tour, norma ou MCP…"
              value={query}
              onInput={(ev) => setQuery(ev.currentTarget.value)}
            />
          </div>

          <div class="cmd-palette-toolbar">
            <div class="cmd-palette-view-tabs" role="tablist" aria-label="Modo do diretório">
              <button
                type="button"
                role="tab"
                class={activeView === 'all' ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
                aria-selected={activeView === 'all'}
                data-ecbyts-directory-view="all"
                onClick={() => handleSwitchView('all')}
              >
                Todos ({allItems.length})
              </button>
              <button
                type="button"
                role="tab"
                class={activeView === 'product' ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
                aria-selected={activeView === 'product'}
                data-ecbyts-directory-view="product"
                onClick={() => handleSwitchView('product')}
              >
                Produto ({productCount})
              </button>
              <button
                type="button"
                role="tab"
                class={activeView === 'api_mcp' ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
                aria-selected={activeView === 'api_mcp'}
                data-ecbyts-directory-view="api_mcp"
                onClick={() => handleSwitchView('api_mcp')}
              >
                API &amp; MCP ({apiMcpCount})
              </button>
            </div>

            <select
              class="select-input cmd-palette-category-select"
              aria-label="Filtrar por categoria"
              value={selectedCategory}
              onChange={(ev) => setSelectedCategory(ev.currentTarget.value)}
            >
              <option value="ALL">Todas as categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div class="cmd-palette-export-actions">
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="directory-export-csv"
                onClick={handleExportCsv}
              >
                Exportar CSV
              </button>
              <button
                type="button"
                class="btn btn-sm"
                data-ecbyts-action="directory-export-json"
                onClick={() => void handleShowAndCopyJson()}
              >
                Copiar JSON
              </button>
            </div>
          </div>

          <div class="cmd-palette-meta-row" role="status" aria-live="polite">
            <span data-ecbyts-directory-count={String(filteredItems.length)}>
              {filteredItems.length} {filteredItems.length === 1 ? 'recurso encontrado' : 'recursos encontrados'}
            </span>
            <span class="cmd-palette-kbd-hint">↑↓ navegar · Enter abrir · Esc fechar</span>
          </div>
        </div>

        {feedback && (
          <div class="alert-banner alert-banner-ok cmd-palette-feedback" role="status">
            <span>{feedback}</span>
          </div>
        )}

        {fallbackLinkUrl && (
          <div class="cmd-palette-fallback-box">
            <label class="control-field" style={{ width: '100%' }}>
              <span class="control-label">Link direto copiável</span>
              <input
                type="text"
                class="text-input mono-cell"
                readOnly
                value={fallbackLinkUrl}
                onFocus={(ev) => ev.currentTarget.select()}
              />
            </label>
          </div>
        )}

        {jsonSnapshotText && (
          <div class="cmd-palette-json-box">
            <div class="cmd-palette-json-head">
              <span class="control-label">Snapshot JSON conferível (sem callbacks ou dados privados)</span>
              <button
                type="button"
                class="btn btn-sm"
                onClick={() => setJsonSnapshotText(null)}
              >
                Ocultar JSON
              </button>
            </div>
            <textarea
              class="text-input mono-cell cmd-palette-json-textarea"
              readOnly
              rows={6}
              aria-label="Snapshot JSON do diretório de recursos"
              value={jsonSnapshotText}
            />
          </div>
        )}

        <div class="cmd-palette-list" role="listbox" aria-label="Resultados do diretório">
          {filteredItems.length === 0 ? (
            <div class="cmd-palette-empty">
              Nenhum recurso encontrado para "{query}". Tente buscar por "Krigagem", "GEE", "Selo", "Saneamento" ou "MCP".
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <article
                  key={item.id}
                  role="option"
                  aria-selected={isSelected}
                  class={isSelected ? 'cmd-palette-item cmd-palette-item-active' : 'cmd-palette-item'}
                  data-ecbyts-directory-item={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                >
                  <div class="cmd-palette-item-body">
                    <div class="cmd-palette-item-head">
                      <span class="cmd-palette-item-badge">{item.badge}</span>
                      <strong class="cmd-palette-item-title">{item.title}</strong>
                    </div>
                    <p class="cmd-palette-item-desc">{item.description}</p>
                    <div class="cmd-palette-item-foot">
                      <span class="cmd-palette-item-cat">{item.category}</span>
                      <code class="cmd-palette-item-link">{item.deepLinkPath}</code>
                    </div>
                  </div>
                  <div class="cmd-palette-item-actions">
                    <button
                      type="button"
                      class="btn btn-sm btn-primary"
                      data-ecbyts-directory-open={item.id}
                      onClick={() => {
                        onExecuteItem(item);
                        onClose();
                      }}
                    >
                      {item.action.kind === 'inspect_mcp' ? 'Ver MCP' : 'Abrir'}
                    </button>
                    <button
                      type="button"
                      class="btn btn-sm"
                      data-ecbyts-directory-copy={item.id}
                      onClick={() => void handleCopyDeepLink(item)}
                    >
                      Copiar link
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <footer class="cmd-palette-footer">
          <span>{RESOURCE_DIRECTORY_HONESTY_NOTICE_PT_BR}</span>
        </footer>
      </section>
    </div>
  );
}
