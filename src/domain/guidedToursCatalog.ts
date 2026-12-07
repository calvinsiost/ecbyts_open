// AGPL-3.0-only — Clean-room implementation for ecbyts-zero (AT-071).

import type { SupportedLocale, VerticalDomainId } from '../contracts/types.ts';
import {
  scanForbiddenVocabulary,
  type ForbiddenVocabularyCode,
} from './vocabularyGuardCore.ts';

export const GUIDED_TOUR_MANIFEST_SCHEMA_VERSION = 'ecbt.guided-tours/1.0.0' as const;
export const MIN_STEPS_PER_TOUR = 3;

export const GUIDED_TOUR_AUDIENCES = [
  'engineer',
  'executive',
  'environmental_agency',
  'auditor',
  'ai_agent',
] as const;

export type GuidedTourAudience = (typeof GUIDED_TOUR_AUDIENCES)[number];

export const CORE_VERTICAL_DOMAIN_IDS: readonly VerticalDomainId[] = Object.freeze([
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
]);

export const GUIDED_TOUR_VERTICALS = [
  'contaminated_sites',
  'geotech_dams',
  'agro_carbon_mrv',
  'mining_aggregates',
  'occupational_ohs',
  'atmospheric_emissions',
  'forestry_biomass',
  'corporate_ai',
  'cross_vertical',
] as const;

export type GuidedTourVertical = (typeof GUIDED_TOUR_VERTICALS)[number];

export const GUIDED_TOUR_TAB_IDS = [
  'studio',
  'solvers',
  'ingestionBi',
  'formalOpt',
  'compliance',
  'ghgLca',
  'seal',
  'catalog',
] as const;

export type GuidedTourTabId = (typeof GUIDED_TOUR_TAB_IDS)[number];

export const GUIDED_TOUR_SPOTLIGHT_PLACEMENTS = [
  'top',
  'bottom',
  'left',
  'right',
  'center',
] as const;

export type GuidedTourSpotlightPlacement = (typeof GUIDED_TOUR_SPOTLIGHT_PLACEMENTS)[number];

export const GUIDED_TOUR_ACTION_KINDS = [
  'observe',
  'click',
  'input',
  'verify_kpi',
] as const;

export type GuidedTourExpectedActionKind = (typeof GUIDED_TOUR_ACTION_KINDS)[number];

export interface GuidedTourStep {
  readonly stepId: string;
  readonly targetTabId: GuidedTourTabId;
  readonly targetDataSelector: string;
  readonly spotlightPlacement: GuidedTourSpotlightPlacement;
  readonly headlinePtBr: string;
  readonly bodyPtBr: string;
  readonly expectedActionKind: GuidedTourExpectedActionKind;
  readonly i18nKey?: string;
}

export interface GuidedTourDefinition {
  readonly tourId: string;
  readonly audience: GuidedTourAudience;
  readonly vertical: GuidedTourVertical;
  readonly secondaryVerticals?: readonly GuidedTourVertical[];
  readonly estimatedMinutes: number;
  readonly i18nKeyPrefix: string;
  readonly defaultLocaleFallbackTitle: string;
  readonly summaryPtBr: string;
  readonly normativeRefs: readonly string[];
  readonly tags: readonly string[];
  readonly requires3dViewport: boolean;
  readonly steps: readonly GuidedTourStep[];
}

export type GuidedTourForbiddenRuleCode =
  | 'FORBIDDEN_STANDARD_ACRONYM_GRI'
  | 'FORBIDDEN_ENTITY_ACRONYM_AESAS'
  | 'FORBIDDEN_FRAMEWORK_GHG_PROTOCOL'
  | 'FORBIDDEN_ISO14021_CERTIFICATION_CLAIM';

export interface GuidedTourForbiddenTermMatch {
  readonly ruleCode: GuidedTourForbiddenRuleCode;
  readonly field: string;
  readonly matchedSnippet: string;
  readonly stepId?: string;
  readonly recommendedReplacement: string;
}

export type GuidedTourValidationIssueCode =
  | 'INVALID_TOUR_ID'
  | 'DUPLICATE_TOUR_ID'
  | 'INVALID_AUDIENCE'
  | 'INVALID_VERTICAL'
  | 'INVALID_ESTIMATED_MINUTES'
  | 'EMPTY_I18N_PREFIX'
  | 'EMPTY_FALLBACK_TITLE'
  | 'INSUFFICIENT_STEPS'
  | 'INVALID_STEP_ID'
  | 'DUPLICATE_STEP_ID'
  | 'INVALID_TARGET_TAB_ID'
  | 'INVALID_DATA_SELECTOR'
  | 'INVALID_SPOTLIGHT_PLACEMENT'
  | 'INVALID_ACTION_KIND'
  | 'EMPTY_STEP_COPY'
  | 'FORBIDDEN_TERMINOLOGY';

export interface GuidedTourValidationIssue {
  readonly code: GuidedTourValidationIssueCode;
  readonly tourId: string;
  readonly field: string;
  readonly message: string;
  readonly stepId?: string;
  readonly matchedRuleCode?: GuidedTourForbiddenRuleCode;
}

export interface GuidedTourManifestValidationReport {
  readonly ok: boolean;
  readonly schemaVersion: typeof GUIDED_TOUR_MANIFEST_SCHEMA_VERSION;
  readonly tourCount: number;
  readonly totalStepCount: number;
  readonly duplicateTourIds: readonly string[];
  readonly forbiddenTermViolations: number;
  readonly issues: readonly GuidedTourValidationIssue[];
}

export type GuidedTourSessionStatus = 'active' | 'completed' | 'skipped';
export type GuidedTourCommand = 'next' | 'prev' | 'skip' | 'jump';

export interface GuidedTourProgressSummary {
  readonly schemaVersion: typeof GUIDED_TOUR_MANIFEST_SCHEMA_VERSION;
  readonly tourId: string;
  readonly locale: string;
  readonly status: GuidedTourSessionStatus;
  readonly currentStepIndex: number;
  readonly currentStepId: string;
  readonly totalSteps: number;
  readonly completedStepCount: number;
  readonly completedStepIds: readonly string[];
  readonly progressPct: number;
  readonly lastCommand: GuidedTourCommand | 'start';
  readonly updatedAtIso: string;
}

export interface GuidedTourSessionState {
  readonly sessionId: string;
  readonly tourId: string;
  readonly locale: string;
  readonly status: GuidedTourSessionStatus;
  readonly currentStepIndex: number;
  readonly totalSteps: number;
  readonly completedStepIds: readonly string[];
  readonly progressPct: number;
  readonly activeStep: GuidedTourStep;
  readonly startedAtIso: string;
  readonly updatedAtIso: string;
  readonly completedAtIso?: string;
  readonly skippedAtIso?: string;
  readonly progressSummary: GuidedTourProgressSummary;
}

export type GuidedTourErrorCode =
  | 'TOUR_NOT_FOUND'
  | 'INVALID_LOCALE'
  | 'INVALID_TOUR_MANIFEST'
  | 'SESSION_ALREADY_TERMINAL'
  | 'JUMP_INDEX_REQUIRED'
  | 'JUMP_INDEX_OUT_OF_BOUNDS'
  | 'INVALID_COMMAND';

export interface GuidedTourSessionResult {
  readonly ok: boolean;
  readonly session?: GuidedTourSessionState;
  readonly progressSummary?: GuidedTourProgressSummary;
  readonly errorCode?: GuidedTourErrorCode;
  readonly message: string;
  readonly clampedBoundary?: 'start' | 'end';
}

export interface StartGuidedTourOptions {
  readonly catalog?: readonly GuidedTourDefinition[];
  readonly nowIso?: string;
  readonly sessionId?: string;
}

export interface StepGuidedTourOptions {
  readonly catalog?: readonly GuidedTourDefinition[];
  readonly nowIso?: string;
}

export interface GuidedTourFilterCriteria {
  readonly audience?: GuidedTourAudience;
  readonly vertical?: GuidedTourVertical;
  readonly includeSecondaryVerticals?: boolean;
  readonly requires3dViewport?: boolean;
  readonly maxEstimatedMinutes?: number;
  readonly searchQuery?: string;
}

export interface GuidedTourCatalogSummary {
  readonly schemaVersion: typeof GUIDED_TOUR_MANIFEST_SCHEMA_VERSION;
  readonly totalTours: number;
  readonly totalSteps: number;
  readonly totalEstimatedMinutes: number;
  readonly requires3dCount: number;
  readonly countsByAudience: Readonly<Record<GuidedTourAudience, number>>;
  readonly countsByVertical: Readonly<Record<GuidedTourVertical, number>>;
  readonly environmentalAgencyTourIds: readonly string[];
}

