// AGPL-3.0-only — Clean-room AT-168 Cartographic Figure Factory, Campaign Multi-Point Log Chart & <LQ Table, PDF X-Anchor Extractor, Universal CSM & PDCA 5W2H Action Plan Engine.

import type {
  AnalyticalObservation,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';
import { ECBYTS_BRAND_FONTS, ECBYTS_BRAND_PALETTE } from './brandIdentity.ts';
import { isSha256Hex64 } from './cryptoCanonicalCore.ts';
import { evaluatePhysicalInvariantsL1, jcsCanonicalize } from './custodyV2.ts';

export const FIGURE_FACTORY_CSM_PDCA_SCHEMA_VERSION = 'ecbt.figure-csm-pdca/1.0.0' as const;

// ---------------------------------------------------------------------------
// Shared Pure Helpers: XML Escaping, Synchronous FIPS 180-4 SHA-256 & Numbers
// ---------------------------------------------------------------------------

const XML_ESCAPE_MAP: Readonly<Record<string, string>> = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

const STRIP_XML_CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Escapes arbitrary text for safe XML/SVG text nodes and attribute values,
 * stripping disallowed ASCII control characters.
 */
export function escapeXml(raw: string): string {
  const cleaned = String(raw).replace(STRIP_XML_CONTROL_CHARS_RE, '');
  return cleaned.replace(/[&<>"']/g, (ch) => XML_ESCAPE_MAP[ch] ?? ch);
}

function generateFirstNPrimes(count: number): readonly number[] {
  const primes: number[] = [];
  let candidate = 2;
  while (primes.length < count) {
    let prime = true;
    const limit = Math.floor(Math.sqrt(candidate));
    for (let divisor = 2; divisor <= limit; divisor += 1) {
      if (candidate % divisor === 0) {
        prime = false;
        break;
      }
    }
    if (prime) {
      primes.push(candidate);
    }
    candidate += 1;
  }
  return primes;
}

const FIRST_64_PRIMES = generateFirstNPrimes(64);
const SHA256_H0 = new Uint32Array(
  FIRST_64_PRIMES.slice(0, 8).map((p) => Math.floor((Math.sqrt(p) % 1) * 0x100000000) >>> 0),
);
const SHA256_K = new Uint32Array(
  FIRST_64_PRIMES.map((p) => Math.floor((Math.cbrt(p) % 1) * 0x100000000) >>> 0),
);
const SHARED_UTF8_ENCODER = new TextEncoder();

function rotr32(word: number, bits: number): number {
  return ((word >>> bits) | (word << (32 - bits))) >>> 0;
}

/**
 * Pure Web-standard synchronous FIPS 180-4 SHA-256 digest (lowercase 64-hex).
 * Derived directly from prime root constants with zero external dependencies.
 */
export function sha256HexSync(inputUtf8: string): string {
  const bytes = SHARED_UTF8_ENCODER.encode(inputUtf8);
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const bitLength = BigInt(bytes.length) * 8n;
  view.setUint32(paddedLength - 8, Number((bitLength >> 32n) & 0xffffffffn), false);
  view.setUint32(paddedLength - 4, Number(bitLength & 0xffffffffn), false);

  let h0 = SHA256_H0[0] ?? 0;
  let h1 = SHA256_H0[1] ?? 0;
  let h2 = SHA256_H0[2] ?? 0;
  let h3 = SHA256_H0[3] ?? 0;
  let h4 = SHA256_H0[4] ?? 0;
  let h5 = SHA256_H0[5] ?? 0;
  let h6 = SHA256_H0[6] ?? 0;
  let h7 = SHA256_H0[7] ?? 0;

  const schedule = new Uint32Array(64);

  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      schedule[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = schedule[i - 15] ?? 0;
      const w2 = schedule[i - 2] ?? 0;
      const s0 = (rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3)) >>> 0;
      const s1 = (rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10)) >>> 0;
      schedule[i] = ((schedule[i - 16] ?? 0) + s0 + (schedule[i - 7] ?? 0) + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const capS1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
      const choice = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + capS1 + choice + (SHA256_K[i] ?? 0) + (schedule[i] ?? 0)) >>> 0;
      const capS0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
      const majority = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (capS0 + majority) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

function fmtSvgNum(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const rounded = Number(value.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function formatNumericDisplay(value: number, decimalSeparator: ',' | '.' = ','): string {
  if (!Number.isFinite(value)) {
    return '-';
  }
  const abs = Math.abs(value);
  let text: string;
  if (abs === 0) {
    text = '0';
  } else if (abs >= 1000) {
    text = value.toFixed(0);
  } else if (abs >= 10) {
    text = Number(value.toFixed(1)).toString();
  } else if (abs >= 0.01) {
    text = Number(value.toFixed(3)).toString();
  } else {
    text = value.toExponential(2);
  }
  return decimalSeparator === ',' ? text.replace('.', ',') : text;
}

function formatCensoredLiteral(limitValue: number, decimalSeparator: ',' | '.' = ','): string {
  return `<${formatNumericDisplay(limitValue, decimalSeparator)}`;
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  return `${text.slice(0, Math.max(1, maxChars - 1))}…`;
}

function stripDiacriticsLower(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isValidIsoDateString(value: string): boolean {
  if (typeof value !== 'string' || value.trim().length < 8) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

// ---------------------------------------------------------------------------
// Official Cartographic Brand Palette & Paper Geometry Constants
// ---------------------------------------------------------------------------

export const CARTOGRAPHIC_FIGURE_PALETTE = Object.freeze({
  primaryBright: ECBYTS_BRAND_PALETTE.azulEcbytsBright, // #2E6FB7
  primaryDeep: ECBYTS_BRAND_PALETTE.azulEcbyts, // #184791
  accentAqua: ECBYTS_BRAND_PALETTE.verdeAgua, // #4AD6A5
  accentGold: ECBYTS_BRAND_PALETTE.ouro, // #E8C46A
  accentCoral: ECBYTS_BRAND_PALETTE.coral, // #C85A5A
  inkGraphite: ECBYTS_BRAND_PALETTE.grafite, // #1C2127
  gridLight: '#E8ECF1',
  gridContrast: '#CBD5E1',
  panelSurface: '#F4F7FA',
  borderSubtle: '#C9D6E8',
  paperWhite: ECBYTS_BRAND_PALETTE.white, // #FFFFFF
} as const);

export type CartographicFigureKind =
  | 'map_plate'
  | 'chart_log'
  | 'table_transposed'
  | 'csm_diagram'
  | 'section_plate';

export type CartographicPaperSize = 'A4_LANDSCAPE' | 'A4_PORTRAIT' | 'A3_LANDSCAPE';

export type CartographicNorthType = 'grid_north' | 'true_north';

export const STANDARD_SCALE_DENOMINATORS = Object.freeze([
  100, 250, 500, 1000, 2500, 5000, 10000,
] as const);

export type StandardScaleDenominator = (typeof STANDARD_SCALE_DENOMINATORS)[number];

export interface PaperDimensionSpec {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly viewBoxWidth: number;
  readonly viewBoxHeight: number;
  readonly orientation: 'landscape' | 'portrait';
}

export const CARTOGRAPHIC_PAPER_DIMENSIONS: Readonly<
  Record<CartographicPaperSize, PaperDimensionSpec>
> = Object.freeze({
  A4_LANDSCAPE: Object.freeze({
    widthMm: 297,
    heightMm: 210,
    viewBoxWidth: 1188,
    viewBoxHeight: 840,
    orientation: 'landscape',
  }),
  A4_PORTRAIT: Object.freeze({
    widthMm: 210,
    heightMm: 297,
    viewBoxWidth: 840,
    viewBoxHeight: 1188,
    orientation: 'portrait',
  }),
  A3_LANDSCAPE: Object.freeze({
    widthMm: 420,
    heightMm: 297,
    viewBoxWidth: 1680,
    viewBoxHeight: 1188,
    orientation: 'landscape',
  }),
});

export const DEFAULT_HUMAN_JUDGMENT_DISCLAIMER =
  'Apoio técnico computacional — validação sujeita ao julgamento do Responsável Técnico habilitado.' as const;

// ---------------------------------------------------------------------------
// 2. Campaign Multi-Point Log-Scale Chart & <LQ Transposed Table
// ---------------------------------------------------------------------------

export type CampaignChartScaleMode = 'linear' | 'log10';

export const LOG10_FLOOR_CONCENTRATION = 1e-4 as const;

export interface CampaignComparisonOptions {
  readonly parameterKey?: string;
  readonly scaleMode: CampaignChartScaleMode;
  readonly thresholdValue?: number;
  readonly thresholdUnit?: string;
  readonly chartWidthPx?: number;
  readonly chartHeightPx?: number;
  readonly decimalSeparator?: ',' | '.';
}

export interface CampaignSeriesPoint {
  readonly observationId: string;
  readonly stationId: string;
  readonly stationLabel: string;
  readonly campaignCode: string;
  readonly sampledAtIso: string;
  readonly timestampMs: number;
  readonly parameterKey: string;
  readonly concentration: number;
  readonly unit: string;
  readonly isBelowLq: boolean;
  readonly literalDisplay: string;
  readonly lqLabel: string | null;
  readonly yPlottedValue: number;
  readonly yScaledValue: number;
  readonly exceedsThreshold: boolean;
  readonly elevatedLqWarning: boolean;
}

export interface CampaignStationSeries {
  readonly seriesId: string;
  readonly stationId: string;
  readonly stationLabel: string;
  readonly parameterKey: string;
  readonly unit: string;
  readonly colorHex: string;
  readonly points: readonly CampaignSeriesPoint[];
}

export interface TransposedCampaignColumn {
  readonly columnKey: string;
  readonly stationId: string;
  readonly stationLabel: string;
  readonly campaignCode: string;
  readonly headerLabel: string;
}

export interface TransposedTableCell {
  readonly columnKey: string;
  readonly observationId: string | null;
  readonly rawConcentration: number | null;
  readonly unit: string | null;
  readonly isBelowLq: boolean;
  readonly literalValue: string;
  readonly displayValue: string;
  readonly exceedsThreshold: boolean;
  readonly elevatedLqWarning: boolean;
}

export interface TransposedParameterRow {
  readonly parameterKey: string;
  readonly unit: string;
  readonly exceedanceCount: number;
  readonly belowLqCount: number;
  readonly cells: readonly TransposedTableCell[];
}

export interface TransposedComparisonTable {
  readonly columns: readonly TransposedCampaignColumn[];
  readonly rows: readonly TransposedParameterRow[];
}

export interface CampaignComparisonView {
  readonly scaleMode: CampaignChartScaleMode;
  readonly activeParameterKey: string | null;
  readonly activeUnit: string | null;
  readonly thresholdValue: number | null;
  readonly thresholdUnit: string | null;
  readonly totalInputObservations: number;
  readonly plottedObservationsCount: number;
  readonly omittedReadingsCount: number;
  readonly omissionWarning: string | null;
  readonly omissionReasons: readonly string[];
  readonly series: readonly CampaignStationSeries[];
  readonly transposedTable: TransposedComparisonTable;
  readonly chartSvg: string;
}

const STATION_SERIES_COLORS: readonly string[] = Object.freeze([
  CARTOGRAPHIC_FIGURE_PALETTE.primaryBright,
  CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep,
  CARTOGRAPHIC_FIGURE_PALETTE.accentAqua,
  CARTOGRAPHIC_FIGURE_PALETTE.accentGold,
  CARTOGRAPHIC_FIGURE_PALETTE.accentCoral,
  ECBYTS_BRAND_PALETTE.tealPetroleum,
]);

export function computeLog10ScaleValue(concentration: number): number {
  return Math.log10(Math.max(concentration, LOG10_FLOOR_CONCENTRATION));
}

function renderCampaignChartInnerSvg(params: {
  readonly series: readonly CampaignStationSeries[];
  readonly scaleMode: CampaignChartScaleMode;
  readonly activeUnit: string | null;
  readonly thresholdValue: number | null;
  readonly thresholdUnit: string | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly decimalSeparator: ',' | '.';
  readonly omissionWarning: string | null;
}): string {
  const {
    series,
    scaleMode,
    activeUnit,
    thresholdValue,
    thresholdUnit,
    x,
    y,
    width,
    height,
    title,
    decimalSeparator,
    omissionWarning,
  } = params;

  const padLeft = 74;
  const padRight = 24;
  const padTop = 44;
  const padBottom = omissionWarning !== null ? 74 : 56;
  const plotX = x + padLeft;
  const plotY = y + padTop;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(90, height - padTop - padBottom);

  const allPoints: CampaignSeriesPoint[] = [];
  for (const s of series) {
    for (const pt of s.points) {
      allPoints.push(pt);
    }
  }

  const lines: string[] = [];
  lines.push(
    `<rect x="${fmtSvgNum(x)}" y="${fmtSvgNum(y)}" width="${fmtSvgNum(width)}" height="${fmtSvgNum(height)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + 14)}" y="${fmtSvgNum(y + 22)}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="13" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(title)}</text>`,
  );

  const modeBadge = scaleMode === 'log10' ? 'Escala Log10' : 'Escala Linear';
  lines.push(
    `<text x="${fmtSvgNum(x + width - 14)}" y="${fmtSvgNum(y + 22)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(modeBadge)}${activeUnit ? ` (${escapeXml(activeUnit)})` : ''}</text>`,
  );

  lines.push(
    `<rect x="${fmtSvgNum(plotX)}" y="${fmtSvgNum(plotY)}" width="${fmtSvgNum(plotW)}" height="${fmtSvgNum(plotH)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );

  if (allPoints.length === 0) {
    lines.push(
      `<text x="${fmtSvgNum(plotX + plotW / 2)}" y="${fmtSvgNum(plotY + plotH / 2)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="12" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Sem leituras analíticas compatíveis para o gráfico.</text>`,
    );
    if (omissionWarning !== null) {
      lines.push(
        `<text x="${fmtSvgNum(x + 14)}" y="${fmtSvgNum(y + height - 10)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}">${escapeXml(truncateText(omissionWarning, 110))}</text>`,
      );
    }
    return lines.join('');
  }

  let minTs = Number.POSITIVE_INFINITY;
  let maxTs = Number.NEGATIVE_INFINITY;
  let minYVal = Number.POSITIVE_INFINITY;
  let maxYVal = Number.NEGATIVE_INFINITY;

  for (const pt of allPoints) {
    if (pt.timestampMs < minTs) minTs = pt.timestampMs;
    if (pt.timestampMs > maxTs) maxTs = pt.timestampMs;
    if (pt.yScaledValue < minYVal) minYVal = pt.yScaledValue;
    if (pt.yScaledValue > maxYVal) maxYVal = pt.yScaledValue;
  }

  const thresholdScaled =
    thresholdValue !== null && Number.isFinite(thresholdValue) && thresholdValue > 0
      ? scaleMode === 'log10'
        ? computeLog10ScaleValue(thresholdValue)
        : thresholdValue
      : null;

  if (thresholdScaled !== null) {
    if (thresholdScaled < minYVal) minYVal = thresholdScaled;
    if (thresholdScaled > maxYVal) maxYVal = thresholdScaled;
  }

  if (scaleMode === 'log10') {
    minYVal = Math.floor(minYVal - 0.2);
    maxYVal = Math.ceil(maxYVal + 0.2);
    if (minYVal === maxYVal) {
      minYVal -= 1;
      maxYVal += 1;
    }
  } else {
    minYVal = Math.min(0, minYVal);
    maxYVal = maxYVal <= minYVal ? minYVal + 10 : maxYVal * 1.12;
  }

  const tsSpan = maxTs > minTs ? maxTs - minTs : 86_400_000;
  const mapX = (ts: number): number => {
    if (maxTs === minTs) {
      return plotX + plotW / 2;
    }
    return plotX + 18 + ((ts - minTs) / tsSpan) * (plotW - 36);
  };
  const mapY = (scaled: number): number => {
    const ratio = (scaled - minYVal) / (maxYVal - minYVal);
    return plotY + plotH - ratio * plotH;
  };

  // Y gridlines and labels
  if (scaleMode === 'log10') {
    const startExp = Math.floor(minYVal);
    const endExp = Math.ceil(maxYVal);
    for (let exp = startExp; exp <= endExp; exp += 1) {
      const py = mapY(exp);
      if (py < plotY - 1 || py > plotY + plotH + 1) continue;
      const tickVal = Math.pow(10, exp);
      lines.push(
        `<line x1="${fmtSvgNum(plotX)}" y1="${fmtSvgNum(py)}" x2="${fmtSvgNum(plotX + plotW)}" y2="${fmtSvgNum(py)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridLight}" stroke-width="1"/>`,
      );
      lines.push(
        `<text x="${fmtSvgNum(plotX - 8)}" y="${fmtSvgNum(py + 3.5)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(formatNumericDisplay(tickVal, decimalSeparator))}</text>`,
      );
    }
  } else {
    const tickCount = 5;
    for (let t = 0; t <= tickCount; t += 1) {
      const val = minYVal + ((maxYVal - minYVal) * t) / tickCount;
      const py = mapY(val);
      lines.push(
        `<line x1="${fmtSvgNum(plotX)}" y1="${fmtSvgNum(py)}" x2="${fmtSvgNum(plotX + plotW)}" y2="${fmtSvgNum(py)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridLight}" stroke-width="1"/>`,
      );
      lines.push(
        `<text x="${fmtSvgNum(plotX - 8)}" y="${fmtSvgNum(py + 3.5)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(formatNumericDisplay(val, decimalSeparator))}</text>`,
      );
    }
  }

  // X ticks (distinct dates, up to 6)
  const uniqueTimestamps = [...new Set(allPoints.map((p) => p.timestampMs))].sort((a, b) => a - b);
  const stride = Math.max(1, Math.ceil(uniqueTimestamps.length / 6));
  for (let i = 0; i < uniqueTimestamps.length; i += stride) {
    const ts = uniqueTimestamps[i];
    if (ts === undefined) continue;
    const px = mapX(ts);
    const dateLabel = new Date(ts).toISOString().slice(0, 10);
    lines.push(
      `<line x1="${fmtSvgNum(px)}" y1="${fmtSvgNum(plotY)}" x2="${fmtSvgNum(px)}" y2="${fmtSvgNum(plotY + plotH)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridLight}" stroke-width="1" stroke-dasharray="2 3"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(px)}" y="${fmtSvgNum(plotY + plotH + 15)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(dateLabel)}</text>`,
    );
  }

  // Regulatory / target threshold line
  if (thresholdScaled !== null && thresholdValue !== null) {
    const ty = mapY(thresholdScaled);
    const unitTag = thresholdUnit ?? activeUnit ?? '';
    const limitLabel = `Limite: ${formatNumericDisplay(thresholdValue, decimalSeparator)}${unitTag ? ` ${unitTag}` : ''}`;
    lines.push(
      `<line data-role="threshold-line" x1="${fmtSvgNum(plotX)}" y1="${fmtSvgNum(ty)}" x2="${fmtSvgNum(plotX + plotW)}" y2="${fmtSvgNum(ty)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="1.8" stroke-dasharray="6 4"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(plotX + plotW - 6)}" y="${fmtSvgNum(Math.max(plotY + 12, ty - 5))}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}">${escapeXml(limitLabel)}</text>`,
    );
  }

  // Multi-station lines and markers
  for (const s of series) {
    if (s.points.length >= 2) {
      const coords = s.points
        .map((pt) => `${fmtSvgNum(mapX(pt.timestampMs))},${fmtSvgNum(mapY(pt.yScaledValue))}`)
        .join(' ');
      lines.push(
        `<polyline data-series="${escapeXml(s.seriesId)}" fill="none" stroke="${s.colorHex}" stroke-width="2" points="${coords}"/>`,
      );
    }

    for (const pt of s.points) {
      const cx = mapX(pt.timestampMs);
      const cy = mapY(pt.yScaledValue);
      if (pt.isBelowLq) {
        // Hollow marker + literal <LQ label (never silently zeroed)
        lines.push(
          `<circle data-censored="true" data-obs="${escapeXml(pt.observationId)}" cx="${fmtSvgNum(cx)}" cy="${fmtSvgNum(cy)}" r="4.8" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${s.colorHex}" stroke-width="2.2"/>`,
        );
        lines.push(
          `<text x="${fmtSvgNum(cx + 7)}" y="${fmtSvgNum(cy - 6)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="8.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(`${pt.literalDisplay} <LQ`)}</text>`,
        );
      } else {
        if (pt.exceedsThreshold) {
          lines.push(
            `<circle data-exceedance="true" cx="${fmtSvgNum(cx)}" cy="${fmtSvgNum(cy)}" r="7" fill="none" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="1.6"/>`,
          );
        }
        lines.push(
          `<circle data-censored="false" data-obs="${escapeXml(pt.observationId)}" cx="${fmtSvgNum(cx)}" cy="${fmtSvgNum(cy)}" r="4.2" fill="${s.colorHex}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke-width="1.2"/>`,
        );
      }
    }
  }

  // Axes frame
  lines.push(
    `<polyline fill="none" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1.4" points="${fmtSvgNum(plotX)},${fmtSvgNum(plotY)} ${fmtSvgNum(plotX)},${fmtSvgNum(plotY + plotH)} ${fmtSvgNum(plotX + plotW)},${fmtSvgNum(plotY + plotH)}"/>`,
  );

  // Compact inline legend
  let legendX = plotX;
  const legendY = plotY + plotH + 34;
  for (const s of series.slice(0, 5)) {
    const labelText = truncateText(s.stationLabel, 18);
    lines.push(
      `<line x1="${fmtSvgNum(legendX)}" y1="${fmtSvgNum(legendY - 3)}" x2="${fmtSvgNum(legendX + 14)}" y2="${fmtSvgNum(legendY - 3)}" stroke="${s.colorHex}" stroke-width="2.2"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(legendX + 18)}" y="${fmtSvgNum(legendY)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(labelText)}</text>`,
    );
    legendX += Math.min(148, 36 + labelText.length * 5.6);
    if (legendX > plotX + plotW - 95) break;
  }

  // Hollow marker legend symbol for <LQ
  const lqLegendX = Math.max(plotX, plotX + plotW - 92);
  lines.push(
    `<circle cx="${fmtSvgNum(lqLegendX)}" cy="${fmtSvgNum(legendY - 3)}" r="4" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}" stroke-width="1.8"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(lqLegendX + 8)}" y="${fmtSvgNum(legendY)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="9" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">&lt;LQ (censurado)</text>`,
  );

  if (omissionWarning !== null) {
    lines.push(
      `<text x="${fmtSvgNum(plotX)}" y="${fmtSvgNum(y + height - 10)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="9.5" font-weight="600" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}">${escapeXml(truncateText(omissionWarning, 118))}</text>`,
    );
  }

  return lines.join('');
}

export function buildCampaignComparisonView(
  snapshot: TwinProjectSnapshot,
  options: CampaignComparisonOptions,
): CampaignComparisonView {
  const decimalSeparator: ',' | '.' = options.decimalSeparator ?? ',';
  const requestedParam =
    typeof options.parameterKey === 'string' && options.parameterKey.trim().length > 0
      ? options.parameterKey.trim()
      : null;
  const thresholdValue =
    typeof options.thresholdValue === 'number' &&
    Number.isFinite(options.thresholdValue) &&
    options.thresholdValue > 0
      ? options.thresholdValue
      : null;
  const thresholdUnit =
    typeof options.thresholdUnit === 'string' && options.thresholdUnit.trim().length > 0
      ? options.thresholdUnit.trim()
      : null;

  const elementById = new Map<string, TwinElement>();
  for (const el of snapshot.elements) {
    elementById.set(el.id, el);
  }

  const validObservations: AnalyticalObservation[] = [];
  let droppedInvalidCount = 0;
  let filteredByParamCount = 0;
  let filteredByUnitCount = 0;

  for (const obs of snapshot.observations) {
    const ts = Date.parse(obs.sampledAtIso);
    const invalidConc = !Number.isFinite(obs.concentration) || obs.concentration < 0;
    const invalidCensored = obs.belowDetectionLimit === true && obs.concentration <= 0;
    if (!Number.isFinite(ts) || invalidConc || invalidCensored) {
      droppedInvalidCount += 1;
      continue;
    }
    validObservations.push(obs);
  }

  const paramMatchedObservations =
    requestedParam !== null
      ? validObservations.filter((obs) => {
          if (obs.substanceKey === requestedParam) {
            return true;
          }
          filteredByParamCount += 1;
          return false;
        })
      : validObservations;

  // Determine active chart unit (prefer thresholdUnit, else dominant unit among matched observations)
  let activeUnit: string | null = thresholdUnit;
  if (activeUnit === null && paramMatchedObservations.length > 0) {
    const unitCounts = new Map<string, number>();
    for (const obs of paramMatchedObservations) {
      unitCounts.set(obs.unit, (unitCounts.get(obs.unit) ?? 0) + 1);
    }
    let bestUnit: string | null = null;
    let bestCount = -1;
    for (const [unit, count] of [...unitCounts.entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      if (count > bestCount) {
        bestCount = count;
        bestUnit = unit;
      }
    }
    activeUnit = bestUnit;
  }

  const chartObservations = paramMatchedObservations.filter((obs) => {
    if (activeUnit !== null && obs.unit !== activeUnit) {
      filteredByUnitCount += 1;
      return false;
    }
    return true;
  });

  // Determine whether chart has multiple parameters (when parameterKey omitted)
  const chartParamKeys = [...new Set(chartObservations.map((o) => o.substanceKey))].sort();
  const multiParamOnChart = chartParamKeys.length > 1;

  // Group into multi-station series sorted chronologically
  const seriesBuckets = new Map<string, AnalyticalObservation[]>();
  for (const obs of chartObservations) {
    const bucketKey = multiParamOnChart ? `${obs.elementId}::${obs.substanceKey}` : obs.elementId;
    const list = seriesBuckets.get(bucketKey);
    if (list === undefined) {
      seriesBuckets.set(bucketKey, [obs]);
    } else {
      list.push(obs);
    }
  }

  const sortedBucketKeys = [...seriesBuckets.keys()].sort((a, b) => a.localeCompare(b));
  const seriesList: CampaignStationSeries[] = [];

  for (let idx = 0; idx < sortedBucketKeys.length; idx += 1) {
    const bucketKey = sortedBucketKeys[idx];
    if (bucketKey === undefined) continue;
    const items = seriesBuckets.get(bucketKey);
    if (items === undefined || items.length === 0) continue;

    items.sort((left, right) => {
      const diff = Date.parse(left.sampledAtIso) - Date.parse(right.sampledAtIso);
      return diff !== 0 ? diff : left.id.localeCompare(right.id);
    });

    const first = items[0];
    if (first === undefined) continue;
    const el = elementById.get(first.elementId);
    const baseStationLabel = el?.label ?? first.elementId;
    const stationLabel = multiParamOnChart
      ? `${baseStationLabel} (${first.substanceKey})`
      : baseStationLabel;
    const colorHex =
      STATION_SERIES_COLORS[idx % STATION_SERIES_COLORS.length] ??
      CARTOGRAPHIC_FIGURE_PALETTE.primaryBright;

    const points: CampaignSeriesPoint[] = items.map((obs) => {
      const isBelowLq = obs.belowDetectionLimit === true;
      const yPlottedValue = obs.concentration; // Censored points stay at reporting limit, NEVER zeroed
      const yScaledValue =
        options.scaleMode === 'log10' ? computeLog10ScaleValue(yPlottedValue) : yPlottedValue;
      const literalDisplay = isBelowLq
        ? formatCensoredLiteral(obs.concentration, decimalSeparator)
        : formatNumericDisplay(obs.concentration, decimalSeparator);
      const exceedsThreshold =
        !isBelowLq && thresholdValue !== null && obs.concentration > thresholdValue;
      const elevatedLqWarning =
        isBelowLq && thresholdValue !== null && obs.concentration > thresholdValue;

      return Object.freeze({
        observationId: obs.id,
        stationId: obs.elementId,
        stationLabel: baseStationLabel,
        campaignCode: obs.campaignCode,
        sampledAtIso: obs.sampledAtIso,
        timestampMs: Date.parse(obs.sampledAtIso),
        parameterKey: obs.substanceKey,
        concentration: obs.concentration,
        unit: obs.unit,
        isBelowLq,
        literalDisplay,
        lqLabel: isBelowLq ? '<LQ' : null,
        yPlottedValue,
        yScaledValue,
        exceedsThreshold,
        elevatedLqWarning,
      });
    });

    seriesList.push(
      Object.freeze({
        seriesId: bucketKey,
        stationId: first.elementId,
        stationLabel,
        parameterKey: first.substanceKey,
        unit: first.unit,
        colorHex,
        points: Object.freeze(points),
      }),
    );
  }

  // Build Transposed Table (rows: parameter x columns: station|campaign)
  const tableObservations = paramMatchedObservations;
  const columnMetaMap = new Map<
    string,
    {
      stationId: string;
      stationLabel: string;
      campaignCode: string;
      earliestTs: number;
    }
  >();
  for (const obs of tableObservations) {
    const colKey = `${obs.elementId}|${obs.campaignCode}`;
    const ts = Date.parse(obs.sampledAtIso);
    const existing = columnMetaMap.get(colKey);
    if (existing === undefined) {
      const stationLabel = elementById.get(obs.elementId)?.label ?? obs.elementId;
      columnMetaMap.set(colKey, {
        stationId: obs.elementId,
        stationLabel,
        campaignCode: obs.campaignCode,
        earliestTs: ts,
      });
    } else if (ts < existing.earliestTs) {
      existing.earliestTs = ts;
    }
  }

  const columns: TransposedCampaignColumn[] = [...columnMetaMap.entries()]
    .sort((a, b) => {
      const timeDiff = a[1].earliestTs - b[1].earliestTs;
      if (timeDiff !== 0) return timeDiff;
      const campDiff = a[1].campaignCode.localeCompare(b[1].campaignCode);
      if (campDiff !== 0) return campDiff;
      return a[1].stationId.localeCompare(b[1].stationId);
    })
    .map(([columnKey, meta]) =>
      Object.freeze({
        columnKey,
        stationId: meta.stationId,
        stationLabel: meta.stationLabel,
        campaignCode: meta.campaignCode,
        headerLabel: `${meta.stationLabel} | ${meta.campaignCode}`,
      }),
    );

  const obsByParamAndCol = new Map<string, Map<string, AnalyticalObservation>>();
  const paramUnitMap = new Map<string, string>();
  for (const obs of tableObservations) {
    let colMap = obsByParamAndCol.get(obs.substanceKey);
    if (colMap === undefined) {
      colMap = new Map<string, AnalyticalObservation>();
      obsByParamAndCol.set(obs.substanceKey, colMap);
    }
    const colKey = `${obs.elementId}|${obs.campaignCode}`;
    const prev = colMap.get(colKey);
    if (prev === undefined || Date.parse(obs.sampledAtIso) >= Date.parse(prev.sampledAtIso)) {
      colMap.set(colKey, obs);
    }
    if (!paramUnitMap.has(obs.substanceKey)) {
      paramUnitMap.set(obs.substanceKey, obs.unit);
    }
  }

  const sortedParamKeys = [...obsByParamAndCol.keys()].sort((a, b) => a.localeCompare(b));
  const rows: TransposedParameterRow[] = sortedParamKeys.map((paramKey) => {
    const colMap = obsByParamAndCol.get(paramKey);
    const rowUnit = paramUnitMap.get(paramKey) ?? '';
    let exceedanceCount = 0;
    let belowLqCount = 0;

    const cells: TransposedTableCell[] = columns.map((col) => {
      const obs = colMap?.get(col.columnKey);
      if (obs === undefined) {
        return Object.freeze({
          columnKey: col.columnKey,
          observationId: null,
          rawConcentration: null,
          unit: null,
          isBelowLq: false,
          literalValue: '—',
          displayValue: '—',
          exceedsThreshold: false,
          elevatedLqWarning: false,
        });
      }

      const isBelowLq = obs.belowDetectionLimit === true;
      const unitMatchesThreshold = thresholdUnit === null || obs.unit === thresholdUnit;
      const exceedsThreshold =
        !isBelowLq &&
        thresholdValue !== null &&
        unitMatchesThreshold &&
        obs.concentration > thresholdValue;
      const elevatedLqWarning =
        isBelowLq &&
        thresholdValue !== null &&
        unitMatchesThreshold &&
        obs.concentration > thresholdValue;

      if (exceedsThreshold) exceedanceCount += 1;
      if (isBelowLq) belowLqCount += 1;

      const literalValue = isBelowLq
        ? formatCensoredLiteral(obs.concentration, decimalSeparator)
        : formatNumericDisplay(obs.concentration, decimalSeparator);
      const displayValue = isBelowLq ? `${literalValue} (<LQ)` : literalValue;

      return Object.freeze({
        columnKey: col.columnKey,
        observationId: obs.id,
        rawConcentration: obs.concentration,
        unit: obs.unit,
        isBelowLq,
        literalValue,
        displayValue,
        exceedsThreshold,
        elevatedLqWarning,
      });
    });

    return Object.freeze({
      parameterKey: paramKey,
      unit: rowUnit,
      exceedanceCount,
      belowLqCount,
      cells: Object.freeze(cells),
    });
  });

  const omittedReadingsCount = droppedInvalidCount + filteredByParamCount + filteredByUnitCount;
  const omissionReasons: string[] = [];
  if (filteredByParamCount > 0 && requestedParam !== null) {
    omissionReasons.push(
      `${filteredByParamCount} leitura(s) filtrada(s) fora do parâmetro "${requestedParam}"`,
    );
  }
  if (filteredByUnitCount > 0 && activeUnit !== null) {
    omissionReasons.push(
      `${filteredByUnitCount} leitura(s) omitida(s) do gráfico por unidade distinta de "${activeUnit}"`,
    );
  }
  if (droppedInvalidCount > 0) {
    omissionReasons.push(
      `${droppedInvalidCount} leitura(s) descartada(s) por valor não finito, negativo, timestamp inválido ou <LQ zerado`,
    );
  }

  const omissionWarning =
    omittedReadingsCount > 0
      ? `Aviso de filtragem: ${omittedReadingsCount} de ${snapshot.observations.length} registro(s) omitido(s) (${omissionReasons.join('; ')}).`
      : null;

  const chartW = Math.max(480, Math.round(options.chartWidthPx ?? 760));
  const chartH = Math.max(280, Math.round(options.chartHeightPx ?? 400));
  const chartTitle =
    requestedParam !== null
      ? `Série Temporal Multi-Estação — ${requestedParam}`
      : `Série Temporal Multi-Estação — ${snapshot.title}`;

  const chartInner = renderCampaignChartInnerSvg({
    series: seriesList,
    scaleMode: options.scaleMode,
    activeUnit,
    thresholdValue,
    thresholdUnit,
    x: 0,
    y: 0,
    width: chartW,
    height: chartH,
    title: chartTitle,
    decimalSeparator,
    omissionWarning,
  });

  const chartSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${chartW}" height="${chartH}" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="${escapeXml(chartTitle)}"><title>${escapeXml(chartTitle)}</title>${chartInner}</svg>`;

  return Object.freeze({
    scaleMode: options.scaleMode,
    activeParameterKey: requestedParam ?? (chartParamKeys.length === 1 ? (chartParamKeys[0] ?? null) : null),
    activeUnit,
    thresholdValue,
    thresholdUnit,
    totalInputObservations: snapshot.observations.length,
    plottedObservationsCount: chartObservations.length,
    omittedReadingsCount,
    omissionWarning,
    omissionReasons: Object.freeze(omissionReasons),
    series: Object.freeze(seriesList),
    transposedTable: Object.freeze({
      columns: Object.freeze(columns),
      rows: Object.freeze(rows),
    }),
    chartSvg,
  });
}

// ---------------------------------------------------------------------------
// 3. PDF Geometric-X Column Anchor Extractor
// ---------------------------------------------------------------------------

export interface PdfGeometricToken {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
}

export interface PdfGeometricXExtractInput {
  readonly pageNumber: number;
  readonly tokens: readonly PdfGeometricToken[];
  readonly headerKeywords?: readonly string[];
  readonly yRowTolerance?: number;
  readonly maxAnchorDistance?: number;
}

export interface PdfColumnAnchor {
  readonly columnIndex: number;
  readonly headerText: string;
  readonly normalizedHeader: string;
  readonly anchorX: number;
  readonly minX: number;
  readonly maxX: number;
}

export interface PdfExtractedRow {
  readonly rowIndex: number;
  readonly y: number;
  readonly cells: Readonly<Record<string, string>>;
  readonly orderedCells: readonly string[];
  readonly tokenCount: number;
}

export type MissingLabMetadataField = 'timezone' | 'unit' | 'depth';

export interface PdfLabMetadataAudit {
  readonly hasTimezone: boolean;
  readonly hasUnit: boolean;
  readonly hasDepth: boolean;
  readonly missingFields: readonly MissingLabMetadataField[];
  readonly warnings: readonly string[];
}

export interface PdfGeometricXExtractResult {
  readonly pageNumber: number;
  readonly coordinateOrientation: 'top_down' | 'bottom_up';
  readonly headerFound: boolean;
  readonly headerY: number | null;
  readonly columns: readonly PdfColumnAnchor[];
  readonly rows: readonly PdfExtractedRow[];
  readonly bodyTokensCount: number;
  readonly assignedTokensCount: number;
  readonly unassignedTokens: readonly PdfGeometricToken[];
  readonly extractionCoveragePct: number;
  readonly lowCoverageLayoutDriftWarning: boolean;
  readonly layoutDriftWarningMessage: string | null;
  readonly metadataAudit: PdfLabMetadataAudit;
}

const DEFAULT_LAB_HEADER_KEYWORDS: readonly string[] = Object.freeze([
  'parametro',
  'parameter',
  'analito',
  'analyte',
  'substancia',
  'substance',
  'cas',
  'resultado',
  'result',
  'valor',
  'value',
  'concentracao',
  'concentration',
  'unidade',
  'unit',
  'unid',
  'lq',
  'loq',
  'ld',
  'lod',
  'metodo',
  'method',
  'matriz',
  'matrix',
  'amostra',
  'sample',
  'ponto',
  'estacao',
  'station',
  'profundidade',
  'depth',
  'data',
  'date',
  'limite',
  'limit',
]);

const TIMEZONE_REGEX =
  /(?:\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})\b|\b(?:UTC|GMT|BRT|EST|CST|PST|CET|CEST|IST|JST)(?:[+-]\d{1,2}(?::?\d{2})?)?\b|\b(?:America|Europe|Asia|Africa|Pacific|Atlantic)\/[A-Za-z_]+|\b(?:fuso|timezone)\b)/i;

const UNIT_TOKEN_REGEX =
  /(?:(?:u|µ|μ|m|n|p)g\/(?:L|l|kg|m3|m³)|ppm|ppb|ppt|(?:u|µ|μ)S\/cm|mS\/cm|mg\/m[3³]|NTU|mV|Bq\/L|CFU\/100\s*mL|NMP\/100\s*mL|\bpH\b|%|\b(?:unidade|unit|unid\.?)\b)/i;

const DEPTH_TOKEN_REGEX =
  /(?:\b(?:profundidade|prof\.?|depth|intervalo\s+amostral|filtro|screen|bgl|bgs|cota|nivel\s+d'?agua|water\s+level)\b|\b\d+(?:[.,]\d+)?\s*(?:-|a|to)\s*\d+(?:[.,]\d+)?\s*m\b)/i;

interface TokenRowCluster {
  readonly y: number;
  readonly tokens: PdfGeometricToken[];
}

function clusterTokensByY(
  tokens: readonly PdfGeometricToken[],
  yTolerance: number,
): TokenRowCluster[] {
  const sorted = [...tokens].sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  const clusters: TokenRowCluster[] = [];

  for (const token of sorted) {
    const last = clusters[clusters.length - 1];
    if (last !== undefined && Math.abs(token.y - last.y) <= yTolerance) {
      last.tokens.push(token);
    } else {
      clusters.push({ y: token.y, tokens: [token] });
    }
  }

  for (const cluster of clusters) {
    cluster.tokens.sort((a, b) => a.x - b.x);
  }
  return clusters;
}

function auditLabPageMetadata(allTokens: readonly PdfGeometricToken[]): PdfLabMetadataAudit {
  const joined = allTokens.map((t) => t.text).join(' ');
  const normalizedJoined = stripDiacriticsLower(joined);

  const hasTimezone = TIMEZONE_REGEX.test(joined);
  const hasUnit = UNIT_TOKEN_REGEX.test(joined);
  const hasDepth = DEPTH_TOKEN_REGEX.test(joined) || DEPTH_TOKEN_REGEX.test(normalizedJoined);

  const missingFields: MissingLabMetadataField[] = [];
  const warnings: string[] = [];

  if (!hasTimezone) {
    missingFields.push('timezone');
    warnings.push(
      'Metadado ausente: fuso horário (timezone/UTC offset) não detectado na página do laudo.',
    );
  }
  if (!hasUnit) {
    missingFields.push('unit');
    warnings.push('Metadado ausente: unidade de medida analítica não detectada na página do laudo.');
  }
  if (!hasDepth) {
    missingFields.push('depth');
    warnings.push(
      'Metadado ausente: profundidade/intervalo amostral (m bgl/filtro) não detectado na página do laudo.',
    );
  }

  return Object.freeze({
    hasTimezone,
    hasUnit,
    hasDepth,
    missingFields: Object.freeze(missingFields),
    warnings: Object.freeze(warnings),
  });
}

export function extractLabRowsByGeometricX(
  input: PdfGeometricXExtractInput,
): PdfGeometricXExtractResult {
  const yTolerance =
    typeof input.yRowTolerance === 'number' &&
    Number.isFinite(input.yRowTolerance) &&
    input.yRowTolerance >= 0
      ? input.yRowTolerance
      : 4;

  const explicitMaxDist =
    typeof input.maxAnchorDistance === 'number' &&
    Number.isFinite(input.maxAnchorDistance) &&
    input.maxAnchorDistance > 0
      ? input.maxAnchorDistance
      : null;

  const cleanTokens: PdfGeometricToken[] = [];
  for (const tok of input.tokens) {
    const trimmed = tok.text.trim();
    if (trimmed.length === 0 || !Number.isFinite(tok.x) || !Number.isFinite(tok.y)) {
      continue;
    }
    cleanTokens.push(
      Object.freeze({
        text: trimmed,
        x: tok.x,
        y: tok.y,
        ...(tok.width !== undefined ? { width: tok.width } : {}),
        ...(tok.height !== undefined ? { height: tok.height } : {}),
      }),
    );
  }

  const metadataAudit = auditLabPageMetadata(cleanTokens);
  const keywords =
    input.headerKeywords !== undefined && input.headerKeywords.length > 0
      ? input.headerKeywords.map(stripDiacriticsLower).filter((k) => k.length > 0)
      : DEFAULT_LAB_HEADER_KEYWORDS;

  const minHeaderHits = keywords.length <= 1 ? 1 : 2;
  const rowClusters = clusterTokensByY(cleanTokens, yTolerance);

  let headerClusterIndex = -1;
  let bestScore = 0;

  for (let i = 0; i < rowClusters.length; i += 1) {
    const cluster = rowClusters[i];
    if (cluster === undefined) continue;
    let score = 0;
    for (const tok of cluster.tokens) {
      const norm = stripDiacriticsLower(tok.text).replace(/[^a-z0-9]/g, '');
      if (norm.length === 0) continue;
      const matched = keywords.some((kw) => {
        const cleanKw = kw.replace(/[^a-z0-9]/g, '');
        return cleanKw.length > 0 && (norm === cleanKw || norm.includes(cleanKw));
      });
      if (matched) {
        score += 1;
      }
    }
    if (score >= minHeaderHits && score > bestScore) {
      bestScore = score;
      headerClusterIndex = i;
    }
  }

  if (headerClusterIndex < 0) {
    return Object.freeze({
      pageNumber: input.pageNumber,
      coordinateOrientation: 'top_down',
      headerFound: false,
      headerY: null,
      columns: Object.freeze([]),
      rows: Object.freeze([]),
      bodyTokensCount: cleanTokens.length,
      assignedTokensCount: 0,
      unassignedTokens: Object.freeze(cleanTokens),
      extractionCoveragePct: 0,
      lowCoverageLayoutDriftWarning: true,
      layoutDriftWarningMessage:
        'Layout drift crítico: linha de cabeçalho tabular não localizada na página (cobertura 0%).',
      metadataAudit,
    });
  }

  const headerCluster = rowClusters[headerClusterIndex];
  if (headerCluster === undefined) {
    return Object.freeze({
      pageNumber: input.pageNumber,
      coordinateOrientation: 'top_down',
      headerFound: false,
      headerY: null,
      columns: Object.freeze([]),
      rows: Object.freeze([]),
      bodyTokensCount: cleanTokens.length,
      assignedTokensCount: 0,
      unassignedTokens: Object.freeze(cleanTokens),
      extractionCoveragePct: 0,
      lowCoverageLayoutDriftWarning: true,
      layoutDriftWarningMessage:
        'Layout drift crítico: cluster de cabeçalho indisponível na página (cobertura 0%).',
      metadataAudit,
    });
  }

  // Detect top-down vs bottom-up PDF page coordinate orientation
  const clustersBefore = rowClusters.slice(0, headerClusterIndex);
  const clustersAfter = rowClusters.slice(headerClusterIndex + 1);
  const coordinateOrientation: 'top_down' | 'bottom_up' =
    clustersAfter.length >= clustersBefore.length ? 'top_down' : 'bottom_up';

  const bodyClusters =
    coordinateOrientation === 'top_down' ? clustersAfter : [...clustersBefore].reverse();

  // Compute median horizontal inter-column spacing for outer capture bounds
  const headerTokens = headerCluster.tokens;
  const gaps: number[] = [];
  for (let i = 1; i < headerTokens.length; i += 1) {
    const prev = headerTokens[i - 1];
    const curr = headerTokens[i];
    if (prev !== undefined && curr !== undefined) {
      const gap = curr.x - prev.x;
      if (gap > 0) gaps.push(gap);
    }
  }
  gaps.sort((a, b) => a - b);
  const medianGap =
    gaps.length > 0 ? (gaps[Math.floor(gaps.length / 2)] ?? 80) : 80;
  const leftMargin = explicitMaxDist ?? Math.max(30, medianGap * 0.6);
  const rightMargin = explicitMaxDist ?? Math.max(40, medianGap * 0.75);

  // Deduplicate header names deterministically if repeated
  const usedHeaderNames = new Map<string, number>();
  const columns: PdfColumnAnchor[] = headerTokens.map((tok, index) => {
    const prev = index > 0 ? headerTokens[index - 1] : undefined;
    const next = index + 1 < headerTokens.length ? headerTokens[index + 1] : undefined;
    const rawMinX = prev !== undefined ? (prev.x + tok.x) / 2 : tok.x - leftMargin;
    const rawMaxX = next !== undefined ? (tok.x + next.x) / 2 : tok.x + rightMargin;
    const minX = explicitMaxDist !== null ? Math.max(rawMinX, tok.x - explicitMaxDist) : rawMinX;
    const maxX = explicitMaxDist !== null ? Math.min(rawMaxX, tok.x + explicitMaxDist) : rawMaxX;

    const baseName = tok.text;
    const seen = usedHeaderNames.get(baseName) ?? 0;
    usedHeaderNames.set(baseName, seen + 1);
    const uniqueHeader = seen === 0 ? baseName : `${baseName}_${seen + 1}`;

    return Object.freeze({
      columnIndex: index,
      headerText: uniqueHeader,
      normalizedHeader: stripDiacriticsLower(uniqueHeader),
      anchorX: tok.x,
      minX,
      maxX,
    });
  });

  let bodyTokensCount = 0;
  let assignedTokensCount = 0;
  const unassignedTokens: PdfGeometricToken[] = [];
  const extractedRows: PdfExtractedRow[] = [];

  for (let rowIdx = 0; rowIdx < bodyClusters.length; rowIdx += 1) {
    const cluster = bodyClusters[rowIdx];
    if (cluster === undefined) continue;

    const colBuckets: string[][] = columns.map(() => []);
    let rowAssigned = 0;

    for (const tok of cluster.tokens) {
      bodyTokensCount += 1;

      let bestAnchor: PdfColumnAnchor | null = null;
      let bestDist = Number.POSITIVE_INFINITY;

      for (const col of columns) {
        const dist = Math.abs(tok.x - col.anchorX);
        if (dist < bestDist) {
          bestDist = dist;
          bestAnchor = col;
        }
      }

      const withinColumnBounds =
        bestAnchor !== null && tok.x >= bestAnchor.minX && tok.x <= bestAnchor.maxX;
      const withinExplicitDist = explicitMaxDist === null || bestDist <= explicitMaxDist;

      if (bestAnchor !== null && withinColumnBounds && withinExplicitDist) {
        const bucket = colBuckets[bestAnchor.columnIndex];
        if (bucket !== undefined) {
          bucket.push(tok.text);
        }
        assignedTokensCount += 1;
        rowAssigned += 1;
      } else {
        unassignedTokens.push(tok);
      }
    }

    if (rowAssigned > 0) {
      const cellsRecord: Record<string, string> = {};
      const orderedCells: string[] = [];
      for (const col of columns) {
        const cellValue = (colBuckets[col.columnIndex] ?? []).join(' ').trim();
        cellsRecord[col.headerText] = cellValue;
        orderedCells.push(cellValue);
      }
      extractedRows.push(
        Object.freeze({
          rowIndex: extractedRows.length,
          y: cluster.y,
          cells: Object.freeze(cellsRecord),
          orderedCells: Object.freeze(orderedCells),
          tokenCount: rowAssigned,
        }),
      );
    }
  }

  const rawCoverage = bodyTokensCount > 0 ? (assignedTokensCount / bodyTokensCount) * 100 : 0;
  const extractionCoveragePct = Number(rawCoverage.toFixed(2));
  const lowCoverageLayoutDriftWarning = bodyTokensCount === 0 || extractionCoveragePct < 95;

  const layoutDriftWarningMessage = lowCoverageLayoutDriftWarning
    ? bodyTokensCount === 0
      ? 'Layout drift detectado: nenhum token de corpo encontrado abaixo do cabeçalho (cobertura 0%).'
      : `Layout drift detectado: cobertura de extração ${extractionCoveragePct}% abaixo do limite mínimo de 95% (${unassignedTokens.length} de ${bodyTokensCount} tokens fora das âncoras X).`
    : null;

  return Object.freeze({
    pageNumber: input.pageNumber,
    coordinateOrientation,
    headerFound: true,
    headerY: headerCluster.y,
    columns: Object.freeze(columns),
    rows: Object.freeze(extractedRows),
    bodyTokensCount,
    assignedTokensCount,
    unassignedTokens: Object.freeze(unassignedTokens),
    extractionCoveragePct,
    lowCoverageLayoutDriftWarning,
    layoutDriftWarningMessage,
    metadataAudit,
  });
}

// ---------------------------------------------------------------------------
// 4. Universal Conceptual Site / System Model (ASTM E1689-20 Generalized)
// ---------------------------------------------------------------------------

export type CsmNodeRole = 'source' | 'pathway' | 'receptor';
export type CsmLinkageStatus = 'complete' | 'potential' | 'incomplete';
export type CsmConfidenceGrade = 'A' | 'B' | 'C';

export interface CsmCustomNodeInput {
  readonly id: string;
  readonly label: string;
  readonly customFamily: string;
  readonly role?: CsmNodeRole;
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface CsmCustomLinkInput {
  readonly id?: string;
  readonly sourceElementId: string;
  readonly pathwayElementId?: string;
  readonly receptorElementId: string;
  readonly mechanismLabel: string;
  readonly status?: CsmLinkageStatus;
  readonly evidenceObservationIds?: readonly string[];
}

export interface BuildConceptualSystemModelOptions {
  readonly previousVersionNumber?: number;
  readonly customNodes?: readonly CsmCustomNodeInput[];
  readonly customLinks?: readonly CsmCustomLinkInput[];
  readonly title?: string;
  readonly maxCompleteDistanceMeters?: number;
}

export interface CsmClassifiedNode {
  readonly id: string;
  readonly label: string;
  readonly family: string;
  readonly role: CsmNodeRole;
  readonly observationCount: number;
  readonly hasPositiveDetection: boolean;
  readonly partitionId: string;
}

export interface CsmLinkage {
  readonly id: string;
  readonly sourceId: string | null;
  readonly pathwayId: string | null;
  readonly receptorId: string | null;
  readonly mechanismLabel: string;
  readonly status: CsmLinkageStatus;
  readonly distanceMeters: number | null;
  readonly evidenceObservationIds: readonly string[];
  readonly rationale: string;
}

export interface ConceptualSystemModelResult {
  readonly csmVersion: number;
  readonly projectId: string;
  readonly title: string;
  readonly standardBasis: 'ASTM-E1689-20-Universal';
  readonly nodes: readonly CsmClassifiedNode[];
  readonly sources: readonly CsmClassifiedNode[];
  readonly pathways: readonly CsmClassifiedNode[];
  readonly receptors: readonly CsmClassifiedNode[];
  readonly linkages: readonly CsmLinkage[];
  readonly completeLinkagesCount: number;
  readonly potentialLinkagesCount: number;
  readonly incompleteLinkagesCount: number;
  readonly confidenceGrade: CsmConfidenceGrade;
  readonly confidenceRationale: readonly string[];
  readonly modelSha256: string;
  readonly diagramSvg: string;
}

const SOURCE_CUE_REGEX =
  /(?:source|fonte|plume|pluma|emiss|stack|chamine|tank|tanque|boiler|caldeira|spill|vazamento|leak|waste|residu|tailing|rejeito|barragem|dam|pilha|hazard|perigo|generator|gerador|reactor|forno|furnace|fertiliz|pesticid|storage|armazenamento)/i;

const RECEPTOR_CUE_REGEX =
  /(?:receptor|human|worker|trabalhador|operador|operator|resident|morador|community|comunidade|school|escola|hospital|water_supply|captacao|abastecimento|habitat|ecossistema|ecosystem|estuary|estuario|crop|lavoura|patient|fauna|flora|populacao|occupant|lindeir)/i;

export function classifyCsmRole(
  family: TwinElementFamily | string,
  label: string,
  attributes?: Readonly<Record<string, string | number | boolean>>,
): CsmNodeRole {
  const explicitRole = attributes?.['csmRole'];
  if (explicitRole === 'source' || explicitRole === 'pathway' || explicitRole === 'receptor') {
    return explicitRole;
  }

  if (family === 'contaminant_plume' || family === 'emission_source') {
    return 'source';
  }
  if (family === 'sensitive_receptor') {
    return 'receptor';
  }
  if (
    family === 'soil_stratum' ||
    family === 'monitoring_well' ||
    family === 'iot_sensor' ||
    family === 'water_body'
  ) {
    if (family === 'water_body' && RECEPTOR_CUE_REGEX.test(stripDiacriticsLower(label))) {
      return 'receptor';
    }
    return 'pathway';
  }

  const combined = stripDiacriticsLower(`${family} ${label}`);
  if (RECEPTOR_CUE_REGEX.test(combined)) {
    return 'receptor';
  }
  if (SOURCE_CUE_REGEX.test(combined)) {
    return 'source';
  }
  return 'pathway';
}

function renderCsmFlowInnerSvg(params: {
  readonly title: string;
  readonly csmVersion: number;
  readonly confidenceGrade: CsmConfidenceGrade;
  readonly sources: readonly CsmClassifiedNode[];
  readonly pathways: readonly CsmClassifiedNode[];
  readonly receptors: readonly CsmClassifiedNode[];
  readonly linkages: readonly CsmLinkage[];
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly markerPrefix: string;
}): string {
  const {
    title,
    csmVersion,
    confidenceGrade,
    sources,
    pathways,
    receptors,
    linkages,
    x,
    y,
    width,
    height,
    markerPrefix,
  } = params;

  const lines: string[] = [];
  lines.push(
    `<defs>` +
      `<marker id="${markerPrefix}-arr-complete" markerWidth="9" markerHeight="9" refX="7.5" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}"/></marker>` +
      `<marker id="${markerPrefix}-arr-potential" markerWidth="9" markerHeight="9" refX="7.5" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentGold}"/></marker>` +
      `<marker id="${markerPrefix}-arr-incomplete" markerWidth="9" markerHeight="9" refX="7.5" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}"/></marker>` +
      `</defs>`,
  );

  lines.push(
    `<rect x="${fmtSvgNum(x)}" y="${fmtSvgNum(y)}" width="${fmtSvgNum(width)}" height="${fmtSvgNum(height)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );

  // Header strip
  lines.push(
    `<rect x="${fmtSvgNum(x)}" y="${fmtSvgNum(y)}" width="${fmtSvgNum(width)}" height="38" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + 14)}" y="${fmtSvgNum(y + 24)}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="13" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">${escapeXml(truncateText(title, 64))}</text>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + width - 14)}" y="${fmtSvgNum(y + 24)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentAqua}">${escapeXml(`CSM v${csmVersion} | Grau ${confidenceGrade} | ASTM E1689-20`)}</text>`,
  );

  const colGap = 44;
  const sidePad = 20;
  const colW = Math.max(120, (width - sidePad * 2 - colGap * 2) / 3);
  const colTop = y + 52;
  const colHeaderH = 26;
  const footerH = 34;
  const colBodyH = Math.max(120, height - 52 - colHeaderH - footerH - 12);

  const colSpecs: readonly {
    readonly key: CsmNodeRole;
    readonly heading: string;
    readonly accent: string;
    readonly items: readonly CsmClassifiedNode[];
    readonly colX: number;
  }[] = [
    {
      key: 'source',
      heading: `FONTES / SOURCE (${sources.length})`,
      accent: CARTOGRAPHIC_FIGURE_PALETTE.accentCoral,
      items: sources,
      colX: x + sidePad,
    },
    {
      key: 'pathway',
      heading: `ROTAS / PATHWAY (${pathways.length})`,
      accent: CARTOGRAPHIC_FIGURE_PALETTE.primaryBright,
      items: pathways,
      colX: x + sidePad + colW + colGap,
    },
    {
      key: 'receptor',
      heading: `RECEPTORES / RECEPTOR (${receptors.length})`,
      accent: CARTOGRAPHIC_FIGURE_PALETTE.accentAqua,
      items: receptors,
      colX: x + sidePad + (colW + colGap) * 2,
    },
  ];

  const nodeAnchors = new Map<string, { leftX: number; rightX: number; midY: number }>();

  for (const col of colSpecs) {
    lines.push(
      `<rect x="${fmtSvgNum(col.colX)}" y="${fmtSvgNum(colTop)}" width="${fmtSvgNum(colW)}" height="${colHeaderH}" rx="4" fill="${col.accent}"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(col.colX + colW / 2)}" y="${fmtSvgNum(colTop + 17)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="10.5" font-weight="700" fill="${col.key === 'receptor' ? CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite : CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">${escapeXml(col.heading)}</text>`,
    );
    lines.push(
      `<rect x="${fmtSvgNum(col.colX)}" y="${fmtSvgNum(colTop + colHeaderH + 4)}" width="${fmtSvgNum(colW)}" height="${fmtSvgNum(colBodyH)}" rx="4" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
    );

    if (col.items.length === 0) {
      lines.push(
        `<text x="${fmtSvgNum(col.colX + colW / 2)}" y="${fmtSvgNum(colTop + colHeaderH + colBodyH / 2)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Nenhum elemento</text>`,
      );
      continue;
    }

    const slotH = Math.min(54, (colBodyH - 16) / col.items.length);
    const cardH = Math.max(28, slotH - 8);
    const startY = colTop + colHeaderH + 12;

    for (let i = 0; i < col.items.length; i += 1) {
      const node = col.items[i];
      if (node === undefined) continue;
      const cardY = startY + i * slotH;
      const cardX = col.colX + 8;
      const cardW = colW - 16;

      lines.push(
        `<rect data-csm-node="${escapeXml(node.id)}" data-csm-role="${node.role}" x="${fmtSvgNum(cardX)}" y="${fmtSvgNum(cardY)}" width="${fmtSvgNum(cardW)}" height="${fmtSvgNum(cardH)}" rx="4" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${col.accent}" stroke-width="1.4"/>`,
      );
      lines.push(
        `<text x="${fmtSvgNum(cardX + 8)}" y="${fmtSvgNum(cardY + 14)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(node.label, 24))}</text>`,
      );
      if (cardH >= 34) {
        lines.push(
          `<text x="${fmtSvgNum(cardX + 8)}" y="${fmtSvgNum(cardY + 27)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="8.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(`${truncateText(node.family, 16)} · ${node.observationCount} obs`)}</text>`,
        );
      }

      nodeAnchors.set(node.id, {
        leftX: cardX,
        rightX: cardX + cardW,
        midY: cardY + cardH / 2,
      });
    }
  }

  // Draw linkage curves
  const drawConnector = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    status: CsmLinkageStatus,
    linkageId: string,
  ): void => {
    const stroke =
      status === 'complete'
        ? CARTOGRAPHIC_FIGURE_PALETTE.accentCoral
        : status === 'potential'
          ? CARTOGRAPHIC_FIGURE_PALETTE.accentGold
          : CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle;
    const strokeWidth = status === 'complete' ? '2.2' : status === 'potential' ? '1.8' : '1.5';
    const dash =
      status === 'complete'
        ? ''
        : status === 'potential'
          ? ' stroke-dasharray="6 4"'
          : ' stroke-dasharray="2 4"';
    const midX = (x1 + x2) / 2;
    lines.push(
      `<path data-csm-link="${escapeXml(linkageId)}" data-link-status="${status}" d="M ${fmtSvgNum(x1)} ${fmtSvgNum(y1)} C ${fmtSvgNum(midX)} ${fmtSvgNum(y1)}, ${fmtSvgNum(midX)} ${fmtSvgNum(y2)}, ${fmtSvgNum(x2)} ${fmtSvgNum(y2)}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}"${dash} marker-end="url(#${markerPrefix}-arr-${status})"/>`,
    );
  };

  for (const link of linkages) {
    const srcA = link.sourceId !== null ? nodeAnchors.get(link.sourceId) : undefined;
    const pthA = link.pathwayId !== null ? nodeAnchors.get(link.pathwayId) : undefined;
    const recA = link.receptorId !== null ? nodeAnchors.get(link.receptorId) : undefined;

    if (srcA !== undefined && pthA !== undefined) {
      drawConnector(srcA.rightX, srcA.midY, pthA.leftX, pthA.midY, link.status, `${link.id}-sp`);
    }
    if (pthA !== undefined && recA !== undefined) {
      drawConnector(pthA.rightX, pthA.midY, recA.leftX, recA.midY, link.status, `${link.id}-pr`);
    }
    if (srcA !== undefined && pthA === undefined && recA !== undefined) {
      drawConnector(srcA.rightX, srcA.midY, recA.leftX, recA.midY, link.status, `${link.id}-sr`);
    }
  }

  // Footer legend strip
  const footY = y + height - 14;
  lines.push(
    `<line x1="${fmtSvgNum(x + 18)}" y1="${fmtSvgNum(footY - 3)}" x2="${fmtSvgNum(x + 42)}" y2="${fmtSvgNum(footY - 3)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="2.2"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + 47)}" y="${fmtSvgNum(footY)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Completa</text>`,
  );
  lines.push(
    `<line x1="${fmtSvgNum(x + 115)}" y1="${fmtSvgNum(footY - 3)}" x2="${fmtSvgNum(x + 139)}" y2="${fmtSvgNum(footY - 3)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentGold}" stroke-width="2" stroke-dasharray="6 4"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + 144)}" y="${fmtSvgNum(footY)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Potencial</text>`,
  );
  lines.push(
    `<line x1="${fmtSvgNum(x + 212)}" y1="${fmtSvgNum(footY - 3)}" x2="${fmtSvgNum(x + 236)}" y2="${fmtSvgNum(footY - 3)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1.8" stroke-dasharray="2 4"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + 241)}" y="${fmtSvgNum(footY)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="9.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Incompleta</text>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(x + width - 16)}" y="${fmtSvgNum(footY)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="8.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">Source → Pathway → Receptor</text>`,
  );

  return lines.join('');
}

export function buildConceptualSystemModel(
  snapshot: TwinProjectSnapshot,
  options?: BuildConceptualSystemModelOptions,
): ConceptualSystemModelResult {
  const prevVersion =
    typeof options?.previousVersionNumber === 'number' &&
    Number.isFinite(options.previousVersionNumber) &&
    options.previousVersionNumber >= 0
      ? Math.floor(options.previousVersionNumber)
      : 0;
  const csmVersion = prevVersion + 1;
  const maxCompleteDistance =
    typeof options?.maxCompleteDistanceMeters === 'number' &&
    Number.isFinite(options.maxCompleteDistanceMeters) &&
    options.maxCompleteDistanceMeters > 0
      ? options.maxCompleteDistanceMeters
      : 80;

  const obsByElement = new Map<string, AnalyticalObservation[]>();
  const distinctCampaigns = new Set<string>();
  for (const obs of snapshot.observations) {
    distinctCampaigns.add(obs.campaignCode);
    const list = obsByElement.get(obs.elementId);
    if (list === undefined) {
      obsByElement.set(obs.elementId, [obs]);
    } else {
      list.push(obs);
    }
  }

  const positionById = new Map<string, { readonly x: number; readonly y: number; readonly z: number }>();
  const nodes: CsmClassifiedNode[] = [];
  const nodeMap = new Map<string, CsmClassifiedNode>();

  for (const el of snapshot.elements) {
    const elObs = obsByElement.get(el.id) ?? [];
    const hasPositiveDetection = elObs.some(
      (o) => o.belowDetectionLimit !== true && Number.isFinite(o.concentration) && o.concentration > 0,
    );
    const role = classifyCsmRole(el.family, el.label, el.attributes);
    const node: CsmClassifiedNode = Object.freeze({
      id: el.id,
      label: el.label,
      family: el.family,
      role,
      observationCount: elObs.length,
      hasPositiveDetection,
      partitionId: el.partitionId,
    });
    nodes.push(node);
    nodeMap.set(node.id, node);
    positionById.set(el.id, el.position);
  }

  if (options?.customNodes !== undefined) {
    for (const custom of options.customNodes) {
      if (nodeMap.has(custom.id)) continue;
      const role =
        custom.role ?? classifyCsmRole(custom.customFamily, custom.label, custom.attributes);
      const customObs = obsByElement.get(custom.id) ?? [];
      const hasPositiveDetection = customObs.some(
        (o) =>
          o.belowDetectionLimit !== true && Number.isFinite(o.concentration) && o.concentration > 0,
      );
      const node: CsmClassifiedNode = Object.freeze({
        id: custom.id,
        label: custom.label,
        family: custom.customFamily,
        role,
        observationCount: customObs.length,
        hasPositiveDetection,
        partitionId: 'custom',
      });
      nodes.push(node);
      nodeMap.set(node.id, node);
    }
  }

  const sources = nodes.filter((n) => n.role === 'source');
  const pathways = nodes.filter((n) => n.role === 'pathway');
  const receptors = nodes.filter((n) => n.role === 'receptor');

  const linkages: CsmLinkage[] = [];
  const coveredPairs = new Set<string>();

  // 1. Custom linkages
  if (options?.customLinks !== undefined) {
    for (let i = 0; i < options.customLinks.length; i += 1) {
      const link = options.customLinks[i];
      if (link === undefined) continue;
      const srcPos = positionById.get(link.sourceElementId);
      const recPos = positionById.get(link.receptorElementId);
      const distanceMeters =
        srcPos !== undefined && recPos !== undefined
          ? Number(Math.hypot(recPos.x - srcPos.x, recPos.y - srcPos.y).toFixed(2))
          : null;
      const evIds = link.evidenceObservationIds ?? [];
      const derivedStatus: CsmLinkageStatus =
        link.status ??
        (link.pathwayElementId !== undefined && link.pathwayElementId.trim().length > 0
          ? evIds.length > 0
            ? 'complete'
            : 'potential'
          : 'incomplete');

      const linkId = link.id?.trim() || `csm-custom-${i + 1}`;
      linkages.push(
        Object.freeze({
          id: linkId,
          sourceId: link.sourceElementId,
          pathwayId: link.pathwayElementId ?? null,
          receptorId: link.receptorElementId,
          mechanismLabel: link.mechanismLabel,
          status: derivedStatus,
          distanceMeters,
          evidenceObservationIds: Object.freeze([...evIds]),
          rationale: `Vínculo explícito (${link.mechanismLabel}) classificado como ${derivedStatus}.`,
        }),
      );
      coveredPairs.add(`${link.sourceElementId}->${link.receptorElementId}`);
    }
  }

  // 2. Auto-derived Source -> Pathway -> Receptor linkages
  for (const src of sources) {
    if (receptors.length === 0) {
      const firstPathway = pathways[0] ?? null;
      linkages.push(
        Object.freeze({
          id: `csm-auto-${src.id}-no-receptor`,
          sourceId: src.id,
          pathwayId: firstPathway?.id ?? null,
          receptorId: null,
          mechanismLabel: 'Ausência de receptor sensível identificado',
          status: 'incomplete',
          distanceMeters: null,
          evidenceObservationIds: Object.freeze([]),
          rationale: `Fonte "${src.label}" sem receptor sensível mapeado — rota de exposição incompleta.`,
        }),
      );
      continue;
    }

    for (const rec of receptors) {
      const pairKey = `${src.id}->${rec.id}`;
      if (coveredPairs.has(pairKey)) continue;

      const srcPos = positionById.get(src.id);
      const recPos = positionById.get(rec.id);
      const distanceMeters =
        srcPos !== undefined && recPos !== undefined
          ? Number(Math.hypot(recPos.x - srcPos.x, recPos.y - srcPos.y).toFixed(2))
          : null;

      // Pick best connecting pathway (same partition or closest midpoint, preferring sampled pathway)
      let chosenPathway: CsmClassifiedNode | null = null;
      let bestPathScore = Number.POSITIVE_INFINITY;
      for (const pth of pathways) {
        const pthPos = positionById.get(pth.id);
        let score = pth.partitionId === src.partitionId ? 0 : 40;
        if (pth.hasPositiveDetection) score -= 25;
        if (srcPos !== undefined && recPos !== undefined && pthPos !== undefined) {
          const midX = (srcPos.x + recPos.x) / 2;
          const midY = (srcPos.y + recPos.y) / 2;
          score += Math.hypot(pthPos.x - midX, pthPos.y - midY);
        }
        if (score < bestPathScore) {
          bestPathScore = score;
          chosenPathway = pth;
        }
      }

      const evidenceIds: string[] = [];
      for (const id of [src.id, chosenPathway?.id, rec.id]) {
        if (id === undefined) continue;
        const list = obsByElement.get(id) ?? [];
        for (const o of list) {
          if (o.belowDetectionLimit !== true && o.concentration > 0) {
            evidenceIds.push(o.id);
          }
        }
      }

      let status: CsmLinkageStatus;
      let rationale: string;
      if (chosenPathway === null) {
        status = 'incomplete';
        rationale = `Sem rota/meio de transporte conectando "${src.label}" a "${rec.label}".`;
      } else if (
        (evidenceIds.length > 0 || src.hasPositiveDetection || chosenPathway.hasPositiveDetection) &&
        (distanceMeters === null || distanceMeters <= maxCompleteDistance)
      ) {
        status = 'complete';
        rationale = `Rota completa via "${chosenPathway.label}" com suporte analítico (${evidenceIds.length} detecção(ões))${distanceMeters !== null ? ` a ${distanceMeters} m` : ''}.`;
      } else {
        status = 'potential';
        rationale = `Rota potencial via "${chosenPathway.label}" aguardando confirmação analítica direta ou verificação de alcance espacial.`;
      }

      linkages.push(
        Object.freeze({
          id: `csm-auto-${src.id}-${chosenPathway?.id ?? 'none'}-${rec.id}`,
          sourceId: src.id,
          pathwayId: chosenPathway?.id ?? null,
          receptorId: rec.id,
          mechanismLabel: chosenPathway ? `Transporte via ${chosenPathway.label}` : 'Sem rota contínua',
          status,
          distanceMeters,
          evidenceObservationIds: Object.freeze(evidenceIds),
          rationale,
        }),
      );
      coveredPairs.add(pairKey);
    }
  }

  if (sources.length === 0 && receptors.length > 0) {
    for (const rec of receptors) {
      linkages.push(
        Object.freeze({
          id: `csm-auto-no-source-${rec.id}`,
          sourceId: null,
          pathwayId: pathways[0]?.id ?? null,
          receptorId: rec.id,
          mechanismLabel: 'Ausência de fonte ativa identificada',
          status: 'incomplete',
          distanceMeters: null,
          evidenceObservationIds: Object.freeze([]),
          rationale: `Receptor "${rec.label}" sem fonte ativa identificada — rota incompleta.`,
        }),
      );
    }
  }

  const completeLinkagesCount = linkages.filter((l) => l.status === 'complete').length;
  const potentialLinkagesCount = linkages.filter((l) => l.status === 'potential').length;
  const incompleteLinkagesCount = linkages.filter((l) => l.status === 'incomplete').length;

  // Confidence Grade A / B / C with explicit rationale
  const invariants = evaluatePhysicalInvariantsL1(snapshot);
  const violatedInvariants = invariants.checks.filter((c) => c.verdict === 'violated');
  const sampledElementCount = obsByElement.size;
  const totalObsCount = snapshot.observations.length;
  const tiersPresent =
    (sources.length > 0 ? 1 : 0) +
    (pathways.length > 0 ? 1 : 0) +
    (receptors.length > 0 ? 1 : 0);

  let confidenceGrade: CsmConfidenceGrade;
  const confidenceRationale: string[] = [];

  if (
    tiersPresent === 3 &&
    totalObsCount >= 3 &&
    sampledElementCount >= 2 &&
    violatedInvariants.length === 0 &&
    linkages.length > 0
  ) {
    confidenceGrade = 'A';
    confidenceRationale.push(
      `Grau A (Alta Confiança): tríade completa Fonte (${sources.length}) → Rota (${pathways.length}) → Receptor (${receptors.length}).`,
    );
    confidenceRationale.push(
      `Suporte empírico robusto: ${totalObsCount} observação(ões) em ${sampledElementCount} elemento(s) e ${distinctCampaigns.size} campanha(s), com 0 violações de invariantes físicos L1.`,
    );
  } else if (tiersPresent >= 2 && totalObsCount >= 1 && violatedInvariants.length <= 1) {
    confidenceGrade = 'B';
    confidenceRationale.push(
      `Grau B (Confiança Moderada / Preliminar): ${tiersPresent}/3 camadas CSM presentes com ${totalObsCount} observação(ões) em ${sampledElementCount} elemento(s).`,
    );
    if (tiersPresent < 3) {
      confidenceRationale.push(
        'Para atingir Grau A, completar mapeamento de todas as camadas (Fonte, Rota e Receptor).',
      );
    }
    if (totalObsCount < 3 || sampledElementCount < 2) {
      confidenceRationale.push(
        'Para atingir Grau A, ampliar amostragem para ao menos 3 leituras em 2 ou mais pontos distintos.',
      );
    }
    if (violatedInvariants.length > 0) {
      confidenceRationale.push(
        `${violatedInvariants.length} invariante(s) físico(s) L1 com violação pendente de saneamento.`,
      );
    }
  } else {
    confidenceGrade = 'C';
    confidenceRationale.push(
      `Grau C (Triagem Conceitual / Baixa Confiança): ${tiersPresent}/3 camadas CSM presentes, ${totalObsCount} observação(ões) analíticas e ${violatedInvariants.length} violação(ões) L1.`,
    );
    if (totalObsCount === 0) {
      confidenceRationale.push('Ausência de dados analíticos empíricos vinculados ao modelo.');
    }
  }

  confidenceRationale.push(
    `Vínculos derivados: ${completeLinkagesCount} completo(s), ${potentialLinkagesCount} potencial(is), ${incompleteLinkagesCount} incompleto(s).`,
  );

  const modelTitle = options?.title?.trim() || `Modelo Conceitual (CSM) — ${snapshot.title}`;

  const canonicalModelPayload = {
    standardBasis: 'ASTM-E1689-20-Universal',
    projectId: snapshot.projectId,
    csmVersion,
    confidenceGrade,
    nodes: nodes.map((n) => ({ id: n.id, role: n.role, family: n.family })),
    linkages: linkages.map((l) => ({
      id: l.id,
      sourceId: l.sourceId,
      pathwayId: l.pathwayId,
      receptorId: l.receptorId,
      status: l.status,
    })),
  };
  const modelSha256 = sha256HexSync(jcsCanonicalize(canonicalModelPayload));

  const svgW = 860;
  const svgH = Math.max(
    360,
    130 + Math.max(sources.length, pathways.length, receptors.length, 2) * 58,
  );
  const diagramInner = renderCsmFlowInnerSvg({
    title: modelTitle,
    csmVersion,
    confidenceGrade,
    sources,
    pathways,
    receptors,
    linkages,
    x: 0,
    y: 0,
    width: svgW,
    height: svgH,
    markerPrefix: `csm-v${csmVersion}`,
  });
  const diagramSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="${escapeXml(modelTitle)}"><title>${escapeXml(modelTitle)}</title>${diagramInner}</svg>`;

  return Object.freeze({
    csmVersion,
    projectId: snapshot.projectId,
    title: modelTitle,
    standardBasis: 'ASTM-E1689-20-Universal',
    nodes: Object.freeze(nodes),
    sources: Object.freeze(sources),
    pathways: Object.freeze(pathways),
    receptors: Object.freeze(receptors),
    linkages: Object.freeze(linkages),
    completeLinkagesCount,
    potentialLinkagesCount,
    incompleteLinkagesCount,
    confidenceGrade,
    confidenceRationale: Object.freeze(confidenceRationale),
    modelSha256,
    diagramSvg,
  });
}

// ---------------------------------------------------------------------------
// 1. Universal Cartographic Figure Factory (Print-Ready SVG)
// ---------------------------------------------------------------------------

export interface CartographicFigureSpec {
  readonly kind: CartographicFigureKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly paperSize: CartographicPaperSize;
  readonly crsEpsg: number;
  readonly northType: CartographicNorthType;
  readonly scaleDenominator?: number;
  readonly authorLabel: string;
  readonly technicalCredentialLabel: string;
  readonly referenceDateIso: string;
  readonly normativePackLabel: string;
  readonly snapshot: TwinProjectSnapshot;
  readonly figureNumber?: string;
  readonly humanJudgmentDisclaimer?: string;
  readonly parameterKey?: string;
  readonly chartScaleMode?: CampaignChartScaleMode;
  readonly thresholdValue?: number;
  readonly thresholdUnit?: string;
}

export interface CartographicFigurePlateResult {
  readonly kind: CartographicFigureKind;
  readonly paperSize: CartographicPaperSize;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly viewBoxWidth: number;
  readonly viewBoxHeight: number;
  readonly crsEpsg: number;
  readonly crsLabel: string;
  readonly northType: CartographicNorthType;
  readonly northLabel: string;
  readonly scaleDenominator: StandardScaleDenominator;
  readonly scaleText: string;
  readonly sha256Full: string;
  readonly sha256Short: string;
  readonly svg: string;
}

interface SpatialBounds2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly spanX: number;
  readonly spanY: number;
  readonly spanZ: number;
}

function computeSnapshotSpatialBounds(snapshot: TwinProjectSnapshot): SpatialBounds2D {
  if (snapshot.elements.length === 0) {
    return {
      minX: -50,
      maxX: 50,
      minY: -50,
      maxY: 50,
      minZ: -15,
      maxZ: 5,
      spanX: 100,
      spanY: 100,
      spanZ: 20,
    };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const el of snapshot.elements) {
    const halfW = Math.max(1, el.dimensions.width / 2);
    const halfD = Math.max(1, el.dimensions.depth / 2);
    const halfH = Math.max(0.5, el.dimensions.height / 2);
    if (el.position.x - halfW < minX) minX = el.position.x - halfW;
    if (el.position.x + halfW > maxX) maxX = el.position.x + halfW;
    if (el.position.y - halfD < minY) minY = el.position.y - halfD;
    if (el.position.y + halfD > maxY) maxY = el.position.y + halfD;
    if (el.position.z - halfH < minZ) minZ = el.position.z - halfH;
    if (el.position.z + halfH > maxZ) maxZ = el.position.z + halfH;
  }

  const padX = Math.max(5, (maxX - minX) * 0.12);
  const padY = Math.max(5, (maxY - minY) * 0.12);
  minX -= padX;
  maxX += padX;
  minY -= padY;
  maxY += padY;
  if (maxZ - minZ < 2) {
    minZ -= 5;
    maxZ += 2;
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    spanX: Math.max(10, maxX - minX),
    spanY: Math.max(10, maxY - minY),
    spanZ: Math.max(2, maxZ - minZ),
  };
}

/**
 * Rounds any requested or extent-derived scale denominator cleanly upward to
 * the standard cartographic scale ladder (1:100 .. 1:10000).
 */
export function snapToStandardScaleDenominator(
  requestedDenominator: number | undefined,
  extentMetersX: number,
  extentMetersY: number,
  frameWidthMm: number,
  frameHeightMm: number,
): StandardScaleDenominator {
  let raw = requestedDenominator;
  if (raw === undefined || !Number.isFinite(raw) || raw <= 0) {
    const safeW = Math.max(0.05, frameWidthMm / 1000);
    const safeH = Math.max(0.05, frameHeightMm / 1000);
    raw = Math.max(extentMetersX / safeW, extentMetersY / safeH) * 1.1;
  }
  for (const standard of STANDARD_SCALE_DENOMINATORS) {
    if (raw <= standard) {
      return standard;
    }
  }
  return STANDARD_SCALE_DENOMINATORS[STANDARD_SCALE_DENOMINATORS.length - 1] ?? 10000;
}

function getFamilyColor(family: TwinElementFamily): string {
  switch (family) {
    case 'monitoring_well':
      return CARTOGRAPHIC_FIGURE_PALETTE.primaryBright;
    case 'contaminant_plume':
      return CARTOGRAPHIC_FIGURE_PALETTE.accentCoral;
    case 'sensitive_receptor':
      return CARTOGRAPHIC_FIGURE_PALETTE.accentAqua;
    case 'emission_source':
      return CARTOGRAPHIC_FIGURE_PALETTE.accentGold;
    case 'engineered_structure':
      return CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep;
    case 'water_body':
      return ECBYTS_BRAND_PALETTE.tealBright;
    case 'iot_sensor':
      return ECBYTS_BRAND_PALETTE.tealPetroleum;
    case 'soil_stratum':
      return CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle;
  }
}

function getFamilyLegendLabel(family: TwinElementFamily): string {
  switch (family) {
    case 'monitoring_well':
      return 'Poço de Monitoramento (m)';
    case 'contaminant_plume':
      return 'Pluma / Alvo Analítico (ug/L)';
    case 'sensitive_receptor':
      return 'Receptor Sensível (raio m)';
    case 'emission_source':
      return 'Fonte de Emissão / Ativo';
    case 'engineered_structure':
      return 'Estrutura de Engenharia (m)';
    case 'water_body':
      return 'Corpo Hídrico (m)';
    case 'iot_sensor':
      return 'Sensor IoT / Telemetria';
    case 'soil_stratum':
      return 'Estrato Geológico (m)';
  }
}

function renderMapPlateContent(
  snapshot: TwinProjectSnapshot,
  bounds: SpatialBounds2D,
  frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
): string {
  const lines: string[] = [];
  const scale = Math.min((frame.w - 24) / bounds.spanX, (frame.h - 24) / bounds.spanY);
  const cxWorld = (bounds.minX + bounds.maxX) / 2;
  const cyWorld = (bounds.minY + bounds.maxY) / 2;
  const toSvgX = (wx: number): number => frame.x + frame.w / 2 + (wx - cxWorld) * scale;
  const toSvgY = (wy: number): number => frame.y + frame.h / 2 - (wy - cyWorld) * scale;

  // Draw strata first as soft background polygons
  for (const el of snapshot.elements) {
    if (el.family !== 'soil_stratum') continue;
    const rw = Math.min(frame.w - 16, Math.max(20, el.dimensions.width * scale));
    const rh = Math.min(frame.h - 16, Math.max(20, el.dimensions.depth * scale));
    const sx = toSvgX(el.position.x) - rw / 2;
    const sy = toSvgY(el.position.y) - rh / 2;
    lines.push(
      `<rect data-element="${escapeXml(el.id)}" x="${fmtSvgNum(sx)}" y="${fmtSvgNum(sy)}" width="${fmtSvgNum(rw)}" height="${fmtSvgNum(rh)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1" stroke-dasharray="5 3"/>`,
    );
  }

  // Draw plumes and water bodies
  for (const el of snapshot.elements) {
    if (el.family !== 'contaminant_plume' && el.family !== 'water_body') continue;
    const rx = Math.max(12, (el.dimensions.width * scale) / 2);
    const ry = Math.max(10, (el.dimensions.depth * scale) / 2);
    const sx = toSvgX(el.position.x);
    const sy = toSvgY(el.position.y);
    const fill = getFamilyColor(el.family);
    lines.push(
      `<ellipse data-element="${escapeXml(el.id)}" cx="${fmtSvgNum(sx)}" cy="${fmtSvgNum(sy)}" rx="${fmtSvgNum(rx)}" ry="${fmtSvgNum(ry)}" fill="${fill}" fill-opacity="0.22" stroke="${fill}" stroke-width="1.8"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(sx)}" y="${fmtSvgNum(sy + 4)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="11" font-weight="600" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(el.label, 28))}</text>`,
    );
  }

  // Draw point & structure elements on top
  for (const el of snapshot.elements) {
    if (
      el.family === 'soil_stratum' ||
      el.family === 'contaminant_plume' ||
      el.family === 'water_body'
    ) {
      continue;
    }
    const sx = toSvgX(el.position.x);
    const sy = toSvgY(el.position.y);
    const color = getFamilyColor(el.family);

    if (el.family === 'monitoring_well') {
      lines.push(
        `<circle data-element="${escapeXml(el.id)}" cx="${fmtSvgNum(sx)}" cy="${fmtSvgNum(sy)}" r="6" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${color}" stroke-width="2.2"/>`,
      );
      lines.push(
        `<circle cx="${fmtSvgNum(sx)}" cy="${fmtSvgNum(sy)}" r="2.2" fill="${color}"/>`,
      );
    } else if (el.family === 'sensitive_receptor') {
      lines.push(
        `<polygon data-element="${escapeXml(el.id)}" points="${fmtSvgNum(sx)},${fmtSvgNum(sy - 7)} ${fmtSvgNum(sx + 7)},${fmtSvgNum(sy)} ${fmtSvgNum(sx)},${fmtSvgNum(sy + 7)} ${fmtSvgNum(sx - 7)},${fmtSvgNum(sy)}" fill="${color}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1.2"/>`,
      );
    } else {
      const rw = Math.max(10, Math.min(44, el.dimensions.width * scale));
      const rh = Math.max(10, Math.min(34, el.dimensions.depth * scale));
      lines.push(
        `<rect data-element="${escapeXml(el.id)}" x="${fmtSvgNum(sx - rw / 2)}" y="${fmtSvgNum(sy - rh / 2)}" width="${fmtSvgNum(rw)}" height="${fmtSvgNum(rh)}" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="1.6"/>`,
      );
    }

    lines.push(
      `<text x="${fmtSvgNum(sx + 9)}" y="${fmtSvgNum(sy - 6)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="11" font-weight="600" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(el.label, 24))}</text>`,
    );
  }

  return lines.join('');
}

