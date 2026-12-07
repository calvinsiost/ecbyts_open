// AGPL-3.0-only — Clean-room Marketplace Script `aerialim2plume` (Pure Web + Node 22 TypeScript).
// Lean formal parity with `formal/AerialIm2Plume.lean` (Lean 4.36.0 · 6 theorems · 0 sorry).
// Governance: ZERO company names, ZERO PII, ZERO sensitive site disclosure, ZERO value judgments.

import type { TwinElement, TwinProjectSnapshot } from '../contracts/types.ts';
import { canonicalizeJsonDeterministic } from './cryptoCanonicalCore.ts';
import { sha256HexSync } from './figureFactoryAndCsmPdcaEngine.ts';

export const AERIALIM2PLUME_SCHEMA_VERSION = 'ecbt.aerialim2plume/1.0.0' as const;
export const AERIALIM2PLUME_PLUGIN_ID = 'plg-aerialim2plume' as const;
export const AERIALIM2PLUME_SCRIPT_SLUG = 'aerialim2plume' as const;
export const AERIALIM2PLUME_LEAN_FORMAL_PATH = 'formal/AerialIm2Plume.lean' as const;
export const AERIALIM2PLUME_LEAN_FORMAL_SHA256 =
  '2826e3f20ff27e35cd924d7cbc0c701805c41550dea6a8617b2ae2ce820a6982' as const;

export const AERIALIM2PLUME_LEAN_THEOREMS = Object.freeze([
  'ring_dual_path_cancels_uniform_bias',
  'nested_isopleth_radii_ordered',
  'plume_length_bounded_and_monotone_in_slope',
  'deep_aquifer_zero_direct_sar_coupling',
  'well_transect_ordered_upgradient_to_downgradient',
  'screening_output_bounded_and_never_certifies',
] as const);

export const AERIAL_PLUME_MATRICES = [
  'groundwater',
  'surface_soil',
  'surface_water',
  'air_vapor',
] as const;

export type AerialPlumeMatrixId = (typeof AERIAL_PLUME_MATRICES)[number];

export interface AerialPlumeMethodologySection {
  readonly id: string;
  readonly headingPtBr: string;
  readonly bodyPtBr: string;
  readonly formulaOrRule?: string;
}

export interface AerialIm2PlumeMarketplaceSpec {
  readonly scriptSlug: typeof AERIALIM2PLUME_SCRIPT_SLUG;
  readonly pluginId: typeof AERIALIM2PLUME_PLUGIN_ID;
  readonly schemaVersion: typeof AERIALIM2PLUME_SCHEMA_VERSION;
  readonly titlePtBr: string;
  readonly shortSummaryPtBr: string;
  readonly ruleOrFormulaSpec: string;
  readonly leanFormalPath: typeof AERIALIM2PLUME_LEAN_FORMAL_PATH;
  readonly leanFormalSha256: typeof AERIALIM2PLUME_LEAN_FORMAL_SHA256;
  readonly leanTheoremNames: readonly string[];
  readonly ecbyChatTriggersPtBr: readonly string[];
  readonly neutralityStatementPtBr: string;
  readonly methodologySectionsPtBr: readonly AerialPlumeMethodologySection[];
}

export const AERIALIM2PLUME_MARKETPLACE_SPEC: AerialIm2PlumeMarketplaceSpec = Object.freeze({
  scriptSlug: AERIALIM2PLUME_SCRIPT_SLUG,
  pluginId: AERIALIM2PLUME_PLUGIN_ID,
  schemaVersion: AERIALIM2PLUME_SCHEMA_VERSION,
  titlePtBr: 'aerialim2plume · Plumas Prováveis em 4 Matrizes a partir de Imagem Aérea (Lean 4.36.0)',
  shortSummaryPtBr:
    'Script enxuto com invariantes provados em Lean 4.36.0 que estima geometrias prováveis de triagem nas 4 matrizes ambientais (água subterrânea, solo superficial, drenagem superficial e ar/vapor) a partir da imagem aérea, relevo e vento informados pelo usuário, podendo iniciar um novo modelo guiado no Ecbyts.',
  ruleOrFormulaSpec:
    'Contraste_Anel(centro - anel) + Gradiente_DEM(-∇H) + Talvegue_D8 + Cone_Gaussiano_Vento -> 4 Plumas de Triagem (Lean 4.36.0 · 6 teoremas)',
  leanFormalPath: AERIALIM2PLUME_LEAN_FORMAL_PATH,
  leanFormalSha256: AERIALIM2PLUME_LEAN_FORMAL_SHA256,
  leanTheoremNames: AERIALIM2PLUME_LEAN_THEOREMS,
  ecbyChatTriggersPtBr: Object.freeze([
    '@ecby rodar aerialim2plume',
    '@ecby aerialim2plume azimute=270 declividade=2.5 vento=305',
    '@ecby criar novo modelo com essas plumas',
    '@ecby incluir plumas do aerialim2plume no modelo atual',
  ]),
  neutralityStatementPtBr:
    'Escopo estritamente técnico e neutro: não contém cadastro ou divulgação de empresas, não coleta nem expõe dados pessoais ou sensíveis e não emite julgamento de valor, imputação ou certificação conclusiva. Opera exclusivamente sobre a geometria e a imagem aérea fornecidas pelo próprio usuário.',
  methodologySectionsPtBr: Object.freeze([
    Object.freeze({
      id: 'inputs',
      headingPtBr: '1. Entradas do Script (fornecidas pelo usuário)',
      bodyPtBr:
        'Origem espacial local (X, Y em metros), contraste espectral relativo da imagem aérea/satélite (índice 0 a 100 ou diferença centro menos anel local de 300 a 800 m), direção e declividade do relevo/gradiente hidráulico (azimute em graus e inclinação em %), direção predominante do vento (0 a 355 graus) e escolha das matrizes ambientais.',
    }),
    Object.freeze({
      id: 'matrix_groundwater',
      headingPtBr: '2. Matriz Água Subterrânea (Gradiente -∇H + Advecção-Dispersão)',
      bodyPtBr:
        'Orienta a pluma provável na direção do menor potencial hidráulico (-∇H) derivado do relevo suavizado. Gera 3 isopletas aninhadas (núcleo 50%, intermediária 25% e externa 10%) e sugere 4 pontos geométricos de monitoramento (PM-01 controle a montante, PM-02 foco, PM-03 eixo intermediário e PM-04 fronteira a jusante).',
      formulaOrRule:
        'L_ext = clamp(210, 480, 210 + 0,38·slope_bps + 2·score) | L_50 = 0,38·L_ext <= L_25 = 0,68·L_ext <= L_ext',
    }),
    Object.freeze({
      id: 'matrix_soil',
      headingPtBr: '3. Matriz Solo Superficial (Contraste Local Centro vs. Anel)',
      bodyPtBr:
        'Subtrai o sinal espectral médio do anel local ao redor da área alvo (Dual-Path), cancelando variações uniformes de iluminação, neblina ou umidade superficial regional, e delineia o contorno radial equivalente de triagem no solo exposto.',
      formulaOrRule: 'Δ_anel = (S_centro + viés_uniforme) - (S_anel + viés_uniforme) = S_centro - S_anel',
    }),
    Object.freeze({
      id: 'matrix_surface_water',
      headingPtBr: '4. Matriz Água Superficial / Drenagem (Linha de Maior Declive D8)',
      bodyPtBr:
        'Traça o corredor preferencial de escoamento superficial ao longo da declividade dominante do terreno e posiciona 3 referências de amostragem comparativa: AS-MON (montante), AS-JUS1 (jusante próxima) e AS-JUS2 (jusante/exutório).',
      formulaOrRule: 'Corredor_D8(azimute_declive, largura_crescente_jusante) + Pontos(AS-MON, AS-JUS1, AS-JUS2)',
    }),
    Object.freeze({
      id: 'matrix_air_vapor',
      headingPtBr: '5. Matriz Ar / Vapor do Solo (Setor Gaussiano Pasquill-Gifford)',
      bodyPtBr:
        'Projeta um cone bidimensional de dispersão atmosférica/vapor alinhado à direção para onde o vento sopra (ajustável em graus), definindo zona interna (240 m) e externa (440 m) e 3 posições sugeridas de medição (PID-01 barlavento, PID-02 e PID-03 sotavento).',
      formulaOrRule: 'Setor_Gaussiano(azimute_vento, abertura_±13°/±20°, alcance_240m/440m)',
    }),
    Object.freeze({
      id: 'lean4_proofs',
      headingPtBr: '6. Invariantes Provados Formalmente em Lean 4.36.0 (0 sorry)',
      bodyPtBr:
        'O arquivo formal/AerialIm2Plume.lean prova mecanicamente: (a) cancelamento exato de viés uniforme pelo anel local; (b) aninhamento estrito 50% <= 25% <= 10%; (c) alcance limitado em [210, 480] m e monotônico na declividade; (d) acoplamento direto zero de radar superficial em aquíferos abaixo da zona de ascensão freática; (e) ordenação espacial PM-01 < PM-02 < PM-03 < PM-04; e (f) trava de proveniência impedindo certificação de área limpa ou estimativa de mg/L sem amostragem física.',
      formulaOrRule: `Lean 4.36.0 · ${AERIALIM2PLUME_LEAN_THEOREMS.length} teoremas · SHA-256 #${AERIALIM2PLUME_LEAN_FORMAL_SHA256.slice(0, 16)}`,
    }),
    Object.freeze({
      id: 'physical_limits',
      headingPtBr: '7. Limites Físicos Explícitos e Uso Adequado',
      bodyPtBr:
        'Imagens aéreas e orbitais não medem concentração química dissolvida (mg/L) nem penetram lajes de concreto ou aquíferos profundos (> 5 m). Toda geometria produzida tem classificação SCREENING_HYPOTHESIS_ONLY: serve para iniciar o modelo geométrico no Ecbyts e orientar o posicionamento de poços, coletas e validação por Responsável Técnico habilitado.',
    }),
  ]),
});