const SLUG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const I18N_PREFIX_PATTERN = /^[a-zA-Z0-9]+(?:\.[a-zA-Z0-9_-]+)+$/;
const BCP47_LOCALE_PATTERN = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/;
const DATA_ECBYTS_SELECTOR_PATTERN =
  /^\[data-ecbyts-[a-z0-9]+(?:-[a-z0-9]+)*(?:=(?:"[^"\r\n]+"|'[^'\r\n]+'|[a-zA-Z0-9_.:-]+))?\]$/;

const AUDIENCE_SET: ReadonlySet<string> = new Set(GUIDED_TOUR_AUDIENCES);
const VERTICAL_SET: ReadonlySet<string> = new Set(GUIDED_TOUR_VERTICALS);
const TAB_ID_SET: ReadonlySet<string> = new Set(GUIDED_TOUR_TAB_IDS);
const PLACEMENT_SET: ReadonlySet<string> = new Set(GUIDED_TOUR_SPOTLIGHT_PLACEMENTS);
const ACTION_KIND_SET: ReadonlySet<string> = new Set(GUIDED_TOUR_ACTION_KINDS);
const COMMAND_SET: ReadonlySet<string> = new Set(['next', 'prev', 'skip', 'jump']);

const PATTERN_ISO14021_CONTEXT =
  /\b(?:iso\s*[-–]?\s*14021|14021|auto\s*-?\s*declara[cç][aã]o|self\s*-?\s*declaration)\b/i;

const VOCAB_CODE_TO_TOUR_RULE: Readonly<
  Record<
    ForbiddenVocabularyCode,
    { readonly ruleCode: GuidedTourForbiddenRuleCode; readonly replacement: string }
  >
> = Object.freeze({
  FORBIDDEN_TERM_GRI: Object.freeze({
    ruleCode: 'FORBIDDEN_STANDARD_ACRONYM_GRI',
    replacement: 'ISO 14064-1 / ISO 14040 / EIS 3CTA+T',
  }),
  FORBIDDEN_TERM_AESAS: Object.freeze({
    ruleCode: 'FORBIDDEN_ENTITY_ACRONYM_AESAS',
    replacement: 'GAC (Gerenciamento de Áreas Contaminadas)',
  }),
  FORBIDDEN_TERM_GHG_PROTOCOL: Object.freeze({
    ruleCode: 'FORBIDDEN_FRAMEWORK_GHG_PROTOCOL',
    replacement: 'ABNT NBR ISO 14064-1',
  }),
  FORBIDDEN_TERM_ISO14021_CERTIFICATION: Object.freeze({
    ruleCode: 'FORBIDDEN_ISO14021_CERTIFICATION_CLAIM',
    replacement: 'Autodeclaração Ambiental ISO 14021 (primeira parte)',
  }),
});

function freezeTour(tour: GuidedTourDefinition): GuidedTourDefinition {
  const frozenSteps = Object.freeze(tour.steps.map((step) => Object.freeze({ ...step })));
  const frozenRefs = Object.freeze([...tour.normativeRefs]);
  const frozenTags = Object.freeze([...tour.tags]);
  const frozenSecondary = tour.secondaryVerticals
    ? Object.freeze([...tour.secondaryVerticals])
    : undefined;

  return Object.freeze({
    ...tour,
    ...(frozenSecondary !== undefined ? { secondaryVerticals: frozenSecondary } : {}),
    normativeRefs: frozenRefs,
    tags: frozenTags,
    steps: frozenSteps,
  });
}

const RAW_GUIDED_TOURS_MANIFEST: readonly GuidedTourDefinition[] = [
  {
    tourId: 'tour-first-twin-5min',
    audience: 'engineer',
    vertical: 'cross_vertical',
    estimatedMinutes: 5,
    i18nKeyPrefix: 'tours.firstTwin5min',
    defaultLocaleFallbackTitle: 'Primeiro Gêmeo Digital em 5 min',
    summaryPtBr:
      'Construa e inspecione seu primeiro gêmeo digital ambiental em 3D com atualização instantânea de critérios normativos e KPIs executivos.',
    normativeRefs: ['SIRGAS 2000 (EPSG:4674)', 'CONAMA 420/2009'],
    tags: ['onboarding', '3d', 'quickstart', 'gemeo-digital', 'sirgas-2000'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'first-twin-01-vertical',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-vertical]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Escolha a vertical e o sítio georreferenciado',
        bodyPtBr:
          'Selecione a vertical operacional para carregar o preset em SIRGAS 2000 com elementos 3D, campanhas analíticas e condicionantes.',
        expectedActionKind: 'click',
        i18nKey: 'tours.firstTwin5min.steps.vertical',
      },
      {
        stepId: 'first-twin-02-viewport',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="viewport-3d"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Ative o viewport 3D sob demanda',
        bodyPtBr:
          'Abra a cena tridimensional para navegar por poços de monitoramento, camadas de solo, edificações LOD e direção solar em tempo real.',
        expectedActionKind: 'click',
        i18nKey: 'tours.firstTwin5min.steps.viewport',
      },
      {
        stepId: 'first-twin-03-sample',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-form="analytical-sample"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Registre uma leitura analítica de campo',
        bodyPtBr:
          'Informe substância, matriz e concentração para classificar imediatamente a observação em conforme, alerta VP ou ultrapassagem VI.',
        expectedActionKind: 'input',
        i18nKey: 'tours.firstTwin5min.steps.sample',
      },
      {
        stepId: 'first-twin-04-kpis',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-kpi="ecbt-net-brl"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Verifique a atualização imediata dos KPIs',
        bodyPtBr:
          'Confira o recálculo em tempo real do ECBT Score líquido em reais (Ativo − Passivo) e do índice de integridade EIS 3CTA+T.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.firstTwin5min.steps.kpis',
      },
    ],
  },
  {
    tourId: 'tour-gac-conama420',
    audience: 'engineer',
    vertical: 'contaminated_sites',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.gacConama420',
    defaultLocaleFallbackTitle: 'Áreas Contaminadas CONAMA 420 / CETESB DD 125',
    summaryPtBr:
      'Percorra o fluxo completo de Gerenciamento de Áreas Contaminadas (GAC) da avaliação preliminar ao encerramento monitorado.',
    normativeRefs: ['CONAMA 420/2009', 'CETESB DD 125/2021', 'ABNT NBR 15515'],
    tags: ['gac', 'conama-420', 'cetesb', 'dd-125', 'areas-contaminadas', 'risco-tier2'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'gac-01-stages',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="gac-workflow"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Mapeie o estágio oficial de GAC do sítio',
        bodyPtBr:
          'Visualize as transições formais entre Avaliação Preliminar, Investigação Confirmatória, Investigação Detalhada, Avaliação de Risco e Remediação.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.gacConama420.steps.stages',
      },
      {
        stepId: 'gac-02-criteria',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-table="normative-criteria"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Confronte concentrações com VR, VP e VI',
        bodyPtBr:
          'Compare cada resultado de solo e água subterrânea frente aos valores orientadores da Resolução CONAMA 420 e da Decisão de Diretoria CETESB 125/2021.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.gacConama420.steps.criteria',
      },
      {
        stepId: 'gac-03-risk-tier2',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="human-health-risk"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Execute avaliação de risco à saúde humana Tier 2',
        bodyPtBr:
          'Calcule quocientes de perigo (HQ) e risco carcinogênico por via de ingestão, contato dérmico e intrusão de vapores (Johnson & Ettinger).',
        expectedActionKind: 'click',
        i18nKey: 'tours.gacConama420.steps.riskTier2',
      },
      {
        stepId: 'gac-04-closure',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="gac-closure-campaigns"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Valide critérios de encerramento monitorado',
        bodyPtBr:
          'Audite a sequência de campanhas sem ultrapassagens e a tendência não crescente antes de propor reclassificação da área.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.gacConama420.steps.closure',
      },
    ],
  },
  {
    tourId: 'tour-hydrogeology-solvers',
    audience: 'engineer',
    vertical: 'contaminated_sites',
    estimatedMinutes: 10,
    i18nKeyPrefix: 'tours.hydrogeologySolvers',
    defaultLocaleFallbackTitle: 'Solvers 4D de Hidrogeologia — Darcy, Theis, Domenico',
    summaryPtBr:
      'Execute modelagem analítica e numérica de fluxo subterrâneo, rebaixamento transiente e transporte reativo de plumas em 4D.',
    normativeRefs: ['Darcy (1856)', 'Theis (1935)', 'Domenico (1987)', 'Ogata & Banks (1961)'],
    tags: ['hidrogeologia', 'darcy', 'theis', 'domenico', 'pluma-4d', 'solvers'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'hydro-01-darcy',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="darcy-flow"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Calcule fluxo e velocidade linear de Darcy',
        bodyPtBr:
          'Informe condutividade hidráulica, gradiente piezométrico e porosidade efetiva para determinar a velocidade real de percolação no aquífero.',
        expectedActionKind: 'input',
        i18nKey: 'tours.hydrogeologySolvers.steps.darcy',
      },
      {
        stepId: 'hydro-02-theis',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="theis-drawdown"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Simule cone de rebaixamento transiente de Theis',
        bodyPtBr:
          'Avalie transmissividade, coeficiente de armazenamento e vazão de bombeamento para prever o raio de influência em regime transiente e permanente.',
        expectedActionKind: 'input',
        i18nKey: 'tours.hydrogeologySolvers.steps.theis',
      },
      {
        stepId: 'hydro-03-domenico',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="domenico-3d"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Projete transporte 3D Domenico com decaimento',
        bodyPtBr:
          'Simule advecção, dispersão tridimensional, fator de retardamento e biodegradação em cadeias reativas de etenos clorados.',
        expectedActionKind: 'click',
        i18nKey: 'tours.hydrogeologySolvers.steps.domenico',
      },
      {
        stepId: 'hydro-04-timeline4d',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-control="timeline-4d"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Reproduza a evolução temporal 4D na cena 3D',
        bodyPtBr:
          'Navegue pela linha do tempo de campanhas para observar o avanço ou retração da pluma sobre os poços de monitoramento.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.hydrogeologySolvers.steps.timeline4d',
      },
    ],
  },
  {
    tourId: 'tour-kriging-voxels-shadow',
    audience: 'engineer',
    vertical: 'contaminated_sites',
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.krigingVoxelsShadow',
    defaultLocaleFallbackTitle: 'Krigagem 3D, Voxels e Zona de Sombra Lógica',
    summaryPtBr:
      'Modele geoestatística tridimensional com variografia, cubagem de massa por voxels e bloqueio científico da Zona de Sombra Lógica.',
    normativeRefs: ['Matheron (1963)', 'INV-KRIG-006', 'ABNT NBR 15515-3'],
    tags: ['krigagem', 'voxels', 'cubagem', 'sombra-logica', 'geoestatistica'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'krig-01-variogram',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="variogram-3d"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Ajuste o semivariograma 3D e validação cruzada',
        bodyPtBr:
          'Calibre efeito pepita, patamar e alcance para Krigagem Ordinária 3D acompanhando o erro quadrático médio na validação cruzada.',
        expectedActionKind: 'input',
        i18nKey: 'tours.krigingVoxelsShadow.steps.variogram',
      },
      {
        stepId: 'krig-02-voxels',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="voxel-cubage"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Apure cubagem de volume e massa de contaminante',
        bodyPtBr:
          'Inspecione a malha de voxels acima do Valor de Intervenção para obter volume em metros cúbicos, massa total em quilogramas e centro de massa.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.krigingVoxelsShadow.steps.voxels',
      },
      {
        stepId: 'krig-03-shadow-zone',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-toggle="logical-shadow-zone"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Visualize a Zona de Sombra Lógica no modelo 3D',
        bodyPtBr:
          'Habilite a máscara espacial de sombra para destacar regiões além do alcance amostral onde não existe suporte geoestatístico suficiente.',
        expectedActionKind: 'click',
        i18nKey: 'tours.krigingVoxelsShadow.steps.shadowZone',
      },
      {
        stepId: 'krig-04-shadow-guard',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="invariant-krig-006"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Conferência da guarda normativa INV-KRIG-006',
        bodyPtBr:
          'Verifique que áreas com células em sombra lógica bloqueiam automaticamente qualquer alegação de conformidade integral do terreno.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.krigingVoxelsShadow.steps.shadowGuard',
      },
    ],
  },
  {
    tourId: 'tour-ecbt-score-eis',
    audience: 'executive',
    vertical: 'cross_vertical',
    estimatedMinutes: 6,
    i18nKeyPrefix: 'tours.ecbtScoreEis',
    defaultLocaleFallbackTitle: 'Leitura Executiva: ECBT Score Líquido + EIS 3CTA+T',
    summaryPtBr:
      'Domine a hierarquia decisória dos dois indicadores principais: o valor monetário líquido ambiental (ECBT Score) e a integridade científica EIS 3CTA+T.',
    normativeRefs: ['ECBT Valuation Engine', 'EIS 3CTA+T Non-Compensatory Veto'],
    tags: ['executivo', 'ecbt-score', 'eis', '3cta-t', 'veto', 'governanca'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'ecbt-01-headline',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-kpi="ecbt-net-brl"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Leia o ECBT Score Líquido em reais (R$)',
        bodyPtBr:
          'O indicador principal #1 consolida a valoração do ativo ambiental deduzida de passivos, multas potenciais e custos de remediação com banda de incerteza.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.ecbtScoreEis.steps.headline',
      },
      {
        stepId: 'ecbt-02-eis-axes',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-kpi="eis-score5"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Analise os seis eixos geométricos do EIS 3CTA+T',
        bodyPtBr:
          'O indicador de suporte #2 mede Transparência, Auditabilidade, Completude, Tempestividade, Consistência Espacial e Conformidade em escala 0,00 a 5,00.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.ecbtScoreEis.steps.eisAxes',
      },
      {
        stepId: 'ecbt-03-non-compensatory-veto',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="eis-veto-guard"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Entenda o veto não-compensatório (T ou A ≤ 2)',
        bodyPtBr:
          'Mesmo com notas altas nos demais critérios, falha crítica em Transparência ou Auditabilidade dispara veto automático que impede inflação artificial do escore.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.ecbtScoreEis.steps.veto',
      },
      {
        stepId: 'ecbt-04-board-export',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="ecbt-container-v2"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Exporte o sumário executivo rastreável',
        bodyPtBr:
          'Gere o dossiê reproduzível com cada KPI amarrado à sua referência bibliográfica e ao hash SHA-256 do gêmeo digital.',
        expectedActionKind: 'click',
        i18nKey: 'tours.ecbtScoreEis.steps.boardExport',
      },
    ],
  },
  {
    tourId: 'tour-iso14021-seal-verify',
    audience: 'auditor',
    vertical: 'cross_vertical',
    estimatedMinutes: 7,
    i18nKeyPrefix: 'tours.iso14021SealVerify',
    defaultLocaleFallbackTitle: 'Autodeclaração ISO 14021, .ecbt v2 e Verificador QR',
    summaryPtBr:
      'Emita e verifique Autodeclarações Ambientais de primeira parte conforme ISO 14021 em contêineres .ecbt v2 com validação independente por QR.',
    normativeRefs: ['ABNT NBR ISO 14021', 'RFC 8785 (JCS)', 'FIPS 202 (SHA3-256)'],
    tags: ['iso-14021', 'autodeclaracao', 'ecbt-v2', 'qr', 'custodia', 'anti-greenwashing'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'iso14021-01-invariants',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="physical-invariants-l1"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Aprove o portão de invariantes físicos L1',
        bodyPtBr:
          'Antes de selar qualquer partição, o motor valida consistência dimensional, CRS SIRGAS 2000, tratamento de não-detectados, hidráulica e sombra lógica.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.iso14021SealVerify.steps.invariants',
      },
      {
        stepId: 'iso14021-02-self-declaration',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-form="iso14021-declaration"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Emita a Autodeclaração Ambiental ISO 14021',
        bodyPtBr:
          'Informe o responsável técnico e o registro profissional (CREA, CRQ ou CRBio) para compor a autodeclaração de primeira parte com checagem anti-greenwashing.',
        expectedActionKind: 'input',
        i18nKey: 'tours.iso14021SealVerify.steps.declaration',
      },
      {
        stepId: 'iso14021-03-container-v2',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="ecbt-container-v2"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Inspecione o envelope criptográfico .ecbt v2',
        bodyPtBr:
          'Verifique a canonicalização JSON RFC 8785 (JCS), os digests simultâneos SHA-256 e SHA3-256 e os anéis de completude de evidências.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.iso14021SealVerify.steps.containerV2',
      },
      {
        stepId: 'iso14021-04-qr-verify',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="qr-verify-stamp"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Teste o Verificador Público QR offline e online',
        bodyPtBr:
          'Recalcule o resumo criptográfico a partir do QR determinístico para confirmar que nenhum número ou coordenada foi alterado após a emissão.',
        expectedActionKind: 'click',
        i18nKey: 'tours.iso14021SealVerify.steps.qrVerify',
      },
    ],
  },
  {
    tourId: 'tour-licensing-gut',
    audience: 'executive',
    vertical: 'cross_vertical',
    estimatedMinutes: 7,
    i18nKeyPrefix: 'tours.licensingGut',
    defaultLocaleFallbackTitle: 'Licenciamento LP/LI/LO e Priorização GUT',
    summaryPtBr:
      'Controle condicionantes de Licença Prévia, de Instalação e de Operação com matriz GUT, evidências no cofre EDMS e alerta precoce de vencimento.',
    normativeRefs: ['CONAMA 237/1997', 'LC 140/2011', 'Matriz GUT (Kepner-Tregoe)'],
    tags: ['licenciamento', 'lp', 'li', 'lo', 'condicionantes', 'gut'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'lic-01-phases',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="license-phases"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Estruture o portfólio de licenças LP, LI e LO',
        bodyPtBr:
          'Acompanhe o ciclo de vigência de cada fase do licenciamento ambiental e identifique rapidamente obrigações próximas do vencimento.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.licensingGut.steps.phases',
      },
      {
        stepId: 'lic-02-gut-matrix',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-table="gut-prioritization"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Priorize condicionantes pela matriz GUT',
        bodyPtBr:
          'Ordene a fila de ação pelo produto Gravidade × Urgência × Tendência para direcionar orçamento e equipe ao maior risco regulatório.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.licensingGut.steps.gutMatrix',
      },
      {
        stepId: 'lic-03-evidence-link',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="condition-evidence"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Anexe comprovantes com hash SHA-256 no cofre',
        bodyPtBr:
          'Associe protocolos de entrega, laudos e relatórios de atendimento ao identificador imutável do documento no cofre EDMS.',
        expectedActionKind: 'click',
        i18nKey: 'tours.licensingGut.steps.evidenceLink',
      },
      {
        stepId: 'lic-04-threat-alert',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-kpi="gut-progress"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Monitore o indicador de saúde da licença',
        bodyPtBr:
          'Confira o percentual ponderado GUT de atendimento e elimine condições que sinalizem ameaça de suspensão ou multa.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.licensingGut.steps.threatAlert',
      },
    ],
  },
  {
    tourId: 'tour-ohs-nr15-3d',
    audience: 'engineer',
    vertical: 'occupational_ohs',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.ohsNr153d',
    defaultLocaleFallbackTitle: 'SST / Saúde Ocupacional 3D e NRs',
    summaryPtBr:
      'Integre higiene ocupacional em 3D com cálculos de ruído, calor IBUTG, agentes químicos da NR-15 e hierarquia de controles ISO 45001.',
    normativeRefs: ['NR-01 (PGR)', 'NR-15 (Anexos 1, 3 e 11)', 'ABNT NBR ISO 45001'],
    tags: ['sst', 'ohs', 'nr-15', 'ibutg', 'dosimetria', 'iso-45001'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'ohs-01-risk-map',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="ohs-risk-map-3d"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Mapeie zonas de exposição ocupacional em 3D',
        bodyPtBr:
          'Ative a vertical de Saúde e Segurança Ocupacional para visualizar setores críticos de ruído, carga térmica e vapores diretamente na planta 3D.',
        expectedActionKind: 'click',
        i18nKey: 'tours.ohsNr153d.steps.riskMap',
      },
      {
        stepId: 'ohs-02-nr15-dosimetry',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="ohs-nr15-dosimetry"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Calcule dosimetria de ruído, IBUTG e químicos NR-15',
        bodyPtBr:
          'Insira jornadas, níveis equivalentes em dB(A), temperaturas de bulbo e concentrações atmosféricas para avaliar enquadramento nos limites de tolerância.',
        expectedActionKind: 'input',
        i18nKey: 'tours.ohsNr153d.steps.dosimetry',
      },
      {
        stepId: 'ohs-03-iso45001',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="ohs-controls-iso45001"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Priorize controles pela hierarquia ISO 45001',
        bodyPtBr:
          'Estruture planos de ação priorizando eliminação, substituição e controles de engenharia antes de medidas administrativas e EPIs.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.ohsNr153d.steps.iso45001',
      },
      {
        stepId: 'ohs-04-pgr-bundle',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="ohs-audit-summary"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Consolide evidências auditáveis para o PGR',
        bodyPtBr:
          'Gere o resumo técnico georreferenciado de exposição ocupacional pronto para compor o inventário de riscos do PGR (NR-01).',
        expectedActionKind: 'observe',
        i18nKey: 'tours.ohsNr153d.steps.pgrBundle',
      },
    ],
  },
  {
    tourId: 'tour-ghg-iso14064',
    audience: 'executive',
    vertical: 'atmospheric_emissions',
    estimatedMinutes: 7,
    i18nKeyPrefix: 'tours.ghgIso14064',
    defaultLocaleFallbackTitle: 'Inventário de GEE ISO 14064-1 Escopos 1, 2 e 3',
    summaryPtBr:
      'Construa inventários de gases de efeito estufa aderentes à ISO 14064-1 com fatores versionados, incerteza IPCC e trilha pronta para verificação ISO 14064-3.',
    normativeRefs: ['ABNT NBR ISO 14064-1:2022', 'ABNT NBR ISO 14064-3', 'IPCC AR6'],
    tags: ['gee', 'ghg', 'iso-14064', 'escopo-1', 'escopo-2', 'escopo-3', 'ipcc'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'ghg-01-boundaries',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-panel="ghg-iso14064-scopes"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Defina fronteiras organizacionais ISO 14064-1',
        bodyPtBr:
          'Revise a separação entre emissões diretas (Escopo 1), indiretas de energia (Escopo 2) e demais categorias da cadeia de valor (Escopo 3).',
        expectedActionKind: 'observe',
        i18nKey: 'tours.ghgIso14064.steps.boundaries',
      },
      {
        stepId: 'ghg-02-activity-input',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-form="ghg-activity-entry"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Registre fontes e fatores de emissão versionados',
        bodyPtBr:
          'Lance quantidades de combustível, eletricidade ou logística selecionando fatores de emissão rastreáveis com referência normativa explícita.',
        expectedActionKind: 'input',
        i18nKey: 'tours.ghgIso14064.steps.activityInput',
      },
      {
        stepId: 'ghg-03-uncertainty',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-panel="ghg-ipcc-uncertainty"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Audite a propagação de incerteza IPCC',
        bodyPtBr:
          'Inspecione o intervalo de incerteza combinado (aditivo e multiplicativo) para priorizar melhorias na qualidade dos dados de atividade.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.ghgIso14064.steps.uncertainty',
      },
      {
        stepId: 'ghg-04-totals',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-kpi="ghg-total-tco2e"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Valide o balanço consolidado em tCO2e',
        bodyPtBr:
          'Confira os subtotais por escopo e a memória de cálculo pronta para autodeclaração transparente ou revisão independente ISO 14064-3.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.ghgIso14064.steps.totals',
      },
    ],
  },
  {
    tourId: 'tour-lca-iso14040',
    audience: 'engineer',
    vertical: 'cross_vertical',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.lcaIso14040',
    defaultLocaleFallbackTitle: 'Avaliação de Ciclo de Vida ACV vinculada ao 3D',
    summaryPtBr:
      'Execute estudos de Avaliação de Ciclo de Vida (ISO 14040/14044) com rastreamento de hotspots e vínculo criptográfico à revisão ativa do modelo 3D.',
    normativeRefs: ['ABNT NBR ISO 14040', 'ABNT NBR ISO 14044'],
    tags: ['acv', 'lca', 'iso-14040', 'iso-14044', 'hotspots', 'pegada-hidrica'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'lca-01-functional-unit',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-panel="lca-iso14040-scope"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Estabeleça objetivo, escopo e unidade funcional',
        bodyPtBr:
          'Configure a fronteira do sistema (berço ao portão ou berço ao túmulo) e a unidade funcional conforme os requisitos da ISO 14040 e 14044.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.lcaIso14040.steps.functionalUnit',
      },
      {
        stepId: 'lca-02-stages',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-table="lca-stages"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Vincule etapas de massa e energia aos elementos 3D',
        bodyPtBr:
          'Parametrize massas, fatores GWP (kg CO2e/kg), consumo hídrico e energia primária em MJ diretamente associados aos componentes do gêmeo.',
        expectedActionKind: 'input',
        i18nKey: 'tours.lcaIso14040.steps.stages',
      },
      {
        stepId: 'lca-03-hotspots',
        targetTabId: 'ghgLca',
        targetDataSelector: '[data-ecbyts-kpi="lca-hotspot-stage"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Identifique o hotspot dominante do ciclo de vida',
        bodyPtBr:
          'Localize automaticamente a etapa com maior contribuição para mudanças climáticas, pegada hídrica e demanda energética.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.lcaIso14040.steps.hotspots',
      },
      {
        stepId: 'lca-04-revision-binding',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="lca-model-binding"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Verifique o vínculo com a revisão ativa do modelo',
        bodyPtBr:
          'Confirme que o resultado da ACV corresponde exatamente ao digest da revisão corrente do gêmeo 3D, eliminando números obsoletos.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.lcaIso14040.steps.revisionBinding',
      },
    ],
  },
  {
    tourId: 'tour-agro-carbon-mrv',
    audience: 'engineer',
    vertical: 'agro_carbon_mrv',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.agroCarbonMrv',
    defaultLocaleFallbackTitle: 'Vertical Agropecuária e Carbono MRV',
    summaryPtBr:
      'Modele carbono orgânico do solo, emissões pecuárias, conservação de solo (USLE/SCS) e reporte MRV georreferenciado por talhão.',
    normativeRefs: ['IPCC 2019 Refinement (AFOLU)', 'ISO 14064-1', 'ISO 14021'],
    tags: ['agro', 'agropecuaria', 'carbono', 'mrv', 'solo', 'usle', 'ods'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'agro-01-preset',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-vertical="agro_carbon_mrv"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Carregue o gêmeo digital de talhões e manejo',
        bodyPtBr:
          'Abra a vertical Agropecuária e Carbono MRV com polígonos de cultivo, pastagens, pontos de amostragem de solo e balanço hídrico.',
        expectedActionKind: 'click',
        i18nKey: 'tours.agroCarbonMrv.steps.preset',
      },
      {
        stepId: 'agro-02-soil-stock',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="agro-soil-carbon"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Quantifique estoque de carbono no solo e rebanho',
        bodyPtBr:
          'Calcule remoções em plantio direto, emissões de N2O de fertilizantes e metano entérico utilizando fatores IPCC por sistema produtivo.',
        expectedActionKind: 'input',
        i18nKey: 'tours.agroCarbonMrv.steps.soilStock',
      },
      {
        stepId: 'agro-03-usle-erosion',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="usle-soil-loss"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Avalie perda de solo USLE e escoamento SCS-CN',
        bodyPtBr:
          'Combine declividade do terreno, erodibilidade e cobertura vegetal para estimar erosão laminar anual e dimensionar terraços de contenção.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.agroCarbonMrv.steps.usleErosion',
      },
      {
        stepId: 'agro-04-mrv-declaration',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="agro-mrv-sdg"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Empacote evidências MRV e aderência aos ODS',
        bodyPtBr:
          'Vincule o balanço líquido de carbono aos ODS da ONU e emita autodeclaração ISO 14021 lastreada em amostras georreferenciadas.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.agroCarbonMrv.steps.mrvDeclaration',
      },
    ],
  },
  {
    tourId: 'tour-forestry-biomass',
    audience: 'engineer',
    vertical: 'forestry_biomass',
    secondaryVerticals: ['agro_carbon_mrv'],
    estimatedMinutes: 7,
    i18nKeyPrefix: 'tours.forestryBiomass',
    defaultLocaleFallbackTitle: 'Vertical Florestal e Biomassa',
    summaryPtBr:
      'Calcule inventário florestal, equações alométricas de biomassa e carbono, limites de reserva legal e custódia multi-campanha.',
    normativeRefs: ['IPCC AFOLU Biomass', 'Código Florestal (Lei 12.651/2012)', 'ISO 14064-1'],
    tags: ['florestal', 'biomassa', 'alometria', 'car', 'reserva-legal', 'carbono'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'forest-01-plots',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="forestry-inventory-3d"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Inspecione parcelas florestais no modelo 3D',
        bodyPtBr:
          'Visualize talhões de manejo, Áreas de Preservação Permanente (APPs) e parcelas amostrais sobre o modelo digital de elevação.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.forestryBiomass.steps.plots',
      },
      {
        stepId: 'forest-02-allometry',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-panel="forestry-biomass-allometry"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Calcule biomassa aérea, radicular e tCO2e',
        bodyPtBr:
          'Aplique equações alométricas a partir de DAP, altura média e densidade básica da madeira para estimar o estoque de carbono florestal.',
        expectedActionKind: 'input',
        i18nKey: 'tours.forestryBiomass.steps.allometry',
      },
      {
        stepId: 'forest-03-boundary',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="laia-boundary-audit"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Audite polígonos de CAR e reserva legal',
        bodyPtBr:
          'Confirme por algoritmo ponto-em-polígono que todas as parcelas inventariadas pertencem ao perímetro produtivo ou de conservação declarado.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.forestryBiomass.steps.boundary',
      },
      {
        stepId: 'forest-04-custody',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="forestry-mrv-package"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Consolide custódia multi-campanha de biomassa',
        bodyPtBr:
          'Registre o incremento anual de carbono em dossiê canônico com hashes SHA-256/SHA3-256 para auditorias de restauração e manejo.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.forestryBiomass.steps.custody',
      },
    ],
  },
  {
    tourId: 'tour-mining-dams-anm',
    audience: 'engineer',
    vertical: 'mining_aggregates',
    secondaryVerticals: ['geotech_dams'],
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.miningDamsAnm',
    defaultLocaleFallbackTitle: 'Vertical Mineração, Barragens e Estabilidade Geotécnica',
    summaryPtBr:
      'Avalie estabilidade de taludes (Bishop), vibração de desmontes (NBR 9653) e aderência regulatória de barragens e operações minerárias junto à ANM.',
    normativeRefs: ['Resolução ANM 95/2022', 'Lei 12.334/2010 (PNSB)', 'ABNT NBR 9653'],
    tags: ['mineracao', 'barragens', 'anm', 'pnsb', 'geotecnia', 'bishop', 'ppv'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'mining-01-pit-dam',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-vertical="mining_aggregates"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Explore cava, pilha de estéril e barragem em 3D',
        bodyPtBr:
          'Carregue a vertical de Mineração para inspecionar a geometria de bancos, estruturas de contenção e instrumentação geotécnica.',
        expectedActionKind: 'click',
        i18nKey: 'tours.miningDamsAnm.steps.pitDam',
      },
      {
        stepId: 'mining-02-bishop-fs',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="bishop-slices"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Calcule fator de segurança pelo método de Bishop',
        bodyPtBr:
          'Simule equilíbrio limite por fatias sob diferentes níveis de poropressão e verifique a margem frente ao fator de segurança mínimo normativo.',
        expectedActionKind: 'input',
        i18nKey: 'tours.miningDamsAnm.steps.bishopFs',
      },
      {
        stepId: 'mining-03-blast-ppv',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="blast-vibration-ppv"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Monitore vibração de desmonte (PPV — NBR 9653)',
        bodyPtBr:
          'Estime velocidade de partícula de pico por carga máxima por espera e distância escalonada para proteger estruturas e comunidades vizinhas.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.miningDamsAnm.steps.blastPpv',
      },
      {
        stepId: 'mining-04-anm-compliance',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="mining-anm-pnsb"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Audite obrigações ANM e segurança de barragens',
        bodyPtBr:
          'Verifique a conformidade de inspeções regulares, balanço hídrico de rejeitos e prontidão do plano de ação de emergência.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.miningDamsAnm.steps.anmCompliance',
      },
    ],
  },
  {
    tourId: 'tour-air-noise-plumes',
    audience: 'engineer',
    vertical: 'atmospheric_emissions',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.airNoisePlumes',
    defaultLocaleFallbackTitle: 'Emissões Atmosféricas, Ruído e Vibração',
    summaryPtBr:
      'Modele dispersão atmosférica gaussiana, propagação acústica ambiental (NBR 10151), plumas térmicas e impacto sobre receptores sensíveis em 3D.',
    normativeRefs: ['CONAMA 491/2018', 'ABNT NBR 10151', 'Pasquill-Gifford'],
    tags: ['emissoes', 'ar', 'pluma-gaussiana', 'ruido', 'vibracao', 'nbr-10151'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'air-01-gaussian-plume',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="gaussian-plume"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Modele dispersão atmosférica por pluma gaussiana',
        bodyPtBr:
          'Informe taxa de emissão, altura efetiva de chaminé, velocidade do vento e classe de estabilidade atmosférica para mapear concentrações no solo.',
        expectedActionKind: 'input',
        i18nKey: 'tours.airNoisePlumes.steps.gaussianPlume',
      },
      {
        stepId: 'air-02-noise-prop',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="noise-propagation"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Calcule propagação e soma de ruído em dB(A)',
        bodyPtBr:
          'Combine múltiplas fontes pontuais com atenuação geométrica e confronte o nível resultante nos limites da propriedade com a ABNT NBR 10151.',
        expectedActionKind: 'input',
        i18nKey: 'tours.airNoisePlumes.steps.noiseProp',
      },
      {
        stepId: 'air-03-thermal-vibration',
        targetTabId: 'solvers',
        targetDataSelector: '[data-ecbyts-solver="thermal-plume"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Inspecione pluma térmica e limites de vibração',
        bodyPtBr:
          'Avalie elevação térmica em corpos receptores de efluentes e atenuação vibratória em construções adjacentes ao empreendimento.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.airNoisePlumes.steps.thermalVibration',
      },
      {
        stepId: 'air-04-3d-receptors',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="sensitive-receptors-3d"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Audite receptores sensíveis no modelo 3D',
        bodyPtBr:
          'Localize escolas, residências e estações de monitoramento sob alerta de ultrapassagem e vincule medidas mitigadoras rastreáveis.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.airNoisePlumes.steps.receptors3d',
      },
    ],
  },
  {
    tourId: 'tour-drop-to-twin-lims',
    audience: 'engineer',
    vertical: 'contaminated_sites',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.dropToTwinLims',
    defaultLocaleFallbackTitle: 'Ingestão Drop-to-Twin, LIMS/EDD e TUPLAx',
    summaryPtBr:
      'Transforme laudos laboratoriais, planilhas LIMS/EDD e tabelas OCR em observações auditáveis com consenso TUPLAx e cadeia de Merkle.',
    normativeRefs: ['ABNT NBR ISO/IEC 17025', 'INV-ND-003', 'TUPLAx Consensus'],
    tags: ['ingestao', 'drop-to-twin', 'lims', 'edd', 'tuplax', 'ocr', 'merkle'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'ingest-01-dropzone',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="drop-to-twin"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Classifique arquivos no motor Drop-to-Twin',
        bodyPtBr:
          'Arraste arquivos CSV/EDD, GeoJSON, perfis LAS ou laudos PDF para que o planejador proponha o fluxo de ingestão adequado.',
        expectedActionKind: 'click',
        i18nKey: 'tours.dropToTwinLims.steps.dropzone',
      },
      {
        stepId: 'ingest-02-lims-parser',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="lims-edd-parser"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Processe planilhas LIMS/EDD e censura (< LQ)',
        bodyPtBr:
          'Interprete múltiplos perfis de laboratórios acreditados ISO/IEC 17025 preservando datas exatas e bandeiras de não-detectados (INV-ND-003).',
        expectedActionKind: 'input',
        i18nKey: 'tours.dropToTwinLims.steps.limsParser',
      },
      {
        stepId: 'ingest-03-tuplax',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="tuplax-consensus"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Adjudique divergências no consenso TUPLAx',
        bodyPtBr:
          'Revise a matriz de consenso multi-extrator ordenada por entropia de Shannon e registre a decisão humana em células com divergência.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.dropToTwinLims.steps.tuplax',
      },
      {
        stepId: 'ingest-04-merkle-custody',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="merkle-ingestion-chain"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Confirme a cadeia tripla de custódia Merkle',
        bodyPtBr:
          'Valide a prova de inclusão de qualquer amostra desde a raiz de Merkle até o digest SHA-256 do arquivo bruto entregue pelo laboratório.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.dropToTwinLims.steps.merkleCustody',
      },
    ],
  },
  {
    tourId: 'tour-gis-bim-3dtiles',
    audience: 'engineer',
    vertical: 'cross_vertical',
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.gisBim3dtiles',
    defaultLocaleFallbackTitle: 'Intercâmbio GIS/SIRGAS 2000, LAS 2.0, IFC e 3D Tiles',
    summaryPtBr:
      'Garanta interoperabilidade aberta com transformação geodésica IBGE, GeoJSON/KML, perfilagem LAS 2.0, modelos BIM/IFC e exportação 3D Tiles.',
    normativeRefs: ['IBGE SIRGAS 2000 (RPR 01/2005)', 'CWLS LAS 2.0', 'ISO 16739 (IFC)', 'OGC 3D Tiles'],
    tags: ['gis', 'sirgas-2000', 'las-2.0', 'ifc', 'bim', '3d-tiles', 'gltf'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'gis-01-sirgas2000',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="geodesy-sirgas2000"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Converta coordenadas SAD-69 e UTM para SIRGAS 2000',
        bodyPtBr:
          'Aplique a transformação de Helmert com parâmetros oficiais do IBGE e valide o invariante geodésico INV-CRS-002 antes de importar dados.',
        expectedActionKind: 'input',
        i18nKey: 'tours.gisBim3dtiles.steps.sirgas2000',
      },
      {
        stepId: 'gis-02-geojson-las',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="gis-las20-codec"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Importe camadas GeoJSON/KML e perfilagens LAS 2.0',
        bodyPtBr:
          'Carregue perímetros vetoriais de sítios e curvas geofísicas de sondagens mantendo rastreabilidade de unidades e valores nulos.',
        expectedActionKind: 'click',
        i18nKey: 'tours.gisBim3dtiles.steps.geojsonLas',
      },
      {
        stepId: 'gis-03-ifc-cad',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="cad-bim-interchange"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Integre estruturas BIM/IFC, DXF 3D e OBJ',
        bodyPtBr:
          'Incorpore edificações, tanques e obras geotécnicas de projetos executivos preservando camadas semânticas e posicionamento métrico.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.gisBim3dtiles.steps.ifcCad',
      },
      {
        stepId: 'gis-04-3dtiles-gltf',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="export-3dtiles-gltf"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Exporte em glTF 2.0 e OGC 3D Tiles abertos',
        bodyPtBr:
          'Gere pacotes padronizados de visualização tridimensional prontos para publicação em portais GIS corporativos sem aprisionamento.',
        expectedActionKind: 'click',
        i18nKey: 'tours.gisBim3dtiles.steps.tilesGltf',
      },
    ],
  },
  {
    tourId: 'tour-scenarios-mca-topsis',
    audience: 'engineer',
    vertical: 'contaminated_sites',
    estimatedMinutes: 8,
    i18nKeyPrefix: 'tours.scenariosMcaTopsis',
    defaultLocaleFallbackTitle: 'Cenários de Remediação e Análise Multicritério TOPSIS',
    summaryPtBr:
      'Compare rotas de remediação por custo, prazo, carbono e risco usando TOPSIS, fronteira de Pareto, sensibilidade de pesos e diff entre revisões.',
    normativeRefs: ['Hwang & Yoon (1981) TOPSIS', 'ISO 18504 (Sustainable Remediation)'],
    tags: ['cenarios', 'remediacao', 'mca', 'topsis', 'pareto', 'sensibilidade'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'mca-01-alternatives',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="remediation-scenarios"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Compare alternativas tecnológicas de intervenção',
        bodyPtBr:
          'Cadastre cenários como bombeamento e tratamento, oxidação química in situ, biorremediação e atenuação natural monitorada.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.scenariosMcaTopsis.steps.alternatives',
      },
      {
        stepId: 'mca-02-topsis',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="mca-topsis-matrix"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Execute o ranqueamento multicritério TOPSIS',
        bodyPtBr:
          'Defina pesos para CAPEX, OPEX, tempo até meta de remediação, emissões secundárias e risco residual para calcular a proximidade ao ideal.',
        expectedActionKind: 'input',
        i18nKey: 'tours.scenariosMcaTopsis.steps.topsis',
      },
      {
        stepId: 'mca-03-pareto-sensitivity',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="pareto-sensitivity"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Audite a fronteira de Pareto e sensibilidade',
        bodyPtBr:
          'Identifique opções não dominadas e verifique se o cenário líder permanece estável sob variações plausíveis de pesos decisórios.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.scenariosMcaTopsis.steps.paretoSensitivity',
      },
      {
        stepId: 'mca-04-version-diff',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="twin-revision-diff"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Compare revisões 3D antes da aprovação final',
        bodyPtBr:
          'Inspecione o diff geométrico e financeiro entre a linha de base e o cenário selecionado para documentar a justificativa técnica.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.scenariosMcaTopsis.steps.versionDiff',
      },
    ],
  },
  {
    tourId: 'tour-formal-z3-lean4-milp',
    audience: 'engineer',
    vertical: 'cross_vertical',
    estimatedMinutes: 10,
    i18nKeyPrefix: 'tours.formalZ3Lean4Milp',
    defaultLocaleFallbackTitle: 'Verificação Formal Z3/Lean 4 e Otimização Exata MILP',
    summaryPtBr:
      'Eleve a confiabilidade do gêmeo digital com provas formais SMT-LIB2 (Z3), espelho normativo em Lean 4, otimização exata MILP e alocação forense NNLS.',
    normativeRefs: ['SMT-LIB 2.6 (Z3)', 'Lean 4 Normative Mirror', 'MILP Exact Optimization'],
    tags: ['verificacao-formal', 'z3', 'smt-lib', 'lean4', 'milp', 'otimizacao', 'nnls'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'formal-01-smt-z3',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="smt-z3-verifier"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Gere provas racionais exatas SMT-LIB2 para Z3',
        bodyPtBr:
          'Emita verificações formais em aritmética racional exata (sem erro de ponto flutuante) para balanço de massa, redes hidráulicas e limites normativos.',
        expectedActionKind: 'click',
        i18nKey: 'tours.formalZ3Lean4Milp.steps.smtZ3',
      },
      {
        stepId: 'formal-02-lean4-spec',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="lean4-normative-proof"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Inspecione o módulo normativo em Lean 4',
        bodyPtBr:
          'Verifique a especificação mecanizada da classificação CONAMA/CETESB, do cálculo exato do ECBT Score em centavos e do veto não-compensatório EIS.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.formalZ3Lean4Milp.steps.lean4Spec',
      },
      {
        stepId: 'formal-03-milp-mesh',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="milp-sampling-mesh"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Otimize malha amostral e plano de remediação (MILP)',
        bodyPtBr:
          'Resolva o problema de alocação ótima de poços e intervenções de SST/remediação sob teto orçamentário comparando o ganho frente à heurística gulosa.',
        expectedActionKind: 'input',
        i18nKey: 'tours.formalZ3Lean4Milp.steps.milpMesh',
      },
      {
        stepId: 'formal-04-inverse-allocation',
        targetTabId: 'formalOpt',
        targetDataSelector: '[data-ecbyts-panel="inverse-source-nnls"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Execute alocação forense inversa (NNLS) e prova L2',
        bodyPtBr:
          'Estime a contribuição não negativa de múltiplas fontes candidatas em receptores a jusante e confirme o atestado de verificação formal L2.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.formalZ3Lean4Milp.steps.inverseAllocation',
      },
    ],
  },
  {
    tourId: 'tour-offline-field-iot',
    audience: 'engineer',
    vertical: 'geotech_dams',
    secondaryVerticals: ['contaminated_sites', 'mining_aggregates'],
    estimatedMinutes: 7,
    i18nKeyPrefix: 'tours.offlineFieldIot',
    defaultLocaleFallbackTitle: 'Coleta de Campo Offline-First e Telemetria IoT',
    summaryPtBr:
      'Execute campanhas em campo sem conectividade com recuperação IndexedDB, fotolog georreferenciado 3D e ingestão contínua de sensores IoT geotécnicos.',
    normativeRefs: ['Offline-First Checkpoint Protocol', 'Telemetry Ingestion Contract'],
    tags: ['campo', 'offline', 'iot', 'telemetria', 'piezometros', 'geotecnia', 'indexeddb'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'field-01-invites',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="field-collection-invites"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Emita convites escopados para equipes de campo',
        bodyPtBr:
          'Crie tokens temporários e revogáveis atribuindo técnicos a piezômetros, inclinômetros e poços específicos da campanha.',
        expectedActionKind: 'click',
        i18nKey: 'tours.offlineFieldIot.steps.invites',
      },
      {
        stepId: 'field-02-offline-queue',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="offline-sync-queue"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Opere offline com checkpoint e fila idempotente',
        bodyPtBr:
          'Grave leituras localmente em IndexedDB sem risco de perda de dados e sincronize automaticamente com backoff exponencial ao recuperar sinal.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.offlineFieldIot.steps.offlineQueue',
      },
      {
        stepId: 'field-03-iot-telemetry',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="iot-sensor-registry"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Ingira lotes de telemetria IoT em tempo real',
        bodyPtBr:
          'Monitore séries de poropressão, nível freático e deslocamento geotécnico priorizando automaticamente a fila de inspeção em anomalias.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.offlineFieldIot.steps.iotTelemetry',
      },
      {
        stepId: 'field-04-adjudicate',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="field-photolog-3d"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Adjudique fotos georreferenciadas na cena 3D',
        bodyPtBr:
          'Inspecione o registro fotográfico espacializado e aprove formalmente as leituras de campo antes de publicá-las na revisão oficial.',
        expectedActionKind: 'click',
        i18nKey: 'tours.offlineFieldIot.steps.adjudicate',
      },
    ],
  },
  {
    tourId: 'tour-corporate-ai-mcp',
    audience: 'ai_agent',
    vertical: 'corporate_ai',
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.corporateAiMcp',
    defaultLocaleFallbackTitle: 'Curso de IA Corporativo e Uso via Agentes MCP',
    summaryPtBr:
      'Capacite equipes técnicas em engenharia de agentes corporativos e conecte agentes MCP aos contratos determinísticos e guardrails do ecbyts-zero.',
    normativeRefs: ['Model Context Protocol (MCP)', 'AI Harness Governance'],
    tags: ['ia-corporativa', 'curso-ia', 'mcp', 'agentes', 'evals', 'guardrails'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'ai-01-curriculum',
        targetTabId: 'catalog',
        targetDataSelector: '[data-ecbyts-panel="corporate-ai-course"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Explore a trilha de 12 módulos de IA Corporativa',
        bodyPtBr:
          'Percorra fundamentos de harness, loops, grafos determinísticos, catálogo de falhas, evals, segurança e economia operacional de agentes.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.corporateAiMcp.steps.curriculum',
      },
      {
        stepId: 'ai-02-mcp-contracts',
        targetTabId: 'catalog',
        targetDataSelector: '[data-ecbyts-panel="mcp-agent-contracts"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Integre agentes via MCP e seletores semânticos',
        bodyPtBr:
          'Consulte KPIs, diagnósticos e contratos JSON estruturados por ferramentas MCP e atributos [data-ecbyts-*] sem fragilidade de scraping visual.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.corporateAiMcp.steps.mcpContracts',
      },
      {
        stepId: 'ai-03-guardrails',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="rbac-audit-trail"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Audite RBAC, menor privilégio e aprovação humana',
        bodyPtBr:
          'Verifique que toda ação sensível exige permissão explícita, registro na trilha encadeada de auditoria e revisão do responsável técnico.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.corporateAiMcp.steps.guardrails',
      },
      {
        stepId: 'ai-04-intake',
        targetTabId: 'catalog',
        targetDataSelector: '[data-ecbyts-form="consulting-intake"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Qualifique turma corporativa ou implantação MCP',
        bodyPtBr:
          'Registre perfil da equipe, verticais prioritárias e escopo para estruturar o programa de capacitação em IA e automação auditável.',
        expectedActionKind: 'input',
        i18nKey: 'tours.corporateAiMcp.steps.intake',
      },
    ],
  },
  {
    tourId: 'tour-agency-cetesb-ibama-audit',
    audience: 'environmental_agency',
    vertical: 'cross_vertical',
    secondaryVerticals: ['contaminated_sites', 'geotech_dams', 'atmospheric_emissions'],
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.agencyCetesbIbamaAudit',
    defaultLocaleFallbackTitle: 'Auditoria por Órgãos Ambientais — CETESB / IBAMA / SEMAD',
    summaryPtBr:
      'Roteiro dedicado a analistas e fiscais de órgãos ambientais (CETESB, IBAMA, SEMAD) para inspeção independente de dossiês 3D, custódia laboratorial e autodeclarações.',
    normativeRefs: ['CONAMA 420/2009', 'CETESB DD 125/2021', 'LC 140/2011', 'ABNT NBR ISO 14021'],
    tags: ['orgao-ambiental', 'cetesb', 'ibama', 'semad', 'fiscalizacao', 'auditoria-publica'],
    requires3dViewport: true,
    steps: [
      {
        stepId: 'agency-01-readonly-grant',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="institutional-share-grant"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Acesse a concessão institucional somente-leitura',
        bodyPtBr:
          'Inspecione o escopo, o prazo de validade e as camadas liberadas ao analista da CETESB, IBAMA ou SEMAD sem risco de alteração do processo original.',
        expectedActionKind: 'observe',
        i18nKey: 'tours.agencyCetesbIbamaAudit.steps.readonlyGrant',
      },
      {
        stepId: 'agency-02-shadow-and-norms',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-panel="agency-spatial-audit"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Verifique cobertura amostral e Zona de Sombra 3D',
        bodyPtBr:
          'Confronte no gêmeo tridimensional a malha de poços, os receptores sensíveis, a Zona de Sombra Lógica e o enquadramento perante CONAMA 420 e DD 125.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.agencyCetesbIbamaAudit.steps.shadowAndNorms',
      },
      {
        stepId: 'agency-03-raw-custody',
        targetTabId: 'ingestionBi',
        targetDataSelector: '[data-ecbyts-panel="merkle-ingestion-chain"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Rastreie cada número até o laudo bruto original',
        bodyPtBr:
          'Confirme a prova criptográfica de inclusão na árvore de Merkle ligando concentrações reportadas ao arquivo original do laboratório acreditado e à trilha TUPLAx.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.agencyCetesbIbamaAudit.steps.rawCustody',
      },
      {
        stepId: 'agency-04-independent-verify',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="qr-verify-stamp"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Recalcule a integridade da Autodeclaração ISO 14021',
        bodyPtBr:
          'Valide de forma independente o registro ART/TRT do responsável técnico, os invariantes físicos L1 e os digests SHA-256/SHA3-256 do pacote .ecbt v2.',
        expectedActionKind: 'click',
        i18nKey: 'tours.agencyCetesbIbamaAudit.steps.independentVerify',
      },
    ],
  },
  {
    tourId: 'tour-ma-due-diligence-witness',
    audience: 'auditor',
    vertical: 'cross_vertical',
    secondaryVerticals: ['contaminated_sites', 'mining_aggregates'],
    estimatedMinutes: 9,
    i18nKeyPrefix: 'tours.maDueDiligenceWitness',
    defaultLocaleFallbackTitle: 'Due Diligence M&A e Cadeia de Testemunhas Multi-Parte',
    summaryPtBr:
      'Conduza diligência ambiental para fusões, aquisições e financiamentos validando passivos monetizados, exposição litigiosa e recibos de testemunhas multi-parte.',
    normativeRefs: ['RFC 3161 (Timestamping)', 'Ed25519 Quorum', 'LGPD (Lei 13.709/2018)'],
    tags: ['ma', 'due-diligence', 'testemunhas', 'witness', 'rfc-3161', 'passivo-ambiental'],
    requires3dViewport: false,
    steps: [
      {
        stepId: 'ma-01-valuation-band',
        targetTabId: 'studio',
        targetDataSelector: '[data-ecbyts-kpi="ecbt-net-brl"]',
        spotlightPlacement: 'bottom',
        headlinePtBr: 'Audite o passivo monetizado e banda de incerteza',
        bodyPtBr:
          'Examine a composição do ECBT Score líquido em BRL, os custos estimados de remediação e o intervalo de confiança gerado por simulação determinística.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.maDueDiligenceWitness.steps.valuationBand',
      },
      {
        stepId: 'ma-02-litigation-licenses',
        targetTabId: 'compliance',
        targetDataSelector: '[data-ecbyts-panel="litigation-license-portfolio"]',
        spotlightPlacement: 'right',
        headlinePtBr: 'Revise licenças, condicionantes e contingências',
        bodyPtBr:
          'Verifique a situação de LP/LI/LO, eventuais condicionantes expiradas e a exposição financeira agregada a autos de infração ou ações civis.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.maDueDiligenceWitness.steps.litigationLicenses',
      },
      {
        stepId: 'ma-03-witness-chain',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="witness-receipt-chain"]',
        spotlightPlacement: 'left',
        headlinePtBr: 'Valide a cadeia de testemunhas multi-parte',
        bodyPtBr:
          'Confira recibos criptográficos assinados por vendedor, comprador e auditor independente ancorados em carimbo de tempo RFC 3161.',
        expectedActionKind: 'verify_kpi',
        i18nKey: 'tours.maDueDiligenceWitness.steps.witnessChain',
      },
      {
        stepId: 'ma-04-lgpd-edms-export',
        targetTabId: 'seal',
        targetDataSelector: '[data-ecbyts-panel="ecbt-container-v2"]',
        spotlightPlacement: 'top',
        headlinePtBr: 'Confirme quórum de assinaturas e pacote de fechamento',
        bodyPtBr:
          'Verifique o dossiê final .ecbt v2 com quórum Ed25519 íntegro e políticas de retenção e portabilidade aderentes à LGPD.',
        expectedActionKind: 'click',
        i18nKey: 'tours.maDueDiligenceWitness.steps.lgpdEdmsExport',
      },
    ],
  },
];

