// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-078).

/**
 * Pure, deterministic WCAG 2.1 AA/AAA accessibility mathematics, verified theme
 * palettes (`dark`, `light`, `high_contrast`), CSS custom-property emitter, and
 * interactive keyboard / field-mobile / RTL interface auditor for ecbyts-zero.
 *
 * Design invariants:
 *  - Zero Node-only imports; runs identically in browsers and Node.js 22+.
 *  - Zero global mutation or `window.*` dependencies.
 *  - Zero `!important` declarations in emitted CSS.
 *  - Exact W3C WCAG 2.1 relative luminance and contrast ratio arithmetic.
 */

export const A11Y_AUDIT_SCHEMA_VERSION = 'ecbt.a11y.wcag21.audit/1.0.0' as const;

export const MIN_MOBILE_TOUCH_TARGET_PX = 44 as const;
export const MIN_DESKTOP_ADVISORY_TARGET_PX = 24 as const;
export const LARGE_TEXT_REGULAR_PT = 18 as const;
export const LARGE_TEXT_BOLD_PT = 14 as const;

const SRGB_LINEAR_THRESHOLD = 0.04045;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_GAMMA_OFFSET = 0.055;
const SRGB_GAMMA_DIVISOR = 1.055;
const SRGB_GAMMA_EXPONENT = 2.4;

const LUMINANCE_WEIGHT_R = 0.2126;
const LUMINANCE_WEIGHT_G = 0.7152;
const LUMINANCE_WEIGHT_B = 0.0722;
const CONTRAST_LUMINANCE_OFFSET = 0.05;

const HEX_COLOR_PATTERN = /^#?(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const RTL_LANGUAGE_SUBTAGS: ReadonlySet<string> = new Set([
  'ar',
  'arc',
  'ckb',
  'dv',
  'fa',
  'ha',
  'he',
  'iw',
  'khw',
  'ks',
  'ku',
  'ps',
  'sd',
  'ug',
  'ur',
  'yi',
]);

const NON_INTERACTIVE_PRESENTATION_ROLES: ReadonlySet<string> = new Set([
  'presentation',
  'none',
]);

export type A11yAuditErrorCode =
  | 'INVALID_HEX_COLOR'
  | 'INVALID_RGB_CHANNEL'
  | 'INVALID_FONT_SIZE'
  | 'UNKNOWN_THEME_ID';

export class A11yAuditError extends Error {
  readonly code: A11yAuditErrorCode;
  readonly details: Readonly<Record<string, unknown>>;

