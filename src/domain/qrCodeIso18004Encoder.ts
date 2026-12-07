// AGPL-3.0-only - Pure deterministic ISO/IEC 18004 QR Code encoder (Byte mode, EC Levels M/Q/H, Versions 1-10)
// + 6-level Approval Hierarchy Color Palettes & Real-Model Minimalist Center Emblem for ecbyts-zero (AT-153, AT-177, AT-180).
// Zero external dependencies, zero Node builtins, zero browser globals - safe in browser & server runtimes.

import type { TwinElement, TwinElementFamily, TwinProjectSnapshot } from '../contracts/types.ts';

export type QrErrorCorrectionLevel = 'M' | 'Q' | 'H';

export type SealApprovalHierarchyLevel =
  | 'draft'
  | 'revision_requested'
  | 'team_acknowledged'
  | 'rl_acknowledged'
  | 'rt_approved'
  | 'auditor_verified';

export interface SealHierarchyPaletteSpec {
  readonly level: SealApprovalHierarchyLevel;
  readonly stepOrder: number;
  readonly moduleHex: string;
  readonly accentRingHex: string;
  readonly secondaryRingHex?: string;
  readonly badgeBgHex: string;
  readonly labelPtBr: string;
  readonly shortBadgePtBr: string;
  readonly contrastVsWhite: number;
}

export interface QrMatrixResult {
  readonly version: number;
  readonly eccLevel: QrErrorCorrectionLevel;
  readonly maskPattern: number;
  readonly size: number;
  readonly quietZone: number;
  readonly viewBoxSize: number;
  readonly byteLength: number;
  readonly modules: readonly (readonly boolean[])[];
}

export interface EncodeQrMatrixOptions {
  readonly eccLevel?: QrErrorCorrectionLevel;
}

export interface RenderQrCodeSvgOptions {
  readonly sizePx?: number;
  readonly quietZone?: number;
  readonly darkColor?: string;
  readonly lightColor?: string;
  readonly ariaLabel?: string;
  readonly digestHex?: string;
}

export interface QrEmblemElementInput {
  readonly id: string;
  readonly family: TwinElementFamily;
  readonly position: {
    readonly x: number;
    readonly y: number;
    readonly z?: number;
  };
  readonly dimensions?: {
    readonly width?: number;
    readonly depth?: number;
    readonly height?: number;
  };
}

export interface RenderHierarchicalModelQrOptions {
  readonly sizePx?: number;
  readonly quietZone?: number;
  readonly eccLevel?: QrErrorCorrectionLevel;
  readonly hierarchyLevel?: SealApprovalHierarchyLevel;
  readonly snapshot?: Pick<TwinProjectSnapshot, 'elements'> | null;
  readonly elements?: readonly QrEmblemElementInput[];
  readonly compactThumbnail?: boolean;
  readonly lightColor?: string;
  readonly ariaLabel?: string;
  readonly digestHex?: string;
}

export type QrModelEmblemPrimitive =
  | {
      readonly kind: 'water_path';
      readonly family: 'water_body';
      readonly d: string;
      readonly stroke: string;
      readonly strokeWidth: number;
    }
  | {
      readonly kind: 'plume_ellipse';
      readonly family: 'contaminant_plume';
      readonly cx: number;
      readonly cy: number;
      readonly rx: number;
      readonly ry: number;
      readonly fill: string;
      readonly fillOpacity: number;
      readonly stroke: string;
      readonly strokeWidth: number;
      readonly dashArray: string;
    }
  | {
      readonly kind: 'structure_block';
      readonly family: 'engineered_structure' | 'emission_source';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rx: number;
      readonly fill: string;
      readonly innerDotCx?: number;
      readonly innerDotCy?: number;
      readonly innerDotR?: number;
    }
  | {
      readonly kind: 'station_point';
      readonly family: 'monitoring_well' | 'iot_sensor' | 'sensitive_receptor';
      readonly cx: number;
      readonly cy: number;
      readonly outerR: number;
      readonly outerFill: string;
      readonly outerStroke: string;
      readonly outerStrokeWidth: number;
      readonly innerR?: number;
      readonly innerFill?: string;
    }
  | {
      readonly kind: 'default_reticle';
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly stroke: string;
      readonly strokeWidth: number;
    };

export interface HierarchicalModelQrPlan {
  readonly qr: QrMatrixResult;
  readonly hierarchyLevel: SealApprovalHierarchyLevel;
  readonly palette: SealHierarchyPaletteSpec;
  readonly compactThumbnail: boolean;
  readonly quietZone: number;
  readonly viewBoxSize: number;
  readonly sizePx: number;
  readonly lightColor: string;
  readonly ariaLabel: string;
  readonly centerModuleSide: number;
  readonly centerWindowRatio: number;
  readonly holeStartMod: number;
  readonly holeEndMod: number;
  readonly centerBox: {
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly scale24: number;
    readonly cardRx24: number;
    readonly borderWidth24: number;
  };
  readonly clearedModules: readonly (readonly boolean[])[];
  readonly qrRects: readonly {
    readonly x: number;
    readonly y: number;
    readonly w: number;
  }[];
  readonly emblemElementsCount: number;
  readonly emblemSignature: string;
  readonly emblemPrimitives: readonly QrModelEmblemPrimitive[];
}

interface QrVersionSpec {
  readonly version: number;
  readonly totalCodewords: number;
  readonly ecPerBlock: number;
  readonly group1Blocks: number;
  readonly group1DataCodewords: number;
  readonly group2Blocks: number;
  readonly group2DataCodewords: number;
  readonly remainderBits: number;
  readonly alignmentCenters: readonly number[];
}

function parseHexRgb(hex: string): { readonly r: number; readonly g: number; readonly b: number } {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = Number.parseInt(`${clean[0]}${clean[0]}`, 16);
    const g = Number.parseInt(`${clean[1]}${clean[1]}`, 16);
    const b = Number.parseInt(`${clean[2]}${clean[2]}`, 16);
    return { r: r || 0, g: g || 0, b: b || 0 };
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return {
    r: Number.isFinite(r) ? r : 0,
    g: Number.isFinite(g) ? g : 0,
    b: Number.isFinite(b) ? b : 0,
  };
}

