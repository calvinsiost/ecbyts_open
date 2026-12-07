// AGPL-3.0-only - Lazy-loaded "Convide um amigo" Modal (DEC-60 / DEC-58 / DEC-59 / DEC-31).
// Loaded on demand via lazy() (0 B eager boot cost). User-initiated sharing only; zero automated emails, zero PII.
// ZERO Unicode pictographic emojis, ZERO em/en-dashes, ZERO DOM window globals, ZERO any.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { SupportedLocale } from '../contracts/types.ts';
import {
  FRIEND_INVITE_STORAGE_KEY,
  buildFriendInviteSharePayload,
  incrementFriendInviteCounter,
  parseFriendInviteCounterJson,
  serializeFriendInviteCounterJson,
  type FriendInviteLocalCounter,
  type FriendInviteShareChannel,
  type FriendInviteSurface,
} from '../domain/friendInviteShareEngine.ts';
import { renderQrCodeSvg } from '../domain/qrCodeIso18004Encoder.ts';

export interface InviteFriendModalProps {
  readonly open: boolean;
  readonly locale: SupportedLocale;
  readonly surface: FriendInviteSurface;
  readonly onClose: () => void;
  readonly onFeedback?: (message: string) => void;
}

const MODAL_FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

function readStoredInviteCounter(): FriendInviteLocalCounter {
  try {
    return parseFriendInviteCounterJson(
      globalThis.localStorage?.getItem(FRIEND_INVITE_STORAGE_KEY),
    );
  } catch {
    return parseFriendInviteCounterJson(null);
  }
}

function writeStoredInviteCounter(counter: FriendInviteLocalCounter): void {
  try {
    globalThis.localStorage?.setItem(
      FRIEND_INVITE_STORAGE_KEY,
      serializeFriendInviteCounterJson(counter),
    );
  } catch {
    // ignore storage quota or privacy-mode restrictions
  }
}