export const GUIDED_TOURS_MANIFEST: readonly GuidedTourDefinition[] = Object.freeze(
  RAW_GUIDED_TOURS_MANIFEST.map(freezeTour),
);

function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function computeProgressPct(completedCount: number, totalSteps: number): number {
  if (totalSteps <= 0) {
    return 0;
  }
  const raw = (completedCount / totalSteps) * 100;
  return Math.min(100, Math.max(0, Math.round(raw * 100) / 100));
}

function appendStepIdUnique(
  completedStepIds: readonly string[],
  stepId: string,
): readonly string[] {
  if (completedStepIds.includes(stepId)) {
    return Object.freeze([...completedStepIds]);
  }
  return Object.freeze([...completedStepIds, stepId]);
}

function scanFieldForbiddenTerms(
  text: string,
  field: string,
  tourHasIso14021Context: boolean,
  stepId?: string,
): readonly GuidedTourForbiddenTermMatch[] {
  const vocabHits = scanForbiddenVocabulary(text, {
    requireSelfDeclarationContextForCertif: !tourHasIso14021Context,
  });

  const matches: GuidedTourForbiddenTermMatch[] = vocabHits.map((hit) => {
    const mapped = VOCAB_CODE_TO_TOUR_RULE[hit.code];
    return Object.freeze({
      ruleCode: mapped.ruleCode,
      field,
      matchedSnippet: hit.matchedText,
      ...(stepId !== undefined ? { stepId } : {}),
      recommendedReplacement: mapped.replacement,
    });
  });

  return Object.freeze(matches);
}