function srgbChannelToLinear(channel255: number): number {
  const s = Math.max(0, Math.min(255, channel255)) / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function computeWcagContrastRatio(fgHex: string, bgHex = '#FFFFFF'): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export const SEAL_APPROVAL_HIERARCHY_ORDER: readonly SealApprovalHierarchyLevel[] = Object.freeze([
  'draft',
  'revision_requested',
  'team_acknowledged',
  'rl_acknowledged',
  'rt_approved',
  'auditor_verified',
]);

export const SEAL_APPROVAL_HIERARCHY_PALETTES: Readonly<
  Record<SealApprovalHierarchyLevel, SealHierarchyPaletteSpec>
> = Object.freeze({
  draft: Object.freeze({
    level: 'draft',
    stepOrder: 1,
    moduleHex: '#36414D',
    accentRingHex: '#7A8694',
    badgeBgHex: '#F4F7FA',
    labelPtBr: 'Em elaboração',
    shortBadgePtBr: 'Elaboração',
    contrastVsWhite: computeWcagContrastRatio('#36414D', '#FFFFFF'),
  }),
  revision_requested: Object.freeze({
    level: 'revision_requested',
    stepOrder: 2,
    moduleHex: '#8E2A2A',
    accentRingHex: '#C85A5A',
    badgeBgHex: '#FDF2F2',
    labelPtBr: 'Ajuste solicitado',
    shortBadgePtBr: 'Ajuste',
    contrastVsWhite: computeWcagContrastRatio('#8E2A2A', '#FFFFFF'),
  }),
  team_acknowledged: Object.freeze({
    level: 'team_acknowledged',
    stepOrder: 3,
    moduleHex: '#0A5E67',
    accentRingHex: '#0D8A96',
    badgeBgHex: '#EFFAFA',
    labelPtBr: 'Ciência da equipe',
    shortBadgePtBr: 'Equipe',
    contrastVsWhite: computeWcagContrastRatio('#0A5E67', '#FFFFFF'),
  }),
  rl_acknowledged: Object.freeze({
    level: 'rl_acknowledged',
    stepOrder: 4,
    moduleHex: '#184791',
    accentRingHex: '#2E6FB7',
    badgeBgHex: '#EEF3FA',
    labelPtBr: 'Ciência da direção',
    shortBadgePtBr: 'Direção',
    contrastVsWhite: computeWcagContrastRatio('#184791', '#FFFFFF'),
  }),
  rt_approved: Object.freeze({
    level: 'rt_approved',
    stepOrder: 5,
    moduleHex: '#0B5D46',
    accentRingHex: '#4AD6A5',
    badgeBgHex: '#ECFBF5',
    labelPtBr: 'Aprovado pelo Responsável Técnico',
    shortBadgePtBr: 'Resp. Técnico',
    contrastVsWhite: computeWcagContrastRatio('#0B5D46', '#FFFFFF'),
  }),
  auditor_verified: Object.freeze({
    level: 'auditor_verified',
    stepOrder: 6,
    moduleHex: '#2C1E5C',
    accentRingHex: '#D4A843',
    secondaryRingHex: '#8A6FC8',
    badgeBgHex: '#FDF6E3',
    labelPtBr: 'Validado pela auditoria',
    shortBadgePtBr: 'Auditoria',
    contrastVsWhite: computeWcagContrastRatio('#2C1E5C', '#FFFFFF'),
  }),
});

export function getSealHierarchyPalette(
  level: SealApprovalHierarchyLevel | undefined,
): SealHierarchyPaletteSpec {
  if (level && level in SEAL_APPROVAL_HIERARCHY_PALETTES) {
    return SEAL_APPROVAL_HIERARCHY_PALETTES[level];
  }
  return SEAL_APPROVAL_HIERARCHY_PALETTES.draft;
}

export function isOfficiallyApprovedSealLevel(
  level: SealApprovalHierarchyLevel,
): boolean {
  return level === 'rt_approved' || level === 'auditor_verified';
}

// ISO/IEC 18004 Table 9 (Error Correction Level M) + Annex E (Alignment Pattern Locations), Versions 1-10.
const QR_VERSION_SPECS_M: readonly QrVersionSpec[] = [
  {
    version: 1,
    totalCodewords: 26,
    ecPerBlock: 10,
    group1Blocks: 1,
    group1DataCodewords: 16,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 0,
    alignmentCenters: [],
  },
  {
    version: 2,
    totalCodewords: 44,
    ecPerBlock: 16,
    group1Blocks: 1,
    group1DataCodewords: 28,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 7,
    alignmentCenters: [6, 18],
  },
  {
    version: 3,
    totalCodewords: 70,
    ecPerBlock: 26,
    group1Blocks: 1,
    group1DataCodewords: 44,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 7,
    alignmentCenters: [6, 22],
  },
  {
    version: 4,
    totalCodewords: 100,
    ecPerBlock: 18,
    group1Blocks: 2,
    group1DataCodewords: 32,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 7,
    alignmentCenters: [6, 26],
  },
  {
    version: 5,
    totalCodewords: 134,
    ecPerBlock: 24,
    group1Blocks: 2,
    group1DataCodewords: 43,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 7,
    alignmentCenters: [6, 30],
  },
  {
    version: 6,
    totalCodewords: 172,
    ecPerBlock: 16,
    group1Blocks: 4,
    group1DataCodewords: 27,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 7,
    alignmentCenters: [6, 34],
  },
  {
    version: 7,
    totalCodewords: 196,
    ecPerBlock: 18,
    group1Blocks: 4,
    group1DataCodewords: 31,
    group2Blocks: 0,
    group2DataCodewords: 0,
    remainderBits: 0,
    alignmentCenters: [6, 22, 38],
  },
  {
    version: 8,
    totalCodewords: 242,
    ecPerBlock: 22,
    group1Blocks: 2,
    group1DataCodewords: 38,
    group2Blocks: 2,
    group2DataCodewords: 39,
    remainderBits: 0,
    alignmentCenters: [6, 24, 42],
  },
  {
    version: 9,
    totalCodewords: 292,
    ecPerBlock: 22,
    group1Blocks: 3,
    group1DataCodewords: 36,
    group2Blocks: 2,
    group2DataCodewords: 37,
    remainderBits: 0,
    alignmentCenters: [6, 26, 46],
  },
  {
    version: 10,
    totalCodewords: 346,
    ecPerBlock: 26,
    group1Blocks: 4,
    group1DataCodewords: 43,
    group2Blocks: 1,
    group2DataCodewords: 44,
    remainderBits: 0,
    alignmentCenters: [6, 28, 50],
  },
];

// ISO/IEC 18004 Table 9 (Error Correction Level Q - ~25% recovery), Versions 1-10.
const QR_VERSION_SPECS_Q: readonly QrVersionSpec[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 13, group1Blocks: 1, group1DataCodewords: 13, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 0, alignmentCenters: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 22, group1Blocks: 1, group1DataCodewords: 22, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 18, group1Blocks: 2, group1DataCodewords: 17, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 26, group1Blocks: 2, group1DataCodewords: 24, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 18, group1Blocks: 2, group1DataCodewords: 15, group2Blocks: 2, group2DataCodewords: 16, remainderBits: 7, alignmentCenters: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 24, group1Blocks: 4, group1DataCodewords: 19, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 18, group1Blocks: 2, group1DataCodewords: 14, group2Blocks: 4, group2DataCodewords: 15, remainderBits: 0, alignmentCenters: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 22, group1Blocks: 4, group1DataCodewords: 18, group2Blocks: 2, group2DataCodewords: 19, remainderBits: 0, alignmentCenters: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecPerBlock: 20, group1Blocks: 4, group1DataCodewords: 16, group2Blocks: 4, group2DataCodewords: 17, remainderBits: 0, alignmentCenters: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecPerBlock: 24, group1Blocks: 6, group1DataCodewords: 19, group2Blocks: 2, group2DataCodewords: 20, remainderBits: 0, alignmentCenters: [6, 28, 50] },
];

// ISO/IEC 18004 Table 9 (Error Correction Level H - ~30% recovery), Versions 1-10.
const QR_VERSION_SPECS_H: readonly QrVersionSpec[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 17, group1Blocks: 1, group1DataCodewords: 9, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 0, alignmentCenters: [] },
  { version: 2, totalCodewords: 44, ecPerBlock: 28, group1Blocks: 1, group1DataCodewords: 16, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 18] },
  { version: 3, totalCodewords: 70, ecPerBlock: 22, group1Blocks: 2, group1DataCodewords: 13, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 22] },
  { version: 4, totalCodewords: 100, ecPerBlock: 16, group1Blocks: 4, group1DataCodewords: 9, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 26] },
  { version: 5, totalCodewords: 134, ecPerBlock: 22, group1Blocks: 2, group1DataCodewords: 11, group2Blocks: 2, group2DataCodewords: 12, remainderBits: 7, alignmentCenters: [6, 30] },
  { version: 6, totalCodewords: 172, ecPerBlock: 28, group1Blocks: 4, group1DataCodewords: 15, group2Blocks: 0, group2DataCodewords: 0, remainderBits: 7, alignmentCenters: [6, 34] },
  { version: 7, totalCodewords: 196, ecPerBlock: 26, group1Blocks: 4, group1DataCodewords: 13, group2Blocks: 1, group2DataCodewords: 14, remainderBits: 0, alignmentCenters: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecPerBlock: 26, group1Blocks: 4, group1DataCodewords: 14, group2Blocks: 2, group2DataCodewords: 15, remainderBits: 0, alignmentCenters: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecPerBlock: 24, group1Blocks: 4, group1DataCodewords: 12, group2Blocks: 4, group2DataCodewords: 13, remainderBits: 0, alignmentCenters: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecPerBlock: 28, group1Blocks: 6, group1DataCodewords: 15, group2Blocks: 2, group2DataCodewords: 16, remainderBits: 0, alignmentCenters: [6, 28, 50] },
];

const QR_VERSION_SPECS_BY_ECC: Readonly<Record<QrErrorCorrectionLevel, readonly QrVersionSpec[]>> = {
  M: QR_VERSION_SPECS_M,
  Q: QR_VERSION_SPECS_Q,
  H: QR_VERSION_SPECS_H,
};

const QR_ECC_FORMAT_BITS: Readonly<Record<QrErrorCorrectionLevel, number>> = {
  M: 0b00,
  Q: 0b11,
  H: 0b10,
};

export const QR_DEFAULT_QUIET_ZONE = 4;
const QR_MIN_QUIET_ZONE = 4;
const QR_DEFAULT_SIZE_PX = 200;
const QR_MIN_SIZE_PX = 64;
const QR_HIERARCHICAL_MIN_SIZE_PX = 36;
const QR_MAX_SIZE_PX = 1024;
const QR_FORMAT_XOR_MASK = 0x5412;
const QR_FORMAT_GENERATOR_POLY = 0x537;
const QR_VERSION_GENERATOR_POLY = 0x1f25;
const GF256_PRIMITIVE_POLY = 0x11d;

// Precomputed GF(256) lookup tables for primitive polynomial 0x11D (x^8 + x^4 + x^3 + x^2 + 1).
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = value;
    GF_LOG[value] = i;
    value <<= 1;
    if ((value & 0x100) !== 0) {
      value ^= GF256_PRIMITIVE_POLY;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255] ?? 0;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0;
  }
  const logSum = (GF_LOG[a] ?? 0) + (GF_LOG[b] ?? 0);
  return GF_EXP[logSum] ?? 0;
}

function buildRsGeneratorPoly(degree: number): Uint8Array {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i += 1) {
    const root = GF_EXP[i] ?? 1;
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      const coeff = poly[j] ?? 0;
      next[j] = (next[j] ?? 0) ^ coeff;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(coeff, root);
    }
    poly = next;
  }
  return Uint8Array.from(poly);
}

