// AGPL-3.0-only — Clean-room UX Triad Quality Engine: Friendliness 5D, Minimalism 7D, OAT ±50% Sensitivity & UI Clutter Scanner.

/**
 * Deterministic UX Triad evaluation engine for ecbyts-zero:
 *  - Friendliness 5D (non-compensatory weighted geometric mean, 0-100)
 *  - Minimalism 7D (non-compensatory weighted geometric mean, 0-100)
 *  - Strict non-compensatory floor cap when any single dimension falls below 50
 *  - One-At-a-Time (OAT) ±50% weight perturbation sensitivity verifier
 *  - Static UI Clutter, Duplication, Raw-Tag & Normative Vocabulary Scanner
 *
 * Pure browser- and Node 22-compatible TypeScript with zero `node:*` or `window.*` dependencies.
 */

import {
  scanEu2024825VagueGreenClaims,
  scanForbiddenVocabulary,
} from './vocabularyGuardCore.ts';

export const FRIENDLINESS_5D_DIMENSIONS = [
  'firstScreenClarity',
  'zeroFrictionOnboarding',
  'plainLanguageMicrocopy',
  'errorRecoveryAndUndo',
  'accessibilityAndMultiConsole',
] as const;

export type Friendliness5DDimensionId = (typeof FRIENDLINESS_5D_DIMENSIONS)[number];

export const MINIMALISM_7D_DIMENSIONS = [
  'viewportDominanceRatio',
  'topBarControlRestraint',
  'badgeDuplicationPenalty',
  'stackedSectionDiscipline',
  'zeroClutterDeadSpace',
  'progressiveDisclosureScore',
  'bootBundleLeanScore',
] as const;

export type Minimalism7DDimensionId = (typeof MINIMALISM_7D_DIMENSIONS)[number];

export type UxTriadDimensionId = Friendliness5DDimensionId | Minimalism7DDimensionId;

export type UxTriadGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export const UX_TRIAD_FLOOR_THRESHOLD = 50;
export const UX_TRIAD_FLOOR_CAP_MAX = 59;
export const UX_TRIAD_FLOOR_CAP_MARGIN = 10;
export const UX_TRIAD_DEFAULT_OAT_PERTURBATION = 0.5;
export const UX_TRIAD_DEFAULT_OAT_MAX_SPREAD = 8;
export const UX_TRIAD_DEFAULT_PASS_THRESHOLD = 75;
export const UX_TRIAD_MIN_VIEWPORT_DOMINANCE_PCT = 60;
export const UX_TRIAD_DEFAULT_TOPBAR_CONTROL_BUDGET = 7;
export const UX_TRIAD_DEFAULT_MAX_EXPANDED_SECTIONS = 4;
export const UX_TRIAD_TARGET_BOOT_BUNDLE_KIB = 45;
export const UX_TRIAD_HARD_BOOT_BUNDLE_KIB = 50;

export const FRIENDLINESS_5D_LABELS_PT_BR: Readonly<Record<Friendliness5DDimensionId, string>> =
  Object.freeze({
    firstScreenClarity: 'Clareza da Primeira Tela e Ação Principal',
    zeroFrictionOnboarding: 'Entrada sem Atrito e Primeiro 3D Guiado',
    plainLanguageMicrocopy: 'Português Claro sem Jargão ou Códigos Internos',
    errorRecoveryAndUndo: 'Recuperação Segura, Lixeira e Desfazer',
    accessibilityAndMultiConsole: 'Acessibilidade, Atalhos e Uso em Qualquer Tela',
  });

export const MINIMALISM_7D_LABELS_PT_BR: Readonly<Record<Minimalism7DDimensionId, string>> =
  Object.freeze({
    viewportDominanceRatio: 'Protagonismo do Palco 3D (>= 60%)',
    topBarControlRestraint: 'Sobriedade de Controles no Topo',
    badgeDuplicationPenalty: 'Ausência de Selos e Indicadores Repetidos',
    stackedSectionDiscipline: 'Disciplina de Seções Empilhadas (<= 4)',
    zeroClutterDeadSpace: 'Equilíbrio de Espaço sem Vazios ou Cortes',
    progressiveDisclosureScore: 'Divulgação Progressiva de Ferramentas Avançadas',
    bootBundleLeanScore: 'Leveza do Pacote Inicial (<= 45 KiB, sem 3D ansioso)',
  });

export type Friendliness5DScores = Readonly<Record<Friendliness5DDimensionId, number>>;
export type Minimalism7DScores = Readonly<Record<Minimalism7DDimensionId, number>>;

export interface NonCompensatoryGeometricResult<TDim extends string> {
  readonly score0To100: number;
  readonly rawGeometricMean0To100: number;
  readonly grade: UxTriadGrade;
  readonly floorCapApplied: boolean;
  readonly floorCapLimit: number | null;
  readonly minDimension: TDim;
  readonly minDimensionScore: number;
  readonly breachedDimensions: readonly TDim[];
  readonly normalizedWeights: Readonly<Record<TDim, number>>;
  readonly sanitizedScores: Readonly<Record<TDim, number>>;
}

export interface Friendliness5DTelemetryInput {
  readonly hasClearPrimaryCta: boolean;
  readonly immediateValueHeadlineClear: boolean;
  readonly jargonWallOnFirstScreen: boolean;
  readonly timeToFirst3dMs: number;
  readonly hasGuidedPresetReady: boolean;
  readonly hasDirectDropZone: boolean;
  readonly rawInternalTagHits: number;
  readonly untranslatedAcronymHits: number;
  readonly forbiddenVocabularyHits: number;
  readonly hasSoftDeleteTrash: boolean;
  readonly hasOneClickUndo: boolean;
  readonly nonBlamingErrorGuidance0To100: number;
  readonly keyboardShortcutsAvailable: number;
  readonly wcagContrastPass: boolean;
  readonly minMobileTapTargetPx: number;
  readonly hasHorizontalOverflow: boolean;
}