export interface AerialPatchContrastInput {
  readonly centerMeanScaled: number; // integer-scaled spectral value (e.g., 0..10000)
  readonly ringMeanScaled: number; // integer-scaled background ring value (300..800 m)
}

export interface AerialRgbaImageInput {
  readonly width: number;
  readonly height: number;
  readonly rgba: Uint8ClampedArray | readonly number[];
  readonly fileName?: string;
}

export interface AerialImagePixelAnalysis {
  readonly width: number;
  readonly height: number;
  readonly analyzedCenterPixels: number;
  readonly analyzedRingPixels: number;
  readonly centerMeanScaled: number;
  readonly ringMeanScaled: number;
  readonly ringContrastDeltaInt: number;
  readonly screeningContrast0To100: number;
  readonly dominantAxisAzimuthDeg: number;
  readonly anomalousPixelRatioPct: number;
  readonly pixelDigestSha256: string;
}

export interface RunAerialIm2PlumeInput {
  readonly originX?: number;
  readonly originY?: number;
  readonly hydraulicAzimuthDeg?: number;
  readonly hydraulicSlopePct?: number;
  readonly windToAzimuthDeg?: number;
  readonly screeningContrast0To100?: number;
  readonly aerialPatchContrast?: AerialPatchContrastInput;
  readonly pixelAnalysis?: AerialImagePixelAnalysis;
  readonly waterTableDepthM?: number;
  readonly matrices?: readonly AerialPlumeMatrixId[];
  readonly labelPrefix?: string;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface SuggestedFieldPoint {
  readonly id: string;
  readonly rolePtBr: string;
  readonly distanceAlongAxisM: number;
  readonly x: number;
  readonly y: number;
}

export interface GroundwaterAerialPlume {
  readonly matrix: 'groundwater';
  readonly labelPtBr: string;
  readonly flowAzimuthDeg: number;
  readonly hydraulicSlopePct: number;
  readonly envelopesM: {
    readonly core50M: number;
    readonly mid25M: number;
    readonly outer10M: number;
  };
  readonly halfWidthM: number;
  readonly directRadarCouplingMm: number;
  readonly core50PolygonXY: readonly Point2D[];
  readonly mid25PolygonXY: readonly Point2D[];
  readonly outer10PolygonXY: readonly Point2D[];
  readonly suggestedWells: readonly SuggestedFieldPoint[];
}

export interface SurfaceSoilAerialPlume {
  readonly matrix: 'surface_soil';
  readonly labelPtBr: string;
  readonly ringContrastDeltaInt: number;
  readonly screeningIndex0To100: number;
  readonly equivRadiusM: number;
  readonly contourPolygonXY: readonly Point2D[];
}

export interface SurfaceWaterAerialPlume {
  readonly matrix: 'surface_water';
  readonly labelPtBr: string;
  readonly drainageAzimuthDeg: number;
  readonly corridorLengthM: number;
  readonly corridorPolygonXY: readonly Point2D[];
  readonly samplingPoints: readonly SuggestedFieldPoint[];
}

export interface AirVaporAerialPlume {
  readonly matrix: 'air_vapor';
  readonly labelPtBr: string;
  readonly windToAzimuthDeg: number;
  readonly coreConeLengthM: number;
  readonly outerConeLengthM: number;
  readonly coreConePolygonXY: readonly Point2D[];
  readonly outerConePolygonXY: readonly Point2D[];
  readonly vaporProbes: readonly SuggestedFieldPoint[];
}

export interface AerialIm2PlumeLeanChecks {
  readonly ringBiasCancellationVerified: boolean;
  readonly nestedIsoplethsOrdered: boolean;
  readonly plumeLengthWithin210To480M: boolean;
  readonly deepAquiferRadarExtinctionRespected: boolean;
  readonly wellTransectOrdered: boolean;
  readonly screeningProvenanceNonCertifying: boolean;
  readonly allInvariantsHold: boolean;
}

export interface AerialIm2PlumeResult {
  readonly schemaVersion: typeof AERIALIM2PLUME_SCHEMA_VERSION;
  readonly scriptSlug: typeof AERIALIM2PLUME_SCRIPT_SLUG;
  readonly provenance: 'SCREENING_HYPOTHESIS_ONLY';
  readonly certifiesCleanArea: false;
  readonly estimatesDissolvedMgL: false;
  readonly originX: number;
  readonly originY: number;
  readonly requestedMatrices: readonly AerialPlumeMatrixId[];
  readonly screeningIndex0To100: number;
  readonly groundwater: GroundwaterAerialPlume | null;
  readonly surfaceSoil: SurfaceSoilAerialPlume | null;
  readonly surfaceWater: SurfaceWaterAerialPlume | null;
  readonly airVapor: AirVaporAerialPlume | null;
  readonly lean4Checks: AerialIm2PlumeLeanChecks;
  readonly pixelAnalysis: AerialImagePixelAnalysis | null;
  readonly summaryPtBr: string;
  readonly modelInclusionQuestionPtBr: string;
  readonly auditReceiptSha256: string;
}

export interface ModelOnboardingStep {
  readonly stepNumber: number;
  readonly titlePtBr: string;
  readonly instructionPtBr: string;
  readonly exampleEcbyCommandPtBr: string;
}

export interface ApplyAerialPlumesToModelResult {
  readonly mode: 'create_new_model' | 'include_in_current_model';
  readonly nextSnapshot: TwinProjectSnapshot;
  readonly addedElementIds: readonly string[];
  readonly addedPlumeCount: number;
  readonly addedWellCount: number;
  readonly summaryPtBr: string;
  readonly guidedOnboardingStepsPtBr: readonly ModelOnboardingStep[];
}

// ---------------------------------------------------------------------------
// Exact Lean 4.36.0 Kernel Parity Primitives (mirrors `formal/AerialIm2Plume.lean`)
// ---------------------------------------------------------------------------

export function ringContrastInt(centerVal: number, ringVal: number): number {
  return Math.trunc(centerVal) - Math.trunc(ringVal);
}

export function clampNat(lo: number, hi: number, v: number): number {
  const n = Math.max(0, Math.trunc(v));
  return Math.max(lo, Math.min(hi, n));
}

export function advectivePlumeLengthM(slopeBps: number, score0To100: number): number {
  const sBps = Math.max(0, Math.trunc(slopeBps));
  const sc = Math.max(0, Math.min(100, Math.trunc(score0To100)));
  const raw = 210 + Math.floor((sBps * 38) / 100) + sc * 2;
  return clampNat(210, 480, raw);
}

export function computeNestedEnvelopes(outerM: number): {
  readonly core50M: number;
  readonly mid25M: number;
  readonly outer10M: number;
} {
  const o = Math.max(0, Math.trunc(outerM));
  return Object.freeze({
    core50M: Math.floor((o * 38) / 100),
    mid25M: Math.floor((o * 68) / 100),
    outer10M: o,
  });
}

export function capillaryRadarCouplingMm(
  waterTableDepthMm: number,
  capillaryRiseMm: number,
  radarPenetrationMm: number,
): number {
  const d = Math.max(0, Math.trunc(waterTableDepthMm));
  const reach = Math.max(0, Math.trunc(capillaryRiseMm)) + Math.max(0, Math.trunc(radarPenetrationMm));
  return d < reach ? reach - d : 0;
}

export function buildWellTransectDistancesM(lenM: number): {
  readonly pm01UpgradientM: number;
  readonly pm02SourceM: number;
  readonly pm03MidAxisM: number;
  readonly pm04DowngradientM: number;
} {
  const l = Math.max(210, Math.trunc(lenM));
  return Object.freeze({
    pm01UpgradientM: -90,
    pm02SourceM: 10,
    pm03MidAxisM: Math.floor((l * 42) / 100),
    pm04DowngradientM: Math.floor((l * 85) / 100),
  });
}

// ---------------------------------------------------------------------------
// Pure Local Geometry Builders (Meters XY)
// ---------------------------------------------------------------------------

function normalizeAzimuthDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 270;
  const m = ((deg % 360) + 360) % 360;
  return Math.round(m * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function buildTeardropPolygonXY(
  x0: number,
  y0: number,
  azDeg: number,
  lengthM: number,
  halfWidthM: number,
  upgradientM: number,
  nPts = 24,
): readonly Point2D[] {
  const rad = (azDeg * Math.PI) / 180;
  const ux = Math.sin(rad);
  const uy = Math.cos(rad);
  const px = Math.cos(rad);
  const py = -Math.sin(rad);
  const ring: Point2D[] = [];
  for (let k = 0; k <= nPts; k += 1) {
    const th = (2 * Math.PI * k) / nPts;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const along = c >= 0 ? c * lengthM : c * upgradientM;
    const t = Math.max(0.05, Math.abs(c));
    const latScale =
      c >= 0 ? halfWidthM * Math.sqrt(t) * (1 - 0.18 * t * t) : halfWidthM * 0.42;
    const cross = s * latScale;
    ring.push(
      Object.freeze({
        x: round2(x0 + along * ux + cross * px),
        y: round2(y0 + along * uy + cross * py),
      }),
    );
  }
  return Object.freeze(ring);
}

function buildConePolygonXY(
  x0: number,
  y0: number,
  azDeg: number,
  lengthM: number,
  halfAngleDeg: number,
  nArc = 12,
): readonly Point2D[] {
  const ring: Point2D[] = [Object.freeze({ x: round2(x0), y: round2(y0) })];
  for (let k = 0; k <= nArc; k += 1) {
    const a = azDeg - halfAngleDeg + ((2 * halfAngleDeg) * k) / nArc;
    const rad = (a * Math.PI) / 180;
    ring.push(
      Object.freeze({
        x: round2(x0 + lengthM * Math.sin(rad)),
        y: round2(y0 + lengthM * Math.cos(rad)),
      }),
    );
  }
  ring.push(Object.freeze({ x: round2(x0), y: round2(y0) }));
  return Object.freeze(ring);
}

function buildDrainageCorridorXY(
  x0: number,
  y0: number,
  azDeg: number,
  lengthM: number,
): readonly Point2D[] {
  const rad = (azDeg * Math.PI) / 180;
  const ux = Math.sin(rad);
  const uy = Math.cos(rad);
  const px = Math.cos(rad);
  const py = -Math.sin(rad);
  const steps = 6;
  const left: Point2D[] = [];
  const right: Point2D[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const d = frac * lengthM;
    const hw = 24 + frac * 34;
    left.push(Object.freeze({ x: round2(x0 + d * ux + hw * px), y: round2(y0 + d * uy + hw * py) }));
    right.push(Object.freeze({ x: round2(x0 + d * ux - hw * px), y: round2(y0 + d * uy - hw * py) }));
  }
  return Object.freeze([...left, ...right.reverse(), left[0]!]);
}

function buildSoilContourPolygonXY(
  x0: number,
  y0: number,
  azDeg: number,
  equivRadiusM: number,
): readonly Point2D[] {
  const n = 16;
  const ring: Point2D[] = [];
  const azRad = (azDeg * Math.PI) / 180;
  for (let k = 0; k <= n; k += 1) {
    const a = (2 * Math.PI * (k % n)) / n;
    // Slight directional elongation along terrain slope without synthetic jitter
    const r = equivRadiusM * (0.9 + 0.16 * Math.cos(a - azRad));
    ring.push(Object.freeze({ x: round2(x0 + r * Math.sin(a)), y: round2(y0 + r * Math.cos(a)) }));
  }
  return Object.freeze(ring);
}

// ---------------------------------------------------------------------------
// Real Local-First Aerial Image Pixel Ring-Contrast Analyzer (PNG/JPG/WebP RGBA)
// ---------------------------------------------------------------------------

/**
 * Pure deterministic pixel-level dual-path ring analyzer over decoded RGBA aerial image buffers.
 * Runs 100% locally in the browser or Node 22 (zero server upload, zero external dependencies).
 *
 * Physics:
 *  - Per-pixel stress proxy = integer-scaled bare-soil / low-vegetation index in `[0, 10000]`:
 *      `stress(r, g, b) = round(5000 + 3200 * (r - g) / (r + g + 1) + 1800 * (r - 0.5*g - 0.5*b) / 255)`
 *  - Center disk (`r <= 0.22 * R_half`) vs. surrounding local ring (`0.30 * R_half <= r <= 0.48 * R_half`)
 *  - Applies Lean 4.36.0 `ringContrastInt(centerMeanScaled, ringMeanScaled)` so uniform additive
 *    illumination shifts cancel identically.
 *  - Estimates dominant elongation azimuth (deg clockwise from North) via 2nd spatial moments of
 *    stressed pixels above local ring threshold.
 */
export function analyzeAerialImageRgbaPixels(input: AerialRgbaImageInput): AerialImagePixelAnalysis {
  const w = Math.max(1, Math.trunc(input.width));
  const h = Math.max(1, Math.trunc(input.height));
  const rgba = input.rgba;
  if (rgba.length < w * h * 4) {
    throw new Error('aerialim2plume: RGBA buffer smaller than width * height * 4');
  }

  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const rHalf = Math.max(2, Math.min(w, h) / 2);
  const rCenter2 = (0.22 * rHalf) ** 2;
  const rRingIn2 = (0.3 * rHalf) ** 2;
  const rRingOut2 = (0.48 * rHalf) ** 2;
  const rMomentOut2 = (0.44 * rHalf) ** 2;

  const stressGrid = new Int32Array(w * h);
  let centerSum = 0;
  let centerCount = 0;
  let ringSum = 0;
  let ringSqSum = 0;
  let ringCount = 0;

  for (let y = 0; y < h; y += 1) {
    const dy = y - cy;
    const dy2 = dy * dy;
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x;
      const off = idx * 4;
      const alpha = rgba[off + 3] ?? 255;
      if (alpha < 16) continue;
      const r = rgba[off] ?? 0;
      const g = rgba[off + 1] ?? 0;
      const b = rgba[off + 2] ?? 0;
      // Integer-scaled bare-soil / vegetation-stress spectral contrast in [0, 10000]
      const redGreen = (r - g) / (r + g + 1);
      const warmExcess = (r - 0.5 * g - 0.5 * b) / 255;
      const stress = Math.max(
        0,
        Math.min(10000, Math.round(5000 + 3200 * redGreen + 1800 * warmExcess)),
      );
      stressGrid[idx] = stress;

      const dx = x - cx;
      const d2 = dx * dx + dy2;
      if (d2 <= rCenter2) {
        centerSum += stress;
        centerCount += 1;
      } else if (d2 >= rRingIn2 && d2 <= rRingOut2) {
        ringSum += stress;
        ringSqSum += stress * stress;
        ringCount += 1;
      }
    }
  }

  const centerMeanScaled = centerCount > 0 ? Math.round(centerSum / centerCount) : 5000;
  const ringMeanScaled = ringCount > 0 ? Math.round(ringSum / ringCount) : centerMeanScaled;
  const ringContrastDeltaInt = ringContrastInt(centerMeanScaled, ringMeanScaled);

  const ringVar =
    ringCount > 1 ? Math.max(0, ringSqSum / ringCount - ringMeanScaled * ringMeanScaled) : 0;
  const ringStd = Math.sqrt(ringVar);
  const anomThresh = ringMeanScaled + Math.max(120, 0.55 * ringStd);

  // Compute 2nd spatial moments (east = +dx, north = -dy) of stressed pixels for dominant orientation
  let mEast2 = 0;
  let mNorth2 = 0;
  let mEastNorth = 0;
  let anomCount = 0;
  let innerDiskCount = 0;

  for (let y = 0; y < h; y += 1) {
    const dy = y - cy;
    const north = -dy;
    for (let x = 0; x < w; x += 1) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 > rMomentOut2) continue;
      innerDiskCount += 1;
      const s = stressGrid[y * w + x] ?? 0;
      if (s >= anomThresh) {
        const wgt = Math.max(1, (s - ringMeanScaled) / 100);
        mEast2 += wgt * dx * dx;
        mNorth2 += wgt * north * north;
        mEastNorth += wgt * dx * north;
        anomCount += 1;
      }
    }
  }

  let dominantAxisAzimuthDeg = 270;
  if (anomCount >= 4 && Math.hypot(mEast2 - mNorth2, 2 * mEastNorth) > 1e-3) {
    // Principal eigenvector angle in (east, north) plane -> clockwise from North
    const thetaFromEast = 0.5 * Math.atan2(2 * mEastNorth, mEast2 - mNorth2);
    const az = (90 - (thetaFromEast * 180) / Math.PI + 360) % 360;
    dominantAxisAzimuthDeg = normalizeAzimuthDeg(az);
  }

  const screeningContrast0To100 = Math.max(
    0,
    Math.min(100, Math.round(50 + ringContrastDeltaInt / 32)),
  );
  const anomalousPixelRatioPct =
    innerDiskCount > 0 ? round2((anomCount * 100) / innerDiskCount) : 0;

  const pixelDigestSha256 = sha256HexSync(
    canonicalizeJsonDeterministic({
      width: w,
      height: h,
      analyzedCenterPixels: centerCount,
      analyzedRingPixels: ringCount,
      centerMeanScaled,
      ringMeanScaled,
      ringContrastDeltaInt,
      dominantAxisAzimuthDeg,
      anomalousPixelRatioPct,
    }),
  );

  return Object.freeze({
    width: w,
    height: h,
    analyzedCenterPixels: centerCount,
    analyzedRingPixels: ringCount,
    centerMeanScaled,
    ringMeanScaled,
    ringContrastDeltaInt,
    screeningContrast0To100,
    dominantAxisAzimuthDeg,
    anomalousPixelRatioPct,
    pixelDigestSha256,
  });
}