function computeRsErrorCorrection(data: Uint8Array, ecCount: number): Uint8Array {
  const generator = buildRsGeneratorPoly(ecCount);
  const remainder = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = (data[i] ?? 0) ^ (remainder[0] ?? 0);
    for (let j = 0; j < ecCount - 1; j += 1) {
      remainder[j] = remainder[j + 1] ?? 0;
    }
    remainder[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j += 1) {
        remainder[j] = (remainder[j] ?? 0) ^ gfMul(generator[j + 1] ?? 0, factor);
      }
    }
  }
  return remainder;
}

function totalDataCodewordsForSpec(spec: QrVersionSpec): number {
  return spec.group1Blocks * spec.group1DataCodewords + spec.group2Blocks * spec.group2DataCodewords;
}

function byteCountIndicatorBits(version: number): number {
  return version <= 9 ? 8 : 16;
}

function maxByteCapacityForTable(table: readonly QrVersionSpec[]): number {
  const maxSpec = table[table.length - 1]!;
  return Math.floor(
    (totalDataCodewordsForSpec(maxSpec) * 8 - (4 + byteCountIndicatorBits(maxSpec.version))) / 8,
  );
}

function selectHighestFittingEccLevel(byteLength: number): QrErrorCorrectionLevel {
  if (byteLength <= maxByteCapacityForTable(QR_VERSION_SPECS_H)) {
    return 'H';
  }
  if (byteLength <= maxByteCapacityForTable(QR_VERSION_SPECS_Q)) {
    return 'Q';
  }
  return 'M';
}

function selectVersionForByteLength(
  byteLength: number,
  eccLevel: QrErrorCorrectionLevel,
): QrVersionSpec {
  const table = QR_VERSION_SPECS_BY_ECC[eccLevel];
  for (const spec of table) {
    const dataBitsCapacity = totalDataCodewordsForSpec(spec) * 8;
    const requiredHeaderBits = 4 + byteCountIndicatorBits(spec.version);
    const maxBytes = Math.floor((dataBitsCapacity - requiredHeaderBits) / 8);
    if (byteLength <= maxBytes) {
      return spec;
    }
  }
  const maxCapacityBytes = maxByteCapacityForTable(table);
  throw new RangeError(
    `QR payload exceeds supported ISO/IEC 18004 V1-V10 EC-${eccLevel} capacity (${byteLength} > ${maxCapacityBytes} bytes).`,
  );
}

function appendBits(target: number[], value: number, bitCount: number): void {
  for (let i = bitCount - 1; i >= 0; i -= 1) {
    target.push((value >>> i) & 1);
  }
}

function buildDataCodewords(utf8Bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const totalDataCodewords = totalDataCodewordsForSpec(spec);
  const totalDataBits = totalDataCodewords * 8;
  const bits: number[] = [];

  // Mode indicator: Byte mode = 0100.
  appendBits(bits, 0b0100, 4);
  // Character count indicator: 8 bits (V1..V9) or 16 bits (V10).
  appendBits(bits, utf8Bytes.length, byteCountIndicatorBits(spec.version));
  // Payload UTF-8 bytes.
  for (let i = 0; i < utf8Bytes.length; i += 1) {
    appendBits(bits, utf8Bytes[i] ?? 0, 8);
  }
  // Terminator: up to 4 zero bits.
  const terminatorBits = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminatorBits; i += 1) {
    bits.push(0);
  }
  // Pad to byte boundary.
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(totalDataCodewords);
  const populatedBytes = bits.length / 8;
  for (let byteIdx = 0; byteIdx < populatedBytes; byteIdx += 1) {
    let byteVal = 0;
    for (let bitOffset = 0; bitOffset < 8; bitOffset += 1) {
      byteVal = (byteVal << 1) | (bits[byteIdx * 8 + bitOffset] ?? 0);
    }
    codewords[byteIdx] = byteVal;
  }

  // Alternating ISO/IEC 18004 pad codewords: 0xEC (236) and 0x11 (17).
  let padToggle = 0;
  for (let i = populatedBytes; i < totalDataCodewords; i += 1) {
    codewords[i] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  return codewords;
}

function buildFinalBitstream(dataCodewords: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let cursor = 0;

  for (let i = 0; i < spec.group1Blocks; i += 1) {
    const blockData = dataCodewords.slice(cursor, cursor + spec.group1DataCodewords);
    cursor += spec.group1DataCodewords;
    dataBlocks.push(blockData);
    ecBlocks.push(computeRsErrorCorrection(blockData, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.group2Blocks; i += 1) {
    const blockData = dataCodewords.slice(cursor, cursor + spec.group2DataCodewords);
    cursor += spec.group2DataCodewords;
    dataBlocks.push(blockData);
    ecBlocks.push(computeRsErrorCorrection(blockData, spec.ecPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(spec.group1DataCodewords, spec.group2DataCodewords);
  for (let col = 0; col < maxDataLen; col += 1) {
    for (const block of dataBlocks) {
      if (col < block.length) {
        interleaved.push(block[col] ?? 0);
      }
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col += 1) {
    for (const ecBlock of ecBlocks) {
      interleaved.push(ecBlock[col] ?? 0);
    }
  }

  const totalBits = interleaved.length * 8 + spec.remainderBits;
  const bitstream = new Uint8Array(totalBits);
  let bitCursor = 0;
  for (const byteVal of interleaved) {
    for (let shift = 7; shift >= 0; shift -= 1) {
      bitstream[bitCursor] = (byteVal >>> shift) & 1;
      bitCursor += 1;
    }
  }
  // Trailing remainder bits stay 0.
  return bitstream;
}

function placeFinderWithSeparator(
  modules: boolean[][],
  isFunction: boolean[][],
  originRow: number,
  originCol: number,
  size: number,
): void {
  for (let dr = -1; dr <= 7; dr += 1) {
    const r = originRow + dr;
    if (r < 0 || r >= size) {
      continue;
    }
    const modRow = modules[r];
    const fnRow = isFunction[r];
    if (!modRow || !fnRow) {
      continue;
    }
    for (let dc = -1; dc <= 7; dc += 1) {
      const c = originCol + dc;
      if (c < 0 || c >= size) {
        continue;
      }
      fnRow[c] = true;
      const inFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
      const inOuterBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      modRow[c] = inFinder && (inOuterBorder || inCore);
    }
  }
}

function placeAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number,
): void {
  for (let dr = -2; dr <= 2; dr += 1) {
    const modRow = modules[centerRow + dr];
    const fnRow = isFunction[centerRow + dr];
    if (!modRow || !fnRow) {
      continue;
    }
    for (let dc = -2; dc <= 2; dc += 1) {
      const c = centerCol + dc;
      fnRow[c] = true;
      const chebyshevDist = Math.max(Math.abs(dr), Math.abs(dc));
      modRow[c] = chebyshevDist !== 1;
    }
  }
}

function computeBchFormatBits(eccLevel: QrErrorCorrectionLevel, maskPattern: number): number {
  const eccBits = QR_ECC_FORMAT_BITS[eccLevel];
  const data = (eccBits << 3) | (maskPattern & 0b111);
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * QR_FORMAT_GENERATOR_POLY);
  }
  return ((data << 10) | rem) ^ QR_FORMAT_XOR_MASK;
}

function computeBchVersionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 11) * QR_VERSION_GENERATOR_POLY);
  }
  return (version << 12) | rem;
}

function writeFormatInfo(
  modules: boolean[][],
  isFunction: boolean[][],
  size: number,
  eccLevel: QrErrorCorrectionLevel,
  maskPattern: number,
): void {
  const bits = computeBchFormatBits(eccLevel, maskPattern);
  const bitAt = (idx: number): boolean => ((bits >>> idx) & 1) === 1;

  // Copy 1: around top-left finder pattern (ISO/IEC 18004 Figure 25).
  for (let i = 0; i <= 5; i += 1) {
    const r = modules[i];
    const f = isFunction[i];
    if (r && f) {
      r[8] = bitAt(i);
      f[8] = true;
    }
  }
  if (modules[7] && isFunction[7]) {
    modules[7][8] = bitAt(6);
    isFunction[7][8] = true;
  }
  if (modules[8] && isFunction[8]) {
    modules[8][8] = bitAt(7);
    isFunction[8][8] = true;
    modules[8][7] = bitAt(8);
    isFunction[8][7] = true;
    for (let i = 9; i <= 14; i += 1) {
      const col = 14 - i;
      modules[8][col] = bitAt(i);
      isFunction[8][col] = true;
    }
  }

  // Copy 2: split across top-right (bits 0..7) and bottom-left (bits 8..14).
  if (modules[8] && isFunction[8]) {
    for (let i = 0; i <= 7; i += 1) {
      const col = size - 1 - i;
      modules[8][col] = bitAt(i);
      isFunction[8][col] = true;
    }
  }
  for (let i = 8; i <= 14; i += 1) {
    const row = size - 15 + i;
    const r = modules[row];
    const f = isFunction[row];
    if (r && f) {
      r[8] = bitAt(i);
      f[8] = true;
    }
  }
}