  constructor(
    code: A11yAuditErrorCode,
    message: string,
    details: Readonly<Record<string, unknown>> = {},
  ) {
    super(`${code}: ${message}`);
    this.name = 'A11yAuditError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

export interface RgbTriplet {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface RgbColor extends RgbTriplet {
  readonly hex: string;
}

export type ContrastPairKind = 'normal_text' | 'large_text' | 'ui_component';
export type WcagConformanceLevel = 'AAA' | 'AA' | 'FAIL';

export interface ContrastThresholdSpec {
  readonly aa: number;
  readonly aaa: number;
}

export const WCAG_CONTRAST_THRESHOLDS: Readonly<
  Record<ContrastPairKind, ContrastThresholdSpec>
> = Object.freeze({
  normal_text: Object.freeze({ aa: 4.5, aaa: 7.0 }),
  large_text: Object.freeze({ aa: 3.0, aaa: 4.5 }),
  ui_component: Object.freeze({ aa: 3.0, aaa: 4.5 }),
});

export interface ContrastPairInput {
  readonly foreground: string;
  readonly background: string;
  readonly kind?: ContrastPairKind | undefined;
  readonly pairId?: string | undefined;
  readonly label?: string | undefined;
  readonly fontSizePt?: number | undefined;
  readonly isBold?: boolean | undefined;
}

export interface ContrastPairEvaluation {
  readonly pairId: string;
  readonly label: string;
  readonly foregroundHex: string;
  readonly backgroundHex: string;
  readonly foregroundLuminance: number;
  readonly backgroundLuminance: number;
  readonly contrastRatio: number;
  readonly contrastRatioRounded: number;
  readonly kind: ContrastPairKind;
  readonly requiredAaRatio: number;
  readonly requiredAaaRatio: number;
  readonly passesAa: boolean;
  readonly passesAaa: boolean;
  readonly level: WcagConformanceLevel;
}

export const ECBYTS_THEME_IDS = ['dark', 'light', 'high_contrast'] as const;
export type EcbytsThemeId = (typeof ECBYTS_THEME_IDS)[number];

export interface ThemeColorTokens {
  readonly bgCanvas: string;
  readonly bgSurface: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly accentPrimary: string;
  readonly accentOnPrimary: string;
  readonly statusCompliantFg: string;
  readonly statusAlertFg: string;
  readonly statusExceededFg: string;
  readonly focusRing: string;
}

export interface EcbytsThemePalette {
  readonly id: EcbytsThemeId;
  readonly label: string;
  readonly targetWcagLevel: 'AA' | 'AAA';
  readonly colorScheme: 'dark' | 'light';
  readonly tokens: ThemeColorTokens;
}

export interface AuditableThemePaletteInput {
  readonly id: string;
  readonly targetWcagLevel?: 'AA' | 'AAA' | undefined;
  readonly tokens: ThemeColorTokens;
}

export interface ThemePaletteAuditFailure {
  readonly pairId: string;
  readonly label: string;
  readonly kind: ContrastPairKind;
  readonly foregroundHex: string;
  readonly backgroundHex: string;
  readonly contrastRatio: number;
  readonly requiredRatio: number;
  readonly targetLevel: 'AA' | 'AAA';
}

export interface ThemePaletteWcagAuditReport {
  readonly themeId: string;
  readonly targetLevel: 'AA' | 'AAA';
  readonly passesAa: boolean;
  readonly passesAaa: boolean;
  readonly passesTargetLevel: boolean;
  readonly minimumTextContrastRatio: number;
  readonly minimumUiContrastRatio: number;
  readonly minimumOverallContrastRatio: number;
  readonly evaluatedPairs: readonly ContrastPairEvaluation[];
  readonly aaFailures: readonly ThemePaletteAuditFailure[];
  readonly aaaFailures: readonly ThemePaletteAuditFailure[];
}

export interface DocumentLandmarksSnapshot {
  readonly hasMain: boolean;
  readonly hasNav: boolean;
  readonly hasHeader: boolean;
  readonly singleH1: boolean;
}

export type InteractiveControlRole =
  | 'button'
  | 'input'
  | 'textbox'
  | 'combobox'
  | 'checkbox'
  | 'radio'
  | 'switch'
  | 'slider'
  | 'tab'
  | 'link'
  | 'menuitem'
  | 'listbox'
  | (string & {});

export interface InteractiveControlSnapshot {
  readonly id: string;
  readonly role: InteractiveControlRole;
  readonly accessibleName?: string | null | undefined;
  readonly tabIndex: number;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly hasVisibleFocusIndicator: boolean;
  readonly isMobileViewport: boolean;
  readonly disabled?: boolean | undefined;
}

export type DocumentDirection = 'ltr' | 'rtl';

export interface UiAccessibilityAuditInput {
  readonly landmarks: DocumentLandmarksSnapshot;
  readonly controls: readonly InteractiveControlSnapshot[];
  readonly rtlLocaleActive: boolean;
  readonly documentDir: DocumentDirection;
  readonly localeCode?: string | undefined;
}

export type BlockingA11yViolationCode =
  | 'MISSING_ACCESSIBLE_NAME'
  | 'POSITIVE_TABINDEX_FORBIDDEN'
  | 'MISSING_FOCUS_INDICATOR'
  | 'TOUCH_TARGET_TOO_SMALL'
  | 'RTL_DIR_MISMATCH'
  | 'MISSING_MAIN_LANDMARK'
  | 'MISSING_SINGLE_H1';

export type A11yAdvisoryCode =
  | 'MISSING_NAV_LANDMARK'
  | 'MISSING_HEADER_LANDMARK'
  | 'DESKTOP_TARGET_BELOW_24PX'
  | 'DUPLICATE_CONTROL_ID'
  | 'UNEXPECTED_RTL_DIR_FOR_LTR_LOCALE';

export interface AccessibilityViolation {
  readonly code: BlockingA11yViolationCode;
  readonly severity: 'blocking';
  readonly wcagCriterion: string;
  readonly targetId: string;
  readonly message: string;
  readonly remediation: string;
}

export interface AccessibilityAdvisory {
  readonly code: A11yAdvisoryCode;
  readonly severity: 'advisory';
  readonly wcagCriterion: string;
  readonly targetId: string;
  readonly message: string;
  readonly remediation: string;
}

export interface AccessibilityAuditSummary {
  readonly totalControlsAudited: number;
  readonly mobileControlsAudited: number;
  readonly blockingCount: number;
  readonly advisoryCount: number;
  readonly documentDir: DocumentDirection;
  readonly rtlLocaleActive: boolean;
}

export interface AccessibilityAuditReport {
  readonly schemaVersion: typeof A11Y_AUDIT_SCHEMA_VERSION;
  readonly passedWcagAa: boolean;
  readonly score0To100: number;
  readonly blockingViolations: readonly AccessibilityViolation[];
  readonly advisories: readonly AccessibilityAdvisory[];
  readonly summary: AccessibilityAuditSummary;
}

/**
 * Official verified ecbyts-zero theme palettes.
 *  - `dark` and `light` satisfy 100% WCAG 2.1 AA across all text (>= 4.5:1)
 *    and UI / focus component pairs (>= 3.0:1).
 *  - `high_contrast` satisfies 100% WCAG 2.1 AAA (>= 7.0:1 across all pairs).
 */
export const ECBYTS_THEME_PALETTES: Readonly<
  Record<EcbytsThemeId, EcbytsThemePalette>
> = Object.freeze({
  dark: Object.freeze<EcbytsThemePalette>({
    id: 'dark',
    label: 'Ecbyts Dark (WCAG 2.1 AA)',
    targetWcagLevel: 'AA',
    colorScheme: 'dark',
    tokens: Object.freeze<ThemeColorTokens>({
      bgCanvas: '#0B1120',
      bgSurface: '#162033',
      textPrimary: '#F1F5F9',
      textSecondary: '#CBD5E1',
      accentPrimary: '#38BDF8',
      accentOnPrimary: '#041524',
      statusCompliantFg: '#4ADE80',
      statusAlertFg: '#FBBF24',
      statusExceededFg: '#FCA5A5',
      focusRing: '#7DD3FC',
    }),
  }),
  light: Object.freeze<EcbytsThemePalette>({
    id: 'light',
    label: 'Ecbyts Light (WCAG 2.1 AA)',
    targetWcagLevel: 'AA',
    colorScheme: 'light',
    tokens: Object.freeze<ThemeColorTokens>({
      bgCanvas: '#F1F5F9',
      bgSurface: '#FFFFFF',
      textPrimary: '#0F172A',
      textSecondary: '#334155',
      accentPrimary: '#0369A1',
      accentOnPrimary: '#FFFFFF',
      statusCompliantFg: '#166534',
      statusAlertFg: '#92400E',
      statusExceededFg: '#B91C1C',
      focusRing: '#1D4ED8',
    }),
  }),
  high_contrast: Object.freeze<EcbytsThemePalette>({
    id: 'high_contrast',
    label: 'Ecbyts High Contrast (WCAG 2.1 AAA)',
    targetWcagLevel: 'AAA',
    colorScheme: 'dark',
    tokens: Object.freeze<ThemeColorTokens>({
      bgCanvas: '#000000',
      bgSurface: '#0A0A0A',
      textPrimary: '#FFFFFF',
      textSecondary: '#E5E7EB',
      accentPrimary: '#7DD3FC',
      accentOnPrimary: '#000000',
      statusCompliantFg: '#86EFAC',
      statusAlertFg: '#FDE047',
      statusExceededFg: '#FECACA',
      focusRing: '#FACC15',
    }),
  }),
});

interface PaletteContrastPairDescriptor {
  readonly pairId: string;
  readonly label: string;
  readonly foregroundToken: keyof ThemeColorTokens;
  readonly backgroundToken: keyof ThemeColorTokens;
  readonly kind: ContrastPairKind;
}

const CANONICAL_PALETTE_AUDIT_PAIRS: readonly PaletteContrastPairDescriptor[] =
  Object.freeze([
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'textPrimary_on_bgCanvas',
      label: 'Primary text on canvas background',
      foregroundToken: 'textPrimary',
      backgroundToken: 'bgCanvas',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'textPrimary_on_bgSurface',
      label: 'Primary text on surface background',
      foregroundToken: 'textPrimary',
      backgroundToken: 'bgSurface',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'textSecondary_on_bgCanvas',
      label: 'Secondary text on canvas background',
      foregroundToken: 'textSecondary',
      backgroundToken: 'bgCanvas',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'textSecondary_on_bgSurface',
      label: 'Secondary text on surface background',
      foregroundToken: 'textSecondary',
      backgroundToken: 'bgSurface',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'accentOnPrimary_on_accentPrimary',
      label: 'Foreground text on primary accent control',
      foregroundToken: 'accentOnPrimary',
      backgroundToken: 'accentPrimary',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusCompliantFg_on_bgCanvas',
      label: 'Compliant status label on canvas background',
      foregroundToken: 'statusCompliantFg',
      backgroundToken: 'bgCanvas',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusCompliantFg_on_bgSurface',
      label: 'Compliant status label on surface background',
      foregroundToken: 'statusCompliantFg',
      backgroundToken: 'bgSurface',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusAlertFg_on_bgCanvas',
      label: 'Alert status label on canvas background',
      foregroundToken: 'statusAlertFg',
      backgroundToken: 'bgCanvas',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusAlertFg_on_bgSurface',
      label: 'Alert status label on surface background',
      foregroundToken: 'statusAlertFg',
      backgroundToken: 'bgSurface',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusExceededFg_on_bgCanvas',
      label: 'Exceeded status label on canvas background',
      foregroundToken: 'statusExceededFg',
      backgroundToken: 'bgCanvas',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'statusExceededFg_on_bgSurface',
      label: 'Exceeded status label on surface background',
      foregroundToken: 'statusExceededFg',
      backgroundToken: 'bgSurface',
      kind: 'normal_text',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'accentPrimary_on_bgCanvas',
      label: 'Primary accent component on canvas background',
      foregroundToken: 'accentPrimary',
      backgroundToken: 'bgCanvas',
      kind: 'ui_component',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'accentPrimary_on_bgSurface',
      label: 'Primary accent component on surface background',
      foregroundToken: 'accentPrimary',
      backgroundToken: 'bgSurface',
      kind: 'ui_component',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'focusRing_on_bgCanvas',
      label: 'Focus indicator ring on canvas background',
      foregroundToken: 'focusRing',
      backgroundToken: 'bgCanvas',
      kind: 'ui_component',
    }),
    Object.freeze<PaletteContrastPairDescriptor>({
      pairId: 'focusRing_on_bgSurface',
      label: 'Focus indicator ring on surface background',
      foregroundToken: 'focusRing',
      backgroundToken: 'bgSurface',
      kind: 'ui_component',
    }),
  ]);

const BLOCKING_PENALTIES: Readonly<Record<BlockingA11yViolationCode, number>> =
  Object.freeze({
    MISSING_ACCESSIBLE_NAME: 15,
    POSITIVE_TABINDEX_FORBIDDEN: 12,
    MISSING_FOCUS_INDICATOR: 15,
    TOUCH_TARGET_TOO_SMALL: 12,
    RTL_DIR_MISMATCH: 18,
    MISSING_MAIN_LANDMARK: 15,
    MISSING_SINGLE_H1: 10,
  });

const ADVISORY_PENALTIES: Readonly<Record<A11yAdvisoryCode, number>> =
  Object.freeze({
    MISSING_NAV_LANDMARK: 4,
    MISSING_HEADER_LANDMARK: 4,
    DESKTOP_TARGET_BELOW_24PX: 3,
    DUPLICATE_CONTROL_ID: 5,
    UNEXPECTED_RTL_DIR_FOR_LTR_LOCALE: 4,
  });

function assertValidRgbChannel(name: 'r' | 'g' | 'b', value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 255) {
    throw new A11yAuditError(
      'INVALID_RGB_CHANNEL',
      `RGB channel "${name}" must be a finite number in [0, 255].`,
      { channel: name, value },
    );
  }
  return value;
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

function isKnownThemeId(value: string): value is EcbytsThemeId {
  return value === 'dark' || value === 'light' || value === 'high_contrast';
}

/**
 * Parses a 3-digit or 6-digit hexadecimal sRGB color string (`#RGB`, `#RRGGBB`,
 * `RGB`, or `RRGGBB`) into validated 8-bit integer RGB channels and canonical
 * uppercase `#RRGGBB` notation.
 */
export function parseHexColorRgb(hexInput: string): RgbColor {
  if (typeof hexInput !== 'string') {
    throw new A11yAuditError(
      'INVALID_HEX_COLOR',
      'Hex color input must be a string.',
      { receivedType: typeof hexInput },
    );
  }

  const trimmed = hexInput.trim();
  if (!HEX_COLOR_PATTERN.test(trimmed)) {
    throw new A11yAuditError(
      'INVALID_HEX_COLOR',
      `Invalid sRGB hex color "${hexInput}". Expected #RGB or #RRGGBB.`,
      { hexInput },
    );
  }

  const raw = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  let expanded: string;
  if (raw.length === 3) {
    const c0 = raw.charAt(0);
    const c1 = raw.charAt(1);
    const c2 = raw.charAt(2);
    expanded = `${c0}${c0}${c1}${c1}${c2}${c2}`.toUpperCase();
  } else {
    expanded = raw.toUpperCase();
  }

  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);