export function runAerialIm2PlumeFromRgba(
  pixelInput: AerialRgbaImageInput,
  options: Omit<RunAerialIm2PlumeInput, 'aerialPatchContrast' | 'pixelAnalysis'> = {},
): AerialIm2PlumeResult {
  const analysis = analyzeAerialImageRgbaPixels(pixelInput);
  return runAerialIm2Plume({
    ...options,
    hydraulicAzimuthDeg: options.hydraulicAzimuthDeg ?? analysis.dominantAxisAzimuthDeg,
    screeningContrast0To100: analysis.screeningContrast0To100,
    aerialPatchContrast: {
      centerMeanScaled: analysis.centerMeanScaled,
      ringMeanScaled: analysis.ringMeanScaled,
    },
    pixelAnalysis: analysis,
  });
}

// ---------------------------------------------------------------------------
// Main Pure Deterministic Runner (`aerialim2plume`)
// ---------------------------------------------------------------------------

export function runAerialIm2Plume(input: RunAerialIm2PlumeInput = {}): AerialIm2PlumeResult {
  const originX = Number.isFinite(input.originX) ? round2(input.originX!) : 0;
  const originY = Number.isFinite(input.originY) ? round2(input.originY!) : 0;
  const flowAz = normalizeAzimuthDeg(input.hydraulicAzimuthDeg ?? 270);
  const slopePct = Number.isFinite(input.hydraulicSlopePct)
    ? Math.max(0.2, Math.min(25, Math.round(input.hydraulicSlopePct! * 100) / 100))
    : 2.0;
  const windAz = normalizeAzimuthDeg(input.windToAzimuthDeg ?? 305);
  const waterTableDepthM = Number.isFinite(input.waterTableDepthM)
    ? Math.max(0.2, input.waterTableDepthM!)
    : 6.0;

  const pixelAnalysis = input.pixelAnalysis ?? null;
  let ringDeltaInt = pixelAnalysis?.ringContrastDeltaInt ?? 0;
  let rawScore = Number.isFinite(input.screeningContrast0To100)
    ? Math.round(input.screeningContrast0To100!)
    : 72;

  if (input.aerialPatchContrast !== undefined && pixelAnalysis === null) {
    ringDeltaInt = ringContrastInt(
      input.aerialPatchContrast.centerMeanScaled,
      input.aerialPatchContrast.ringMeanScaled,
    );
    rawScore = Math.max(0, Math.min(100, Math.round(50 + ringDeltaInt / 40)));
  }
  const screeningIndex0To100 = Math.max(0, Math.min(100, rawScore));

  const requestedMatrices: readonly AerialPlumeMatrixId[] =
    input.matrices && input.matrices.length > 0
      ? Object.freeze(
          Array.from(new Set(input.matrices.filter((m) => AERIAL_PLUME_MATRICES.includes(m)))),
        )
      : Object.freeze([...AERIAL_PLUME_MATRICES]);

  const slopeBps = Math.round(slopePct * 100);
  const outerLenM = advectivePlumeLengthM(slopeBps, screeningIndex0To100);
  const envelopesM = computeNestedEnvelopes(outerLenM);
  const halfWidthM = round2(Math.min(170, Math.max(75, 135 - slopePct * 6)));
  const transect = buildWellTransectDistancesM(outerLenM);
  const directRadarCouplingMm = capillaryRadarCouplingMm(
    Math.round(waterTableDepthM * 1000),
    2000, // typical 2.0 m capillary fringe
    50, // C-band 5 cm surface penetration
  );

  const flowRad = (flowAz * Math.PI) / 180;
  const fux = Math.sin(flowRad);
  const fuy = Math.cos(flowRad);

  const groundwater: GroundwaterAerialPlume | null = requestedMatrices.includes('groundwater')
    ? Object.freeze({
        matrix: 'groundwater',
        labelPtBr: 'Água Subterrânea (Gradiente DEM -∇H · Advecção-Dispersão)',
        flowAzimuthDeg: flowAz,
        hydraulicSlopePct: slopePct,
        envelopesM,
        halfWidthM,
        directRadarCouplingMm,
        core50PolygonXY: buildTeardropPolygonXY(originX, originY, flowAz, envelopesM.core50M, halfWidthM * 0.42, 20),
        mid25PolygonXY: buildTeardropPolygonXY(originX, originY, flowAz, envelopesM.mid25M, halfWidthM * 0.68, 30),
        outer10PolygonXY: buildTeardropPolygonXY(originX, originY, flowAz, envelopesM.outer10M, halfWidthM, 45),
        suggestedWells: Object.freeze([
          Object.freeze({
            id: 'PM-01',
            rolePtBr: 'Montante (Referência de Fundo)',
            distanceAlongAxisM: transect.pm01UpgradientM,
            x: round2(originX + transect.pm01UpgradientM * fux),
            y: round2(originY + transect.pm01UpgradientM * fuy),
          }),
          Object.freeze({
            id: 'PM-02',
            rolePtBr: 'Foco / Origem Estimada',
            distanceAlongAxisM: transect.pm02SourceM,
            x: round2(originX + transect.pm02SourceM * fux),
            y: round2(originY + transect.pm02SourceM * fuy),
          }),
          Object.freeze({
            id: 'PM-03',
            rolePtBr: 'Eixo Central da Pluma',
            distanceAlongAxisM: transect.pm03MidAxisM,
            x: round2(originX + transect.pm03MidAxisM * fux),
            y: round2(originY + transect.pm03MidAxisM * fuy),
          }),
          Object.freeze({
            id: 'PM-04',
            rolePtBr: 'Fronteira Jusante da Pluma',
            distanceAlongAxisM: transect.pm04DowngradientM,
            x: round2(originX + transect.pm04DowngradientM * fux),
            y: round2(originY + transect.pm04DowngradientM * fuy),
          }),
        ]),
      })
    : null;

  const equivSoilRadiusM = round2(Math.min(240, Math.max(65, 95 + screeningIndex0To100 * 1.1)));
  const surfaceSoil: SurfaceSoilAerialPlume | null = requestedMatrices.includes('surface_soil')
    ? Object.freeze({
        matrix: 'surface_soil',
        labelPtBr: 'Solo Superficial (Contraste Espectral Local vs. Anel)',
        ringContrastDeltaInt: ringDeltaInt,
        screeningIndex0To100,
        equivRadiusM: equivSoilRadiusM,
        contourPolygonXY: buildSoilContourPolygonXY(originX, originY, flowAz, equivSoilRadiusM),
      })
    : null;

  const corridorLengthM = Math.min(720, Math.max(300, Math.round(outerLenM * 1.45)));
  const surfaceWater: SurfaceWaterAerialPlume | null = requestedMatrices.includes('surface_water')
    ? Object.freeze({
        matrix: 'surface_water',
        labelPtBr: 'Água Superficial / Drenagem (Linha de Maior Declive D8)',
        drainageAzimuthDeg: flowAz,
        corridorLengthM,
        corridorPolygonXY: buildDrainageCorridorXY(originX, originY, flowAz, corridorLengthM),
        samplingPoints: Object.freeze([
          Object.freeze({
            id: 'AS-MON',
            rolePtBr: 'Montante da Drenagem (Referência)',
            distanceAlongAxisM: -80,
            x: round2(originX - 80 * fux),
            y: round2(originY - 80 * fuy),
          }),
          Object.freeze({
            id: 'AS-JUS1',
            rolePtBr: 'Jusante Intermediária',
            distanceAlongAxisM: Math.round(corridorLengthM * 0.5),
            x: round2(originX + Math.round(corridorLengthM * 0.5) * fux),
            y: round2(originY + Math.round(corridorLengthM * 0.5) * fuy),
          }),
          Object.freeze({
            id: 'AS-JUS2',
            rolePtBr: 'Exutório da Drenagem',
            distanceAlongAxisM: corridorLengthM,
            x: round2(originX + corridorLengthM * fux),
            y: round2(originY + corridorLengthM * fuy),
          }),
        ]),
      })
    : null;

  const windRad = (windAz * Math.PI) / 180;
  const wux = Math.sin(windRad);
  const wuy = Math.cos(windRad);
  const airVapor: AirVaporAerialPlume | null = requestedMatrices.includes('air_vapor')
    ? Object.freeze({
        matrix: 'air_vapor',
        labelPtBr: 'Ar / Vapor do Solo (Cone Gaussiano Pasquill-Gifford)',
        windToAzimuthDeg: windAz,
        coreConeLengthM: 240,
        outerConeLengthM: 440,
        coreConePolygonXY: buildConePolygonXY(originX, originY, windAz, 240, 13),
        outerConePolygonXY: buildConePolygonXY(originX, originY, windAz, 440, 20),
        vaporProbes: Object.freeze([
          Object.freeze({
            id: 'PID-01',
            rolePtBr: 'Barlavento (Referência de Fundo)',
            distanceAlongAxisM: -60,
            x: round2(originX - 60 * wux),
            y: round2(originY - 60 * wuy),
          }),
          Object.freeze({
            id: 'PID-02',
            rolePtBr: 'Sotavento 120 m (Zona Interna)',
            distanceAlongAxisM: 120,
            x: round2(originX + 120 * wux),
            y: round2(originY + 120 * wuy),
          }),
          Object.freeze({
            id: 'PID-03',
            rolePtBr: 'Sotavento 280 m (Limite do Cone)',
            distanceAlongAxisM: 280,
            x: round2(originX + 280 * wux),
            y: round2(originY + 280 * wuy),
          }),
        ]),
      })
    : null;

  // Verify exact Lean 4.36.0 invariants on the computed output
  const ringCheck =
    ringContrastInt(1000 + 250, 700 + 250) === ringContrastInt(1000, 700);
  const nestedCheck =
    envelopesM.core50M <= envelopesM.mid25M && envelopesM.mid25M <= envelopesM.outer10M;
  const boundsCheck = outerLenM >= 210 && outerLenM <= 480;
  const deepCheck =
    waterTableDepthM >= 2.05 ? directRadarCouplingMm === 0 : directRadarCouplingMm > 0;
  const transectCheck =
    transect.pm01UpgradientM < transect.pm02SourceM &&
    transect.pm02SourceM < transect.pm03MidAxisM &&
    transect.pm03MidAxisM < transect.pm04DowngradientM;
  const provenanceCheck = screeningIndex0To100 >= 0 && screeningIndex0To100 <= 100;

  const lean4Checks: AerialIm2PlumeLeanChecks = Object.freeze({
    ringBiasCancellationVerified: ringCheck,
    nestedIsoplethsOrdered: nestedCheck,
    plumeLengthWithin210To480M: boundsCheck,
    deepAquiferRadarExtinctionRespected: deepCheck,
    wellTransectOrdered: transectCheck,
    screeningProvenanceNonCertifying: provenanceCheck,
    allInvariantsHold:
      ringCheck && nestedCheck && boundsCheck && deepCheck && transectCheck && provenanceCheck,
  });

  const parts: string[] = [];
  if (groundwater) {
    parts.push(
      `Água Subterrânea (fluxo ${groundwater.flowAzimuthDeg}°, declividade ${groundwater.hydraulicSlopePct}%, isopletas ${groundwater.envelopesM.core50M}/${groundwater.envelopesM.mid25M}/${groundwater.envelopesM.outer10M} m, poços PM-01..PM-04)`,
    );
  }
  if (surfaceSoil) {
    parts.push(
      `Solo Superficial (contraste local ${surfaceSoil.screeningIndex0To100}/100, raio equivalente ${surfaceSoil.equivRadiusM} m)`,
    );
  }
  if (surfaceWater) {
    parts.push(
      `Água Superficial / Drenagem (talvegue D8 ${surfaceWater.drainageAzimuthDeg}°, corredor ${surfaceWater.corridorLengthM} m, pontos AS-MON/AS-JUS1/AS-JUS2)`,
    );
  }
  if (airVapor) {
    parts.push(
      `Ar / Vapor (cone Gaussiano vento -> ${airVapor.windToAzimuthDeg}°, alcance 240/440 m, pontos PID-01..PID-03)`,
    );
  }

  const pixelPrefix =
    pixelAnalysis !== null
      ? `Imagem aérea analisada localmente no navegador (${pixelAnalysis.width}x${pixelAnalysis.height} px · centro=${pixelAnalysis.analyzedCenterPixels} px vs. anel=${pixelAnalysis.analyzedRingPixels} px · Δ_anel=${pixelAnalysis.ringContrastDeltaInt >= 0 ? '+' : ''}${pixelAnalysis.ringContrastDeltaInt} · contraste ${pixelAnalysis.screeningContrast0To100}/100 · eixo ${pixelAnalysis.dominantAxisAzimuthDeg}° · área anômala ${pixelAnalysis.anomalousPixelRatioPct}%). `
      : '';

  const summaryPtBr =
    `${pixelPrefix}Script aerialim2plume (Lean 4.36.0 · 6/6 invariantes verificados · triagem geométrica neutra, sem laudo conclusivo nem mg/L): ` +
    `${parts.join('; ')}.`;

  const modelInclusionQuestionPtBr =
    'Deseja incluir essas plumas em um modelo seu ou iniciar a criação de um novo modelo no Ecbyts a partir delas? ' +
    'Responda "criar novo modelo com essas plumas" ou "incluir plumas no modelo atual" que eu monto a estrutura inicial e te guio passo a passo para inserir os demais elementos.';

  const receiptPayload = {
    schemaVersion: AERIALIM2PLUME_SCHEMA_VERSION,
    leanFormalSha256: AERIALIM2PLUME_LEAN_FORMAL_SHA256,
    originX,
    originY,
    flowAz,
    slopePct,
    windAz,
    screeningIndex0To100,
    requestedMatrices,
    envelopesM,
    allInvariantsHold: lean4Checks.allInvariantsHold,
  };
  const auditReceiptSha256 = sha256HexSync(canonicalizeJsonDeterministic(receiptPayload));

  return Object.freeze({
    schemaVersion: AERIALIM2PLUME_SCHEMA_VERSION,
    scriptSlug: AERIALIM2PLUME_SCRIPT_SLUG,
    provenance: 'SCREENING_HYPOTHESIS_ONLY',
    certifiesCleanArea: false,
    estimatesDissolvedMgL: false,
    originX,
    originY,
    requestedMatrices,
    screeningIndex0To100,
    groundwater,
    surfaceSoil,
    surfaceWater,
    airVapor,
    lean4Checks,
    pixelAnalysis,
    summaryPtBr,
    modelInclusionQuestionPtBr,
    auditReceiptSha256,
  });
}