export interface Minimalism7DTelemetryInput {
  readonly viewportSharePct: number;
  readonly visibleTopBarControls: number;
  readonly topBarControlBudget?: number;
  readonly duplicateBadgePairsCount: number;
  readonly simultaneousExpandedSections: number;
  readonly maxExpandedSectionsBudget?: number;
  readonly emptyVerticalVoidPct: number;
  readonly clippedSidebarsCount: number;
  readonly heavyToolsBehindSubTabsOrLibraryPct: number;
  readonly mainBundleGzipKiB: number;
  readonly eagerThreeInInitialBundle: boolean;
}

export interface Friendliness5DReport
  extends NonCompensatoryGeometricResult<Friendliness5DDimensionId> {
  readonly pillar: 'friendliness_5d';
  readonly dimensionLabelsPtBr: Readonly<Record<Friendliness5DDimensionId, string>>;
}

export interface Minimalism7DReport
  extends NonCompensatoryGeometricResult<Minimalism7DDimensionId> {
  readonly pillar: 'minimalism_7d';
  readonly dimensionLabelsPtBr: Readonly<Record<Minimalism7DDimensionId, string>>;
}

export interface UxTriadEvaluationInput {
  readonly friendliness: Friendliness5DScores;
  readonly minimalism: Minimalism7DScores;
  readonly beautyScore0To100?: number;
  readonly friendlinessWeights?: Partial<Record<Friendliness5DDimensionId, number>>;
  readonly minimalismWeights?: Partial<Record<Minimalism7DDimensionId, number>>;
}

export interface UxTriadReport {
  readonly overallTriad0To100: number;
  readonly rawTriadGeometricMean0To100: number;
  readonly grade: UxTriadGrade;
  readonly floorCapApplied: boolean;
  readonly floorCapLimit: number | null;
  readonly beautyScore0To100: number | null;
  readonly friendliness: Friendliness5DReport;
  readonly minimalism: Minimalism7DReport;
  readonly weakestPillar: 'beauty' | 'friendliness_5d' | 'minimalism_7d';
  readonly blockingFindingsPtBr: readonly string[];
}

export interface OatPerturbationScenario<TDim extends string> {
  readonly dimension: TDim;
  readonly direction: 'minus_50pct' | 'plus_50pct';
  readonly weightFactor: number;
  readonly perturbedWeight: number;
  readonly score0To100: number;
  readonly deltaFromBaseline: number;
}

export interface OatSensitivitySummary<TDim extends string> {
  readonly baselineScore: number;
  readonly minScore: number;
  readonly maxScore: number;
  readonly spread: number;
  readonly passThreshold: number;
  readonly maxAllowedSpread: number;
  readonly robustPass: boolean;
  readonly mostSensitiveDimension: TDim;
  readonly maxSingleDimensionSwing: number;
  readonly scenarios: readonly OatPerturbationScenario<TDim>[];
}

export interface UxTriadOatSensitivityInput {
  readonly friendliness: Friendliness5DScores;
  readonly minimalism: Minimalism7DScores;
  readonly beautyScore0To100?: number;
  readonly friendlinessWeights?: Partial<Record<Friendliness5DDimensionId, number>>;
  readonly minimalismWeights?: Partial<Record<Minimalism7DDimensionId, number>>;
  readonly perturbationRatio?: number;
  readonly passThreshold?: number;
  readonly maxAllowedSpread?: number;
}

export interface UxTriadOatSensitivityReport {
  readonly perturbationRatio: number;
  readonly passThreshold: number;
  readonly maxAllowedSpread: number;
  readonly baselineTriadScore: number;
  readonly minScore: number;
  readonly maxScore: number;
  readonly spread: number;
  readonly robustPass: boolean;
  readonly mostSensitiveDimension: UxTriadDimensionId;
  readonly friendlinessOat: OatSensitivitySummary<Friendliness5DDimensionId>;
  readonly minimalismOat: OatSensitivitySummary<Minimalism7DDimensionId>;
  readonly triadScenarios: readonly OatPerturbationScenario<UxTriadDimensionId>[];
}

export type UiClutterFindingCode =
  | 'RAW_INTERNAL_TAG'
  | 'DUPLICATE_CONSECUTIVE_BADGE'
  | 'DUPLICATE_REPEATED_BADGE'
  | 'FORBIDDEN_VOCABULARY'
  | 'VAGUE_GREEN_CLAIM'
  | 'OVERSIZED_SECTION_STACK'
  | 'TOPBAR_CONTROL_OVERFLOW'
  | 'LOW_VIEWPORT_DOMINANCE'
  | 'EMPTY_VERTICAL_VOID';

export type UiClutterSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface UiClutterFinding {
  readonly code: UiClutterFindingCode;
  readonly severity: UiClutterSeverity;
  readonly source: string;
  readonly matchedText: string;
  readonly messagePtBr: string;
  readonly remediationPtBr: string;
}

export interface UiClutterScanInput {
  readonly visibleTexts?: readonly string[];
  readonly badgeLabels?: readonly string[];
  readonly sourceSnippets?: readonly string[];
  readonly expandedSectionCount?: number;
  readonly maxExpandedSections?: number;
  readonly topBarControlCount?: number;
  readonly maxTopBarControls?: number;
  readonly viewportDominancePct?: number;
  readonly minViewportDominancePct?: number;
  readonly emptyVerticalVoidPct?: number;
  readonly maxEmptyVerticalVoidPct?: number;
  readonly allowSelfDeclarationNegationContext?: boolean;
}

export interface UiClutterScanReport {
  readonly clean: boolean;
  readonly blockingCount: number;
  readonly warningCount: number;
  readonly findings: readonly UiClutterFinding[];
  readonly summaryByCode: Readonly<Record<UiClutterFindingCode, number>>;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return round2(Math.max(0, Math.min(100, value)));
}

export function mapUxTriadScoreToGrade(score0To100: number): UxTriadGrade {
  const safe = Number.isFinite(score0To100) ? score0To100 : 0;
  if (safe >= 90) {
    return 'A';
  }
  if (safe >= 80) {
    return 'B';
  }
  if (safe >= 70) {
    return 'C';
  }
  if (safe >= 60) {
    return 'D';
  }
  return 'F';
}

