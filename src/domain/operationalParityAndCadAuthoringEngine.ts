// AGPL-3.0-only — Clean-room universal operational parity & direct 3D CAD authoring engine for ecbyts-zero (AT-161).

import type {
  SpatialPoint3D,
  TwinElement,
  TwinElementFamily,
  TwinProjectSnapshot,
} from '../contracts/types.ts';

export const OPERATIONAL_PARITY_SCHEMA_VERSION = 'ecbt.operational-parity/1.0.0' as const;

// ---------------------------------------------------------------------------
// Shared Pure Helpers: Currency (ISO 4217 + integer cents), Human RT & Hashing
// ---------------------------------------------------------------------------

const ISO_4217_REGEX = /^[A-Z]{3}$/;
const ISO_3166_REGEX = /^[A-Z]{2}(?:-[A-Z0-9]{1,4})?$/;

const FORBIDDEN_CREDENTIAL_TOKENS: readonly string[] = Object.freeze([
  'TBD',
  'TODO',
  'N/A',
  'NONE',
  'NULL',
  'PENDING',
  'TEST',
  'DUMMY',
  'SAMPLE',
  'PLACEHOLDER',
  'AI',
  'LLM',
  'BOT',
  'GPT',
  'CLAUDE',
  'DEEPSEEK',
  'GEMINI',
  'AUTONOMOUS',
  'AGENT',
  'ECBT-SMALL',
]);