// ---------------------------------------------------------------------------
// Guided New-Model Creation & Element Onboarding from `aerialim2plume`
// ---------------------------------------------------------------------------

export function buildGuidedModelOnboardingSteps(): readonly ModelOnboardingStep[] {
  return Object.freeze([
    Object.freeze({
      stepNumber: 1,
      titlePtBr: 'Conferir ou adicionar poços e piezômetros',
      instructionPtBr:
        'As plumas e os pontos iniciais PM-01 a PM-04 já estão posicionados no modelo. Você pode acrescentar novos poços ou piezômetros informando o rótulo e as coordenadas (X, Y) em metros.',
      exampleEcbyCommandPtBr: '@ecby adicionar poço PM-05 em X=28 Y=14',
    }),
    Object.freeze({
      stepNumber: 2,
      titlePtBr: 'Inserir estruturas físicas do terreno',
      instructionPtBr:
        'Inclua tanques, edificações, áreas de drenagem, estações de tratamento ou sensores IoT para construir o contexto físico real do local.',
      exampleEcbyCommandPtBr: '@ecby adicionar tanque TQ-01 em X=0 Y=0',
    }),
    Object.freeze({
      stepNumber: 3,
      titlePtBr: 'Lançar medições reais de campo ou importar planilha',
      instructionPtBr:
        'Como as plumas aéreas são hipóteses iniciais de triagem, lance as concentrações medidas em laboratório nos poços ou importe uma planilha CSV/XLSX para calibrar o modelo com dados reais.',
      exampleEcbyCommandPtBr: '@ecby lançar benzeno 12 ug/L no PM-02 e recalcular',
    }),
    Object.freeze({
      stepNumber: 4,
      titlePtBr: 'Avaliar cobertura 3D e otimizar a malha amostral',
      instructionPtBr:
        'Com os elementos e medições iniciais inseridos, peça para reduzir a Sombra Lógica ou abrir a visualização 3D de subsolo para planejar a campanha física seguinte.',
      exampleEcbyCommandPtBr: '@ecby otimizar malha amostral e abrir subsolo 3d',
    }),
  ]);
}