function normalizeWeights<TDim extends string>(
  dimensions: readonly TDim[],
  rawWeights?: Partial<Record<TDim, number>>,
): Readonly<Record<TDim, number>> {
  const positiveValues = new Map<TDim, number>();
  let total = 0;

  for (const dim of dimensions) {
    const candidate = rawWeights?.[dim];
    const safeWeight =
      typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0 ? candidate : 1;
    positiveValues.set(dim, safeWeight);
    total += safeWeight;
  }

  const normalized = {} as Record<TDim, number>;
  const divisor = total > 0 ? total : dimensions.length || 1;
  for (const dim of dimensions) {
    const val = positiveValues.get(dim) ?? 1;
    normalized[dim] = val / divisor;
  }
  return Object.freeze(normalized);
}

/**
 * Computes a non-compensatory weighted geometric mean across all dimensions.
 * If any dimension drops below `floorThreshold` (default 50), a strict ceiling cap
 * `min(59, minDimensionScore + 10)` prevents strong dimensions from masking a failure.
 */
export function computeNonCompensatoryGeometricScore<TDim extends string>(
  dimensions: readonly TDim[],
  scores: Readonly<Record<TDim, number>>,
  weights?: Partial<Record<TDim, number>>,
  floorThreshold: number = UX_TRIAD_FLOOR_THRESHOLD,
): NonCompensatoryGeometricResult<TDim> {
  const normalizedWeights = normalizeWeights(dimensions, weights);
  const sanitizedScores = {} as Record<TDim, number>;
  const breachedDimensions: TDim[] = [];

  let minDimension = dimensions[0] as TDim;
  let minDimensionScore = 100;
  let hasZero = false;
  let weightedLnSum = 0;

  for (const dim of dimensions) {
    const safeScore = clampScore(scores[dim]);
    sanitizedScores[dim] = safeScore;

    if (safeScore < minDimensionScore) {
      minDimensionScore = safeScore;
      minDimension = dim;
    }
    if (safeScore < floorThreshold) {
      breachedDimensions.push(dim);
    }
    if (safeScore <= 0) {
      hasZero = true;
    } else {
      weightedLnSum += normalizedWeights[dim] * Math.log(safeScore);
    }
  }

  const rawGeometricMean0To100 = hasZero ? 0 : clampScore(Math.exp(weightedLnSum));
  const floorCapApplied = breachedDimensions.length > 0;
  const floorCapLimit = floorCapApplied
    ? round2(Math.min(UX_TRIAD_FLOOR_CAP_MAX, Math.max(0, minDimensionScore + UX_TRIAD_FLOOR_CAP_MARGIN)))
    : null;

  const score0To100 =
    floorCapLimit !== null
      ? round2(Math.min(rawGeometricMean0To100, floorCapLimit))
      : rawGeometricMean0To100;

  return Object.freeze({
    score0To100,
    rawGeometricMean0To100,
    grade: mapUxTriadScoreToGrade(score0To100),
    floorCapApplied,
    floorCapLimit,
    minDimension,
    minDimensionScore,
    breachedDimensions: Object.freeze(breachedDimensions),
    normalizedWeights,
    sanitizedScores: Object.freeze(sanitizedScores),
  });
}

export function evaluateFriendliness5D(
  scores: Friendliness5DScores,
  weights?: Partial<Record<Friendliness5DDimensionId, number>>,
): Friendliness5DReport {
  const base = computeNonCompensatoryGeometricScore(FRIENDLINESS_5D_DIMENSIONS, scores, weights);
  return Object.freeze({
    ...base,
    pillar: 'friendliness_5d' as const,
    dimensionLabelsPtBr: FRIENDLINESS_5D_LABELS_PT_BR,
  });
}

export function evaluateMinimalism7D(
  scores: Minimalism7DScores,
  weights?: Partial<Record<Minimalism7DDimensionId, number>>,
): Minimalism7DReport {
  const base = computeNonCompensatoryGeometricScore(MINIMALISM_7D_DIMENSIONS, scores, weights);
  return Object.freeze({
    ...base,
    pillar: 'minimalism_7d' as const,
    dimensionLabelsPtBr: MINIMALISM_7D_LABELS_PT_BR,
  });
}

export function scoreFriendliness5DFromTelemetry(
  input: Friendliness5DTelemetryInput,
  weights?: Partial<Record<Friendliness5DDimensionId, number>>,
): Friendliness5DReport {
  let firstScreenClarity = 100;
  if (!input.hasClearPrimaryCta) firstScreenClarity -= 38;
  if (!input.immediateValueHeadlineClear) firstScreenClarity -= 24;
  if (input.jargonWallOnFirstScreen) firstScreenClarity -= 35;

  let zeroFrictionOnboarding = 100;
  const safeBootMs = Number.isFinite(input.timeToFirst3dMs) ? Math.max(0, input.timeToFirst3dMs) : 10000;
  if (safeBootMs > 1200) {
    zeroFrictionOnboarding -= Math.min(55, ((safeBootMs - 1200) / 1000) * 14);
  }
  if (!input.hasGuidedPresetReady) zeroFrictionOnboarding -= 22;
  if (!input.hasDirectDropZone) zeroFrictionOnboarding -= 20;

  let plainLanguageMicrocopy = 100;
  plainLanguageMicrocopy -= Math.max(0, input.rawInternalTagHits) * 18;
  plainLanguageMicrocopy -= Math.max(0, input.untranslatedAcronymHits) * 8;
  plainLanguageMicrocopy -= Math.max(0, input.forbiddenVocabularyHits) * 35;

  let errorRecoveryAndUndo = clampScore(input.nonBlamingErrorGuidance0To100) * 0.4;
  if (input.hasSoftDeleteTrash) errorRecoveryAndUndo += 32;
  if (input.hasOneClickUndo) errorRecoveryAndUndo += 28;

  let accessibilityAndMultiConsole = 100;
  if (!input.wcagContrastPass) accessibilityAndMultiConsole -= 45;
  if (input.hasHorizontalOverflow) accessibilityAndMultiConsole -= 35;
  const safeTapPx = Number.isFinite(input.minMobileTapTargetPx) ? input.minMobileTapTargetPx : 0;
  if (safeTapPx < 44) {
    accessibilityAndMultiConsole -= Math.min(35, (44 - safeTapPx) * 2.2);
  }
  const safeShortcuts = Number.isFinite(input.keyboardShortcutsAvailable)
    ? Math.max(0, input.keyboardShortcutsAvailable)
    : 0;
  if (safeShortcuts < 5) {
    accessibilityAndMultiConsole -= (5 - safeShortcuts) * 4;
  }

  const scores: Friendliness5DScores = Object.freeze({
    firstScreenClarity: clampScore(firstScreenClarity),
    zeroFrictionOnboarding: clampScore(zeroFrictionOnboarding),
    plainLanguageMicrocopy: clampScore(plainLanguageMicrocopy),
    errorRecoveryAndUndo: clampScore(errorRecoveryAndUndo),
    accessibilityAndMultiConsole: clampScore(accessibilityAndMultiConsole),
  });

  return evaluateFriendliness5D(scores, weights);
}