function writeVersionInfo(
  modules: boolean[][],
  isFunction: boolean[][],
  size: number,
  version: number,
): void {
  if (version < 7) {
    return;
  }
  const bits = computeBchVersionBits(version);
  for (let i = 0; i < 18; i += 1) {
    const bit = ((bits >>> i) & 1) === 1;
    const a = Math.floor(i / 3);
    const b = size - 11 + (i % 3);
    const topRightRow = modules[a];
    const topRightFn = isFunction[a];
    if (topRightRow && topRightFn) {
      topRightRow[b] = bit;
      topRightFn[b] = true;
    }
    const bottomLeftRow = modules[b];
    const bottomLeftFn = isFunction[b];
    if (bottomLeftRow && bottomLeftFn) {
      bottomLeftRow[a] = bit;
      bottomLeftFn[a] = true;
    }
  }
}

function maskCondition(maskPattern: number, row: number, col: number): boolean {
  switch (maskPattern) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function computePenaltyScore(modules: readonly (readonly boolean[])[], size: number): number {
  let penalty = 0;

  // Rule N1: adjacent same-color runs >= 5 in rows and columns.
  for (let r = 0; r < size; r += 1) {
    const row = modules[r];
    if (!row) {
      continue;
    }
    let runColor = row[0] ?? false;
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      const val = row[c] ?? false;
      if (val === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) {
          penalty += 3 + (runLen - 5);
        }
        runColor = val;
        runLen = 1;
      }
    }
    if (runLen >= 5) {
      penalty += 3 + (runLen - 5);
    }
  }

  for (let c = 0; c < size; c += 1) {
    let runColor = modules[0]?.[c] ?? false;
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      const val = modules[r]?.[c] ?? false;
      if (val === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) {
          penalty += 3 + (runLen - 5);
        }
        runColor = val;
        runLen = 1;
      }
    }
    if (runLen >= 5) {
      penalty += 3 + (runLen - 5);
    }
  }

  // Rule N2: 2x2 same-color blocks.
  for (let r = 0; r < size - 1; r += 1) {
    const rowA = modules[r];
    const rowB = modules[r + 1];
    if (!rowA || !rowB) {
      continue;
    }
    for (let c = 0; c < size - 1; c += 1) {
      const color = rowA[c] ?? false;
      if (
        (rowA[c + 1] ?? false) === color &&
        (rowB[c] ?? false) === color &&
        (rowB[c + 1] ?? false) === color
      ) {
        penalty += 3;
      }
    }
  }

  // Rule N3: 1:1:3:1:1 finder-like patterns with 4-module light guard on either side.
  const matchFinderLike = (seq: readonly boolean[], start: number): boolean => {
    const pA =
      seq[start] === true &&
      seq[start + 1] === false &&
      seq[start + 2] === true &&
      seq[start + 3] === true &&
      seq[start + 4] === true &&
      seq[start + 5] === false &&
      seq[start + 6] === true &&
      seq[start + 7] === false &&
      seq[start + 8] === false &&
      seq[start + 9] === false &&
      seq[start + 10] === false;
    const pB =
      seq[start] === false &&
      seq[start + 1] === false &&
      seq[start + 2] === false &&
      seq[start + 3] === false &&
      seq[start + 4] === true &&
      seq[start + 5] === false &&
      seq[start + 6] === true &&
      seq[start + 7] === true &&
      seq[start + 8] === true &&
      seq[start + 9] === false &&
      seq[start + 10] === true;
    return pA || pB;
  };

  for (let r = 0; r < size; r += 1) {
    const row = modules[r];
    if (!row) {
      continue;
    }
    for (let c = 0; c <= size - 11; c += 1) {
      if (matchFinderLike(row, c)) {
        penalty += 40;
      }
    }
  }

  const colBuf: boolean[] = new Array<boolean>(size).fill(false);
  for (let c = 0; c < size; c += 1) {
    for (let r = 0; r < size; r += 1) {
      colBuf[r] = modules[r]?.[c] ?? false;
    }
    for (let r = 0; r <= size - 11; r += 1) {
      if (matchFinderLike(colBuf, r)) {
        penalty += 40;
      }
    }
  }

  // Rule N4: balance of dark modules vs 50%.
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    const row = modules[r];
    if (!row) {
      continue;
    }
    for (let c = 0; c < size; c += 1) {
      if (row[c] === true) {
        darkCount += 1;
      }
    }
  }
  const totalModules = size * size;
  const deviationSteps = Math.floor(
    Math.abs(darkCount * 20 - totalModules * 10) / totalModules,
  );
  penalty += deviationSteps * 10;

  return penalty;
}

export function encodeQrMatrix(text: string, opts?: EncodeQrMatrixOptions): QrMatrixResult {
  const safeText = typeof text === 'string' ? text : '';
  const utf8Bytes = new TextEncoder().encode(safeText);
  const eccLevel: QrErrorCorrectionLevel = opts?.eccLevel ?? 'M';
  const spec = selectVersionForByteLength(utf8Bytes.length, eccLevel);
  const size = 4 * spec.version + 17;

  const baseModules: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );

  // 1. Finder patterns + 1-module quiet separators.
  placeFinderWithSeparator(baseModules, isFunction, 0, 0, size);
  placeFinderWithSeparator(baseModules, isFunction, 0, size - 7, size);
  placeFinderWithSeparator(baseModules, isFunction, size - 7, 0, size);

  // 2. Timing patterns (row 6 and col 6).
  for (let i = 8; i <= size - 9; i += 1) {
    const dark = i % 2 === 0;
    const timingRow = baseModules[6];
    const timingRowFn = isFunction[6];
    if (timingRow && timingRowFn) {
      timingRow[i] = dark;
      timingRowFn[i] = true;
    }
    const colRow = baseModules[i];
    const colRowFn = isFunction[i];
    if (colRow && colRowFn) {
      colRow[6] = dark;
      colRowFn[6] = true;
    }
  }

  // 3. Alignment patterns (Versions 2..10).
  for (const rCenter of spec.alignmentCenters) {
    for (const cCenter of spec.alignmentCenters) {
      const overlapsTopLeft = rCenter <= 8 && cCenter <= 8;
      const overlapsTopRight = rCenter <= 8 && cCenter >= size - 9;
      const overlapsBottomLeft = rCenter >= size - 9 && cCenter <= 8;
      if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) {
        continue;
      }
      placeAlignmentPattern(baseModules, isFunction, rCenter, cCenter);
    }
  }

  // 4. Fixed dark module at (4 * version + 9, 8).
  const darkRowIdx = 4 * spec.version + 9;
  const darkRow = baseModules[darkRowIdx];
  const darkRowFn = isFunction[darkRowIdx];
  if (darkRow && darkRowFn) {
    darkRow[8] = true;
    darkRowFn[8] = true;
  }

  // 5. Reserve format info strips & place version info (V7+).
  writeFormatInfo(baseModules, isFunction, size, eccLevel, 0);
  writeVersionInfo(baseModules, isFunction, size, spec.version);

  // 6. Encode data codewords, Reed-Solomon EC blocks, interleave, and place in zig-zag order.
  const dataCodewords = buildDataCodewords(utf8Bytes, spec);
  const finalBits = buildFinalBitstream(dataCodewords, spec);

  let bitIdx = 0;
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) {
      rightCol -= 1;
    }
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      const modRow = baseModules[row];
      const fnRow = isFunction[row];
      if (!modRow || !fnRow) {
        continue;
      }
      for (let offset = 0; offset < 2; offset += 1) {
        const col = rightCol - offset;
        if (fnRow[col] === true) {
          continue;
        }
        modRow[col] = (finalBits[bitIdx] ?? 0) === 1;
        bitIdx += 1;
      }
    }
    upward = !upward;
  }

  // 7. Evaluate all 8 ISO/IEC 18004 mask patterns and pick the minimum-penalty mask.
  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules: boolean[][] = baseModules;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate: boolean[][] = Array.from({ length: size }, (_, r) => {
      const baseRow = baseModules[r]!;
      const fnRow = isFunction[r]!;
      return Array.from({ length: size }, (__, c) => {
        const val = baseRow[c] ?? false;
        if (fnRow[c] === true) {
          return val;
        }
        return maskCondition(mask, r, c) ? !val : val;
      });
    });

    writeFormatInfo(candidate, isFunction, size, eccLevel, mask);
    const penalty = computePenaltyScore(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  const quietZone = QR_DEFAULT_QUIET_ZONE;
  return {
    version: spec.version,
    eccLevel,
    maskPattern: bestMask,
    size,
    quietZone,
    viewBoxSize: size + quietZone * 2,
    byteLength: utf8Bytes.length,
    modules: bestModules,
  };
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SAFE_SVG_COLOR_RE =
  /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[a-zA-Z]{3,24}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))$/;

function sanitizeSvgColor(raw: string | undefined, fallback: string): string {
  if (typeof raw !== 'string') {
    return escapeXmlAttr(fallback);
  }
  const trimmed = raw.trim();
  if (!SAFE_SVG_COLOR_RE.test(trimmed)) {
    return escapeXmlAttr(fallback);
  }
  return escapeXmlAttr(trimmed);
}

