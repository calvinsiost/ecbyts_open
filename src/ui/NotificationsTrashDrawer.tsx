// AGPL-3.0-only — Lazy-loaded Notifications, Novidades & Soft-Delete Trash / Undo Drawer for ecbyts-zero.

import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  NOTIFICATION_CATEGORY_LABELS_PT_BR,
  TRASH_ENTITY_KIND_LABELS_PT_BR,
  getDefaultWhatsNewFeed,
  getUnreadNotificationCount,
  type NotificationItem,
  type NotificationSeverity,
  type TrashItemRecord,
  type WhatsNewEntry,
} from '../domain/workspaceTabsTrashNotificationsEngine.ts';

export type NotificationsTrashDrawerTab = 'notifications' | 'whats_new' | 'trash';

export interface NotificationsTrashDrawerProps {
  readonly open: boolean;
  readonly initialTab?: NotificationsTrashDrawerTab;
  readonly notifications: readonly NotificationItem[];
  readonly whatsNewEntries?: readonly WhatsNewEntry[];
  readonly trashItems: readonly TrashItemRecord[];
  readonly onMarkNotificationRead: (notificationId: string) => void;
  readonly onMarkAllNotificationsRead: () => void;
  readonly onRestoreTrashItem: (undoId: string) => void;
  readonly onEmptyTrash: () => void;
  readonly onNavigateRoute?: (route: string) => void;
  readonly onClose: () => void;
}

interface GlobalKeyboardHost {
  readonly addEventListener?: (type: 'keydown', listener: (ev: KeyboardEvent) => void) => void;
  readonly removeEventListener?: (type: 'keydown', listener: (ev: KeyboardEvent) => void) => void;
}

function formatDateTimePtBr(isoValue: string): string {
  const parsed = Date.parse(isoValue);
  if (Number.isNaN(parsed)) {
    return isoValue;
  }
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(parsed));
  } catch (err) {
    void err;
    return isoValue;
  }
}

function formatDateOnlyPtBr(isoValue: string): string {
  const normalized = isoValue.length === 10 ? `${isoValue}T12:00:00Z` : isoValue;
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) {
    return isoValue;
  }
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'medium',
    }).format(new Date(parsed));
  } catch (err) {
    void err;
    return isoValue;
  }
}

function severityAccentBorder(severity: NotificationSeverity): string {
  switch (severity) {
    case 'success':
      return 'var(--status-compliant-border)';
    case 'warning':
      return 'var(--status-alert-border)';
    case 'action_required':
      return 'var(--status-exceeded-border)';
    case 'info':
      return 'var(--accent-primary)';
  }
}

function severityStatusToken(severity: NotificationSeverity): string {
  switch (severity) {
    case 'success':
      return 'compliant';
    case 'warning':
      return 'alert_vp';
    case 'action_required':
      return 'exceeded_vi';
    case 'info':
      return 'compliant';
  }
}