  return Object.freeze({
    r,
    g,
    b,
    hex: `#${expanded}`,
  });
}

/**
 * Converts a normalized sRGB channel value (`c` in `[0, 1]`) to linear light
 * intensity using the W3C WCAG 2.1 sRGB transfer threshold (`0.04045`).
 */
export function linearizeSrgbChannel(normalizedChannel: number): number {
  if (normalizedChannel <= SRGB_LINEAR_THRESHOLD) {
    return normalizedChannel / SRGB_LINEAR_DIVISOR;
  }
  return Math.pow(
    (normalizedChannel + SRGB_GAMMA_OFFSET) / SRGB_GAMMA_DIVISOR,
    SRGB_GAMMA_EXPONENT,
  );
}

/**
 * Computes W3C WCAG 2.1 relative luminance `L` in `[0, 1]`:
 * `L = 0.2126 * R_lin + 0.7152 * G_lin + 0.0722 * B_lin`.
 */
export function computeRelativeLuminance(color: string | RgbTriplet): number {
  const rgb: RgbTriplet = typeof color === 'string' ? parseHexColorRgb(color) : color;
  const r = assertValidRgbChannel('r', rgb.r);
  const g = assertValidRgbChannel('g', rgb.g);
  const b = assertValidRgbChannel('b', rgb.b);

  if (r === 0 && g === 0 && b === 0) {
    return 0;
  }
  if (r === 255 && g === 255 && b === 255) {
    return 1;
  }

  const rLin = linearizeSrgbChannel(r / 255);
  const gLin = linearizeSrgbChannel(g / 255);
  const bLin = linearizeSrgbChannel(b / 255);

  const luminance =
    LUMINANCE_WEIGHT_R * rLin +
    LUMINANCE_WEIGHT_G * gLin +
    LUMINANCE_WEIGHT_B * bLin;

  return Math.min(1, Math.max(0, luminance));
}