export function scanGuidedTourForbiddenTerms(
  tour: GuidedTourDefinition,
): readonly GuidedTourForbiddenTermMatch[] {
  const fullContextBlob = [
    tour.tourId,
    tour.defaultLocaleFallbackTitle,
    tour.summaryPtBr,
    ...tour.normativeRefs,
    ...tour.tags,
    ...tour.steps.flatMap((step) => [step.headlinePtBr, step.bodyPtBr]),
  ].join(' ');

  const tourHasIso14021Context = PATTERN_ISO14021_CONTEXT.test(fullContextBlob);

  const hits: GuidedTourForbiddenTermMatch[] = [];
  hits.push(
    ...scanFieldForbiddenTerms(
      tour.defaultLocaleFallbackTitle,
      'defaultLocaleFallbackTitle',
      tourHasIso14021Context,
    ),
  );
  hits.push(...scanFieldForbiddenTerms(tour.summaryPtBr, 'summaryPtBr', tourHasIso14021Context));

  for (let i = 0; i < tour.normativeRefs.length; i += 1) {
    const refText = tour.normativeRefs[i];
    if (refText !== undefined) {
      hits.push(
        ...scanFieldForbiddenTerms(refText, `normativeRefs[${i}]`, tourHasIso14021Context),
      );
    }
  }

  for (let i = 0; i < tour.tags.length; i += 1) {
    const tagText = tour.tags[i];
    if (tagText !== undefined) {
      hits.push(...scanFieldForbiddenTerms(tagText, `tags[${i}]`, tourHasIso14021Context));
    }
  }

  for (let i = 0; i < tour.steps.length; i += 1) {
    const step = tour.steps[i];
    if (!step) {
      continue;
    }
    hits.push(
      ...scanFieldForbiddenTerms(
        step.headlinePtBr,
        `steps[${i}].headlinePtBr`,
        tourHasIso14021Context,
        step.stepId,
      ),
    );
    hits.push(
      ...scanFieldForbiddenTerms(
        step.bodyPtBr,
        `steps[${i}].bodyPtBr`,
        tourHasIso14021Context,
        step.stepId,
      ),
    );
  }

  return Object.freeze(hits);
}