export function scoreMinimalism7DFromTelemetry(
  input: Minimalism7DTelemetryInput,
  weights?: Partial<Record<Minimalism7DDimensionId, number>>,
): Minimalism7DReport {
  const safeViewportPct = Number.isFinite(input.viewportSharePct) ? Math.max(0, input.viewportSharePct) : 0;
  const viewportDominanceRatio =
    safeViewportPct >= UX_TRIAD_MIN_VIEWPORT_DOMINANCE_PCT
      ? 100
      : clampScore(100 - (UX_TRIAD_MIN_VIEWPORT_DOMINANCE_PCT - safeViewportPct) * 2.6);

  const controlBudget =
    typeof input.topBarControlBudget === 'number' &&
    Number.isFinite(input.topBarControlBudget) &&
    input.topBarControlBudget > 0
      ? input.topBarControlBudget
      : UX_TRIAD_DEFAULT_TOPBAR_CONTROL_BUDGET;
  const excessControls = Math.max(0, input.visibleTopBarControls - controlBudget);
  const topBarControlRestraint = clampScore(100 - excessControls * 14);

  const dupPairs = Math.max(0, Math.floor(input.duplicateBadgePairsCount));
  const badgeDuplicationPenalty = clampScore(100 - dupPairs * 22);

  const sectionBudget =
    typeof input.maxExpandedSectionsBudget === 'number' &&
    Number.isFinite(input.maxExpandedSectionsBudget) &&
    input.maxExpandedSectionsBudget > 0
      ? input.maxExpandedSectionsBudget
      : UX_TRIAD_DEFAULT_MAX_EXPANDED_SECTIONS;
  const excessSections = Math.max(0, input.simultaneousExpandedSections - sectionBudget);
  const stackedSectionDiscipline = clampScore(100 - excessSections * 20);

  const safeVoidPct = Number.isFinite(input.emptyVerticalVoidPct) ? Math.max(0, input.emptyVerticalVoidPct) : 0;
  const safeClipped = Math.max(0, Math.floor(input.clippedSidebarsCount));
  const voidPenalty = safeVoidPct > 15 ? (safeVoidPct - 15) * 2.1 : 0;
  const zeroClutterDeadSpace = clampScore(100 - voidPenalty - safeClipped * 28);

  const progressiveDisclosureScore = clampScore(input.heavyToolsBehindSubTabsOrLibraryPct);

  let bootBundleLeanScore = 100;
  const safeGzipKiB = Number.isFinite(input.mainBundleGzipKiB) ? Math.max(0, input.mainBundleGzipKiB) : 999;
  if (safeGzipKiB > UX_TRIAD_TARGET_BOOT_BUNDLE_KIB) {
    bootBundleLeanScore -= (safeGzipKiB - UX_TRIAD_TARGET_BOOT_BUNDLE_KIB) * 8;
  }
  if (safeGzipKiB > UX_TRIAD_HARD_BOOT_BUNDLE_KIB) {
    bootBundleLeanScore = Math.min(bootBundleLeanScore, 40);
  }
  if (input.eagerThreeInInitialBundle) {
    bootBundleLeanScore = Math.min(bootBundleLeanScore, 25);
  }

  const scores: Minimalism7DScores = Object.freeze({
    viewportDominanceRatio,
    topBarControlRestraint,
    badgeDuplicationPenalty,
    stackedSectionDiscipline,
    zeroClutterDeadSpace,
    progressiveDisclosureScore,
    bootBundleLeanScore: clampScore(bootBundleLeanScore),
  });

  return evaluateMinimalism7D(scores, weights);
}