const CREDENTIAL_STRUCTURE_REGEX = /^[A-Z][A-Z0-9._/-]{1,18}[\s#-]+[A-Z0-9][A-Z0-9._/-]{2,24}$/i;
const CREDENTIAL_COMPACT_REGEX = /^[A-Z]{2,8}[-/][A-Z0-9]{2,20}$/i;

export interface HumanRtSignOff {
  readonly reviewerName: string;
  readonly credentialCode: string;
  readonly registryDocumentCode?: string;
  readonly signedAtIso: string;
  readonly judgmentSummary: string;
}

export interface HumanRtValidationResult {
  readonly valid: boolean;
  readonly reasons: readonly string[];
}

export function isValidIso4217CurrencyCode(code: string): boolean {
  return typeof code === 'string' && ISO_4217_REGEX.test(code.trim());
}

export function isValidIso3166CountryCode(code: string): boolean {
  return typeof code === 'string' && ISO_3166_REGEX.test(code.trim().toUpperCase());
}

export function isValidHumanRtCredential(credentialCode: string): boolean {
  if (typeof credentialCode !== 'string') {
    return false;
  }
  const trimmed = credentialCode.trim();
  if (trimmed.length < 6 || trimmed.length > 64) {
    return false;
  }
  const upper = trimmed.toUpperCase();
  if (/^0+$/.test(upper.replace(/[^A-Z0-9]/g, ''))) {
    return false;
  }
  if (/^X+$/.test(upper.replace(/[^A-Z0-9]/g, ''))) {
    return false;
  }
  const hyphenTokens = upper.split(/[^A-Z0-9-]+/).filter((tok) => tok.length > 0);
  const subTokens = upper.split(/[^A-Z0-9]+/).filter((tok) => tok.length > 0);
  for (const token of [...hyphenTokens, ...subTokens]) {
    if (FORBIDDEN_CREDENTIAL_TOKENS.includes(token)) {
      return false;
    }
  }
  if (!/\d{2,}/.test(trimmed) || !/[1-9]/.test(trimmed)) {
    return false;
  }
  return CREDENTIAL_STRUCTURE_REGEX.test(trimmed) || CREDENTIAL_COMPACT_REGEX.test(trimmed);
}

export function validateHumanRtSignOff(
  signOff: HumanRtSignOff | null | undefined,
): HumanRtValidationResult {
  const reasons: string[] = [];
  if (!signOff) {
    return Object.freeze({
      valid: false,
      reasons: Object.freeze([
        'Aprovação explícita de Responsável Técnico humano (RT) ausente.',
      ]),
    });
  }

  const name = typeof signOff.reviewerName === 'string' ? signOff.reviewerName.trim() : '';
  if (name.length < 3) {
    reasons.push('Nome do Responsável Técnico humano deve conter ao menos 3 caracteres.');
  } else {
    const upperName = name.toUpperCase();
    const nameTokens = [
      ...upperName.split(/[^A-Z0-9-]+/).filter((t) => t.length > 0),
      ...upperName.split(/[^A-Z0-9]+/).filter((t) => t.length > 0),
    ];
    if (nameTokens.some((tok) => FORBIDDEN_CREDENTIAL_TOKENS.includes(tok))) {
      reasons.push('Responsável Técnico não pode ser IA, agente autônomo ou placeholder.');
    }
  }

  if (!isValidHumanRtCredential(signOff.credentialCode)) {
    reasons.push(
      'Credencial profissional do RT inválida (exemplos aceitos: CREA-SP 5069123456, PE-TX-123456, CEng-ICE-88412, EurIng-DE-4401, RPGeo-AU-9921).',
    );
  }

  const parsedMs =
    typeof signOff.signedAtIso === 'string' ? Date.parse(signOff.signedAtIso) : Number.NaN;
  if (!Number.isFinite(parsedMs)) {
    reasons.push('Data/hora ISO 8601 da assinatura humana do RT é inválida.');
  }

  const summary =
    typeof signOff.judgmentSummary === 'string' ? signOff.judgmentSummary.trim() : '';
  if (summary.length < 8) {
    reasons.push('Parecer técnico resumido do RT humano é obrigatório (mínimo 8 caracteres).');
  }

  return Object.freeze({
    valid: reasons.length === 0,
    reasons: Object.freeze(reasons),
  });
}

export function formatCurrencyMinorUnits(
  minorUnitsCents: number,
  currencyCode: string,
  locale: 'pt-BR' | 'en-US' = 'pt-BR',
): string {
  const safeCode = isValidIso4217CurrencyCode(currencyCode)
    ? currencyCode.trim()
    : 'XXX';
  const safeCents = Number.isFinite(minorUnitsCents) ? Math.round(minorUnitsCents) : 0;
  const negative = safeCents < 0;
  const absCents = Math.abs(safeCents);
  const wholePart = Math.trunc(absCents / 100);
  const fracPart = String(absCents % 100).padStart(2, '0');
  const thousandsSep = locale === 'pt-BR' ? '.' : ',';
  const decimalSep = locale === 'pt-BR' ? ',' : '.';
  const wholeGrouped = String(wholePart).replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
  return `${negative ? '-' : ''}${safeCode} ${wholeGrouped}${decimalSep}${fracPart}`;
}

function roundToDecimals(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function fnv1a32(seed: number, input: string): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function deterministicUuidLike(seedKey: string): string {
  const p1 = fnv1a32(0x811c9dc5, `a:${seedKey}`).toString(16).padStart(8, '0');
  const p2 = fnv1a32(0x9e3779b9, `b:${seedKey}`).toString(16).padStart(8, '0');
  const p3 = fnv1a32(0x85ebca6b, `c:${seedKey}`).toString(16).padStart(8, '0');
  const p4 = fnv1a32(0xc2b2ae35, `d:${seedKey}`).toString(16).padStart(8, '0');
  const raw = `${p1}${p2}${p3}${p4}`;
  const versionChar = '4';
  const variantNibble = (8 + (parseInt(raw.slice(16, 17), 16) & 0x3)).toString(16);
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-${versionChar}${raw.slice(13, 16)}-${variantNibble}${raw.slice(17, 20)}-${raw.slice(20, 32)}`;
}

// ---------------------------------------------------------------------------
// 1. Direct 3D CAD Authoring Commands & Site Boundary Polygon Builder
// ---------------------------------------------------------------------------

export type DirectCadElementKind =
  | 'monitoring_well'
  | 'storage_tank'
  | 'industrial_unit'
  | 'water_body'
  | 'treatment_plant'
  | 'receptor'
  | 'contaminant_plume'
  | 'soil_stratum';

export interface DirectCadKindSpec {
  readonly kind: DirectCadElementKind;
  readonly twinFamily: TwinElementFamily;
  readonly idPrefix: string;
  readonly defaultLabelPtBr: string;
  readonly defaultDimensions: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
}

export const DIRECT_CAD_KIND_SPECS: Readonly<Record<DirectCadElementKind, DirectCadKindSpec>> =
  Object.freeze({
    monitoring_well: Object.freeze({
      kind: 'monitoring_well',
      twinFamily: 'monitoring_well',
      idPrefix: 'mw',
      defaultLabelPtBr: 'Poço de Monitoramento',
      defaultDimensions: Object.freeze({ width: 1.2, depth: 1.2, height: 12 }),
    }),
    storage_tank: Object.freeze({
      kind: 'storage_tank',
      twinFamily: 'engineered_structure',
      idPrefix: 'tank',
      defaultLabelPtBr: 'Tanque de Armazenamento',
      defaultDimensions: Object.freeze({ width: 6, depth: 6, height: 4.5 }),
    }),
    industrial_unit: Object.freeze({
      kind: 'industrial_unit',
      twinFamily: 'engineered_structure',
      idPrefix: 'unit',
      defaultLabelPtBr: 'Unidade Industrial',
      defaultDimensions: Object.freeze({ width: 18, depth: 12, height: 8 }),
    }),
    water_body: Object.freeze({
      kind: 'water_body',
      twinFamily: 'water_body',
      idPrefix: 'wtr',
      defaultLabelPtBr: 'Corpo Hídrico',
      defaultDimensions: Object.freeze({ width: 24, depth: 14, height: 2.5 }),
    }),
    treatment_plant: Object.freeze({
      kind: 'treatment_plant',
      twinFamily: 'engineered_structure',
      idPrefix: 'trp',
      defaultLabelPtBr: 'Estação de Tratamento',
      defaultDimensions: Object.freeze({ width: 14, depth: 10, height: 5.5 }),
    }),
    receptor: Object.freeze({
      kind: 'receptor',
      twinFamily: 'sensitive_receptor',
      idPrefix: 'rec',
      defaultLabelPtBr: 'Receptor Sensível',
      defaultDimensions: Object.freeze({ width: 10, depth: 10, height: 6 }),
    }),
    contaminant_plume: Object.freeze({
      kind: 'contaminant_plume',
      twinFamily: 'contaminant_plume',
      idPrefix: 'plm',
      defaultLabelPtBr: 'Pluma de Contaminação',
      defaultDimensions: Object.freeze({ width: 20, depth: 14, height: 3.5 }),
    }),
    soil_stratum: Object.freeze({
      kind: 'soil_stratum',
      twinFamily: 'soil_stratum',
      idPrefix: 'str',
      defaultLabelPtBr: 'Estrato Geológico',
      defaultDimensions: Object.freeze({ width: 40, depth: 40, height: 4 }),
    }),
  });

export interface CreateElementAt3dClickOptions {
  readonly label?: string;
  readonly dimensions?: {
    readonly width: number;
    readonly depth: number;
    readonly height: number;
  };
  readonly gridSnapM?: number;
  readonly partitionId?: string;
  readonly updatedAtIso?: string;
  readonly attributes?: Readonly<Record<string, string | number | boolean>>;
}

export interface CreateElementAt3dClickResult {
  readonly snapshot: TwinProjectSnapshot;
  readonly element: TwinElement;
  readonly snappedPosition: SpatialPoint3D;
  readonly gridSnapM: number;
}

function snapCoordinate(value: number, gridSnapM: number): number {
  if (gridSnapM <= 0) {
    return roundToDecimals(value, 6);
  }
  return roundToDecimals(Math.round(value / gridSnapM) * gridSnapM, 6);
}

export function createElementAt3dClick(
  snapshot: TwinProjectSnapshot,
  clickPoint: SpatialPoint3D,
  kind: DirectCadElementKind,
  options: CreateElementAt3dClickOptions = {},
): CreateElementAt3dClickResult {
  if (
    !Number.isFinite(clickPoint.x) ||
    !Number.isFinite(clickPoint.y) ||
    !Number.isFinite(clickPoint.z)
  ) {
    throw new RangeError('Coordenadas 3D do clique devem ser números finitos (x, y, z).');
  }

  const gridSnapM = options.gridSnapM ?? 0;
  if (!Number.isFinite(gridSnapM) || gridSnapM < 0) {
    throw new RangeError('Passo de grade (gridSnapM) deve ser finito e >= 0.');
  }

  const spec = DIRECT_CAD_KIND_SPECS[kind];
  const dims = options.dimensions ?? spec.defaultDimensions;
  if (
    !Number.isFinite(dims.width) ||
    dims.width <= 0 ||
    !Number.isFinite(dims.depth) ||
    dims.depth <= 0 ||
    !Number.isFinite(dims.height) ||
    dims.height <= 0
  ) {
    throw new RangeError('Dimensões do elemento (width, depth, height) devem ser finitas e > 0.');
  }

  const snappedPosition: SpatialPoint3D = Object.freeze({
    x: snapCoordinate(clickPoint.x, gridSnapM),
    y: snapCoordinate(clickPoint.y, gridSnapM),
    z: snapCoordinate(clickPoint.z, gridSnapM),
  });

  const existingIds = new Set(snapshot.elements.map((el) => el.id));
  const sameKindCount = snapshot.elements.filter(
    (el) => el.attributes.cadKind === kind || el.family === spec.twinFamily,
  ).length;

  let seq = sameKindCount + 1;
  const coordHash = fnv1a32(
    0x811c9dc5,
    `${snapshot.projectId}|${kind}|${String(snappedPosition.x)}|${String(snappedPosition.y)}|${String(snappedPosition.z)}`,
  )
    .toString(16)
    .padStart(8, '0')
    .slice(0, 4);

  let elementId = `cad-${spec.idPrefix}-${String(seq).padStart(3, '0')}-${coordHash}`;
  while (existingIds.has(elementId)) {
    seq += 1;
    elementId = `cad-${spec.idPrefix}-${String(seq).padStart(3, '0')}-${coordHash}`;
  }

  const resolvedLabel =
    options.label !== undefined && options.label.trim().length > 0
      ? options.label.trim()
      : `${spec.defaultLabelPtBr} ${String(seq).padStart(2, '0')}`;

  const partitionId =
    options.partitionId !== undefined && options.partitionId.trim().length > 0
      ? options.partitionId.trim()
      : snapshot.elements[0]?.partitionId ?? 'part-site-main';

  const mergedAttributes: Record<string, string | number | boolean> = {
    ...(options.attributes ?? {}),
    cadKind: kind,
    authoredMode: 'direct_3d_click',
    gridSnapM,
  };

  const createdElement: TwinElement = Object.freeze({
    id: elementId,
    partitionId,
    family: spec.twinFamily,
    label: resolvedLabel,
    position: snappedPosition,
    dimensions: Object.freeze({
      width: roundToDecimals(dims.width, 4),
      depth: roundToDecimals(dims.depth, 4),
      height: roundToDecimals(dims.height, 4),
    }),
    attributes: Object.freeze(mergedAttributes),
  });

  const nextSnapshot: TwinProjectSnapshot = Object.freeze({
    ...snapshot,
    updatedAtIso: options.updatedAtIso ?? snapshot.updatedAtIso,
    elements: Object.freeze([...snapshot.elements, createdElement]),
  });

  return Object.freeze({
    snapshot: nextSnapshot,
    element: createdElement,
    snappedPosition,
    gridSnapM,
  });
}

export interface BoundaryVertex2D {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

export interface SiteBoundaryPolygonInput {
  readonly siteId?: string;
  readonly label?: string;
  readonly crsEpsg?: number;
  readonly vertices: readonly BoundaryVertex2D[];
}

export interface SiteBoundaryPolygon {
  readonly siteId: string;
  readonly label: string;
  readonly crsEpsg: number;
  readonly vertices: readonly BoundaryVertex2D[];
  readonly closedRing: readonly BoundaryVertex2D[];
  readonly vertexCount: number;
  readonly areaM2: number;
  readonly areaHa: number;
  readonly perimeterM: number;
  readonly centroid: SpatialPoint3D;
  readonly boundingBox: {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
    readonly widthM: number;
    readonly depthM: number;
  };
  readonly orientation: 'ccw' | 'cw';
}

export type SiteBoundaryPolygonErrorCode =
  | 'INSUFFICIENT_VERTICES'
  | 'NON_FINITE_VERTEX'
  | 'COLLINEAR_OR_DEGENERATE_POLYGON'
  | 'SELF_INTERSECTING_POLYGON';

export type SiteBoundaryPolygonResult =
  | { readonly ok: true; readonly polygon: SiteBoundaryPolygon }
  | {
      readonly ok: false;
      readonly errorCode: SiteBoundaryPolygonErrorCode;
      readonly message: string;
    };

function orientation2D(a: BoundaryVertex2D, b: BoundaryVertex2D, c: BoundaryVertex2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointOnSegment2D(p: BoundaryVertex2D, a: BoundaryVertex2D, b: BoundaryVertex2D): boolean {
  const eps = 1e-9;
  return (
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

function segmentsProperlyIntersect2D(
  a1: BoundaryVertex2D,
  a2: BoundaryVertex2D,
  b1: BoundaryVertex2D,
  b2: BoundaryVertex2D,
): boolean {
  const eps = 1e-9;
  const o1 = orientation2D(a1, a2, b1);
  const o2 = orientation2D(a1, a2, b2);
  const o3 = orientation2D(b1, b2, a1);
  const o4 = orientation2D(b1, b2, a2);

  if (((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
      ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))) {
    return true;
  }
  if (Math.abs(o1) <= eps && pointOnSegment2D(b1, a1, a2)) return true;
  if (Math.abs(o2) <= eps && pointOnSegment2D(b2, a1, a2)) return true;
  if (Math.abs(o3) <= eps && pointOnSegment2D(a1, b1, b2)) return true;
  if (Math.abs(o4) <= eps && pointOnSegment2D(a2, b1, b2)) return true;
  return false;
}

export function createSiteBoundaryPolygon(
  input: SiteBoundaryPolygonInput,
): SiteBoundaryPolygonResult {
  const raw = input.vertices;
  if (!Array.isArray(raw) || raw.length < 3) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INSUFFICIENT_VERTICES' as const,
      message: 'Polígono de perímetro exige ao menos 3 vértices finitos não colineares.',
    });
  }

  for (const v of raw) {
    if (
      !Number.isFinite(v.x) ||
      !Number.isFinite(v.y) ||
      (v.z !== undefined && !Number.isFinite(v.z))
    ) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'NON_FINITE_VERTEX' as const,
        message: 'Todos os vértices do perímetro devem possuir coordenadas finitas.',
      });
    }
  }

  const normalized: BoundaryVertex2D[] = [];
  for (const v of raw) {
    const prev = normalized[normalized.length - 1];
    if (prev && Math.abs(prev.x - v.x) <= 1e-9 && Math.abs(prev.y - v.y) <= 1e-9) {
      continue;
    }
    normalized.push(
      Object.freeze({
        x: roundToDecimals(v.x, 6),
        y: roundToDecimals(v.y, 6),
        ...(v.z !== undefined ? { z: roundToDecimals(v.z, 6) } : {}),
      }),
    );
  }

  if (normalized.length >= 2) {
    const first = normalized[0];
    const last = normalized[normalized.length - 1];
    if (
      first &&
      last &&
      Math.abs(first.x - last.x) <= 1e-9 &&
      Math.abs(first.y - last.y) <= 1e-9
    ) {
      normalized.pop();
    }
  }

  if (normalized.length < 3) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INSUFFICIENT_VERTICES' as const,
      message: 'Polígono de perímetro possui menos de 3 vértices distintos.',
    });
  }

  const n = normalized.length;
  let signedAreaTwice = 0;
  let centroidAccX = 0;
  let centroidAccY = 0;
  let zSum = 0;
  let perimeter = 0;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < n; i += 1) {
    const cur = normalized[i]!;
    const next = normalized[(i + 1) % n]!;
    const cross = cur.x * next.y - next.x * cur.y;
    signedAreaTwice += cross;
    centroidAccX += (cur.x + next.x) * cross;
    centroidAccY += (cur.y + next.y) * cross;
    zSum += cur.z ?? 0;
    perimeter += Math.hypot(next.x - cur.x, next.y - cur.y);
    if (cur.x < minX) minX = cur.x;
    if (cur.x > maxX) maxX = cur.x;
    if (cur.y < minY) minY = cur.y;
    if (cur.y > maxY) maxY = cur.y;
  }

  const signedArea = signedAreaTwice * 0.5;
  const areaM2 = Math.abs(signedArea);

  // Check global collinearity before self-intersection so degenerate collinear lines return COLLINEAR_OR_DEGENERATE_POLYGON
  const v0 = normalized[0]!;
  const v1 = normalized[1]!;
  let hasNonCollinearVertex = false;
  for (let i = 2; i < n; i += 1) {
    if (Math.abs(orientation2D(v0, v1, normalized[i]!)) > 1e-6) {
      hasNonCollinearVertex = true;
      break;
    }
  }
  if (!hasNonCollinearVertex) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'COLLINEAR_OR_DEGENERATE_POLYGON' as const,
      message: 'Vértices colineares ou polígono degenerado (área efetiva igual a zero).',
    });
  }

  // Check self-intersection BEFORE zero signed-area check so symmetric bowties are accurately flagged as self-intersecting
  for (let i = 0; i < n; i += 1) {
    const a1 = normalized[i]!;
    const a2 = normalized[(i + 1) % n]!;
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) {
        continue;
      }
      const b1 = normalized[j]!;
      const b2 = normalized[(j + 1) % n]!;
      if (segmentsProperlyIntersect2D(a1, a2, b1, b2)) {
        return Object.freeze({
          ok: false as const,
          errorCode: 'SELF_INTERSECTING_POLYGON' as const,
          message: 'Perímetro inválido: arestas do polígono cruzam entre si (auto-interseção).',
        });
      }
    }
  }

  if (areaM2 <= 1e-6) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'COLLINEAR_OR_DEGENERATE_POLYGON' as const,
      message: 'Vértices colineares ou polígono degenerado (área efetiva igual a zero).',
    });
  }

  const centroidX = centroidAccX / (3 * signedAreaTwice);
  const centroidY = centroidAccY / (3 * signedAreaTwice);
  const centroidZ = zSum / n;

  const frozenVertices = Object.freeze(normalized);
  const closedRing = Object.freeze([...normalized, normalized[0]!]);

  const polygon: SiteBoundaryPolygon = Object.freeze({
    siteId: input.siteId?.trim() || 'site-boundary-01',
    label: input.label?.trim() || 'Perímetro do Empreendimento',
    crsEpsg: input.crsEpsg ?? 31983,
    vertices: frozenVertices,
    closedRing,
    vertexCount: n,
    areaM2: roundToDecimals(areaM2, 4),
    areaHa: roundToDecimals(areaM2 / 10_000, 6),
    perimeterM: roundToDecimals(perimeter, 4),
    centroid: Object.freeze({
      x: roundToDecimals(centroidX, 4),
      y: roundToDecimals(centroidY, 4),
      z: roundToDecimals(centroidZ, 4),
    }),
    boundingBox: Object.freeze({
      minX: roundToDecimals(minX, 4),
      maxX: roundToDecimals(maxX, 4),
      minY: roundToDecimals(minY, 4),
      maxY: roundToDecimals(maxY, 4),
      widthM: roundToDecimals(maxX - minX, 4),
      depthM: roundToDecimals(maxY - minY, 4),
    }),
    orientation: signedArea > 0 ? 'ccw' : 'cw',
  });

  return Object.freeze({
    ok: true as const,
    polygon,
  });
}

// ---------------------------------------------------------------------------
// 2. Multi-Site Portfolio Manager (Fail-Closed FX + Non-Compensatory EIS)
// ---------------------------------------------------------------------------

export interface PortfolioSiteSummary {
  readonly siteId: string;
  readonly name: string;
  readonly countryCode: string;
  readonly currencyCode: string;
  readonly eisScore: number;
  readonly ecbtAssetCents: number;
  readonly ecbtLiabilityCents: number;
  readonly exceedancesCount: number;
  readonly openObligationsCount: number;
  readonly hasHumanRtSignOff: boolean;
  readonly rtCredentialCode?: string;
  readonly weightFactor?: number;
}

export interface AggregateMultiSitePortfolioInput {
  readonly sites: readonly PortfolioSiteSummary[];
  readonly reportingCurrencyCode: string;
  readonly fxRatesToReporting: Readonly<Record<string, number>>;
  readonly eisAlertThreshold?: number;
}

export type PortfolioRemediationUrgency = 'critical' | 'high' | 'moderate' | 'routine';

export interface PortfolioConvertedSiteEntry {
  readonly rank: number;
  readonly siteId: string;
  readonly name: string;
  readonly countryCode: string;
  readonly originalCurrencyCode: string;
  readonly appliedFxRate: number;
  readonly assetReportingCents: number;
  readonly liabilityReportingCents: number;
  readonly netEcbtReportingCents: number;
  readonly eisScore: number;
  readonly exceedancesCount: number;
  readonly openObligationsCount: number;
  readonly hasHumanRtSignOff: boolean;
  readonly priorityScore: number;
  readonly urgencyTier: PortfolioRemediationUrgency;
}

export interface MultiSitePortfolioReport {
  readonly reportingCurrencyCode: string;
  readonly siteCount: number;
  readonly totalAssetCents: number;
  readonly totalLiabilityCents: number;
  readonly portfolioNetEcbtCents: number;
  readonly formattedPortfolioNetEcbt: string;
  readonly weightedMeanEis: number;
  readonly worstSiteId: string;
  readonly worstSiteName: string;
  readonly worstSiteEis: number;
  readonly nonCompensatoryEisAlert: boolean;
  readonly nonCompensatoryVetoTriggered: boolean;
  readonly nonCompensatoryAlertMessagePtBr: string;
  readonly totalExceedancesCount: number;
  readonly totalOpenObligationsCount: number;
  readonly sitesMissingRtSignOffCount: number;
  readonly sitesMissingRtSignOffIds: readonly string[];
  readonly priorityRemediationRanking: readonly PortfolioConvertedSiteEntry[];
  readonly mandatoryHumanGovernanceRequired: true;
}

export type AggregateMultiSitePortfolioErrorCode =
  | 'EMPTY_PORTFOLIO'
  | 'INVALID_REPORTING_CURRENCY'
  | 'INVALID_SITE_DATA'
  | 'MISSING_FX_RATE';

export type AggregateMultiSitePortfolioResult =
  | { readonly ok: true; readonly portfolio: MultiSitePortfolioReport }
  | {
      readonly ok: false;
      readonly errorCode: AggregateMultiSitePortfolioErrorCode;
      readonly missingCurrencies: readonly string[];
      readonly message: string;
    };

export function aggregateMultiSitePortfolio(
  input: AggregateMultiSitePortfolioInput,
): AggregateMultiSitePortfolioResult {
  const reportingCurrency =
    typeof input.reportingCurrencyCode === 'string'
      ? input.reportingCurrencyCode.trim().toUpperCase()
      : '';
  if (!isValidIso4217CurrencyCode(reportingCurrency)) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_REPORTING_CURRENCY' as const,
      missingCurrencies: Object.freeze([]),
      message: 'Código de moeda de consolidação ISO 4217 inválido (ex.: USD, BRL, EUR).',
    });
  }

  if (!Array.isArray(input.sites) || input.sites.length === 0) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'EMPTY_PORTFOLIO' as const,
      missingCurrencies: Object.freeze([]),
      message: 'O portfólio precisa conter ao menos 1 sítio para agregação.',
    });
  }

  const missingCurrenciesSet = new Set<string>();
  const resolvedRates = new Map<string, number>();

  for (const site of input.sites) {
    const siteCurrency =
      typeof site.currencyCode === 'string' ? site.currencyCode.trim().toUpperCase() : '';
    if (
      !site.siteId.trim() ||
      !site.name.trim() ||
      !isValidIso3166CountryCode(site.countryCode) ||
      !isValidIso4217CurrencyCode(siteCurrency) ||
      !Number.isFinite(site.eisScore) ||
      site.eisScore < 0 ||
      site.eisScore > 5 ||
      !Number.isSafeInteger(site.ecbtAssetCents) ||
      !Number.isSafeInteger(site.ecbtLiabilityCents) ||
      site.ecbtAssetCents < 0 ||
      site.ecbtLiabilityCents < 0 ||
      !Number.isInteger(site.exceedancesCount) ||
      site.exceedancesCount < 0 ||
      !Number.isInteger(site.openObligationsCount) ||
      site.openObligationsCount < 0
    ) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'INVALID_SITE_DATA' as const,
        missingCurrencies: Object.freeze([]),
        message: `Dados inválidos no sítio "${site.siteId || 'sem-id'}": verifique moeda ISO 4217, país ISO 3166, EIS (0–5) e centavos inteiros não-negativos.`,
      });
    }

    if (siteCurrency === reportingCurrency) {
      const explicitRate = input.fxRatesToReporting[siteCurrency];
      if (explicitRate !== undefined && (!Number.isFinite(explicitRate) || explicitRate <= 0)) {
        missingCurrenciesSet.add(siteCurrency);
      } else {
        resolvedRates.set(siteCurrency, explicitRate ?? 1);
      }
      continue;
    }

    const rate = input.fxRatesToReporting[siteCurrency];
    if (rate === undefined || !Number.isFinite(rate) || rate <= 0) {
      missingCurrenciesSet.add(siteCurrency);
    } else {
      resolvedRates.set(siteCurrency, rate);
    }
  }

  if (missingCurrenciesSet.size > 0) {
    const missing = [...missingCurrenciesSet].sort((a, b) => a.localeCompare(b));
    return Object.freeze({
      ok: false as const,
      errorCode: 'MISSING_FX_RATE' as const,
      missingCurrencies: Object.freeze(missing),
      message: `Taxa de câmbio explícita (> 0) ausente para ${missing.join(', ')} -> ${reportingCurrency}. O motor bloqueia soma silenciosa de moedas distintas.`,
    });
  }

  const threshold = input.eisAlertThreshold ?? 2.5;
  let totalAssetCents = 0;
  let totalLiabilityCents = 0;
  let totalExceedancesCount = 0;
  let totalOpenObligationsCount = 0;
  let eisWeightedSum = 0;
  let totalWeight = 0;

  let worstSite = input.sites[0]!;
  const missingRtIds: string[] = [];

  interface IntermediateSite {
    readonly siteId: string;
    readonly name: string;
    readonly countryCode: string;
    readonly originalCurrencyCode: string;
    readonly appliedFxRate: number;
    readonly assetReportingCents: number;
    readonly liabilityReportingCents: number;
    readonly netEcbtReportingCents: number;
    readonly eisScore: number;
    readonly exceedancesCount: number;
    readonly openObligationsCount: number;
    readonly hasHumanRtSignOff: boolean;
  }

  const converted: IntermediateSite[] = [];
  let maxLiabilityCents = 0;

  for (const site of input.sites) {
    const siteCurrency = site.currencyCode.trim().toUpperCase();
    const rate = resolvedRates.get(siteCurrency) ?? 1;
    const assetReportingCents = Math.round(site.ecbtAssetCents * rate);
    const liabilityReportingCents = Math.round(site.ecbtLiabilityCents * rate);
    const netEcbtReportingCents = assetReportingCents - liabilityReportingCents;

    totalAssetCents += assetReportingCents;
    totalLiabilityCents += liabilityReportingCents;
    totalExceedancesCount += site.exceedancesCount;
    totalOpenObligationsCount += site.openObligationsCount;

    if (liabilityReportingCents > maxLiabilityCents) {
      maxLiabilityCents = liabilityReportingCents;
    }

    const weight =
      site.weightFactor !== undefined && Number.isFinite(site.weightFactor) && site.weightFactor > 0
        ? site.weightFactor
        : Math.max(1, assetReportingCents + liabilityReportingCents);
    eisWeightedSum += site.eisScore * weight;
    totalWeight += weight;

    if (
      site.eisScore < worstSite.eisScore ||
      (site.eisScore === worstSite.eisScore && site.siteId.localeCompare(worstSite.siteId) < 0)
    ) {
      worstSite = site;
    }

    const effectiveRtSigned =
      site.hasHumanRtSignOff &&
      (site.rtCredentialCode === undefined || isValidHumanRtCredential(site.rtCredentialCode));
    if (!effectiveRtSigned) {
      missingRtIds.push(site.siteId);
    }

    converted.push({
      siteId: site.siteId,
      name: site.name,
      countryCode: site.countryCode.trim().toUpperCase(),
      originalCurrencyCode: siteCurrency,
      appliedFxRate: rate,
      assetReportingCents,
      liabilityReportingCents,
      netEcbtReportingCents,
      eisScore: roundToDecimals(site.eisScore, 4),
      exceedancesCount: site.exceedancesCount,
      openObligationsCount: site.openObligationsCount,
      hasHumanRtSignOff: effectiveRtSigned,
    });
  }

  const scored = converted.map((item) => {
    const liabilityWeightPts =
      maxLiabilityCents > 0
        ? Math.round((item.liabilityReportingCents / maxLiabilityCents) * 40)
        : 0;
    const eisDeficitPts = Math.round((5 - item.eisScore) * 20);
    const exceedancePts = item.exceedancesCount * 25;
    const obligationPts = item.openObligationsCount * 10;
    const missingRtPts = item.hasHumanRtSignOff ? 0 : 30;
    const priorityScore =
      liabilityWeightPts + eisDeficitPts + exceedancePts + obligationPts + missingRtPts;

    const urgencyTier: PortfolioRemediationUrgency =
      item.eisScore <= 2 || item.exceedancesCount >= 3 || priorityScore >= 120
        ? 'critical'
        : priorityScore >= 75 || item.exceedancesCount >= 1 || !item.hasHumanRtSignOff
          ? 'high'
          : priorityScore >= 35
            ? 'moderate'
            : 'routine';

    return {
      ...item,
      priorityScore,
      urgencyTier,
    };
  });

  scored.sort(
    (a, b) =>
      b.priorityScore - a.priorityScore ||
      b.exceedancesCount - a.exceedancesCount ||
      b.liabilityReportingCents - a.liabilityReportingCents ||
      a.siteId.localeCompare(b.siteId),
  );

  const ranked: readonly PortfolioConvertedSiteEntry[] = Object.freeze(
    scored.map((item, idx) =>
      Object.freeze({
        rank: idx + 1,
        ...item,
      }),
    ),
  );

  const portfolioNetEcbtCents = totalAssetCents - totalLiabilityCents;
  const weightedMeanEis = totalWeight > 0 ? roundToDecimals(eisWeightedSum / totalWeight, 4) : 0;
  const worstSiteEis = roundToDecimals(worstSite.eisScore, 4);
  const nonCompensatoryEisAlert = worstSiteEis <= threshold;
  const nonCompensatoryVetoTriggered = worstSiteEis <= 2;

  const nonCompensatoryAlertMessagePtBr = nonCompensatoryVetoTriggered
    ? `VETO NÃO-COMPENSATÓRIO: o sítio "${worstSite.name}" apresenta EIS ${worstSiteEis.toFixed(2)} (<= 2,00). Média ponderada do portfólio (${weightedMeanEis.toFixed(2)}) não compensa integridade crítica.`
    : nonCompensatoryEisAlert
      ? `ALERTA NÃO-COMPENSATÓRIO: o sítio "${worstSite.name}" apresenta EIS ${worstSiteEis.toFixed(2)} (<= ${threshold.toFixed(2)}), exigindo plano de ação priorizado.`
      : `Todos os ${String(input.sites.length)} sítios operam acima do piso não-compensatório de integridade EIS (${threshold.toFixed(2)}).`;

  return Object.freeze({
    ok: true as const,
    portfolio: Object.freeze({
      reportingCurrencyCode: reportingCurrency,
      siteCount: input.sites.length,
      totalAssetCents,
      totalLiabilityCents,
      portfolioNetEcbtCents,
      formattedPortfolioNetEcbt: formatCurrencyMinorUnits(portfolioNetEcbtCents, reportingCurrency),
      weightedMeanEis,
      worstSiteId: worstSite.siteId,
      worstSiteName: worstSite.name,
      worstSiteEis,
      nonCompensatoryEisAlert,
      nonCompensatoryVetoTriggered,
      nonCompensatoryAlertMessagePtBr,
      totalExceedancesCount,
      totalOpenObligationsCount,
      sitesMissingRtSignOffCount: missingRtIds.length,
      sitesMissingRtSignOffIds: Object.freeze(missingRtIds),
      priorityRemediationRanking: ranked,
      mandatoryHumanGovernanceRequired: true as const,
    }),
  });
}

// ---------------------------------------------------------------------------
// 3. BIM Collaboration Format (BCF 2.1 / 3.0) Spatial Issue Tracker
// ---------------------------------------------------------------------------

export type BcfSchemaVersion = '2.1' | '3.0';
export type BcfPriority = 'low' | 'medium' | 'high' | 'critical';
export type BcfIssueStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface BcfViewpoint3D {
  readonly cameraX: number;
  readonly cameraY: number;
  readonly cameraZ: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

export interface BcfCommentEntry {
  readonly commentGuid: string;
  readonly author: string;
  readonly createdAtIso: string;
  readonly text: string;
  readonly kind: 'comment' | 'status_transition';
  readonly fromStatus?: BcfIssueStatus;
  readonly toStatus?: BcfIssueStatus;
}

export interface BcfIssueTopic {
  readonly guid: string;
  readonly title: string;
  readonly description: string;
  readonly priority: BcfPriority;
  readonly status: BcfIssueStatus;
  readonly topicType: string;
  readonly linkedElementId: string | null;
  readonly viewpoint: BcfViewpoint3D;
  readonly assignedTo: string;
  readonly comments: readonly BcfCommentEntry[];
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export interface CreateBcfIssueInput {
  readonly guid?: string;
  readonly title: string;
  readonly description: string;
  readonly priority: BcfPriority;
  readonly topicType: string;
  readonly linkedElementId: string | null;
  readonly viewpoint: BcfViewpoint3D;
  readonly assignedTo: string;
  readonly createdAtIso: string;
  readonly initialComment?: {
    readonly author: string;
    readonly text: string;
  };
}

export const BCF_ALLOWED_STATUS_TRANSITIONS: Readonly<
  Record<BcfIssueStatus, readonly BcfIssueStatus[]>
> = Object.freeze({
  open: Object.freeze(['in_progress', 'resolved'] as const),
  in_progress: Object.freeze(['resolved', 'open'] as const),
  resolved: Object.freeze(['closed', 'in_progress'] as const),
  closed: Object.freeze(['in_progress'] as const),
});

export function createBcfIssue(input: CreateBcfIssueInput): BcfIssueTopic {
  const title = input.title.trim();
  const description = input.description.trim();
  const topicType = input.topicType.trim();
  const assignedTo = input.assignedTo.trim();
  if (!title) {
    throw new RangeError('Título da issue BCF 3D é obrigatório.');
  }
  if (!topicType) {
    throw new RangeError('Tipo de tópico BCF (topicType) é obrigatório.');
  }
  if (!assignedTo) {
    throw new RangeError('Responsável designado (assignedTo) é obrigatório.');
  }
  if (!Number.isFinite(Date.parse(input.createdAtIso))) {
    throw new RangeError('Data/hora ISO 8601 de criação da issue BCF inválida.');
  }
  const vp = input.viewpoint;
  if (
    !Number.isFinite(vp.cameraX) ||
    !Number.isFinite(vp.cameraY) ||
    !Number.isFinite(vp.cameraZ) ||
    !Number.isFinite(vp.targetX) ||
    !Number.isFinite(vp.targetY) ||
    !Number.isFinite(vp.targetZ)
  ) {
    throw new RangeError('Coordenadas do viewpoint 3D BCF devem ser números finitos.');
  }

  const guid =
    input.guid && input.guid.trim().length > 0
      ? input.guid.trim()
      : deterministicUuidLike(
          `bcf-topic|${title}|${topicType}|${input.linkedElementId ?? 'scene'}|${assignedTo}|${input.createdAtIso}`,
        );

  const initialComments: BcfCommentEntry[] = [];
  if (input.initialComment && input.initialComment.text.trim().length > 0) {
    const author = input.initialComment.author.trim() || assignedTo;
    const text = input.initialComment.text.trim();
    initialComments.push(
      Object.freeze({
        commentGuid: deterministicUuidLike(`bcf-comment|${guid}|0|${author}|${input.createdAtIso}|${text}`),
        author,
        createdAtIso: input.createdAtIso,
        text,
        kind: 'comment' as const,
      }),
    );
  }

  return Object.freeze({
    guid,
    title,
    description,
    priority: input.priority,
    status: 'open' as const,
    topicType,
    linkedElementId: input.linkedElementId !== null && input.linkedElementId.trim().length > 0
      ? input.linkedElementId.trim()
      : null,
    viewpoint: Object.freeze({
      cameraX: roundToDecimals(vp.cameraX, 4),
      cameraY: roundToDecimals(vp.cameraY, 4),
      cameraZ: roundToDecimals(vp.cameraZ, 4),
      targetX: roundToDecimals(vp.targetX, 4),
      targetY: roundToDecimals(vp.targetY, 4),
      targetZ: roundToDecimals(vp.targetZ, 4),
    }),
    assignedTo,
    comments: Object.freeze(initialComments),
    createdAtIso: input.createdAtIso,
    updatedAtIso: input.createdAtIso,
  });
}

export interface TransitionBcfIssueInput {
  readonly nextStatus: BcfIssueStatus;
  readonly actor: string;
  readonly comment: string;
  readonly transitionedAtIso: string;
}

export type TransitionBcfIssueErrorCode =
  | 'INVALID_STATUS_TRANSITION'
  | 'MISSING_ACTOR'
  | 'MISSING_AUDIT_COMMENT'
  | 'INVALID_TIMESTAMP';

export type TransitionBcfIssueResult =
  | {
      readonly ok: true;
      readonly issue: BcfIssueTopic;
      readonly auditEntry: BcfCommentEntry;
    }
  | {
      readonly ok: false;
      readonly errorCode: TransitionBcfIssueErrorCode;
      readonly message: string;
    };

export function transitionBcfIssueStatus(
  issue: BcfIssueTopic,
  input: TransitionBcfIssueInput,
): TransitionBcfIssueResult {
  const actor = input.actor.trim();
  const comment = input.comment.trim();
  if (!actor) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'MISSING_ACTOR' as const,
      message: 'Informe o responsável humano que executa a mudança de status BCF.',
    });
  }
  if (!comment) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'MISSING_AUDIT_COMMENT' as const,
      message: 'Comentário de trilha de auditoria é obrigatório em toda transição de status BCF.',
    });
  }
  if (!Number.isFinite(Date.parse(input.transitionedAtIso))) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_TIMESTAMP' as const,
      message: 'Timestamp ISO 8601 da transição BCF inválido.',
    });
  }

  const allowed = BCF_ALLOWED_STATUS_TRANSITIONS[issue.status];
  if (!allowed.includes(input.nextStatus)) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_STATUS_TRANSITION' as const,
      message: `Transição BCF inválida: "${issue.status}" -> "${input.nextStatus}". Permitidas: ${allowed.join(', ')}.`,
    });
  }

  const auditEntry: BcfCommentEntry = Object.freeze({
    commentGuid: deterministicUuidLike(
      `bcf-tr|${issue.guid}|${String(issue.comments.length)}|${issue.status}|${input.nextStatus}|${actor}|${input.transitionedAtIso}|${comment}`,
    ),
    author: actor,
    createdAtIso: input.transitionedAtIso,
    text: comment,
    kind: 'status_transition' as const,
    fromStatus: issue.status,
    toStatus: input.nextStatus,
  });

  const nextIssue: BcfIssueTopic = Object.freeze({
    ...issue,
    status: input.nextStatus,
    updatedAtIso: input.transitionedAtIso,
    comments: Object.freeze([...issue.comments, auditEntry]),
  });

  return Object.freeze({
    ok: true as const,
    issue: nextIssue,
    auditEntry,
  });
}

export interface ExportBcfTopicsOptions {
  readonly bcfVersion?: BcfSchemaVersion;
  readonly projectName?: string;
  readonly exportedAtIso?: string;
}

export function exportBcfTopicsJson(
  topics: readonly BcfIssueTopic[],
  options: ExportBcfTopicsOptions = {},
): string {
  const bcfVersion: BcfSchemaVersion = options.bcfVersion ?? '3.0';
  const sortedTopics = [...topics].sort((a, b) => a.guid.localeCompare(b.guid));

  const payload = {
    schema: bcfVersion === '2.1' ? 'bcf-2.1-topics-json' : 'bcf-3.0-topics-json',
    bcfVersion,
    projectName: options.projectName?.trim() || 'ecbyts-zero-twin',
    exportedAtIso: options.exportedAtIso ?? '2026-11-25T00:00:00.000Z',
    topicCount: sortedTopics.length,
    topics: sortedTopics.map((topic) => {
      const dx = topic.viewpoint.targetX - topic.viewpoint.cameraX;
      const dy = topic.viewpoint.targetY - topic.viewpoint.cameraY;
      const dz = topic.viewpoint.targetZ - topic.viewpoint.cameraZ;
      const len = Math.hypot(dx, dy, dz) || 1;
      return {
        guid: topic.guid,
        topic_type: topic.topicType,
        topic_status: topic.status,
        priority: topic.priority,
        title: topic.title,
        description: topic.description,
        assigned_to: topic.assignedTo,
        linked_element_id: topic.linkedElementId,
        creation_date: topic.createdAtIso,
        modified_date: topic.updatedAtIso,
        viewpoint: {
          camera_view_point: {
            x: topic.viewpoint.cameraX,
            y: topic.viewpoint.cameraY,
            z: topic.viewpoint.cameraZ,
          },
          camera_target_point: {
            x: topic.viewpoint.targetX,
            y: topic.viewpoint.targetY,
            z: topic.viewpoint.targetZ,
          },
          camera_direction: {
            x: roundToDecimals(dx / len, 6),
            y: roundToDecimals(dy / len, 6),
            z: roundToDecimals(dz / len, 6),
          },
        },
        comments: topic.comments.map((c) => ({
          guid: c.commentGuid,
          author: c.author,
          date: c.createdAtIso,
          kind: c.kind,
          ...(c.fromStatus ? { from_status: c.fromStatus } : {}),
          ...(c.toStatus ? { to_status: c.toStatus } : {}),
          comment: c.text,
        })),
      };
    }),
  };

  return JSON.stringify(payload, null, 2);
}

// ---------------------------------------------------------------------------
// 4. Universal Regulatory Fine & Sanction Impact Simulator
// ---------------------------------------------------------------------------

export type JurisdictionSanctionProfileId =
  | 'BR_LEI_9605_GENERIC'
  | 'US_EPA_CIVIL_GENERIC'
  | 'EU_IED_GENERIC'
  | 'GLOBAL_CUSTOM';

export interface JurisdictionSanctionProfile {
  readonly profileId: JurisdictionSanctionProfileId;
  readonly jurisdictionCode: string;
  readonly currencyCode: string;
  readonly labelPtBr: string;
  readonly frameworkReference: string;
  readonly defaultMaxStatutoryCapCents: number | null;
  readonly maxMitigationReductionRatio: number; // e.g. 0.75 caps total mitigation discount at 75%
  readonly minStatutoryFloorCents: number;
}

export const JURISDICTION_SANCTION_PROFILES: Readonly<
  Record<JurisdictionSanctionProfileId, JurisdictionSanctionProfile>
> = Object.freeze({
  BR_LEI_9605_GENERIC: Object.freeze({
    profileId: 'BR_LEI_9605_GENERIC',
    jurisdictionCode: 'BR',
    currencyCode: 'BRL',
    labelPtBr: 'Brasil — Sanção Ambiental Genérica (Lei 9.605 / Dec. 6.514)',
    frameworkReference: 'Perfil genérico parametrizável inspirado na Lei Federal 9.605/1998 e Decreto 6.514/2008',
    defaultMaxStatutoryCapCents: 5_000_000_000, // BRL 50,000,000.00
    maxMitigationReductionRatio: 0.6,
    minStatutoryFloorCents: 5_000, // BRL 50.00
  }),
  US_EPA_CIVIL_GENERIC: Object.freeze({
    profileId: 'US_EPA_CIVIL_GENERIC',
    jurisdictionCode: 'US',
    currencyCode: 'USD',
    labelPtBr: 'EUA — Penalidade Civil Ambiental Genérica (EPA Civil)',
    frameworkReference: 'Generic parameterized civil monetary penalty simulation profile (US EPA style)',
    defaultMaxStatutoryCapCents: 10_000_000_000, // USD 100,000,000.00
    maxMitigationReductionRatio: 0.75,
    minStatutoryFloorCents: 0,
  }),
  EU_IED_GENERIC: Object.freeze({
    profileId: 'EU_IED_GENERIC',
    jurisdictionCode: 'EU',
    currencyCode: 'EUR',
    labelPtBr: 'União Europeia — Diretiva de Emissões Industriais (IED Genérico)',
    frameworkReference: 'Generic parameterized EU Industrial Emissions Directive administrative penalty profile',
    defaultMaxStatutoryCapCents: 5_000_000_000, // EUR 50,000,000.00
    maxMitigationReductionRatio: 0.65,
    minStatutoryFloorCents: 0,
  }),
  GLOBAL_CUSTOM: Object.freeze({
    profileId: 'GLOBAL_CUSTOM',
    jurisdictionCode: 'GLOBAL',
    currencyCode: 'USD',
    labelPtBr: 'Global / Personalizado (Qualquer Jurisdição e Moeda)',
    frameworkReference: 'Universal user-defined jurisdiction sanction model',
    defaultMaxStatutoryCapCents: null,
    maxMitigationReductionRatio: 0.85,
    minStatutoryFloorCents: 0,
  }),
});

export interface SanctionFactorItem {
  readonly code: string;
  readonly label: string;
  readonly mode: 'multiplicative' | 'additive_cents';
  readonly ratio?: number; // e.g. 0.50 = +50% (aggravating) or -50% (mitigating)
  readonly amountCents?: number; // integer cents >= 0
}

export interface SimulateRegulatorySanctionInput {
  readonly profile: JurisdictionSanctionProfile | JurisdictionSanctionProfileId;
  readonly currencyCodeOverride?: string;
  readonly baseAmountCents: number;
  readonly dailyAccrualCents: number;
  readonly daysNonCompliant: number;
  readonly affectedVolumeOrMassFactor?: number;
  readonly aggravatingFactors?: readonly SanctionFactorItem[];
  readonly mitigatingFactors?: readonly SanctionFactorItem[];
  readonly maxStatutoryCapCents?: number | null;
}

export interface SanctionFactorAppliedTrace {
  readonly direction: 'aggravating' | 'mitigating';
  readonly code: string;
  readonly label: string;
  readonly mode: 'multiplicative' | 'additive_cents';
  readonly deltaCents: number;
}

export interface RegulatorySanctionSimulationReport {
  readonly profileId: JurisdictionSanctionProfileId;
  readonly jurisdictionCode: string;
  readonly currencyCode: string;
  readonly baseCents: number;
  readonly affectedVolumeOrMassFactor: number;
  readonly scaledBaseCents: number;
  readonly accrualCents: number;
  readonly subtotalBeforeFactorsCents: number;
  readonly aggravatingDeltaCents: number;
  readonly mitigatingDeltaCents: number;
  readonly adjustedCents: number;
  readonly effectiveStatutoryCapCents: number | null;
  readonly capApplied: boolean;
  readonly capReductionCents: number;
  readonly cappedCents: number;
  readonly formattedCappedTotal: string;
  readonly factorTraces: readonly SanctionFactorAppliedTrace[];
  readonly mandatoryHumanLegalReview: true;
  readonly humanLegalReviewNoticePtBr: string;
}

export type SimulateSanctionResult =
  | { readonly ok: true; readonly simulation: RegulatorySanctionSimulationReport }
  | {
      readonly ok: false;
      readonly errorCode: 'INVALID_SANCTION_INPUT' | 'INVALID_CURRENCY' | 'INVALID_FACTOR';
      readonly message: string;
    };

export function simulateRegulatorySanctionImpact(
  input: SimulateRegulatorySanctionInput,
): SimulateSanctionResult {
  const profile: JurisdictionSanctionProfile =
    typeof input.profile === 'string'
      ? JURISDICTION_SANCTION_PROFILES[input.profile]
      : input.profile;

  const currencyCode = (input.currencyCodeOverride ?? profile.currencyCode).trim().toUpperCase();
  if (!isValidIso4217CurrencyCode(currencyCode)) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_CURRENCY' as const,
      message: 'Código ISO 4217 da moeda da simulação de sanção é inválido.',
    });
  }

  const volumeFactor = input.affectedVolumeOrMassFactor ?? 1;
  if (
    !Number.isSafeInteger(input.baseAmountCents) ||
    input.baseAmountCents < 0 ||
    !Number.isSafeInteger(input.dailyAccrualCents) ||
    input.dailyAccrualCents < 0 ||
    !Number.isInteger(input.daysNonCompliant) ||
    input.daysNonCompliant < 0 ||
    !Number.isFinite(volumeFactor) ||
    volumeFactor <= 0
  ) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_SANCTION_INPUT' as const,
      message:
        'Valores-base, multa diária (centavos inteiros >= 0), dias (>= 0) e fator de volume/massa (> 0) devem ser válidos.',
    });
  }

  const capInput =
    input.maxStatutoryCapCents !== undefined
      ? input.maxStatutoryCapCents
      : profile.defaultMaxStatutoryCapCents;
  if (capInput !== null && (!Number.isSafeInteger(capInput) || capInput < 0)) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_SANCTION_INPUT' as const,
      message: 'Teto legal (maxStatutoryCapCents) deve ser nulo ou inteiro não-negativo em centavos.',
    });
  }

  const aggravating = input.aggravatingFactors ?? [];
  const mitigating = input.mitigatingFactors ?? [];

  for (const factor of [...aggravating, ...mitigating]) {
    if (factor.mode === 'multiplicative') {
      if (factor.ratio === undefined || !Number.isFinite(factor.ratio) || factor.ratio < 0) {
        return Object.freeze({
          ok: false as const,
          errorCode: 'INVALID_FACTOR' as const,
          message: `Fator multiplicativo "${factor.code}" exige ratio finito >= 0.`,
        });
      }
    } else if (
      factor.amountCents === undefined ||
      !Number.isSafeInteger(factor.amountCents) ||
      factor.amountCents < 0
    ) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'INVALID_FACTOR' as const,
        message: `Fator aditivo "${factor.code}" exige amountCents inteiro >= 0.`,
      });
    }
  }

  const baseCents = input.baseAmountCents;
  const scaledBaseCents = Math.round(baseCents * volumeFactor);
  const accrualCents = input.dailyAccrualCents * input.daysNonCompliant;
  const subtotalBeforeFactorsCents = scaledBaseCents + accrualCents;

  const factorTraces: SanctionFactorAppliedTrace[] = [];
  let runningCents = subtotalBeforeFactorsCents;

  // Apply aggravating factors
  let aggravatingDeltaCents = 0;
  for (const factor of aggravating) {
    if (factor.mode === 'multiplicative') {
      const delta = Math.round(runningCents * (factor.ratio ?? 0));
      runningCents += delta;
      aggravatingDeltaCents += delta;
      factorTraces.push(
        Object.freeze({
          direction: 'aggravating' as const,
          code: factor.code,
          label: factor.label,
          mode: factor.mode,
          deltaCents: delta,
        }),
      );
    } else {
      const delta = factor.amountCents ?? 0;
      runningCents += delta;
      aggravatingDeltaCents += delta;
      factorTraces.push(
        Object.freeze({
          direction: 'aggravating' as const,
          code: factor.code,
          label: factor.label,
          mode: factor.mode,
          deltaCents: delta,
        }),
      );
    }
  }

  // Apply mitigating factors (bounded by profile.maxMitigationReductionRatio)
  const preMitigationCents = runningCents;
  const maxAllowedReductionCents = Math.round(
    preMitigationCents * Math.min(1, Math.max(0, profile.maxMitigationReductionRatio)),
  );
  let remainingReductionBudget = maxAllowedReductionCents;
  let mitigatingDeltaCents = 0;

  for (const factor of mitigating) {
    const rawReduction =
      factor.mode === 'multiplicative'
        ? Math.round(runningCents * Math.min(1, factor.ratio ?? 0))
        : (factor.amountCents ?? 0);
    const appliedReduction = Math.min(rawReduction, remainingReductionBudget, runningCents);
    runningCents -= appliedReduction;
    remainingReductionBudget -= appliedReduction;
    mitigatingDeltaCents += appliedReduction;
    factorTraces.push(
      Object.freeze({
        direction: 'mitigating' as const,
        code: factor.code,
        label: factor.label,
        mode: factor.mode,
        deltaCents: -appliedReduction,
      }),
    );
  }

  const floorCents = Math.max(0, profile.minStatutoryFloorCents);
  const adjustedCents =
    subtotalBeforeFactorsCents === 0 && aggravatingDeltaCents === 0
      ? 0
      : Math.max(floorCents, runningCents);

  const capApplied = capInput !== null && adjustedCents > capInput;
  const cappedCents = capApplied && capInput !== null ? capInput : adjustedCents;
  const capReductionCents = capApplied ? adjustedCents - cappedCents : 0;

  return Object.freeze({
    ok: true as const,
    simulation: Object.freeze({
      profileId: profile.profileId,
      jurisdictionCode: profile.jurisdictionCode,
      currencyCode,
      baseCents,
      affectedVolumeOrMassFactor: roundToDecimals(volumeFactor, 4),
      scaledBaseCents,
      accrualCents,
      subtotalBeforeFactorsCents,
      aggravatingDeltaCents,
      mitigatingDeltaCents,
      adjustedCents,
      effectiveStatutoryCapCents: capInput,
      capApplied,
      capReductionCents,
      cappedCents,
      formattedCappedTotal: formatCurrencyMinorUnits(cappedCents, currencyCode),
      factorTraces: Object.freeze(factorTraces),
      mandatoryHumanLegalReview: true as const,
      humanLegalReviewNoticePtBr:
        'Simulação estimativa de apoio ao planejamento. Provisões financeiras, defesas administrativas ou acordos exigem revisão obrigatória de advogado e Responsável Técnico humano habilitado (RT).',
    }),
  });
}

// ---------------------------------------------------------------------------
// 5. Remediation Pipeline & Stage-Gate Planner (Hard Human RT Sign-Off Gate)
// ---------------------------------------------------------------------------

export const REMEDIATION_STAGE_SEQUENCE = Object.freeze([
  'characterization',
  'pilot_test',
  'full_scale_remediation',
  'rebound_monitoring',
  'regulatory_closure',
] as const);

export type RemediationStageId = (typeof REMEDIATION_STAGE_SEQUENCE)[number];

export type RemediationStageStatus = 'not_started' | 'in_progress' | 'completed' | 'blocked';

export interface RemediationStageEntry {
  readonly stageId: RemediationStageId;
  readonly label: string;
  readonly status: RemediationStageStatus;
  readonly completionPct: number;
  readonly capexCents: number;
  readonly opexCents: number;
  readonly estimatedDurationDays: number;
}

export interface RemediationPipelineInput {
  readonly pipelineId: string;
  readonly siteName: string;
  readonly currencyCode: string;
  readonly initialMassKg: number;
  readonly targetMassKg: number;
  readonly achievedMassKg: number;
  readonly massTargetMode?: 'removed_mass' | 'residual_mass';
  readonly stages: readonly RemediationStageEntry[];
  readonly humanRtApproval?: HumanRtSignOff | null;
  readonly reboundDetected?: boolean;
}

export type RemediationClosureBlockerCode =
  | 'MISSING_OR_INVALID_HUMAN_RT_SIGN_OFF'
  | 'MASS_REDUCTION_TARGET_UNMET'
  | 'PRE_CLOSURE_STAGES_INCOMPLETE'
  | 'PLUME_REBOUND_DETECTED';

export interface RemediationPipelineEvaluation {
  readonly pipelineId: string;
  readonly siteName: string;
  readonly currencyCode: string;
  readonly massTargetMode: 'removed_mass' | 'residual_mass';
  readonly initialMassKg: number;
  readonly targetMassKg: number;
  readonly achievedMassKg: number;
  readonly removedMassKg: number;
  readonly residualMassKg: number;
  readonly targetReductionPct: number;
  readonly achievedReductionPct: number;
  readonly massGapKg: number;
  readonly massTargetMet: boolean;
  readonly totalCapexCents: number;
  readonly totalOpexCents: number;
  readonly totalLifecycleCostCents: number;
  readonly formattedTotalLifecycleCost: string;
  readonly costPerKgRemovedCents: number | null;
  readonly overallCompletionPct: number;
  readonly activeStageId: RemediationStageId;
  readonly stageSummaries: readonly RemediationStageEntry[];
  readonly humanRtValidation: HumanRtValidationResult;
  readonly closureBlockerCodes: readonly RemediationClosureBlockerCode[];
  readonly closureBlockerMessagesPtBr: readonly string[];
  readonly canAdvanceToClosure: boolean;
  readonly mandatoryHumanRtSignOffRequired: true;
}

export function evaluateRemediationPipeline(
  input: RemediationPipelineInput,
): RemediationPipelineEvaluation {
  const currencyCode = isValidIso4217CurrencyCode(input.currencyCode)
    ? input.currencyCode.trim().toUpperCase()
    : 'USD';
  if (!Number.isFinite(input.initialMassKg) || input.initialMassKg <= 0) {
    throw new RangeError('Massa inicial de contaminante (initialMassKg) deve ser finita e > 0.');
  }
  if (!Number.isFinite(input.targetMassKg) || input.targetMassKg < 0) {
    throw new RangeError('Meta de massa (targetMassKg) deve ser finita e >= 0.');
  }
  if (!Number.isFinite(input.achievedMassKg) || input.achievedMassKg < 0) {
    throw new RangeError('Massa alcançada (achievedMassKg) deve ser finita e >= 0.');
  }

  const massTargetMode = input.massTargetMode ?? 'removed_mass';
  let removedMassKg: number;
  let residualMassKg: number;
  let targetReductionPct: number;
  let achievedReductionPct: number;
  let massGapKg: number;
  let massTargetMet: boolean;

  if (massTargetMode === 'residual_mass') {
    residualMassKg = input.achievedMassKg;
    removedMassKg = Math.max(0, input.initialMassKg - residualMassKg);
    targetReductionPct = Math.max(
      0,
      Math.min(100, ((input.initialMassKg - input.targetMassKg) / input.initialMassKg) * 100),
    );
    achievedReductionPct = Math.max(
      0,
      Math.min(100, (removedMassKg / input.initialMassKg) * 100),
    );
    massTargetMet = residualMassKg <= input.targetMassKg + 1e-9;
    massGapKg = Math.max(0, residualMassKg - input.targetMassKg);
  } else {
    removedMassKg = Math.min(input.initialMassKg, input.achievedMassKg);
    residualMassKg = Math.max(0, input.initialMassKg - input.achievedMassKg);
    targetReductionPct = Math.max(
      0,
      Math.min(100, (input.targetMassKg / input.initialMassKg) * 100),
    );
    achievedReductionPct = Math.max(
      0,
      Math.min(100, (input.achievedMassKg / input.initialMassKg) * 100),
    );
    massTargetMet = input.achievedMassKg + 1e-9 >= input.targetMassKg;
    massGapKg = Math.max(0, input.targetMassKg - input.achievedMassKg);
  }

  const stageById = new Map<RemediationStageId, RemediationStageEntry>();
  for (const stage of input.stages) {
    if (
      !Number.isFinite(stage.completionPct) ||
      stage.completionPct < 0 ||
      stage.completionPct > 100 ||
      !Number.isSafeInteger(stage.capexCents) ||
      stage.capexCents < 0 ||
      !Number.isSafeInteger(stage.opexCents) ||
      stage.opexCents < 0
    ) {
      throw new RangeError(`Etapa de remediação "${stage.stageId}" contém percentual ou custo inválido.`);
    }
    stageById.set(stage.stageId, Object.freeze({ ...stage }));
  }

  const orderedStages: RemediationStageEntry[] = [];
  let totalCapexCents = 0;
  let totalOpexCents = 0;
  let completionSum = 0;
  let activeStageId: RemediationStageId = 'regulatory_closure';
  let foundActive = false;
  let preClosureIncomplete = false;

  for (const stageId of REMEDIATION_STAGE_SEQUENCE) {
    const existing = stageById.get(stageId);
    const entry: RemediationStageEntry =
      existing ??
      Object.freeze({
        stageId,
        label: stageId,
        status: 'not_started' as const,
        completionPct: 0,
        capexCents: 0,
        opexCents: 0,
        estimatedDurationDays: 0,
      });

    orderedStages.push(entry);
    totalCapexCents += entry.capexCents;
    totalOpexCents += entry.opexCents;
    completionSum += entry.completionPct;

    if (!foundActive && (entry.completionPct < 100 || entry.status !== 'completed')) {
      activeStageId = stageId;
      foundActive = true;
    }

    if (
      stageId !== 'regulatory_closure' &&
      (entry.completionPct < 100 || entry.status === 'blocked' || entry.status === 'not_started')
    ) {
      preClosureIncomplete = true;
    }
  }

  const humanRtValidation = validateHumanRtSignOff(input.humanRtApproval);
  const blockerCodes: RemediationClosureBlockerCode[] = [];
  const blockerMessages: string[] = [];

  if (!humanRtValidation.valid) {
    blockerCodes.push('MISSING_OR_INVALID_HUMAN_RT_SIGN_OFF');
    blockerMessages.push(
      `Portão de RT Humano bloqueado: ${humanRtValidation.reasons.join(' ')}`,
    );
  }
  if (!massTargetMet) {
    blockerCodes.push('MASS_REDUCTION_TARGET_UNMET');
    blockerMessages.push(
      `Meta de redução de massa ainda não atingida (faltam ${roundToDecimals(massGapKg, 2)} kg para cumprir a meta técnica).`,
    );
  }
  if (preClosureIncomplete) {
    blockerCodes.push('PRE_CLOSURE_STAGES_INCOMPLETE');
    blockerMessages.push(
      'Todas as etapas anteriores ao encerramento regulatório (caracterização, piloto, escala plena e monitoramento de rebote) precisam atingir 100%.',
    );
  }
  if (input.reboundDetected === true) {
    blockerCodes.push('PLUME_REBOUND_DETECTED');
    blockerMessages.push(
      'Rebote de concentração detectado no monitoramento pós-intervenção; encerramento bloqueado até estabilização comprovada.',
    );
  }

  const totalLifecycleCostCents = totalCapexCents + totalOpexCents;
  const costPerKgRemovedCents =
    removedMassKg > 0 ? Math.round(totalLifecycleCostCents / removedMassKg) : null;

  return Object.freeze({
    pipelineId: input.pipelineId.trim() || 'rem-pipeline-01',
    siteName: input.siteName.trim() || 'Empreendimento',
    currencyCode,
    massTargetMode,
    initialMassKg: roundToDecimals(input.initialMassKg, 4),
    targetMassKg: roundToDecimals(input.targetMassKg, 4),
    achievedMassKg: roundToDecimals(input.achievedMassKg, 4),
    removedMassKg: roundToDecimals(removedMassKg, 4),
    residualMassKg: roundToDecimals(residualMassKg, 4),
    targetReductionPct: roundToDecimals(targetReductionPct, 2),
    achievedReductionPct: roundToDecimals(achievedReductionPct, 2),
    massGapKg: roundToDecimals(massGapKg, 4),
    massTargetMet,
    totalCapexCents,
    totalOpexCents,
    totalLifecycleCostCents,
    formattedTotalLifecycleCost: formatCurrencyMinorUnits(totalLifecycleCostCents, currencyCode),
    costPerKgRemovedCents,
    overallCompletionPct: roundToDecimals(completionSum / REMEDIATION_STAGE_SEQUENCE.length, 1),
    activeStageId,
    stageSummaries: Object.freeze(orderedStages),
    humanRtValidation,
    closureBlockerCodes: Object.freeze(blockerCodes),
    closureBlockerMessagesPtBr: Object.freeze(blockerMessages),
    canAdvanceToClosure: blockerCodes.length === 0,
    mandatoryHumanRtSignOffRequired: true as const,
  });
}

// ---------------------------------------------------------------------------
// 6. Pluggable Universal Regional Unit-Cost Reference Catalog
// ---------------------------------------------------------------------------

export type RegionalCostPresetId = 'GLOBAL_USD' | 'BR_BRL' | 'EU_EUR' | 'US_USD';

export type CostCatalogUnit =
  | 'per_m'
  | 'per_unit'
  | 'per_sample'
  | 'per_m3'
  | 'per_month'
  | 'per_report'
  | 'per_hour'
  | 'per_lump_sum';

export type CostCatalogCategory =
  | 'investigation'
  | 'laboratory'
  | 'excavation_disposal'
  | 'active_remediation'
  | 'engineering_rt';

export interface RegionalCostCatalogItem {
  readonly itemCode: string;
  readonly category: CostCatalogCategory;
  readonly labelPtBr: string;
  readonly labelEn: string;
  readonly unit: CostCatalogUnit;
  readonly unitCostCents: number;
  readonly currencyCode: string;
  readonly referenceBasis: string;
}

export interface RegionalCostCatalogPreset {
  readonly presetId: RegionalCostPresetId;
  readonly regionCode: string;
  readonly currencyCode: string;
  readonly labelPtBr: string;
  readonly referenceNote: string;
  readonly items: readonly RegionalCostCatalogItem[];
}

function buildPresetItems(
  currencyCode: string,
  basis: string,
  pricesCents: {
    readonly drillingPerM: number;
    readonly wellPerUnit: number;
    readonly gwSuitePerSample: number;
    readonly soilExcavDisposalPerM3: number;
    readonly pumpTreatCapex: number;
    readonly pumpTreatOpexMonth: number;
    readonly iscoPerM3: number;
    readonly bioremediationPerM3: number;
    readonly rtReporting: number;
  },
): readonly RegionalCostCatalogItem[] {
  return Object.freeze([
    Object.freeze({
      itemCode: 'drilling_borehole',
      category: 'investigation' as const,
      labelPtBr: 'Perfuração / Sondagem Ambiental (por metro)',
      labelEn: 'Environmental Drilling & Borehole Advancement',
      unit: 'per_m' as const,
      unitCostCents: pricesCents.drillingPerM,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'monitoring_well_construction',
      category: 'investigation' as const,
      labelPtBr: 'Construção Completa de Poço de Monitoramento',
      labelEn: 'Monitoring Well Construction & Development',
      unit: 'per_unit' as const,
      unitCostCents: pricesCents.wellPerUnit,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'groundwater_analytical_suite',
      category: 'laboratory' as const,
      labelPtBr: 'Pacote Analítico de Água Subterrânea (VOC/SVOC/Metais)',
      labelEn: 'Accredited Groundwater Analytical Suite',
      unit: 'per_sample' as const,
      unitCostCents: pricesCents.gwSuitePerSample,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'soil_excavation_disposal',
      category: 'excavation_disposal' as const,
      labelPtBr: 'Escavação de Solo e Destinação Térmica/Aterro Controlado',
      labelEn: 'Soil Excavation & Thermal/Hazardous Landfill Disposal',
      unit: 'per_m3' as const,
      unitCostCents: pricesCents.soilExcavDisposalPerM3,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'pump_and_treat_capex',
      category: 'active_remediation' as const,
      labelPtBr: 'Sistema Pump-and-Treat — Implantação (CAPEX)',
      labelEn: 'Pump-and-Treat System Installation (CAPEX)',
      unit: 'per_unit' as const,
      unitCostCents: pricesCents.pumpTreatCapex,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'pump_and_treat_opex',
      category: 'active_remediation' as const,
      labelPtBr: 'Sistema Pump-and-Treat — Operação Mensal (OPEX)',
      labelEn: 'Pump-and-Treat Monthly Operation & Maintenance (OPEX)',
      unit: 'per_month' as const,
      unitCostCents: pricesCents.pumpTreatOpexMonth,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'isco_injection',
      category: 'active_remediation' as const,
      labelPtBr: 'Injeção Química Oxidativa In-Situ (ISCO)',
      labelEn: 'In-Situ Chemical Oxidation (ISCO) Injection',
      unit: 'per_m3' as const,
      unitCostCents: pricesCents.iscoPerM3,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'bioremediation_enhanced',
      category: 'active_remediation' as const,
      labelPtBr: 'Biorremediação Estimulada In-Situ',
      labelEn: 'Enhanced In-Situ Bioremediation',
      unit: 'per_m3' as const,
      unitCostCents: pricesCents.bioremediationPerM3,
      currencyCode,
      referenceBasis: basis,
    }),
    Object.freeze({
      itemCode: 'rt_technical_reporting',
      category: 'engineering_rt' as const,
      labelPtBr: 'Relatório Técnico e Parecer de Responsável Técnico (RT)',
      labelEn: 'Technical Responsible (RT) Engineering Report & Sign-Off',
      unit: 'per_report' as const,
      unitCostCents: pricesCents.rtReporting,
      currencyCode,
      referenceBasis: basis,
    }),
  ]);
}

export const REGIONAL_COST_CATALOG_PRESETS: Readonly<
  Record<RegionalCostPresetId, RegionalCostCatalogPreset>
> = Object.freeze({
  GLOBAL_USD: Object.freeze({
    presetId: 'GLOBAL_USD',
    regionCode: 'GLOBAL',
    currencyCode: 'USD',
    labelPtBr: 'Referência Global (USD)',
    referenceNote: 'Catálogo paramétrico universal de referência em dólares (USD) — editável pelo usuário.',
    items: buildPresetItems('USD', 'Global Engineering Parametric Benchmark', {
      drillingPerM: 14_500,
      wellPerUnit: 220_000,
      gwSuitePerSample: 48_000,
      soilExcavDisposalPerM3: 18_500,
      pumpTreatCapex: 14_500_000,
      pumpTreatOpexMonth: 620_000,
      iscoPerM3: 13_000,
      bioremediationPerM3: 8_500,
      rtReporting: 550_000,
    }),
  }),
  BR_BRL: Object.freeze({
    presetId: 'BR_BRL',
    regionCode: 'BR',
    currencyCode: 'BRL',
    labelPtBr: 'Brasil — Referência Nacional (BRL)',
    referenceNote: 'Catálogo paramétrico Brasil em reais (BRL) — substitua por cotação real local.',
    items: buildPresetItems('BRL', 'Referência Paramétrica Nacional Brasil (editável)', {
      drillingPerM: 38_000,
      wellPerUnit: 580_000,
      gwSuitePerSample: 145_000,
      soilExcavDisposalPerM3: 46_000,
      pumpTreatCapex: 42_000_000,
      pumpTreatOpexMonth: 1_850_000,
      iscoPerM3: 34_000,
      bioremediationPerM3: 22_000,
      rtReporting: 1_400_000,
    }),
  }),
  EU_EUR: Object.freeze({
    presetId: 'EU_EUR',
    regionCode: 'EU',
    currencyCode: 'EUR',
    labelPtBr: 'União Europeia — Referência Regional (EUR)',
    referenceNote: 'Catálogo paramétrico União Europeia em euros (EUR) — editável pelo usuário.',
    items: buildPresetItems('EUR', 'EU Remediation Parametric Reference', {
      drillingPerM: 16_000,
      wellPerUnit: 245_000,
      gwSuitePerSample: 52_000,
      soilExcavDisposalPerM3: 21_500,
      pumpTreatCapex: 16_000_000,
      pumpTreatOpexMonth: 680_000,
      iscoPerM3: 14_500,
      bioremediationPerM3: 9_800,
      rtReporting: 620_000,
    }),
  }),
  US_USD: Object.freeze({
    presetId: 'US_USD',
    regionCode: 'US',
    currencyCode: 'USD',
    labelPtBr: 'Estados Unidos — Referência Regional (USD)',
    referenceNote: 'Catálogo paramétrico EUA em dólares (USD) — editável pelo usuário.',
    items: buildPresetItems('USD', 'US Remediation Engineering Parametric Reference', {
      drillingPerM: 19_500,
      wellPerUnit: 295_000,
      gwSuitePerSample: 58_000,
      soilExcavDisposalPerM3: 24_000,
      pumpTreatCapex: 19_500_000,
      pumpTreatOpexMonth: 790_000,
      iscoPerM3: 16_500,
      bioremediationPerM3: 11_000,
      rtReporting: 740_000,
    }),
  }),
});

export interface CatalogBudgetQuantityLine {
  readonly itemCode: string;
  readonly quantity: number;
  readonly overrideUnitCostCents?: number;
}

export interface EstimateInterventionBudgetInput {
  readonly presetId: RegionalCostPresetId;
  readonly lines: readonly CatalogBudgetQuantityLine[];
  readonly customItems?: readonly RegionalCostCatalogItem[];
  readonly contingencyPct?: number;
  readonly taxPct?: number;
}

export interface EstimatedBudgetLineItem {
  readonly itemCode: string;
  readonly category: CostCatalogCategory;
  readonly labelPtBr: string;
  readonly unit: CostCatalogUnit;
  readonly quantity: number;
  readonly unitCostCents: number;
  readonly subtotalCents: number;
  readonly currencyCode: string;
  readonly isCustomItem: boolean;
}

export interface InterventionBudgetEstimate {
  readonly presetId: RegionalCostPresetId;
  readonly regionCode: string;
  readonly currencyCode: string;
  readonly lineItems: readonly EstimatedBudgetLineItem[];
  readonly byCategoryCents: Readonly<Record<CostCatalogCategory, number>>;
  readonly directSubtotalCents: number;
  readonly contingencyPct: number;
  readonly contingencyCents: number;
  readonly taxPct: number;
  readonly taxCents: number;
  readonly grandTotalCents: number;
  readonly formattedDirectSubtotal: string;
  readonly formattedGrandTotal: string;
}

export type EstimateBudgetErrorCode =
  | 'UNKNOWN_PRESET'
  | 'CURRENCY_MISMATCH'
  | 'UNKNOWN_ITEM_CODE'
  | 'INVALID_NUMERIC_INPUT';

export type EstimateInterventionBudgetResult =
  | { readonly ok: true; readonly estimate: InterventionBudgetEstimate }
  | {
      readonly ok: false;
      readonly errorCode: EstimateBudgetErrorCode;
      readonly message: string;
    };

export function estimateInterventionBudgetFromCatalog(
  input: EstimateInterventionBudgetInput,
): EstimateInterventionBudgetResult {
  const preset = REGIONAL_COST_CATALOG_PRESETS[input.presetId];
  if (!preset) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'UNKNOWN_PRESET' as const,
      message: `Catálogo regional desconhecido: "${String(input.presetId)}".`,
    });
  }

  const contingencyPct = input.contingencyPct ?? 15;
  const taxPct = input.taxPct ?? 0;
  if (
    !Number.isFinite(contingencyPct) ||
    contingencyPct < 0 ||
    contingencyPct > 100 ||
    !Number.isFinite(taxPct) ||
    taxPct < 0 ||
    taxPct > 100
  ) {
    return Object.freeze({
      ok: false as const,
      errorCode: 'INVALID_NUMERIC_INPUT' as const,
      message: 'Percentuais de contingência e tributos devem estar entre 0% e 100%.',
    });
  }

  const catalogMap = new Map<string, { readonly item: RegionalCostCatalogItem; readonly isCustom: boolean }>();
  for (const item of preset.items) {
    catalogMap.set(item.itemCode, { item, isCustom: false });
  }

  for (const custom of input.customItems ?? []) {
    const customCurrency = custom.currencyCode.trim().toUpperCase();
    if (customCurrency !== preset.currencyCode) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'CURRENCY_MISMATCH' as const,
        message: `Item customizado "${custom.itemCode}" usa moeda ${customCurrency}, incompatível com o catálogo ${preset.presetId} (${preset.currencyCode}).`,
      });
    }
    if (!Number.isSafeInteger(custom.unitCostCents) || custom.unitCostCents < 0) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'INVALID_NUMERIC_INPUT' as const,
        message: `Custo unitário do item customizado "${custom.itemCode}" deve ser inteiro >= 0 em centavos.`,
      });
    }
    catalogMap.set(custom.itemCode, { item: custom, isCustom: true });
  }

  const byCategory: Record<CostCatalogCategory, number> = {
    investigation: 0,
    laboratory: 0,
    excavation_disposal: 0,
    active_remediation: 0,
    engineering_rt: 0,
  };

  const resolvedLines: EstimatedBudgetLineItem[] = [];
  let directSubtotalCents = 0;

  for (const line of input.lines) {
    const entry = catalogMap.get(line.itemCode);
    if (!entry) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'UNKNOWN_ITEM_CODE' as const,
        message: `Código de item não encontrado no catálogo ${preset.presetId}: "${line.itemCode}".`,
      });
    }
    if (!Number.isFinite(line.quantity) || line.quantity < 0) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'INVALID_NUMERIC_INPUT' as const,
        message: `Quantidade inválida para "${line.itemCode}" (deve ser finita e >= 0).`,
      });
    }

    const effectiveUnitCost =
      line.overrideUnitCostCents !== undefined
        ? line.overrideUnitCostCents
        : entry.item.unitCostCents;

    if (!Number.isSafeInteger(effectiveUnitCost) || effectiveUnitCost < 0) {
      return Object.freeze({
        ok: false as const,
        errorCode: 'INVALID_NUMERIC_INPUT' as const,
        message: `Custo unitário sobrescrito inválido para "${line.itemCode}".`,
      });
    }

    const subtotalCents = Math.round(line.quantity * effectiveUnitCost);
    directSubtotalCents += subtotalCents;
    byCategory[entry.item.category] += subtotalCents;

    resolvedLines.push(
      Object.freeze({
        itemCode: entry.item.itemCode,
        category: entry.item.category,
        labelPtBr: entry.item.labelPtBr,
        unit: entry.item.unit,
        quantity: roundToDecimals(line.quantity, 4),
        unitCostCents: effectiveUnitCost,
        subtotalCents,
        currencyCode: preset.currencyCode,
        isCustomItem: entry.isCustom,
      }),
    );
  }

  const contingencyCents = Math.round((directSubtotalCents * contingencyPct) / 100);
  const subtotalWithContingency = directSubtotalCents + contingencyCents;
  const taxCents = Math.round((subtotalWithContingency * taxPct) / 100);
  const grandTotalCents = subtotalWithContingency + taxCents;

  return Object.freeze({
    ok: true as const,
    estimate: Object.freeze({
      presetId: preset.presetId,
      regionCode: preset.regionCode,
      currencyCode: preset.currencyCode,
      lineItems: Object.freeze(resolvedLines),
      byCategoryCents: Object.freeze(byCategory),
      directSubtotalCents,
      contingencyPct: roundToDecimals(contingencyPct, 2),
      contingencyCents,
      taxPct: roundToDecimals(taxPct, 2),
      taxCents,
      grandTotalCents,
      formattedDirectSubtotal: formatCurrencyMinorUnits(directSubtotalCents, preset.currencyCode),
      formattedGrandTotal: formatCurrencyMinorUnits(grandTotalCents, preset.currencyCode),
    }),
  });
}

// ---------------------------------------------------------------------------
// 7. Bulk Data Entry Matrix Validator & Visual Calculation Pipeline DAG Validator
// ---------------------------------------------------------------------------

export interface DataEntryMatrixRow {
  readonly rowIndex?: number;
  readonly sampleId: string;
  readonly analyteKey: string;
  readonly matrix?: string;
  readonly rawValue: number | string | null;
  readonly unit: string;
  readonly isBelowLoq?: boolean;
  readonly loqValue?: number | null;
}

export type MatrixValidationIssueCode =
  | 'MISSING_SAMPLE_OR_ANALYTE'
  | 'MISSING_UNIT'
  | 'NON_NUMERIC_CONCENTRATION'
  | 'NEGATIVE_CONCENTRATION'
  | 'CENSORED_LOQ_WRITTEN_AS_ZERO'
  | 'CENSORED_LOQ_MISSING_VALUE'
  | 'DUPLICATE_SAMPLE_ANALYTE_KEY'
  | 'STATISTICAL_OUTLIER';

export interface MatrixValidationIssue {
  readonly rowIndex: number;
  readonly sampleId: string;
  readonly analyteKey: string;
  readonly severity: 'error' | 'warning';
  readonly code: MatrixValidationIssueCode;
  readonly message: string;
  readonly zScore?: number;
}

export interface DataEntryMatrixValidationReport {
  readonly ok: boolean;
  readonly totalRows: number;
  readonly validRowsCount: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly outlierCount: number;
  readonly issues: readonly MatrixValidationIssue[];
  readonly errors: readonly MatrixValidationIssue[];
  readonly warnings: readonly MatrixValidationIssue[];
}

export interface ValidateDataEntryMatrixOptions {
  readonly outlierZThreshold?: number;
}

function computeMedian(sortedValues: readonly number[]): number {
  const n = sortedValues.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sortedValues[mid] ?? 0;
  }
  return ((sortedValues[mid - 1] ?? 0) + (sortedValues[mid] ?? 0)) / 2;
}

export function validateDataEntryMatrix(
  rows: readonly DataEntryMatrixRow[],
  options: ValidateDataEntryMatrixOptions = {},
): DataEntryMatrixValidationReport {
  const zThreshold =
    options.outlierZThreshold !== undefined &&
    Number.isFinite(options.outlierZThreshold) &&
    options.outlierZThreshold > 0
      ? options.outlierZThreshold
      : 3.5;

  const issues: MatrixValidationIssue[] = [];
  const rowsWithErrors = new Set<number>();
  const seenKeys = new Map<string, number>();

  interface NumericGroupEntry {
    readonly rowIndex: number;
    readonly sampleId: string;
    readonly analyteKey: string;
    readonly value: number;
  }

  const analyteGroups = new Map<string, NumericGroupEntry[]>();

  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx]!;
    const rowIndex = row.rowIndex ?? idx;
    const sampleId = typeof row.sampleId === 'string' ? row.sampleId.trim() : '';
    const analyteKey = typeof row.analyteKey === 'string' ? row.analyteKey.trim() : '';
    const unit = typeof row.unit === 'string' ? row.unit.trim() : '';

    const pushError = (code: MatrixValidationIssueCode, message: string): void => {
      rowsWithErrors.add(rowIndex);
      issues.push(
        Object.freeze({
          rowIndex,
          sampleId,
          analyteKey,
          severity: 'error' as const,
          code,
          message,
        }),
      );
    };

    if (!sampleId || !analyteKey) {
      pushError(
        'MISSING_SAMPLE_OR_ANALYTE',
        'Linha exige identificação de amostra (sampleId) e parâmetro/analito (analyteKey).',
      );
    }

    if (!unit) {
      pushError('MISSING_UNIT', 'Unidade de medida é obrigatória (ex.: ug/L, mg/kg).');
    }

    if (sampleId && analyteKey) {
      const compositeKey = `${sampleId.toLowerCase()}::${analyteKey.toLowerCase()}`;
      const priorRow = seenKeys.get(compositeKey);
      if (priorRow !== undefined) {
        pushError(
          'DUPLICATE_SAMPLE_ANALYTE_KEY',
          `Chave duplicada amostra+analito (${sampleId} / ${analyteKey}), já registrada na linha ${String(priorRow)}.`,
        );
      } else {
        seenKeys.set(compositeKey, rowIndex);
      }
    }

    const raw = row.rawValue;
    const hasValidLoq =
      typeof row.loqValue === 'number' && Number.isFinite(row.loqValue) && row.loqValue > 0;

    let parsedNum: number | null = null;
    let rawIndicatesCensoredString = false;

    if (typeof raw === 'number') {
      parsedNum = Number.isFinite(raw) ? raw : null;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (/^(?:<|ND\b|N\.D\.|<LQ|<LD|BLQ|BDL)/i.test(trimmed)) {
        rawIndicatesCensoredString = true;
      } else if (trimmed.length > 0) {
        const normalizedNum = Number(trimmed.replace(',', '.'));
        parsedNum = Number.isFinite(normalizedNum) ? normalizedNum : null;
      }
    }

    if (rawIndicatesCensoredString) {
      if (row.isBelowLoq !== true || !hasValidLoq) {
        pushError(
          'CENSORED_LOQ_MISSING_VALUE',
          'Resultado censurado (<LQ) exige sinalização explícita isBelowLoq=true e valor numérico positivo em loqValue.',
        );
      }
      continue;
    }

    if (parsedNum === null) {
      pushError(
        'NON_NUMERIC_CONCENTRATION',
        'Concentração ausente ou não numérica; forneça número válido ou marque isBelowLoq=true com loqValue.',
      );
      continue;
    }

    if (parsedNum < 0) {
      pushError(
        'NEGATIVE_CONCENTRATION',
        `Concentração negativa (${String(parsedNum)}) viola invariante física de não-negatividade.`,
      );
      continue;
    }

    if (parsedNum === 0) {
      pushError(
        'CENSORED_LOQ_WRITTEN_AS_ZERO',
        'Concentração igual a zero (0) é rejeitada para resultados <LQ: utilize isBelowLoq=true e informe o loqValue positivo do laboratório.',
      );
      if (row.isBelowLoq === true && !hasValidLoq) {
        pushError(
          'CENSORED_LOQ_MISSING_VALUE',
          'Linha marcada como isBelowLoq=true precisa informar loqValue numérico > 0.',
        );
      }
      continue;
    }

    if (row.isBelowLoq === true) {
      if (!hasValidLoq) {
        pushError(
          'CENSORED_LOQ_MISSING_VALUE',
          'Linha marcada como isBelowLoq=true precisa informar loqValue numérico > 0.',
        );
      }
      continue;
    }

    if (analyteKey && unit) {
      const groupKey = `${analyteKey.toLowerCase()}::${unit.toLowerCase()}`;
      const list = analyteGroups.get(groupKey) ?? [];
      list.push({ rowIndex, sampleId, analyteKey, value: parsedNum });
      analyteGroups.set(groupKey, list);
    }
  }

  // Statistical outlier detection (|z| > zThreshold via sample z-score + Iglewicz-Hoaglin robust modified z-score)
  for (const entries of analyteGroups.values()) {
    const n = entries.length;
    if (n < 4) {
      continue;
    }

    const values = entries.map((e) => e.value);
    const mean = values.reduce((acc, v) => acc + v, 0) / n;
    const variance =
      values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / (n - 1);
    const stdDev = Math.sqrt(variance);

    const sorted = [...values].sort((a, b) => a - b);
    const median = computeMedian(sorted);
    const absDevs = values.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
    const mad = computeMedian(absDevs);

    for (let i = 0; i < n; i += 1) {
      const entry = entries[i]!;
      const zStd = stdDev > 0 ? (entry.value - mean) / stdDev : 0;
      const zMod = mad > 0 ? (0.6745 * (entry.value - median)) / mad : 0;

      let effectiveZ = zStd;
      let isOutlier = Math.abs(zStd) > zThreshold;

      if (!isOutlier && mad > 0 && Math.abs(zMod) > zThreshold) {
        effectiveZ = zMod;
        isOutlier = true;
      }

      // Handle constant baseline + single extreme spike where MAD === 0
      if (!isOutlier && mad === 0 && stdDev > 0) {
        const others = values.filter((_, j) => j !== i);
        const otherMean = others.reduce((acc, v) => acc + v, 0) / others.length;
        const otherVar =
          others.reduce((acc, v) => acc + (v - otherMean) * (v - otherMean), 0) /
          Math.max(1, others.length - 1);
        const otherStd = Math.sqrt(otherVar);
        if (otherStd === 0 && Math.abs(entry.value - otherMean) > 0) {
          const relativeDeviation =
            otherMean !== 0 ? Math.abs(entry.value - otherMean) / Math.abs(otherMean) : zThreshold + 1;
          if (relativeDeviation > zThreshold) {
            effectiveZ = roundToDecimals(relativeDeviation, 2);
            isOutlier = true;
          }
        } else if (otherStd > 0) {
          const zLoo = (entry.value - otherMean) / otherStd;
          if (Math.abs(zLoo) > zThreshold && Math.abs(zStd) >= 1.75) {
            effectiveZ = zLoo;
            isOutlier = true;
          }
        }
      }

      if (isOutlier) {
        issues.push(
          Object.freeze({
            rowIndex: entry.rowIndex,
            sampleId: entry.sampleId,
            analyteKey: entry.analyteKey,
            severity: 'warning' as const,
            code: 'STATISTICAL_OUTLIER' as const,
            zScore: roundToDecimals(effectiveZ, 3),
            message: `Outlier estatístico detectado em ${entry.sampleId} (${entry.analyteKey}): valor ${String(entry.value)} com |z| = ${Math.abs(effectiveZ).toFixed(2)} > ${zThreshold.toFixed(1)}. Verifique possível erro de digitação ou diluição.`,
          }),
        );
      }
    }
  }

  const errors = Object.freeze(issues.filter((it) => it.severity === 'error'));
  const warnings = Object.freeze(issues.filter((it) => it.severity === 'warning'));
  const outlierCount = warnings.filter((w) => w.code === 'STATISTICAL_OUTLIER').length;

  return Object.freeze({
    ok: errors.length === 0,
    totalRows: rows.length,
    validRowsCount: Math.max(0, rows.length - rowsWithErrors.size),
    errorCount: errors.length,
    warningCount: warnings.length,
    outlierCount,
    issues: Object.freeze(issues),
    errors,
    warnings,
  });
}

// ---------------------------------------------------------------------------
// 7b. Visual Calculation Pipeline DAG Validator (Port Types + Kahn's Topo Sort)
// ---------------------------------------------------------------------------

export type PipelinePortType =
  | 'concentration'
  | 'flux'
  | 'volume'
  | 'currency'
  | 'boolean'
  | 'geometry';

export interface PipelinePortSpec {
  readonly portId: string;
  readonly type: PipelinePortType;
  readonly label?: string;
}

export interface PipelineDagNode {
  readonly nodeId: string;
  readonly label: string;
  readonly kind: string;
  readonly inputs: readonly PipelinePortSpec[];
  readonly outputs: readonly PipelinePortSpec[];
}

export interface PipelineDagEdge {
  readonly edgeId: string;
  readonly fromNodeId: string;
  readonly fromPortId: string;
  readonly toNodeId: string;
  readonly toPortId: string;
}

export interface CalculationPipelineDagInput {
  readonly nodes: readonly PipelineDagNode[];
  readonly edges: readonly PipelineDagEdge[];
}

export type PipelineDagIssueCode =
  | 'DUPLICATE_NODE_ID'
  | 'MISSING_SOURCE_NODE'
  | 'MISSING_TARGET_NODE'
  | 'MISSING_SOURCE_PORT'
  | 'MISSING_TARGET_PORT'
  | 'PORT_TYPE_MISMATCH'
  | 'CYCLE_DETECTED';

export interface PipelineDagIssue {
  readonly code: PipelineDagIssueCode;
  readonly message: string;
  readonly nodeId?: string;
  readonly edgeId?: string;
}

export interface CalculationPipelineDagValidationResult {
  readonly ok: boolean;
  readonly hasCycle: boolean;
  readonly nodeCount: number;
  readonly edgeCount: number;
  readonly executionOrder: readonly string[];
  readonly executionWaves: readonly (readonly string[])[];
  readonly cycleNodeIds: readonly string[];
  readonly issues: readonly PipelineDagIssue[];
}

export function validateCalculationPipelineDag(
  input: CalculationPipelineDagInput,
): CalculationPipelineDagValidationResult {
  const issues: PipelineDagIssue[] = [];
  const nodeMap = new Map<string, PipelineDagNode>();

  for (const node of input.nodes) {
    const id = node.nodeId.trim();
    if (nodeMap.has(id)) {
      issues.push(
        Object.freeze({
          code: 'DUPLICATE_NODE_ID' as const,
          nodeId: id,
          message: `Nó duplicado no pipeline: "${id}".`,
        }),
      );
      continue;
    }
    nodeMap.set(id, node);
  }

  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const nodeId of nodeMap.keys()) {
    adjacency.set(nodeId, []);
    inDegree.set(nodeId, 0);
  }

  for (const edge of input.edges) {
    const sourceNode = nodeMap.get(edge.fromNodeId);
    const targetNode = nodeMap.get(edge.toNodeId);

    if (!sourceNode) {
      issues.push(
        Object.freeze({
          code: 'MISSING_SOURCE_NODE' as const,
          edgeId: edge.edgeId,
          nodeId: edge.fromNodeId,
          message: `Aresta "${edge.edgeId}" referencia nó de origem inexistente "${edge.fromNodeId}".`,
        }),
      );
    }

    if (!targetNode) {
      issues.push(
        Object.freeze({
          code: 'MISSING_TARGET_NODE' as const,
          edgeId: edge.edgeId,
          nodeId: edge.toNodeId,
          message: `Aresta "${edge.edgeId}" referencia nó de destino inexistente "${edge.toNodeId}".`,
        }),
      );
    }

    if (!sourceNode || !targetNode) {
      continue;
    }

    const fromPort = sourceNode.outputs.find((p) => p.portId === edge.fromPortId);
    const toPort = targetNode.inputs.find((p) => p.portId === edge.toPortId);

    if (!fromPort) {
      issues.push(
        Object.freeze({
          code: 'MISSING_SOURCE_PORT' as const,
          edgeId: edge.edgeId,
          nodeId: sourceNode.nodeId,
          message: `Porta de saída "${edge.fromPortId}" não existe no nó "${sourceNode.nodeId}".`,
        }),
      );
    }

    if (!toPort) {
      issues.push(
        Object.freeze({
          code: 'MISSING_TARGET_PORT' as const,
          edgeId: edge.edgeId,
          nodeId: targetNode.nodeId,
          message: `Porta de entrada "${edge.toPortId}" não existe no nó "${targetNode.nodeId}".`,
        }),
      );
    }

    if (fromPort && toPort && fromPort.type !== toPort.type) {
      issues.push(
        Object.freeze({
          code: 'PORT_TYPE_MISMATCH' as const,
          edgeId: edge.edgeId,
          message: `Incompatibilidade de tipo na aresta "${edge.edgeId}": saída "${fromPort.type}" (${sourceNode.nodeId}.${fromPort.portId}) conectada à entrada "${toPort.type}" (${targetNode.nodeId}.${toPort.portId}).`,
        }),
      );
    }

    const sourceId = sourceNode.nodeId.trim();
    const targetId = targetNode.nodeId.trim();
    const neighbors = adjacency.get(sourceId);
    if (neighbors !== undefined) {
      neighbors.push(targetId);
    }
    inDegree.set(targetId, (inDegree.get(targetId) ?? 0) + 1);
  }

  // Kahn's topological sort with deterministic lexicographic wave ordering
  let currentWave: string[] = [...nodeMap.keys()]
    .filter((id) => (inDegree.get(id) ?? 0) === 0)
    .sort((a, b) => a.localeCompare(b));

  const executionOrder: string[] = [];
  const executionWaves: (readonly string[])[] = [];

  while (currentWave.length > 0) {
    executionWaves.push(Object.freeze([...currentWave]));
    const nextWaveSet = new Set<string>();

    for (const nodeId of currentWave) {
      executionOrder.push(nodeId);
      const neighbors = adjacency.get(nodeId) ?? [];
      for (const nextId of neighbors) {
        const nextDeg = (inDegree.get(nextId) ?? 0) - 1;
        inDegree.set(nextId, nextDeg);
        if (nextDeg === 0) {
          nextWaveSet.add(nextId);
        }
      }
    }

    currentWave = [...nextWaveSet].sort((a, b) => a.localeCompare(b));
  }

  const hasCycle = executionOrder.length < nodeMap.size;
  const cycleNodeIds = hasCycle
    ? [...nodeMap.keys()]
        .filter((id) => (inDegree.get(id) ?? 0) > 0)
        .sort((a, b) => a.localeCompare(b))
    : [];

  if (hasCycle) {
    issues.push(
      Object.freeze({
        code: 'CYCLE_DETECTED' as const,
        message: `Ciclo detectado no grafo de cálculo envolvendo os nós: ${cycleNodeIds.join(', ')}. Pipelines devem ser acíclicos (DAG).`,
      }),
    );
  }

  return Object.freeze({
    ok: issues.length === 0 && !hasCycle,
    hasCycle,
    nodeCount: nodeMap.size,
    edgeCount: input.edges.length,
    executionOrder: Object.freeze(hasCycle ? [] : executionOrder),
    executionWaves: Object.freeze(hasCycle ? [] : executionWaves),
    cycleNodeIds: Object.freeze(cycleNodeIds),
    issues: Object.freeze(issues),
  });
}