export function validateGuidedTourManifest(
  tours: readonly GuidedTourDefinition[],
): GuidedTourManifestValidationReport {
  const issues: GuidedTourValidationIssue[] = [];
  const seenTourIds = new Set<string>();
  const duplicateTourIdSet = new Set<string>();
  let totalStepCount = 0;
  let forbiddenTermViolations = 0;

  for (let tIndex = 0; tIndex < tours.length; tIndex += 1) {
    const tour = tours[tIndex];
    if (!tour) {
      continue;
    }

    const effectiveTourId =
      typeof tour.tourId === 'string' && tour.tourId.trim().length > 0
        ? tour.tourId
        : `tour-index-${tIndex}`;

    if (typeof tour.tourId !== 'string' || !SLUG_ID_PATTERN.test(tour.tourId)) {
      issues.push(
        Object.freeze({
          code: 'INVALID_TOUR_ID',
          tourId: effectiveTourId,
          field: 'tourId',
          message: `Tour '${effectiveTourId}' possui tourId fora do padrão slug kebab-case.`,
        }),
      );
    } else if (seenTourIds.has(tour.tourId)) {
      duplicateTourIdSet.add(tour.tourId);
      issues.push(
        Object.freeze({
          code: 'DUPLICATE_TOUR_ID',
          tourId: tour.tourId,
          field: 'tourId',
          message: `Tour duplicado detectado para tourId '${tour.tourId}'.`,
        }),
      );
    } else {
      seenTourIds.add(tour.tourId);
    }

    if (!AUDIENCE_SET.has(tour.audience)) {
      issues.push(
        Object.freeze({
          code: 'INVALID_AUDIENCE',
          tourId: effectiveTourId,
          field: 'audience',
          message: `Audiência inválida '${String(tour.audience)}' no tour '${effectiveTourId}'.`,
        }),
      );
    }

    if (!VERTICAL_SET.has(tour.vertical)) {
      issues.push(
        Object.freeze({
          code: 'INVALID_VERTICAL',
          tourId: effectiveTourId,
          field: 'vertical',
          message: `Vertical inválida '${String(tour.vertical)}' no tour '${effectiveTourId}'.`,
        }),
      );
    }

    if (tour.secondaryVerticals !== undefined) {
      for (let sIdx = 0; sIdx < tour.secondaryVerticals.length; sIdx += 1) {
        const secVertical = tour.secondaryVerticals[sIdx];
        if (secVertical === undefined || !VERTICAL_SET.has(secVertical)) {
          issues.push(
            Object.freeze({
              code: 'INVALID_VERTICAL',
              tourId: effectiveTourId,
              field: `secondaryVerticals[${sIdx}]`,
              message: `Vertical secundária inválida '${String(secVertical)}' no tour '${effectiveTourId}'.`,
            }),
          );
        }
      }
    }

    if (
      typeof tour.estimatedMinutes !== 'number' ||
      !Number.isFinite(tour.estimatedMinutes) ||
      tour.estimatedMinutes <= 0 ||
      tour.estimatedMinutes > 180
    ) {
      issues.push(
        Object.freeze({
          code: 'INVALID_ESTIMATED_MINUTES',
          tourId: effectiveTourId,
          field: 'estimatedMinutes',
          message: `Duração estimada inválida (${String(tour.estimatedMinutes)}) no tour '${effectiveTourId}'.`,
        }),
      );
    }

    if (
      typeof tour.i18nKeyPrefix !== 'string' ||
      !I18N_PREFIX_PATTERN.test(tour.i18nKeyPrefix.trim())
    ) {
      issues.push(
        Object.freeze({
          code: 'EMPTY_I18N_PREFIX',
          tourId: effectiveTourId,
          field: 'i18nKeyPrefix',
          message: `Prefixo i18n inválido ou ausente no tour '${effectiveTourId}'.`,
        }),
      );
    }

    if (
      typeof tour.defaultLocaleFallbackTitle !== 'string' ||
      tour.defaultLocaleFallbackTitle.trim().length < 4
    ) {
      issues.push(
        Object.freeze({
          code: 'EMPTY_FALLBACK_TITLE',
          tourId: effectiveTourId,
          field: 'defaultLocaleFallbackTitle',
          message: `Título fallback obrigatório ausente no tour '${effectiveTourId}'.`,
        }),
      );
    }

    const steps = Array.isArray(tour.steps) ? tour.steps : [];
    totalStepCount += steps.length;

    if (steps.length < MIN_STEPS_PER_TOUR) {
      issues.push(
        Object.freeze({
          code: 'INSUFFICIENT_STEPS',
          tourId: effectiveTourId,
          field: 'steps',
          message: `Tour '${effectiveTourId}' possui ${steps.length} passo(s); mínimo normativo é ${MIN_STEPS_PER_TOUR}.`,
        }),
      );
    }

    const seenStepIds = new Set<string>();
    for (let sIndex = 0; sIndex < steps.length; sIndex += 1) {
      const step = steps[sIndex];
      if (!step) {
        continue;
      }

      const effectiveStepId =
        typeof step.stepId === 'string' && step.stepId.trim().length > 0
          ? step.stepId
          : `step-index-${sIndex}`;

      if (typeof step.stepId !== 'string' || !SLUG_ID_PATTERN.test(step.stepId)) {
        issues.push(
          Object.freeze({
            code: 'INVALID_STEP_ID',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].stepId`,
            message: `Passo '${effectiveStepId}' no tour '${effectiveTourId}' possui stepId fora do padrão slug.`,
          }),
        );
      } else if (seenStepIds.has(step.stepId)) {
        issues.push(
          Object.freeze({
            code: 'DUPLICATE_STEP_ID',
            tourId: effectiveTourId,
            stepId: step.stepId,
            field: `steps[${sIndex}].stepId`,
            message: `stepId duplicado '${step.stepId}' dentro do tour '${effectiveTourId}'.`,
          }),
        );
      } else {
        seenStepIds.add(step.stepId);
      }

      if (!TAB_ID_SET.has(step.targetTabId)) {
        issues.push(
          Object.freeze({
            code: 'INVALID_TARGET_TAB_ID',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].targetTabId`,
            message: `Aba alvo inválida '${String(step.targetTabId)}' no passo '${effectiveStepId}'.`,
          }),
        );
      }

      if (
        typeof step.targetDataSelector !== 'string' ||
        !DATA_ECBYTS_SELECTOR_PATTERN.test(step.targetDataSelector.trim())
      ) {
        issues.push(
          Object.freeze({
            code: 'INVALID_DATA_SELECTOR',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].targetDataSelector`,
            message: `Seletor '${String(step.targetDataSelector)}' fora do padrão obrigatório [data-ecbyts-*].`,
          }),
        );
      }

      if (!PLACEMENT_SET.has(step.spotlightPlacement)) {
        issues.push(
          Object.freeze({
            code: 'INVALID_SPOTLIGHT_PLACEMENT',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].spotlightPlacement`,
            message: `Posicionamento de spotlight inválido '${String(step.spotlightPlacement)}' no passo '${effectiveStepId}'.`,
          }),
        );
      }

      if (!ACTION_KIND_SET.has(step.expectedActionKind)) {
        issues.push(
          Object.freeze({
            code: 'INVALID_ACTION_KIND',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].expectedActionKind`,
            message: `Tipo de ação esperada inválido '${String(step.expectedActionKind)}' no passo '${effectiveStepId}'.`,
          }),
        );
      }

      if (typeof step.headlinePtBr !== 'string' || step.headlinePtBr.trim().length < 4) {
        issues.push(
          Object.freeze({
            code: 'EMPTY_STEP_COPY',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].headlinePtBr`,
            message: `Título em pt-BR ausente ou curto demais no passo '${effectiveStepId}'.`,
          }),
        );
      }

      if (typeof step.bodyPtBr !== 'string' || step.bodyPtBr.trim().length < 10) {
        issues.push(
          Object.freeze({
            code: 'EMPTY_STEP_COPY',
            tourId: effectiveTourId,
            stepId: effectiveStepId,
            field: `steps[${sIndex}].bodyPtBr`,
            message: `Corpo explicativo em pt-BR ausente ou curto demais no passo '${effectiveStepId}'.`,
          }),
        );
      }
    }

    const forbiddenHits = scanGuidedTourForbiddenTerms(tour);
    forbiddenTermViolations += forbiddenHits.length;
    for (const hit of forbiddenHits) {
      issues.push(
        Object.freeze({
          code: 'FORBIDDEN_TERMINOLOGY',
          tourId: effectiveTourId,
          ...(hit.stepId !== undefined ? { stepId: hit.stepId } : {}),
          field: hit.field,
          matchedRuleCode: hit.ruleCode,
          message: `Termo proibido detectado em '${hit.field}' (${hit.ruleCode}). Substitua por: ${hit.recommendedReplacement}.`,
        }),
      );
    }
  }

  return Object.freeze({
    ok: issues.length === 0,
    schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
    tourCount: tours.length,
    totalStepCount,
    duplicateTourIds: Object.freeze([...duplicateTourIdSet]),
    forbiddenTermViolations,
    issues: Object.freeze(issues),
  });
}