function isInsideFinderBox(row: number, col: number, size: number): boolean {
  return (
    (row < 7 && col < 7) ||
    (row < 7 && col >= size - 7) ||
    (row >= size - 7 && col < 7)
  );
}

function renderFinderSvgGroup(
  id: string,
  originCol: number,
  originRow: number,
  quietZone: number,
  darkColor: string,
  lightColor: string,
): string {
  const x = originCol + quietZone;
  const y = originRow + quietZone;
  return (
    `<g data-qr-finder="${id}">` +
    `<rect x="${x}" y="${y}" width="7" height="7" fill="${darkColor}" />` +
    `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="${lightColor}" />` +
    `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="${darkColor}" />` +
    '</g>'
  );
}

export function renderQrCodeSvg(text: string, opts?: RenderQrCodeSvgOptions): string {
  const qr = encodeQrMatrix(text);
  const quietZone =
    typeof opts?.quietZone === 'number' && Number.isFinite(opts.quietZone)
      ? Math.max(QR_MIN_QUIET_ZONE, Math.round(opts.quietZone))
      : qr.quietZone;
  const viewBoxSize = qr.size + quietZone * 2;
  const sizePx =
    typeof opts?.sizePx === 'number' && Number.isFinite(opts.sizePx)
      ? Math.min(QR_MAX_SIZE_PX, Math.max(QR_MIN_SIZE_PX, Math.round(opts.sizePx)))
      : QR_DEFAULT_SIZE_PX;
  const darkColor = sanitizeSvgColor(opts?.darkColor, '#0b1420');
  const lightColor = sanitizeSvgColor(opts?.lightColor, '#ffffff');
  const preview = (typeof text === 'string' ? text.trim() : '').slice(0, 72);
  const ariaLabel = escapeXmlAttr(
    opts?.ariaLabel ??
      (preview.length > 0
        ? `QR Code ISO/IEC 18004 (v${qr.version}-M) para verificação: ${preview}`
        : `QR Code ISO/IEC 18004 (v${qr.version}-M) para verificação`),
  );

  // Merge adjacent horizontal dark modules into crisp <rect> primitives (outside the 3 finder groups).
  const rectParts: string[] = [];
  for (let row = 0; row < qr.size; row += 1) {
    const modRow = qr.modules[row];
    if (!modRow) {
      continue;
    }
    let col = 0;
    while (col < qr.size) {
      if (modRow[col] === true && !isInsideFinderBox(row, col, qr.size)) {
        const startCol = col;
        while (
          col < qr.size &&
          modRow[col] === true &&
          !isInsideFinderBox(row, col, qr.size)
        ) {
          col += 1;
        }
        const runWidth = col - startCol;
        rectParts.push(
          `<rect x="${startCol + quietZone}" y="${row + quietZone}" width="${runWidth}" height="1" />`,
        );
      } else {
        col += 1;
      }
    }
  }

  const digestAttr =
    typeof opts?.digestHex === 'string' && opts.digestHex.length > 0
      ? ` data-qr-digest="${escapeXmlAttr(opts.digestHex)}"`
      : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `width="${sizePx}" height="${sizePx}" ` +
    `viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" ` +
    `role="img" aria-label="${ariaLabel}" ` +
    `shape-rendering="crispEdges" ` +
    `data-qr-schema="iso-iec-18004/v${qr.version}-${qr.eccLevel}" ` +
    `data-qr-version="${qr.version}" data-qr-ecc="${qr.eccLevel}" data-qr-mask="${qr.maskPattern}"${digestAttr}>` +
    `<title>${ariaLabel}</title>` +
    `<rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="${lightColor}" />` +
    renderFinderSvgGroup('top-left', 0, 0, quietZone, darkColor, lightColor) +
    renderFinderSvgGroup('top-right', qr.size - 7, 0, quietZone, darkColor, lightColor) +
    renderFinderSvgGroup('bottom-left', 0, qr.size - 7, quietZone, darkColor, lightColor) +
    `<g data-qr-modules="iso18004" fill="${darkColor}">${rectParts.join('')}</g>` +
    '</svg>'
  );
}

// ---------------------------------------------------------------------------
// AT-177: Hierarchical Color QR Code + Minimalist Real-Model Center Emblem
// Emblems are authored on a crisp normalized 24x24 canvas (stroke-width >= 2.4)
// and scaled into either a 42%x42% thumbnail medallion (compact V1 21x21 avatar)
// or a <= 20% Reed-Solomon camera-scannable medallion (96px..220px).
// ---------------------------------------------------------------------------

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