/**
 * Computes W3C WCAG 2.1 contrast ratio `CR = (L1 + 0.05) / (L2 + 0.05)` where
 * `L1 >= L2`. Result is always in `[1, 21]` and symmetric with respect to
 * foreground/background order.
 */
export function computeWcagContrastRatio(
  foreground: string | RgbTriplet,
  background: string | RgbTriplet,
): number {
  const lumA = computeRelativeLuminance(foreground);
  const lumB = computeRelativeLuminance(background);

  if (lumA === lumB) {
    return 1;
  }

  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);

  if (lighter === 1 && darker === 0) {
    return 21;
  }

  return (lighter + CONTRAST_LUMINANCE_OFFSET) / (darker + CONTRAST_LUMINANCE_OFFSET);
}

/**
 * Determines whether typographic metrics satisfy W3C WCAG 2.1 "large scale" text
 * (`>= 18pt` regular or `>= 14pt` bold).
 */
export function isLargeTextTypography(
  fontSizePt: number,
  isBold = false,
): boolean {
  if (typeof fontSizePt !== 'number' || !Number.isFinite(fontSizePt) || fontSizePt <= 0) {
    throw new A11yAuditError(
      'INVALID_FONT_SIZE',
      'Font size in points must be a positive finite number.',
      { fontSizePt },
    );
  }
  return fontSizePt >= LARGE_TEXT_REGULAR_PT || (isBold && fontSizePt >= LARGE_TEXT_BOLD_PT);
}