export function getGuidedTourById(
  tourId: string,
  tours: readonly GuidedTourDefinition[] = GUIDED_TOURS_MANIFEST,
): GuidedTourDefinition | undefined {
  return tours.find((tour) => tour.tourId === tourId);
}

export function startGuidedTourSession(
  tourId: string,
  locale: SupportedLocale | string = 'pt-BR',
  options: StartGuidedTourOptions = {},
): GuidedTourSessionResult {
  const normalizedLocale = locale.trim();
  if (!BCP47_LOCALE_PATTERN.test(normalizedLocale)) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_LOCALE',
      message: `Código de idioma inválido '${locale}'. Informe um identificador BCP-47 como 'pt-BR' ou 'en-US'.`,
    });
  }

  const catalog = options.catalog ?? GUIDED_TOURS_MANIFEST;
  const tour = getGuidedTourById(tourId, catalog);
  if (!tour) {
    return Object.freeze({
      ok: false,
      errorCode: 'TOUR_NOT_FOUND',
      message: `Tour guiado '${tourId}' não encontrado no manifesto ativo.`,
    });
  }

  const firstStep = tour.steps[0];
  if (!firstStep || tour.steps.length < MIN_STEPS_PER_TOUR) {
    return Object.freeze({
      ok: false,
      errorCode: 'INVALID_TOUR_MANIFEST',
      message: `Tour '${tourId}' não atende ao mínimo estrutural de ${MIN_STEPS_PER_TOUR} passos.`,
    });
  }

  const nowIso = options.nowIso ?? new Date().toISOString();
  const sessionId =
    options.sessionId ?? `guided-tour:${tour.tourId}:${normalizedLocale}:${nowIso}`;
  const emptyCompletedIds: readonly string[] = Object.freeze([]);

  const progressSummary: GuidedTourProgressSummary = Object.freeze({
    schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
    tourId: tour.tourId,
    locale: normalizedLocale,
    status: 'active',
    currentStepIndex: 0,
    currentStepId: firstStep.stepId,
    totalSteps: tour.steps.length,
    completedStepCount: 0,
    completedStepIds: emptyCompletedIds,
    progressPct: 0,
    lastCommand: 'start',
    updatedAtIso: nowIso,
  });

  const session: GuidedTourSessionState = Object.freeze({
    sessionId,
    tourId: tour.tourId,
    locale: normalizedLocale,
    status: 'active',
    currentStepIndex: 0,
    totalSteps: tour.steps.length,
    completedStepIds: emptyCompletedIds,
    progressPct: 0,
    activeStep: firstStep,
    startedAtIso: nowIso,
    updatedAtIso: nowIso,
    progressSummary,
  });

  return Object.freeze({
    ok: true,
    session,
    progressSummary,
    message: `Sessão do tour '${tour.tourId}' iniciada no passo 1 de ${tour.steps.length}.`,
  });
}