export function NotificationsTrashDrawer({
  open,
  initialTab = 'notifications',
  notifications,
  whatsNewEntries,
  trashItems,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onRestoreTrashItem,
  onEmptyTrash,
  onNavigateRoute,
  onClose,
}: NotificationsTrashDrawerProps) {
  const [activeTab, setActiveTab] = useState<NotificationsTrashDrawerTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const host = globalThis as unknown as GlobalKeyboardHost;
    if (typeof host.addEventListener !== 'function' || typeof host.removeEventListener !== 'function') {
      return undefined;
    }
    const handleKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    host.addEventListener('keydown', handleKeyDown);
    return () => {
      host.removeEventListener?.('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const feedEntries = useMemo(
    () => (whatsNewEntries && whatsNewEntries.length > 0 ? whatsNewEntries : getDefaultWhatsNewFeed()),
    [whatsNewEntries],
  );

  const unreadCount = useMemo(() => getUnreadNotificationCount(notifications), [notifications]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ecbyts-ntd-title"
      data-ecbyts-drawer="notifications-trash"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1270,
        background: 'rgba(8, 13, 18, 0.68)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <aside
        onClick={(ev) => ev.stopPropagation()}
        style={{
          width: 'min(100vw, 468px)',
          maxWidth: '100vw',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: '1rem 1.05rem',
          background: 'var(--bg-surface)',
          color: 'var(--text-primary)',
          borderInlineStart: '1px solid var(--border-strong)',
          boxShadow: 'var(--shadow-card)',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '0.75rem',
            paddingBottom: '0.55rem',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              id="ecbyts-ntd-title"
              style={{
                margin: 0,
                fontSize: '1.08rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              Central de Avisos, Novidades e Lixeira
            </h2>
            <p
              style={{
                margin: '0.2rem 0 0',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
              }}
            >
              Acompanhe eventos das suas chaves e restaure itens removidos em um clique.
            </p>
          </div>
          <button
            type="button"
            class="btn btn-sm"
            data-ecbyts-action="close-notifications-trash-drawer"
            aria-label="Fechar painel de avisos, novidades e lixeira"
            onClick={onClose}
            style={{ minHeight: '44px', flexShrink: 0 }}
          >
            Fechar (Esc)
          </button>
        </header>

        <div
          role="tablist"
          aria-label="Seções da central"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '0.4rem',
          }}
        >
          <button
            type="button"
            role="tab"
            id="ecbyts-ntd-tab-notifications"
            aria-selected={activeTab === 'notifications'}
            aria-controls="ecbyts-ntd-panel-notifications"
            data-ecbyts-ntd-tab="notifications"
            class={activeTab === 'notifications' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            onClick={() => setActiveTab('notifications')}
            style={{ minHeight: '44px', padding: '0.4rem 0.5rem', gap: '0.35rem' }}
          >
            <span>Notificações</span>
            <span
              data-ecbyts-badge="unread-notifications"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '1.3rem',
                padding: '0.05rem 0.36rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.72rem',
                fontWeight: 700,
                background:
                  activeTab === 'notifications' ? 'rgba(7, 32, 36, 0.22)' : 'var(--accent-secondary-soft)',
                color:
                  activeTab === 'notifications' ? 'var(--accent-primary-ink)' : 'var(--accent-primary)',
              }}
            >
              {unreadCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="ecbyts-ntd-tab-whats-new"
            aria-selected={activeTab === 'whats_new'}
            aria-controls="ecbyts-ntd-panel-whats-new"
            data-ecbyts-ntd-tab="whats_new"
            class={activeTab === 'whats_new' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            onClick={() => setActiveTab('whats_new')}
            style={{ minHeight: '44px', padding: '0.4rem 0.5rem', gap: '0.35rem' }}
          >
            <span>Novidades</span>
            <span
              data-ecbyts-badge="whats-new-count"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '1.3rem',
                padding: '0.05rem 0.36rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.72rem',
                fontWeight: 700,
                background:
                  activeTab === 'whats_new' ? 'rgba(7, 32, 36, 0.22)' : 'var(--accent-secondary-soft)',
                color:
                  activeTab === 'whats_new' ? 'var(--accent-primary-ink)' : 'var(--accent-primary)',
              }}
            >
              {feedEntries.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="ecbyts-ntd-tab-trash"
            aria-selected={activeTab === 'trash'}
            aria-controls="ecbyts-ntd-panel-trash"
            data-ecbyts-ntd-tab="trash"
            class={activeTab === 'trash' ? 'btn btn-primary btn-sm' : 'btn btn-sm'}
            onClick={() => setActiveTab('trash')}
            style={{ minHeight: '44px', padding: '0.4rem 0.5rem', gap: '0.35rem' }}
          >
            <span>Lixeira &amp; Desfazer</span>
            <span
              data-ecbyts-badge="trash-count"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: '1.3rem',
                padding: '0.05rem 0.36rem',
                borderRadius: 'var(--radius-pill)',
                fontSize: '0.72rem',
                fontWeight: 700,
                background:
                  activeTab === 'trash' ? 'rgba(7, 32, 36, 0.22)' : 'var(--status-alert-bg)',
                color:
                  activeTab === 'trash' ? 'var(--accent-primary-ink)' : 'var(--status-alert-text)',
              }}
            >
              {trashItems.length}
            </span>
          </button>
        </div>

        <div style={{ flex: '1 1 auto', overflowY: 'auto', paddingInlineEnd: '0.15rem' }}>
          {activeTab === 'notifications' && (
            <section
              id="ecbyts-ntd-panel-notifications"
              role="tabpanel"
              aria-labelledby="ecbyts-ntd-tab-notifications"
              style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {unreadCount === 0
                    ? 'Tudo em dia — nenhuma notificação pendente.'
                    : `${unreadCount} ${unreadCount === 1 ? 'notificação não lida' : 'notificações não lidas'}`}
                </span>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="mark-all-notifications-read"
                  disabled={unreadCount === 0}
                  onClick={onMarkAllNotificationsRead}
                  style={{ minHeight: '44px' }}
                >
                  Marcar todas como lidas
                </button>
              </div>

              {notifications.length === 0 ? (
                <div
                  style={{
                    padding: '1.1rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px dashed var(--border-subtle)',
                    background: 'var(--bg-canvas)',
                    color: 'var(--text-secondary)',
                    fontSize: '0.85rem',
                    textAlign: 'center',
                  }}
                >
                  Sem avisos recentes por enquanto. Validações físicas, selos emitidos e novidades de
                  prêmios aparecerão aqui.
                </div>
              ) : (
                notifications.map((item) => (
                  <article
                    key={item.id}
                    data-ecbyts-notification-id={item.id}
                    data-read={item.read ? 'true' : 'false'}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                      padding: '0.75rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      borderInlineStart: `4px solid ${severityAccentBorder(item.severity)}`,
                      background: item.read ? 'var(--bg-canvas)' : 'var(--bg-surface-elevated)',
                      opacity: item.read ? 0.82 : 1,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        class="status-badge"
                        data-status={severityStatusToken(item.severity)}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {NOTIFICATION_CATEGORY_LABELS_PT_BR[item.category]}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {formatDateTimePtBr(item.createdAtIso)}
                      </span>
                    </div>

                    <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                      {item.titlePtBr}
                    </strong>

                    {item.bodyPtBr.length > 0 && (
                      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        {item.bodyPtBr}
                      </p>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '0.45rem',
                        flexWrap: 'wrap',
                        marginTop: '0.15rem',
                      }}
                    >
                      {item.actionHref && item.actionLabelPtBr && onNavigateRoute && (
                        <button
                          type="button"
                          class="btn btn-sm"
                          onClick={() => {
                            onMarkNotificationRead(item.id);
                            onNavigateRoute(item.actionHref as string);
                            onClose();
                          }}
                          style={{ minHeight: '44px' }}
                        >
                          {item.actionLabelPtBr}
                        </button>
                      )}
                      {!item.read && (
                        <button
                          type="button"
                          class="btn btn-sm"
                          data-ecbyts-action="mark-notification-read"
                          onClick={() => onMarkNotificationRead(item.id)}
                          style={{ minHeight: '44px' }}
                        >
                          Marcar como lida
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>
          )}

          {activeTab === 'whats_new' && (
            <section
              id="ecbyts-ntd-panel-whats-new"
              role="tabpanel"
              aria-labelledby="ecbyts-ntd-tab-whats-new"
              style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
            >
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Melhorias recentes pensadas para deixar seu trabalho em 3D mais rápido, seguro e fácil
                de auditar.
              </p>

              {feedEntries.map((entry) => (
                <article
                  key={entry.id}
                  data-ecbyts-whats-new-id={entry.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                    padding: '0.8rem 0.85rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-surface-elevated)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '0.12rem 0.5rem',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: 'var(--accent-secondary-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      {entry.badgePtBr}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {formatDateOnlyPtBr(entry.publishedDateIso)}
                    </span>
                  </div>

                  <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
                    {entry.titlePtBr}
                  </strong>

                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {entry.summaryPtBr}
                  </p>

                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.78rem',
                      color: 'var(--status-compliant-text)',
                      background: 'var(--status-compliant-bg)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.35rem 0.55rem',
                    }}
                  >
                    Benefício prático: {entry.highlightBenefitPtBr}
                  </p>

                  {entry.actionRoute && entry.actionLabelPtBr && onNavigateRoute && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.15rem' }}>
                      <button
                        type="button"
                        class="btn btn-sm"
                        onClick={() => {
                          onNavigateRoute(entry.actionRoute as string);
                          onClose();
                        }}
                        style={{ minHeight: '44px' }}
                      >
                        {entry.actionLabelPtBr}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}

          {activeTab === 'trash' && (
            <section
              id="ecbyts-ntd-panel-trash"
              role="tabpanel"
              aria-labelledby="ecbyts-ntd-tab-trash"
              style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Itens ficam protegidos por até 30 dias antes da remoção automática.
                </span>
                <button
                  type="button"
                  class="btn btn-sm"
                  data-ecbyts-action="empty-trash"
                  disabled={trashItems.length === 0}
                  onClick={onEmptyTrash}
                  style={{
                    minHeight: '44px',
                    ...(trashItems.length > 0
                      ? {
                          borderColor: 'var(--status-exceeded-border)',
                          color: 'var(--status-exceeded-text)',
                        }
                      : {}),
                  }}
                >
                  Esvaziar lixeira
                </button>
              </div>

              {trashItems.length === 0 ? (
                <div
                  style={{
                    padding: '1.1rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px dashed var(--border-subtle)',
                    background: 'var(--bg-canvas)',
                    color: 'var(--text-secondary)',
                    fontSize: '0.85rem',
                    textAlign: 'center',
                  }}
                >
                  A lixeira está vazia. Quando você remover elementos, amostras, pacotes de regras ou
                  fechar abas, eles aparecerão aqui para restauração rápida.
                </div>
              ) : (
                trashItems.map((item) => (
                  <article
                    key={item.undoId}
                    data-ecbyts-trash-undo-id={item.undoId}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                      padding: '0.75rem 0.85rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface-elevated)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0.1rem 0.48rem',
                          borderRadius: 'var(--radius-pill)',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: 'var(--status-alert-bg)',
                          color: 'var(--status-alert-text)',
                          border: '1px solid var(--status-alert-border)',
                        }}
                      >
                        {TRASH_ENTITY_KIND_LABELS_PT_BR[item.entityKind]}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        Removido em {formatDateTimePtBr(item.deletedAtIso)}
                      </span>
                    </div>

                    <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                      {item.labelPtBr}
                    </strong>

                    <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--text-secondary)' }}>
                      {item.summaryPtBr}
                    </p>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        flexWrap: 'wrap',
                        marginTop: '0.2rem',
                      }}
                    >
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Expira em {formatDateOnlyPtBr(item.expiresAtIso)}
                      </span>
                      <button
                        type="button"
                        class="btn btn-primary btn-sm"
                        data-ecbyts-action="restore-trash-item"
                        onClick={() => onRestoreTrashItem(item.undoId)}
                        style={{ minHeight: '44px' }}
                      >
                        Desfazer / Restaurar
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

export default NotificationsTrashDrawer;