export function evaluateUxTriad(input: UxTriadEvaluationInput): UxTriadReport {
  const friendliness = evaluateFriendliness5D(input.friendliness, input.friendlinessWeights);
  const minimalism = evaluateMinimalism7D(input.minimalism, input.minimalismWeights);
  const hasBeauty =
    typeof input.beautyScore0To100 === 'number' && Number.isFinite(input.beautyScore0To100);
  const beautyScore0To100 = hasBeauty ? clampScore(input.beautyScore0To100 as number) : null;

  const pillarPairs: Array<{ readonly key: 'beauty' | 'friendliness_5d' | 'minimalism_7d'; readonly score: number }> = [
    { key: 'friendliness_5d', score: friendliness.score0To100 },
    { key: 'minimalism_7d', score: minimalism.score0To100 },
  ];
  if (beautyScore0To100 !== null) {
    pillarPairs.unshift({ key: 'beauty', score: beautyScore0To100 });
  }

  let weakestPillar: 'beauty' | 'friendliness_5d' | 'minimalism_7d' = 'friendliness_5d';
  let minPillarScore = 101;
  let hasZero = false;
  let lnSum = 0;

  for (const item of pillarPairs) {
    if (item.score < minPillarScore) {
      minPillarScore = item.score;
      weakestPillar = item.key;
    }
    if (item.score <= 0) {
      hasZero = true;
    } else {
      lnSum += Math.log(item.score);
    }
  }

  const rawTriadGeometricMean0To100 = hasZero
    ? 0
    : clampScore(Math.exp(lnSum / pillarPairs.length));

  const anyInnerFloorBreach =
    friendliness.floorCapApplied ||
    minimalism.floorCapApplied ||
    minPillarScore < UX_TRIAD_FLOOR_THRESHOLD;

  const lowestRawDimension = Math.min(
    friendliness.minDimensionScore,
    minimalism.minDimensionScore,
    beautyScore0To100 ?? 100,
  );
  const floorCapLimit = anyInnerFloorBreach
    ? round2(Math.min(UX_TRIAD_FLOOR_CAP_MAX, Math.max(0, lowestRawDimension + UX_TRIAD_FLOOR_CAP_MARGIN)))
    : null;
  const overallTriad0To100 =
    floorCapLimit !== null
      ? round2(Math.min(rawTriadGeometricMean0To100, floorCapLimit))
      : rawTriadGeometricMean0To100;

  const blockingFindingsPtBr: string[] = [];
  for (const dim of friendliness.breachedDimensions) {
    blockingFindingsPtBr.push(
      `Amigabilidade abaixo do piso (${friendliness.sanitizedScores[dim]}/100): ${FRIENDLINESS_5D_LABELS_PT_BR[dim]}.`,
    );
  }
  for (const dim of minimalism.breachedDimensions) {
    blockingFindingsPtBr.push(
      `Minimalismo abaixo do piso (${minimalism.sanitizedScores[dim]}/100): ${MINIMALISM_7D_LABELS_PT_BR[dim]}.`,
    );
  }
  if (beautyScore0To100 !== null && beautyScore0To100 < UX_TRIAD_FLOOR_THRESHOLD) {
    blockingFindingsPtBr.push(
      `Beleza visual 3D abaixo do piso (${beautyScore0To100}/100).`,
    );
  }

  return Object.freeze({
    overallTriad0To100,
    rawTriadGeometricMean0To100,
    grade: mapUxTriadScoreToGrade(overallTriad0To100),
    floorCapApplied: anyInnerFloorBreach,
    floorCapLimit,
    beautyScore0To100,
    friendliness,
    minimalism,
    weakestPillar,
    blockingFindingsPtBr: Object.freeze(blockingFindingsPtBr),
  });
}

export function runPillarOatWeightSensitivity<TDim extends string>(
  dimensions: readonly TDim[],
  scores: Readonly<Record<TDim, number>>,
  baseWeights?: Partial<Record<TDim, number>>,
  options?: {
    readonly perturbationRatio?: number;
    readonly passThreshold?: number;
    readonly maxAllowedSpread?: number;
  },
): OatSensitivitySummary<TDim> {
  const ratio =
    typeof options?.perturbationRatio === 'number' &&
    Number.isFinite(options.perturbationRatio) &&
    options.perturbationRatio > 0 &&
    options.perturbationRatio < 1
      ? options.perturbationRatio
      : UX_TRIAD_DEFAULT_OAT_PERTURBATION;
  const passThreshold =
    typeof options?.passThreshold === 'number' && Number.isFinite(options.passThreshold)
      ? options.passThreshold
      : UX_TRIAD_DEFAULT_PASS_THRESHOLD;
  const maxAllowedSpread =
    typeof options?.maxAllowedSpread === 'number' && Number.isFinite(options.maxAllowedSpread)
      ? options.maxAllowedSpread
      : UX_TRIAD_DEFAULT_OAT_MAX_SPREAD;

  const baselineResult = computeNonCompensatoryGeometricScore(dimensions, scores, baseWeights);
  const baselineScore = baselineResult.score0To100;
  const normalizedBase = baselineResult.normalizedWeights;

  const scenarios: OatPerturbationScenario<TDim>[] = [];
  let minScore = baselineScore;
  let maxScore = baselineScore;
  let mostSensitiveDimension = dimensions[0] as TDim;
  let maxSingleDimensionSwing = -1;

  for (const dim of dimensions) {
    const minusFactor = 1 - ratio;
    const plusFactor = 1 + ratio;

    const minusWeights: Record<TDim, number> = { ...normalizedBase, [dim]: normalizedBase[dim] * minusFactor };
    const plusWeights: Record<TDim, number> = { ...normalizedBase, [dim]: normalizedBase[dim] * plusFactor };

    const minusEval = computeNonCompensatoryGeometricScore(dimensions, scores, minusWeights);
    const plusEval = computeNonCompensatoryGeometricScore(dimensions, scores, plusWeights);

    const minusScenario: OatPerturbationScenario<TDim> = Object.freeze({
      dimension: dim,
      direction: 'minus_50pct',
      weightFactor: minusFactor,
      perturbedWeight: round2(minusEval.normalizedWeights[dim] * 100) / 100,
      score0To100: minusEval.score0To100,
      deltaFromBaseline: round2(minusEval.score0To100 - baselineScore),
    });

    const plusScenario: OatPerturbationScenario<TDim> = Object.freeze({
      dimension: dim,
      direction: 'plus_50pct',
      weightFactor: plusFactor,
      perturbedWeight: round2(plusEval.normalizedWeights[dim] * 100) / 100,
      score0To100: plusEval.score0To100,
      deltaFromBaseline: round2(plusEval.score0To100 - baselineScore),
    });

    scenarios.push(minusScenario, plusScenario);

    minScore = Math.min(minScore, minusEval.score0To100, plusEval.score0To100);
    maxScore = Math.max(maxScore, minusEval.score0To100, plusEval.score0To100);

    const swing = round2(Math.abs(plusEval.score0To100 - minusEval.score0To100));
    if (swing > maxSingleDimensionSwing) {
      maxSingleDimensionSwing = swing;
      mostSensitiveDimension = dim;
    }
  }

  const spread = round2(maxScore - minScore);
  const robustPass = spread <= maxAllowedSpread && minScore >= passThreshold;

  return Object.freeze({
    baselineScore,
    minScore: round2(minScore),
    maxScore: round2(maxScore),
    spread,
    passThreshold,
    maxAllowedSpread,
    robustPass,
    mostSensitiveDimension,
    maxSingleDimensionSwing: Math.max(0, maxSingleDimensionSwing),
    scenarios: Object.freeze(scenarios),
  });
}