function renderSectionPlateContent(
  snapshot: TwinProjectSnapshot,
  bounds: SpatialBounds2D,
  frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
): string {
  const lines: string[] = [];
  const padX = 28;
  const padY = 24;
  const innerW = Math.max(100, frame.w - padX * 2);
  const innerH = Math.max(100, frame.h - padY * 2);
  const toX = (wx: number): number =>
    frame.x + padX + ((wx - bounds.minX) / bounds.spanX) * innerW;
  const toZ = (wz: number): number =>
    frame.y + padY + ((bounds.maxZ - wz) / bounds.spanZ) * innerH;

  // Ground surface reference line (z = 0)
  const groundY = toZ(0);
  if (groundY >= frame.y && groundY <= frame.y + frame.h) {
    lines.push(
      `<line x1="${fmtSvgNum(frame.x + padX)}" y1="${fmtSvgNum(groundY)}" x2="${fmtSvgNum(frame.x + frame.w - padX)}" y2="${fmtSvgNum(groundY)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1.8"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(frame.x + padX + 4)}" y="${fmtSvgNum(groundY - 5)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">Superfície (Z = 0,0 m)</text>`,
    );
  }

  // Strata bands
  for (const el of snapshot.elements) {
    if (el.family !== 'soil_stratum') continue;
    const topY = toZ(el.position.z + el.dimensions.height / 2);
    const botY = toZ(el.position.z - el.dimensions.height / 2);
    lines.push(
      `<rect x="${fmtSvgNum(frame.x + padX)}" y="${fmtSvgNum(topY)}" width="${fmtSvgNum(innerW)}" height="${fmtSvgNum(Math.max(8, botY - topY))}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentGold}" fill-opacity="0.14" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(frame.x + padX + 8)}" y="${fmtSvgNum((topY + botY) / 2 + 4)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="11" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(el.label, 38))}</text>`,
    );
  }

  // Plumes in section
  for (const el of snapshot.elements) {
    if (el.family !== 'contaminant_plume') continue;
    const cx = toX(el.position.x);
    const cy = toZ(el.position.z);
    const rx = Math.max(16, (el.dimensions.width / bounds.spanX) * innerW * 0.5);
    const ry = Math.max(10, (el.dimensions.height / bounds.spanZ) * innerH * 0.5);
    lines.push(
      `<ellipse cx="${fmtSvgNum(cx)}" cy="${fmtSvgNum(cy)}" rx="${fmtSvgNum(rx)}" ry="${fmtSvgNum(ry)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" fill-opacity="0.25" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="1.6"/>`,
    );
  }

  // Water table connecting monitoring wells
  const waterPoints: { x: number; y: number }[] = [];
  for (const el of snapshot.elements) {
    if (el.family !== 'monitoring_well') continue;
    const wx = toX(el.position.x);
    const topY = toZ(0);
    const botY = toZ(el.position.z);
    lines.push(
      `<line x1="${fmtSvgNum(wx)}" y1="${fmtSvgNum(topY)}" x2="${fmtSvgNum(wx)}" y2="${fmtSvgNum(botY)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}" stroke-width="3"/>`,
    );
    const screenTop = el.attributes['screenTopM'];
    const screenBot = el.attributes['screenBottomM'];
    if (typeof screenTop === 'number' && typeof screenBot === 'number') {
      lines.push(
        `<line x1="${fmtSvgNum(wx)}" y1="${fmtSvgNum(toZ(screenTop))}" x2="${fmtSvgNum(wx)}" y2="${fmtSvgNum(toZ(screenBot))}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentAqua}" stroke-width="4.5" stroke-dasharray="3 2"/>`,
      );
    }
    const wl = el.attributes['waterLevelM'];
    if (typeof wl === 'number' && Number.isFinite(wl)) {
      waterPoints.push({ x: wx, y: toZ(wl) });
    }
    lines.push(
      `<text x="${fmtSvgNum(wx)}" y="${fmtSvgNum(Math.max(frame.y + 16, topY - 10))}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(truncateText(el.label, 16))}</text>`,
    );
  }

  if (waterPoints.length >= 2) {
    waterPoints.sort((a, b) => a.x - b.x);
    const pts = waterPoints.map((p) => `${fmtSvgNum(p.x)},${fmtSvgNum(p.y)}`).join(' ');
    lines.push(
      `<polyline fill="none" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryBright}" stroke-width="2" stroke-dasharray="6 3" points="${pts}"/>`,
    );
  }

  return lines.join('');
}