function clampRange(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function fnv1aHex32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function computeSafeCenterWindowSide(matrixSize: number): number {
  const maxAllowed = Math.floor(matrixSize * 0.2);
  const oddSide = maxAllowed % 2 === 1 ? maxAllowed : maxAllowed - 1;
  return Math.max(3, oddSide);
}

function buildModelEmblemPrimitives24(
  rawElements: readonly QrEmblemElementInput[],
  palette: SealHierarchyPaletteSpec,
  compactThumbnail: boolean,
): {
  readonly count: number;
  readonly signature: string;
  readonly primitives: readonly QrModelEmblemPrimitive[];
} {
  const innerMin = 4.4;
  const innerMax = 19.6;
  const innerSpan = innerMax - innerMin;

  const nonStrata = rawElements.filter((el) => el.family !== 'soil_stratum');
  const planElements = nonStrata.length > 0 ? nonStrata : rawElements;

  if (planElements.length === 0) {
    return {
      count: 0,
      signature: 'empty-00000000',
      primitives: Object.freeze([
        Object.freeze({
          kind: 'default_reticle',
          cx: 12,
          cy: 12,
          r: 4.4,
          stroke: palette.moduleHex,
          strokeWidth: 2.5,
        }),
      ]),
    };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of planElements) {
    if (el.position.x < minX) minX = el.position.x;
    if (el.position.x > maxX) maxX = el.position.x;
    if (el.position.y < minY) minY = el.position.y;
    if (el.position.y > maxY) maxY = el.position.y;
  }

  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const spanX = Math.max(14, maxX - minX);
  const spanY = Math.max(14, maxY - minY);

  const mapPoint = (el: QrEmblemElementInput): { readonly px: number; readonly py: number } => {
    const nx =
      planElements.length === 1
        ? clampRange(0.5 + el.position.x / 90, 0.22, 0.78)
        : clampRange(0.5 + (el.position.x - midX) / (spanX * 1.16), 0.16, 0.84);
    const ny =
      planElements.length === 1
        ? clampRange(0.5 - el.position.y / 90, 0.22, 0.78)
        : clampRange(0.5 - (el.position.y - midY) / (spanY * 1.16), 0.16, 0.84);
    return {
      px: round2(innerMin + nx * innerSpan),
      py: round2(innerMin + ny * innerSpan),
    };
  };

  const sigTokens: string[] = [];
  for (const el of planElements) {
    const wMeters = el.dimensions?.width ?? 4;
    const dMeters = el.dimensions?.depth ?? 4;
    sigTokens.push(
      `${el.family}:${el.position.x.toFixed(1)},${el.position.y.toFixed(1)},${wMeters.toFixed(1)},${dMeters.toFixed(1)}`,
    );
  }

  // In compact thumbnail mode (<= 64px), select at most 3-4 bold iconic shapes so nothing blurs at 58px!
  const waterCandidates = planElements.filter((e) => e.family === 'water_body');
  const plumeCandidates = planElements.filter((e) => e.family === 'contaminant_plume');
  const blockCandidates = planElements.filter(
    (e) => e.family === 'engineered_structure' || e.family === 'emission_source',
  );
  const stationCandidates = planElements.filter(
    (e) =>
      e.family === 'monitoring_well' ||
      e.family === 'iot_sensor' ||
      e.family === 'sensitive_receptor',
  );

  const selectedWater = compactThumbnail ? waterCandidates.slice(0, 1) : waterCandidates;
  const selectedPlumes = compactThumbnail
    ? waterCandidates.length > 0
      ? []
      : plumeCandidates.slice(0, 1)
    : plumeCandidates;
  const selectedBlocks = compactThumbnail ? blockCandidates.slice(0, 1) : blockCandidates;
  const maxCompactStations =
    selectedWater.length + selectedPlumes.length + selectedBlocks.length >= 2 ? 1 : 2;
  const selectedStations = compactThumbnail
    ? stationCandidates.length <= maxCompactStations
      ? stationCandidates
      : [stationCandidates[0]!, stationCandidates[stationCandidates.length - 1]!].slice(
          0,
          maxCompactStations,
        )
    : stationCandidates;

  const waterItems: QrModelEmblemPrimitive[] = [];
  const plumeItems: QrModelEmblemPrimitive[] = [];
  const blockItems: QrModelEmblemPrimitive[] = [];
  const pointItems: QrModelEmblemPrimitive[] = [];

  const minBound = 3.6;
  const maxBound = 20.4;

  for (const el of selectedWater) {
    const { px, py } = mapPoint(el);
    const x0 = round2(clampRange(px - 6.8, minBound, maxBound));
    const x1 = round2(clampRange(px + 6.8, minBound, maxBound));
    const y0 = round2(clampRange(py + 2.2, minBound, maxBound));
    const cy1 = round2(clampRange(py - 3.4, minBound, maxBound));
    const cy2 = round2(clampRange(py + 3.4, minBound, maxBound));
    const y1 = round2(clampRange(py - 2.0, minBound, maxBound));
    const cx1 = round2((x0 + px) / 2);
    const cx2 = round2((px + x1) / 2);
    waterItems.push(
      Object.freeze({
        kind: 'water_path',
        family: 'water_body',
        d: `M ${x0} ${y0} Q ${cx1} ${cy1} ${px} ${py} Q ${cx2} ${cy2} ${x1} ${y1}`,
        stroke: '#1864AB',
        strokeWidth: 2.8,
      }),
    );
  }

  for (const el of selectedPlumes) {
    const { px, py } = mapPoint(el);
    const wMeters = el.dimensions?.width ?? 18;
    const dMeters = el.dimensions?.depth ?? 12;
    const aspect = clampRange(wMeters / Math.max(1, dMeters), 0.72, 1.55);
    const rawRx = 4.6 * Math.sqrt(aspect);
    const rawRy = 3.6 / Math.sqrt(aspect);
    const maxRx = Math.max(2.2, Math.min(px - minBound, maxBound - px));
    const maxRy = Math.max(2.0, Math.min(py - minBound, maxBound - py));
    plumeItems.push(
      Object.freeze({
        kind: 'plume_ellipse',
        family: 'contaminant_plume',
        cx: px,
        cy: py,
        rx: round2(Math.min(rawRx, maxRx)),
        ry: round2(Math.min(rawRy, maxRy)),
        fill: palette.accentRingHex,
        fillOpacity: 0.24,
        stroke: palette.moduleHex,
        strokeWidth: 2.4,
        dashArray: '3.2 2.1',
      }),
    );
  }

  for (const el of selectedBlocks) {
    const { px, py } = mapPoint(el);
    const wMeters = el.dimensions?.width ?? 14;
    const dMeters = el.dimensions?.depth ?? 10;
    const bw = round2(clampRange(4.8 + (wMeters / Math.max(20, spanX)) * 3.2, 5.2, 7.6));
    const bh = round2(clampRange(4.0 + (dMeters / Math.max(20, spanY)) * 2.6, 4.4, 6.2));
    const bx = round2(clampRange(px - bw / 2, minBound, maxBound - bw));
    const by = round2(clampRange(py - bh / 2, minBound, maxBound - bh));
    const family: 'engineered_structure' | 'emission_source' =
      el.family === 'emission_source' ? 'emission_source' : 'engineered_structure';
    blockItems.push(
      Object.freeze({
        kind: 'structure_block',
        family,
        x: bx,
        y: by,
        width: bw,
        height: bh,
        rx: 1.2,
        fill: palette.moduleHex,
        ...(family === 'emission_source'
          ? {
              innerDotCx: round2(bx + bw / 2),
              innerDotCy: round2(by + bh / 2),
              innerDotR: 1.25,
            }
          : {}),
      }),
    );
  }

  for (const el of selectedStations) {
    const { px, py } = mapPoint(el);
    const family: 'monitoring_well' | 'iot_sensor' | 'sensitive_receptor' =
      el.family === 'iot_sensor'
        ? 'iot_sensor'
        : el.family === 'sensitive_receptor'
          ? 'sensitive_receptor'
          : 'monitoring_well';
    pointItems.push(
      Object.freeze({
        kind: 'station_point',
        family,
        cx: px,
        cy: py,
        outerR: compactThumbnail ? 2.65 : 2.35,
        outerFill: family === 'iot_sensor' ? palette.accentRingHex : '#FFFFFF',
        outerStroke: palette.moduleHex,
        outerStrokeWidth: 2.45,
        ...(!compactThumbnail && family !== 'iot_sensor'
          ? {
              innerR: 0.85,
              innerFill: family === 'sensitive_receptor' ? palette.moduleHex : palette.accentRingHex,
            }
          : {}),
      }),
    );
  }

  return {
    count: planElements.length,
    signature: `${planElements.length}-${fnv1aHex32(sigTokens.join('|'))}`,
    primitives: Object.freeze([
      ...waterItems,
      ...plumeItems,
      ...blockItems,
      ...pointItems,
    ]),
  };
}

export function buildHierarchicalModelQrPlan(
  text: string,
  opts?: RenderHierarchicalModelQrOptions,
): HierarchicalModelQrPlan {
  const safeText = typeof text === 'string' ? text : '';
  const sizePx =
    typeof opts?.sizePx === 'number' && Number.isFinite(opts.sizePx)
      ? Math.min(QR_MAX_SIZE_PX, Math.max(QR_HIERARCHICAL_MIN_SIZE_PX, Math.round(opts.sizePx)))
      : QR_DEFAULT_SIZE_PX;
  const compactThumbnail =
    opts?.compactThumbnail !== undefined ? opts.compactThumbnail : sizePx <= 64;

  const byteLength = new TextEncoder().encode(safeText).length;
  const chosenEcc: QrErrorCorrectionLevel =
    opts?.eccLevel ?? (compactThumbnail ? 'M' : selectHighestFittingEccLevel(byteLength));
  const qr = encodeQrMatrix(safeText, { eccLevel: chosenEcc });

  const palette = getSealHierarchyPalette(opts?.hierarchyLevel);
  const minQuiet = compactThumbnail ? 1 : QR_MIN_QUIET_ZONE;
  const defaultQuiet = compactThumbnail ? 1 : qr.quietZone;
  const quietZone =
    typeof opts?.quietZone === 'number' && Number.isFinite(opts.quietZone)
      ? Math.max(minQuiet, Math.round(opts.quietZone))
      : defaultQuiet;
  const viewBoxSize = qr.size + quietZone * 2;
  const lightColor = sanitizeSvgColor(opts?.lightColor, '#FFFFFF');

  // In compact thumbnail mode (21x21 avatar <= 64px), clear inner non-finder 7x7 modules (rows/cols 7..13)
  // and give the visual medallion 42% x 42% of the SVG (~24x24px on screen!).
  // In full camera-scannable mode, keep <= 20% window so Reed-Solomon recovers 100% of bytes!
  const centerModuleSide = compactThumbnail
    ? Math.max(5, Math.min(7, qr.size - 14))
    : computeSafeCenterWindowSide(qr.size);
  const holeStartMod = Math.floor((qr.size - centerModuleSide) / 2);
  const holeEndMod = holeStartMod + centerModuleSide - 1;

  const clearedModules: boolean[][] = Array.from({ length: qr.size }, (_, row) => {
    const srcRow = qr.modules[row]!;
    return Array.from({ length: qr.size }, (__, col) => {
      if (
        !isInsideFinderBox(row, col, qr.size) &&
        row >= holeStartMod &&
        row <= holeEndMod &&
        col >= holeStartMod &&
        col <= holeEndMod
      ) {
        return false;
      }
      return srcRow[col] === true;
    });
  });

  const qrRects: { readonly x: number; readonly y: number; readonly w: number }[] = [];
  for (let row = 0; row < qr.size; row += 1) {
    const modRow = clearedModules[row];
    if (!modRow) continue;
    let col = 0;
    while (col < qr.size) {
      if (modRow[col] === true && !isInsideFinderBox(row, col, qr.size)) {
        const startCol = col;
        while (
          col < qr.size &&
          modRow[col] === true &&
          !isInsideFinderBox(row, col, qr.size)
        ) {
          col += 1;
        }
        qrRects.push({
          x: startCol + quietZone,
          y: row + quietZone,
          w: col - startCol,
        });
      } else {
        col += 1;
      }
    }
  }

  const visualBoxSize = compactThumbnail ? round2(viewBoxSize * 0.42) : centerModuleSide;
  const boxX = compactThumbnail
    ? round2((viewBoxSize - visualBoxSize) / 2)
    : quietZone + holeStartMod;
  const boxY = compactThumbnail
    ? round2((viewBoxSize - visualBoxSize) / 2)
    : quietZone + holeStartMod;

  const centerBox = Object.freeze({
    x: boxX,
    y: boxY,
    size: visualBoxSize,
    scale24: round3(visualBoxSize / 24),
    cardRx24: compactThumbnail ? 9.4 : 4.8,
    borderWidth24: 1.9,
  });

  const rawElements: readonly QrEmblemElementInput[] =
    opts?.elements ?? opts?.snapshot?.elements ?? [];
  const emblem = buildModelEmblemPrimitives24(rawElements, palette, compactThumbnail);

  const preview = safeText.trim().slice(0, 64);
  const ariaLabel = escapeXmlAttr(
    opts?.ariaLabel ??
      (preview.length > 0
        ? `Código QR ISO/IEC 18004 (${palette.labelPtBr}) para verificação: ${preview}`
        : `Código QR ISO/IEC 18004 (${palette.labelPtBr}) para verificação`),
  );

  const centerWindowRatio = compactThumbnail
    ? round2(visualBoxSize / viewBoxSize)
    : round2(centerModuleSide / qr.size);

  return Object.freeze({
    qr,
    hierarchyLevel: palette.level,
    palette,
    compactThumbnail,
    quietZone,
    viewBoxSize,
    sizePx,
    lightColor,
    ariaLabel,
    centerModuleSide,
    centerWindowRatio,
    holeStartMod,
    holeEndMod,
    centerBox,
    clearedModules: Object.freeze(clearedModules.map((r) => Object.freeze(r))),
    qrRects: Object.freeze(qrRects),
    emblemElementsCount: emblem.count,
    emblemSignature: emblem.signature,
    emblemPrimitives: emblem.primitives,
  });
}

function serializeEmblemPrimitivesSvg(plan: HierarchicalModelQrPlan): string {
  const { centerBox, palette, emblemPrimitives, emblemElementsCount, emblemSignature } = plan;

  const parts: string[] = [
    `<rect x="0.8" y="0.8" width="22.4" height="22.4" rx="${centerBox.cardRx24}" fill="#FFFFFF" stroke="${palette.accentRingHex}" stroke-width="${centerBox.borderWidth24}" />`,
  ];

  for (const prim of emblemPrimitives) {
    if (prim.kind === 'water_path') {
      parts.push(
        `<path data-emblem-family="water_body" d="${prim.d}" fill="none" stroke="${prim.stroke}" stroke-width="${prim.strokeWidth}" stroke-linecap="round" />`,
      );
    } else if (prim.kind === 'plume_ellipse') {
      parts.push(
        `<ellipse data-emblem-family="contaminant_plume" cx="${prim.cx}" cy="${prim.cy}" rx="${prim.rx}" ry="${prim.ry}" fill="${prim.fill}" fill-opacity="${prim.fillOpacity}" stroke="${prim.stroke}" stroke-width="${prim.strokeWidth}" stroke-dasharray="${prim.dashArray}" />`,
      );
    } else if (prim.kind === 'structure_block') {
      const innerDot =
        prim.innerDotCx !== undefined &&
        prim.innerDotCy !== undefined &&
        prim.innerDotR !== undefined
          ? `<circle cx="${prim.innerDotCx}" cy="${prim.innerDotCy}" r="${prim.innerDotR}" fill="#FFFFFF" />`
          : '';
      parts.push(
        `<g data-emblem-family="${prim.family}">` +
          `<rect x="${prim.x}" y="${prim.y}" width="${prim.width}" height="${prim.height}" rx="${prim.rx}" fill="${prim.fill}" />` +
          innerDot +
          `</g>`,
      );
    } else if (prim.kind === 'station_point') {
      const innerCircle =
        prim.innerR !== undefined && prim.innerFill !== undefined
          ? `<circle cx="${prim.cx}" cy="${prim.cy}" r="${prim.innerR}" fill="${prim.innerFill}" />`
          : '';
      parts.push(
        `<g data-emblem-family="${prim.family}">` +
          `<circle cx="${prim.cx}" cy="${prim.cy}" r="${prim.outerR}" fill="${prim.outerFill}" stroke="${prim.outerStroke}" stroke-width="${prim.outerStrokeWidth}" />` +
          innerCircle +
          `</g>`,
      );
    } else if (prim.kind === 'default_reticle') {
      parts.push(
        `<circle data-emblem-family="default_reticle" cx="${prim.cx}" cy="${prim.cy}" r="${prim.r}" fill="none" stroke="${prim.stroke}" stroke-width="${prim.strokeWidth}" />`,
      );
    }
  }

  return (
    `<g data-ecbyts-qr-center="real-model-emblem" ` +
    `data-emblem-elements="${emblemElementsCount}" ` +
    `data-emblem-sig="${escapeXmlAttr(emblemSignature)}" ` +
    `transform="translate(${centerBox.x} ${centerBox.y}) scale(${centerBox.scale24})" ` +
    `shape-rendering="geometricPrecision">` +
    parts.join('') +
    `</g>`
  );
}

export function renderHierarchicalModelQrSvg(
  text: string,
  opts?: RenderHierarchicalModelQrOptions,
): string {
  const plan = buildHierarchicalModelQrPlan(text, opts);
  const {
    qr,
    palette,
    compactThumbnail,
    quietZone,
    viewBoxSize,
    sizePx,
    lightColor,
    ariaLabel,
    qrRects,
  } = plan;

  const digestAttr =
    typeof opts?.digestHex === 'string' && opts.digestHex.length > 0
      ? ` data-qr-digest="${escapeXmlAttr(opts.digestHex)}"`
      : '';

  const isOfficiallyApproved = isOfficiallyApprovedSealLevel(palette.level);
  const ringDashAttr = isOfficiallyApproved
    ? ''
    : ` stroke-dasharray="${compactThumbnail ? '1.3 0.9' : '2.2 1.4'}"`;
  const ringInset = compactThumbnail ? 0.28 : 0.55;
  const ringStroke = compactThumbnail ? 0.52 : 0.9;
  const outerRingSvg =
    `<rect data-qr-hierarchy-ring="primary" x="${ringInset}" y="${ringInset}" width="${round2(viewBoxSize - ringInset * 2)}" height="${round2(viewBoxSize - ringInset * 2)}" rx="${compactThumbnail ? 1.1 : 1.8}" fill="none" stroke="${palette.accentRingHex}" stroke-width="${ringStroke}"${ringDashAttr} shape-rendering="geometricPrecision" />` +
    (palette.secondaryRingHex && !compactThumbnail
      ? `<rect data-qr-hierarchy-ring="secondary" x="1.55" y="1.55" width="${round2(viewBoxSize - 3.1)}" height="${round2(viewBoxSize - 3.1)}" rx="1.2" fill="none" stroke="${palette.secondaryRingHex}" stroke-width="0.48" shape-rendering="geometricPrecision" />`
      : palette.secondaryRingHex && compactThumbnail
        ? `<rect data-qr-hierarchy-ring="secondary" x="0.68" y="0.68" width="${round2(viewBoxSize - 1.36)}" height="${round2(viewBoxSize - 1.36)}" rx="0.85" fill="none" stroke="${palette.secondaryRingHex}" stroke-width="0.32" shape-rendering="geometricPrecision" />`
        : '');

  const rectParts = qrRects.map(
    (r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" />`,
  );

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `width="${sizePx}" height="${sizePx}" ` +
    `viewBox="0 0 ${viewBoxSize} ${viewBoxSize}" ` +
    `role="img" aria-label="${ariaLabel}" ` +
    `shape-rendering="crispEdges" ` +
    `data-qr-schema="iso-iec-18004/v${qr.version}-${qr.eccLevel}" ` +
    `data-qr-version="${qr.version}" data-qr-ecc="${qr.eccLevel}" data-qr-mask="${qr.maskPattern}" ` +
    `data-qr-hierarchy-level="${palette.level}" data-qr-approval-status="${isOfficiallyApproved ? 'approved' : 'unapproved'}" data-qr-module-color="${palette.moduleHex}" data-qr-ring-color="${palette.accentRingHex}"${digestAttr}>` +
    `<title>${ariaLabel}</title>` +
    `<rect x="0" y="0" width="${viewBoxSize}" height="${viewBoxSize}" fill="${lightColor}" />` +
    outerRingSvg +
    renderFinderSvgGroup('top-left', 0, 0, quietZone, palette.moduleHex, lightColor) +
    renderFinderSvgGroup('top-right', qr.size - 7, 0, quietZone, palette.moduleHex, lightColor) +
    renderFinderSvgGroup('bottom-left', 0, qr.size - 7, quietZone, palette.moduleHex, lightColor) +
    `<g data-qr-modules="iso18004" fill="${palette.moduleHex}">${rectParts.join('')}</g>` +
    serializeEmblemPrimitivesSvg(plan) +
    `</svg>`
  );
}

export interface StandaloneHierarchicalQrSealSvgInput {
  readonly projectTitle: string;
  readonly payloadSha256: string;
  readonly eisScore5: number;
  readonly ecbtScore100: number;
  readonly coveragePercent: number;
  readonly l1ViolationCount: number;
  readonly sealId?: string | null;
  readonly declarantName?: string | null;
  readonly technicalRegistry?: string | null;
  readonly issuedAtIso?: string | null;
  readonly snapshot?: Pick<TwinProjectSnapshot, 'elements'> | null;
  readonly hierarchyLevel?: SealApprovalHierarchyLevel;
  readonly odsTargetsSummaryPtBr?: string | null;
}

export function resolveBadgeHierarchyLevel(
  input: Pick<
    StandaloneHierarchicalQrSealSvgInput,
    'hierarchyLevel' | 'l1ViolationCount' | 'sealId' | 'declarantName'
  >,
): SealApprovalHierarchyLevel {
  if (input.hierarchyLevel) {
    return input.hierarchyLevel;
  }
  if ((Number(input.l1ViolationCount) || 0) > 0) {
    return 'revision_requested';
  }
  if (Boolean(input.sealId && input.declarantName)) {
    return 'rt_approved';
  }
  return 'draft';
}

function clampSealPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, val));
}

