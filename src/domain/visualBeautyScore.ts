// AGPL-3.0-only — Clean-room Non-Compensatory Geometric-Mean Visual Beauty Score Engine for ecbyts-zero (AT-109).

/**
 * Deterministic visual craft evaluation grounded in quantitative interface aesthetics:
 *  - Ngo, Teo & Byrne (2003): formal aesthetic measures for balance, rhythm, proportion and simplicity.
 *  - Lavie & Tractinsky (2004): classical & expressive visual aesthetics dimensions.
 *
 * Non-compensatory aggregation:
 *  - Six equally essential visual dimensions combine via geometric mean so high scores on
 *    typography or color cannot mask a broken layout or unreadable 3D viewport.
 *  - Any open `'ugly'` finding activates a hard veto cap at 79/100 (maximum Grade 'C').
 *
 * 100% pure deterministic TypeScript with zero `node:*` or DOM imports.
 */

export const BEAUTY_DIMENSIONS = [
  'color_harmony',
  'typography',
  'spacing_rhythm',
  'consistency',
  'readability',
  'simplicity',
] as const;

export type BeautyDimension = (typeof BEAUTY_DIMENSIONS)[number];

export type BeautyFindingSeverity = 'ugly' | 'noisy' | 'minor';

export type BeautyGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export const BEAUTY_SEVERITY_PENALTIES: Readonly<Record<BeautyFindingSeverity, number>> =
  Object.freeze({
    ugly: 12,
    noisy: 4,
    minor: 1,
  });

export const BEAUTY_UGLY_VETO_CAP = 79;
export const BEAUTY_MIN_VIEWPORT_DOMINANCE_PCT = 55;
export const BEAUTY_CRITICAL_VIEWPORT_DOMINANCE_PCT = 45;

export const BEAUTY_DIMENSION_LABELS_PT_BR: Readonly<Record<BeautyDimension, string>> =
  Object.freeze({
    color_harmony: 'Harmonia Cromática & Atmosfera',
    typography: 'Tipografia & Hierarquia',
    spacing_rhythm: 'Ritmo Espacial & Terreno',
    consistency: 'Consistência de Componentes',
    readability: 'Legibilidade & Profundidade',
    simplicity: 'Simplicidade & Foco do Viewport',
  });

export interface BeautyFinding {
  readonly id: string;
  readonly dimension: BeautyDimension;
  readonly severity: BeautyFindingSeverity;
  readonly reach: number;
  readonly titlePtBr: string;
  readonly remediationPtBr: string;
  readonly resolved?: boolean;
}

export interface VisualCraft3dInput {
  readonly shadowsEnabled: boolean;
  readonly toneMappingAces: boolean;
  readonly hasAerialOrTerrainBase: boolean;
  readonly hasRichAssembliesNotBoxes: boolean;
  readonly hasAtmosphereGradient: boolean;
  readonly viewportDominancePct: number;
}

export interface BeautyDimensionBreakdown {
  readonly dimension: BeautyDimension;
  readonly labelPtBr: string;
  readonly score0To100: number;
  readonly totalPenalty: number;
  readonly openCount: number;
  readonly uglyCount: number;
  readonly noisyCount: number;
  readonly minorCount: number;
}