export function stepGuidedTour(
  session: GuidedTourSessionState,
  command: GuidedTourCommand,
  targetIndex?: number,
  options: StepGuidedTourOptions = {},
): GuidedTourSessionResult {
  if (!COMMAND_SET.has(command)) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'INVALID_COMMAND',
      message: `Comando de navegação inválido '${String(command)}'.`,
    });
  }

  if (session.status !== 'active') {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'SESSION_ALREADY_TERMINAL',
      message: `Sessão '${session.sessionId}' já está em estado terminal '${session.status}'.`,
    });
  }

  const catalog = options.catalog ?? GUIDED_TOURS_MANIFEST;
  const tour = getGuidedTourById(session.tourId, catalog);
  if (!tour) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'TOUR_NOT_FOUND',
      message: `Tour '${session.tourId}' não encontrado no manifesto ao processar '${command}'.`,
    });
  }

  const totalSteps = tour.steps.length;
  const currentStep = tour.steps[session.currentStepIndex];
  if (totalSteps < MIN_STEPS_PER_TOUR || !currentStep) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'INVALID_TOUR_MANIFEST',
      message: `Estado inconsistente para o tour '${session.tourId}' no índice ${session.currentStepIndex}.`,
    });
  }

  const nowIso = options.nowIso ?? new Date().toISOString();

  if (command === 'next') {
    const nextCompletedIds = appendStepIdUnique(session.completedStepIds, currentStep.stepId);
    const nextProgressPct = computeProgressPct(nextCompletedIds.length, totalSteps);
    const isLastStep = session.currentStepIndex >= totalSteps - 1;

    if (isLastStep) {
      const lastStepIndex = totalSteps - 1;
      const lastStep = tour.steps[lastStepIndex];
      if (!lastStep) {
        return Object.freeze({
          ok: false,
          session,
          progressSummary: session.progressSummary,
          errorCode: 'INVALID_TOUR_MANIFEST',
          message: `Último passo indisponível no tour '${tour.tourId}'.`,
        });
      }

      const progressSummary: GuidedTourProgressSummary = Object.freeze({
        schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
        tourId: session.tourId,
        locale: session.locale,
        status: 'completed',
        currentStepIndex: lastStepIndex,
        currentStepId: lastStep.stepId,
        totalSteps,
        completedStepCount: nextCompletedIds.length,
        completedStepIds: nextCompletedIds,
        progressPct: nextProgressPct,
        lastCommand: 'next',
        updatedAtIso: nowIso,
      });

      const nextSession: GuidedTourSessionState = Object.freeze({
        sessionId: session.sessionId,
        tourId: session.tourId,
        locale: session.locale,
        status: 'completed',
        currentStepIndex: lastStepIndex,
        totalSteps,
        completedStepIds: nextCompletedIds,
        progressPct: nextProgressPct,
        activeStep: lastStep,
        startedAtIso: session.startedAtIso,
        updatedAtIso: nowIso,
        completedAtIso: nowIso,
        progressSummary,
      });

      return Object.freeze({
        ok: true,
        session: nextSession,
        progressSummary,
        clampedBoundary: 'end',
        message: `Tour '${session.tourId}' concluído (${nextProgressPct}%).`,
      });
    }

    const nextIndex = session.currentStepIndex + 1;
    const nextStep = tour.steps[nextIndex];
    if (!nextStep) {
      return Object.freeze({
        ok: false,
        session,
        progressSummary: session.progressSummary,
        errorCode: 'INVALID_TOUR_MANIFEST',
        message: `Passo seguinte (${nextIndex}) indisponível no tour '${tour.tourId}'.`,
      });
    }

    const progressSummary: GuidedTourProgressSummary = Object.freeze({
      schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
      tourId: session.tourId,
      locale: session.locale,
      status: 'active',
      currentStepIndex: nextIndex,
      currentStepId: nextStep.stepId,
      totalSteps,
      completedStepCount: nextCompletedIds.length,
      completedStepIds: nextCompletedIds,
      progressPct: nextProgressPct,
      lastCommand: 'next',
      updatedAtIso: nowIso,
    });

    const nextSession: GuidedTourSessionState = Object.freeze({
      sessionId: session.sessionId,
      tourId: session.tourId,
      locale: session.locale,
      status: 'active',
      currentStepIndex: nextIndex,
      totalSteps,
      completedStepIds: nextCompletedIds,
      progressPct: nextProgressPct,
      activeStep: nextStep,
      startedAtIso: session.startedAtIso,
      updatedAtIso: nowIso,
      progressSummary,
    });

    return Object.freeze({
      ok: true,
      session: nextSession,
      progressSummary,
      message: `Avançado para o passo ${nextIndex + 1} de ${totalSteps} (${nextProgressPct}%).`,
    });
  }

  if (command === 'prev') {
    const atStart = session.currentStepIndex <= 0;
    const prevIndex = atStart ? 0 : session.currentStepIndex - 1;
    const prevStep = tour.steps[prevIndex];
    if (!prevStep) {
      return Object.freeze({
        ok: false,
        session,
        progressSummary: session.progressSummary,
        errorCode: 'INVALID_TOUR_MANIFEST',
        message: `Passo anterior (${prevIndex}) indisponível no tour '${tour.tourId}'.`,
      });
    }

    const preservedCompleted = Object.freeze([...session.completedStepIds]);
    const progressPct = computeProgressPct(preservedCompleted.length, totalSteps);

    const progressSummary: GuidedTourProgressSummary = Object.freeze({
      schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
      tourId: session.tourId,
      locale: session.locale,
      status: 'active',
      currentStepIndex: prevIndex,
      currentStepId: prevStep.stepId,
      totalSteps,
      completedStepCount: preservedCompleted.length,
      completedStepIds: preservedCompleted,
      progressPct,
      lastCommand: 'prev',
      updatedAtIso: nowIso,
    });

    const nextSession: GuidedTourSessionState = Object.freeze({
      sessionId: session.sessionId,
      tourId: session.tourId,
      locale: session.locale,
      status: 'active',
      currentStepIndex: prevIndex,
      totalSteps,
      completedStepIds: preservedCompleted,
      progressPct,
      activeStep: prevStep,
      startedAtIso: session.startedAtIso,
      updatedAtIso: nowIso,
      progressSummary,
    });

    return Object.freeze({
      ok: true,
      session: nextSession,
      progressSummary,
      ...(atStart ? { clampedBoundary: 'start' as const } : {}),
      message: atStart
        ? `Sessão já está no passo inicial (1 de ${totalSteps}); índice preservado em 0.`
        : `Retornado para o passo ${prevIndex + 1} de ${totalSteps}.`,
    });
  }

  if (command === 'skip') {
    const preservedCompleted = Object.freeze([...session.completedStepIds]);
    const progressPct = computeProgressPct(preservedCompleted.length, totalSteps);

    const progressSummary: GuidedTourProgressSummary = Object.freeze({
      schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
      tourId: session.tourId,
      locale: session.locale,
      status: 'skipped',
      currentStepIndex: session.currentStepIndex,
      currentStepId: currentStep.stepId,
      totalSteps,
      completedStepCount: preservedCompleted.length,
      completedStepIds: preservedCompleted,
      progressPct,
      lastCommand: 'skip',
      updatedAtIso: nowIso,
    });

    const nextSession: GuidedTourSessionState = Object.freeze({
      sessionId: session.sessionId,
      tourId: session.tourId,
      locale: session.locale,
      status: 'skipped',
      currentStepIndex: session.currentStepIndex,
      totalSteps,
      completedStepIds: preservedCompleted,
      progressPct,
      activeStep: currentStep,
      startedAtIso: session.startedAtIso,
      updatedAtIso: nowIso,
      skippedAtIso: nowIso,
      progressSummary,
    });

    return Object.freeze({
      ok: true,
      session: nextSession,
      progressSummary,
      message: `Tour '${session.tourId}' encerrado via skip no passo ${session.currentStepIndex + 1} de ${totalSteps}.`,
    });
  }

  // command === 'jump'
  if (targetIndex === undefined) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'JUMP_INDEX_REQUIRED',
      message: `O comando 'jump' exige targetIndex inteiro entre 0 e ${totalSteps - 1}.`,
    });
  }

  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= totalSteps) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'JUMP_INDEX_OUT_OF_BOUNDS',
      message: `Índice alvo '${String(targetIndex)}' fora dos limites válidos [0..${totalSteps - 1}] do tour '${session.tourId}'.`,
    });
  }

  const jumpStep = tour.steps[targetIndex];
  if (!jumpStep) {
    return Object.freeze({
      ok: false,
      session,
      progressSummary: session.progressSummary,
      errorCode: 'INVALID_TOUR_MANIFEST',
      message: `Passo alvo (${targetIndex}) indisponível no tour '${tour.tourId}'.`,
    });
  }

  const preservedCompleted = Object.freeze([...session.completedStepIds]);
  const progressPct = computeProgressPct(preservedCompleted.length, totalSteps);

  const progressSummary: GuidedTourProgressSummary = Object.freeze({
    schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
    tourId: session.tourId,
    locale: session.locale,
    status: 'active',
    currentStepIndex: targetIndex,
    currentStepId: jumpStep.stepId,
    totalSteps,
    completedStepCount: preservedCompleted.length,
    completedStepIds: preservedCompleted,
    progressPct,
    lastCommand: 'jump',
    updatedAtIso: nowIso,
  });

  const nextSession: GuidedTourSessionState = Object.freeze({
    sessionId: session.sessionId,
    tourId: session.tourId,
    locale: session.locale,
    status: 'active',
    currentStepIndex: targetIndex,
    totalSteps,
    completedStepIds: preservedCompleted,
    progressPct,
    activeStep: jumpStep,
    startedAtIso: session.startedAtIso,
    updatedAtIso: nowIso,
    progressSummary,
  });

  return Object.freeze({
    ok: true,
    session: nextSession,
    progressSummary,
    message: `Salto executado para o passo ${targetIndex + 1} de ${totalSteps}.`,
  });
}