function renderTransposedTableInnerSvg(
  comparison: CampaignComparisonView,
  frame: { readonly x: number; readonly y: number; readonly w: number; readonly h: number },
): string {
  const { columns, rows } = comparison.transposedTable;
  const lines: string[] = [];
  lines.push(
    `<rect x="${fmtSvgNum(frame.x)}" y="${fmtSvgNum(frame.y)}" width="${fmtSvgNum(frame.w)}" height="${fmtSvgNum(frame.h)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );

  const visibleCols = columns.slice(0, 6);
  const visibleRows = rows.slice(0, 14);
  const paramColW = Math.min(180, frame.w * 0.28);
  const unitColW = 58;
  const dataColW =
    visibleCols.length > 0
      ? Math.max(60, (frame.w - paramColW - unitColW - 16) / visibleCols.length)
      : 100;

  const startX = frame.x + 8;
  const headerY = frame.y + 10;
  const rowH = 26;

  // Header row
  lines.push(
    `<rect x="${fmtSvgNum(startX)}" y="${fmtSvgNum(headerY)}" width="${fmtSvgNum(frame.w - 16)}" height="${rowH}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}"/>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(startX + 8)}" y="${fmtSvgNum(headerY + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">Parâmetro</text>`,
  );
  lines.push(
    `<text x="${fmtSvgNum(startX + paramColW + 6)}" y="${fmtSvgNum(headerY + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">Unid.</text>`,
  );

  for (let c = 0; c < visibleCols.length; c += 1) {
    const col = visibleCols[c];
    if (col === undefined) continue;
    const cx = startX + paramColW + unitColW + c * dataColW;
    lines.push(
      `<text x="${fmtSvgNum(cx + 6)}" y="${fmtSvgNum(headerY + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">${escapeXml(truncateText(col.headerLabel, 18))}</text>`,
    );
  }

  // Body rows
  for (let r = 0; r < visibleRows.length; r += 1) {
    const row = visibleRows[r];
    if (row === undefined) continue;
    const ry = headerY + rowH + r * rowH;
    const bg =
      r % 2 === 0
        ? CARTOGRAPHIC_FIGURE_PALETTE.paperWhite
        : CARTOGRAPHIC_FIGURE_PALETTE.panelSurface;
    lines.push(
      `<rect x="${fmtSvgNum(startX)}" y="${fmtSvgNum(ry)}" width="${fmtSvgNum(frame.w - 16)}" height="${rowH}" fill="${bg}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridContrast}" stroke-width="0.9"/>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(startX + 8)}" y="${fmtSvgNum(ry + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5" font-weight="600" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(row.parameterKey, 24))}</text>`,
    );
    lines.push(
      `<text x="${fmtSvgNum(startX + paramColW + 6)}" y="${fmtSvgNum(ry + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(row.unit)}</text>`,
    );

    for (let c = 0; c < visibleCols.length; c += 1) {
      const cell = row.cells[c];
      if (cell === undefined) continue;
      const cx = startX + paramColW + unitColW + c * dataColW;
      if (cell.exceedsThreshold) {
        lines.push(
          `<rect x="${fmtSvgNum(cx + 1)}" y="${fmtSvgNum(ry + 2)}" width="${fmtSvgNum(dataColW - 4)}" height="${rowH - 4}" rx="2" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" fill-opacity="0.18" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="1"/>`,
        );
      }
      const textColor = cell.exceedsThreshold
        ? CARTOGRAPHIC_FIGURE_PALETTE.accentCoral
        : cell.isBelowLq
          ? CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep
          : CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite;
      lines.push(
        `<text x="${fmtSvgNum(cx + 6)}" y="${fmtSvgNum(ry + 17)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" font-weight="${cell.exceedsThreshold ? '700' : '400'}" fill="${textColor}">${escapeXml(truncateText(cell.displayValue, 16))}</text>`,
      );
    }
  }

  if (comparison.omissionWarning !== null) {
    lines.push(
      `<text x="${fmtSvgNum(startX + 4)}" y="${fmtSvgNum(frame.y + frame.h - 10)}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5" font-weight="600" fill="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}">${escapeXml(truncateText(comparison.omissionWarning, 110))}</text>`,
    );
  }

  return lines.join('');
}

export function buildCartographicFigurePlate(
  spec: CartographicFigureSpec,
): CartographicFigurePlateResult {
  const paper = CARTOGRAPHIC_PAPER_DIMENSIONS[spec.paperSize];
  const W = paper.viewBoxWidth;
  const H = paper.viewBoxHeight;
  const isLandscape = paper.orientation === 'landscape';

  const outerMargin = 18;
  const innerMargin = 28;
  const sidebarW = isLandscape ? (spec.paperSize === 'A3_LANDSCAPE' ? 350 : 296) : 0;
  const bottomBandH = isLandscape ? 0 : 284;

  const mapFrame = isLandscape
    ? {
        x: 78,
        y: 68,
        w: W - 78 - sidebarW - 44,
        h: H - 68 - 64,
      }
    : {
        x: 78,
        y: 68,
        w: W - 78 - 46,
        h: H - 68 - bottomBandH - 58,
      };

  const bounds = computeSnapshotSpatialBounds(spec.snapshot);
  const pxPerMm = W / paper.widthMm;
  const frameWidthMm = mapFrame.w / pxPerMm;
  const frameHeightMm = mapFrame.h / pxPerMm;

  const scaleDenominator = snapToStandardScaleDenominator(
    spec.scaleDenominator,
    bounds.spanX,
    bounds.spanY,
    frameWidthMm,
    frameHeightMm,
  );
  const scaleText = `1:${scaleDenominator}`;
  const crsLabel = `EPSG:${spec.crsEpsg}`;
  const northLabel =
    spec.northType === 'grid_north' ? 'Norte de Quadrícula' : 'Norte Verdadeiro';
  const disclaimer = spec.humanJudgmentDisclaimer?.trim() || DEFAULT_HUMAN_JUDGMENT_DISCLAIMER;

  const digestPayload = {
    kind: spec.kind,
    title: spec.title,
    subtitle: spec.subtitle ?? null,
    paperSize: spec.paperSize,
    crsEpsg: spec.crsEpsg,
    northType: spec.northType,
    scaleDenominator,
    authorLabel: spec.authorLabel,
    technicalCredentialLabel: spec.technicalCredentialLabel,
    referenceDateIso: spec.referenceDateIso,
    normativePackLabel: spec.normativePackLabel,
    snapshot: spec.snapshot,
  };
  const sha256Full = sha256HexSync(jcsCanonicalize(digestPayload));
  const sha256Short = sha256Full.slice(0, 16);

  const svgParts: string[] = [];

  // Paper background & double cartographic neatline
  svgParts.push(
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}"/>`,
  );
  svgParts.push(
    `<rect data-neatline="outer" x="${outerMargin}" y="${outerMargin}" width="${W - outerMargin * 2}" height="${H - outerMargin * 2}" fill="none" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}" stroke-width="2.4"/>`,
  );
  svgParts.push(
    `<rect data-neatline="inner" x="${innerMargin}" y="${innerMargin}" width="${W - innerMargin * 2}" height="${H - innerMargin * 2}" fill="none" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1"/>`,
  );

  // Coordinate grid & labeled ticks (EPSG)
  svgParts.push(
    `<rect data-viewport="main" x="${fmtSvgNum(mapFrame.x)}" y="${fmtSvgNum(mapFrame.y)}" width="${fmtSvgNum(mapFrame.w)}" height="${fmtSvgNum(mapFrame.h)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1.2"/>`,
  );

  const gridCols = 4;
  const gridRows = 4;
  for (let c = 0; c <= gridCols; c += 1) {
    const gx = mapFrame.x + (mapFrame.w * c) / gridCols;
    const worldE = bounds.minX + (bounds.spanX * c) / gridCols;
    if (c > 0 && c < gridCols) {
      svgParts.push(
        `<line data-grid="easting" x1="${fmtSvgNum(gx)}" y1="${fmtSvgNum(mapFrame.y)}" x2="${fmtSvgNum(gx)}" y2="${fmtSvgNum(mapFrame.y + mapFrame.h)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridContrast}" stroke-width="1.1"/>`,
      );
    }
    svgParts.push(
      `<line x1="${fmtSvgNum(gx)}" y1="${fmtSvgNum(mapFrame.y - 6)}" x2="${fmtSvgNum(gx)}" y2="${fmtSvgNum(mapFrame.y)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1"/>`,
    );
    svgParts.push(
      `<line x1="${fmtSvgNum(gx)}" y1="${fmtSvgNum(mapFrame.y + mapFrame.h)}" x2="${fmtSvgNum(gx)}" y2="${fmtSvgNum(mapFrame.y + mapFrame.h + 6)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1"/>`,
    );
    const eLabel = `E ${fmtSvgNum(worldE, 1)} m`;
    svgParts.push(
      `<text x="${fmtSvgNum(gx)}" y="${fmtSvgNum(mapFrame.y - 10)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(eLabel)}</text>`,
    );
    svgParts.push(
      `<text x="${fmtSvgNum(gx)}" y="${fmtSvgNum(mapFrame.y + mapFrame.h + 19)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(eLabel)}</text>`,
    );
  }

  for (let r = 0; r <= gridRows; r += 1) {
    const gy = mapFrame.y + (mapFrame.h * r) / gridRows;
    const worldN = bounds.maxY - (bounds.spanY * r) / gridRows;
    if (r > 0 && r < gridRows) {
      svgParts.push(
        `<line data-grid="northing" x1="${fmtSvgNum(mapFrame.x)}" y1="${fmtSvgNum(gy)}" x2="${fmtSvgNum(mapFrame.x + mapFrame.w)}" y2="${fmtSvgNum(gy)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridContrast}" stroke-width="1.1"/>`,
      );
    }
    svgParts.push(
      `<line x1="${fmtSvgNum(mapFrame.x - 6)}" y1="${fmtSvgNum(gy)}" x2="${fmtSvgNum(mapFrame.x)}" y2="${fmtSvgNum(gy)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="1"/>`,
    );
    const nLabel = `N ${fmtSvgNum(worldN, 1)}`;
    svgParts.push(
      `<text x="${fmtSvgNum(mapFrame.x - 9)}" y="${fmtSvgNum(gy + 3.5)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(nLabel)}</text>`,
    );
  }

  // CRS badge at top-left inside neatline
  svgParts.push(
    `<text x="${fmtSvgNum(mapFrame.x)}" y="${fmtSvgNum(mapFrame.y - 24)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="11" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(`Grade de Coordenadas (${crsLabel}) — ${spec.snapshot.projectId}`)}</text>`,
  );

  // Main figure content clipped cleanly inside viewport
  const clipId = `fig-vp-${sha256Short.slice(0, 8)}`;
  svgParts.push(
    `<defs><clipPath id="${clipId}"><rect x="${fmtSvgNum(mapFrame.x)}" y="${fmtSvgNum(mapFrame.y)}" width="${fmtSvgNum(mapFrame.w)}" height="${fmtSvgNum(mapFrame.h)}"/></clipPath></defs>`,
  );

  let mainContentSvg = '';
  if (spec.kind === 'map_plate') {
    mainContentSvg = renderMapPlateContent(spec.snapshot, bounds, mapFrame);
  } else if (spec.kind === 'section_plate') {
    mainContentSvg = renderSectionPlateContent(spec.snapshot, bounds, mapFrame);
  } else if (spec.kind === 'chart_log') {
    const comp = buildCampaignComparisonView(spec.snapshot, {
      ...(spec.parameterKey !== undefined ? { parameterKey: spec.parameterKey } : {}),
      scaleMode: spec.chartScaleMode ?? 'log10',
      ...(spec.thresholdValue !== undefined ? { thresholdValue: spec.thresholdValue } : {}),
      ...(spec.thresholdUnit !== undefined ? { thresholdUnit: spec.thresholdUnit } : {}),
      chartWidthPx: mapFrame.w,
      chartHeightPx: mapFrame.h,
    });
    mainContentSvg = renderCampaignChartInnerSvg({
      series: comp.series,
      scaleMode: comp.scaleMode,
      activeUnit: comp.activeUnit,
      thresholdValue: comp.thresholdValue,
      thresholdUnit: comp.thresholdUnit,
      x: mapFrame.x + 4,
      y: mapFrame.y + 4,
      width: mapFrame.w - 8,
      height: mapFrame.h - 8,
      title: spec.title,
      decimalSeparator: ',',
      omissionWarning: comp.omissionWarning,
    });
  } else if (spec.kind === 'table_transposed') {
    const comp = buildCampaignComparisonView(spec.snapshot, {
      ...(spec.parameterKey !== undefined ? { parameterKey: spec.parameterKey } : {}),
      scaleMode: spec.chartScaleMode ?? 'log10',
      ...(spec.thresholdValue !== undefined ? { thresholdValue: spec.thresholdValue } : {}),
      ...(spec.thresholdUnit !== undefined ? { thresholdUnit: spec.thresholdUnit } : {}),
    });
    mainContentSvg = renderTransposedTableInnerSvg(comp, {
      x: mapFrame.x + 6,
      y: mapFrame.y + 6,
      w: mapFrame.w - 12,
      h: mapFrame.h - 12,
    });
  } else {
    const csm = buildConceptualSystemModel(spec.snapshot, { title: spec.title });
    mainContentSvg = renderCsmFlowInnerSvg({
      title: csm.title,
      csmVersion: csm.csmVersion,
      confidenceGrade: csm.confidenceGrade,
      sources: csm.sources,
      pathways: csm.pathways,
      receptors: csm.receptors,
      linkages: csm.linkages,
      x: mapFrame.x + 6,
      y: mapFrame.y + 6,
      width: mapFrame.w - 12,
      height: mapFrame.h - 12,
      markerPrefix: `plate-${sha256Short.slice(0, 6)}`,
    });
  }

  svgParts.push(`<g clip-path="url(#${clipId})">${mainContentSvg}</g>`);

  // Technical panels geometry (Sidebar in landscape, 3-column bottom band in portrait)
  const panelBox = isLandscape
    ? { x: W - innerMargin - sidebarW, y: innerMargin + 8, w: sidebarW - 8, h: H - innerMargin * 2 - 16 }
    : { x: innerMargin + 8, y: H - innerMargin - bottomBandH, w: W - innerMargin * 2 - 16, h: bottomBandH - 8 };

  const northScaleRect = isLandscape
    ? { x: panelBox.x, y: panelBox.y, w: panelBox.w, h: Math.round(panelBox.h * 0.15) }
    : { x: panelBox.x, y: panelBox.y, w: Math.round(panelBox.w * 0.27), h: Math.round(panelBox.h * 0.48) };

  const insetRect = isLandscape
    ? {
        x: panelBox.x,
        y: northScaleRect.y + northScaleRect.h + 8,
        w: panelBox.w,
        h: Math.round(panelBox.h * 0.2),
      }
    : {
        x: panelBox.x,
        y: northScaleRect.y + northScaleRect.h + 8,
        w: northScaleRect.w,
        h: panelBox.h - northScaleRect.h - 8,
      };

  const legendRect = isLandscape
    ? {
        x: panelBox.x,
        y: insetRect.y + insetRect.h + 8,
        w: panelBox.w,
        h: Math.round(panelBox.h * 0.25),
      }
    : {
        x: panelBox.x + northScaleRect.w + 8,
        y: panelBox.y,
        w: Math.round(panelBox.w * 0.3),
        h: panelBox.h,
      };

  const stampRect = isLandscape
    ? {
        x: panelBox.x,
        y: legendRect.y + legendRect.h + 8,
        w: panelBox.w,
        h: panelBox.y + panelBox.h - (legendRect.y + legendRect.h + 8),
      }
    : {
        x: legendRect.x + legendRect.w + 8,
        y: panelBox.y,
        w: panelBox.x + panelBox.w - (legendRect.x + legendRect.w + 8),
        h: panelBox.h,
      };

  // --- Panel A: Declared North Arrow + Graphical & Numerical Scale Bar ---
  svgParts.push(
    `<rect data-block="north-scale" x="${northScaleRect.x}" y="${northScaleRect.y}" width="${northScaleRect.w}" height="${northScaleRect.h}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );

  // North Arrow (left side of block)
  const naX = northScaleRect.x + 34;
  const naY = northScaleRect.y + 18;
  svgParts.push(
    `<g data-north-type="${spec.northType}">` +
      `<polygon points="${naX},${naY} ${naX + 10},${naY + 30} ${naX},${naY + 23}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}"/>` +
      `<polygon points="${naX},${naY} ${naX - 10},${naY + 30} ${naX},${naY + 23}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}" stroke-width="1.2"/>` +
      `<text x="${naX}" y="${naY - 4}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">N</text>` +
      `<text x="${naX + 18}" y="${naY + 12}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="11" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(northLabel)}</text>` +
      `<text x="${naX + 18}" y="${naY + 26}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(crsLabel)}</text>` +
      `</g>`,
  );

  // Graphical & numerical scale bar (bottom of block)
  const sbX = northScaleRect.x + 16;
  const sbY = northScaleRect.y + northScaleRect.h - 26;
  const sbTotalW = Math.min(140, northScaleRect.w - 32);
  const segCount = 4;
  const segW = sbTotalW / segCount;
  // Bar represents real meters proportional to scaleDenominator (e.g. 40 mm on sheet = 0.04 * scaleDenominator meters)
  const barMetersTotal = Number((0.04 * scaleDenominator).toFixed(1));
  const barMetersHalf = Number((barMetersTotal / 2).toFixed(1));

  svgParts.push(`<g data-scale-bar="${scaleText}">`);
  for (let s = 0; s < segCount; s += 1) {
    const fill =
      s % 2 === 0
        ? CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep
        : CARTOGRAPHIC_FIGURE_PALETTE.paperWhite;
    svgParts.push(
      `<rect x="${fmtSvgNum(sbX + s * segW)}" y="${fmtSvgNum(sbY)}" width="${fmtSvgNum(segW)}" height="7" fill="${fill}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="0.9"/>`,
    );
  }
  svgParts.push(
    `<text x="${fmtSvgNum(sbX)}" y="${fmtSvgNum(sbY + 18)}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">0</text>` +
      `<text x="${fmtSvgNum(sbX + sbTotalW / 2)}" y="${fmtSvgNum(sbY + 18)}" text-anchor="middle" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(`${barMetersHalf} m`)}</text>` +
      `<text x="${fmtSvgNum(sbX + sbTotalW)}" y="${fmtSvgNum(sbY + 18)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(`${barMetersTotal} m`)}</text>` +
      `<text x="${fmtSvgNum(northScaleRect.x + northScaleRect.w - 12)}" y="${fmtSvgNum(sbY + 7)}" text-anchor="end" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="11" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(`Escala ${scaleText}`)}</text>` +
      `</g>`,
  );

  // --- Panel B: Location Inset Box ---
  svgParts.push(
    `<rect data-block="location-inset" x="${insetRect.x}" y="${insetRect.y}" width="${insetRect.w}" height="${insetRect.h}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );
  svgParts.push(
    `<rect x="${insetRect.x}" y="${insetRect.y}" width="${insetRect.w}" height="22" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="0.8"/>`,
  );
  svgParts.push(
    `<text x="${insetRect.x + 8}" y="${insetRect.y + 15}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="10.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">LOCALIZAÇÃO / ENQUADRAMENTO</text>`,
  );
  const insetBoxX = insetRect.x + 14;
  const insetBoxY = insetRect.y + 28;
  const insetBoxW = insetRect.w - 28;
  const insetBoxH = Math.max(36, insetRect.h - 56);
  svgParts.push(
    `<rect x="${insetBoxX}" y="${insetBoxY}" width="${insetBoxW}" height="${insetBoxH}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridLight}" stroke-width="1"/>`,
  );
  const aoX = insetBoxX + insetBoxW * 0.34;
  const aoY = insetBoxY + insetBoxH * 0.3;
  const aoW = insetBoxW * 0.32;
  const aoH = insetBoxH * 0.4;
  svgParts.push(
    `<rect x="${fmtSvgNum(aoX)}" y="${fmtSvgNum(aoY)}" width="${fmtSvgNum(aoW)}" height="${fmtSvgNum(aoH)}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryBright}" fill-opacity="0.22" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.accentCoral}" stroke-width="1.4"/>`,
  );
  svgParts.push(
    `<line x1="${fmtSvgNum(insetBoxX)}" y1="${fmtSvgNum(aoY + aoH / 2)}" x2="${fmtSvgNum(insetBoxX + insetBoxW)}" y2="${fmtSvgNum(aoY + aoH / 2)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="0.8" stroke-dasharray="3 2"/>`,
  );
  svgParts.push(
    `<line x1="${fmtSvgNum(aoX + aoW / 2)}" y1="${fmtSvgNum(insetBoxY)}" x2="${fmtSvgNum(aoX + aoW / 2)}" y2="${fmtSvgNum(insetBoxY + insetBoxH)}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="0.8" stroke-dasharray="3 2"/>`,
  );
  svgParts.push(
    `<text x="${insetRect.x + 10}" y="${insetRect.y + insetRect.h - 8}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(`Extensão: ${fmtSvgNum(bounds.spanX, 0)}m × ${fmtSvgNum(bounds.spanY, 0)}m | ${crsLabel}`)}</text>`,
  );

  // --- Panel C: Legend with Units ---
  svgParts.push(
    `<rect data-block="legend" x="${legendRect.x}" y="${legendRect.y}" width="${legendRect.w}" height="${legendRect.h}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="1"/>`,
  );
  svgParts.push(
    `<rect x="${legendRect.x}" y="${legendRect.y}" width="${legendRect.w}" height="22" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="0.8"/>`,
  );
  svgParts.push(
    `<text x="${legendRect.x + 8}" y="${legendRect.y + 15}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="10.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">LEGENDA E UNIDADES</text>`,
  );

  const uniqueFamilies = [...new Set(spec.snapshot.elements.map((e) => e.family))];
  const legendEntries: { readonly color: string; readonly label: string }[] =
    uniqueFamilies.length > 0
      ? uniqueFamilies.slice(0, 6).map((fam) => ({
          color: getFamilyColor(fam),
          label: getFamilyLegendLabel(fam),
        }))
      : [
          { color: CARTOGRAPHIC_FIGURE_PALETTE.primaryBright, label: 'Ponto Amostral (m)' },
          { color: CARTOGRAPHIC_FIGURE_PALETTE.accentCoral, label: 'Limite / Excedência (ug/L)' },
          { color: CARTOGRAPHIC_FIGURE_PALETTE.accentAqua, label: 'Receptor Sensível (m)' },
        ];

  for (let i = 0; i < legendEntries.length; i += 1) {
    const item = legendEntries[i];
    if (item === undefined) continue;
    const ly = legendRect.y + 36 + i * 21;
    if (ly > legendRect.y + legendRect.h - 10) break;
    svgParts.push(
      `<rect x="${legendRect.x + 10}" y="${ly - 8}" width="11" height="11" rx="2" fill="${item.color}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}" stroke-width="0.7"/>`,
    );
    svgParts.push(
      `<text x="${legendRect.x + 28}" y="${ly + 1}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(item.label, 32))}</text>`,
    );
  }

  // --- Panel D: Universal Technical Stamp Block (Carimbo Técnico) ---
  svgParts.push(
    `<rect data-block="technical-stamp" x="${stampRect.x}" y="${stampRect.y}" width="${stampRect.w}" height="${stampRect.h}" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}" stroke-width="1.6"/>`,
  );
  svgParts.push(
    `<rect x="${stampRect.x}" y="${stampRect.y}" width="${stampRect.w}" height="28" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}"/>`,
  );
  const figBadge = spec.figureNumber?.trim() || `FIG-${spec.kind.toUpperCase()}`;
  svgParts.push(
    `<text x="${stampRect.x + 10}" y="${stampRect.y + 19}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.paperWhite}">${escapeXml(truncateText(`ECBYTS · ${figBadge}`, 34))}</text>`,
  );

  let cursorY = stampRect.y + 45;
  svgParts.push(
    `<text x="${stampRect.x + 10}" y="${cursorY}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="12.5" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(truncateText(spec.title, 34))}</text>`,
  );
  cursorY += 16;
  if (spec.subtitle !== undefined && spec.subtitle.trim().length > 0) {
    svgParts.push(
      `<text x="${stampRect.x + 10}" y="${cursorY}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10.5" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryBright}">${escapeXml(truncateText(spec.subtitle.trim(), 40))}</text>`,
    );
    cursorY += 15;
  }

  const stampRows: readonly [string, string][] = [
    ['Autor', spec.authorLabel],
    ['Credencial RT', spec.technicalCredentialLabel],
    ['Data Ref.', spec.referenceDateIso],
    ['Escala / CRS', `${scaleText} · ${crsLabel}`],
    ['Norma', spec.normativePackLabel],
    ['SHA-256', sha256Short],
  ];

  for (const [label, value] of stampRows) {
    if (cursorY > stampRect.y + stampRect.h - 46) break;
    svgParts.push(
      `<line x1="${stampRect.x}" y1="${cursorY - 11}" x2="${stampRect.x + stampRect.w}" y2="${cursorY - 11}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.gridLight}" stroke-width="0.8"/>`,
    );
    svgParts.push(
      `<text x="${stampRect.x + 10}" y="${cursorY}" font-family="${ECBYTS_BRAND_FONTS.svgDisplay}" font-size="10" font-weight="700" fill="${CARTOGRAPHIC_FIGURE_PALETTE.primaryDeep}">${escapeXml(`${label}:`)}</text>`,
    );
    const isCredential = label === 'Credencial RT';
    const displayedValue = isCredential ? value : truncateText(value, 28);
    const availableWidth = stampRect.w - 102;
    const estimatedWidth = Array.from(displayedValue).length * 6.2;
    const fitAttribute = isCredential && estimatedWidth > availableWidth
      ? ` textLength="${fmtSvgNum(availableWidth)}" lengthAdjust="spacingAndGlyphs"`
      : '';
    svgParts.push(
      `<text x="${stampRect.x + 92}" y="${cursorY}" font-family="${ECBYTS_BRAND_FONTS.svgMono}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}"${fitAttribute}>${escapeXml(displayedValue)}</text>`,
    );
    cursorY += 17;
  }

  // Human-judgment disclaimer at bottom of technical stamp
  const discWords = disclaimer.split(/\s+/).filter((w) => w.length > 0);
  const discLines: string[] = [];
  let currentLine = '';
  const maxDiscLineChars = isLandscape ? 46 : 56;
  for (const word of discWords) {
    const candidate = currentLine.length === 0 ? word : `${currentLine} ${word}`;
    if (candidate.length <= maxDiscLineChars || currentLine.length === 0) {
      currentLine = candidate;
    } else {
      discLines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine.length > 0) {
    discLines.push(currentLine);
  }
  const renderedDiscLines = discLines.slice(0, 3);
  const discBoxH = Math.max(28, 10 + renderedDiscLines.length * 12);
  const discBoxY = stampRect.y + stampRect.h - discBoxH - 6;
  svgParts.push(`<g role="group" aria-label="${escapeXml(disclaimer)}">`);
  svgParts.push(
    `<rect x="${stampRect.x + 6}" y="${discBoxY}" width="${stampRect.w - 12}" height="${discBoxH}" rx="3" fill="${CARTOGRAPHIC_FIGURE_PALETTE.panelSurface}" stroke="${CARTOGRAPHIC_FIGURE_PALETTE.borderSubtle}" stroke-width="0.8"/>`,
  );
  for (let i = 0; i < renderedDiscLines.length; i += 1) {
    const lineText = renderedDiscLines[i];
    if (lineText === undefined) continue;
    svgParts.push(
      `<text x="${stampRect.x + 11}" y="${discBoxY + 13 + i * 12}" font-family="${ECBYTS_BRAND_FONTS.svgBody}" font-size="10" fill="${CARTOGRAPHIC_FIGURE_PALETTE.inkGraphite}">${escapeXml(lineText)}</text>`,
    );
  }

  svgParts.push('</g>');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${paper.widthMm}mm" height="${paper.heightMm}mm" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(spec.title)}"><title>${escapeXml(spec.title)}</title>${svgParts.join('')}</svg>`;

  return Object.freeze({
    kind: spec.kind,
    paperSize: spec.paperSize,
    widthMm: paper.widthMm,
    heightMm: paper.heightMm,
    viewBoxWidth: W,
    viewBoxHeight: H,
    crsEpsg: spec.crsEpsg,
    crsLabel,
    northType: spec.northType,
    northLabel,
    scaleDenominator,
    scaleText,
    sha256Full,
    sha256Short,
    svg,
  });
}

export function renderCartographicFigureSvg(spec: CartographicFigureSpec): string {
  return buildCartographicFigurePlate(spec).svg;
}

// ---------------------------------------------------------------------------
// 5. Universal PDCA 5W2H Action Plan Engine with Mandatory Evidence & Independent VoE
// ---------------------------------------------------------------------------

export type PdcaActionErrorCode =
  | 'ORPHAN_ACTION_ORIGIN_REQUIRED'
  | 'INVALID_ORIGIN_KIND'
  | 'INVALID_5W2H_FIELD'
  | 'INVALID_EMAIL'
  | 'INVALID_ISO_TIMESTAMP'
  | 'INVALID_MONETARY_AMOUNT'
  | 'INVALID_CURRENCY_CODE'
  | 'INVALID_GUT_SCORE'
  | 'INVALID_STATE_TRANSITION'
  | 'EVIDENCE_REQUIRED_FOR_VERIFICATION'
  | 'INVALID_EVIDENCE_SHA256'
  | 'VERIFIER_EMAIL_REQUIRED'
  | 'EXECUTOR_CANNOT_SELF_VERIFY';

export class PdcaActionError extends Error {
  readonly code: PdcaActionErrorCode;

  constructor(code: PdcaActionErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = 'PdcaActionError';
    this.code = code;
  }
}

export const PDCA_ORIGIN_KINDS = Object.freeze([
  'exceedance',
  'license_condition',
  'audit_finding',
  'anomaly',
  'csm_pathway',
  'custom',
] as const);

export type PdcaOriginKind = (typeof PDCA_ORIGIN_KINDS)[number];

export interface PdcaOriginLink {
  readonly originKind: PdcaOriginKind;
  readonly originId: string;
  readonly originSummary?: string;
}

export type GutScaleValue = 1 | 2 | 3 | 4 | 5;

export type PdcaActionStatus =
  | 'open'
  | 'in_progress'
  | 'awaiting_verification'
  | 'verified';

export type PdcaPhase = 'plan' | 'do' | 'check' | 'act';

export type PdcaPriorityBand = 'critical' | 'high' | 'moderate' | 'low';

export interface PdcaEvidenceAttachment {
  readonly id: string;
  readonly label: string;
  readonly evidenceSha256: string;
  readonly uploadedAtIso: string;
  readonly uploadedByEmail?: string;
  readonly mimeType?: string;
}

export interface PdcaEffectivenessRecheck {
  readonly offsetDays: 30 | 60 | 90;
  readonly scheduledAtIso: string;
  readonly status: 'scheduled';
}

export interface PdcaTransitionAuditEntry {
  readonly fromStatus: PdcaActionStatus;
  readonly toStatus: PdcaActionStatus;
  readonly transitionedAtIso: string;
  readonly actorEmail: string;
  readonly note?: string;
}

export interface CreatePdcaActionInput {
  readonly id?: string;
  readonly origin: PdcaOriginLink;
  readonly what: string;
  readonly whyRootCause: string;
  readonly where: string;
  readonly whenDueIso: string;
  readonly whoExecutorEmail: string;
  readonly how: string;
  readonly howMuchCents: bigint | number;
  readonly currencyCode: string;
  readonly gravity: GutScaleValue;
  readonly urgency: GutScaleValue;
  readonly tendency: GutScaleValue;
  readonly createdAtIso?: string;
  readonly initialEvidence?: readonly PdcaEvidenceAttachment[];
}

export interface PdcaActionRecord {
  readonly id: string;
  readonly origin: PdcaOriginLink;
  readonly what: string;
  readonly whyRootCause: string;
  readonly where: string;
  readonly whenDueIso: string;
  readonly whoExecutorEmail: string;
  readonly how: string;
  readonly howMuchCents: bigint;
  readonly currencyCode: string;
  readonly gravity: GutScaleValue;
  readonly urgency: GutScaleValue;
  readonly tendency: GutScaleValue;
  readonly gutScore: number;
  readonly gutPriorityBand: PdcaPriorityBand;
  readonly nonCompensatoryCriticalFlag: boolean;
  readonly status: PdcaActionStatus;
  readonly pdcaPhase: PdcaPhase;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly evidenceAttachments: readonly PdcaEvidenceAttachment[];
  readonly verifierEmail: string | null;
  readonly verifiedAtIso: string | null;
  readonly verificationNote: string | null;
  readonly voeRecheckSchedule: readonly PdcaEffectivenessRecheck[];
  readonly transitionHistory: readonly PdcaTransitionAuditEntry[];
}

export interface TransitionPdcaActionInput {
  readonly targetStatus: PdcaActionStatus;
  readonly actorEmail: string;
  readonly transitionedAtIso: string;
  readonly verifierEmail?: string;
  readonly newEvidence?: readonly PdcaEvidenceAttachment[];
  readonly note?: string;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_4217_CURRENCY_REGEX = /^[A-Z]{3}$/;
const DAY_IN_MS = 86_400_000;

const ALLOWED_PDCA_TRANSITIONS: Readonly<Record<PdcaActionStatus, readonly PdcaActionStatus[]>> =
  Object.freeze({
    open: Object.freeze(['in_progress'] as const),
    in_progress: Object.freeze(['awaiting_verification'] as const),
    awaiting_verification: Object.freeze(['verified'] as const),
    verified: Object.freeze([] as const),
  });

const STATUS_TO_PDCA_PHASE: Readonly<Record<PdcaActionStatus, PdcaPhase>> = Object.freeze({
  open: 'plan',
  in_progress: 'do',
  awaiting_verification: 'check',
  verified: 'act',
});

function requireNonEmptyText(value: string, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new PdcaActionError(
      'INVALID_5W2H_FIELD',
      `Campo 5W2H obrigatório "${fieldName}" não pode estar vazio.`,
    );
  }
  return value.trim();
}

function requireValidEmail(value: string, fieldName: string): string {
  if (typeof value !== 'string' || !SIMPLE_EMAIL_REGEX.test(value.trim())) {
    throw new PdcaActionError(
      'INVALID_EMAIL',
      `Endereço de e-mail inválido para "${fieldName}".`,
    );
  }
  return value.trim();
}

function requireValidIsoTimestamp(value: string, fieldName: string): string {
  if (!isValidIsoDateString(value)) {
    throw new PdcaActionError(
      'INVALID_ISO_TIMESTAMP',
      `Timestamp ISO-8601 inválido para "${fieldName}".`,
    );
  }
  return new Date(Date.parse(value)).toISOString();
}

function requireGutAxisValue(value: number, axisName: string): GutScaleValue {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 5
  ) {
    throw new PdcaActionError(
      'INVALID_GUT_SCORE',
      `Eixo GUT "${axisName}" deve ser inteiro entre 1 e 5; recebido ${String(value)}.`,
    );
  }
  return value as GutScaleValue;
}

function normalizeEvidenceAttachment(att: PdcaEvidenceAttachment): PdcaEvidenceAttachment {
  const id = requireNonEmptyText(att.id, 'evidence.id');
  const label = requireNonEmptyText(att.label, 'evidence.label');
  const uploadedAtIso = requireValidIsoTimestamp(att.uploadedAtIso, 'evidence.uploadedAtIso');
  if (!isSha256Hex64(att.evidenceSha256, { caseInsensitive: true })) {
    throw new PdcaActionError(
      'INVALID_EVIDENCE_SHA256',
      `Evidência "${id}" deve conter hash SHA-256 hexadecimal válido de 64 caracteres.`,
    );
  }
  const uploadedByEmail =
    att.uploadedByEmail !== undefined
      ? requireValidEmail(att.uploadedByEmail, 'evidence.uploadedByEmail')
      : undefined;

  return Object.freeze({
    id,
    label,
    evidenceSha256: att.evidenceSha256.toLowerCase(),
    uploadedAtIso,
    ...(uploadedByEmail !== undefined ? { uploadedByEmail } : {}),
    ...(att.mimeType !== undefined && att.mimeType.trim().length > 0
      ? { mimeType: att.mimeType.trim() }
      : {}),
  });
}

function parseMonetaryCents(amount: bigint | number): bigint {
  if (typeof amount === 'bigint') {
    if (amount < 0n) {
      throw new PdcaActionError(
        'INVALID_MONETARY_AMOUNT',
        'Valor monetário howMuchCents não pode ser negativo.',
      );
    }
    return amount;
  }
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0) {
    throw new PdcaActionError(
      'INVALID_MONETARY_AMOUNT',
      'Valor monetário howMuchCents deve ser inteiro não negativo em centavos.',
    );
  }
  return BigInt(amount);
}

export function createPdcaAction(input: CreatePdcaActionInput): PdcaActionRecord {
  if (
    input.origin === undefined ||
    typeof input.origin.originId !== 'string' ||
    input.origin.originId.trim().length === 0
  ) {
    throw new PdcaActionError(
      'ORPHAN_ACTION_ORIGIN_REQUIRED',
      'Ação PDCA órfã bloqueada: origin.originId é obrigatório.',
    );
  }
  if (!PDCA_ORIGIN_KINDS.includes(input.origin.originKind)) {
    throw new PdcaActionError(
      'INVALID_ORIGIN_KIND',
      `Tipo de origem PDCA inválido: "${String(input.origin.originKind)}".`,
    );
  }

  const origin: PdcaOriginLink = Object.freeze({
    originKind: input.origin.originKind,
    originId: input.origin.originId.trim(),
    ...(input.origin.originSummary !== undefined && input.origin.originSummary.trim().length > 0
      ? { originSummary: input.origin.originSummary.trim() }
      : {}),
  });

  const what = requireNonEmptyText(input.what, 'what');
  const whyRootCause = requireNonEmptyText(input.whyRootCause, 'whyRootCause');
  const where = requireNonEmptyText(input.where, 'where');
  const how = requireNonEmptyText(input.how, 'how');
  const whenDueIso = requireValidIsoTimestamp(input.whenDueIso, 'whenDueIso');
  const whoExecutorEmail = requireValidEmail(input.whoExecutorEmail, 'whoExecutorEmail');
  const howMuchCents = parseMonetaryCents(input.howMuchCents);

  const normalizedCurrency =
    typeof input.currencyCode === 'string' ? input.currencyCode.trim().toUpperCase() : '';
  if (!ISO_4217_CURRENCY_REGEX.test(normalizedCurrency)) {
    throw new PdcaActionError(
      'INVALID_CURRENCY_CODE',
      `Código de moeda ISO 4217 inválido: "${String(input.currencyCode)}".`,
    );
  }

  const gravity = requireGutAxisValue(input.gravity, 'gravity');
  const urgency = requireGutAxisValue(input.urgency, 'urgency');
  const tendency = requireGutAxisValue(input.tendency, 'tendency');
  const gutScore = gravity * urgency * tendency;
  const nonCompensatoryCriticalFlag = gravity === 5 || urgency === 5 || tendency === 5;
  const gutPriorityBand: PdcaPriorityBand =
    nonCompensatoryCriticalFlag || gutScore >= 64
      ? 'critical'
      : gutScore >= 27
        ? 'high'
        : gutScore >= 8
          ? 'moderate'
          : 'low';

  const createdAtIso =
    input.createdAtIso !== undefined
      ? requireValidIsoTimestamp(input.createdAtIso, 'createdAtIso')
      : whenDueIso;

  const initialEvidence: PdcaEvidenceAttachment[] = [];
  if (input.initialEvidence !== undefined) {
    for (const att of input.initialEvidence) {
      initialEvidence.push(normalizeEvidenceAttachment(att));
    }
  }

  const deterministicId =
    typeof input.id === 'string' && input.id.trim().length > 0
      ? input.id.trim()
      : `pdca-${sha256HexSync(
          jcsCanonicalize({
            origin,
            what,
            whenDueIso,
            whoExecutorEmail: whoExecutorEmail.toLowerCase(),
          }),
        ).slice(0, 12)}`;

  return Object.freeze({
    id: deterministicId,
    origin,
    what,
    whyRootCause,
    where,
    whenDueIso,
    whoExecutorEmail,
    how,
    howMuchCents,
    currencyCode: normalizedCurrency,
    gravity,
    urgency,
    tendency,
    gutScore,
    gutPriorityBand,
    nonCompensatoryCriticalFlag,
    status: 'open',
    pdcaPhase: 'plan',
    createdAtIso,
    updatedAtIso: createdAtIso,
    evidenceAttachments: Object.freeze(initialEvidence),
    verifierEmail: null,
    verifiedAtIso: null,
    verificationNote: null,
    voeRecheckSchedule: Object.freeze([]),
    transitionHistory: Object.freeze([]),
  });
}

export function transitionPdcaAction(
  action: PdcaActionRecord,
  input: TransitionPdcaActionInput,
): PdcaActionRecord {
  const allowedTargets = ALLOWED_PDCA_TRANSITIONS[action.status];
  if (!allowedTargets.includes(input.targetStatus)) {
    throw new PdcaActionError(
      'INVALID_STATE_TRANSITION',
      `Transição PDCA inválida de "${action.status}" para "${input.targetStatus}". Fluxo estrito: open -> in_progress -> awaiting_verification -> verified.`,
    );
  }

  const actorEmail = requireValidEmail(input.actorEmail, 'actorEmail');
  const transitionedAtIso = requireValidIsoTimestamp(input.transitionedAtIso, 'transitionedAtIso');

  const normalizedExisting = action.evidenceAttachments.map(normalizeEvidenceAttachment);
  const normalizedAdded =
    input.newEvidence !== undefined ? input.newEvidence.map(normalizeEvidenceAttachment) : [];
  const mergedEvidence: readonly PdcaEvidenceAttachment[] = Object.freeze([
    ...normalizedExisting,
    ...normalizedAdded,
  ]);

  // Hard block: moving to awaiting_verification or verified requires >= 1 valid 64-hex SHA-256 evidence
  if (input.targetStatus === 'awaiting_verification' || input.targetStatus === 'verified') {
    if (mergedEvidence.length === 0) {
      throw new PdcaActionError(
        'EVIDENCE_REQUIRED_FOR_VERIFICATION',
        `Bloqueio de governança: transição para "${input.targetStatus}" exige ao menos 1 evidência anexada com SHA-256 de 64 hex.`,
      );
    }
  }

  let verifierEmail: string | null = action.verifierEmail;
  let verifiedAtIso: string | null = action.verifiedAtIso;
  let verificationNote: string | null = action.verificationNote;
  let voeRecheckSchedule: readonly PdcaEffectivenessRecheck[] = action.voeRecheckSchedule;

  // Independent Verification of Effectiveness (VoE) hard block + 30/60/90d recheck auto-schedule
  if (input.targetStatus === 'verified') {
    const rawVerifier =
      input.verifierEmail !== undefined ? input.verifierEmail : actorEmail;
    if (typeof rawVerifier !== 'string' || rawVerifier.trim().length === 0) {
      throw new PdcaActionError(
        'VERIFIER_EMAIL_REQUIRED',
        'Verificação de Eficácia (VoE) exige e-mail de verificador independente.',
      );
    }
    const validVerifier = requireValidEmail(rawVerifier, 'verifierEmail');
    if (validVerifier.toLowerCase() === action.whoExecutorEmail.toLowerCase()) {
      throw new PdcaActionError(
        'EXECUTOR_CANNOT_SELF_VERIFY',
        `Auto-verificação bloqueada (VoE): verificador "${validVerifier}" coincide com o executor "${action.whoExecutorEmail}".`,
      );
    }

    verifierEmail = validVerifier;
    verifiedAtIso = transitionedAtIso;
    verificationNote =
      input.note !== undefined && input.note.trim().length > 0 ? input.note.trim() : null;

    const verifiedMs = Date.parse(transitionedAtIso);
    voeRecheckSchedule = Object.freeze([
      Object.freeze({
        offsetDays: 30 as const,
        scheduledAtIso: new Date(verifiedMs + 30 * DAY_IN_MS).toISOString(),
        status: 'scheduled' as const,
      }),
      Object.freeze({
        offsetDays: 60 as const,
        scheduledAtIso: new Date(verifiedMs + 60 * DAY_IN_MS).toISOString(),
        status: 'scheduled' as const,
      }),
      Object.freeze({
        offsetDays: 90 as const,
        scheduledAtIso: new Date(verifiedMs + 90 * DAY_IN_MS).toISOString(),
        status: 'scheduled' as const,
      }),
    ]);
  }

  const auditEntry: PdcaTransitionAuditEntry = Object.freeze({
    fromStatus: action.status,
    toStatus: input.targetStatus,
    transitionedAtIso,
    actorEmail,
    ...(input.note !== undefined && input.note.trim().length > 0
      ? { note: input.note.trim() }
      : {}),
  });

  return Object.freeze({
    ...action,
    status: input.targetStatus,
    pdcaPhase: STATUS_TO_PDCA_PHASE[input.targetStatus],
    updatedAtIso: transitionedAtIso,
    evidenceAttachments: mergedEvidence,
    verifierEmail,
    verifiedAtIso,
    verificationNote,
    voeRecheckSchedule,
    transitionHistory: Object.freeze([...action.transitionHistory, auditEntry]),
  });
}

export function sortPdcaActionsByGutPriority(
  actions: readonly PdcaActionRecord[],
): readonly PdcaActionRecord[] {
  return Object.freeze(
    [...actions].sort((a, b) => {
      if (a.nonCompensatoryCriticalFlag !== b.nonCompensatoryCriticalFlag) {
        return a.nonCompensatoryCriticalFlag ? -1 : 1;
      }
      if (a.gutScore !== b.gutScore) {
        return b.gutScore - a.gutScore;
      }
      if (a.gravity !== b.gravity) {
        return b.gravity - a.gravity;
      }
      if (a.urgency !== b.urgency) {
        return b.urgency - a.urgency;
      }
      if (a.tendency !== b.tendency) {
        return b.tendency - a.tendency;
      }
      return Date.parse(a.whenDueIso) - Date.parse(b.whenDueIso);
    }),
  );
}