export interface VisualBeautyScoreReport {
  readonly overall0To100: number;
  readonly rawGeometricMean0To100: number;
  readonly grade: BeautyGrade;
  readonly vetoApplied: boolean;
  readonly perDimension: Readonly<Record<BeautyDimension, BeautyDimensionBreakdown>>;
  readonly openUglies: readonly BeautyFinding[];
  readonly openFindingsCount: number;
  readonly methodologyCitation: string;
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeBeautyReachMultiplier(reach: number): number {
  const safeReach = Number.isFinite(reach) ? Math.max(1, reach) : 1;
  return Math.min(2.0, 1 + 0.15 * (safeReach - 1));
}

export function mapBeautyScoreToGrade(score0To100: number): BeautyGrade {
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

export function evaluate3dVisualCraftChecks(craft: VisualCraft3dInput): readonly BeautyFinding[] {
  const findings: BeautyFinding[] = [];

  if (!craft.shadowsEnabled) {
    findings.push(
      Object.freeze({
        id: 'craft-3d-missing-shadows',
        dimension: 'readability',
        severity: 'ugly',
        reach: 4,
        titlePtBr: 'Sombras direcionais desativadas na cena 3D',
        remediationPtBr:
          'Ative sombras projetadas e recebidas (PCFSoftShadowMap) para ancorar estruturas no terreno e dar noção imediata de altura.',
      }),
    );
  }

  if (!craft.toneMappingAces) {
    findings.push(
      Object.freeze({
        id: 'craft-3d-missing-aces-tonemapping',
        dimension: 'color_harmony',
        severity: 'noisy',
        reach: 3,
        titlePtBr: 'Tone mapping ACES Filmic ausente no renderizador 3D',
        remediationPtBr:
          'Configure ACESFilmicToneMapping e exposição equilibrada para preservar realces solares e contraste de materiais.',
      }),
    );
  }

  if (!craft.hasAerialOrTerrainBase) {
    findings.push(
      Object.freeze({
        id: 'craft-3d-missing-terrain-aerial-base',
        dimension: 'spacing_rhythm',
        severity: 'ugly',
        reach: 5,
        titlePtBr: 'Falta base aérea ou relevo de terreno sob o modelo 3D',
        remediationPtBr:
          'Substitua a grade nua por superfície de terreno texturizada ou ortofoto aérea coerente com o contexto do projeto.',
      }),
    );
  }

  if (!craft.hasRichAssembliesNotBoxes) {
    findings.push(
      Object.freeze({
        id: 'craft-3d-primitive-boxes-only',
        dimension: 'consistency',
        severity: 'ugly',
        reach: 4,
        titlePtBr: 'Elementos 3D reduzidos a caixas simples sem detalhamento de engenharia',
        remediationPtBr:
          'Renderize conjuntos compostos reconhecíveis (clarificadores, torres, racks, poços com cabeçote) em vez de blocos genéricos.',
      }),
    );
  }

  if (!craft.hasAtmosphereGradient) {
    findings.push(
      Object.freeze({
        id: 'craft-3d-flat-black-void',
        dimension: 'color_harmony',
        severity: 'ugly',
        reach: 4,
        titlePtBr: 'Fundo preto chapado sem gradiente atmosférico ou horizonte',
        remediationPtBr:
          'Aplique cúpula/gradiente de céu e névoa atmosférica suave conforme o preset do cenário (aéreo, cartográfico ou hora dourada).',
      }),
    );
  }

  const dominance = Number.isFinite(craft.viewportDominancePct)
    ? craft.viewportDominancePct
    : 0;

  if (dominance < BEAUTY_MIN_VIEWPORT_DOMINANCE_PCT) {
    const isCritical = dominance < BEAUTY_CRITICAL_VIEWPORT_DOMINANCE_PCT;
    findings.push(
      Object.freeze({
        id: 'craft-3d-small-viewport-dominance',
        dimension: 'simplicity',
        severity: isCritical ? 'ugly' : 'noisy',
        reach: isCritical ? 5 : 3,
        titlePtBr: `Área visível do palco 3D reduzida (${Math.round(dominance)}% < ${BEAUTY_MIN_VIEWPORT_DOMINANCE_PCT}%)`,
        remediationPtBr:
          'Amplie o palco 3D para pelo menos 55% da tela e recolha painéis secundários em abas ou gavetas sob demanda.',
      }),
    );
  }

  return Object.freeze(findings);
}

export function computeVisualBeautyScore(
  findings: readonly BeautyFinding[],
): VisualBeautyScoreReport {
  const openFindings = findings.filter((item) => item.resolved !== true);
  const openUglies = openFindings.filter((item) => item.severity === 'ugly');

  const mutableBreakdown = {} as Record<BeautyDimension, BeautyDimensionBreakdown>;
  const dimensionScores: number[] = [];

  for (const dimension of BEAUTY_DIMENSIONS) {
    const dimOpen = openFindings.filter((item) => item.dimension === dimension);
    let totalPenalty = 0;
    let uglyCount = 0;
    let noisyCount = 0;
    let minorCount = 0;

    for (const item of dimOpen) {
      const basePenalty = BEAUTY_SEVERITY_PENALTIES[item.severity];
      const multiplier = computeBeautyReachMultiplier(item.reach);
      totalPenalty += basePenalty * multiplier;
      if (item.severity === 'ugly') {
        uglyCount += 1;
      } else if (item.severity === 'noisy') {
        noisyCount += 1;
      } else {
        minorCount += 1;
      }
    }

    const score0To100 = roundToTwoDecimals(Math.max(0, Math.min(100, 100 - totalPenalty)));
    dimensionScores.push(score0To100);

    mutableBreakdown[dimension] = Object.freeze({
      dimension,
      labelPtBr: BEAUTY_DIMENSION_LABELS_PT_BR[dimension],
      score0To100,
      totalPenalty: roundToTwoDecimals(totalPenalty),
      openCount: dimOpen.length,
      uglyCount,
      noisyCount,
      minorCount,
    });
  }

  let rawGeometricMean = 0;
  const hasZeroDimension = dimensionScores.some((score) => score <= 0);
  if (!hasZeroDimension && dimensionScores.length === BEAUTY_DIMENSIONS.length) {
    let sumLn = 0;
    for (const score of dimensionScores) {
      sumLn += Math.log(score);
    }
    rawGeometricMean = Math.exp(sumLn / dimensionScores.length);
  }

  const rawGeometricMean0To100 = roundToTwoDecimals(
    Math.max(0, Math.min(100, rawGeometricMean)),
  );
  const vetoApplied = openUglies.length > 0;
  const cappedScore = vetoApplied
    ? Math.min(BEAUTY_UGLY_VETO_CAP, rawGeometricMean0To100)
    : rawGeometricMean0To100;
  const overall0To100 = roundToTwoDecimals(cappedScore);
  const grade = mapBeautyScoreToGrade(overall0To100);

  return Object.freeze({
    overall0To100,
    rawGeometricMean0To100,
    grade,
    vetoApplied,
    perDimension: Object.freeze(mutableBreakdown),
    openUglies: Object.freeze([...openUglies]),
    openFindingsCount: openFindings.length,
    methodologyCitation:
      'Média geométrica não-compensatória em 6 dimensões estéticas (Ngo, Teo & Byrne 2003; Lavie & Tractinsky 2004) com teto de veto <= 79 (Conceito máx. C) para qualquer achado "ugly" aberto.',
  });
}