/**
 * Evaluates a foreground/background hex pair against W3C WCAG 2.1 AA and AAA
 * contrast thresholds without upward rounding of borderline failures.
 */
export function evaluateContrastPair(
  input: ContrastPairInput,
): ContrastPairEvaluation {
  const fg = parseHexColorRgb(input.foreground);
  const bg = parseHexColorRgb(input.background);

  let resolvedKind: ContrastPairKind;
  if (input.kind !== undefined) {
    resolvedKind = input.kind;
  } else if (input.fontSizePt !== undefined) {
    resolvedKind = isLargeTextTypography(input.fontSizePt, Boolean(input.isBold))
      ? 'large_text'
      : 'normal_text';
  } else {
    resolvedKind = 'normal_text';
  }

  const thresholds = WCAG_CONTRAST_THRESHOLDS[resolvedKind];
  const foregroundLuminance = computeRelativeLuminance(fg);
  const backgroundLuminance = computeRelativeLuminance(bg);
  const contrastRatio = computeWcagContrastRatio(fg, bg);

  const passesAa = contrastRatio >= thresholds.aa;
  const passesAaa = contrastRatio >= thresholds.aaa;
  const level: WcagConformanceLevel = passesAaa ? 'AAA' : passesAa ? 'AA' : 'FAIL';

  return Object.freeze({
    pairId: input.pairId ?? `${fg.hex}_on_${bg.hex}`,
    label: input.label ?? `${fg.hex} on ${bg.hex}`,
    foregroundHex: fg.hex,
    backgroundHex: bg.hex,
    foregroundLuminance,
    backgroundLuminance,
    contrastRatio,
    contrastRatioRounded: roundToTwoDecimals(contrastRatio),
    kind: resolvedKind,
    requiredAaRatio: thresholds.aa,
    requiredAaaRatio: thresholds.aaa,
    passesAa,
    passesAaa,
    level,
  });
}

/**
 * Audits all canonical semantic foreground/background and focus pairs of a
 * built-in or custom theme palette against WCAG 2.1 AA and AAA thresholds.
 */
export function auditThemePaletteWcag(
  paletteOrThemeId: EcbytsThemeId | AuditableThemePaletteInput,
): ThemePaletteWcagAuditReport {
  let themeId: string;
  let targetLevel: 'AA' | 'AAA';
  let tokens: ThemeColorTokens;

  if (typeof paletteOrThemeId === 'string') {
    if (!isKnownThemeId(paletteOrThemeId)) {
      throw new A11yAuditError(
        'UNKNOWN_THEME_ID',
        `Unknown ecbyts theme id "${String(paletteOrThemeId)}".`,
        { themeId: paletteOrThemeId, allowedThemes: ECBYTS_THEME_IDS },
      );
    }
    const builtin = ECBYTS_THEME_PALETTES[paletteOrThemeId];
    themeId = builtin.id;
    targetLevel = builtin.targetWcagLevel;
    tokens = builtin.tokens;
  } else {
    themeId = paletteOrThemeId.id;
    targetLevel = paletteOrThemeId.targetWcagLevel ?? 'AA';
    tokens = paletteOrThemeId.tokens;
  }

  const evaluatedPairs: ContrastPairEvaluation[] = [];
  const aaFailures: ThemePaletteAuditFailure[] = [];
  const aaaFailures: ThemePaletteAuditFailure[] = [];

  let minimumTextContrastRatio = Number.POSITIVE_INFINITY;
  let minimumUiContrastRatio = Number.POSITIVE_INFINITY;
  let minimumOverallContrastRatio = Number.POSITIVE_INFINITY;

  for (const descriptor of CANONICAL_PALETTE_AUDIT_PAIRS) {
    const evaluation = evaluateContrastPair({
      pairId: descriptor.pairId,
      label: descriptor.label,
      foreground: tokens[descriptor.foregroundToken],
      background: tokens[descriptor.backgroundToken],
      kind: descriptor.kind,
    });

    evaluatedPairs.push(evaluation);

    if (evaluation.contrastRatio < minimumOverallContrastRatio) {
      minimumOverallContrastRatio = evaluation.contrastRatio;
    }
    if (descriptor.kind === 'ui_component') {
      if (evaluation.contrastRatio < minimumUiContrastRatio) {
        minimumUiContrastRatio = evaluation.contrastRatio;
      }
    } else if (evaluation.contrastRatio < minimumTextContrastRatio) {
      minimumTextContrastRatio = evaluation.contrastRatio;
    }

    if (!evaluation.passesAa) {
      aaFailures.push(
        Object.freeze<ThemePaletteAuditFailure>({
          pairId: evaluation.pairId,
          label: evaluation.label,
          kind: evaluation.kind,
          foregroundHex: evaluation.foregroundHex,
          backgroundHex: evaluation.backgroundHex,
          contrastRatio: evaluation.contrastRatio,
          requiredRatio: evaluation.requiredAaRatio,
          targetLevel: 'AA',
        }),
      );
    }

    if (!evaluation.passesAaa) {
      aaaFailures.push(
        Object.freeze<ThemePaletteAuditFailure>({
          pairId: evaluation.pairId,
          label: evaluation.label,
          kind: evaluation.kind,
          foregroundHex: evaluation.foregroundHex,
          backgroundHex: evaluation.backgroundHex,
          contrastRatio: evaluation.contrastRatio,
          requiredRatio: evaluation.requiredAaaRatio,
          targetLevel: 'AAA',
        }),
      );
    }
  }

  const passesAa = aaFailures.length === 0;
  const passesAaa = aaaFailures.length === 0;
  const passesTargetLevel = targetLevel === 'AAA' ? passesAaa : passesAa;

  return Object.freeze({
    themeId,
    targetLevel,
    passesAa,
    passesAaa,
    passesTargetLevel,
    minimumTextContrastRatio,
    minimumUiContrastRatio,
    minimumOverallContrastRatio,
    evaluatedPairs: Object.freeze(evaluatedPairs),
    aaFailures: Object.freeze(aaFailures),
    aaaFailures: Object.freeze(aaaFailures),
  });
}

