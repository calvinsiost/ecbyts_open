// AGPL-3.0-only — Contextual FAQ & Plain-Language Glossary Popover Link + Confidentiality Trust Seal (AT-191 / FAQ-SSOT-01).

import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import {
  CONFIDENTIAL_OPEN_SOURCE_TRUST_COPY,
  buildFaqAnchorHref,
  resolveFaqEntryByTermOrAnchor,
  type CanonicalFaqAnchorId,
} from '../domain/faqAndGlossaryEngine.ts';

export interface FaqTermLinkProps {
  readonly termId: CanonicalFaqAnchorId | string;
  readonly label?: string;
  readonly children?: ComponentChildren;
  readonly compact?: boolean;
}

/**
 * Inside `/app`, displays a subtle dotted underline + `?` indicator.
 * Clicking/tapping or hovering shows a 1-sentence plain-language explanation popover
 * WITHOUT leaving or reloading the 3D scene, plus a "Ler no FAQ ↗" link opening `/faq#<anchor>` in a new tab.
 */
export function FaqTermLink({ termId, label, children, compact = false }: FaqTermLinkProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);
  const entry = resolveFaqEntryByTermOrAnchor(termId);
  const loc = entry.localized.pt;
  const href = buildFaqAnchorHref(entry.anchorId, 'pt-BR');

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (ev: MouseEvent): void => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent): void => {
      if (ev.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <span
      ref={wrapRef}
      class="faq-term-inline-wrap"
      data-ecbyts-faq-term={entry.anchorId}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        class="faq-term-trigger-btn"
        data-ecbyts-action={`faq-popover-${entry.anchorId}`}
        aria-expanded={open}
        title={loc.oneLineLaySummary}
        onClick={(ev) => {
          ev.stopPropagation();
          setOpen((prev) => !prev);
        }}
        style={{
          appearance: 'none',
          background: 'transparent',
          border: 'none',
          borderBottom: '1px dotted var(--border-strong, #5ac8c8)',
          color: 'inherit',
          font: 'inherit',
          padding: '0 1px',
          margin: 0,
          cursor: 'help',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          lineHeight: 'inherit',
        }}
      >
        {children ?? <span>{label ?? loc.shortTermLabel}</span>}
        <span
          aria-hidden="true"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: compact ? '13px' : '14px',
            height: compact ? '13px' : '14px',
            borderRadius: '999px',
            fontSize: '0.66rem',
            fontWeight: 700,
            background: 'var(--bg-surface-elevated, rgba(90,200,200,0.16))',
            color: 'var(--accent-primary, #5ac8c8)',
            border: '1px solid var(--border-subtle, rgba(90,200,200,0.35))',
          }}
        >
          ?
        </span>
      </button>

      {open && (
        <span
          role="tooltip"
          class="faq-term-popover-card"
          data-ecbyts-faq-popover={entry.anchorId}
          onClick={(ev) => ev.stopPropagation()}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            insetInlineStart: 0,
            zIndex: 140,
            width: 'min(290px, 82vw)',
            padding: '0.55rem 0.68rem',
            borderRadius: '10px',
            background: 'var(--bg-surface-elevated, #121b24)',
            color: 'var(--text-primary, #eef6f8)',
            border: '1px solid var(--border-strong, #2c4358)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.42)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            fontSize: '0.76rem',
            fontWeight: 400,
            lineHeight: 1.42,
            textAlign: 'left',
            whiteSpace: 'normal',
          }}
        >
          <strong style={{ fontSize: '0.78rem', color: 'var(--accent-primary, #5ac8c8)' }}>
            {loc.shortTermLabel}
          </strong>
          <span style={{ color: 'var(--text-secondary, #cbd8e6)' }}>{loc.oneLineLaySummary}</span>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-ecbyts-faq-external={entry.anchorId}
            style={{
              alignSelf: 'flex-start',
              fontSize: '0.74rem',
              fontWeight: 700,
              color: 'var(--accent-primary, #4ad6a5)',
              textDecoration: 'underline',
            }}
          >
            Ler no FAQ ↗
          </a>
        </span>
      )}
    </span>
  );
}

export interface ConfidentialOpenSourceBadgeProps {
  readonly compact?: boolean;
}

export function ConfidentialOpenSourceBadge({ compact = false }: ConfidentialOpenSourceBadgeProps) {
  const copy = CONFIDENTIAL_OPEN_SOURCE_TRUST_COPY.pt;
  const href = buildFaqAnchorHref('open-source-sigilo', 'pt-BR');
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      class="faq-confidential-app-badge"
      data-ecbyts-trust-badge="open-source-confidential"
      title="O código AGPL-3.0 é apenas a casca auditável; seus dados e projetos são 100% privados e sigilosos."
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: compact ? '2px 7px' : '4px 9px',
        borderRadius: '999px',
        fontSize: compact ? '0.68rem' : '0.72rem',
        fontWeight: 600,
        color: 'var(--status-compliant-text, #8ef0cb)',
        background: 'var(--status-compliant-bg, rgba(24, 136, 99, 0.14))',
        border: '1px solid var(--status-compliant-border, rgba(74, 214, 165, 0.36))',
        textDecoration: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <svg
        width="11"
        height="11"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        aria-hidden="true"
      >
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <span>
        {compact ? 'Dados 100% sigilosos · FAQ ↗' : `${copy.badgeText} → ${copy.ctaLabel} ↗`}
      </span>
    </a>
  );
}