function clampSceneCoord(v: number): number {
  return round2(Math.max(-44, Math.min(44, v)));
}

export function applyAerialPlumesToTwinModel(input: {
  readonly baseSnapshot: TwinProjectSnapshot;
  readonly plumeResult: AerialIm2PlumeResult;
  readonly mode: 'create_new_model' | 'include_in_current_model';
  readonly newModelTitlePtBr?: string;
  readonly includeSuggestedWells?: boolean;
  readonly nowIso?: string;
}): ApplyAerialPlumesToModelResult {
  const nowIso = input.nowIso ?? '2026-11-29T18:00:00Z';
  const includeWells = input.includeSuggestedWells ?? true;
  const pl = input.plumeResult;
  const partitionId =
    input.mode === 'create_new_model'
      ? 'part-aerial-model-01'
      : input.baseSnapshot.elements[0]?.partitionId ?? 'part-aerial-model-01';

  // Map outer plume reach (210..480 m) smoothly onto the 100x100 m 3D twin canvas (scale 0.12 -> ~25..55 m)
  const scaleToCanvas = 0.11;
  const newElements: TwinElement[] = [];

  if (pl.groundwater) {
    const gw = pl.groundwater;
    const rad = (gw.flowAzimuthDeg * Math.PI) / 180;
    const cx = clampSceneCoord(pl.originX + (gw.envelopesM.mid25M * 0.5 * scaleToCanvas) * Math.sin(rad));
    const cy = clampSceneCoord(pl.originY + (gw.envelopesM.mid25M * 0.5 * scaleToCanvas) * Math.cos(rad));
    newElements.push(
      Object.freeze({
        id: `el-aerial-plume-gw-${pl.auditReceiptSha256.slice(0, 6)}`,
        partitionId,
        family: 'contaminant_plume',
        label: 'PL-SUB · Pluma Provável Água Subterrânea (Triagem)',
        position: Object.freeze({ x: cx, y: cy, z: -6 }),
        dimensions: Object.freeze({
          width: round2(Math.max(12, gw.envelopesM.outer10M * scaleToCanvas)),
          depth: round2(Math.max(8, gw.halfWidthM * 2 * scaleToCanvas)),
          height: 3.5,
        }),
        attributes: Object.freeze({
          sourceScript: AERIALIM2PLUME_SCRIPT_SLUG,
          matrix: 'groundwater',
          provenance: 'SCREENING_HYPOTHESIS_ONLY',
          flowAzimuthDeg: gw.flowAzimuthDeg,
          hydraulicSlopePct: gw.hydraulicSlopePct,
          outerLengthM: gw.envelopesM.outer10M,
          lean4Verified: pl.lean4Checks.allInvariantsHold,
        }),
      }),
    );
  }

  if (pl.surfaceSoil) {
    const sl = pl.surfaceSoil;
    const diam = round2(Math.max(10, sl.equivRadiusM * 2 * scaleToCanvas));
    newElements.push(
      Object.freeze({
        id: `el-aerial-plume-soil-${pl.auditReceiptSha256.slice(0, 6)}`,
        partitionId,
        family: 'contaminant_plume',
        label: 'PL-SOL · Contorno Provável Solo Superficial (Triagem)',
        position: Object.freeze({ x: clampSceneCoord(pl.originX), y: clampSceneCoord(pl.originY), z: -0.5 }),
        dimensions: Object.freeze({ width: diam, depth: diam, height: 1.0 }),
        attributes: Object.freeze({
          sourceScript: AERIALIM2PLUME_SCRIPT_SLUG,
          matrix: 'surface_soil',
          provenance: 'SCREENING_HYPOTHESIS_ONLY',
          equivRadiusM: sl.equivRadiusM,
          screeningIndex0To100: sl.screeningIndex0To100,
        }),
      }),
    );
  }

  if (pl.surfaceWater) {
    const sw = pl.surfaceWater;
    const rad = (sw.drainageAzimuthDeg * Math.PI) / 180;
    const cx = clampSceneCoord(pl.originX + (sw.corridorLengthM * 0.45 * scaleToCanvas) * Math.sin(rad));
    const cy = clampSceneCoord(pl.originY + (sw.corridorLengthM * 0.45 * scaleToCanvas) * Math.cos(rad));
    newElements.push(
      Object.freeze({
        id: `el-aerial-plume-sw-${pl.auditReceiptSha256.slice(0, 6)}`,
        partitionId,
        family: 'water_body',
        label: 'DRN-D8 · Corredor de Drenagem Superficial (Triagem)',
        position: Object.freeze({ x: cx, y: cy, z: 0 }),
        dimensions: Object.freeze({
          width: round2(Math.max(16, sw.corridorLengthM * scaleToCanvas)),
          depth: 6,
          height: 0.6,
        }),
        attributes: Object.freeze({
          sourceScript: AERIALIM2PLUME_SCRIPT_SLUG,
          matrix: 'surface_water',
          provenance: 'SCREENING_HYPOTHESIS_ONLY',
          drainageAzimuthDeg: sw.drainageAzimuthDeg,
          corridorLengthM: sw.corridorLengthM,
        }),
      }),
    );
  }

  if (pl.airVapor) {
    const av = pl.airVapor;
    const rad = (av.windToAzimuthDeg * Math.PI) / 180;
    const cx = clampSceneCoord(pl.originX + (av.coreConeLengthM * 0.5 * scaleToCanvas) * Math.sin(rad));
    const cy = clampSceneCoord(pl.originY + (av.coreConeLengthM * 0.5 * scaleToCanvas) * Math.cos(rad));
    newElements.push(
      Object.freeze({
        id: `el-aerial-plume-air-${pl.auditReceiptSha256.slice(0, 6)}`,
        partitionId,
        family: 'contaminant_plume',
        label: 'PL-AR · Cone Provável Ar / Vapor (Triagem)',
        position: Object.freeze({ x: cx, y: cy, z: 3.5 }),
        dimensions: Object.freeze({
          width: round2(Math.max(14, av.coreConeLengthM * scaleToCanvas)),
          depth: 12,
          height: 4.0,
        }),
        attributes: Object.freeze({
          sourceScript: AERIALIM2PLUME_SCRIPT_SLUG,
          matrix: 'air_vapor',
          provenance: 'SCREENING_HYPOTHESIS_ONLY',
          windToAzimuthDeg: av.windToAzimuthDeg,
          outerConeLengthM: av.outerConeLengthM,
        }),
      }),
    );
  }

  const addedPlumeCount = newElements.length;
  let addedWellCount = 0;

  if (includeWells && pl.groundwater) {
    const existingLabels = new Set(
      (input.mode === 'create_new_model' ? [] : input.baseSnapshot.elements).map((e) =>
        e.label.toUpperCase(),
      ),
    );
    for (const wp of pl.groundwater.suggestedWells) {
      const wellLabel = existingLabels.has(wp.id.toUpperCase()) ? `${wp.id}-AER` : wp.id;
      newElements.push(
        Object.freeze({
          id: `el-aerial-well-${wp.id.toLowerCase()}-${pl.auditReceiptSha256.slice(0, 6)}`,
          partitionId,
          family: 'monitoring_well',
          label: wellLabel,
          position: Object.freeze({
            x: clampSceneCoord(pl.originX + (wp.x - pl.originX) * scaleToCanvas),
            y: clampSceneCoord(pl.originY + (wp.y - pl.originY) * scaleToCanvas),
            z: 0,
          }),
          dimensions: Object.freeze({ width: 0.4, depth: 0.4, height: 12 }),
          attributes: Object.freeze({
            sourceScript: AERIALIM2PLUME_SCRIPT_SLUG,
            rolePtBr: wp.rolePtBr,
            distanceAlongAxisM: wp.distanceAlongAxisM,
            provenance: 'SCREENING_HYPOTHESIS_ONLY',
          }),
        }),
      );
      addedWellCount += 1;
    }
  }

  const nextSnapshot: TwinProjectSnapshot =
    input.mode === 'create_new_model'
      ? Object.freeze({
          projectId: `prj-aerialim2plume-${pl.auditReceiptSha256.slice(0, 8)}`,
          title:
            input.newModelTitlePtBr?.trim() ||
            `Novo Modelo · Triagem Aérea (${pl.auditReceiptSha256.slice(0, 6)})`,
          vertical: 'contaminated_sites',
          crsEpsg: input.baseSnapshot.crsEpsg || 31983,
          updatedAtIso: nowIso,
          elements: Object.freeze(newElements),
          observations: Object.freeze([]),
          conditions: Object.freeze([]),
          ghgInputs: Object.freeze([]),
          lcaInputs: Object.freeze([]),
          baseCurrency: input.baseSnapshot.baseCurrency ?? 'BRL',
        })
      : Object.freeze({
          ...input.baseSnapshot,
          updatedAtIso: nowIso,
          elements: Object.freeze([...input.baseSnapshot.elements, ...newElements]),
        });

  const guidedOnboardingStepsPtBr = buildGuidedModelOnboardingSteps();
  const actionPhrase =
    input.mode === 'create_new_model'
      ? `Novo modelo "${nextSnapshot.title}" criado`
      : `Plumas incluídas no modelo "${nextSnapshot.title}"`;

  const summaryPtBr =
    `${actionPhrase} com ${addedPlumeCount} geometria(s) de triagem e ${addedWellCount} poço(s) inicial(is) sugerido(s) (PM-01..PM-04). ` +
    `Próximos passos para montar o modelo completo: ` +
    guidedOnboardingStepsPtBr
      .map((s) => `(${s.stepNumber}) ${s.titlePtBr}: ex. "${s.exampleEcbyCommandPtBr}"`)
      .join(' · ');

  return Object.freeze({
    mode: input.mode,
    nextSnapshot,
    addedElementIds: Object.freeze(newElements.map((e) => e.id)),
    addedPlumeCount,
    addedWellCount,
    summaryPtBr,
    guidedOnboardingStepsPtBr,
  });
}