function svgToDataUri(svgMarkup: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

async function copyTextSafely(
  text: string,
  inputEl: HTMLInputElement | null,
): Promise<boolean> {
  try {
    if (globalThis.navigator?.clipboard?.writeText) {
      await globalThis.navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    if (inputEl && typeof document !== 'undefined' && typeof document.execCommand === 'function') {
      inputEl.focus();
      inputEl.select();
      return document.execCommand('copy');
    }
  } catch {
    // ignore fallback failure
  }
  return false;
}

export function InviteFriendModal({
  open,
  locale,
  surface,
  onClose,
  onFeedback,
}: InviteFriendModalProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [qrOpen, setQrOpen] = useState<boolean>(false);
  const [counter, setCounter] = useState<FriendInviteLocalCounter>(() => readStoredInviteCounter());

  const panelRef = useRef<HTMLElement | null>(null);
  const copyBtnRef = useRef<HTMLButtonElement | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const payload = useMemo(() => {
    const rawOrigin =
      typeof globalThis.location?.origin === 'string' ? globalThis.location.origin : undefined;
    return buildFriendInviteSharePayload({
      ...(rawOrigin !== undefined ? { origin: rawOrigin } : {}),
      surface,
      locale,
    });
  }, [surface, locale]);

  const qrDataUri = useMemo(() => {
    if (!qrOpen) return '';
    return svgToDataUri(
      renderQrCodeSvg(payload.inviteUrl, {
        sizePx: 148,
        darkColor: '#0b5d46',
        lightColor: '#ffffff',
        ariaLabel: payload.qrSummaryLabel,
      }),
    );
  }, [qrOpen, payload.inviteUrl, payload.qrSummaryLabel]);

  useEffect(() => {
    if (!open) {
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      setCopied(false);
      setStatusMessage('');
      setQrOpen(false);
      return undefined;
    }

    previousFocusRef.current =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setCounter(readStoredInviteCounter());

    const focusTimer = globalThis.setTimeout?.(() => {
      copyBtnRef.current?.focus();
    }, 0);

    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        return;
      }
      if (ev.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(MODAL_FOCUSABLE_SELECTOR),
      );
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = typeof document !== 'undefined' ? document.activeElement : null;
      if (ev.shiftKey) {
        if (active === first || !panel.contains(active)) {
          ev.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        ev.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      if (focusTimer !== undefined) globalThis.clearTimeout?.(focusTimer);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        globalThis.clearTimeout?.(copiedTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  function recordLocalShare(channel: FriendInviteShareChannel): void {
    setCounter((prev) => {
      const next = incrementFriendInviteCounter(prev, channel);
      writeStoredInviteCounter(next);
      return next;
    });
  }

  async function handleCopyLink(): Promise<void> {
    const ok = await copyTextSafely(payload.inviteUrl, linkInputRef.current);
    setCopied(true);
    const msg = ok ? payload.copiedButtonLabel : payload.inviteUrl;
    setStatusMessage(msg);
    recordLocalShare('copy');
    onFeedback?.(`${payload.copiedButtonLabel} ${payload.inviteUrl}`);
    if (copiedTimerRef.current !== null) {
      globalThis.clearTimeout?.(copiedTimerRef.current);
    }
    copiedTimerRef.current = globalThis.setTimeout?.(() => {
      setCopied(false);
    }, 2600) ?? null;
  }

  async function handleNativeShare(): Promise<void> {
    const nav = globalThis.navigator;
    if (nav && typeof nav.share === 'function') {
      try {
        await nav.share({
          title: payload.shareTitle,
          text: payload.shareText,
          url: payload.inviteUrl,
        });
        recordLocalShare('native_share');
        setStatusMessage(payload.copiedButtonLabel);
        onFeedback?.(payload.shareTitle);
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    await handleCopyLink();
  }

  return (
    <div
      class="messenger-share-qr-modal-backdrop ecbt-invite-modal-backdrop"
      data-ecbyts-backdrop="invite-friend"
      onClick={onClose}
    >
      <section
        ref={panelRef}
        class="ecbt-invite-friend-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ecbt-invite-friend-title"
        data-ecbyts-modal="invite-friend"
        data-ecbyts-panel="invite-friend-modal"
        data-invite-surface={payload.surface}
        onClick={(ev) => ev.stopPropagation()}
      >
        <div class="ecbt-invite-modal-head">
          <div class="ecbt-invite-modal-titles">
            <h2 id="ecbt-invite-friend-title" class="ecbt-invite-modal-title">
              {payload.modalTitle}
            </h2>
            <p class="ecbt-invite-modal-subtitle">{payload.modalSubtitle}</p>
          </div>
          <button
            type="button"
            class="messenger-header-icon-btn"
            data-ecbyts-action="invite-friend-close"
            aria-label={payload.closeButtonLabel}
            onClick={onClose}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <ul
          class="ecbt-invite-benefits-grid"
          data-ecbyts-panel="invite-friend-benefits"
          aria-label={payload.modalTitle}
        >
          {payload.benefits.map((item) => (
            <li
              key={item.id}
              class="ecbt-invite-benefit-card"
              data-ecbyts-benefit={item.id}
            >
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
            </li>
          ))}
        </ul>

        <div class="ecbt-invite-link-section">
          <label class="control-label" for="ecbt-invite-friend-url-input">
            {payload.linkLabel}
          </label>
          <div class="ecbt-invite-link-row">
            <input
              ref={linkInputRef}
              id="ecbt-invite-friend-url-input"
              type="text"
              readOnly
              class="text-input ecbt-invite-link-input"
              data-ecbyts-input="invite-friend-url"
              value={payload.inviteUrl}
              onFocus={(ev) => ev.currentTarget.select()}
            />
            <button
              ref={copyBtnRef}
              type="button"
              class="btn btn-primary btn-sm ecbt-invite-copy-btn"
              data-ecbyts-action="invite-friend-copy-link"
              data-copied={copied ? 'true' : 'false'}
              onClick={() => void handleCopyLink()}
            >
              {copied ? payload.copiedButtonLabel : payload.copyButtonLabel}
            </button>
          </div>
          {statusMessage && (
            <div
              class="ecbt-invite-status-ok"
              role="status"
              aria-live="polite"
              data-ecbyts-status="invite-friend-feedback"
            >
              {statusMessage}
            </div>
          )}
        </div>

        <div class="ecbt-invite-actions-row" data-ecbyts-panel="invite-friend-actions">
          <button
            type="button"
            class="btn btn-sm ecbt-invite-share-btn"
            data-ecbyts-action="invite-friend-native-share"
            onClick={() => void handleNativeShare()}
          >
            {payload.nativeShareButtonLabel}
          </button>
          <a
            class="btn btn-sm ecbt-invite-channel-link ecbt-invite-whatsapp-link"
            href={payload.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-ecbyts-action="invite-friend-whatsapp"
            onClick={() => recordLocalShare('whatsapp')}
          >
            {payload.whatsappButtonLabel}
          </a>
          <a
            class="btn btn-sm ecbt-invite-channel-link"
            href={payload.mailtoUrl}
            data-ecbyts-action="invite-friend-email"
            onClick={() => recordLocalShare('mailto')}
          >
            {payload.emailButtonLabel}
          </a>
        </div>

        <div
          class="ecbt-invite-community-box"
          data-ecbyts-panel="invite-friend-whatsapp-group"
        >
          <div class="ecbt-invite-community-copy">
            <strong>{payload.whatsappGroupTitle}</strong>
            <span>{payload.whatsappGroupNote}</span>
          </div>
          <a
            class="btn btn-sm ecbt-invite-whatsapp-group-btn"
            href={payload.whatsappGroupUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-ecbyts-action="invite-friend-whatsapp-group"
          >
            {payload.whatsappGroupButtonLabel}
          </a>
        </div>

        <details
          class="ecbt-invite-qr-details"
          data-ecbyts-panel="invite-friend-qr-details"
          open={qrOpen}
          onToggle={(ev) => setQrOpen((ev.currentTarget as HTMLDetailsElement).open)}
        >
          <summary>{payload.qrSummaryLabel}</summary>
          {qrOpen && qrDataUri && (
            <div class="ecbt-invite-qr-preview">
              <img
                width={148}
                height={148}
                src={qrDataUri}
                alt={payload.qrSummaryLabel}
                data-ecbyts-qr="invite-friend-qr"
              />
              <span class="kpi-meta">{payload.qrCaption}</span>
            </div>
          )}
        </details>

        <footer class="ecbt-invite-modal-foot">
          <p class="ecbt-invite-privacy-note">{payload.privacyNotice}</p>
          {counter.shareCount > 0 && (
            <span
              class="ecbt-invite-counter-note"
              data-ecbyts-counter="invite-friend-local-count"
            >
              {`${counter.shareCount} ${counter.shareCount === 1 ? payload.counterUnitSingular : payload.counterUnitPlural}`}
            </span>
          )}
        </footer>
      </section>
    </div>
  );
}