/**
 * Emits a deterministic CSS stylesheet block defining `--ecbt-*` design tokens,
 * visible keyboard focus styling, and `@media (prefers-reduced-motion: reduce)`
 * motion suppression (strictly without `!important`).
 */
export function generateThemeCssVariables(
  themeId: EcbytsThemeId,
): string {
  if (!isKnownThemeId(themeId)) {
    throw new A11yAuditError(
      'UNKNOWN_THEME_ID',
      `Unknown ecbyts theme id "${String(themeId)}".`,
      { themeId, allowedThemes: ECBYTS_THEME_IDS },
    );
  }

  const palette = ECBYTS_THEME_PALETTES[themeId];
  const tokens = palette.tokens;

  const bgCanvas = parseHexColorRgb(tokens.bgCanvas).hex;
  const bgSurface = parseHexColorRgb(tokens.bgSurface).hex;
  const textPrimary = parseHexColorRgb(tokens.textPrimary).hex;
  const textSecondary = parseHexColorRgb(tokens.textSecondary).hex;
  const accentPrimary = parseHexColorRgb(tokens.accentPrimary).hex;
  const accentOnPrimary = parseHexColorRgb(tokens.accentOnPrimary).hex;
  const statusCompliantFg = parseHexColorRgb(tokens.statusCompliantFg).hex;
  const statusAlertFg = parseHexColorRgb(tokens.statusAlertFg).hex;
  const statusExceededFg = parseHexColorRgb(tokens.statusExceededFg).hex;
  const focusRing = parseHexColorRgb(tokens.focusRing).hex;

  const focusWidth = palette.id === 'high_contrast' ? '3px' : '2px';
  const selector = `[data-ecbt-theme="${palette.id}"]`;

  const lines: readonly string[] = [
    `${selector} {`,
    `  color-scheme: ${palette.colorScheme};`,
    `  --ecbt-bg-canvas: ${bgCanvas};`,
    `  --ecbt-bg-surface: ${bgSurface};`,
    `  --ecbt-text-primary: ${textPrimary};`,
    `  --ecbt-text-secondary: ${textSecondary};`,
    `  --ecbt-accent-primary: ${accentPrimary};`,
    `  --ecbt-accent-on-primary: ${accentOnPrimary};`,
    `  --ecbt-status-compliant-fg: ${statusCompliantFg};`,
    `  --ecbt-status-alert-fg: ${statusAlertFg};`,
    `  --ecbt-status-exceeded-fg: ${statusExceededFg};`,
    `  --ecbt-focus-ring: ${focusRing};`,
    `  --ecbt-focus-ring-width: ${focusWidth};`,
    `  --ecbt-focus-ring-offset: 2px;`,
    `  --ecbt-touch-target-min: ${MIN_MOBILE_TOUCH_TARGET_PX}px;`,
    `  --ecbt-motion-duration-fast: 120ms;`,
    `  --ecbt-motion-duration-base: 200ms;`,
    `  --ecbt-motion-easing: cubic-bezier(0.2, 0, 0, 1);`,
    `}`,
    ``,
    `${selector} :focus-visible {`,
    `  outline: var(--ecbt-focus-ring-width) solid var(--ecbt-focus-ring);`,
    `  outline-offset: var(--ecbt-focus-ring-offset);`,
    `}`,
    ``,
    `@media (prefers-reduced-motion: reduce) {`,
    `  ${selector} {`,
    `    --ecbt-motion-duration-fast: 0ms;`,
    `    --ecbt-motion-duration-base: 0ms;`,
    `    scroll-behavior: auto;`,
    `  }`,
    ``,
    `  ${selector} *,`,
    `  ${selector} *::before,`,
    `  ${selector} *::after {`,
    `    animation-duration: 0.01ms;`,
    `    animation-iteration-count: 1;`,
    `    transition-duration: 0.01ms;`,
    `  }`,
    `}`,
  ];

  return `${lines.join('\n')}\n`;
}