/**
 * Runs One-At-a-Time (OAT) ±50% weight perturbation across all 5 Friendliness
 * dimensions and all 7 Minimalism dimensions, normalizing weights after each
 * perturbation and verifying stability (`spread <= 8` pts and `minScore >= threshold`).
 */
export function runUxTriadOatSensitivity(
  input: UxTriadOatSensitivityInput,
): UxTriadOatSensitivityReport {
  const perturbationRatio =
    typeof input.perturbationRatio === 'number' &&
    Number.isFinite(input.perturbationRatio) &&
    input.perturbationRatio > 0 &&
    input.perturbationRatio < 1
      ? input.perturbationRatio
      : UX_TRIAD_DEFAULT_OAT_PERTURBATION;
  const passThreshold =
    typeof input.passThreshold === 'number' && Number.isFinite(input.passThreshold)
      ? input.passThreshold
      : UX_TRIAD_DEFAULT_PASS_THRESHOLD;
  const maxAllowedSpread =
    typeof input.maxAllowedSpread === 'number' && Number.isFinite(input.maxAllowedSpread)
      ? input.maxAllowedSpread
      : UX_TRIAD_DEFAULT_OAT_MAX_SPREAD;

  const friendlinessOat = runPillarOatWeightSensitivity(
    FRIENDLINESS_5D_DIMENSIONS,
    input.friendliness,
    input.friendlinessWeights,
    { perturbationRatio, passThreshold, maxAllowedSpread },
  );
  const minimalismOat = runPillarOatWeightSensitivity(
    MINIMALISM_7D_DIMENSIONS,
    input.minimalism,
    input.minimalismWeights,
    { perturbationRatio, passThreshold, maxAllowedSpread },
  );

  const baselineTriad = evaluateUxTriad({
    friendliness: input.friendliness,
    minimalism: input.minimalism,
    ...(typeof input.beautyScore0To100 === 'number' ? { beautyScore0To100: input.beautyScore0To100 } : {}),
    ...(input.friendlinessWeights ? { friendlinessWeights: input.friendlinessWeights } : {}),
    ...(input.minimalismWeights ? { minimalismWeights: input.minimalismWeights } : {}),
  });
  const baselineTriadScore = baselineTriad.overallTriad0To100;

  const baseFWeights = baselineTriad.friendliness.normalizedWeights;
  const baseMWeights = baselineTriad.minimalism.normalizedWeights;

  const triadScenarios: OatPerturbationScenario<UxTriadDimensionId>[] = [];
  let minScore = baselineTriadScore;
  let maxScore = baselineTriadScore;
  let mostSensitiveDimension: UxTriadDimensionId = FRIENDLINESS_5D_DIMENSIONS[0];
  let maxSwing = -1;

  for (const dim of FRIENDLINESS_5D_DIMENSIONS) {
    const minusFactor = 1 - perturbationRatio;
    const plusFactor = 1 + perturbationRatio;

    const minusTriad = evaluateUxTriad({
      friendliness: input.friendliness,
      minimalism: input.minimalism,
      ...(typeof input.beautyScore0To100 === 'number' ? { beautyScore0To100: input.beautyScore0To100 } : {}),
      friendlinessWeights: { ...baseFWeights, [dim]: baseFWeights[dim] * minusFactor },
      minimalismWeights: baseMWeights,
    });
    const plusTriad = evaluateUxTriad({
      friendliness: input.friendliness,
      minimalism: input.minimalism,
      ...(typeof input.beautyScore0To100 === 'number' ? { beautyScore0To100: input.beautyScore0To100 } : {}),
      friendlinessWeights: { ...baseFWeights, [dim]: baseFWeights[dim] * plusFactor },
      minimalismWeights: baseMWeights,
    });

    triadScenarios.push(
      Object.freeze({
        dimension: dim,
        direction: 'minus_50pct',
        weightFactor: minusFactor,
        perturbedWeight: round2(minusTriad.friendliness.normalizedWeights[dim] * 100) / 100,
        score0To100: minusTriad.overallTriad0To100,
        deltaFromBaseline: round2(minusTriad.overallTriad0To100 - baselineTriadScore),
      }),
      Object.freeze({
        dimension: dim,
        direction: 'plus_50pct',
        weightFactor: plusFactor,
        perturbedWeight: round2(plusTriad.friendliness.normalizedWeights[dim] * 100) / 100,
        score0To100: plusTriad.overallTriad0To100,
        deltaFromBaseline: round2(plusTriad.overallTriad0To100 - baselineTriadScore),
      }),
    );

    minScore = Math.min(minScore, minusTriad.overallTriad0To100, plusTriad.overallTriad0To100);
    maxScore = Math.max(maxScore, minusTriad.overallTriad0To100, plusTriad.overallTriad0To100);
    const swing = round2(Math.abs(plusTriad.overallTriad0To100 - minusTriad.overallTriad0To100));
    if (swing > maxSwing) {
      maxSwing = swing;
      mostSensitiveDimension = dim;
    }
  }

  for (const dim of MINIMALISM_7D_DIMENSIONS) {
    const minusFactor = 1 - perturbationRatio;
    const plusFactor = 1 + perturbationRatio;

    const minusTriad = evaluateUxTriad({
      friendliness: input.friendliness,
      minimalism: input.minimalism,
      ...(typeof input.beautyScore0To100 === 'number' ? { beautyScore0To100: input.beautyScore0To100 } : {}),
      friendlinessWeights: baseFWeights,
      minimalismWeights: { ...baseMWeights, [dim]: baseMWeights[dim] * minusFactor },
    });
    const plusTriad = evaluateUxTriad({
      friendliness: input.friendliness,
      minimalism: input.minimalism,
      ...(typeof input.beautyScore0To100 === 'number' ? { beautyScore0To100: input.beautyScore0To100 } : {}),
      friendlinessWeights: baseFWeights,
      minimalismWeights: { ...baseMWeights, [dim]: baseMWeights[dim] * plusFactor },
    });

    triadScenarios.push(
      Object.freeze({
        dimension: dim,
        direction: 'minus_50pct',
        weightFactor: minusFactor,
        perturbedWeight: round2(minusTriad.minimalism.normalizedWeights[dim] * 100) / 100,
        score0To100: minusTriad.overallTriad0To100,
        deltaFromBaseline: round2(minusTriad.overallTriad0To100 - baselineTriadScore),
      }),
      Object.freeze({
        dimension: dim,
        direction: 'plus_50pct',
        weightFactor: plusFactor,
        perturbedWeight: round2(plusTriad.minimalism.normalizedWeights[dim] * 100) / 100,
        score0To100: plusTriad.overallTriad0To100,
        deltaFromBaseline: round2(plusTriad.overallTriad0To100 - baselineTriadScore),
      }),
    );

    minScore = Math.min(minScore, minusTriad.overallTriad0To100, plusTriad.overallTriad0To100);
    maxScore = Math.max(maxScore, minusTriad.overallTriad0To100, plusTriad.overallTriad0To100);
    const swing = round2(Math.abs(plusTriad.overallTriad0To100 - minusTriad.overallTriad0To100));
    if (swing > maxSwing) {
      maxSwing = swing;
      mostSensitiveDimension = dim;
    }
  }

  const spread = round2(maxScore - minScore);
  const robustPass =
    spread <= maxAllowedSpread &&
    minScore >= passThreshold &&
    friendlinessOat.robustPass &&
    minimalismOat.robustPass;

  return Object.freeze({
    perturbationRatio,
    passThreshold,
    maxAllowedSpread,
    baselineTriadScore,
    minScore: round2(minScore),
    maxScore: round2(maxScore),
    spread,
    robustPass,
    mostSensitiveDimension,
    friendlinessOat,
    minimalismOat,
    triadScenarios: Object.freeze(triadScenarios),
  });
}

