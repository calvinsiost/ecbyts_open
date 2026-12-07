// AGPL-3.0-only - Clean-room official Ecbyts 3-wave droplet Preact mark (AT-114e, AT-170, AT-178).

import {
  ECBYTS_BRAND_NAME,
  ECBYTS_DROPLET_GRADIENT_STOPS,
  ECBYTS_DROPLET_OUTER_PATH,
  ECBYTS_DROPLET_VIEWBOX,
  ECBYTS_DROPLET_WAVE_LOWER_PATH,
  ECBYTS_DROPLET_WAVE_MIDDLE_PATH,
  ECBYTS_DROPLET_WAVE_UPPER_PATH,
  ECBYTS_HORIZONTAL_LOCKUP_RATIO,
} from '../domain/brandIdentity.ts';

export interface EcbytsBrandMarkProps {
  readonly size?: number;
  readonly idPrefix?: string;
  readonly className?: string;
  readonly title?: string;
  readonly decorative?: boolean;
  readonly showWordmark?: boolean;
  readonly wordmarkSuffix?: string;
}

export function EcbytsBrandMark(props: EcbytsBrandMarkProps) {
  const height = Math.min(256, Math.max(16, Math.round(props.size ?? 30)));
  const width = height;
  const rawPrefix = (props.idPrefix ?? 'ecbyts-mark').replace(/[^A-Za-z0-9_-]/g, '');
  const prefix = rawPrefix.length > 0 ? rawPrefix : 'ecbyts-mark';
  const gradId = `${prefix}-grad`;
  const clipId = `${prefix}-clip`;
  const showWordmark = props.showWordmark === true;
  const isDecorative = showWordmark ? true : (props.decorative ?? props.title === undefined);
  const label = props.title ?? ECBYTS_BRAND_NAME;

  const dropletSvg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={ECBYTS_DROPLET_VIEWBOX}
      class={showWordmark ? undefined : props.className}
      data-ecbyts-brand-mark="water-drop"
      style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : label}
      aria-hidden={isDecorative ? 'true' : undefined}
      focusable="false"
    >
      {!isDecorative ? <title>{label}</title> : null}
      <defs>
        <linearGradient id={gradId} x1="50%" y1="0%" x2="50%" y2="100%">
          {ECBYTS_DROPLET_GRADIENT_STOPS.map((stop) => (
            <stop key={stop.offset} offset={stop.offset} stop-color={stop.color} />
          ))}
        </linearGradient>
        <clipPath id={clipId}>
          <path d={ECBYTS_DROPLET_OUTER_PATH} />
        </clipPath>
      </defs>
      <path d={ECBYTS_DROPLET_OUTER_PATH} fill={`url(#${gradId})`} />
      <g
        clip-path={`url(#${clipId})`}
        fill="none"
        stroke="#ffffff"
        stroke-linecap="round"
      >
        <path d={ECBYTS_DROPLET_WAVE_UPPER_PATH} stroke-width="3.6" />
        <path d={ECBYTS_DROPLET_WAVE_MIDDLE_PATH} stroke-width="2.5" />
        <path d={ECBYTS_DROPLET_WAVE_LOWER_PATH} stroke-width="1.6" />
      </g>
    </svg>
  );

  if (!showWordmark) {
    return dropletSvg;
  }

  const wordmarkCapPx = Math.max(
    12,
    Math.round((height / ECBYTS_HORIZONTAL_LOCKUP_RATIO) * 10) / 10,
  );
  const gapPx = Math.max(6, Math.round(height * 0.28));

  return (
    <span
      class={props.className}
      data-ecbyts-brand-lockup="horizontal"
      data-ecbyts-lockup-ratio={String(ECBYTS_HORIZONTAL_LOCKUP_RATIO)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: `${gapPx}px`,
        verticalAlign: 'middle',
      }}
    >
      {dropletSvg}
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: `${wordmarkCapPx}px`,
          lineHeight: 1,
          letterSpacing: '-0.025em',
        }}
      >
        {ECBYTS_BRAND_NAME}
        {props.wordmarkSuffix ? ` ${props.wordmarkSuffix}` : ''}
      </span>
    </span>
  );
}