export function buildStandaloneHierarchicalQrSealSvg(
  props: StandaloneHierarchicalQrSealSvgInput,
  originOverride?: string,
): string {
  const hash = props.payloadSha256.trim().toLowerCase() || '0'.repeat(64);
  const origin =
    typeof originOverride === 'string' && /^https?:\/\//i.test(originOverride)
      ? originOverride
      : typeof globalThis.location?.origin === 'string' &&
          /^https?:\/\//i.test(globalThis.location.origin)
        ? globalThis.location.origin
        : 'https://ecbyts.com';
  const verifyUrl = `${origin}/verify-stamp?hash=${encodeURIComponent(hash)}`;

  const eisPct = clampSealPct((props.eisScore5 / 5) * 100);
  const covPct = clampSealPct(props.coveragePercent);
  const ecbtPct = clampSealPct(props.ecbtScore100);
  const isIssued = Boolean(props.sealId && props.declarantName);
  const effectiveLevel = resolveBadgeHierarchyLevel(props);
  const isOfficiallyApproved = isOfficiallyApprovedSealLevel(effectiveLevel);
  const palette = getSealHierarchyPalette(effectiveLevel);

  const rOuter = 74;
  const rMid = 58;
  const rInner = 42;
  const cOuter = 2 * Math.PI * rOuter;
  const cMid = 2 * Math.PI * rMid;
  const cInner = 2 * Math.PI * rInner;

  const qrRawSvg = renderHierarchicalModelQrSvg(verifyUrl, {
    sizePx: 204,
    quietZone: 4,
    hierarchyLevel: effectiveLevel,
    snapshot: props.snapshot ?? null,
    digestHex: hash,
  });
  const qrInnerMatch = qrRawSvg.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/);
  const qrViewBox = qrInnerMatch?.[1] ?? '0 0 61 61';
  const qrBody = qrInnerMatch?.[2] ?? '';

  const statusText = !isOfficiallyApproved
    ? effectiveLevel === 'revision_requested'
      ? 'SELO NÃO APROVADO · AJUSTE TÉCNICO PENDENTE'
      : `SELO NÃO APROVADO · ${escapeXmlAttr(palette.labelPtBr.toUpperCase())}`
    : isIssued
      ? 'SELO ECBYTS · AUTODECLARAÇÃO ISO 14021 (1ª PARTE)'
      : `SELO QR · ${escapeXmlAttr(palette.labelPtBr.toUpperCase())}`;
  const statusBg = !isOfficiallyApproved
    ? effectiveLevel === 'revision_requested'
      ? '#8E2A2A'
      : '#B45309'
    : palette.moduleHex;
  const unapprovedDashAttr = isOfficiallyApproved ? '' : ' stroke-dasharray="7 4"';
  const safeViolations = Math.max(0, Math.floor(Number(props.l1ViolationCount) || 0));
  const titleSafe = escapeXmlAttr(
    props.projectTitle.replace(/\s*[\u2014\u2013]\s*/g, ' · ').slice(0, 56),
  );
  const rtLine =
    isOfficiallyApproved && isIssued
      ? escapeXmlAttr(
          `RT: ${props.declarantName ?? ''}${props.technicalRegistry ? ` · ${props.technicalRegistry}` : ''}`.slice(
            0,
            68,
          ),
        )
      : `Nível atual: ${escapeXmlAttr(palette.labelPtBr)} · Sem validade oficial até aprovação do Responsável Técnico`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="0 0 760 360" role="img" aria-label="Selo ECBYTS com QR Code ISO/IEC 18004 (${escapeXmlAttr(palette.labelPtBr)})" data-qr-hierarchy-level="${palette.level}" data-qr-approval-status="${isOfficiallyApproved ? 'approved' : 'unapproved'}">\n` +
    `  <rect x="0" y="0" width="760" height="360" rx="18" fill="#0b1420" />\n` +
    `  <rect x="10" y="10" width="740" height="340" rx="14" fill="#0f1b2d" stroke="${palette.accentRingHex}" stroke-width="1.6"${unapprovedDashAttr} />\n` +
    `  <rect x="28" y="24" width="468" height="28" rx="14" fill="${statusBg}" stroke="${palette.accentRingHex}" stroke-width="1" />\n` +
    `  <text x="44" y="42" fill="#f8fafc" font-family="system-ui,Segoe UI,sans-serif" font-size="11.5" font-weight="700" letter-spacing="0.5">${statusText}</text>\n` +
    `  <text x="28" y="80" fill="#f8fafc" font-family="system-ui,Segoe UI,sans-serif" font-size="18" font-weight="700">${titleSafe}</text>\n` +
    `  <text x="28" y="102" fill="#94a3b8" font-family="system-ui,Segoe UI,sans-serif" font-size="12">${rtLine}</text>\n` +
    `  <g transform="translate(118, 206)">\n` +
    `    <circle cx="0" cy="0" r="${rOuter}" fill="none" stroke="#1e293b" stroke-width="10" />\n` +
    `    <circle cx="0" cy="0" r="${rOuter}" fill="none" stroke="#10b981" stroke-width="10" stroke-linecap="round" stroke-dasharray="${((cOuter * eisPct) / 100).toFixed(1)} ${cOuter.toFixed(1)}" transform="rotate(-90)" />\n` +
    `    <circle cx="0" cy="0" r="${rMid}" fill="none" stroke="#1e293b" stroke-width="10" />\n` +
    `    <circle cx="0" cy="0" r="${rMid}" fill="none" stroke="#38bdf8" stroke-width="10" stroke-linecap="round" stroke-dasharray="${((cMid * covPct) / 100).toFixed(1)} ${cMid.toFixed(1)}" transform="rotate(-90)" />\n` +
    `    <circle cx="0" cy="0" r="${rInner}" fill="none" stroke="#1e293b" stroke-width="10" />\n` +
    `    <circle cx="0" cy="0" r="${rInner}" fill="none" stroke="#f59e0b" stroke-width="10" stroke-linecap="round" stroke-dasharray="${((cInner * ecbtPct) / 100).toFixed(1)} ${cInner.toFixed(1)}" transform="rotate(-90)" />\n` +
    `    <text x="0" y="-4" text-anchor="middle" fill="#f8fafc" font-family="system-ui,Segoe UI,sans-serif" font-size="18" font-weight="700">${props.eisScore5.toFixed(2)}</text>\n` +
    `    <text x="0" y="14" text-anchor="middle" fill="#94a3b8" font-family="system-ui,Segoe UI,sans-serif" font-size="10">EIS / 5,0</text>\n` +
    `  </g>\n` +
    `  <g transform="translate(226, 138)" font-family="system-ui,Segoe UI,sans-serif">\n` +
    `    <text x="0" y="14" fill="#10b981" font-size="12.5" font-weight="700">● Anel Externo · EIS: ${props.eisScore5.toFixed(2)} / 5,00</text>\n` +
    `    <text x="0" y="40" fill="#38bdf8" font-size="12.5" font-weight="700">● Anel Médio · Cobertura: ${covPct.toFixed(0)}%</text>\n` +
    `    <text x="0" y="66" fill="#f59e0b" font-size="12.5" font-weight="700">● Anel Interno · ECBT: ${props.ecbtScore100.toFixed(1)} / 100</text>\n` +
    `    <text x="0" y="96" fill="#cbd5e1" font-size="11.5">Invariantes L1: ${safeViolations === 0 ? 'Aprovado (0 violações)' : `${safeViolations} violação(ões)`}</text>\n` +
    `    <text x="0" y="120" fill="#94a3b8" font-family="monospace" font-size="10.5">SHA-256: ${escapeXmlAttr(hash.slice(0, 28))}…</text>\n` +
    `    <text x="0" y="140" fill="#94a3b8" font-family="monospace" font-size="10.5">${escapeXmlAttr(props.sealId && isOfficiallyApproved ? `Selo: ${props.sealId}` : `Hierarquia: ${palette.labelPtBr}`)}</text>\n` +
    `  </g>\n` +
    `  <rect x="516" y="42" width="212" height="212" rx="12" fill="#ffffff" stroke="${palette.accentRingHex}" stroke-width="2"${unapprovedDashAttr} />\n` +
    `  <svg x="520" y="46" width="204" height="204" viewBox="${qrViewBox}" shape-rendering="crispEdges">${qrBody}</svg>\n` +
    `  <text x="622" y="274" text-anchor="middle" fill="#cbd5e1" font-family="system-ui,Segoe UI,sans-serif" font-size="11" font-weight="600">Aponte a câmera · ${escapeXmlAttr(palette.labelPtBr)}</text>\n` +
    `  <text x="622" y="290" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="9.5">/verify-stamp?hash=${escapeXmlAttr(hash.slice(0, 12))}…</text>\n` +
    `  <line x1="28" y1="310" x2="732" y2="310" stroke="#1e293b" stroke-width="1" />\n` +
    `  <text x="28" y="330" fill="#94a3b8" font-family="system-ui,Segoe UI,sans-serif" font-size="10">Autodeclaração ambiental de 1ª parte (ABNT NBR ISO 14021). Prova integridade criptográfica do .ecbt v2; não substitui licença ambiental nem ART/TRT/RRT.</text>\n` +
    `</svg>`
  );
}