const RAW_INTERNAL_TASK_TAG_RE = /\bAT-\d{2,4}[a-z]?\b/g;

function normalizeBadgeFingerprint(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function scanUiClutterSignals(input: UiClutterScanInput): UiClutterScanReport {
  const findings: UiClutterFinding[] = [];
  const allowNegation = input.allowSelfDeclarationNegationContext !== false;

  const inspectTextSurface = (text: string, sourceLabel: string): void => {
    if (typeof text !== 'string' || text.trim().length === 0) {
      return;
    }

    const rawTagRegex = new RegExp(RAW_INTERNAL_TASK_TAG_RE.source, RAW_INTERNAL_TASK_TAG_RE.flags);
    let tagMatch: RegExpExecArray | null = rawTagRegex.exec(text);
    while (tagMatch !== null) {
      findings.push(
        Object.freeze({
          code: 'RAW_INTERNAL_TAG',
          severity: 'high',
          source: sourceLabel,
          matchedText: tagMatch[0],
          messagePtBr: `Código interno técnico exposto na interface (${tagMatch[0]}).`,
          remediationPtBr:
            'Substitua códigos internos de rastreamento por rótulos em português claro compreensíveis por qualquer usuário.',
        }),
      );
      tagMatch = rawTagRegex.exec(text);
    }

    const vocabHits = scanForbiddenVocabulary(text, {
      allowSelfDeclarationNegationContext: allowNegation,
    });
    for (const hit of vocabHits) {
      findings.push(
        Object.freeze({
          code: 'FORBIDDEN_VOCABULARY',
          severity: 'critical',
          source: sourceLabel,
          matchedText: hit.matchedText,
          messagePtBr: hit.message,
          remediationPtBr: hit.suggestedReplacement,
        }),
      );
    }

    const greenHits = scanEu2024825VagueGreenClaims(text);
    for (const hit of greenHits) {
      findings.push(
        Object.freeze({
          code: 'VAGUE_GREEN_CLAIM',
          severity: 'medium',
          source: sourceLabel,
          matchedText: hit.matchedText,
          messagePtBr: `Alegação ambiental genérica detectada na interface ("${hit.matchedText}").`,
          remediationPtBr: hit.suggestedReplacement,
        }),
      );
    }
  };

  const visibleTexts = input.visibleTexts ?? [];
  for (let i = 0; i < visibleTexts.length; i += 1) {
    const snippet = visibleTexts[i];
    if (snippet !== undefined) {
      inspectTextSurface(snippet, `visibleTexts[${i}]`);
    }
  }

  const sourceSnippets = input.sourceSnippets ?? [];
  for (let i = 0; i < sourceSnippets.length; i += 1) {
    const snippet = sourceSnippets[i];
    if (snippet !== undefined) {
      inspectTextSurface(snippet, `sourceSnippets[${i}]`);
    }
  }

  const badgeLabels = input.badgeLabels ?? [];
  const seenBadges = new Map<string, number>();
  let previousFingerprint: string | null = null;

  for (let i = 0; i < badgeLabels.length; i += 1) {
    const rawBadge = badgeLabels[i];
    if (rawBadge === undefined) {
      continue;
    }
    inspectTextSurface(rawBadge, `badgeLabels[${i}]`);

    const fingerprint = normalizeBadgeFingerprint(rawBadge);
    if (fingerprint.length === 0) {
      continue;
    }

    if (previousFingerprint !== null && fingerprint === previousFingerprint) {
      findings.push(
        Object.freeze({
          code: 'DUPLICATE_CONSECUTIVE_BADGE',
          severity: 'high',
          source: `badgeLabels[${i}]`,
          matchedText: rawBadge.trim(),
          messagePtBr: `Selo ou indicador duplicado em sequência ("${rawBadge.trim()}").`,
          remediationPtBr:
            'Mantenha cada fato ou indicador em um único lugar visível para reduzir ruído visual.',
        }),
      );
    } else if (seenBadges.has(fingerprint)) {
      findings.push(
        Object.freeze({
          code: 'DUPLICATE_REPEATED_BADGE',
          severity: 'medium',
          source: `badgeLabels[${i}]`,
          matchedText: rawBadge.trim(),
          messagePtBr: `Selo ou indicador repetido na mesma tela ("${rawBadge.trim()}").`,
          remediationPtBr:
            'Consolide indicadores idênticos em uma única faixa de resumo e remova repetições.',
        }),
      );
    } else {
      seenBadges.set(fingerprint, i);
    }

    previousFingerprint = fingerprint;
  }

  const maxExpanded =
    typeof input.maxExpandedSections === 'number' &&
    Number.isFinite(input.maxExpandedSections) &&
    input.maxExpandedSections > 0
      ? input.maxExpandedSections
      : UX_TRIAD_DEFAULT_MAX_EXPANDED_SECTIONS;
  if (
    typeof input.expandedSectionCount === 'number' &&
    Number.isFinite(input.expandedSectionCount) &&
    input.expandedSectionCount > maxExpanded
  ) {
    findings.push(
      Object.freeze({
        code: 'OVERSIZED_SECTION_STACK',
        severity: 'high',
        source: 'layout.expandedSectionCount',
        matchedText: `${input.expandedSectionCount} > ${maxExpanded}`,
        messagePtBr: `Excesso de seções abertas simultaneamente (${input.expandedSectionCount}, limite ${maxExpanded}).`,
        remediationPtBr:
          'Recolha painéis secundários em sub-abas ou gavetas sob demanda para evitar rolagem excessiva.',
      }),
    );
  }

  const maxControls =
    typeof input.maxTopBarControls === 'number' &&
    Number.isFinite(input.maxTopBarControls) &&
    input.maxTopBarControls > 0
      ? input.maxTopBarControls
      : UX_TRIAD_DEFAULT_TOPBAR_CONTROL_BUDGET;
  if (
    typeof input.topBarControlCount === 'number' &&
    Number.isFinite(input.topBarControlCount) &&
    input.topBarControlCount > maxControls
  ) {
    findings.push(
      Object.freeze({
        code: 'TOPBAR_CONTROL_OVERFLOW',
        severity: 'medium',
        source: 'layout.topBarControlCount',
        matchedText: `${input.topBarControlCount} > ${maxControls}`,
        messagePtBr: `Barra superior sobrecarregada (${input.topBarControlCount} controles, orçamento ${maxControls}).`,
        remediationPtBr:
          'Agrupe ações secundárias no menu "Mais" ou na Paleta de Comandos (Ctrl+K).',
      }),
    );
  }

  const minDominance =
    typeof input.minViewportDominancePct === 'number' &&
    Number.isFinite(input.minViewportDominancePct) &&
    input.minViewportDominancePct > 0
      ? input.minViewportDominancePct
      : UX_TRIAD_MIN_VIEWPORT_DOMINANCE_PCT;
  if (
    typeof input.viewportDominancePct === 'number' &&
    Number.isFinite(input.viewportDominancePct) &&
    input.viewportDominancePct < minDominance
  ) {
    findings.push(
      Object.freeze({
        code: 'LOW_VIEWPORT_DOMINANCE',
        severity: 'high',
        source: 'layout.viewportDominancePct',
        matchedText: `${round2(input.viewportDominancePct)}% < ${minDominance}%`,
        messagePtBr: `Palco 3D ocupando menos de ${minDominance}% da janela (${round2(input.viewportDominancePct)}%).`,
        remediationPtBr:
          'Reduza barras fixas e painéis laterais para devolver protagonismo à visualização 3D.',
      }),
    );
  }

  const maxVoidPct =
    typeof input.maxEmptyVerticalVoidPct === 'number' &&
    Number.isFinite(input.maxEmptyVerticalVoidPct) &&
    input.maxEmptyVerticalVoidPct >= 0
      ? input.maxEmptyVerticalVoidPct
      : 20;
  if (
    typeof input.emptyVerticalVoidPct === 'number' &&
    Number.isFinite(input.emptyVerticalVoidPct) &&
    input.emptyVerticalVoidPct > maxVoidPct
  ) {
    findings.push(
      Object.freeze({
        code: 'EMPTY_VERTICAL_VOID',
        severity: 'medium',
        source: 'layout.emptyVerticalVoidPct',
        matchedText: `${round2(input.emptyVerticalVoidPct)}% > ${maxVoidPct}%`,
        messagePtBr: `Espaço vertical vazio excessivo na tela (${round2(input.emptyVerticalVoidPct)}%).`,
        remediationPtBr:
          'Ajuste o preenchimento responsivo do palco principal e elimine blocos vazios ociosos.',
      }),
    );
  }

  const summaryByCode: Record<UiClutterFindingCode, number> = {
    RAW_INTERNAL_TAG: 0,
    DUPLICATE_CONSECUTIVE_BADGE: 0,
    DUPLICATE_REPEATED_BADGE: 0,
    FORBIDDEN_VOCABULARY: 0,
    VAGUE_GREEN_CLAIM: 0,
    OVERSIZED_SECTION_STACK: 0,
    TOPBAR_CONTROL_OVERFLOW: 0,
    LOW_VIEWPORT_DOMINANCE: 0,
    EMPTY_VERTICAL_VOID: 0,
  };

  let blockingCount = 0;
  let warningCount = 0;

  for (const finding of findings) {
    summaryByCode[finding.code] += 1;
    if (finding.severity === 'critical' || finding.severity === 'high') {
      blockingCount += 1;
    } else {
      warningCount += 1;
    }
  }

  return Object.freeze({
    clean: findings.length === 0,
    blockingCount,
    warningCount,
    findings: Object.freeze(findings),
    summaryByCode: Object.freeze(summaryByCode),
  });
}