/**
 * Returns `true` when a BCP 47 locale tag (e.g. `ar-SA`, `he-IL`, `fa`) uses a
 * right-to-left primary writing direction.
 */
export function isRtlLocale(localeTag: string): boolean {
  const normalized = localeTag.trim().toLowerCase();
  if (normalized.length === 0) {
    return false;
  }
  const primarySubtag = normalized.split(/[-_]/)[0];
  if (primarySubtag === undefined) {
    return false;
  }
  return RTL_LANGUAGE_SUBTAGS.has(primarySubtag);
}

/**
 * Audits an interface snapshot for WCAG 2.1 AA structural landmarks, keyboard
 * focus order and visibility, accessible names, field-mobile touch target
 * ergonomics (`>= 44x44 px`), and RTL document direction parity.
 */
export function auditInterfaceAccessibilitySnapshot(
  input: UiAccessibilityAuditInput,
): AccessibilityAuditReport {
  const blockingViolations: AccessibilityViolation[] = [];
  const advisories: AccessibilityAdvisory[] = [];

  if (!input.landmarks.hasMain) {
    blockingViolations.push(
      Object.freeze<AccessibilityViolation>({
        code: 'MISSING_MAIN_LANDMARK',
        severity: 'blocking',
        wcagCriterion: 'WCAG 2.1 SC 1.3.1 / 2.4.1',
        targetId: 'document:landmarks',
        message: 'Document is missing a <main> landmark region.',
        remediation: 'Wrap the primary workspace content in a single <main> element.',
      }),
    );
  }

  if (!input.landmarks.singleH1) {
    blockingViolations.push(
      Object.freeze<AccessibilityViolation>({
        code: 'MISSING_SINGLE_H1',
        severity: 'blocking',
        wcagCriterion: 'WCAG 2.1 SC 1.3.1 / 2.4.6',
        targetId: 'document:heading',
        message: 'Document must expose exactly one top-level <h1> heading.',
        remediation: 'Provide a single descriptive <h1> heading for the active view.',
      }),
    );
  }

  if (!input.landmarks.hasNav) {
    advisories.push(
      Object.freeze<AccessibilityAdvisory>({
        code: 'MISSING_NAV_LANDMARK',
        severity: 'advisory',
        wcagCriterion: 'WCAG 2.1 SC 1.3.1',
        targetId: 'document:landmarks',
        message: 'Document has no <nav> landmark for primary navigation.',
        remediation: 'Wrap primary navigation controls inside a labelled <nav> landmark.',
      }),
    );
  }

  if (!input.landmarks.hasHeader) {
    advisories.push(
      Object.freeze<AccessibilityAdvisory>({
        code: 'MISSING_HEADER_LANDMARK',
        severity: 'advisory',
        wcagCriterion: 'WCAG 2.1 SC 1.3.1',
        targetId: 'document:landmarks',
        message: 'Document has no top-level <header> banner landmark.',
        remediation: 'Place global application bar controls inside a <header> landmark.',
      }),
    );
  }

  if (input.rtlLocaleActive && input.documentDir !== 'rtl') {
    const localeLabel = input.localeCode ? ` (${input.localeCode})` : '';
    blockingViolations.push(
      Object.freeze<AccessibilityViolation>({
        code: 'RTL_DIR_MISMATCH',
        severity: 'blocking',
        wcagCriterion: 'WCAG 2.1 SC 1.3.2',
        targetId: 'document:dir',
        message: `RTL locale is active${localeLabel} but documentDir is "${input.documentDir}" instead of "rtl".`,
        remediation: 'Synchronize <html dir="rtl"> whenever an RTL locale is active.',
      }),
    );
  } else if (!input.rtlLocaleActive && input.documentDir === 'rtl') {
    advisories.push(
      Object.freeze<AccessibilityAdvisory>({
        code: 'UNEXPECTED_RTL_DIR_FOR_LTR_LOCALE',
        severity: 'advisory',
        wcagCriterion: 'WCAG 2.1 SC 1.3.2',
        targetId: 'document:dir',
        message: 'Document direction is "rtl" while rtlLocaleActive is false.',
        remediation: 'Set documentDir to "ltr" for left-to-right locales.',
      }),
    );
  }

  const seenControlIds = new Set<string>();
  let mobileControlsAudited = 0;

  for (let index = 0; index < input.controls.length; index += 1) {
    const control = input.controls[index];
    if (control === undefined) {
      continue;
    }

    const controlId =
      control.id.trim().length > 0 ? control.id.trim() : `control#${index}`;

    if (control.id.trim().length > 0) {
      if (seenControlIds.has(controlId)) {
        advisories.push(
          Object.freeze<AccessibilityAdvisory>({
            code: 'DUPLICATE_CONTROL_ID',
            severity: 'advisory',
            wcagCriterion: 'WCAG 2.1 SC 4.1.2',
            targetId: controlId,
            message: `Duplicate interactive control id "${controlId}" detected.`,
            remediation: 'Assign unique stable IDs so ARIA relationships resolve unambiguously.',
          }),
        );
      } else {
        seenControlIds.add(controlId);
      }
    }

    if (control.isMobileViewport) {
      mobileControlsAudited += 1;
    }

    const normalizedRole = control.role.trim().toLowerCase();
    const isPresentation = NON_INTERACTIVE_PRESENTATION_ROLES.has(normalizedRole);
    const isDisabled = control.disabled === true;

    if (!isPresentation) {
      const nameTrimmed =
        typeof control.accessibleName === 'string'
          ? control.accessibleName.trim()
          : '';
      if (nameTrimmed.length === 0) {
        blockingViolations.push(
          Object.freeze<AccessibilityViolation>({
            code: 'MISSING_ACCESSIBLE_NAME',
            severity: 'blocking',
            wcagCriterion: 'WCAG 2.1 SC 4.1.2',
            targetId: controlId,
            message: `Interactive control "${controlId}" (role="${control.role}") is missing an accessibleName.`,
            remediation:
              'Provide visible label text, associated <label>, or aria-label / aria-labelledby.',
          }),
        );
      }
    }

    if (!Number.isFinite(control.tabIndex) || control.tabIndex > 0) {
      blockingViolations.push(
        Object.freeze<AccessibilityViolation>({
          code: 'POSITIVE_TABINDEX_FORBIDDEN',
          severity: 'blocking',
          wcagCriterion: 'WCAG 2.1 SC 2.4.3',
          targetId: controlId,
          message: `Control "${controlId}" uses tabIndex=${String(control.tabIndex)}, disrupting natural DOM focus order.`,
          remediation:
            'Use DOM order with tabIndex=0 for focusable controls or tabIndex=-1 for roving focus.',
        }),
      );
    }

    if (!isDisabled && !control.hasVisibleFocusIndicator) {
      blockingViolations.push(
        Object.freeze<AccessibilityViolation>({
          code: 'MISSING_FOCUS_INDICATOR',
          severity: 'blocking',
          wcagCriterion: 'WCAG 2.1 SC 2.4.7',
          targetId: controlId,
          message: `Control "${controlId}" lacks a visible keyboard focus indicator.`,
          remediation:
            'Apply a high-contrast :focus-visible outline using --ecbt-focus-ring.',
        }),
      );
    }

    if (!isDisabled) {
      const widthValid = Number.isFinite(control.widthPx) && control.widthPx >= 0;
      const heightValid = Number.isFinite(control.heightPx) && control.heightPx >= 0;

      if (control.isMobileViewport) {
        if (
          !widthValid ||
          !heightValid ||
          control.widthPx < MIN_MOBILE_TOUCH_TARGET_PX ||
          control.heightPx < MIN_MOBILE_TOUCH_TARGET_PX
        ) {
          blockingViolations.push(
            Object.freeze<AccessibilityViolation>({
              code: 'TOUCH_TARGET_TOO_SMALL',
              severity: 'blocking',
              wcagCriterion: 'WCAG 2.1 SC 2.5.5 (Field Mobile >= 44x44 px)',
              targetId: controlId,
              message: `Mobile control "${controlId}" measures ${String(control.widthPx)}x${String(control.heightPx)} px, below the 44x44 px field touch minimum.`,
              remediation:
                'Expand interactive touch hitbox to at least 44x44 px for gloved/tablet field operation.',
            }),
          );
        }
      } else if (
        !widthValid ||
        !heightValid ||
        control.widthPx < MIN_DESKTOP_ADVISORY_TARGET_PX ||
        control.heightPx < MIN_DESKTOP_ADVISORY_TARGET_PX
      ) {
        advisories.push(
          Object.freeze<AccessibilityAdvisory>({
            code: 'DESKTOP_TARGET_BELOW_24PX',
            severity: 'advisory',
            wcagCriterion: 'WCAG 2.2 SC 2.5.8 (Advisory >= 24x24 px)',
            targetId: controlId,
            message: `Desktop control "${controlId}" measures ${String(control.widthPx)}x${String(control.heightPx)} px, below recommended 24x24 px pointer target.`,
            remediation:
              'Increase target padding or control dimensions to at least 24x24 px.',
          }),
        );
      }
    }
  }

  let penalty = 0;
  for (const violation of blockingViolations) {
    penalty += BLOCKING_PENALTIES[violation.code];
  }
  for (const advisory of advisories) {
    penalty += ADVISORY_PENALTIES[advisory.code];
  }

  const score0To100 = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const passedWcagAa = blockingViolations.length === 0;

  return Object.freeze({
    schemaVersion: A11Y_AUDIT_SCHEMA_VERSION,
    passedWcagAa,
    score0To100,
    blockingViolations: Object.freeze(blockingViolations),
    advisories: Object.freeze(advisories),
    summary: Object.freeze({
      totalControlsAudited: input.controls.length,
      mobileControlsAudited,
      blockingCount: blockingViolations.length,
      advisoryCount: advisories.length,
      documentDir: input.documentDir,
      rtlLocaleActive: input.rtlLocaleActive,
    }),
  });
}