export function filterToursByAudienceOrVertical(
  criteria: GuidedTourFilterCriteria = {},
  tours: readonly GuidedTourDefinition[] = GUIDED_TOURS_MANIFEST,
): readonly GuidedTourDefinition[] {
  const normalizedQuery =
    criteria.searchQuery !== undefined ? normalizeSearchText(criteria.searchQuery) : '';
  const queryTokens =
    normalizedQuery.length > 0 ? normalizedQuery.split(/\s+/).filter((token) => token.length > 0) : [];

  const filtered = tours.filter((tour) => {
    if (criteria.audience !== undefined && tour.audience !== criteria.audience) {
      return false;
    }

    if (criteria.vertical !== undefined) {
      const matchesPrimary = tour.vertical === criteria.vertical;
      const matchesSecondary =
        criteria.includeSecondaryVerticals === true &&
        (tour.secondaryVerticals?.includes(criteria.vertical) ?? false);
      if (!matchesPrimary && !matchesSecondary) {
        return false;
      }
    }

    if (
      criteria.requires3dViewport !== undefined &&
      tour.requires3dViewport !== criteria.requires3dViewport
    ) {
      return false;
    }

    if (
      criteria.maxEstimatedMinutes !== undefined &&
      Number.isFinite(criteria.maxEstimatedMinutes) &&
      tour.estimatedMinutes > criteria.maxEstimatedMinutes
    ) {
      return false;
    }

    if (queryTokens.length > 0) {
      const searchableCorpus = normalizeSearchText(
        [
          tour.tourId,
          tour.audience,
          tour.vertical,
          ...(tour.secondaryVerticals ?? []),
          tour.defaultLocaleFallbackTitle,
          tour.summaryPtBr,
          ...tour.normativeRefs,
          ...tour.tags,
          ...tour.steps.flatMap((step) => [
            step.stepId,
            step.targetTabId,
            step.headlinePtBr,
            step.bodyPtBr,
          ]),
        ].join(' '),
      );

      for (const token of queryTokens) {
        if (!searchableCorpus.includes(token)) {
          return false;
        }
      }
    }

    return true;
  });

  return Object.freeze(filtered);
}

export function summarizeGuidedTourCatalog(
  tours: readonly GuidedTourDefinition[] = GUIDED_TOURS_MANIFEST,
): GuidedTourCatalogSummary {
  const countsByAudience: Record<GuidedTourAudience, number> = {
    engineer: 0,
    executive: 0,
    environmental_agency: 0,
    auditor: 0,
    ai_agent: 0,
  };

  const countsByVertical: Record<GuidedTourVertical, number> = {
    contaminated_sites: 0,
    geotech_dams: 0,
    agro_carbon_mrv: 0,
    mining_aggregates: 0,
    occupational_ohs: 0,
    atmospheric_emissions: 0,
    forestry_biomass: 0,
    corporate_ai: 0,
    cross_vertical: 0,
  };

  let totalSteps = 0;
  let totalEstimatedMinutes = 0;
  let requires3dCount = 0;
  const environmentalAgencyTourIds: string[] = [];

  for (const tour of tours) {
    totalSteps += tour.steps.length;
    totalEstimatedMinutes += tour.estimatedMinutes;
    if (tour.requires3dViewport) {
      requires3dCount += 1;
    }
    countsByAudience[tour.audience] += 1;
    countsByVertical[tour.vertical] += 1;
    if (tour.audience === 'environmental_agency') {
      environmentalAgencyTourIds.push(tour.tourId);
    }
  }

  return Object.freeze({
    schemaVersion: GUIDED_TOUR_MANIFEST_SCHEMA_VERSION,
    totalTours: tours.length,
    totalSteps,
    totalEstimatedMinutes,
    requires3dCount,
    countsByAudience: Object.freeze(countsByAudience),
    countsByVertical: Object.freeze(countsByVertical),
    environmentalAgencyTourIds: Object.freeze(environmentalAgencyTourIds),
  });
}
